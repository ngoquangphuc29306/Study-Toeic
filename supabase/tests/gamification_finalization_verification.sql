-- Isolated fixtures only. Never run on production.
begin;
-- Controlled historical projection fixtures, not XP-economy or wall-clock tests.
create temporary table record_people(user_id uuid,target_id uuid,receipt_id uuid,entitlement_id uuid,score integer);
insert into record_people select gen_random_uuid(),gen_random_uuid(),gen_random_uuid(),gen_random_uuid(),score from unnest(array[100,90])score;
insert into auth.users(id) select user_id from record_people;
insert into gamification.configs(effective_at,is_active,writer_epoch,parameters)
 select ((clock_timestamp() at time zone 'Asia/Ho_Chi_Minh')::date-5+time '12:00') at time zone 'Asia/Ho_Chi_Minh',false,9999,parameters
 from gamification.configs where is_active;
do $$ declare person record; launched timestamptz; begin
 select min(effective_at) into launched from gamification.configs;
 for person in select * from record_people loop
   perform set_config('request.jwt.claim.sub',person.user_id::text,true);
   perform gamification.initialize_account(person.user_id);
   update gamification.privacy_history set valid_from=launched,leaderboard=true where user_id=person.user_id;
 end loop;
end $$;
insert into gamification.targets(id,user_id,identity_key,task_kind,reward_target_id)
 select target_id,user_id,sha256(convert_to(user_id::text,'UTF8')),'vocabulary',target_id from record_people;
-- Operator-only fixture seeding: production clients cannot backdate an admission.
alter table gamification.activity_receipts disable trigger receipt_admission;
insert into gamification.activity_receipts(id,user_id,source_kind,source_key,source_version,payload_hash,target_id,
 reward_target_id,mapping_version,occurred_at,received_at,local_day,config_id,mode,evidence,processing_status)
 select b.receipt_id,b.user_id,'vocabulary_rating',b.receipt_id::text,1,sha256(convert_to(b.user_id::text,'UTF8')),
 b.target_id,b.target_id,1,c.effective_at+interval '1 hour',c.effective_at+interval '1 hour',
 (c.effective_at at time zone 'Asia/Ho_Chi_Minh')::date,c.id,'flashcard','{"completion":true}','processed'
 from record_people b cross join gamification.configs c where c.writer_epoch=9999;
set constraints all immediate;
alter table gamification.activity_receipts enable trigger receipt_admission;
set constraints all deferred;
insert into gamification.xp_entitlements(id,user_id,reward_target_id,local_day)
 select b.entitlement_id,b.user_id,b.target_id,r.local_day from record_people b join gamification.activity_receipts r on r.id=b.receipt_id;
insert into gamification.xp_ledger(user_id,entitlement_id,allocation_revision,component,receipt_id,delta_xp,effective_at,config_id)
 select b.user_id,b.entitlement_id,1,'base',r.id,b.score,r.occurred_at,r.config_id from record_people b
 join gamification.activity_receipts r on r.id=b.receipt_id;
do $$
declare launched timestamptz; c1 timestamptz; c2 timestamptz; c3 timestamptz;
 p1 uuid; p2 uuid; p3 uuid; window_period uuid; g bigint; proposal jsonb; alice uuid; bob uuid; actor record; original_holder uuid;
 affected_cutoff timestamptz; affected_period uuid;
