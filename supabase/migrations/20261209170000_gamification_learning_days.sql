-- Existing accounts stay on their current Freeze writer until a verified
-- baseline is installed at cutover. This migration does not backfill accounts.
alter table public.user_streak_freezes
 add column legacy_balance_ceiling integer not null default 3 check(legacy_balance_ceiling>=3),
 add column baseline_day date,
 add column baseline_current integer not null default 0 check(baseline_current>=0),
 add column baseline_longest integer,
 add column qualified_progress smallint not null default 0 check(qualified_progress between 0 and 6),
 add column last_resolved_day date,
 add column state_version bigint not null default 0 check(state_version>=0);
alter table public.user_streak_freezes drop constraint user_streak_freezes_freeze_count_check;
alter table public.user_streak_freezes add constraint user_streak_freezes_freeze_count_check
 check(freeze_count>=0 and freeze_count<=greatest(3,legacy_balance_ceiling));
alter table public.user_streak_freezes add constraint baseline_longest_valid
 check(baseline_longest is null or baseline_longest>=baseline_current);
alter policy "Users can insert own streak freezes" on public.user_streak_freezes
 with check(auth.uid()=user_id and baseline_day is null and legacy_balance_ceiling=3
   and baseline_current=0 and baseline_longest is null and state_version=0);
alter policy "Users can update own streak freezes" on public.user_streak_freezes
 using(auth.uid()=user_id and baseline_day is null)
 with check(auth.uid()=user_id and baseline_day is null and legacy_balance_ceiling=3
   and baseline_current=0 and baseline_longest is null and state_version=0);
-- Old clients can maintain only their original fields, never install/erase a
-- trusted baseline or edit server-owned replay checkpoints.
revoke insert,update,delete on public.user_streak_freezes from authenticated;
grant insert(user_id,freeze_count,frozen_dates,last_milestone_awarded,created_at,updated_at),
 update(user_id,freeze_count,frozen_dates,last_milestone_awarded,updated_at)
 on public.user_streak_freezes to authenticated;

create table gamification.freeze_moves(
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null references auth.users(id) on delete cascade,
 local_day date not null,day_revision bigint not null check(day_revision>=0),
 reason text not null check(reason in ('opening','grant','spend','refund','correction','grant_skipped')),
 delta integer not null,adjustment_id uuid,created_at timestamptz not null default clock_timestamp(),
 unique(user_id,local_day,day_revision,reason),
 foreign key(user_id,local_day) references gamification.learning_days(user_id,local_day) deferrable initially deferred,
 foreign key(user_id,adjustment_id) references gamification.adjustments(user_id,id) deferrable initially deferred,
 check(delta<>0 or reason in ('opening','grant_skipped'))
);
create unique index freeze_one_opening on gamification.freeze_moves(user_id) where reason='opening';
alter table gamification.freeze_moves enable row level security;
alter table gamification.freeze_moves force row level security;
revoke all on gamification.freeze_moves from public,anon,authenticated,service_role;
grant select,insert on gamification.freeze_moves to gamification_writer;
grant select,update on public.user_streak_freezes to gamification_writer;
create policy writer_freeze_moves on gamification.freeze_moves to gamification_writer
 using(user_id=auth.uid()) with check(user_id=auth.uid());
create policy writer_freeze_state on public.user_streak_freezes to gamification_writer
 using(user_id=auth.uid()) with check(user_id=auth.uid());

create function gamification.reconcile_account_days(p_user uuid,p_from date)
returns void language plpgsql security definer set search_path=pg_catalog as $$
declare frozen public.user_streak_freezes; previous gamification.learning_days; day_row gamification.learning_days;
 d date; today date:=(clock_timestamp() at time zone 'Asia/Ho_Chi_Minh')::date;
 current_count int; longest_count int; balance int; progress_count int; protected_run int:=0;
 next_state text; next_protection text; confirmation timestamptz; revised bigint;
 before_balance int; desired_delta int; recorded_delta int; difference int; skipped boolean;
