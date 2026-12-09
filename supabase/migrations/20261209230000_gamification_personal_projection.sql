set local lock_timeout='3s';
-- Range union keeps elapsed-period comparisons honest even midway through a day.
create function gamification.active_ms_between(p_user uuid,p_from timestamptz,p_to timestamptz)
returns bigint language sql stable security definer set search_path=pg_catalog as $$
 with spans as (
   select coalesce(range_agg(tstzrange(greatest(start_at,p_from),least(end_at,p_to),'[)'))
     filter(where segment_kind='learning'),'{}'::tstzmultirange) as learned,
     coalesce(range_agg(tstzrange(greatest(start_at,p_from),least(coalesce(end_at,p_to),p_to),'[)'))
     filter(where segment_kind='account_pause'),'{}'::tstzmultirange) as paused
   from gamification.time_segments where user_id=p_user and validity='valid' and verification_status='confirmed'
     and start_at<p_to and coalesce(end_at,p_to)>p_from
 ) select coalesce(floor(sum(extract(epoch from (upper(piece)-lower(piece)))*1000)),0)::bigint
 from spans cross join lateral unnest(learned-paused) piece
$$;
revoke all on function gamification.active_ms_between(uuid,timestamptz,timestamptz) from public,anon,authenticated,service_role;

create function gamification.personal_progress(p_period text) returns jsonb
language plpgsql security definer set search_path=pg_catalog as $$
declare actor uuid:=auth.uid(); now_at timestamptz:=clock_timestamp(); today date;
 state gamification.account_state; day_status jsonb; cfg jsonb;
 start_day date; previous_day date; begin_at timestamptz; previous_at timestamptz; previous_end timestamptz;
 xp bigint; active bigint; days bigint; all_days bigint; comparison jsonb;
 heatmap jsonb; features jsonb; focuses jsonb; day_goal jsonb; week_goal jsonb; next_goal jsonb; pending boolean;
