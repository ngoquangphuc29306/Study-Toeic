-- Supabase owns schema auth; postgres cannot grant its USAGE to our role.
-- Resolve only the request identity through an owner with existing auth access.
set local lock_timeout='3s';
create function gamification.request_user_id() returns uuid
language sql stable security definer set search_path=pg_catalog as $$
 select auth.uid()
$$;
revoke all on function gamification.request_user_id() from public,anon,authenticated,service_role;
grant execute on function gamification.request_user_id() to gamification_writer;

do $$
declare routine record;
begin
 for routine in
   select p.oid,pg_get_functiondef(p.oid) definition
   from pg_proc p join pg_roles r on r.oid=p.proowner join pg_namespace n on n.oid=p.pronamespace
   where r.rolname='gamification_writer' and n.nspname in ('public','gamification')
     and p.prokind='f' and p.prosrc like '%auth.uid()%'
 loop
   execute replace(routine.definition,'auth.uid()','gamification.request_user_id()');
 end loop;
end $$;
