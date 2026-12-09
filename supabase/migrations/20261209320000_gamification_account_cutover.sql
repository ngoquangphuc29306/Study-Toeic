-- Preparation only: creates an operator-only helper, activates no account or writer.
-- Call only after verified baseline and release approval; game receipt capture stays disabled.
create function gamification.cutover_learning_account(p_user uuid,p_expected_epoch bigint,p_baseline_day date,
 p_current integer,p_longest integer,p_freezes integer) returns jsonb
language plpgsql security definer set search_path=pg_catalog set lock_timeout='3s' as $$
declare epoch bigint; frozen public.user_streak_freezes; prior_subject text:=current_setting('request.jwt.claim.sub',true);
 today date:=(clock_timestamp() at time zone 'Asia/Ho_Chi_Minh')::date;
begin
 perform pg_advisory_xact_lock(hashtext('gamification.cutover'),0);
 select writer_epoch into strict epoch from gamification.configs where is_active for share;
 if epoch is distinct from p_expected_epoch then raise serialization_failure using message='EPOCH_CHANGED'; end if;
 if p_user is null or not exists(select from auth.users where id=p_user) then raise invalid_parameter_value; end if;
 perform gamification.initialize_account(p_user);
 perform 1 from gamification.account_state where user_id=p_user for update;
 -- Lock the actual row even when an old client creates it during ON CONFLICT.
 insert into public.user_streak_freezes(user_id) values(p_user) on conflict(user_id) do nothing;
 select * into frozen from public.user_streak_freezes where user_id=p_user for update;
 if frozen.baseline_day is not null then return jsonb_build_object('status','already_active','baselineDay',frozen.baseline_day); end if;
 if p_baseline_day is distinct from today-1 or p_current is null or p_current<0
   or (p_longest is not null and p_longest<p_current) or p_freezes is null or p_freezes<0 then raise invalid_parameter_value; end if;
 if frozen.freeze_count<>p_freezes then
   raise serialization_failure using message='FREEZE_BALANCE_CHANGED'; end if;
 update public.user_streak_freezes set baseline_day=p_baseline_day,baseline_current=p_current,baseline_longest=p_longest,
   legacy_balance_ceiling=greatest(3,p_freezes),last_resolved_day=p_baseline_day,state_version=state_version+1 where user_id=p_user;
 -- The row lock drains a legacy write already in flight; its RLS predicate rejects later old-tab writes.
 perform set_config('request.jwt.claim.sub',p_user::text,true);
 perform gamification.reconcile_account_days(p_user,today);
 perform set_config('request.jwt.claim.sub',coalesce(prior_subject,''),true);
 return jsonb_build_object('status','activated','baselineDay',p_baseline_day,'epoch',epoch);
end $$;
revoke all on function gamification.cutover_learning_account(uuid,bigint,date,integer,integer,integer)
 from public,anon,authenticated,service_role,gamification_writer;
