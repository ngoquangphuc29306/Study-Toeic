-- Domain adapters call this private receipt writer after validating a unit.
create function gamification.record_learning_unit(
 p_user uuid,p_source_kind text,p_source_key text,p_task_kind text,p_identity text,
 p_mode text,p_at timestamptz,p_correct boolean,p_payload_hash bytea,p_session uuid default null,p_version bigint default 1
) returns uuid language plpgsql security definer set search_path=pg_catalog as $$
declare cfg gamification.configs; target uuid; fingerprint bytea; prior gamification.activity_receipts; receipt uuid;
begin
 if auth.uid() is distinct from p_user then raise insufficient_privilege; end if;
 perform gamification.source_gate();
 select id into cfg.id from gamification.configs where is_active;
 perform gamification.writer_gate(cfg.id);
 select * into cfg from gamification.configs where id=cfg.id;
 perform gamification.initialize_account(p_user);
 perform 1 from gamification.account_state where user_id=p_user for update;
 select * into prior from gamification.activity_receipts
   where user_id=p_user and source_kind=p_source_kind and source_key=p_source_key;
 if found then
   if prior.payload_hash<>p_payload_hash then raise exception 'KEY_CONFLICT' using errcode='22023'; end if;
   return prior.id;
 end if;
 fingerprint:=sha256(convert_to(p_task_kind||':'||p_identity,'UTF8'));
 select id into target from gamification.targets where user_id=p_user and identity_key=fingerprint;
 if target is null then
   target:=gen_random_uuid();
   insert into gamification.targets(id,user_id,identity_key,task_kind,reward_target_id)
     values(target,p_user,fingerprint,p_task_kind,target);
 end if;
 insert into gamification.activity_receipts(user_id,source_kind,source_key,source_version,
   payload_hash,target_id,reward_target_id,mapping_version,session_id,occurred_at,local_day,
   config_id,mode,objective_correct,evidence)
 select p_user,p_source_kind,p_source_key,p_version,p_payload_hash,t.id,t.reward_target_id,t.mapping_version,
   p_session,p_at,(p_at at time zone 'Asia/Ho_Chi_Minh')::date,cfg.id,p_mode,p_correct,
   '{"completion":true,"independent":false,"answer_exposed":true}'::jsonb
 from gamification.targets t where t.id=target returning id into receipt;
 update gamification.account_state set source_version=source_version+1 where user_id=p_user;
 return receipt;
end $$;

create function public.confirm_synonym_unit(
 p_session_id uuid,p_vocabulary_id uuid,p_mode text,p_answers text[]
) returns jsonb language plpgsql security definer set search_path=pg_catalog as $$
declare actor uuid:=auth.uid(); session gamification.study_sessions; word_value text; synonyms_value text;
 expected text[]; submitted text[]; rate_mode text; correct boolean; receipt uuid; fingerprint bytea;
 prior gamification.activity_receipts;
 content_version bigint; config_id uuid;
begin
 if actor is null then raise insufficient_privilege; end if;
 if p_session_id is null or p_vocabulary_id is null or p_mode is null or p_answers is null
   or cardinality(p_answers) not between 1 and 100 or exists(
     select from unnest(p_answers) a where a is null or length(a) not between 1 and 500
   ) then raise invalid_parameter_value; end if;
 rate_mode:=case p_mode when 'multiple-choice' then 'synonym_quiz' when 'matching' then 'synonym_match'
   when 'select-all' then 'synonym_multi' when 'typing' then 'synonym_typing' end;
 if rate_mode is null then raise invalid_parameter_value; end if;
 perform gamification.source_gate();
 select id into config_id from gamification.configs where is_active;
 perform gamification.writer_gate(config_id);
 perform gamification.initialize_account(actor);
 perform 1 from gamification.account_state where user_id=actor for update;
 select * into session from gamification.study_sessions where id=p_session_id and user_id=actor
   and feature='synonym' and source_key=p_vocabulary_id::text;
 if not found then raise insufficient_privilege; end if;
 select array_agg(distinct lower(regexp_replace(btrim(v),'\s+',' ','g')) order by lower(regexp_replace(btrim(v),'\s+',' ','g')))
 into submitted from unnest(p_answers) v;
 fingerprint:=sha256(convert_to(jsonb_build_array(p_vocabulary_id,p_mode,submitted)::text,'UTF8'));
 select * into prior from gamification.activity_receipts where user_id=actor and source_kind='synonym_unit'
   and source_key=p_session_id::text||':'||p_vocabulary_id::text||':'||p_mode;
 if found then
   if prior.payload_hash<>fingerprint then raise exception 'KEY_CONFLICT' using errcode='22023'; end if;
   return jsonb_build_object('reference',prior.id,'status',case when prior.processing_status='processed' then 'confirmed' else 'pending' end);
 end if;
 select lower(regexp_replace(btrim(word),'\s+',' ','g')),synonyms,floor(extract(epoch from updated_at)*1000)::bigint
   into word_value,synonyms_value,content_version
   from public.vocabularies where id=p_vocabulary_id and user_id=actor;
 if not found then raise insufficient_privilege; end if;
 select array_agg(distinct lower(regexp_replace(btrim(v),'\s+',' ','g')) order by lower(regexp_replace(btrim(v),'\s+',' ','g')))
 into expected from unnest(string_to_array(synonyms_value,',')) v where btrim(v)<>'';
 if expected is null then raise invalid_parameter_value; end if;
 select array_agg(distinct lower(regexp_replace(btrim(v),'\s+',' ','g')) order by lower(regexp_replace(btrim(v),'\s+',' ','g')))
 into submitted from unnest(p_answers) v;
 if p_mode='select-all' then correct:=submitted=expected;
 else
   if cardinality(submitted)<>1 then raise invalid_parameter_value; end if;
   correct:=submitted[1]=any(expected);
 end if;
 fingerprint:=sha256(convert_to(jsonb_build_array(p_vocabulary_id,p_mode,submitted)::text,'UTF8'));
 receipt:=gamification.record_learning_unit(actor,'synonym_unit',
   p_session_id::text||':'||p_vocabulary_id::text||':'||p_mode,'synonym',word_value,
   rate_mode,clock_timestamp(),correct,fingerprint,p_session_id,content_version);
 return jsonb_build_object('reference',receipt,'status','pending');
end $$;
grant create on schema gamification,public to gamification_writer;
alter function gamification.record_learning_unit(uuid,text,text,text,text,text,timestamptz,boolean,bytea,uuid,bigint) owner to gamification_writer;
alter function public.confirm_synonym_unit(uuid,uuid,text,text[]) owner to gamification_writer;
revoke create on schema gamification,public from gamification_writer;
grant execute on function gamification.record_learning_unit(uuid,text,text,text,text,text,timestamptz,boolean,bytea,uuid,bigint) to gamification_writer;
revoke all on function gamification.record_learning_unit(uuid,text,text,text,text,text,timestamptz,boolean,bytea,uuid,bigint) from public,anon,authenticated,service_role;
revoke all on function public.confirm_synonym_unit(uuid,uuid,text,text[]) from public,anon,service_role;
grant execute on function public.confirm_synonym_unit(uuid,uuid,text,text[]) to authenticated;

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
