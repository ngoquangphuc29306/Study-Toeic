-- Disposable PostgreSQL only; no production accounts.
begin;
insert into auth.users(id) values('e8000000-0000-4000-8000-000000000001');
set local request.jwt.claim.sub='e8000000-0000-4000-8000-000000000001';
set local role authenticated;
do $$ declare settings jsonb; begin
 settings:=public.get_learning_privacy();
 if settings->>'version'<>'0' or settings->>'leaderboard'<>'true' or settings->>'hall'<>'true'
   or settings->>'activity'<>'true' or settings->>'profile'<>'true' then
   raise exception 'FOUR_PUBLIC_DEFAULTS_NOT_ENABLED';
 end if;
 settings:=public.set_learning_privacy('{"profile":false}',0);
 if settings->>'profile'<>'false' or settings->>'leaderboard'<>'true'
   or settings->>'hall'<>'true' or settings->>'activity'<>'true' then
   raise exception 'EXPLICIT_CHOICE_NOT_INDEPENDENT';
 end if;
 perform public.get_learning_privacy();
 if public.get_learning_privacy()<>settings then raise exception 'INITIALIZE_REOPENED_CONSENT'; end if;
 begin
   perform public.set_learning_privacy('{"leaderboard":true,"hall":true,"activity":true,"profile":true}',0);
   raise exception 'STALE_DEFAULT_ROLLOUT_OVERWROTE_USER_CHOICE';
 exception when serialization_failure then null;
 end;
end $$;
reset role;
do $$ begin
 if exists(select from gamification.shares where user_id=auth.uid()) then raise exception 'DEFAULTS_PUBLISHED_OLD_SHARES'; end if;
 if exists(select from gamification.account_state where user_id=auth.uid() and (total_xp<>0 or cardinality(auto_share_types)>0)) then
   raise exception 'DEFAULTS_CHANGED_XP_OR_AUTO_SHARING';
 end if;
end $$;
rollback;
