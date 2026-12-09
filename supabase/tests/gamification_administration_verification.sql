-- Isolated fixtures only. Never run against production.
begin;
insert into auth.users(id,raw_app_meta_data) values
 ('d1000000-0000-4000-8000-000000000301','{"achievement_admin":true}'),
 ('d1000000-0000-4000-8000-000000000302','{"game_moderator":true}');
select set_config('request.jwt.claim.sub','d1000000-0000-4000-8000-000000000302',true);
set local role authenticated;
do $$ begin
 if public.has_learning_admin_access() then raise exception 'Game moderator inherited achievement access'; end if;
 begin
   perform public.inspect_learning_account('d1000000-0000-4000-8000-000000000001'); raise exception 'Unauthorized inspect';
 exception when insufficient_privilege then null; end;
 begin
   perform public.preview_learning_adjustment('d1000000-0000-4000-8000-000000000001','receipt',gen_random_uuid(),'exclude','Reason');
   raise exception 'Unauthorized preview';
 exception when insufficient_privilege then null; end;
 begin
   perform public.apply_learning_adjustment('d1000000-0000-4000-8000-000000000001','receipt',gen_random_uuid(),'exclude','Reason',0,md5('denied'),gen_random_uuid());
   raise exception 'Unauthorized apply';
 exception when insufficient_privilege then null; end;
end $$;
reset role;
create temporary table admin_srs_before as select * from public.user_vocab_progress;
select set_config('request.jwt.claim.sub','d1000000-0000-4000-8000-000000000301',true);
set local role authenticated;
do $$
declare subject uuid:='d1000000-0000-4000-8000-000000000001'; source uuid;
 initial jsonb; preview jsonb; applied jsonb; replay jsonb; key uuid:=gen_random_uuid();
