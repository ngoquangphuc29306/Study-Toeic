set local lock_timeout='3s';
create table gamification.goals (
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null references auth.users(id) on delete cascade,
 period_kind text not null check(period_kind in ('day','week')),
 starts_on date not null,metric text not null,target integer not null check(target>0),
 focus text check(focus in ('vocabulary','grammar','listening','reading')),
 repeat_weekly boolean not null default false,
 status text not null default 'active' check(status in ('active','orientation','cancelled')),
 revision bigint not null default 1 check(revision>0),is_current boolean not null default true,
 confirmed_at timestamptz,completed boolean,announced_at timestamptz,
 created_at timestamptz not null default clock_timestamp(),
 unique(user_id,id),unique(user_id,period_kind,starts_on,revision),
 check((period_kind='day' and metric in ('active_minutes','new_words') and not repeat_weekly)
   or (period_kind='week' and metric='learning_days' and target<=7 and extract(isodow from starts_on)=1)),
 check((confirmed_at is null)=(completed is null))
);
create unique index goals_one_current on gamification.goals(user_id,period_kind,starts_on) where is_current;
alter table gamification.goals enable row level security;
alter table gamification.goals force row level security;
revoke all on gamification.goals from public,anon,authenticated,service_role;
grant select,insert,update on gamification.goals to gamification_writer;
create policy writer_goals on gamification.goals to gamification_writer
 using(user_id=auth.uid()) with check(user_id=auth.uid());

-- A fixed deployment boundary proves complete receipt coverage for new accounts.
do $$ begin
 execute format('create function gamification.new_word_capture_started_at() returns timestamptz
   language sql immutable set search_path=pg_catalog as %L',
   'select '||quote_literal(clock_timestamp())||'::timestamptz');
end $$;
revoke all on function gamification.new_word_capture_started_at() from public,anon,authenticated,service_role;

-- Absence of history is never evidence that a legacy learner's word is new.
create function gamification.snapshot_new_word() returns trigger
language plpgsql security definer set search_path=pg_catalog as $$
declare known boolean;
begin
 if exists(select from gamification.targets where id=new.target_id and task_kind='vocabulary') then
   if exists(select from auth.users u where u.id=new.user_id
      and u.created_at>=gamification.new_word_capture_started_at()) then
     known:=not exists(select from gamification.activity_receipts r
       where r.user_id=new.user_id and r.target_id=new.target_id and r.validity='valid');
   end if;
   if known is not null then
     new.evidence:=new.evidence||jsonb_build_object('new_word_known',known);
   end if;
 end if;
 return new;
end $$;
revoke all on function gamification.snapshot_new_word() from public,anon,authenticated,service_role;
create trigger receipt_new_word before insert on gamification.activity_receipts
 for each row execute function gamification.snapshot_new_word();

create function gamification.new_words_on(p_user uuid,p_day date) returns integer
language sql stable security definer set search_path=pg_catalog as $$
 select case when exists(select from auth.users u
     where u.id=p_user and u.created_at>=gamification.new_word_capture_started_at())
   and not exists(select from gamification.activity_receipts r join gamification.targets t on t.id=r.target_id
     where r.user_id=p_user and r.local_day=p_day and r.validity='valid' and t.task_kind='vocabulary'
       and (r.evidence->>'new_word_known') is null)
 then (select count(distinct target_id)::integer from gamification.activity_receipts
   where user_id=p_user and local_day=p_day and validity='valid' and evidence->>'new_word_known'='true') end
$$;
revoke all on function gamification.new_words_on(uuid,date) from public,anon,authenticated,service_role;
grant execute on function gamification.new_words_on(uuid,date) to gamification_writer;

create function gamification.goal_view(p_goal gamification.goals) returns jsonb
language plpgsql stable security definer set search_path=pg_catalog as $$
declare progress bigint; waiting boolean;
begin
 if p_goal.id is null then return null; end if;
 if p_goal.metric='new_words' then
   progress:=gamification.new_words_on(p_goal.user_id,p_goal.starts_on);
 elsif p_goal.metric='active_minutes' then
   select coalesce(active_ms,0)/60000 into progress from gamification.learning_days
     where user_id=p_goal.user_id and local_day=p_goal.starts_on;
   progress:=coalesce(progress,0);
 else
   select count(*) into progress from gamification.learning_days where user_id=p_goal.user_id
     and local_day>=p_goal.starts_on and local_day<p_goal.starts_on+7 and active_ms>=300000
     and (p_goal.status<>'orientation' or local_day>=(p_goal.created_at at time zone 'Asia/Ho_Chi_Minh')::date);
 end if;
 select exists(select from gamification.time_segments where user_id=p_goal.user_id and validity='valid'
   and verification_status='pending' and start_at<
     ((p_goal.starts_on+case when p_goal.period_kind='day' then 1 else 7 end)::timestamp at time zone 'Asia/Ho_Chi_Minh')
   and end_at>(p_goal.starts_on::timestamp at time zone 'Asia/Ho_Chi_Minh')) into waiting;
 return jsonb_build_object('id',p_goal.id,'periodKind',p_goal.period_kind,'startsOn',p_goal.starts_on,
   'metric',p_goal.metric,'target',p_goal.target,'focus',p_goal.focus,'repeatWeekly',p_goal.repeat_weekly,
   'status',p_goal.status,'revision',p_goal.revision,'progress',progress,'pending',waiting,
   'completed',p_goal.completed);
