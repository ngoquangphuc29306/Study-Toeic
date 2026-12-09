set local lock_timeout='3s';
create function gamification.badge_counts(p_user uuid) returns jsonb
language plpgsql stable security definer set search_path=pg_catalog as $$
declare a gamification.account_state; curve jsonb; counts jsonb; longest integer;
begin
 select * into strict a from gamification.account_state where user_id=p_user;
 select parameters->'level' into curve from gamification.configs where is_active;
 select greatest(f.baseline_longest,(select max(d.longest_after) from gamification.learning_days d
   where d.user_id=p_user and (d.confirmed_at is not null or d.active_ms>=300000))) into longest
   from public.user_streak_freezes f where f.user_id=p_user and f.baseline_day is not null;
 select jsonb_build_object(
   'words',count(distinct r.target_id) filter(where t.task_kind='vocabulary'),
   'synonyms',count(distinct r.target_id) filter(where t.task_kind='synonym'),
   'games',count(distinct r.target_id) filter(where r.source_kind='game_unit'),
   'toeic',count(distinct r.target_id) filter(where t.task_kind='toeic'),
   'recall',case when bool_or(r.recall_claim_valid or
     (r.evidence->>'independent'='true' and r.evidence->>'answer_exposed'='false')) then
     count(distinct r.target_id) filter(where r.recall_claim_valid) end,
   'repair',case when bool_or(r.repair_claim_valid or
     (r.evidence->>'independent'='true' and r.evidence->>'answer_exposed'='false')) then
     count(distinct r.target_id) filter(where r.repair_claim_valid) end)
 into counts from gamification.activity_receipts r join gamification.targets t on t.id=r.target_id
 where r.user_id=p_user and r.validity='valid' and r.evidence->>'completion'='true';
 return counts||jsonb_build_object('level_journey',(gamification.level_progress(a.total_xp,curve)->>'level')::bigint,
   'streak_rhythm',longest,'active_time',a.total_active_ms/3600000,
   'weekly_goals',(select count(distinct starts_on) from gamification.goals where user_id=p_user
     and period_kind='week' and is_current and status='active' and completed and confirmed_at is not null),
   'founder',(select (created_at<a.xp_started_at)::integer from auth.users where id=p_user));
end $$;
revoke all on function gamification.badge_counts(uuid) from public,anon,authenticated,service_role;

create function gamification.reconcile_account_achievements(p_user uuid) returns void
language plpgsql security definer set search_path=pg_catalog as $$
declare a gamification.account_state; cfg uuid; counts jsonb; code text; milestones integer[]; mark integer;
 last_level bigint; current_level bigint;
begin
 if auth.uid() is distinct from p_user then raise insufficient_privilege; end if;
 perform gamification.source_gate();
 select * into strict a from gamification.account_state where user_id=p_user for update;
 select id into cfg from gamification.configs where is_active;
 counts:=gamification.badge_counts(p_user);
 current_level:=(counts->>'level_journey')::bigint;
 select coalesce(max(milestone),1) into last_level from gamification.achievements where user_id=p_user and kind='level';
 if current_level>last_level then
   insert into gamification.achievements(user_id,kind,group_code,milestone,achieved_at,config_id,evidence_ref)
   select p_user,'level','level',level,clock_timestamp(),cfg,
     jsonb_build_object('totalXp',a.total_xp,'sourceVersion',a.source_version)
     from generate_series(last_level+1,current_level) level
   on conflict(user_id,kind,group_code,milestone) do nothing;
 end if;
 foreach code in array gamification.badge_group_codes() loop
   milestones:=case code when 'level_journey' then array[5,20,50,100] when 'streak_rhythm' then array[7,30,100]
     when 'active_time' then array[1,10,50] when 'recall' then array[10,30,100] when 'repair' then array[10,30,100]
     when 'words' then array[50,200,500] when 'synonyms' then array[20,100,300] when 'games' then array[50,200,500]
     when 'toeic' then array[50,200,500] when 'weekly_goals' then array[1,4,12] else array[1] end;
   foreach mark in array milestones loop
     if (counts->>code)::bigint>=mark then
       insert into gamification.achievements(user_id,kind,group_code,milestone,achieved_at,config_id,evidence_ref)
       values(p_user,'badge',code,mark,clock_timestamp(),cfg,
         jsonb_build_object('count',(counts->>code)::bigint,'sourceVersion',a.source_version))
       on conflict(user_id,kind,group_code,milestone) do nothing;
     end if;
   end loop;
 end loop;
end $$;
revoke all on function gamification.reconcile_account_achievements(uuid) from public,anon,authenticated,service_role;