begin
 initial:=public.inspect_learning_account(subject);
 source:=(initial#>>'{receipts,0,id}')::uuid;
 preview:=public.preview_learning_adjustment(subject,'receipt',source,'exclude','Invalid source confirmed');
 if public.inspect_learning_account(subject)<>initial then raise exception 'Preview persisted changes'; end if;
 applied:=public.apply_learning_adjustment(subject,'receipt',source,'exclude','Invalid source confirmed',
   (preview->>'expectedVersion')::bigint,preview->>'expectedFingerprint',key);
 replay:=public.apply_learning_adjustment(subject,'receipt',source,'exclude','Invalid source confirmed',
   (preview->>'expectedVersion')::bigint,preview->>'expectedFingerprint',key);
 if applied<>replay then raise exception 'Apply replay differs'; end if;
 begin
   perform public.apply_learning_adjustment(subject,'receipt',source,'restore','Different request',
     (preview->>'expectedVersion')::bigint,preview->>'expectedFingerprint',key); raise exception 'Key reused with changed payload';
 exception when invalid_parameter_value then null; end;
 begin
   perform public.apply_learning_adjustment(subject,'receipt',source,'restore','Old preview',
     (preview->>'expectedVersion')::bigint,preview->>'expectedFingerprint',gen_random_uuid()); raise exception 'Old preview accepted';
 exception when serialization_failure then null; end;
 preview:=public.preview_learning_adjustment(subject,'receipt',source,'restore','Exclusion was mistaken');
 perform public.apply_learning_adjustment(subject,'receipt',source,'restore','Exclusion was mistaken',
   (preview->>'expectedVersion')::bigint,preview->>'expectedFingerprint',gen_random_uuid());
 if (public.inspect_learning_account(subject)#>>'{summary,totalXp}')::bigint <>
   (initial#>>'{summary,totalXp}')::bigint then raise exception 'Restore failed to recover XP'; end if;
end $$;
reset role;
do $$ begin
 if exists((select * from public.user_vocab_progress except select * from admin_srs_before)
   union all (select * from admin_srs_before except select * from public.user_vocab_progress)) then raise exception 'SRS changed'; end if;
 if (select count(*) from gamification.adjustments where user_id='d1000000-0000-4000-8000-000000000001')<>2 then
   raise exception 'Missing or duplicate audit'; end if;
 if exists(select from gamification.activity_receipts r where r.validity='excluded'
   and (select coalesce(sum(delta_xp),0) from gamification.xp_ledger where receipt_id=r.id)<>0) then
   raise exception 'Excluded XP remains'; end if;
end $$;
select set_config('request.jwt.claim.sub','d1000000-0000-4000-8000-000000000001',true);
set local role authenticated;
do $$ begin
 if jsonb_array_length(public.get_learning_adjustment_history())<>2 then raise exception 'Owner cannot review adjustment'; end if;
end $$;
reset role;
-- Same real-time span with two independent sources must survive removing only one.
insert into gamification.study_sessions(id,user_id,client_session_key,feature,time_control_version,writer_epoch)
 select seed.id,'d1000000-0000-4000-8000-000000000001',seed.id,'flashcard',0,c.writer_epoch
 from unnest(array['d1000000-0000-4000-8000-000000000311'::uuid,'d1000000-0000-4000-8000-000000000312'::uuid])seed(id)
 cross join gamification.configs c where c.is_active;
insert into gamification.time_segments(id,user_id,session_id,time_control_version,verification_status,
 first_sequence,last_sequence,start_at,end_at,feature,focus,activity_state)
 select s.id,'d1000000-0000-4000-8000-000000000001',s.id,0,'confirmed',1,2,
 (date_trunc('day',clock_timestamp() at time zone 'Asia/Ho_Chi_Minh')+interval '1 hour') at time zone 'Asia/Ho_Chi_Minh',
 (date_trunc('day',clock_timestamp() at time zone 'Asia/Ho_Chi_Minh')+interval '1 hour 5 minutes') at time zone 'Asia/Ho_Chi_Minh',
 'flashcard','vocabulary','foreground' from gamification.study_sessions s
 where s.id in ('d1000000-0000-4000-8000-000000000311','d1000000-0000-4000-8000-000000000312');
select gamification.aggregate_time_day('d1000000-0000-4000-8000-000000000001',(clock_timestamp() at time zone 'Asia/Ho_Chi_Minh')::date);
select set_config('request.jwt.claim.sub','d1000000-0000-4000-8000-000000000301',true);
set local role authenticated;
do $$
declare subject uuid:='d1000000-0000-4000-8000-000000000001'; preview jsonb; source uuid; initial_xp bigint;
begin
 initial_xp:=(public.inspect_learning_account(subject)#>>'{summary,totalXp}')::bigint;
 for source in select (r->>'id')::uuid from jsonb_array_elements(public.inspect_learning_account(subject)->'receipts')r loop
   preview:=public.preview_learning_adjustment(subject,'receipt',source,'exclude','Remove incorrect source');
   perform public.apply_learning_adjustment(subject,'receipt',source,'exclude','Remove incorrect source',
     (preview->>'expectedVersion')::bigint,preview->>'expectedFingerprint',gen_random_uuid());
 end loop;
 if public.inspect_learning_account(subject)#>>'{summary,totalXp}'<>'0' then raise exception 'XP not reversed after all sources excluded'; end if;
 for source in select (r->>'id')::uuid from jsonb_array_elements(public.inspect_learning_account(subject)->'receipts')r loop
   preview:=public.preview_learning_adjustment(subject,'receipt',source,'restore','Restore verified source');
   perform public.apply_learning_adjustment(subject,'receipt',source,'restore','Restore verified source',
     (preview->>'expectedVersion')::bigint,preview->>'expectedFingerprint',gen_random_uuid());
 end loop;
 if (public.inspect_learning_account(subject)#>>'{summary,totalXp}')::bigint<>initial_xp then raise exception 'XP restore drift'; end if;
 preview:=public.preview_learning_adjustment(subject,'time','d1000000-0000-4000-8000-000000000311','exclude','Wrong time source');
 perform public.apply_learning_adjustment(subject,'time','d1000000-0000-4000-8000-000000000311','exclude','Wrong time source',
   (preview->>'expectedVersion')::bigint,preview->>'expectedFingerprint',gen_random_uuid());
 if (public.inspect_learning_account(subject)#>>'{summary,activeMs}')::bigint<300000 then raise exception 'Valid overlap was lost'; end if;
end $$;
reset role;
do $$ begin
 if exists((select * from public.user_vocab_progress except select * from admin_srs_before)
   union all (select * from admin_srs_before except select * from public.user_vocab_progress)) then raise exception 'SRS changed after time correction'; end if;
end $$;
-- A missing allocation can be reprocessed only from an existing, valid receipt.
update gamification.activity_receipts set processing_status='error' where id=(select id from gamification.activity_receipts
 where user_id='d1000000-0000-4000-8000-000000000001' order by id limit 1);
set local role authenticated;
do $$
declare subject uuid:='d1000000-0000-4000-8000-000000000001'; source uuid; preview jsonb; before_xp bigint;
begin
 source:=(select (r->>'id')::uuid from jsonb_array_elements(public.inspect_learning_account(subject)->'receipts')r
   where r->>'processing_status'='error');
 before_xp:=(public.inspect_learning_account(subject)#>>'{summary,totalXp}')::bigint;
 preview:=public.preview_learning_adjustment(subject,'receipt',source,'add','Reprocess confirmed missing allocation');
 perform public.apply_learning_adjustment(subject,'receipt',source,'add','Reprocess confirmed missing allocation',
   (preview->>'expectedVersion')::bigint,preview->>'expectedFingerprint',gen_random_uuid());
 if (public.inspect_learning_account(subject)#>>'{summary,totalXp}')::bigint<>before_xp then raise exception 'Reprocess duplicated XP'; end if;
end $$;
reset role;
-- A background allocation may change derived state without changing source_version.
do $$
declare subject uuid:='d1000000-0000-4000-8000-000000000001'; r gamification.activity_receipts; preview jsonb;
begin
 select * into strict r from gamification.activity_receipts where user_id=subject order by id limit 1;
 perform set_config('request.jwt.claim.sub','d1000000-0000-4000-8000-000000000301',true);
 preview:=public.preview_learning_adjustment(subject,'receipt',r.id,'exclude','Check derived state');
 perform set_config('request.jwt.claim.sub',subject::text,true);
 perform gamification.allocate_flashcard_target(subject,r.reward_target_id);
 if (select source_version from gamification.account_state where user_id=subject)<>(preview->>'expectedVersion')::bigint then
   raise exception 'Fixture changed source version'; end if;
 perform set_config('request.jwt.claim.sub','d1000000-0000-4000-8000-000000000301',true);
 begin
   perform public.apply_learning_adjustment(subject,'receipt',r.id,'exclude','Check derived state',
     (preview->>'expectedVersion')::bigint,preview->>'expectedFingerprint',gen_random_uuid());
   raise exception 'Preview accepted after derived state changed';
 exception when serialization_failure then null; end;
end $$;
update auth.users set raw_app_meta_data='{}' where id='d1000000-0000-4000-8000-000000000301';
set local role authenticated;
do $$ begin
 if public.has_learning_admin_access() then raise exception 'Revoked administrator remains authorized'; end if;
end $$;
rollback;