begin
 perform gamification.source_gate();
 perform 1 from gamification.account_state where user_id=p_user for update;
 select * into frozen from public.user_streak_freezes where user_id=p_user for update;
 if not found or frozen.baseline_day is null then return; end if;
 p_from:=least(coalesce(p_from,today),coalesce((
   select min(local_day) from gamification.learning_days where user_id=p_user
     and local_day>frozen.baseline_day and confirmed_at is null and local_day<=today-2
 ),coalesce(p_from,today)));
 -- Opening checkpoint carries verified totals without fabricating a learned day.
 insert into gamification.learning_days(user_id,local_day,streak_after,longest_after,
   freeze_balance_after,freeze_progress_after,legacy_verified)
 values(p_user,frozen.baseline_day,frozen.baseline_current,coalesce(frozen.baseline_longest,frozen.baseline_current),
   frozen.freeze_count,frozen.qualified_progress,true) on conflict(user_id,local_day) do update
   set streak_after=excluded.streak_after,longest_after=excluded.longest_after,
     freeze_balance_after=excluded.freeze_balance_after,freeze_progress_after=excluded.freeze_progress_after,
     legacy_verified=true
   where not exists(select from gamification.freeze_moves where user_id=p_user and reason='opening');
 if not exists(select from gamification.freeze_moves where user_id=p_user and reason='opening') then
   insert into gamification.freeze_moves(user_id,local_day,day_revision,reason,delta)
     values(p_user,frozen.baseline_day,0,'opening',frozen.freeze_count);
 end if;
 select * into previous from gamification.learning_days
   where user_id=p_user and local_day<greatest(coalesce(p_from,frozen.baseline_day+1),frozen.baseline_day+1)
   order by local_day desc limit 1;
 if not found then return; end if;
 current_count:=previous.streak_after; longest_count:=previous.longest_after;
 balance:=previous.freeze_balance_after; progress_count:=previous.freeze_progress_after;
 for d in select generate_series(previous.local_day,previous.local_day-2,-interval '1 day')::date loop
   exit when not exists(select from gamification.learning_days where user_id=p_user and local_day=d and protection='freeze');
   protected_run:=protected_run+1;
 end loop;
 for d in select generate_series(previous.local_day+1,today,interval '1 day')::date loop
   -- A known incident is handled independently of an individual Freeze budget.
   insert into gamification.learning_days(user_id,local_day) values(p_user,d) on conflict do nothing;
   select * into day_row from gamification.learning_days where user_id=p_user and local_day=d;
   before_balance:=balance; skipped:=false; next_protection:=null; confirmation:=null;
   if day_row.active_ms>=300000 then
     next_state:=case when d=today then 'qualified' else 'learned' end;
     current_count:=current_count+1; longest_count:=greatest(longest_count,current_count);
     protected_run:=0; progress_count:=progress_count+1;
     if progress_count=7 then
       progress_count:=0;
       if balance<3 then balance:=balance+1; else skipped:=true; end if;
     end if;
   elsif d=today then
     next_state:='open';
   elsif day_row.incident_ref is not null and current_count>0 then
     next_state:='protected'; next_protection:='incident'; protected_run:=0;
   elsif current_count>0 and balance>0 and protected_run<3 then
     next_state:='protected'; next_protection:='freeze';
     balance:=balance-1; protected_run:=protected_run+1;
   else
     next_state:='missed'; current_count:=0; protected_run:=0;
   end if;
   if clock_timestamp()>=(d+2)::timestamp at time zone 'Asia/Ho_Chi_Minh' and not exists(
     select from gamification.time_segments where user_id=p_user and verification_status='pending'
       and validity='valid' and start_at<(d+1)::timestamp at time zone 'Asia/Ho_Chi_Minh'
       and end_at>d::timestamp at time zone 'Asia/Ho_Chi_Minh'
   ) then confirmation:=coalesce(day_row.confirmed_at,clock_timestamp()); end if;
   if (day_row.state,day_row.protection,day_row.streak_after,day_row.longest_after,
       day_row.freeze_balance_after,day_row.freeze_progress_after,day_row.confirmed_at)
      is distinct from(next_state,next_protection,current_count,longest_count,balance,progress_count,confirmation) then
     revised:=day_row.revision+1;
     desired_delta:=balance-before_balance;
     select coalesce(sum(delta),0) into recorded_delta from gamification.freeze_moves
       where user_id=p_user and local_day=d and reason<>'opening';
     difference:=desired_delta-recorded_delta;
     if difference<>0 then
       insert into gamification.freeze_moves(user_id,local_day,day_revision,reason,delta)
       values(p_user,d,revised,
         case when difference<0 then 'spend' when recorded_delta<0 then 'refund' else 'grant' end,difference);
     elsif skipped then
       insert into gamification.freeze_moves(user_id,local_day,day_revision,reason,delta)
         values(p_user,d,revised,'grant_skipped',0);
     end if;
     update gamification.learning_days set state=next_state,protection=next_protection,
       streak_after=current_count,longest_after=longest_count,freeze_balance_after=balance,
       freeze_progress_after=progress_count,confirmed_at=confirmation,revision=revised
       where user_id=p_user and local_day=d;
   end if;
 end loop;
 update public.user_streak_freezes set freeze_count=balance,qualified_progress=progress_count,
   last_resolved_day=today,state_version=state_version+1 where user_id=p_user
   and (freeze_count,qualified_progress,last_resolved_day) is distinct from(balance,progress_count,today);
end $$;