begin
 if actor is null then raise insufficient_privilege; end if;
 if p_period is null or p_period not in ('day','week','month','all') then raise invalid_parameter_value; end if;
 perform gamification.source_gate(); perform gamification.initialize_account(actor);
 perform 1 from gamification.account_state where user_id=actor for update;
 perform gamification.reconcile_account_goals(actor);
 day_status:=public.get_learning_day_status();
 select * into strict state from gamification.account_state where user_id=actor;
 select parameters->'level' into cfg from gamification.configs where is_active;
 today:=(now_at at time zone 'Asia/Ho_Chi_Minh')::date;
 start_day:=case p_period when 'day' then today when 'week' then date_trunc('week',today)::date
   when 'month' then date_trunc('month',today)::date else (state.xp_started_at at time zone 'Asia/Ho_Chi_Minh')::date end;
 begin_at:=start_day::timestamp at time zone 'Asia/Ho_Chi_Minh';
 select coalesce(sum(delta_xp),0) into xp from gamification.xp_ledger
   where user_id=actor and effective_at>=begin_at and effective_at<now_at;
 active:=gamification.active_ms_between(actor,begin_at,now_at);
 select count(*) into days from gamification.learning_days where user_id=actor and local_day>=start_day
   and local_day<=today and active_ms>=300000;
 select count(*) into all_days from gamification.learning_days where user_id=actor and active_ms>=300000;
 comparison:=jsonb_build_object('xp',null,'activeMs',null,'learningDays',null);
 if p_period<>'all' then
   previous_day:=case p_period when 'day' then start_day-1 when 'week' then start_day-7
     else (start_day-interval '1 month')::date end;
   previous_at:=previous_day::timestamp at time zone 'Asia/Ho_Chi_Minh';
   previous_end:=least(begin_at,previous_at+(now_at-begin_at));
   -- Incomplete pre-launch history is unknown, never an invented zero baseline.
   if previous_at>=state.xp_started_at then
     select jsonb_build_object('xp',xp-coalesce(sum(delta_xp),0),
       'activeMs',active-gamification.active_ms_between(actor,previous_at,previous_end),
       'learningDays',days-(select count(*) from generate_series(previous_day::timestamp,
         (previous_end at time zone 'Asia/Ho_Chi_Minh')::date::timestamp,interval '1 day') d
         where gamification.active_ms_between(actor,d at time zone 'Asia/Ho_Chi_Minh',
           least(previous_end,(d+interval '1 day') at time zone 'Asia/Ho_Chi_Minh'))>=300000))
     into comparison from gamification.xp_ledger where user_id=actor and effective_at>=previous_at and effective_at<previous_end;
   end if;
 end if;
 select coalesce(jsonb_agg(jsonb_build_object('day',calendar.day::date,'activeMs',coalesce(d.active_ms,0),
   'state',case when calendar.day::date<(state.xp_started_at at time zone 'Asia/Ho_Chi_Minh')::date then 'unknown'
     when d.active_ms>=300000 and calendar.day::date=today then 'qualified'
     when d.active_ms>=300000 and d.confirmed_at is null then 'pending'
     else coalesce(d.state,'open') end) order by calendar.day),'[]'::jsonb)
 into heatmap from generate_series((today-89)::timestamp,today::timestamp,interval '1 day') calendar(day)
 left join gamification.learning_days d on d.user_id=actor and d.local_day=calendar.day::date;
 select coalesce(jsonb_agg(jsonb_build_object('key',key,'activeMs',amount) order by key),'[]'::jsonb) into features
 from (select axis.key,sum(axis.value::bigint) amount from gamification.learning_days d
   cross join lateral jsonb_each_text(d.feature_ms) axis where d.user_id=actor and d.local_day>=start_day and d.local_day<=today
   group by axis.key) totals;
 select coalesce(jsonb_agg(jsonb_build_object('key',key,'activeMs',amount) order by key),'[]'::jsonb) into focuses
 from (select axis.key,sum(axis.value::bigint) amount from gamification.learning_days d
   cross join lateral jsonb_each_text(d.focus_ms) axis where d.user_id=actor and d.local_day>=start_day and d.local_day<=today
   group by axis.key) totals;
 select gamification.goal_view(g) into day_goal from gamification.goals g where g.user_id=actor
   and g.period_kind='day' and g.starts_on=today and g.is_current;
 select gamification.goal_view(g) into week_goal from gamification.goals g where g.user_id=actor
   and g.period_kind='week' and g.starts_on=date_trunc('week',today)::date and g.is_current;
 select gamification.goal_view(g) into next_goal from gamification.goals g where g.user_id=actor
   and g.period_kind='week' and g.starts_on=date_trunc('week',today)::date+7 and g.is_current;
 select exists(select from gamification.activity_receipts where user_id=actor and validity='valid' and processing_status<>'processed')
   or exists(select from gamification.time_segments where user_id=actor and validity='valid' and verification_status='pending') into pending;
 return jsonb_build_object('asOf',now_at,'period',p_period,'startsOn',start_day,'endsOn',today,
   'xp',greatest(xp,0),'activeMs',active,'learningDays',days,'totalLearningDays',all_days,
   'levelProgress',gamification.level_progress(state.total_xp,cfg),'comparison',comparison,
   'currentStreak',day_status->'currentStreak','longestStreak',day_status->'longestStreak',
   'freezeCount',coalesce((day_status->>'freezeCount')::integer,1),'freezeProgress',
     case when day_status->>'baselineReady'='true' then day_status->'freezeProgress' else 'null'::jsonb end,
   'todayActiveMs',coalesce((day_status->>'activeMs')::bigint,0),'todayQualified',coalesce((day_status->>'qualified')::boolean,false),
   'baselineReady',coalesce((day_status->>'baselineReady')::boolean,false),
   'timePaused',state.time_paused,'timeControlVersion',state.time_control_version,
   'heatmap',heatmap,'featureTotals',features,'focusTotals',focuses,'dayGoal',day_goal,'weekGoal',week_goal,'nextWeekGoal',next_goal,
   'newWordsSupported',gamification.new_words_on(actor,today) is not null,'pending',pending,
   'reminder',jsonb_build_object('enabled',state.reminder_enabled,'days',state.reminder_days,
     'time',state.reminder_time,'paused',state.reminder_paused));
end $$;
revoke all on function gamification.personal_progress(text) from public,anon,authenticated,service_role;

create function public.get_learning_progress(p_view text,p_reference uuid,p_period text)
returns jsonb language plpgsql security definer set search_path=pg_catalog as $$
begin
 if auth.uid() is null then raise insufficient_privilege; end if;
 if p_view in ('overview','progress') then return gamification.personal_progress(p_period); end if;
 if p_view='session' then return public.get_learning_progress(p_view,p_reference); end if;
 raise invalid_parameter_value;
end $$;
revoke all on function public.get_learning_progress(text,uuid,text) from public,anon,service_role;
grant execute on function public.get_learning_progress(text,uuid,text) to authenticated;
