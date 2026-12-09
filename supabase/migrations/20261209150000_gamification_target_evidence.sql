-- T05: extend the existing allocation path. Self-rated receipts remain
-- eligible for effort/due XP only; objective bonuses require existing evidence.
create unique index receipts_one_use_per_error on gamification.activity_receipts(user_id,repair_error_receipt_id)
 where repair_claim_valid;
create unique index receipts_one_recall_per_target on gamification.activity_receipts(user_id,target_id)
 where recall_claim_valid;

create or replace function gamification.allocate_flashcard_target(p_user uuid,p_target uuid)
returns void language plpgsql security definer set search_path=pg_catalog as $$
declare
  r gamification.activity_receipts;
  e gamification.xp_entitlements;
  day_seen date; last_base timestamptz; price int; base int; bonus int;
  component_name text; desired int; previous int;
  params jsonb; repair_error uuid; recall_support uuid; score int; selected_kind text;
begin
  perform gamification.source_gate();
  perform 1 from gamification.account_state where user_id=p_user for update;
  for r in select * from gamification.activity_receipts
    where user_id=p_user and reward_target_id=p_target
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
    base:=0; bonus:=0; repair_error:=null; recall_support:=null; score:=0; selected_kind:=null;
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
      if r.due_eligible then score:=1; selected_kind:='due'; end if;
      -- An awarded claim is durable evidence, independent of today's winner.
      -- Ordinary replay never retargets it or revokes it after a later arrival.
      if r.repair_claim_valid then
        repair_error:=r.repair_error_receipt_id; score:=1; selected_kind:='repair';
      end if;
      if r.recall_claim_valid then
        recall_support:=r.recall_support_receipt_id; score:=2; selected_kind:='recall';
      end if;
      if r.objective_correct is true and r.rating is distinct from 'again'
         and r.evidence->>'independent'='true' and r.evidence->>'answer_exposed'='false' then
        if not r.repair_claim_valid then
        select id into repair_error from gamification.activity_receipts
          where user_id=p_user and target_id=r.target_id and validity='valid'
            and objective_correct is false and (occurred_at,id)<(r.occurred_at,r.id)
          order by occurred_at desc,id desc limit 1;
        if repair_error is not null and (
          exists(select from gamification.activity_receipts where id=repair_error and occurred_at<=r.occurred_at-interval '24 hours')
          and not exists(select from gamification.activity_receipts where user_id=p_user
            and repair_claim_valid and id<>r.id and repair_error_receipt_id=repair_error)
          and not exists(select from gamification.activity_receipts where user_id=p_user and target_id=r.target_id
            and repair_claim_valid and id<>r.id and repair_consumed_at>r.occurred_at-interval '168 hours'
            and repair_consumed_at<=r.occurred_at)
        ) then
          if score<1 then score:=1; selected_kind:='repair'; end if;
        else repair_error:=null;
        end if;
        end if;
        if not r.recall_claim_valid and r.due_eligible and r.evidence ? 'schedule_ref' and not exists(
          select from gamification.activity_receipts where user_id=p_user and target_id=r.target_id
            and recall_claim_valid and id<>r.id
        ) then
          select s.id into recall_support from gamification.activity_receipts s
          where s.user_id=p_user and s.target_id=r.target_id and s.validity='valid'
            and s.objective_correct is true and s.rating is distinct from 'again'
            and s.due_eligible and s.evidence ? 'schedule_ref'
            and s.evidence->>'independent'='true' and s.evidence->>'answer_exposed'='false'
            and s.local_day<r.local_day and s.occurred_at<r.occurred_at
            and not exists(select from gamification.activity_receipts wrong
              where wrong.user_id=p_user and wrong.target_id=r.target_id and wrong.validity='valid'
                and wrong.objective_correct is false and (wrong.occurred_at,wrong.id)>(s.occurred_at,s.id)
                and (wrong.occurred_at,wrong.id)<(r.occurred_at,r.id))
          order by s.occurred_at desc,s.id desc limit 1;
          if recall_support is not null then score:=2; selected_kind:='recall'; end if;
        end if;
      end if;
      if score>e.bonus_xp then
        bonus:=score-e.bonus_xp; e.bonus_xp:=score; e.bonus_kind:=selected_kind;
        e.bonus_receipt_id:=r.id; e.bonus_target_id:=r.target_id;
        if selected_kind='repair' then
          update gamification.activity_receipts set repair_error_receipt_id=repair_error,
            repair_consumed_at=occurred_at,repair_claim_valid=true where id=r.id;
        elsif selected_kind='recall' then
          update gamification.activity_receipts set recall_support_receipt_id=recall_support,
            recall_confirmed_at=occurred_at,recall_claim_valid=true where id=r.id;
        end if;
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

-- The historical helper name is retained for already deployed callers.
-- New adapters share the same allocation path and reward anchor.

