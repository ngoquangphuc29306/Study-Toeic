-- T15: private, source-based correction. No legacy learning writer is replaced.
set local lock_timeout='3s';
create function public.has_learning_admin_access() returns boolean
language sql stable security definer set search_path=pg_catalog as $$
 select exists(select from auth.users where id=auth.uid() and raw_app_meta_data->>'achievement_admin'='true')
$$;
revoke all on function public.has_learning_admin_access() from public,anon,service_role;
grant execute on function public.has_learning_admin_access() to authenticated;

create function gamification.adjustment_summary(p_subject uuid) returns jsonb
language sql stable security definer set search_path=pg_catalog as $$
 select jsonb_build_object('sourceVersion',a.source_version,'totalXp',a.total_xp,'activeMs',a.total_active_ms,
   'learningDays',(select count(*) from gamification.learning_days where user_id=p_subject and active_ms>=300000),
   'level',gamification.level_progress(a.total_xp,c.parameters->'level')->'level',
   'freezeCount',(select freeze_count from public.user_streak_freezes where user_id=p_subject),
   'currentStreak',(select streak_after from gamification.learning_days where user_id=p_subject order by local_day desc limit 1),
   'longestStreak',(select max(longest_after) from gamification.learning_days where user_id=p_subject),
   'validBadges',(select count(*) from gamification.achievements where user_id=p_subject and kind='badge' and validity='valid'))
 from gamification.account_state a cross join gamification.configs c where a.user_id=p_subject and c.is_active
$$;
revoke all on function gamification.adjustment_summary(uuid) from public,anon,authenticated,service_role;

-- Source version alone does not change when a pending job updates derived state.
create function gamification.adjustment_fingerprint(p_subject uuid) returns text
language sql stable security definer set search_path=pg_catalog as $$
 select md5(jsonb_build_object('summary',gamification.adjustment_summary(p_subject),
   'receipts',(select jsonb_agg(jsonb_build_array(id,processing_status,processed_version,validity,
     repair_claim_valid,recall_claim_valid) order by id) from gamification.activity_receipts where user_id=p_subject),
   'entitlements',(select jsonb_agg(jsonb_build_array(id,revision) order by id) from gamification.xp_entitlements where user_id=p_subject),
   'days',(select jsonb_agg(jsonb_build_array(local_day,revision) order by local_day) from gamification.learning_days where user_id=p_subject),
   'goals',(select jsonb_agg(jsonb_build_array(id,completed,confirmed_at) order by id) from gamification.goals where user_id=p_subject),
   'achievements',(select jsonb_agg(jsonb_build_array(id,validity) order by id) from gamification.achievements where user_id=p_subject))::text)
$$;
revoke all on function gamification.adjustment_fingerprint(uuid) from public,anon,authenticated,service_role;

create function public.inspect_learning_account(p_subject uuid) returns jsonb
language plpgsql security definer set search_path=pg_catalog as $$
begin
 if not public.has_learning_admin_access() then raise insufficient_privilege; end if;
 if p_subject is null then raise invalid_parameter_value; end if;
 return jsonb_build_object('subjectId',p_subject,'summary',gamification.adjustment_summary(p_subject),
   'receipts',coalesce((select jsonb_agg(to_jsonb(r)) from (select id,source_kind,mode,occurred_at,
     validity,processing_status from gamification.activity_receipts where user_id=p_subject order by occurred_at desc,id desc limit 30)r),'[]'),
   'time',coalesce((select jsonb_agg(to_jsonb(t)) from (select id,start_at,end_at,feature,focus,validity,verification_status
     from gamification.time_segments where user_id=p_subject and segment_kind='learning' order by start_at desc,id desc limit 30)t),'[]'),
   'ledger',coalesce((select jsonb_agg(to_jsonb(l)) from (select id,receipt_id,component,delta_xp,effective_at,adjustment_id
     from gamification.xp_ledger where user_id=p_subject order by created_at desc,id desc limit 50)l),'[]'),
   'adjustments',coalesce((select jsonb_agg(to_jsonb(j)) from (select id,actor_id,object_kind,object_key,reason,
     before_state,after_state,created_at from gamification.adjustments where user_id=p_subject order by created_at desc,id desc limit 30)j),'[]'));
