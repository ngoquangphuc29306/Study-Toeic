-- Whole-result projection; source saves and existing game/TOEIC scoring remain separate.
set local lock_timeout='1s';
create function public.get_learning_session_result(p_kind text,p_reference uuid,p_receipts uuid[] default null)
returns jsonb language plpgsql security definer set search_path=pg_catalog as $$
declare actor uuid:=auth.uid(); refs uuid[]; target uuid; total bigint; earned bigint; curve jsonb; progress jsonb;
 finished boolean:=true; expected integer;
begin
 if actor is null then raise insufficient_privilege; end if;
 if p_kind is null or p_kind not in ('game','toeic','synonym') or p_reference is null then raise invalid_parameter_value; end if;
 if p_kind='game' then
   if p_receipts is not null then raise invalid_parameter_value; end if;
   select s.finished_at is not null or m.left_at is not null into finished
     from game_content.sessions s join game_content.members m on m.session_id=s.id
     where s.id=p_reference and m.user_id=actor;
   if not found then raise insufficient_privilege; end if;
   select array_agg(id order by occurred_at,id) into refs from gamification.activity_receipts
     where user_id=actor and source_kind='game_unit' and source_key like p_reference::text||':%';
 elsif p_kind='toeic' then
   if p_receipts is not null then raise invalid_parameter_value; end if;
   select status='submitted' into finished from public.toeic_test_attempts where id=p_reference and user_id=actor;
   if not found then raise insufficient_privilege; end if;
   select array_agg(id order by occurred_at,id) into refs from gamification.activity_receipts
     where user_id=actor and source_kind in ('toeic_practice','toeic_exam') and source_key like p_reference::text||':%';
 else
   if p_receipts is null or array_ndims(p_receipts)<>1 or cardinality(p_receipts) not between 1 and 1000
     or p_reference is distinct from p_receipts[1] or array_position(p_receipts,null) is not null then raise invalid_parameter_value; end if;
   select count(*) into expected from gamification.activity_receipts
     where user_id=actor and source_kind='synonym_unit' and id=any(p_receipts);
   if expected<>cardinality(p_receipts) then raise insufficient_privilege; end if;
   refs:=p_receipts;
 end if;
 if not finished then return jsonb_build_object('status','pending','reference',p_reference,
   'asOf',clock_timestamp(),'lessonSaved',true,'xp',null,'feedbackReference',null); end if;
 perform gamification.source_gate();
 perform gamification.initialize_account(actor);
 perform 1 from gamification.account_state where user_id=actor for update;
 for target in select distinct reward_target_id from gamification.activity_receipts
   where user_id=actor and id=any(refs) order by reward_target_id loop
   perform gamification.allocate_flashcard_target(actor,target);
 end loop;
 if exists(select from gamification.activity_receipts where user_id=actor and id=any(refs) and processing_status<>'processed') then
   return jsonb_build_object('status','pending','reference',p_reference,'asOf',clock_timestamp(),'lessonSaved',true,'xp',null,'feedbackReference',null);
 end if;
 select total_xp into total from gamification.account_state where user_id=actor;
 select parameters->'level' into curve from gamification.configs where is_active;
 select greatest(coalesce(sum(delta_xp),0),0) into earned from gamification.xp_ledger where user_id=actor and receipt_id=any(refs);
 progress:=gamification.level_progress(total,curve);
 return jsonb_build_object('status','confirmed','reference',p_reference,'asOf',clock_timestamp(),'lessonSaved',true,
   'feedbackReference',refs[1],'xp',jsonb_build_object('xpDelta',earned,'totalXp',total,'levelProgress',progress,
     'leveledUp',(progress->>'level')::bigint>(gamification.level_progress(greatest(total-earned,0),curve)->>'level')::bigint));
end $$;
revoke all on function public.get_learning_session_result(text,uuid,uuid[]) from public,anon,service_role;
grant execute on function public.get_learning_session_result(text,uuid,uuid[]) to authenticated;
