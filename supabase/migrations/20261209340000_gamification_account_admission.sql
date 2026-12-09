-- Safe first admission; accounts with evidence of an earlier streak require verified operator cutover.
set local lock_timeout='3s';
create function public.activate_learning_account() returns jsonb
language plpgsql security definer set search_path=pg_catalog as $$
declare actor uuid:=auth.uid(); frozen public.user_streak_freezes; config_id uuid;
 today date:=(clock_timestamp() at time zone 'Asia/Ho_Chi_Minh')::date;
 cutoff timestamptz; longest integer;
begin
 if actor is null then raise insufficient_privilege; end if;
 if exists(select from public.user_streak_freezes where user_id=actor and baseline_day is not null) then
   return jsonb_build_object('status','ready');
 end if;
 select id into strict config_id from gamification.configs where is_active;
 if exists(select from auth.users u join gamification.configs c on c.id=config_id where u.id=actor and u.created_at<c.effective_at) then
   return jsonb_build_object('status','needs_baseline');
 end if;
 -- Drain old source writers before changing their authoritative account boundary.
 perform pg_advisory_xact_lock(hashtext('gamification.cutover'),0);
 today:=(clock_timestamp() at time zone 'Asia/Ho_Chi_Minh')::date;
 perform gamification.writer_gate(config_id);
 perform gamification.initialize_account(actor);
 perform 1 from gamification.account_state where user_id=actor for update;
 insert into public.user_streak_freezes(user_id) values(actor) on conflict(user_id) do nothing;
 select * into strict frozen from public.user_streak_freezes where user_id=actor for update;
 if frozen.baseline_day is not null then return jsonb_build_object('status','ready'); end if;
 cutoff:=today::timestamp at time zone 'Asia/Ho_Chi_Minh';
 if frozen.last_milestone_awarded>0 or coalesce(cardinality(frozen.frozen_dates),0)>0
   or exists(select from public.review_logs where user_id=actor and reviewed_at<cutoff)
   or exists(select from public.toeic_test_attempts where user_id=actor and (submitted_at<cutoff or started_at<cutoff))
   or exists(select from gamification.learning_days where user_id=actor and local_day<today and active_ms>=300000) then
   return jsonb_build_object('status','needs_baseline');
 end if;
 -- Fresh accounts have a known zero record; older accounts keep an unknown historical longest.
 select case when created_at>=cutoff then 0 end into longest from auth.users where id=actor;
 update public.user_streak_freezes set baseline_day=today-1,baseline_current=0,baseline_longest=longest,
   legacy_balance_ceiling=greatest(3,freeze_count),last_resolved_day=today-1,state_version=state_version+1
 where user_id=actor;
 perform gamification.reconcile_account_days(actor,today);
 return jsonb_build_object('status','ready');
end $$;
revoke all on function public.activate_learning_account() from public,anon,service_role;
grant execute on function public.activate_learning_account() to authenticated;
