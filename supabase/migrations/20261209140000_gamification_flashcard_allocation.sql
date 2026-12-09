create function gamification.level_progress(p_xp bigint, p_config jsonb) returns jsonb
language plpgsql immutable set search_path=pg_catalog as $$
declare lvl bigint:=1; remaining bigint:=p_xp; cost bigint;
begin
  if p_xp<0 then raise exception 'Negative XP' using errcode='22023'; end if;
  loop
    cost:=least((p_config->>'base')::bigint+(lvl-1)*(p_config->>'step')::bigint,(p_config->>'cap')::bigint);
    exit when remaining<cost or cost=(p_config->>'cap')::bigint;
    remaining:=remaining-cost; lvl:=lvl+1;
  end loop;
  if cost=(p_config->>'cap')::bigint then
    lvl:=lvl+remaining/cost; remaining:=remaining%cost;
  end if;
  return jsonb_build_object('level',lvl,'xpIntoLevel',remaining,'xpToNextLevel',cost-remaining,'totalXp',p_xp);
end $$;

-- Foundation slice supports the flashcard receipt adapter. Other task adapters
-- and objective-evidence bonuses are introduced by T05 and their source tasks.
create function gamification.allocate_flashcard_target(p_user uuid,p_target uuid)
returns void language plpgsql security definer set search_path=pg_catalog as $$
declare
  r gamification.activity_receipts;
  e gamification.xp_entitlements;
  day_seen date; last_base timestamptz; price int; base int; bonus int;
  component_name text; desired int; previous int;
  params jsonb;
begin
  perform gamification.source_gate();
  perform 1 from gamification.account_state where user_id=p_user for update;
  for r in select * from gamification.activity_receipts
    where user_id=p_user and reward_target_id=p_target and source_kind='vocabulary_rating'
      and validity='valid' order by occurred_at,id
  loop
    select parameters into strict params from gamification.configs where id=r.config_id;
    if day_seen is distinct from r.local_day then
      insert into gamification.xp_entitlements(user_id,reward_target_id,local_day)
        values(p_user,p_target,r.local_day) on conflict (user_id,reward_target_id,local_day) where active do nothing;
      update gamification.xp_entitlements set first_base_receipt_id=null,first_base_at=null,base_xp=0,
        bonus_receipt_id=null,bonus_target_id=null,bonus_kind=null,bonus_xp=0,revision=revision+1
        where user_id=p_user and reward_target_id=p_target and local_day=r.local_day and active
        returning * into e;
      day_seen:=r.local_day;
    end if;
    base:=0; bonus:=0;
    if r.occurred_at >= (select xp_started_at from gamification.account_state where user_id=p_user) then
      price:=(params->'mode_xp'->>r.mode)::int;
      if e.first_base_at is not null or r.due_eligible or last_base is null
         or r.occurred_at >= last_base+make_interval(hours=>(params->>'base_window_hours')::int) then
        base:=greatest(price-e.base_xp,0);
        if base>0 then
          if e.first_base_at is null then
            e.first_base_at:=r.occurred_at; e.first_base_receipt_id:=r.id; last_base:=r.occurred_at;
          end if;
          e.base_xp:=e.base_xp+base;
        end if;
      end if;
      if r.due_eligible and e.bonus_xp=0 then
        bonus:=1; e.bonus_xp:=1; e.bonus_kind:='due';
        e.bonus_receipt_id:=r.id; e.bonus_target_id:=r.target_id;
      end if;
    end if;
    update gamification.xp_entitlements set first_base_at=e.first_base_at,
      first_base_receipt_id=e.first_base_receipt_id,base_xp=e.base_xp,
      bonus_receipt_id=e.bonus_receipt_id,bonus_target_id=e.bonus_target_id,
      bonus_kind=e.bonus_kind,bonus_xp=e.bonus_xp where id=e.id;
    foreach component_name in array array['base','bonus'] loop
      desired:=case when component_name='base' then base else bonus end;
      select coalesce(sum(delta_xp),0) into previous from gamification.xp_ledger
        where user_id=p_user and receipt_id=r.id and component=component_name;
      if desired<>previous then
        insert into gamification.xp_ledger(user_id,entitlement_id,allocation_revision,component,
          receipt_id,delta_xp,effective_at,config_id)
        values(p_user,e.id,e.revision,component_name,r.id,desired-previous,r.occurred_at,r.config_id);
      end if;
    end loop;
    update gamification.activity_receipts set processing_status='processed',processed_version=source_version,
      retry_at=null,error_code=null where id=r.id;
  end loop;
  update gamification.account_state set total_xp=(
    select coalesce(sum(delta_xp),0) from gamification.xp_ledger where user_id=p_user
  ),derived_version=case when not exists(
    select from gamification.activity_receipts where user_id=p_user and processing_status<>'processed'
  ) then source_version else derived_version end where user_id=p_user;
end $$;