begin
 select min(effective_at) into launched from gamification.configs;
 c1:=(date_trunc('day',launched at time zone 'Asia/Ho_Chi_Minh')+interval '1 day') at time zone 'Asia/Ho_Chi_Minh';
 c2:=c1+interval '1 day'; c3:=c2+interval '1 day';
 select user_id into alice from record_people where score=100;
 select user_id into bob from record_people where score=90;
 -- Alice leaves after C1; the historic threshold remains100 even if Bob now leads90.
 update gamification.privacy_history set valid_until=c1+interval '1 hour' where user_id=alice and valid_until is null;
 insert into gamification.privacy_history(user_id,version,valid_from) values(alice,1,c1+interval '1 hour');
 update gamification.account_state set privacy_version=1 where user_id=alice;
 p3:=gamification.register_learning_period('record_cutoff','xp','all',launched,null,c3);
 g:=gamification.begin_learning_period_build(p3,c3); perform gamification.stage_learning_period(p3,g);
 if gamification.prepare_learning_records(p3,g) is not null then raise exception 'Record skipped missing predecessor'; end if;
 p1:=gamification.register_learning_period('record_cutoff','xp','all',launched,null,c1);
 g:=gamification.begin_learning_period_build(p1,c1);
 update gamification.activity_receipts set processing_status='error' where user_id=alice;
 perform gamification.stage_learning_period(p1,g);
 if gamification.prepare_learning_records(p1,g) is not null then raise exception 'Pending source created false record'; end if;
 update gamification.activity_receipts set processing_status='processed' where user_id=alice;
 g:=gamification.begin_learning_period_build(p1,c1); perform gamification.stage_learning_period(p1,g);
 proposal:=gamification.prepare_learning_records(p1,g);
 if gamification.publish_learning_period(p1,g) then raise exception 'Generic publish bypassed record transaction'; end if;
 if not gamification.confirm_learning_records(p1,g,proposal) then raise exception 'First record did not publish'; end if;
 select id into original_holder from gamification.record_holders where user_id=alice and ended_cutoff is null;
 if original_holder is null or exists(select from gamification.record_holders where user_id=bob) then raise exception 'False first record'; end if;
 if not gamification.confirm_learning_records(p1,g,proposal) or (select count(*) from gamification.record_holders)<>1 then
   raise exception 'Record retry duplicated honor'; end if;
 p2:=gamification.register_learning_period('record_cutoff','xp','all',launched,null,c2);
 g:=gamification.begin_learning_period_build(p2,c2); perform gamification.stage_learning_period(p2,g);
 proposal:=gamification.prepare_learning_records(p2,g);
 if not gamification.confirm_learning_records(p2,g,proposal) then raise exception 'Second cutoff did not publish'; end if;
 if exists(select from gamification.record_holders where user_id=bob) or not exists(select from gamification.record_holders
   where id=original_holder and record_value=100 and ended_cutoff is null) then raise exception 'Opt-out transferred100 record to90'; end if;
 -- Bob reaches the historical threshold at C3 and becomes a co-holder.
 select * into actor from record_people where user_id=bob;
 insert into gamification.xp_ledger(user_id,entitlement_id,allocation_revision,component,receipt_id,delta_xp,effective_at,config_id)
 select bob,actor.entitlement_id,2,'base',actor.receipt_id,10,c3-interval '1 hour',config_id from gamification.activity_receipts where id=actor.receipt_id;
 g:=gamification.begin_learning_period_build(p3,c3); perform gamification.stage_learning_period(p3,g);
 proposal:=gamification.prepare_learning_records(p3,g);
 update gamification.periods set state='correction_pending',input_revision=input_revision+1 where id=p2;
 if gamification.confirm_learning_records(p3,g,proposal) then raise exception 'Changed predecessor accepted'; end if;
 -- Reconfirm predecessor, then rebuild the dependent cutoff from a fresh snapshot.
 g:=gamification.begin_learning_period_build(p2,c2); perform gamification.stage_learning_period(p2,g);
 proposal:=gamification.prepare_learning_records(p2,g); perform gamification.confirm_learning_records(p2,g,proposal);
 g:=gamification.begin_learning_period_build(p3,c3); perform gamification.stage_learning_period(p3,g);
 proposal:=gamification.prepare_learning_records(p3,g);
 if not gamification.confirm_learning_records(p3,g,proposal) then raise exception 'Co-record did not publish'; end if;
 if (select count(*) from gamification.record_holders where ended_cutoff is null and record_value=100)<>2 then raise exception 'Missing co-holder'; end if;
 if not exists(select from gamification.record_holders where id=original_holder and established_cutoff=c1) then
   raise exception 'Continuous holder interval was replaced'; end if;
 -- A real source correction invalidates and rebuilds only the affected historical suffix.
 select * into actor from record_people where user_id=alice;
 update gamification.activity_receipts set validity='excluded' where id=actor.receipt_id;
 insert into gamification.xp_ledger(user_id,entitlement_id,allocation_revision,component,receipt_id,delta_xp,effective_at,config_id)
 select alice,actor.entitlement_id,2,'base',actor.receipt_id,-100,occurred_at,config_id from gamification.activity_receipts where id=actor.receipt_id;
 foreach affected_cutoff in array array[c1,c2,c3] loop
   select id into affected_period from gamification.periods where kind='record_cutoff' and criterion='xp' and slot_at=affected_cutoff;
   if (select state from gamification.periods where id=affected_period)<>'correction_pending' then raise exception 'Dependent record was not invalidated'; end if;
   g:=gamification.begin_learning_period_build(affected_period,affected_cutoff); perform gamification.stage_learning_period(affected_period,g);
   proposal:=gamification.prepare_learning_records(affected_period,g);
   if not gamification.confirm_learning_records(affected_period,g,proposal) then raise exception 'Corrected record suffix did not publish'; end if;
 end loop;
 if (select count(*) from gamification.record_holders h where coalesce(to_jsonb(h)->>'validity','valid')='valid')<>1 or not exists(select from gamification.record_holders
   where user_id=bob and established_cutoff=c1 and record_value=100 and ended_cutoff is null) then raise exception 'Record correction retained false holder or duplicated interval'; end if;
 window_period:=gamification.register_learning_period('final','time','week',c1-interval '7 days',c1,c1);
 update gamification.periods set receive_until=clock_timestamp()+interval '1 hour' where id=window_period;
 g:=gamification.begin_learning_period_build(window_period,c1);
 if gamification.stage_learning_period(window_period,g) then raise exception 'Window closed too early'; end if;
 update gamification.periods set receive_until=clock_timestamp()-interval '1 second' where id=window_period;
 if gamification.publish_learning_period(window_period,g) then raise exception 'Clock alone promoted an unverified candidate'; end if;
 g:=gamification.begin_learning_period_build(window_period,c1); perform gamification.stage_learning_period(window_period,g);
 if not gamification.publish_learning_period(window_period,g) then raise exception 'Fresh post-window snapshot did not publish'; end if;
