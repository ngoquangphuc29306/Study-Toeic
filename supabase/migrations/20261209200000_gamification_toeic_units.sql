-- Keep legacy RPC signatures while new clients send an explicit answer version.
set local lock_timeout='3s';
alter table public.toeic_test_attempts
 add column answers_version bigint not null default 0 check(answers_version>=0),
 add column submitted_answers_version bigint check(submitted_answers_version>=0);

alter function public.toeic_attempt_session_json(uuid,timestamptz) set schema gamification;
alter function gamification.toeic_attempt_session_json(uuid,timestamptz) rename to toeic_session_source;
revoke all on function gamification.toeic_session_source(uuid,timestamptz) from public,anon,authenticated,service_role;
create function public.toeic_attempt_session_json(p_attempt_id uuid,p_server_now timestamptz)
returns jsonb language sql stable security definer set search_path=pg_catalog as $$
 select gamification.toeic_session_source(p_attempt_id,p_server_now)
   ||jsonb_build_object('answersVersion',a.answers_version)
 from public.toeic_test_attempts a where a.id=p_attempt_id
$$;
revoke all on function public.toeic_attempt_session_json(uuid,timestamptz) from public,anon,authenticated,service_role;

alter function public.save_toeic_attempt_answers(uuid,jsonb,uuid) set schema gamification;
alter function gamification.save_toeic_attempt_answers(uuid,jsonb,uuid) rename to save_toeic_answers_source;
revoke all on function gamification.save_toeic_answers_source(uuid,jsonb,uuid) from public,anon,authenticated,service_role;

create function public.save_toeic_attempt_answers(
 p_attempt_id uuid,p_answers jsonb,p_mutation_key uuid,p_expected_answers_version bigint
) returns jsonb language plpgsql security definer set search_path=pg_catalog as $$
<<save_unit>>
declare actor uuid:=auth.uid(); cfg uuid; a public.toeic_test_attempts;
 prior public.toeic_attempt_mutations; result jsonb; fingerprint text; question record; receipt uuid;
begin
 if actor is null then raise insufficient_privilege; end if;
 if p_expected_answers_version<0 then raise invalid_parameter_value; end if;
 perform gamification.source_gate();
 select id into cfg from gamification.configs where is_active;
 perform gamification.writer_gate(cfg); perform gamification.initialize_account(actor);
 perform 1 from gamification.account_state where user_id=actor for update;
 fingerprint:=encode(sha256(convert_to(jsonb_build_array(p_attempt_id,p_answers)::text,'UTF8')),'hex');
 select * into prior from public.toeic_attempt_mutations where user_id=actor and mutation_key=p_mutation_key;
 if found then
   if prior.attempt_id<>p_attempt_id or prior.mutation_type<>'save_answers'
     or (prior.result ? '_receiptHash' and prior.result->>'_receiptHash'<>fingerprint)
     then raise exception 'KEY_CONFLICT' using errcode='22023'; end if;
   return prior.result-array['_receiptHash','_authSession'];
 end if;
 select * into a from public.toeic_test_attempts where id=p_attempt_id and user_id=actor for update;
 if not found then raise insufficient_privilege; end if;
 if p_expected_answers_version is not null and p_expected_answers_version<>a.answers_version
   then raise exception 'VERSION_CONFLICT' using errcode='40001'; end if;
 result:=gamification.save_toeic_answers_source(p_attempt_id,p_answers,p_mutation_key);
 update public.toeic_test_attempts set answers_version=answers_version+1 where id=a.id
   returning answers_version into a.answers_version;
 if a.mode='practice' then
   for question in
     select q.id,q.part,answer.selected_answer,k.correct_answer
     from public.toeic_attempt_questions aq
     join public.toeic_questions q on q.id=aq.question_id
     join public.toeic_test_answers answer on answer.attempt_id=aq.attempt_id and answer.question_id=q.id
     left join public.toeic_question_answer_keys k on k.question_id=q.id
     where aq.attempt_id=a.id and answer.selected_answer is not null
       and exists(select from jsonb_array_elements(result->'saved') s where s->>'questionId'=q.id::text)
       and not exists(select from gamification.activity_receipts r where r.user_id=actor
         and r.source_kind='toeic_practice' and r.source_key=a.id::text||':'||q.id::text)
   loop
     receipt:=gamification.record_learning_unit(actor,'toeic_practice',a.id::text||':'||question.id::text,
       'toeic',gamification.toeic_question_identity(question.id),case when question.part in (1,2) then 'toeic_part12'
         when question.part in (3,4) then 'toeic_part34' when question.part=5 then 'toeic_part5' else 'toeic_part67' end,
       (result->>'serverNow')::timestamptz,question.selected_answer=question.correct_answer,
       sha256(convert_to(jsonb_build_array(question.id,question.selected_answer)::text,'UTF8')),null,a.answers_version);
   end loop;
 end if;
 result:=result||jsonb_build_object('answersVersion',a.answers_version,'activities',coalesce((
   select jsonb_agg(id) from gamification.activity_receipts where user_id=actor
     and source_kind='toeic_practice' and source_key like a.id::text||':%'
 ),'[]'::jsonb));
 update public.toeic_attempt_mutations set result= save_unit.result||jsonb_build_object(
   '_receiptHash',fingerprint,'_authSession',auth.jwt()->>'session_id')
   where user_id=actor and mutation_key=p_mutation_key;
 return result;