create function public.process_learning_activity(p_reference uuid) returns void
language plpgsql security definer set search_path=pg_catalog as $$
declare r gamification.activity_receipts;
begin
  if auth.uid() is null then raise insufficient_privilege; end if;
  perform gamification.source_gate();
  perform 1 from gamification.account_state where user_id=auth.uid() for update;
  select * into r from gamification.activity_receipts where id=p_reference and user_id=auth.uid();
  if not found then raise exception 'Activity not found' using errcode='42501'; end if;
  perform gamification.allocate_flashcard_target(r.user_id,r.reward_target_id);
end $$;

create function public.get_learning_progress(p_view text,p_reference uuid) returns jsonb
language plpgsql security definer set search_path=pg_catalog as $$
declare r gamification.activity_receipts; total bigint; earned bigint; curve jsonb; progress jsonb;
begin
  if auth.uid() is null then raise insufficient_privilege; end if;
  if p_view<>'session' or p_view is null then raise invalid_parameter_value; end if;
  select * into r from gamification.activity_receipts where id=p_reference and user_id=auth.uid();
  if not found then raise exception 'Activity not found' using errcode='42501'; end if;
  if r.processing_status<>'processed' then
    return jsonb_build_object('status','pending','reference',r.id,'asOf',clock_timestamp(),'lessonSaved',true,'xp',null);
  end if;
  select total_xp into total from gamification.account_state where user_id=r.user_id;
  select parameters->'level' into curve from gamification.configs where id=r.config_id;
  select greatest(coalesce(sum(delta_xp),0),0) into earned from gamification.xp_ledger where receipt_id=r.id and user_id=r.user_id;
  progress:=gamification.level_progress(total,curve);
  return jsonb_build_object('status','confirmed','reference',r.id,'asOf',clock_timestamp(),'lessonSaved',true,
    'xp',jsonb_build_object('xpDelta',earned,'totalXp',total,'levelProgress',progress,
      'leveledUp',(progress->>'level')::bigint>(gamification.level_progress(total-earned,curve)->>'level')::bigint));
end $$;

grant select,insert,update on gamification.xp_entitlements to gamification_writer;
grant select,insert on gamification.xp_ledger to gamification_writer;
grant update on gamification.activity_receipts to gamification_writer;
create policy writer_uses_entitlements on gamification.xp_entitlements to gamification_writer using(true) with check(true);
create policy writer_reads_ledger on gamification.xp_ledger for select to gamification_writer using(true);
create policy writer_adds_ledger on gamification.xp_ledger for insert to gamification_writer with check(true);
create policy writer_processes_receipts on gamification.activity_receipts for update to gamification_writer using(true) with check(true);
grant execute on function gamification.level_progress(bigint,jsonb),gamification.allocate_flashcard_target(uuid,uuid) to gamification_writer;
grant create on schema gamification,public to gamification_writer;
alter function gamification.allocate_flashcard_target(uuid,uuid) owner to gamification_writer;
alter function public.process_learning_activity(uuid) owner to gamification_writer;
alter function public.get_learning_progress(text,uuid) owner to gamification_writer;
revoke create on schema gamification,public from gamification_writer;
revoke all on function gamification.level_progress(bigint,jsonb),gamification.allocate_flashcard_target(uuid,uuid) from public,anon,authenticated,service_role;
revoke all on function public.process_learning_activity(uuid),public.get_learning_progress(text,uuid) from public,anon,service_role;
grant execute on function public.process_learning_activity(uuid),public.get_learning_progress(text,uuid) to authenticated;

-- Top-level CALL lets cron release each account's locks before processing the
-- next one. Never invoke this procedure inside a web RPC transaction.
create procedure gamification.process_learning_pending(p_limit int default 25)
language plpgsql as $$
declare candidate record; problem text;
begin
  if p_limit not between 1 and 100 or p_limit is null then raise invalid_parameter_value; end if;
  for candidate in
    select user_id,reward_target_id from gamification.activity_receipts
    where source_kind='vocabulary_rating' and validity='valid'
      and processing_status in ('pending','error') and coalesce(retry_at,received_at)<=clock_timestamp()
    group by user_id,reward_target_id order by user_id,reward_target_id limit p_limit
  loop
    -- An operator-owned cron invocation reads private rows; the application
    -- execution role still sees only the selected account through its policies.
    perform pg_catalog.set_config('request.jwt.claim.sub',candidate.user_id::text,true);
    begin
      perform gamification.allocate_flashcard_target(candidate.user_id,candidate.reward_target_id);
    exception when others then
      get stacked diagnostics problem=returned_sqlstate;
      update gamification.activity_receipts set processing_status='error',error_code=problem,
        retry_at=clock_timestamp()+interval '1 minute'
        where user_id=candidate.user_id and reward_target_id=candidate.reward_target_id
          and processing_status<>'processed';
    end;
    commit;
  end loop;
end $$;
revoke all on procedure gamification.process_learning_pending(int) from public,anon,authenticated,service_role;
-- The applying operator owns this job and its CALL permission. No cron
-- extension is silently installed, and no remote scheduler is invoked here.
do $$ begin
  if exists(select from pg_extension where extname='pg_cron') then
    perform cron.schedule('gamification-pending','* * * * *','call gamification.process_learning_pending(25)');
  else
    raise notice 'Schedule CALL gamification.process_learning_pending(25) as the migration operator before rollout.';
  end if;
end $$;
