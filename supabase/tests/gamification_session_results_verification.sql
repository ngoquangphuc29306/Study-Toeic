-- Full-schema disposable PostgreSQL only. Every fixture rolls back.
begin;
set local plpgsql.check_asserts=on;
insert into auth.users(id) values('e1000000-0000-4000-8000-000000000001'),('e1000000-0000-4000-8000-000000000002');
insert into public.toeic_tests(id,name,set_name,year,source,media_folder,total_questions,duration_seconds)
values('e2000000-0000-4000-8000-000000000001','Session fixture','ETS 2035',2035,'ETS','fixture',2,180);
insert into public.toeic_questions(id,test_id,part,section,question_number,question_text,options,vocabulary_content,position)
select 'e3000000-0000-4000-8000-000000000001','e2000000-0000-4000-8000-000000000001',5,'reading',101,'Question one',
 '{"A":"one","B":"two","C":"three","D":"four"}',
 jsonb_build_object('items',jsonb_agg(jsonb_build_object('word','session word '||n,'meaningVi','nghĩa '||n,'partOfSpeech','noun'))),101
from generate_series(1,24)n;
insert into public.toeic_questions(id,test_id,part,section,question_number,question_text,options,position)
values('e3000000-0000-4000-8000-000000000002','e2000000-0000-4000-8000-000000000001',5,'reading',102,'Question two','{"A":"one","B":"two","C":"three","D":"four"}',102);
insert into public.toeic_question_answer_keys(question_id,correct_answer) values
 ('e3000000-0000-4000-8000-000000000001','A'),('e3000000-0000-4000-8000-000000000002','B');
update public.toeic_tests set status='published' where id='e2000000-0000-4000-8000-000000000001';
select game_content.process_jobs(100);
set local request.jwt.claim.sub='e1000000-0000-4000-8000-000000000001';
set local role authenticated;
select public.activate_learning_account();
reset role;
do $$ declare sid uuid; key jsonb; summary jsonb; begin
 sid:=public.start_game_solo('matching','{"type":"shared"}',5,gen_random_uuid());
 select answer_key into key from game_content.rounds where session_id=sid and round_no=1;
 perform public.submit_game_answer(sid,1,key);
 assert public.get_learning_session_result('game',sid)->>'status'='pending','unfinished game claimed complete';
 perform public.leave_game_session(sid);
 summary:=public.get_learning_session_result('game',sid);
 assert summary->>'status'='confirmed';
 assert (select count(*)=4 from gamification.activity_receipts where user_id=auth.uid() and source_key like sid::text||':%'),'matching units missing';
 assert (summary#>>'{xp,xpDelta}')::bigint=(select sum(l.delta_xp) from gamification.xp_ledger l join gamification.activity_receipts r on r.id=l.receipt_id where r.user_id=auth.uid() and r.source_key like sid::text||':%'),'summary used only last matching unit';
 perform set_config('session_test.game',sid::text,true);
end $$;
set local role authenticated;
do $$ declare mode text; session jsonb; saved jsonb; aid uuid; summary jsonb; answers jsonb; count_expected integer; begin
 foreach mode in array array['practice','exam'] loop
   session:=public.start_toeic_attempt('e2000000-0000-4000-8000-000000000001',mode,array[5]::smallint[],gen_random_uuid());
   aid:=(session->>'attemptId')::uuid;
   answers:=jsonb_build_array(jsonb_build_object('questionId','e3000000-0000-4000-8000-000000000001',
     'selectedAnswer','A','isFlagged',false,'answeredAt',null,'timeSpentSeconds',null,'clientMutationId',gen_random_uuid()));
   if mode='exam' then answers:=answers||jsonb_build_array(jsonb_build_object('questionId','e3000000-0000-4000-8000-000000000002',
     'selectedAnswer','B','isFlagged',false,'answeredAt',null,'timeSpentSeconds',null,'clientMutationId',gen_random_uuid())); end if;
   saved:=public.save_toeic_attempt_answers(aid,answers,gen_random_uuid(),0);
   assert public.get_learning_session_result('toeic',aid)->>'status'='pending','draft TOEIC claimed complete';
   perform public.submit_toeic_attempt(aid,gen_random_uuid(),(saved->>'answersVersion')::bigint);
   summary:=public.get_learning_session_result('toeic',aid);
   assert summary->>'status'='confirmed';
   assert (summary#>>'{xp,xpDelta}')::bigint>=0;
   assert public.get_learning_session_result('toeic',aid)=summary or public.get_learning_session_result('toeic',aid)->'xp'=summary->'xp','refresh changed durable TOEIC XP';
   perform set_config('session_test.'||mode,aid::text,true);
 end loop;
end $$;
reset role;
do $$ declare aid uuid; expected integer; summary jsonb; begin
 foreach aid in array array[current_setting('session_test.practice')::uuid,current_setting('session_test.exam')::uuid] loop
   expected:=case when aid=current_setting('session_test.practice')::uuid then 1 else 2 end;
   assert (select count(*)=expected from gamification.activity_receipts where user_id=auth.uid() and source_kind in('toeic_practice','toeic_exam') and source_key like aid::text||':%');
   summary:=public.get_learning_session_result('toeic',aid);
   assert (summary#>>'{xp,xpDelta}')::bigint=(select coalesce(sum(l.delta_xp),0) from gamification.xp_ledger l join gamification.activity_receipts r on r.id=l.receipt_id where r.user_id=auth.uid() and r.source_key like aid::text||':%');
 end loop;
end $$;
-- Two acknowledged synonym units must be aggregated without accepting somebody else's receipt.
do $$ declare refs uuid[]; summary jsonb; begin
 refs:=array[
   gamification.record_learning_unit(auth.uid(),'synonym_unit','session-synonym-one','synonym','session synonym one','synonym_quiz',clock_timestamp(),true,sha256('one'::bytea)),
   gamification.record_learning_unit(auth.uid(),'synonym_unit','session-synonym-two','synonym','session synonym two','synonym_quiz',clock_timestamp(),false,sha256('two'::bytea))];
 summary:=public.get_learning_session_result('synonym',refs[1],refs);
 assert summary->>'status'='confirmed';
 assert (summary#>>'{xp,xpDelta}')::bigint=(select sum(delta_xp) from gamification.xp_ledger where receipt_id=any(refs));
 perform set_config('session_test.synonym',refs[1]::text,true);
end $$;
set local request.jwt.claim.sub='e1000000-0000-4000-8000-000000000002';
set local role authenticated;
do $$ begin
 begin perform public.get_learning_session_result('game',current_setting('session_test.game')::uuid); raise exception 'foreign game disclosed'; exception when insufficient_privilege then null; end;
 begin perform public.get_learning_session_result('toeic',current_setting('session_test.exam')::uuid); raise exception 'foreign attempt disclosed'; exception when insufficient_privilege then null; end;
 begin perform public.get_learning_session_result('synonym',current_setting('session_test.synonym')::uuid,array[current_setting('session_test.synonym')::uuid]); raise exception 'foreign receipt disclosed'; exception when insufficient_privilege then null; end;
end $$;
reset role;
rollback;