end $$;
create function public.save_toeic_attempt_answers(p_attempt_id uuid,p_answers jsonb,p_mutation_key uuid)
returns jsonb language sql security definer set search_path=pg_catalog as $$
 select public.save_toeic_attempt_answers(p_attempt_id,p_answers,p_mutation_key,null)
$$;

alter function public.submit_toeic_attempt(uuid,uuid) set schema gamification;
alter function gamification.submit_toeic_attempt(uuid,uuid) rename to submit_toeic_source;
revoke all on function gamification.submit_toeic_source(uuid,uuid) from public,anon,authenticated,service_role;
create function public.submit_toeic_attempt(p_attempt_id uuid,p_idempotency_key uuid,p_expected_answers_version bigint)
returns jsonb language plpgsql security definer set search_path=pg_catalog as $$
declare actor uuid:=auth.uid(); cfg uuid; a public.toeic_test_attempts;
 result jsonb; expected bigint:=p_expected_answers_version; question record; receipt uuid;
begin
 if actor is null then raise insufficient_privilege; end if;
 if expected<0 then raise invalid_parameter_value; end if;
 perform gamification.source_gate();
 select id into cfg from gamification.configs where is_active;
 perform gamification.writer_gate(cfg); perform gamification.initialize_account(actor);
 perform 1 from gamification.account_state where user_id=actor for update;
 select * into a from public.toeic_test_attempts where id=p_attempt_id and user_id=actor for update;
 if not found then raise insufficient_privilege; end if;
 if a.status<>'submitted' then
   if expected is null then
     -- shortcut: old tabs have no explicit version; accept only their latest
     -- authenticated session save, until old clients age out after release.
     if a.answers_version=0 then expected:=0;
     else
       select (m.result->>'answersVersion')::bigint into expected
       from public.toeic_attempt_mutations m where m.attempt_id=a.id and m.user_id=actor
         and m.mutation_type='save_answers' and m.result->>'_authSession'=auth.jwt()->>'session_id'
       order by (m.result->>'answersVersion')::bigint desc nulls last limit 1;
     end if;
   end if;
   if expected is distinct from a.answers_version then raise exception 'VERSION_CONFLICT' using errcode='40001'; end if;
 end if;
 result:=gamification.submit_toeic_source(p_attempt_id,p_idempotency_key);
 if a.status<>'submitted' then
   update public.toeic_test_attempts set submitted_answers_version=a.answers_version where id=a.id;
   if a.mode='exam' then
     for question in
       select q.id,q.part,answer.selected_answer,answer.is_correct
       from public.toeic_attempt_questions aq join public.toeic_questions q on q.id=aq.question_id
       join public.toeic_test_answers answer on answer.attempt_id=aq.attempt_id and answer.question_id=q.id
       where aq.attempt_id=a.id and answer.selected_answer is not null
     loop
       receipt:=gamification.record_learning_unit(actor,'toeic_exam',a.id::text||':'||question.id::text,
         'toeic',gamification.toeic_question_identity(question.id),case when question.part in (1,2) then 'toeic_part12'
           when question.part in (3,4) then 'toeic_part34' when question.part=5 then 'toeic_part5' else 'toeic_part67' end,
         (result->>'submittedAt')::timestamptz,question.is_correct,
         sha256(convert_to(jsonb_build_array(question.id,question.selected_answer)::text,'UTF8')),null,a.answers_version);
     end loop;
   end if;
 end if;
 return result||jsonb_build_object('activities',coalesce((
   select jsonb_agg(id) from gamification.activity_receipts where user_id=actor
     and source_kind=case when a.mode='exam' then 'toeic_exam' else 'toeic_practice' end
     and source_key like a.id::text||':%'
 ),'[]'::jsonb));
end $$;
create function public.submit_toeic_attempt(p_attempt_id uuid,p_idempotency_key uuid)
returns jsonb language sql security definer set search_path=pg_catalog as $$
 select public.submit_toeic_attempt(p_attempt_id,p_idempotency_key,null)
$$;
revoke all on function public.save_toeic_attempt_answers(uuid,jsonb,uuid),
 public.save_toeic_attempt_answers(uuid,jsonb,uuid,bigint),public.submit_toeic_attempt(uuid,uuid),
 public.submit_toeic_attempt(uuid,uuid,bigint) from public,anon,service_role;
grant execute on function public.save_toeic_attempt_answers(uuid,jsonb,uuid),
 public.save_toeic_attempt_answers(uuid,jsonb,uuid,bigint),public.submit_toeic_attempt(uuid,uuid),
 public.submit_toeic_attempt(uuid,uuid,bigint) to authenticated;
