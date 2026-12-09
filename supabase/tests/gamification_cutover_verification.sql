-- Disposable PostgreSQL only. No production users or global activation.
begin;
do $$
declare u uuid:=gen_random_uuid(); other_user uuid:=gen_random_uuid(); today date:=(clock_timestamp() at time zone 'Asia/Ho_Chi_Minh')::date;
 epoch bigint; result jsonb; before_state jsonb;
begin
 insert into auth.users(id) values(u),(other_user);
 perform gamification.initialize_account(u); perform gamification.initialize_account(other_user);
 insert into public.user_streak_freezes(user_id,freeze_count,legacy_balance_ceiling) values(u,5,5),(other_user,2,3);
 select writer_epoch into epoch from gamification.configs where is_active;
 if has_function_privilege('authenticated','gamification.cutover_learning_account(uuid,bigint,date,integer,integer,integer)','execute')
   or has_function_privilege('service_role','gamification.cutover_learning_account(uuid,bigint,date,integer,integer,integer)','execute') then
   raise exception 'Cutover exposed to application roles'; end if;
 result:=gamification.cutover_learning_account(u,epoch,today-1,7,10,5);
 if result->>'status'<>'activated' then raise exception 'Cutover did not activate selected owner'; end if;
 if not exists(select from public.user_streak_freezes where user_id=u and baseline_current=7 and baseline_longest=10 and freeze_count=5
   and baseline_day=today-1 and legacy_balance_ceiling=5) then raise exception 'Cutover lost verified legacy state'; end if;
 select to_jsonb(a) into before_state from gamification.account_state a where user_id=u;
 result:=gamification.cutover_learning_account(u,epoch,today-1,7,10,5);
 if result->>'status'<>'already_active' or before_state is distinct from (select to_jsonb(a) from gamification.account_state a where user_id=u)
   or (select count(*) from gamification.freeze_moves where user_id=u and reason='opening')<>1 then raise exception 'Cutover replay reset state'; end if;
 if exists(select from public.user_streak_freezes where user_id=other_user and baseline_day is not null)
   or exists(select from gamification.privacy_history where user_id=u and (leaderboard or hall or activity or profile)) then raise exception 'Cutover affected others or enabled public rights'; end if;
 begin
   perform gamification.cutover_learning_account(other_user,epoch+999,today-1,0,null,2);
   raise exception 'Stale epoch accepted'; exception when serialization_failure then null;
 end;
 perform set_config('request.jwt.claim.sub',u::text,true);
end $$;
set local role authenticated;
-- An old tab cannot write a migrated Freeze row, even if its UI is rolled back.
update public.user_streak_freezes set freeze_count=0 where user_id=auth.uid();
reset role;
do $$ begin
 if not exists(select from public.user_streak_freezes where user_id=auth.uid() and freeze_count=5 and baseline_day is not null) then
   raise exception 'Old client overwrote authoritative Freeze'; end if;
end $$;
rollback;
