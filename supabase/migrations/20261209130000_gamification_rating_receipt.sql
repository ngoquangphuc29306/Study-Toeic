-- Preserve the existing SRS implementation; all source and receipt writes share
-- the wrapper transaction. This migration does not activate a production cutover.
alter function public.submit_vocabulary_rating(uuid,text,uuid) set schema gamification;
alter function gamification.submit_vocabulary_rating(uuid,text,uuid) rename to apply_vocabulary_rating;
revoke all on function gamification.apply_vocabulary_rating(uuid,text,uuid) from public,anon,authenticated,service_role;

create function gamification.source_gate() returns void
language sql set search_path=pg_catalog as $$
  select pg_advisory_xact_lock_shared(hashtext('gamification.cutover'),0)
$$;

create function public.submit_vocabulary_rating(
  p_vocabulary_id uuid, p_rating text, p_idempotency_key uuid
) returns json language plpgsql security definer set search_path=pg_catalog as $$
declare
  actor uuid := auth.uid();
  cfg gamification.configs;
  prior gamification.activity_receipts;
  due_before timestamptz;
  result json;
  reviewed timestamptz;
  target uuid;
  fingerprint bytea;
  request_hash bytea;
  receipt uuid;
  word_value text;
begin
  if actor is null then raise exception 'Not authenticated' using errcode='42501'; end if;
  if p_vocabulary_id is null or p_idempotency_key is null or p_rating is null
     or p_rating not in ('again','hard','good','easy','mastered') then
    raise exception 'Invalid rating payload' using errcode='22023';
  end if;
  perform gamification.source_gate();
  select * into strict cfg from gamification.configs where is_active;
  perform gamification.writer_gate(cfg.id);
  perform gamification.initialize_account(actor);
  perform 1 from gamification.account_state where user_id=actor for update;
  request_hash := sha256(convert_to(jsonb_build_array(p_vocabulary_id,p_rating)::text,'UTF8'));
  select * into prior from gamification.activity_receipts
    where user_id=actor and source_kind='vocabulary_rating' and source_key=p_idempotency_key::text;
  if found then
    if prior.payload_hash <> request_hash then
      return json_build_object('status','idempotency_conflict','message','Rating payload changed');
    end if;
    -- review_logs may have cascaded when the vocabulary was deleted.
    if not exists(select from public.review_logs where user_id=actor and idempotency_key=p_idempotency_key) then
      return json_build_object('status','source_deleted','activity',
        json_build_object('status',case when prior.processing_status='processed' then 'confirmed' else 'pending' end,
          'reference',prior.id),'lesson_saved',true);
    end if;
    result := gamification.apply_vocabulary_rating(p_vocabulary_id,p_rating,p_idempotency_key);
    return (result::jsonb || jsonb_build_object('activity',jsonb_build_object(
      'status',case when prior.processing_status='processed' then 'confirmed' else 'pending' end,
      'reference',prior.id)))::json;
  end if;
  select next_review_at into due_before from public.user_vocab_progress
    where user_id=actor and vocabulary_id=p_vocabulary_id;
  result := gamification.apply_vocabulary_rating(p_vocabulary_id,p_rating,p_idempotency_key);
  -- Old idempotency records remain old; retries cannot turn pre-launch learning into XP.
  if result->>'status' <> 'success' then return result; end if;
  select reviewed_at into strict reviewed from public.review_logs
    where user_id=actor and idempotency_key=p_idempotency_key;
  select word into strict word_value from public.vocabularies where id=p_vocabulary_id and user_id=actor;
  fingerprint := sha256(convert_to('vocabulary:' || lower(regexp_replace(btrim(word_value),'\s+',' ','g')),'UTF8'));
  select target_id into target from gamification.target_aliases
    where user_id=actor and source_kind='vocabulary' and source_key=p_vocabulary_id::text;
  if target is null then
    select id into target from gamification.targets where user_id=actor and identity_key=fingerprint;
  end if;
  if target is null then
    target := gen_random_uuid();
    insert into gamification.targets(id,user_id,identity_key,task_kind,reward_target_id)
      values(target,actor,fingerprint,'vocabulary',target);
  end if;
  insert into gamification.target_aliases(user_id,source_kind,source_key,target_id)
    values(actor,'vocabulary',p_vocabulary_id::text,target) on conflict do nothing;
  insert into gamification.activity_receipts(user_id,source_kind,source_key,source_version,
    payload_hash,target_id,reward_target_id,mapping_version,occurred_at,local_day,config_id,
    mode,due_at_before,due_eligible,rating,evidence)
  select actor,'vocabulary_rating',p_idempotency_key::text,1,request_hash,t.id,t.reward_target_id,
    t.mapping_version,reviewed,(reviewed at time zone 'Asia/Ho_Chi_Minh')::date,cfg.id,
    'flashcard',due_before,coalesce(due_before<=reviewed,false),p_rating,'{"completion":true}'::jsonb
  from gamification.targets t where t.id=target
  returning id into receipt;
  update gamification.account_state set source_version=source_version+1 where user_id=actor;
  return (result::jsonb || jsonb_build_object('activity',
    jsonb_build_object('status','pending','reference',receipt)))::json;