end $$;
revoke all on function gamification.goal_view(gamification.goals) from public,anon,authenticated,service_role;

create function public.set_learning_goal(p_period_kind text,p_metric text,p_target integer,
 p_focus text,p_repeat_weekly boolean,p_action text,p_expected_revision bigint)
returns jsonb language plpgsql security definer set search_path=pg_catalog as $$
declare actor uuid:=auth.uid(); today date:=(clock_timestamp() at time zone 'Asia/Ho_Chi_Minh')::date;
 week_start date; start_day date; prior gamification.goals; next_goal gamification.goals;
 desired_status text:='active'; desired_repeat boolean:=p_repeat_weekly; future gamification.goals;
begin
 if actor is null then raise insufficient_privilege; end if;
 if p_period_kind is null or p_period_kind not in ('day','week') or p_metric is null or p_target is null
   or p_target<1 or p_expected_revision is null or p_expected_revision<0 or p_repeat_weekly is null
   or p_action is null or p_action not in ('set','cancel','stop_repeat')
   or (p_focus is not null and p_focus not in ('vocabulary','grammar','listening','reading'))
   or (p_period_kind='day' and (p_metric not in ('active_minutes','new_words') or p_repeat_weekly or p_action='stop_repeat'))
   or (p_period_kind='week' and (p_metric<>'learning_days' or p_target>7)) then raise invalid_parameter_value; end if;
 perform gamification.source_gate(); perform gamification.initialize_account(actor);
 perform 1 from gamification.account_state where user_id=actor for update;
 week_start:=date_trunc('week',today)::date;
 start_day:=case when p_period_kind='day' then today when p_action='set' then week_start+7 else week_start end;
 select * into prior from gamification.goals where user_id=actor and period_kind=p_period_kind
   and starts_on=start_day and is_current for update;
 if p_action<>'set' then
   if prior.id is null or prior.confirmed_at is not null then raise exception 'SOURCE_CLOSED' using errcode='55000'; end if;
   if p_action='cancel' then desired_status:='cancelled'; else desired_status:=prior.status; end if;
   desired_repeat:=false;
   p_metric:=prior.metric; p_target:=prior.target; p_focus:=prior.focus;
 end if;
 if prior.id is not null and prior.metric=p_metric and prior.target=p_target and prior.focus is not distinct from p_focus
   and prior.repeat_weekly=desired_repeat and prior.status=desired_status
   and not (p_action='stop_repeat' and exists(select from gamification.goals where user_id=actor
     and period_kind='week' and starts_on>week_start and is_current and repeat_weekly)) then
   return gamification.goal_view(prior);
 end if;
 if coalesce(prior.revision,0)<>p_expected_revision then raise exception 'VERSION_CONFLICT' using errcode='40001'; end if;
 update gamification.goals set is_current=false where id=prior.id;
 insert into gamification.goals(user_id,period_kind,starts_on,metric,target,focus,repeat_weekly,status,revision)
 values(actor,p_period_kind,start_day,p_metric,p_target,p_focus,desired_repeat,desired_status,coalesce(prior.revision,0)+1)
 returning * into next_goal;
 if p_period_kind='week' and p_action='set' then
   -- The current first week is orientation, never a retroactive commitment.
   insert into gamification.goals(user_id,period_kind,starts_on,metric,target,focus,repeat_weekly,status)
     values(actor,'week',week_start,p_metric,p_target,p_focus,desired_repeat,'orientation')
     on conflict (user_id,period_kind,starts_on) where is_current do nothing;
 elsif p_action='stop_repeat' then
   -- Stop future repetitions without cancelling this week's commitment.
   for future in select * from gamification.goals where user_id=actor and period_kind='week'
     and starts_on>week_start and is_current and repeat_weekly
   loop
     update gamification.goals set is_current=false where id=future.id;
     insert into gamification.goals(user_id,period_kind,starts_on,metric,target,focus,status,revision)
       values(actor,'week',future.starts_on,future.metric,future.target,future.focus,'cancelled',future.revision+1);
   end loop;
 end if;
 return gamification.goal_view(next_goal);
end $$;
revoke all on function public.set_learning_goal(text,text,integer,text,boolean,text,bigint) from public,anon,service_role;
grant execute on function public.set_learning_goal(text,text,integer,text,boolean,text,bigint) to authenticated;

