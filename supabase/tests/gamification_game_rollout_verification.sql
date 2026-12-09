-- Disposable full-schema PostgreSQL only; never enable a production trigger from this fixture.
begin;
set local plpgsql.check_asserts=on;
alter table game_content.submissions enable trigger game_submission_receipt;
insert into auth.users(id) values('b1000000-0000-4000-8000-000000000001'),('b1000000-0000-4000-8000-000000000002');
insert into public.toeic_tests(id,name,set_name,year,source,media_folder,total_questions,duration_seconds)
values('b2000000-0000-4000-8000-000000000001','Fixture','ETS 2035',2035,'ETS','fixture',1,180);
insert into public.toeic_questions(id,test_id,part,section,question_number,question_text,options,vocabulary_content,position)
select 'b3000000-0000-4000-8000-000000000001','b2000000-0000-4000-8000-000000000001',5,'reading',101,'Fixture question',
 '{"A":"one","B":"two","C":"three","D":"four"}',
 jsonb_build_object('items',jsonb_agg(jsonb_build_object('word','fixture word '||n,'meaningVi','nghĩa '||n,'partOfSpeech','noun'))),101
from generate_series(1,24) n;
update public.toeic_tests set status='published' where id='b2000000-0000-4000-8000-000000000001';
select game_content.process_jobs(100);
set local request.jwt.claim.sub='b1000000-0000-4000-8000-000000000001';
set local role authenticated;
do $$ declare sid uuid; reply jsonb; begin
 reply:=public.activate_learning_account();
 assert reply->>'status'='ready','fresh account activation failed';
 assert public.activate_learning_account()->>'status'='ready','activation retry failed';
 sid:=public.start_game_solo('quiz','{"type":"shared"}',10,gen_random_uuid());
 reply:=public.submit_game_answer(sid,1,'0');
 assert jsonb_array_length(reply->'activities')=1,'migrated game did not return one receipt';
 perform public.process_learning_activity((reply->'activities'->>0)::uuid);
 assert reply=public.submit_game_answer(sid,1,'0'),'retry changed receipt';
 perform public.get_game_state(sid);
 perform set_config('game_test.rollout_session',sid::text,true);
end $$;
reset role;
do $$ begin
 assert (select count(*)=1 from gamification.activity_receipts where user_id=auth.uid() and source_kind='game_unit');
 assert (select total_xp=1 from gamification.account_state where user_id=auth.uid()),'quiz XP not priced exactly once';
end $$;
-- Verified legacy information is not silently replaced by automatic onboarding.
insert into public.user_streak_freezes(user_id,freeze_count,last_milestone_awarded,legacy_balance_ceiling)
values('b1000000-0000-4000-8000-000000000002',5,1,5);
update game_content.sessions set deadline=clock_timestamp()-interval '5 minutes' where id=current_setting('game_test.rollout_session')::uuid;
select game_content.expire_sessions(100);
set local role authenticated;
select public.get_game_state(current_setting('game_test.rollout_session')::uuid);
select public.leave_game_session(current_setting('game_test.rollout_session')::uuid);
do $$ declare summary jsonb; begin
 summary:=public.get_learning_session_result('game',current_setting('game_test.rollout_session')::uuid);
 assert summary->>'status'='confirmed' and (summary#>>'{xp,xpDelta}')::integer=1,'game summary not durable across refresh';
end $$;
reset role;
-- A non-migrated player keeps the exact source-only response and receives no new capture.
set local request.jwt.claim.sub='b1000000-0000-4000-8000-000000000002';
set local role authenticated;
do $$ declare sid uuid; reply jsonb; begin
 assert public.activate_learning_account()->>'status'='needs_baseline','legacy baseline guessed';
 sid:=public.start_game_solo('quiz','{"type":"shared"}',10,gen_random_uuid());
 reply:=public.submit_game_answer(sid,1,'0');
 assert not(reply ? 'activities'),'legacy game response changed';
 perform public.get_game_state(sid); perform public.leave_game_session(sid);
end $$;
reset role;
do $$ begin
 assert not exists(select from gamification.activity_receipts where user_id=auth.uid()),'legacy player was opted in';
 assert exists(select from public.user_streak_freezes where user_id=auth.uid() and freeze_count=5 and baseline_day is null),'legacy state overwritten';
end $$;
-- A day already recognized by the old review rules survives the new five-minute threshold.
insert into public.toeic_test_attempts(id,user_id,test_id,mode,selected_parts)
values('b5000000-0000-4000-8000-000000000001',auth.uid(),'b2000000-0000-4000-8000-000000000001','practice',array[5]::smallint[]);
do $$ begin
 assert not gamification.legacy_day_evidence(auth.uid(),(clock_timestamp() at time zone 'Asia/Ho_Chi_Minh')::date,clock_timestamp()),
   'merely opening TOEIC became a legacy learning day';
end $$;
update public.toeic_test_attempts set status='submitted',submitted_at=clock_timestamp()
where id='b5000000-0000-4000-8000-000000000001';
do $$ begin
 assert gamification.legacy_day_evidence(auth.uid(),(clock_timestamp() at time zone 'Asia/Ho_Chi_Minh')::date,clock_timestamp()),
   'submitted legacy TOEIC was not recognized';
end $$;
insert into public.collections(id,user_id,title) values('b4000000-0000-4000-8000-000000000001',auth.uid(),'Fixture');
insert into public.topics(id,user_id,collection_id,title) values('b4000000-0000-4000-8000-000000000002',auth.uid(),'b4000000-0000-4000-8000-000000000001','Fixture');
insert into public.vocabularies(id,user_id,topic_id,word,meaning) values('b4000000-0000-4000-8000-000000000003',auth.uid(),'b4000000-0000-4000-8000-000000000002','legacy fixture','nghĩa');
set local role authenticated;
select public.submit_vocabulary_rating('b4000000-0000-4000-8000-000000000003','good','b4000000-0000-4000-8000-000000000004');
reset role;
select gamification.cutover_learning_account(auth.uid(),(select writer_epoch from gamification.configs where is_active),
 (clock_timestamp() at time zone 'Asia/Ho_Chi_Minh')::date-1,7,null,5);
set local role authenticated;
do $$ declare day jsonb:=public.get_learning_day_status(); begin
 assert (day->>'qualified')::boolean,'previously recognized legacy day lost';
 assert (day->>'currentStreak')::integer=8,'legacy current streak lost at cutover';
 assert (day->>'activeMs')::bigint=0,'migration invented historical study time';
end $$;
reset role;
do $$ declare start_at timestamptz:=((clock_timestamp() at time zone 'Asia/Ho_Chi_Minh')::date)::timestamp at time zone 'Asia/Ho_Chi_Minh'; begin
 assert gamification.ranked_regularity(auth.uid(),'day',start_at,clock_timestamp())=8,'legacy day rank lost';
 assert gamification.ranked_regularity(auth.uid(),'week',date_trunc('week',start_at at time zone 'Asia/Ho_Chi_Minh') at time zone 'Asia/Ho_Chi_Minh',clock_timestamp())=1,'baseline marker counted as an extra learning day';
 assert gamification.ranked_regularity(auth.uid(),'day',start_at,start_at+interval '1 microsecond')=0,'later legacy source leaked into an earlier cutoff';
 assert (select total_xp=0 from gamification.account_state where user_id=auth.uid()),'legacy recognition manufactured XP';
end $$;
rollback;