create function public.get_learning_day_status() returns jsonb
language plpgsql security definer set search_path=pg_catalog as $$
declare actor uuid:=auth.uid(); frozen public.user_streak_freezes; day_row gamification.learning_days;
 today date:=(clock_timestamp() at time zone 'Asia/Ho_Chi_Minh')::date;
begin
 if actor is null then raise insufficient_privilege; end if;
 select * into frozen from public.user_streak_freezes where user_id=actor;
 if frozen.baseline_day is not null then
   perform gamification.reconcile_account_days(actor,
     greatest(frozen.baseline_day+1,coalesce(frozen.last_resolved_day,today)-1));
   select * into frozen from public.user_streak_freezes where user_id=actor;
 end if;
 select * into day_row from gamification.learning_days where user_id=actor and local_day=today;
 return jsonb_build_object('day',today,'activeMs',coalesce(day_row.active_ms,0),
   'qualified',coalesce(day_row.active_ms>=300000,false),'freezeCount',frozen.freeze_count,
   'currentStreak',case when frozen.baseline_day is not null then day_row.streak_after end,
   'longestStreak',case when frozen.baseline_longest is not null then day_row.longest_after end,
   'freezeProgress',frozen.qualified_progress,'baselineReady',frozen.baseline_day is not null,
   'frozenDates',coalesce((select jsonb_agg(local_day::text order by local_day)
     from gamification.learning_days where user_id=actor and protection='freeze' and local_day>=today-60),'[]'),
   'freezeUsedForDate',(select max(local_day)::text from gamification.learning_days
     where user_id=actor and protection='freeze' and local_day=today-1));
end $$;
grant create on schema gamification,public to gamification_writer;
alter function gamification.reconcile_account_days(uuid,date) owner to gamification_writer;
alter function public.get_learning_day_status() owner to gamification_writer;
revoke create on schema gamification,public from gamification_writer;
grant execute on function gamification.reconcile_account_days(uuid,date) to gamification_writer;
revoke all on function gamification.reconcile_account_days(uuid,date) from public,anon,authenticated,service_role;
revoke all on function public.get_learning_day_status() from public,anon,service_role;
grant execute on function public.get_learning_day_status() to authenticated;

create function gamification.rewind_day_resolution() returns trigger
language plpgsql security definer set search_path=pg_catalog as $$
begin
 if tg_op='INSERT' or new.active_ms is distinct from old.active_ms then
   update public.user_streak_freezes set last_resolved_day=least(last_resolved_day,new.local_day-1)
     where user_id=new.user_id and baseline_day is not null and new.local_day>baseline_day;
 end if;
 return null;
end $$;
create trigger rewind_time_day after insert or update of active_ms on gamification.learning_days
 for each row execute function gamification.rewind_day_resolution();
revoke all on function gamification.rewind_day_resolution() from public,anon,authenticated,service_role;

create procedure gamification.reconcile_learning_days(p_limit int default 100)
language plpgsql as $$
declare candidate record;
begin
 if p_limit not between 1 and 500 or p_limit is null then raise invalid_parameter_value; end if;
 for candidate in select user_id,baseline_day,last_resolved_day from public.user_streak_freezes f
   where baseline_day is not null and (
     last_resolved_day is null or last_resolved_day<(clock_timestamp() at time zone 'Asia/Ho_Chi_Minh')::date
     or exists(select from gamification.learning_days d where d.user_id=f.user_id and d.confirmed_at is null
       and clock_timestamp()>=(d.local_day+2)::timestamp at time zone 'Asia/Ho_Chi_Minh'
       and d.local_day>f.baseline_day))
   order by last_resolved_day nulls first,user_id limit p_limit
 loop
   perform set_config('request.jwt.claim.sub',candidate.user_id::text,true);
   begin
     update gamification.time_segments set verification_status='rejected',
       verification=verification||'{"rejected":"insufficient_evidence"}'::jsonb
       where user_id=candidate.user_id and verification_status='pending'
         and clock_timestamp()>=((start_at at time zone 'Asia/Ho_Chi_Minh')::date+2)::timestamp at time zone 'Asia/Ho_Chi_Minh';
     perform gamification.reconcile_account_days(candidate.user_id,
       greatest(candidate.baseline_day+1,coalesce(candidate.last_resolved_day,
         (clock_timestamp() at time zone 'Asia/Ho_Chi_Minh')::date)-1));
   exception when others then
     raise warning 'Learning day reconciliation deferred, SQLSTATE %',sqlstate;
   end;
   commit;
 end loop;
end $$;
revoke all on procedure gamification.reconcile_learning_days(int) from public,anon,authenticated,service_role;
do $$ begin
 if exists(select from pg_extension where extname='pg_cron') then
   perform cron.schedule('gamification-days','* * * * *','call gamification.reconcile_learning_days(100)');
 end if;
end $$;