end $$;
do $$ declare stamp timestamptz; begin
 stamp:=gamification.admit_learning_source();
 if abs(extract(epoch from(clock_timestamp()-stamp)))>1 then raise exception 'Admission did not use server clock'; end if;
 if not gamification.learning_admission_clear(date_trunc('day',clock_timestamp())) then
   raise exception 'Unrelated current-day admission blocked an older cutoff'; end if;
end $$;
-- Every day in a historical regularity period must honor the receipt deadline.
do $$
declare u uuid:=gen_random_uuid(); s uuid:=gen_random_uuid(); late uuid:=gen_random_uuid(); epoch bigint;
 d date:=(clock_timestamp() at time zone 'Asia/Ho_Chi_Minh')::date-8; cutoff timestamptz; deadline timestamptz;
begin
 insert into auth.users(id) values(u); perform gamification.initialize_account(u);
 cutoff:=(d+3)::timestamp at time zone 'Asia/Ho_Chi_Minh'; deadline:=cutoff+interval '1 day';
 select writer_epoch into epoch from gamification.configs where is_active;
 insert into gamification.learning_days(user_id,local_day,legacy_verified,freeze_balance_after) values(u,d,true,1);
 insert into gamification.study_sessions(id,user_id,client_session_key,feature,time_control_version,writer_epoch)
 values(s,u,s,'flashcard',0,epoch);
 insert into gamification.time_segments(id,user_id,session_id,time_control_version,verification_status,first_sequence,last_sequence,
   start_at,end_at,feature,focus,activity_state)
 values(late,u,s,0,'confirmed',1,2,(d+1)::timestamp at time zone 'Asia/Ho_Chi_Minh',
   ((d+1)::timestamp at time zone 'Asia/Ho_Chi_Minh')+interval '5 minutes','flashcard','vocabulary','foreground');
 update gamification.time_segments set received_at=deadline+interval '1 second' where id=late;
 insert into gamification.time_segments(user_id,session_id,time_control_version,verification_status,first_sequence,last_sequence,
   start_at,end_at,feature,focus,activity_state)
 values(u,s,0,'confirmed',3,4,(d+2)::timestamp at time zone 'Asia/Ho_Chi_Minh',
   ((d+2)::timestamp at time zone 'Asia/Ho_Chi_Minh')+interval '5 minutes','flashcard','vocabulary','foreground');
 update gamification.time_segments set received_at=deadline-interval '1 second' where user_id=u and id<>late;
 insert into gamification.learning_days(user_id,local_day,active_ms,feature_ms,focus_ms,streak_after,longest_after)
 values(u,d+1,300000,'{"flashcard":300000}','{"vocabulary":300000}',1,1),
   (u,d+2,300000,'{"flashcard":300000}','{"vocabulary":300000}',2,2);
 if gamification.ranked_regularity(u,'week',d::timestamp at time zone 'Asia/Ho_Chi_Minh',cutoff,deadline)<>1 then
   raise exception 'Earlier-day late data changed finalized Learning Days'; end if;
 if gamification.ranked_regularity(u,'all',d::timestamp at time zone 'Asia/Ho_Chi_Minh',cutoff,deadline)<>1 then
   raise exception 'Earlier-day late data changed finalized Longest Streak'; end if;
end $$;
rollback;
