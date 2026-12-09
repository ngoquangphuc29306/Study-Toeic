-- Isolated fixtures only; never run against production.
begin;
create temporary table board_people(user_id uuid,target_id uuid,receipt_id uuid,entitlement_id uuid,score integer);
insert into board_people select gen_random_uuid(),gen_random_uuid(),gen_random_uuid(),gen_random_uuid(),score from unnest(array[90,90,80])score;
insert into auth.users(id) select user_id from board_people;
insert into public.profiles(id,display_name) select user_id,'Learner '||score from board_people;
do $$ declare person record;
begin
 for person in select * from board_people loop
   perform set_config('request.jwt.claim.sub',person.user_id::text,true);
   perform gamification.initialize_account(person.user_id);
   perform public.set_learning_privacy('{"leaderboard":true}',0);
 end loop;
end $$;
insert into gamification.targets(id,user_id,identity_key,task_kind,reward_target_id)
 select target_id,user_id,sha256(convert_to(user_id::text,'UTF8')),'vocabulary',target_id from board_people;
insert into gamification.activity_receipts(id,user_id,source_kind,source_key,source_version,payload_hash,target_id,
 reward_target_id,mapping_version,occurred_at,local_day,config_id,mode,evidence,processing_status)
 select b.receipt_id,b.user_id,'vocabulary_rating',b.receipt_id::text,1,sha256(convert_to(b.user_id::text,'UTF8')),
 b.target_id,b.target_id,1,clock_timestamp()-interval '2 minutes',
 ((clock_timestamp()-interval '2 minutes') at time zone 'Asia/Ho_Chi_Minh')::date,c.id,'flashcard','{"completion":true}','processed'
 from board_people b cross join gamification.configs c where c.is_active;
insert into gamification.xp_entitlements(id,user_id,reward_target_id,local_day)
 select b.entitlement_id,b.user_id,b.target_id,r.local_day from board_people b join gamification.activity_receipts r on r.id=b.receipt_id;
insert into gamification.xp_ledger(user_id,entitlement_id,allocation_revision,component,receipt_id,delta_xp,effective_at,config_id)
 select b.user_id,b.entitlement_id,1,'base',r.id,b.score,r.occurred_at,r.config_id from board_people b
 join gamification.activity_receipts r on r.id=b.receipt_id;
update gamification.account_state a set total_xp=b.score from board_people b where b.user_id=a.user_id;
do $$
<<board_test>>
declare period_id uuid; generation bigint; cutoff timestamptz:=clock_timestamp()-interval '1 minute'; board jsonb;
 person board_people; next_receipt uuid:=gen_random_uuid(); revision bigint;