end $$;
revoke all on function public.inspect_learning_account(uuid) from public,anon,service_role;
grant execute on function public.inspect_learning_account(uuid) to authenticated;

create function gamification.correct_learning_source(p_subject uuid,p_kind text,p_source uuid,p_action text,p_adjustment uuid)
returns void language plpgsql security definer set search_path=pg_catalog as $$
declare r gamification.activity_receipts; t gamification.time_segments; e gamification.xp_entitlements;
 delta record; affected_day date; counts jsonb; original_sub text:=current_setting('request.jwt.claim.sub',true);
begin
 -- Caller has already authorized the real administrator and locked this account.
 perform set_config('request.jwt.claim.sub',p_subject::text,true);
 if p_kind='receipt' then
   select * into strict r from gamification.activity_receipts where user_id=p_subject and id=p_source for update;
   if p_action='add' and (r.validity<>'valid' or r.processing_status='processed') then
     raise invalid_parameter_value using message='SOURCE_EVIDENCE_REQUIRED'; end if;
   update gamification.activity_receipts set validity=case when p_action='exclude' then 'excluded' else 'valid' end
     where id=r.id;
   update gamification.activity_receipts a set repair_claim_valid=false
     where a.user_id=p_subject and a.reward_target_id=r.reward_target_id and a.repair_claim_valid
       and (a.validity='excluded' or exists(select from gamification.activity_receipts s
         where s.user_id=p_subject and s.id=a.repair_error_receipt_id and s.validity='excluded'));
   update gamification.activity_receipts a set recall_claim_valid=false
     where a.user_id=p_subject and a.reward_target_id=r.reward_target_id and a.recall_claim_valid
       and (a.validity='excluded' or exists(select from gamification.activity_receipts s
         where s.user_id=p_subject and s.id=a.recall_support_receipt_id and s.validity='excluded'));
   -- Reverse excluded contributions, then reuse ordered allocation for this reward Target only.
   for e in update gamification.xp_entitlements set first_base_receipt_id=null,first_base_at=null,base_xp=0,
     bonus_receipt_id=null,bonus_target_id=null,bonus_kind=null,bonus_xp=0,revision=revision+1
     where user_id=p_subject and reward_target_id=r.reward_target_id and active returning * loop
     for delta in select l.receipt_id,l.component,sum(l.delta_xp)::integer amount,min(l.effective_at) at,
       (array_agg(l.config_id))[1] config from gamification.xp_ledger l join gamification.activity_receipts s
       on s.user_id=l.user_id and s.id=l.receipt_id where l.user_id=p_subject and l.entitlement_id=e.id
       and s.validity='excluded' group by l.receipt_id,l.component having sum(l.delta_xp)<>0 loop
       insert into gamification.xp_ledger(user_id,entitlement_id,allocation_revision,component,receipt_id,
         delta_xp,effective_at,config_id,adjustment_id)
       values(p_subject,e.id,e.revision,delta.component,delta.receipt_id,-delta.amount,delta.at,delta.config,p_adjustment);
     end loop;
   end loop;
   perform gamification.allocate_flashcard_target(p_subject,r.reward_target_id);
   update gamification.activity_receipts set processing_status='processed',processed_version=source_version,
     retry_at=null,error_code=null where id=r.id and validity='excluded';
 else
   select * into strict t from gamification.time_segments where user_id=p_subject and id=p_source
     and segment_kind='learning' and verification_status='confirmed' for update;
   if p_action='add' then raise invalid_parameter_value using message='SOURCE_EVIDENCE_REQUIRED'; end if;
   update gamification.time_segments set validity=case when p_action='exclude' then 'excluded' else 'valid' end,
     revision=revision+1,adjustment_id=p_adjustment where id=t.id;
   for affected_day in select generate_series((t.start_at at time zone 'Asia/Ho_Chi_Minh')::date,
     ((t.end_at-interval '1 microsecond') at time zone 'Asia/Ho_Chi_Minh')::date,interval '1 day')::date loop
     perform gamification.aggregate_time_day(p_subject,affected_day);
   end loop;
   perform set_config('request.jwt.claim.sub',p_subject::text,true);
   perform gamification.reconcile_account_days(p_subject,(t.start_at at time zone 'Asia/Ho_Chi_Minh')::date);
 end if;
 perform set_config('request.jwt.claim.sub',p_subject::text,true);
 -- Reassess only existing goal outcomes; do not replace personal goal choices or SRS.
 perform gamification.reconcile_account_goals(p_subject);
 perform gamification.reconcile_account_achievements(p_subject);
 counts:=gamification.badge_counts(p_subject);
 update gamification.achievements a set validity=case when a.milestone <=
   (counts->>case when a.kind='level' then 'level_journey' else a.group_code end)::bigint then 'valid' else 'excluded' end,
   adjustment_id=p_adjustment
   where a.user_id=p_subject and (counts->>case when a.kind='level' then 'level_journey' else a.group_code end) is not null
   and a.validity is distinct from case when a.milestone <=
     (counts->>case when a.kind='level' then 'level_journey' else a.group_code end)::bigint then 'valid' else 'excluded' end;
 update gamification.account_state a set selected_badges=array(select id from gamification.achievements
     where user_id=p_subject and id=any(a.selected_badges) and validity='valid'),
   avatar_frame=case when exists(select from gamification.achievements where user_id=p_subject
     and kind='badge' and group_code='level_journey' and milestone=a.avatar_frame and validity='valid') then a.avatar_frame end,
   title_level=case when exists(select from gamification.achievements where user_id=p_subject
     and kind='badge' and group_code='level_journey' and milestone=a.title_level and validity='valid') then a.title_level end
   where a.user_id=p_subject;
 perform set_config('request.jwt.claim.sub',coalesce(original_sub,''),true);
