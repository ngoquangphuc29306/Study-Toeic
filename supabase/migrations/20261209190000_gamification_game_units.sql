create function gamification.toeic_question_identity(p_question uuid) returns text
language sql stable security definer set search_path=pg_catalog as $$
 select jsonb_build_array(q.part,lower(regexp_replace(btrim(coalesce(q.question_text,'')),'\s+',' ','g')),
   (select jsonb_agg(lower(regexp_replace(btrim(value),'\s+',' ','g')) order by lower(regexp_replace(btrim(value),'\s+',' ','g')))
     from jsonb_each_text(q.options)),p.content,p.transcript,q.audio_path,q.image_path,p.audio_path,p.image_path)::text
 from public.toeic_questions q left join public.toeic_passages p on p.id=q.passage_id where q.id=p_question
$$;
revoke all on function gamification.toeic_question_identity(uuid) from public,anon,authenticated,service_role;
grant execute on function gamification.toeic_question_identity(uuid) to gamification_writer;

create function gamification.receipt_final_game_submission() returns trigger
language plpgsql security definer set search_path=pg_catalog as $$
declare r game_content.rounds; kind text; mode text; task text; identity text;
 word_value text; unit int; units int; question_id uuid; receipt uuid; correct boolean;
begin
 if not new.finalized or (tg_op='UPDATE' and old.finalized) then return null; end if;
 select * into strict r from game_content.rounds where session_id=new.session_id and round_no=new.round_no;
 select s.kind into kind from game_content.sessions s where s.id=new.session_id;
 mode:=case kind when 'quiz' then 'game_quiz' when 'matching' then 'game_match'
   when 'blast' then 'game_blast' when 'rain' then 'game_rain' when 'grammar' then 'game_grammar'
   when 'collocation' then 'game_collocation' when 'sentence' then 'game_sentence' when 'dictation' then 'game_dictation' end;
 units:=case when kind='matching' then jsonb_array_length(r.prompt->'left') else 1 end;
 for unit in 0..units-1 loop
   task:='vocabulary'; correct:=new.accuracy=1;
   if kind='matching' then
     word_value:=r.prompt->'left'->>unit;
     correct:=(new.answer->>unit)=(r.answer_key->>unit);
   elsif kind='quiz' then word_value:=r.prompt->>'word';
   elsif kind='blast' then word_value:=r.prompt->'options'->>(r.answer_key::text)::int;
   elsif kind='rain' then word_value:=r.answer_key->>0;
   else word_value:=null;
   end if;
   if word_value is not null then
     identity:=lower(regexp_replace(btrim(word_value),'\s+',' ','g'));
   elsif kind='grammar' then
     select source_id into question_id from game_content.active_sources
       where item_id=any(r.source_ids) and source_type='question' order by source_id limit 1;
     identity:=gamification.toeic_question_identity(question_id);
     if identity is not null then task:='toeic'; mode:='toeic_part5';
     else task:='grammar'; identity:=jsonb_build_array(r.prompt->>'stem',
       (select jsonb_agg(value order by value) from jsonb_array_elements_text(r.prompt->'options')))::text; end if;
   elsif kind='dictation' then
     task:='dictation'; identity:=lower(regexp_replace(btrim(r.answer_key->>0),'\s+',' ','g'));
   elsif kind='sentence' then
     task:='sentence';
     select jsonb_agg(sentence order by sentence)::text into identity from (
       select string_agg(r.prompt->'chunks'->>(token::int),' ' order by position) as sentence
       from jsonb_array_elements(r.answer_key) accepted_order
       cross join lateral jsonb_array_elements_text(accepted_order) with ordinality part(token,position)
       group by accepted_order
     ) canonical;
   else
     task:='collocation'; identity:=jsonb_build_array(r.prompt->>'stem',r.prompt->>'meaning',
       r.prompt->'options'->>(r.answer_key::text)::int)::text;
   end if;
   receipt:=gamification.record_learning_unit(new.user_id,'game_unit',
     new.session_id::text||':'||new.round_no::text||':'||unit::text,task,identity,mode,new.received_at,correct,
     sha256(convert_to(jsonb_build_array(new.answer,unit)::text,'UTF8')),null,new.revision);
 end loop;
 return null;
end $$;
revoke all on function gamification.receipt_final_game_submission() from public,anon,authenticated,service_role;
create trigger game_submission_receipt after insert or update on game_content.submissions
 for each row execute function gamification.receipt_final_game_submission();

-- Take the account lock before the existing game session/member locks. The
-- original membership, scoring, revision and response contracts stay intact.
alter function public.submit_game_answer(uuid,int,jsonb,int) set schema game_content;
alter function game_content.submit_game_answer(uuid,int,jsonb,int) rename to submit_game_answer_source;
revoke all on function game_content.submit_game_answer_source(uuid,int,jsonb,int) from public,anon,authenticated,service_role;
create function public.submit_game_answer(p_session uuid,p_round int,p_answer jsonb,p_revision int default 1)
returns jsonb language plpgsql security definer set search_path=pg_catalog as $$
declare actor uuid:=auth.uid(); result jsonb; config_id uuid;
begin
 if actor is null then raise insufficient_privilege; end if;
 perform gamification.source_gate();
 select id into config_id from gamification.configs where is_active;
 perform gamification.writer_gate(config_id);
 perform gamification.initialize_account(actor);
 perform 1 from gamification.account_state where user_id=actor for update;
 result:=game_content.submit_game_answer_source(p_session,p_round,p_answer,p_revision);
 return result||jsonb_build_object('activities',coalesce((
   select jsonb_agg(id) from gamification.activity_receipts where user_id=actor and source_kind='game_unit'
     and source_key like p_session::text||':'||p_round::text||':%'
 ),'[]'::jsonb));
end $$;
revoke all on function public.submit_game_answer(uuid,int,jsonb,int) from public,anon,service_role;
grant execute on function public.submit_game_answer(uuid,int,jsonb,int) to authenticated;

create or replace function public.process_learning_activity(p_reference uuid) returns void
language plpgsql security definer set search_path=pg_catalog as $$
declare r gamification.activity_receipts; target uuid;
begin
 if auth.uid() is null then raise insufficient_privilege; end if;
 perform gamification.source_gate();
 perform 1 from gamification.account_state where user_id=auth.uid() for update;
 select * into r from gamification.activity_receipts where id=p_reference and user_id=auth.uid();
 if not found then raise exception 'Activity not found' using errcode='42501'; end if;
 for target in select distinct reward_target_id from gamification.activity_receipts
   where user_id=r.user_id and (id=r.id or (
     r.source_kind in ('game_unit','toeic_exam') and source_kind=r.source_kind
     and source_key like split_part(r.source_key,':',1)||':%'))
   order by reward_target_id
 loop
   perform gamification.allocate_flashcard_target(r.user_id,target);
 end loop;
end $$;
