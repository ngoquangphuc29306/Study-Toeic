-- Isolated fixtures only. Never run on production.
begin;
select set_config('request.jwt.claim.sub','d1000000-0000-4000-8000-000000000001',true);
create temporary table delete_totals as select total_xp,total_active_ms from gamification.account_state where user_id=auth.uid();
delete from public.vocabularies where user_id=auth.uid();
do $$ begin
 if (select total_xp from gamification.account_state where user_id=auth.uid())<>(select total_xp from delete_totals) then
   raise exception 'Content deletion removed valid XP'; end if;
 if not exists(select from gamification.activity_receipts where user_id=auth.uid()) then raise exception 'Lost durable receipt'; end if;
 if not exists(select from gamification.target_aliases where user_id=auth.uid()) then raise exception 'Lost anti-duplicate identity'; end if;
end $$;
insert into auth.users(id) values('d1000000-0000-4000-8000-000000000401');
select set_config('request.jwt.claim.sub','d1000000-0000-4000-8000-000000000401',true);
select gamification.initialize_account(auth.uid());
delete from auth.users where id='d1000000-0000-4000-8000-000000000001';
set constraints all immediate;
do $$
declare table_name text; remaining bigint;
begin
 for table_name in select c.relname from pg_class c join pg_namespace n on n.oid=c.relnamespace
   where n.nspname='gamification' and c.relkind='r' and exists(select from pg_attribute a
     where a.attrelid=c.oid and a.attname='user_id' and not a.attisdropped) loop
   execute format('select count(*) from gamification.%I where user_id=$1',table_name)
     into remaining using 'd1000000-0000-4000-8000-000000000001'::uuid;
   if remaining<>0 then raise exception 'Deleted owner remains in %',table_name; end if;
 end loop;
 if not exists(select from gamification.account_state where user_id=auth.uid()) then raise exception 'Other account was deleted'; end if;
end $$;
rollback;