end $$;

-- Helpers run with explicit table policies and narrow grants.
grant usage on schema auth, public to gamification_writer;
grant execute on function auth.uid() to gamification_writer;
grant execute on function gamification.source_gate(),gamification.writer_gate(uuid),
  gamification.initialize_account(uuid),gamification.apply_vocabulary_rating(uuid,text,uuid),
  gamification.mode_codes(),gamification.is_receipt_evidence(jsonb),
  gamification.is_bounded_object(jsonb,int)
  to gamification_writer;
grant select on public.review_logs, public.vocabularies, public.user_vocab_progress to gamification_writer;
create policy gamification_reads_review on public.review_logs for select to gamification_writer
  using(user_id=auth.uid());
create policy gamification_reads_vocab on public.vocabularies for select to gamification_writer
  using(user_id=auth.uid());
create policy gamification_reads_progress on public.user_vocab_progress for select to gamification_writer
  using(user_id=auth.uid());
grant update on gamification.account_state to gamification_writer;
create policy writer_updates_account on gamification.account_state for update to gamification_writer
  using(user_id=auth.uid()) with check(user_id=auth.uid());
grant select,insert on gamification.targets,gamification.target_aliases,
  gamification.activity_receipts to gamification_writer;
create policy writer_reads_targets on gamification.targets for select to gamification_writer using(user_id=auth.uid());
create policy writer_inserts_targets on gamification.targets for insert to gamification_writer with check(user_id=auth.uid());
create policy writer_reads_aliases on gamification.target_aliases for select to gamification_writer using(user_id=auth.uid());
create policy writer_inserts_aliases on gamification.target_aliases for insert to gamification_writer with check(user_id=auth.uid());
create policy writer_reads_receipts on gamification.activity_receipts for select to gamification_writer using(user_id=auth.uid());
create policy writer_inserts_receipts on gamification.activity_receipts for insert to gamification_writer with check(user_id=auth.uid());
grant create on schema public to gamification_writer;
alter function public.submit_vocabulary_rating(uuid,text,uuid) owner to gamification_writer;
revoke all on function public.submit_vocabulary_rating(uuid,text,uuid) from public,anon,service_role;
grant execute on function public.submit_vocabulary_rating(uuid,text,uuid) to authenticated;
revoke all on function gamification.source_gate() from public,anon,authenticated,service_role;

create function public.reset_vocabulary_progress(p_vocabulary_id uuid default null)
returns void language plpgsql security definer set search_path=pg_catalog as $$
declare actor uuid:=auth.uid();
begin
  if actor is null then raise exception 'Not authenticated' using errcode='42501'; end if;
  perform gamification.source_gate();
  perform gamification.initialize_account(actor);
  perform 1 from gamification.account_state where user_id=actor for update;
  delete from public.user_vocab_progress
    where user_id=actor and (p_vocabulary_id is null or vocabulary_id=p_vocabulary_id);
  -- Target/receipt/entitlement history intentionally survives an SRS reset.
end $$;
grant delete on public.user_vocab_progress to gamification_writer;
create policy gamification_resets_progress on public.user_vocab_progress for delete to gamification_writer
  using(user_id=auth.uid());
alter function public.reset_vocabulary_progress(uuid) owner to gamification_writer;
revoke create on schema public from gamification_writer;
revoke all on function public.reset_vocabulary_progress(uuid) from public,anon,service_role;
grant execute on function public.reset_vocabulary_progress(uuid) to authenticated;
-- The receipt's pre-rating due evidence is trustworthy only when clients
-- cannot rewrite the SRS schedule or bypass the serialized reset RPC.
revoke insert,update,delete on public.user_vocab_progress from authenticated,anon;