create function gamification.badge_progress() returns jsonb
language plpgsql security definer set search_path=pg_catalog as $$
declare actor uuid:=auth.uid(); a gamification.account_state; counts jsonb; groups jsonb:='[]';
 code text; milestones integer[]; unlocked integer[]; waiting boolean;
begin
 if actor is null then raise insufficient_privilege; end if;
 perform gamification.source_gate();
 perform gamification.initialize_account(actor);
 perform 1 from gamification.account_state where user_id=actor for update;
 perform gamification.reconcile_account_goals(actor);
 perform gamification.reconcile_account_achievements(actor);
 select * into strict a from gamification.account_state where user_id=actor;
 counts:=gamification.badge_counts(actor);
 select exists(select from gamification.activity_receipts where user_id=actor and validity='valid' and processing_status<>'processed')
   or exists(select from gamification.time_segments where user_id=actor and validity='valid' and verification_status='pending') into waiting;
 foreach code in array gamification.badge_group_codes() loop
   milestones:=case code when 'level_journey' then array[5,20,50,100] when 'streak_rhythm' then array[7,30,100]
     when 'active_time' then array[1,10,50] when 'recall' then array[10,30,100] when 'repair' then array[10,30,100]
     when 'words' then array[50,200,500] when 'synonyms' then array[20,100,300] when 'games' then array[50,200,500]
     when 'toeic' then array[50,200,500] when 'weekly_goals' then array[1,4,12] else array[1] end;
   groups:=groups||jsonb_build_array(jsonb_build_object('code',code,'progress',counts->code,
     'supported',(counts->>code) is not null,'pending',waiting,'milestones',(
       select jsonb_agg(jsonb_build_object('value',m,'achievementId',b.id,'achievedAt',b.achieved_at) order by m)
       from unnest(milestones) m left join gamification.achievements b on b.user_id=actor
         and b.kind='badge' and b.group_code=code and b.milestone=m and b.validity='valid')));
 end loop;
 select coalesce(array_agg(milestone order by milestone),'{}'::integer[]) into unlocked
   from gamification.achievements where user_id=actor and kind='badge' and group_code='level_journey' and validity='valid';
 return jsonb_build_object('asOf',clock_timestamp(),'groups',groups,'appearance',jsonb_build_object(
   'selectedBadges',a.selected_badges,'avatarFrame',a.avatar_frame,'titleLevel',a.title_level,
   'availableFrames',unlocked,'celebrationEnabled',a.celebration_enabled));
end $$;
revoke all on function gamification.badge_progress() from public,anon,authenticated,service_role;

create function public.set_learning_preferences(p_patch jsonb) returns jsonb
language plpgsql security definer set search_path=pg_catalog as $$
declare actor uuid:=auth.uid(); a gamification.account_state; selected uuid[]; days smallint[];
 frame integer; title integer; enabled boolean; at_time time;
begin
 if actor is null then raise insufficient_privilege; end if;
 if p_patch is null or gamification.is_whitelisted_object(p_patch,array[
   'selectedBadges','avatarFrame','titleLevel','celebrationEnabled','reminderEnabled','reminderDays','reminderTime','reminderPaused'],2048) is not true
   then raise invalid_parameter_value; end if;
 if exists(select from jsonb_each(p_patch) e where
   case when e.key in ('celebrationEnabled','reminderEnabled','reminderPaused') then jsonb_typeof(e.value)<>'boolean'
     when e.key in ('selectedBadges','reminderDays') then jsonb_typeof(e.value)<>'array'
     when e.key in ('avatarFrame','titleLevel') then jsonb_typeof(e.value) not in ('null','number')
     else jsonb_typeof(e.value) not in ('null','string') end) then raise invalid_parameter_value; end if;
 perform gamification.source_gate(); perform gamification.initialize_account(actor);
 select * into strict a from gamification.account_state where user_id=actor for update;
 perform gamification.reconcile_account_achievements(actor);
 selected:=a.selected_badges; days:=a.reminder_days; frame:=a.avatar_frame; title:=a.title_level;
 enabled:=a.reminder_enabled; at_time:=a.reminder_time;
 if p_patch ? 'selectedBadges' then
   select coalesce(array_agg(value::uuid),'{}'::uuid[]) into selected from jsonb_array_elements_text(p_patch->'selectedBadges');
   if not gamification.is_distinct_array(selected,3) or exists(select from unnest(selected) choice(id) where not exists(
     select from gamification.achievements b where b.id=choice.id and b.user_id=actor and b.kind='badge' and b.validity='valid'))
     then raise invalid_parameter_value; end if;
 end if;
 if p_patch ? 'avatarFrame' then frame:=(p_patch->>'avatarFrame')::integer; end if;
 if p_patch ? 'titleLevel' then title:=(p_patch->>'titleLevel')::integer; end if;
 if exists(select from unnest(array[frame,title]) choice(mark) where choice.mark is not null and not exists(
   select from gamification.achievements b where b.user_id=actor and b.kind='badge' and b.group_code='level_journey'
     and b.milestone=choice.mark and b.validity='valid')) then raise invalid_parameter_value; end if;
 if p_patch ? 'reminderDays' then
   select coalesce(array_agg(value::smallint),'{}'::smallint[]) into days from jsonb_array_elements_text(p_patch->'reminderDays');
   if not gamification.is_distinct_array(days,7) or not days<@array[1,2,3,4,5,6,7]::smallint[] then raise invalid_parameter_value; end if;
 end if;
 if p_patch ? 'reminderEnabled' then enabled:=(p_patch->>'reminderEnabled')::boolean; end if;
 if p_patch ? 'reminderTime' then
   if p_patch->>'reminderTime' is not null and p_patch->>'reminderTime' !~ '^([01][0-9]|2[0-3]):[0-5][0-9](:00)?$'
     then raise invalid_parameter_value; end if;
   at_time:=(p_patch->>'reminderTime')::time;
 end if;
 if enabled and (at_time is null or cardinality(days)=0) then raise invalid_parameter_value; end if;
 update gamification.account_state set selected_badges=selected,avatar_frame=frame,title_level=title,
   celebration_enabled=coalesce((p_patch->>'celebrationEnabled')::boolean,a.celebration_enabled),
   reminder_enabled=enabled,reminder_days=days,reminder_time=at_time,
   reminder_paused=coalesce((p_patch->>'reminderPaused')::boolean,a.reminder_paused) where user_id=actor;
 return gamification.badge_progress();