begin
 period_id:=gamification.register_learning_period('live','xp','week',
   date_trunc('week',clock_timestamp() at time zone 'Asia/Ho_Chi_Minh') at time zone 'Asia/Ho_Chi_Minh',
   (date_trunc('week',clock_timestamp() at time zone 'Asia/Ho_Chi_Minh')+interval '7 days') at time zone 'Asia/Ho_Chi_Minh',
   date_trunc('week',clock_timestamp() at time zone 'Asia/Ho_Chi_Minh') at time zone 'Asia/Ho_Chi_Minh');
 if period_id is null then raise exception 'Registration unexpectedly busy'; end if;
 generation:=gamification.begin_learning_period_build(period_id,cutoff);
 if gamification.publish_learning_period(period_id,generation) then raise exception 'Published unfinished build'; end if;
 perform gamification.stage_learning_period(period_id,generation);
 if not gamification.publish_learning_period(period_id,generation) then raise exception 'Clean candidate did not publish'; end if;
 if has_function_privilege('authenticated','gamification.stage_learning_period(uuid,bigint)','execute') then
   raise exception 'Learner can build a board'; end if;
 select * into person from board_people where score=80;
 perform set_config('request.jwt.claim.sub',person.user_id::text,true);
 board:=public.get_learning_leaderboard();
 if board->>'status'<>'ready' or board#>>'{me,rank}'<>'3' or jsonb_array_length(board->'top')<>3 then
   raise exception '90/90/80 competition ranking failed: %',board; end if;
 if exists(select from gamification.period_entries e where e.period_id=board_test.period_id and e.generation=board_test.generation and e.value=90 and e.rank<>1) then
   raise exception 'Tie was broken'; end if;
 if board#>>'{me,delta}' is not null then raise exception 'Invented comparison baseline'; end if;
 -- Processing a new source after C cannot invalidate the candidate at C.
 generation:=gamification.begin_learning_period_build(period_id,cutoff);
 perform gamification.stage_learning_period(period_id,generation);
 select input_revision into revision from gamification.periods where id=period_id;
 insert into gamification.activity_receipts(id,user_id,source_kind,source_key,source_version,payload_hash,target_id,
   reward_target_id,mapping_version,occurred_at,local_day,config_id,mode,evidence,processing_status)
 select next_receipt,person.user_id,'vocabulary_rating',next_receipt::text,2,r.payload_hash,r.target_id,r.reward_target_id,
   r.mapping_version,cutoff+interval '10 seconds',((cutoff+interval '10 seconds') at time zone 'Asia/Ho_Chi_Minh')::date,
   r.config_id,'flashcard','{"completion":true}','processed' from gamification.activity_receipts r where r.id=person.receipt_id;
 insert into gamification.xp_ledger(user_id,entitlement_id,allocation_revision,component,receipt_id,delta_xp,effective_at,config_id)
 select person.user_id,person.entitlement_id,2,'base',next_receipt,1,occurred_at,config_id from gamification.activity_receipts where id=next_receipt;
 if (select input_revision from gamification.periods where id=period_id)<>revision then raise exception 'Post-cutoff source invalidated candidate'; end if;
 if not gamification.publish_learning_period(period_id,generation) then raise exception 'Continuous learning starved publish'; end if;
 generation:=gamification.begin_learning_period_build(period_id,clock_timestamp());
 perform gamification.stage_learning_period(period_id,generation);
 if not gamification.publish_learning_period(period_id,generation) then raise exception 'New cutoff did not publish'; end if;
 if public.get_learning_leaderboard()#>>'{me,value}'<>'81' then raise exception 'Next build missed new source'; end if;
 -- Source correction inside C invalidates a completed build; it must be rebuilt.
 generation:=gamification.begin_learning_period_build(period_id,clock_timestamp());
 perform gamification.stage_learning_period(period_id,generation);
 update gamification.activity_receipts set processing_status='error' where id=person.receipt_id;
 if gamification.publish_learning_period(period_id,generation) then raise exception 'Correction race published stale candidate'; end if;
 generation:=gamification.begin_learning_period_build(period_id,clock_timestamp());
 perform gamification.stage_learning_period(period_id,generation);
 if gamification.publish_learning_period(period_id,generation) then raise exception 'Pending source did not block publication'; end if;
 update gamification.activity_receipts set processing_status='processed' where id=person.receipt_id;
 generation:=gamification.begin_learning_period_build(period_id,clock_timestamp());
 perform gamification.stage_learning_period(period_id,generation);
 perform gamification.publish_learning_period(period_id,generation);
 -- Opting out hides the entire stale rank projection until it can be reranked.
 perform public.set_learning_privacy('{"leaderboard":false}',1);
 board:=public.get_learning_leaderboard();
 if board->>'status'<>'updating' or jsonb_array_length(board->'entries')<>0 or board->'me'<>'null'::jsonb then
   raise exception 'Revoked rank leaked from stale snapshot'; end if;
 generation:=gamification.begin_learning_period_build(period_id,clock_timestamp());
 perform gamification.stage_learning_period(period_id,generation);
 perform gamification.publish_learning_period(period_id,generation);
 board:=public.get_learning_leaderboard();
 if board->>'status'<>'ready' or board->'me'<>'null'::jsonb or jsonb_array_length(board->'entries')<>2 then raise exception 'Opt-out rerank failed'; end if;
 if public.get_learning_leaderboard('xp','week',generation-1)->>'status'<>'updating' then raise exception 'Stale generation cursor accepted'; end if;