end $$;
revoke all on function gamification.correct_learning_source(uuid,text,uuid,text,uuid) from public,anon,authenticated,service_role;

create function public.preview_learning_adjustment(p_subject uuid,p_object_kind text,p_object_id uuid,p_action text,p_reason text)
returns jsonb language plpgsql security definer set search_path=pg_catalog as $$
declare before_value jsonb; result jsonb; revision bigint; fingerprint text;
begin
 if not public.has_learning_admin_access() then raise insufficient_privilege; end if;
 if p_subject is null or p_object_id is null or p_object_kind is null or p_object_kind not in ('receipt','time')
   or p_action is null or p_action not in ('exclude','restore','add') or p_reason is null
   or length(btrim(p_reason)) not between 1 and 1000 then raise invalid_parameter_value; end if;
 perform gamification.source_gate();
 select source_version into strict revision from gamification.account_state where user_id=p_subject for update;
 before_value:=gamification.adjustment_summary(p_subject);
 fingerprint:=gamification.adjustment_fingerprint(p_subject);
 -- A PostgreSQL subtransaction gives a real preview with no persisted corrections or audit.
 begin
   update gamification.account_state set source_version=source_version+1 where user_id=p_subject;
   perform gamification.correct_learning_source(p_subject,p_object_kind,p_object_id,p_action,gen_random_uuid());
   result:=jsonb_build_object('subjectId',p_subject,'expectedVersion',revision,'expectedFingerprint',fingerprint,'before',before_value,
     'after',gamification.adjustment_summary(p_subject),'objectKind',p_object_kind,'objectId',p_object_id,
     'action',p_action,'reason',btrim(p_reason));
   raise exception using errcode='PZ001',message='PREVIEW_ROLLBACK';
 exception when sqlstate 'PZ001' then null;
 end;
 return result;
