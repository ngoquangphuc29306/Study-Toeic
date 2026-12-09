-- Additive owner-only contracts. No legacy source RPC, grant or trigger is changed.
set local lock_timeout='3s';

create function public.get_learning_privacy() returns jsonb
language plpgsql security definer set search_path=pg_catalog as $$
declare actor uuid:=auth.uid(); result jsonb;
begin
 if actor is null then raise insufficient_privilege; end if;
 perform gamification.source_gate();
 perform gamification.initialize_account(actor);
 select jsonb_build_object('version',p.version,'leaderboard',p.leaderboard,'hall',p.hall,
   'activity',p.activity,'profile',p.profile,'autoShareTypes',a.auto_share_types)
 into strict result from gamification.privacy_history p join gamification.account_state a using(user_id)
 where p.user_id=actor and p.valid_until is null;
 return result;
end $$;
revoke all on function public.get_learning_privacy() from public,anon,service_role;
grant execute on function public.get_learning_privacy() to authenticated;

create function public.set_learning_privacy(p_patch jsonb,p_expected_privacy_version bigint) returns jsonb
language plpgsql security definer set search_path=pg_catalog as $$
declare actor uuid:=auth.uid(); a gamification.account_state; previous gamification.privacy_history;
 next_leaderboard boolean; next_hall boolean; next_activity boolean; next_profile boolean;
 share_types text[]; changed_at timestamptz;
begin
 if actor is null then raise insufficient_privilege; end if;
 if p_patch is null or jsonb_typeof(p_patch)<>'object' or length(p_patch::text)>2048
   or p_expected_privacy_version is null or p_expected_privacy_version<0
   or exists(select from jsonb_object_keys(p_patch) k
     where k not in ('leaderboard','hall','activity','profile','autoShareTypes')) then
   raise invalid_parameter_value using message='INVALID_INPUT';
 end if;
 if exists(select from jsonb_each(p_patch) e where e.key<>'autoShareTypes' and jsonb_typeof(e.value)<>'boolean') then
   raise invalid_parameter_value using message='INVALID_INPUT';
 end if;
 if p_patch?'autoShareTypes' then
   if jsonb_typeof(p_patch->'autoShareTypes')<>'array' then raise invalid_parameter_value; end if;
   if exists(select from jsonb_array_elements(p_patch->'autoShareTypes') v where jsonb_typeof(v)<>'string') then
     raise invalid_parameter_value;
   end if;
   select coalesce(array_agg(value),'{}') into share_types from jsonb_array_elements_text(p_patch->'autoShareTypes');
   if not gamification.is_distinct_array(share_types,12) or not share_types<@gamification.milestone_type_codes() then
     raise invalid_parameter_value;
   end if;
 end if;
 perform gamification.source_gate();
 perform gamification.initialize_account(actor);
 select * into strict a from gamification.account_state where user_id=actor for update;
 if a.privacy_version<>p_expected_privacy_version then
   raise serialization_failure using message='VERSION_CONFLICT';
 end if;
 select * into strict previous from gamification.privacy_history where user_id=actor and valid_until is null;
 next_leaderboard:=coalesce((p_patch->>'leaderboard')::boolean,previous.leaderboard);
 next_hall:=coalesce((p_patch->>'hall')::boolean,previous.hall);
 next_activity:=coalesce((p_patch->>'activity')::boolean,previous.activity);
 next_profile:=coalesce((p_patch->>'profile')::boolean,previous.profile);
 share_types:=coalesce(share_types,a.auto_share_types);
 if row(next_leaderboard,next_hall,next_activity,next_profile,share_types)
    is not distinct from row(previous.leaderboard,previous.hall,previous.activity,previous.profile,a.auto_share_types) then
   return public.get_learning_privacy();
 end if;
 changed_at:=greatest(clock_timestamp(),previous.valid_from+interval '1 microsecond');
 update gamification.privacy_history set valid_until=changed_at where id=previous.id;
 insert into gamification.privacy_history(user_id,version,valid_from,leaderboard,hall,activity,profile)
 values(actor,a.privacy_version+1,changed_at,next_leaderboard,next_hall,next_activity,next_profile);
 update gamification.account_state set privacy_version=privacy_version+1,auto_share_types=share_types where user_id=actor;
 -- T17/T19 attach snapshot invalidation and permanent share revocation before community is enabled.
 return public.get_learning_privacy();
end $$;
revoke all on function public.set_learning_privacy(jsonb,bigint) from public,anon,service_role;
grant execute on function public.set_learning_privacy(jsonb,bigint) to authenticated;