create function gamification.reconcile_account_goals(p_user uuid) returns void
language plpgsql security definer set search_path=pg_catalog as $$
declare today date:=(clock_timestamp() at time zone 'Asia/Ho_Chi_Minh')::date; g gamification.goals;
 end_day date; progress bigint; waiting boolean;
begin
 if auth.uid() is distinct from p_user then raise insufficient_privilege; end if;
 perform gamification.source_gate(); perform 1 from gamification.account_state where user_id=p_user for update;
 -- Continue the saved daily choice. Cancellation stops continuation.
 select * into g from gamification.goals where user_id=p_user and period_kind='day' and is_current
   order by starts_on desc limit 1;
 if g.id is not null and g.starts_on<today and g.status='active' then
   insert into gamification.goals(user_id,period_kind,starts_on,metric,target,focus)
     values(p_user,'day',today,g.metric,g.target,g.focus)
     on conflict (user_id,period_kind,starts_on) where is_current do nothing;
 end if;
 -- One successor per chosen plan; no global scheduler or recurrence engine.
 for g in select plan.* from gamification.goals plan where user_id=p_user and period_kind='week'
   and is_current and repeat_weekly and status<>'cancelled' and starts_on<=today
   and not exists(select from gamification.goals next where next.user_id=p_user and next.period_kind='week'
     and next.is_current and next.starts_on=plan.starts_on+7)
 loop
   insert into gamification.goals(user_id,period_kind,starts_on,metric,target,focus,repeat_weekly)
     values(p_user,'week',g.starts_on+7,g.metric,g.target,g.focus,true)
     on conflict (user_id,period_kind,starts_on) where is_current do nothing;
 end loop;
 for g in select * from gamification.goals where user_id=p_user and is_current
   and starts_on+case when period_kind='day' then 2 else 8 end<=today
 loop
   end_day:=g.starts_on+case when g.period_kind='day' then 1 else 7 end;
   select exists(select from gamification.time_segments s where s.user_id=p_user and s.validity='valid'
     and s.verification_status='pending' and s.start_at<(end_day::timestamp at time zone 'Asia/Ho_Chi_Minh')
     and s.end_at>(g.starts_on::timestamp at time zone 'Asia/Ho_Chi_Minh')) into waiting;
   if waiting then continue; end if;
   progress:=(gamification.goal_view(g)->>'progress')::bigint;
   if progress is null then continue; end if;
   update gamification.goals set confirmed_at=coalesce(confirmed_at,clock_timestamp()),
     completed=(g.status='active' and progress>=g.target) where id=g.id
     and (confirmed_at is null or completed is distinct from (g.status='active' and progress>=g.target));
 end loop;
end $$;
revoke all on function gamification.reconcile_account_goals(uuid) from public,anon,authenticated,service_role;

create procedure gamification.process_learning_goals(p_limit integer default 100)
language plpgsql as $$
declare candidate record;
begin
 if p_limit is null or p_limit not between 1 and 500 then raise invalid_parameter_value; end if;
 for candidate in select user_id from gamification.goals plan where is_current and (
   (confirmed_at is null and starts_on+case when period_kind='day' then 2 else 8 end
     <=(clock_timestamp() at time zone 'Asia/Ho_Chi_Minh')::date
     and (metric<>'new_words' or gamification.new_words_on(plan.user_id,plan.starts_on) is not null)
     and not exists(select from gamification.time_segments s where s.user_id=plan.user_id and s.validity='valid'
       and s.verification_status='pending' and s.start_at<((plan.starts_on+
         case when plan.period_kind='day' then 1 else 7 end)::timestamp at time zone 'Asia/Ho_Chi_Minh')
       and s.end_at>(plan.starts_on::timestamp at time zone 'Asia/Ho_Chi_Minh')))
   or (period_kind='week' and repeat_weekly and status<>'cancelled'
     and starts_on<=(clock_timestamp() at time zone 'Asia/Ho_Chi_Minh')::date
     and not exists(select from gamification.goals successor where successor.user_id=plan.user_id
       and successor.period_kind='week' and successor.is_current and successor.starts_on=plan.starts_on+7)))
   group by user_id order by min(starts_on),user_id limit p_limit
 loop
   perform set_config('request.jwt.claim.sub',candidate.user_id::text,true);
   begin
     perform gamification.reconcile_account_goals(candidate.user_id);
   exception when others then raise warning 'Learning goal reconciliation deferred, SQLSTATE %',sqlstate;
   end;
   commit;
 end loop;
end $$;
revoke all on procedure gamification.process_learning_goals(integer) from public,anon,authenticated,service_role;
do $$ begin
 if exists(select from pg_extension where extname='pg_cron') then
   perform cron.schedule('gamification-goals','*/5 * * * *','call gamification.process_learning_goals(100)');
 end if;
end $$;