end $$;
revoke all on function public.preview_learning_adjustment(uuid,text,uuid,text,text) from public,anon,service_role;
grant execute on function public.preview_learning_adjustment(uuid,text,uuid,text,text) to authenticated;

create function public.apply_learning_adjustment(p_subject uuid,p_object_kind text,p_object_id uuid,p_action text,
 p_reason text,p_expected_version bigint,p_expected_fingerprint text,p_request_key uuid) returns jsonb
language plpgsql security definer set search_path=pg_catalog as $$
declare actor uuid:=auth.uid(); existing gamification.adjustments; revision bigint; adjustment uuid:=gen_random_uuid();
 before_value jsonb; after_value jsonb; requested jsonb;
begin
 if not public.has_learning_admin_access() then raise insufficient_privilege; end if;
 if p_subject is null or p_object_id is null or p_request_key is null or p_expected_version is null or p_expected_version<0
   or p_object_kind is null or p_object_kind not in ('receipt','time') or p_action is null
   or p_action not in ('exclude','restore','add') or p_reason is null or length(btrim(p_reason)) not between 1 and 1000
   or p_expected_fingerprint is null or p_expected_fingerprint!~'^[0-9a-f]{32}$' then
   raise invalid_parameter_value; end if;
 requested:=jsonb_build_object('kind',p_object_kind,'id',p_object_id,'action',p_action,'reason',btrim(p_reason),
   'expectedVersion',p_expected_version,'expectedFingerprint',p_expected_fingerprint);
 perform gamification.source_gate();
 select source_version into strict revision from gamification.account_state where user_id=p_subject for update;
 select * into existing from gamification.adjustments where user_id=p_subject and request_key=p_request_key;
 if found then
   if existing.actor_id is distinct from actor or existing.after_state->'request' is distinct from requested then
     raise invalid_parameter_value using message='KEY_CONFLICT'; end if;
   return jsonb_build_object('adjustmentId',existing.id,'before',existing.before_state,'after',existing.after_state->'result');
 end if;
 if revision<>p_expected_version or gamification.adjustment_fingerprint(p_subject)<>p_expected_fingerprint then
   raise serialization_failure using message='VERSION_CONFLICT'; end if;
 before_value:=gamification.adjustment_summary(p_subject);
 update gamification.account_state set source_version=source_version+1 where user_id=p_subject;
 perform gamification.correct_learning_source(p_subject,p_object_kind,p_object_id,p_action,adjustment);
 after_value:=gamification.adjustment_summary(p_subject);
 insert into gamification.adjustments(id,user_id,actor_id,request_key,object_kind,object_key,reason,
   before_state,after_state,expected_version)
 values(adjustment,p_subject,actor,p_request_key,p_object_kind,p_object_id::text,btrim(p_reason),before_value,
   jsonb_build_object('request',requested,'result',after_value),p_expected_version);
 return jsonb_build_object('adjustmentId',adjustment,'before',before_value,'after',after_value);
end $$;
revoke all on function public.apply_learning_adjustment(uuid,text,uuid,text,text,bigint,text,uuid) from public,anon,service_role;
grant execute on function public.apply_learning_adjustment(uuid,text,uuid,text,text,bigint,text,uuid) to authenticated;

create function public.get_learning_adjustment_history() returns jsonb
language plpgsql security definer set search_path=pg_catalog as $$
declare actor uuid:=auth.uid();
begin
 if actor is null then raise insufficient_privilege; end if;
 return coalesce((select jsonb_agg(to_jsonb(j)) from (select id,object_kind,object_key,created_at,
   reason,before_state,after_state->'result' after_state from gamification.adjustments
   where user_id=actor order by created_at desc,id desc limit 50)j),'[]');
end $$;
revoke all on function public.get_learning_adjustment_history() from public,anon,service_role;
grant execute on function public.get_learning_adjustment_history() to authenticated;
