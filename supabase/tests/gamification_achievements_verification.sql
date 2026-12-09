-- Isolated fixtures only, never production.
begin;
select set_config('request.jwt.claim.sub','d1000000-0000-4000-8000-000000000001',true);
insert into auth.users(id,created_at) values('d1000000-0000-4000-8000-000000000201',clock_timestamp());
insert into gamification.achievements(id,user_id,kind,group_code,milestone,achieved_at,config_id,evidence_ref)
 select 'd1000000-0000-4000-8000-000000000202','d1000000-0000-4000-8000-000000000201',
 'badge','words',50,clock_timestamp(),id,'{}' from gamification.configs where is_active;
update gamification.study_sessions set ended_at=clock_timestamp(),play_state='ended' where user_id=auth.uid();
set local role authenticated;
do $$
declare b jsonb; selected uuid; first jsonb; second jsonb;
begin
 b:=public.get_learning_progress('badges',null,'week');
 if jsonb_array_length(b->'groups')<>11 then raise exception 'Wrong badge catalog size'; end if;
 if exists(select from jsonb_array_elements(b->'groups') g where g->>'code' in ('recall','repair')
   and (g->>'supported'<>'false' or g->>'progress' is not null)) then raise exception 'Invented recall evidence'; end if;
 select (g->'milestones'->0->>'achievementId')::uuid into selected
   from jsonb_array_elements(b->'groups') g where g->>'code'='founder';
 if selected is null then raise exception 'Founder missing'; end if;
 perform public.set_learning_preferences(jsonb_build_object('selectedBadges',jsonb_build_array(selected)));
 begin
   perform public.set_learning_preferences('{"selectedBadges":["d1000000-0000-4000-8000-000000000202"]}');
   raise exception 'Another account badge accepted';
 exception when invalid_parameter_value then null;
 end;
 begin
   perform public.set_learning_preferences('{"avatarFrame":100}');
   raise exception 'Locked frame accepted';
 exception when invalid_parameter_value then null;
 end;
 perform public.set_learning_preferences(jsonb_build_object('reminderEnabled',true,
   'reminderDays',jsonb_build_array(extract(isodow from clock_timestamp() at time zone 'Asia/Ho_Chi_Minh')::int),
   'reminderTime','00:00'));
 first:=public.claim_learning_feedback('overview');
 second:=public.claim_learning_feedback('overview');
 if first->>'reminder'<>'true' or second->>'reminder'<>'false' then raise exception 'Reminder quota failed'; end if;
 if jsonb_array_length(second->'badges')<>0 or jsonb_array_length(second->'levels')<>0
   then raise exception 'Duplicate achievement celebration'; end if;
 perform public.set_learning_preferences('{"celebrationEnabled":false}');
 b:=public.get_learning_progress('badges',null,'week');
 if b#>>'{appearance,celebrationEnabled}'<>'false'
   or b#>>'{appearance,selectedBadges,0}'<>selected::text then raise exception 'Preferences were replaced'; end if;
end $$;
reset role;
do $$ begin
 if exists(select from gamification.privacy_history where user_id=auth.uid()
   and valid_until is null and (leaderboard or hall or activity or profile)) then
   raise exception 'Preferences enabled publication'; end if;
end $$;
rollback;