end $$;
revoke all on function public.set_learning_preferences(jsonb) from public,anon,service_role;
grant execute on function public.set_learning_preferences(jsonb) to authenticated;

create function public.claim_learning_feedback(p_context text,p_reference uuid default null) returns jsonb
language plpgsql security definer set search_path=pg_catalog as $$
declare actor uuid:=auth.uid(); a gamification.account_state; g gamification.goals; progress jsonb;
 today date:=(clock_timestamp() at time zone 'Asia/Ho_Chi_Minh')::date;
 levels jsonb:='[]'; badges jsonb:='[]'; goals jsonb:='[]'; remind boolean:=false; waiting boolean; version bigint;
begin
 if actor is null then raise insufficient_privilege; end if;
 if p_context is null or p_context not in ('overview','results') then raise invalid_parameter_value; end if;
 perform gamification.source_gate(); perform gamification.initialize_account(actor);
 select * into strict a from gamification.account_state where user_id=actor for update;
 if p_context='results' then
   if not exists(select from gamification.activity_receipts where id=p_reference and user_id=actor) then raise insufficient_privilege; end if;
   if exists(select from gamification.activity_receipts where id=p_reference and processing_status<>'processed')
     then return jsonb_build_object('levels',levels,'badges',badges,'goals',goals,'reminder',false,'statusChanged',false); end if;
 end if;
 perform gamification.reconcile_account_goals(actor);
 perform gamification.reconcile_account_achievements(actor);
 select coalesce(jsonb_agg(milestone order by milestone),'[]') into levels from gamification.achievements
   where user_id=actor and kind='level' and validity='valid' and announced_at is null;
 select coalesce(jsonb_agg(jsonb_build_object('group',group_code,'milestone',milestone)),'[]') into badges
   from gamification.achievements where user_id=actor and kind='badge' and validity='valid' and announced_at is null;
 update gamification.achievements set announced_at=clock_timestamp()
   where user_id=actor and validity='valid' and announced_at is null;
 for g in select * from gamification.goals where user_id=actor and is_current and status='active'
   and ((period_kind='day' and starts_on=today) or (period_kind='week' and starts_on=date_trunc('week',today)::date))
 loop
   progress:=gamification.goal_view(g);
   if (progress->>'progress')::bigint>=g.target and not exists(select from gamification.goals
     where user_id=actor and period_kind=g.period_kind and starts_on=g.starts_on and announced_at is not null) then
     update gamification.goals set announced_at=clock_timestamp() where id=g.id;
     goals:=goals||jsonb_build_array(progress);
   end if;
 end loop;
 if p_context='overview' and a.reminder_enabled and not a.reminder_paused and a.last_reminder_day is distinct from today
   and extract(isodow from today)::smallint=any(a.reminder_days)
   and (clock_timestamp() at time zone 'Asia/Ho_Chi_Minh')::time>=a.reminder_time then
   select * into g from gamification.goals where user_id=actor and period_kind='day' and starts_on=today
     and is_current and status='active';
   waiting:=exists(select from gamification.time_segments where user_id=actor and validity='valid' and verification_status='pending'
     and start_at<(today+1)::timestamp at time zone 'Asia/Ho_Chi_Minh' and end_at>today::timestamp at time zone 'Asia/Ho_Chi_Minh');
   if not waiting and not exists(select from gamification.study_sessions where user_id=actor and ended_at is null
     and play_state in ('active','playing') and last_checkpoint_at>clock_timestamp()-interval '5 minutes') then
     if g.id is not null then
       progress:=gamification.goal_view(g);
       remind:=(progress->>'progress')::bigint<g.target;
     else
       remind:=not exists(select from gamification.learning_days where user_id=actor and local_day=today and active_ms>=300000);
     end if;
     if remind then update gamification.account_state set last_reminder_day=today where user_id=actor; end if;
   end if;
 end if;
 select state_version into version from public.user_streak_freezes where user_id=actor;
 if coalesce(version,0)>a.last_status_seen_version then
   update gamification.account_state set last_status_seen_version=version where user_id=actor;
 end if;
 return jsonb_build_object('levels',case when a.celebration_enabled then levels else '[]'::jsonb end,
   'badges',case when a.celebration_enabled then badges else '[]'::jsonb end,
   'goals',case when a.celebration_enabled then goals else '[]'::jsonb end,
   'reminder',coalesce(remind,false),'statusChanged',coalesce(version,0)>a.last_status_seen_version);
