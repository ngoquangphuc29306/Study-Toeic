-- Isolated fixtures only. Never run this file against production.
begin;
insert into auth.users(id) values('d1000000-0000-4000-8000-000000000201') on conflict do nothing;
select set_config('request.jwt.claim.sub','d1000000-0000-4000-8000-000000000001',true);
set local role authenticated;
do $$
declare initial jsonb; changed jsonb;
begin
 initial:=public.get_learning_privacy();
 if initial->>'leaderboard'<>'false' or initial->>'hall'<>'false'
   or initial->>'activity'<>'false' or initial->>'profile'<>'false' then raise exception 'Default consent not private'; end if;
 changed:=public.set_learning_privacy('{"profile":true}',(initial->>'version')::bigint);
 if changed->>'profile'<>'true' or changed->>'hall'<>'false' or changed->>'leaderboard'<>'false'
   or changed->>'activity'<>'false' then raise exception 'Consent switches are coupled'; end if;
 begin
   perform public.set_learning_privacy('{"activity":true}',(initial->>'version')::bigint);
   raise exception 'Stale version accepted';
 exception when serialization_failure then null;
 end;
 begin
   perform public.set_learning_privacy('{"hall":null}',(changed->>'version')::bigint);
   raise exception 'Null consent accepted';
 exception when invalid_parameter_value then null;
 end;
 begin
   perform public.set_learning_privacy('{"total_xp":123}',(changed->>'version')::bigint);
   raise exception 'Arbitrary mutation accepted';
 exception when invalid_parameter_value then null;
 end;
 changed:=public.set_learning_privacy('{"leaderboard":false,"hall":false,"activity":false,"profile":false,"autoShareTypes":[]}',(changed->>'version')::bigint);
 if changed->>'profile'<>'false' then raise exception 'Revoke failed'; end if;
 if public.get_learning_privacy()<>changed then raise exception 'Read ignores current consent'; end if;
end $$;
reset role;
do $$ begin
 if (select count(*) from gamification.privacy_history where user_id=auth.uid() and valid_until is null)<>1 then
   raise exception 'More than one current consent'; end if;
 if exists(select from gamification.privacy_history a join gamification.privacy_history b
   on a.user_id=b.user_id and a.id<>b.id where a.user_id=auth.uid()
   and tstzrange(a.valid_from,a.valid_until,'[)')&&tstzrange(b.valid_from,b.valid_until,'[)')) then
   raise exception 'Overlapping consent intervals'; end if;
 if has_function_privilege('anon','public.set_learning_privacy(jsonb,bigint)','execute') then raise exception 'Anonymous mutation allowed'; end if;
end $$;
set local role authenticated;
select set_config('request.jwt.claim.sub','d1000000-0000-4000-8000-000000000201',true);
do $$ begin
 if public.get_learning_privacy()->>'profile'<>'false' then raise exception 'Other account consent leaked'; end if;
end $$;
rollback;
