-- Preserve a verified pre-cutover learning day without inventing XP or study duration.
set local lock_timeout='3s';
create function gamification.day_qualifies(p_ms bigint,p_legacy boolean,p_protection text) returns boolean
language sql immutable parallel safe set search_path=pg_catalog as $$
 select p_ms>=300000 or (p_legacy and p_protection='legacy')
$$;
create function gamification.legacy_day_evidence(p_user uuid,p_day date,p_cutoff timestamptz,p_receive_until timestamptz default null)
returns boolean language sql stable security definer set search_path=pg_catalog as $$
 select exists(select from public.review_logs where user_id=p_user
   and reviewed_at>=p_day::timestamp at time zone 'Asia/Ho_Chi_Minh'
   and reviewed_at<least(p_cutoff,(p_day+1)::timestamp at time zone 'Asia/Ho_Chi_Minh')
   and (p_receive_until is null or created_at<=p_receive_until))
 or exists(select from public.toeic_test_attempts where user_id=p_user and status='submitted'
   and coalesce(submitted_at,started_at)>=p_day::timestamp at time zone 'Asia/Ho_Chi_Minh'
   and coalesce(submitted_at,started_at)<least(p_cutoff,(p_day+1)::timestamp at time zone 'Asia/Ho_Chi_Minh')
   and (p_receive_until is null or coalesce(submitted_at,started_at)<=p_receive_until))
$$;
create function gamification.ranked_day_qualified(p_user uuid,p_day date,p_cutoff timestamptz,p_receive_until timestamptz default null)
returns boolean language sql stable security definer set search_path=pg_catalog as $$
 select gamification.ranked_active_ms(p_user,p_day::timestamp at time zone 'Asia/Ho_Chi_Minh',p_cutoff,p_receive_until)>=300000
 or (exists(select from gamification.learning_days where user_id=p_user and local_day=p_day and legacy_verified and protection='legacy')
   and gamification.legacy_day_evidence(p_user,p_day,p_cutoff,p_receive_until))
$$;
revoke all on function gamification.day_qualifies(bigint,boolean,text),
 gamification.legacy_day_evidence(uuid,date,timestamptz,timestamptz),
 gamification.ranked_day_qualified(uuid,date,timestamptz,timestamptz) from public,anon,authenticated,service_role;
grant execute on function gamification.day_qualifies(bigint,boolean,text),
 gamification.legacy_day_evidence(uuid,date,timestamptz,timestamptz),
 gamification.ranked_day_qualified(uuid,date,timestamptz,timestamptz) to gamification_writer;

-- Update the existing readers, preserving their owners, permissions and request-identity bridge.
do $$ declare routine record; definition text; begin
 for routine in select p.oid,p.proname,pg_get_functiondef(p.oid) definition
   from pg_proc p join pg_namespace n on n.oid=p.pronamespace
   where n.nspname in ('gamification','public') and p.prokind='f' and p.proname=any(array[
     'reconcile_account_days','get_learning_day_status','personal_progress','goal_view','badge_counts',
     'claim_learning_feedback','adjustment_summary','ranked_regularity','activate_learning_account'])
 loop
   definition:=regexp_replace(routine.definition,'\m([a-z_][a-z_0-9]*\.)?active_ms\s*>=\s*300000',
     'gamification.day_qualifies(\1active_ms,\1legacy_verified,\1protection)','g');
   if routine.proname='reconcile_account_days' then
     definition:=replace(definition,'if gamification.day_qualifies(day_row.active_ms,day_row.legacy_verified,day_row.protection) then',
       'if gamification.day_qualifies(day_row.active_ms,day_row.legacy_verified,day_row.protection) then
        if day_row.legacy_verified and day_row.protection=''legacy'' then next_protection:=''legacy''; end if;');
   end if;
   if routine.proname='ranked_regularity' then
     definition:=replace(definition,'gamification.ranked_active_ms(p_user,
         day at time zone ''Asia/Ho_Chi_Minh'',least(p_cutoff,(day+interval ''1 day'') at time zone ''Asia/Ho_Chi_Minh''),p_receive_until)>=300000',
       'gamification.ranked_day_qualified(p_user,day::date,least(p_cutoff,(day+interval ''1 day'') at time zone ''Asia/Ho_Chi_Minh''),p_receive_until)');
     definition:=replace(definition,'gamification.ranked_active_ms(p_user,d::timestamp at time zone ''Asia/Ho_Chi_Minh'',
       least(p_cutoff,(d+1)::timestamp at time zone ''Asia/Ho_Chi_Minh''),p_receive_until)>=300000',
       'gamification.ranked_day_qualified(p_user,d,least(p_cutoff,(d+1)::timestamp at time zone ''Asia/Ho_Chi_Minh''),p_receive_until)');
     definition:=replace(definition,'gamification.ranked_active_ms(p_user,last_day::timestamp at time zone ''Asia/Ho_Chi_Minh'',p_cutoff,p_receive_until)>=300000',
       'gamification.ranked_day_qualified(p_user,last_day,p_cutoff,p_receive_until)');
   end if;
   execute definition;
 end loop;
end $$;

create function gamification.preserve_legacy_today(p_user uuid,p_day date) returns void
language plpgsql security definer set search_path=pg_catalog as $$
begin
 if gamification.legacy_day_evidence(p_user,p_day,clock_timestamp()) then
   update gamification.learning_days set legacy_verified=true,protection='legacy'
     where user_id=p_user and local_day=p_day;
   perform gamification.reconcile_account_days(p_user,p_day);
 end if;
end $$;
revoke all on function gamification.preserve_legacy_today(uuid,date) from public,anon,authenticated,service_role,gamification_writer;
do $$ declare definition text; begin
 definition:=pg_get_functiondef('gamification.cutover_learning_account(uuid,bigint,date,integer,integer,integer)'::regprocedure);
 definition:=replace(definition,'select writer_epoch into strict epoch','today:=(clock_timestamp() at time zone ''Asia/Ho_Chi_Minh'')::date;
 select writer_epoch into strict epoch');
 definition:=replace(definition,'perform gamification.reconcile_account_days(p_user,today);',
   'perform gamification.reconcile_account_days(p_user,today); perform gamification.preserve_legacy_today(p_user,today);');
 execute definition;
 definition:=pg_get_functiondef('public.activate_learning_account()'::regprocedure);
 definition:=replace(definition,'perform gamification.reconcile_account_days(actor,today);',
   'perform gamification.reconcile_account_days(actor,today); perform gamification.preserve_legacy_today(actor,today);');
 execute definition;
end $$;