end $$;
revoke all on function public.claim_learning_feedback(text,uuid) from public,anon,service_role;
grant execute on function public.claim_learning_feedback(text,uuid) to authenticated;

create or replace function public.get_learning_progress(p_view text,p_reference uuid,p_period text)
returns jsonb language plpgsql security definer set search_path=pg_catalog as $$
declare actor uuid:=auth.uid(); page jsonb; boundary gamification.achievements;
begin
 if actor is null then raise insufficient_privilege; end if;
 if p_view in ('overview','progress') then return gamification.personal_progress(p_period); end if;
 if p_view='session' then return public.get_learning_progress(p_view,p_reference); end if;
 if p_view='badges' then return gamification.badge_progress(); end if;
 if p_view='history' then
   if p_reference is not null then
     select * into boundary from gamification.achievements where id=p_reference and user_id=actor;
     if not found then raise insufficient_privilege; end if;
   end if;
   select coalesce(jsonb_agg(to_jsonb(item) order by item.achieved_at desc,item.id desc),'[]') into page from (
     select id,kind,group_code,milestone,achieved_at,validity from gamification.achievements
     where user_id=actor and achieved_at>=clock_timestamp()-interval '90 days'
       and (p_reference is null or (achieved_at,id)<(boundary.achieved_at,boundary.id))
     order by achieved_at desc,id desc limit 50) item;
   return jsonb_build_object('asOf',clock_timestamp(),'items',page,
     'nextCursor',case when jsonb_array_length(page)=50 then page->49->>'id' end);
 end if;
 raise invalid_parameter_value;
end $$;
create or replace procedure gamification.process_learning_pending(p_limit int default 25)
language plpgsql as $$
declare candidate record; problem text;
begin
  if p_limit not between 1 and 100 or p_limit is null then raise invalid_parameter_value; end if;
  for candidate in
    select user_id,reward_target_id from gamification.activity_receipts
    where validity='valid'
      and processing_status in ('pending','error') and coalesce(retry_at,received_at)<=clock_timestamp()
    group by user_id,reward_target_id order by user_id,reward_target_id limit p_limit
  loop
    -- An operator-owned cron invocation reads private rows; the application
    -- execution role still sees only the selected account through its policies.
    perform pg_catalog.set_config('request.jwt.claim.sub',candidate.user_id::text,true);
    begin
      perform gamification.allocate_flashcard_target(candidate.user_id,candidate.reward_target_id);
      if not exists(select from gamification.activity_receipts where user_id=candidate.user_id
        and validity='valid' and processing_status<>'processed') then
        perform gamification.reconcile_account_goals(candidate.user_id);
        perform gamification.reconcile_account_achievements(candidate.user_id);
      end if;
    exception when others then
      get stacked diagnostics problem=returned_sqlstate;
      update gamification.activity_receipts set processing_status='error',error_code=problem,
        retry_at=clock_timestamp()+interval '1 minute'
        where user_id=candidate.user_id and reward_target_id=candidate.reward_target_id
          and processing_status<>'processed';
    end;
    commit;
  end loop;
end $$;