end $$;
do $$
declare person board_people; session_a uuid:=gen_random_uuid(); session_b uuid:=gen_random_uuid();
 at_time timestamptz:=((clock_timestamp() at time zone 'Asia/Ho_Chi_Minh')::date-1+time '12:00') at time zone 'Asia/Ho_Chi_Minh';
 epoch bigint; baseline date; live_cutoff timestamptz:=clock_timestamp()-interval '1 minute';
 segment uuid:=gen_random_uuid(); board_id uuid; built bigint; before_revision bigint; metric text; lo timestamptz; hi timestamptz;
begin
 select * into person from board_people limit 1;
 perform set_config('request.jwt.claim.sub',person.user_id::text,true);
 select writer_epoch into epoch from gamification.configs where is_active;
 insert into gamification.study_sessions(id,user_id,client_session_key,feature,time_control_version,writer_epoch)
 values(session_a,person.user_id,session_a,'flashcard',0,epoch),(session_b,person.user_id,session_b,'flashcard',0,epoch);
 insert into gamification.time_segments(user_id,session_id,time_control_version,verification_status,first_sequence,last_sequence,
   start_at,end_at,feature,focus,activity_state)
 values(person.user_id,session_a,0,'confirmed',1,2,at_time,at_time+interval '0.6 seconds','flashcard','vocabulary','foreground'),
   (person.user_id,session_a,0,'confirmed',3,4,at_time+interval '1 second',at_time+interval '1.6 seconds','flashcard','vocabulary','foreground'),
   (person.user_id,session_b,0,'confirmed',1,2,at_time,at_time+interval '0.6 seconds','flashcard','vocabulary','foreground');
 if gamification.ranked_active_ms(person.user_id,at_time,at_time+interval '2 seconds')<>1200 then
   raise exception 'Time double counted overlap or rounded each source before summation'; end if;
 baseline:=(at_time at time zone 'Asia/Ho_Chi_Minh')::date-1;
 insert into gamification.learning_days(user_id,local_day,streak_after,longest_after,legacy_verified)
 values(person.user_id,baseline,7,10,true);
 insert into gamification.time_segments(user_id,session_id,time_control_version,verification_status,first_sequence,last_sequence,
   start_at,end_at,feature,focus,activity_state)
 values(person.user_id,session_a,0,'confirmed',5,6,at_time-interval '5 minutes',at_time,'flashcard','vocabulary','foreground');
 if gamification.ranked_regularity(person.user_id,'day',at_time-interval '12 hours',at_time-interval '1 minute')<>0 then
   raise exception 'Historical partial day borrowed later qualification'; end if;
 if gamification.ranked_regularity(person.user_id,'day',at_time-interval '12 hours',at_time)<>8 then
   raise exception 'Qualified current streak did not include verified previous chain'; end if;
 if gamification.ranked_regularity(person.user_id,'all',at_time-interval '10 days',at_time)<>10 then
   raise exception 'All-time regularity lost longest streak'; end if;
 insert into gamification.time_segments(id,user_id,session_id,time_control_version,verification_status,first_sequence,last_sequence,
   start_at,end_at,feature,focus,activity_state)
 values(segment,person.user_id,session_a,0,'confirmed',7,8,live_cutoff-interval '10 seconds',live_cutoff+interval '1 second',
   'flashcard','vocabulary','foreground');
 select starts_at,ends_at into lo,hi from gamification.period_bounds('week',live_cutoff);
 foreach metric in array array['time','regularity'] loop
   board_id:=gamification.register_learning_period('live',metric,'week',lo,hi,lo);
   built:=gamification.begin_learning_period_build(board_id,live_cutoff);
   perform gamification.stage_learning_period(board_id,built);
   select input_revision into before_revision from gamification.periods where id=board_id;
   update gamification.time_segments set end_at=end_at+interval '1 second',last_sequence=last_sequence+1 where id=segment;
   perform gamification.aggregate_time_day(person.user_id,(live_cutoff at time zone 'Asia/Ho_Chi_Minh')::date);
   if (select input_revision from gamification.periods where id=board_id)<>before_revision then
     raise exception 'Coalesced time/day updates after C starved %',metric; end if;
   if not gamification.publish_learning_period(board_id,built) then raise exception 'Post-cutoff time blocked publish'; end if;
 end loop;
end $$;
rollback;
