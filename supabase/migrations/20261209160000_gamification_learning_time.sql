create table gamification.study_sessions (
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null references auth.users(id) on delete cascade,
 client_session_key uuid not null, feature text not null check(feature in ('flashcard','synonym','game','toeic','other')),
 source_key text check(length(source_key)<=256),
 started_at timestamptz not null default clock_timestamp(),ended_at timestamptz,
 last_sequence bigint not null default 0 check(last_sequence>=0),
 last_checkpoint_at timestamptz not null default clock_timestamp(),last_payload_hash bytea,
 play_state text not null default 'paused' check(play_state in ('active','playing','paused','ended')),
 checkpoint_context jsonb not null default '{}' check(gamification.is_bounded_object(checkpoint_context,1024)),
 time_control_version bigint not null,writer_epoch bigint not null references gamification.configs(writer_epoch),
 unique(user_id,id),unique(user_id,client_session_key),
 check(ended_at is null or ended_at>=started_at),
 check(last_payload_hash is null or octet_length(last_payload_hash)=32)
);
alter table gamification.activity_receipts add constraint receipts_study_session_fk
 foreign key(user_id,session_id) references gamification.study_sessions(user_id,id) deferrable initially deferred;
create table gamification.time_segments (
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null references auth.users(id) on delete cascade,session_id uuid,
 segment_kind text not null default 'learning' check(segment_kind in ('learning','account_pause')),
 time_control_version bigint not null,received_at timestamptz not null default clock_timestamp(),
 verification_status text not null default 'pending' check(verification_status in ('pending','confirmed','rejected')),
 first_sequence bigint,last_sequence bigint,start_at timestamptz not null,end_at timestamptz,
 feature text,focus text,activity_state text,last_interaction_at timestamptz,
 verification jsonb not null default '{}' check(gamification.is_bounded_object(verification,1024)),
 validity text not null default 'valid' check(validity in ('valid','excluded')),
 revision bigint not null default 1 check(revision>0),adjustment_id uuid,
 unique(user_id,id),unique(session_id,start_at,end_at),
 foreign key(user_id,session_id) references gamification.study_sessions(user_id,id) deferrable initially deferred,
 foreign key(user_id,adjustment_id) references gamification.adjustments(user_id,id) deferrable initially deferred,
 check(end_at is null or end_at>start_at),
 check(coalesce(case when segment_kind='account_pause' then
   session_id is null and feature is null and focus is null and activity_state is null and verification_status='confirmed'
 else session_id is not null and end_at is not null and first_sequence>=0 and last_sequence>=first_sequence
   and feature in ('flashcard','synonym','game','toeic','other')
   and focus in ('vocabulary','grammar','listening','reading','unknown')
   and activity_state in ('foreground','background_audio') end,false)),
 check(last_interaction_at is null or last_interaction_at<=end_at)
);
create unique index time_one_open_pause on gamification.time_segments(user_id)
 where segment_kind='account_pause' and end_at is null;
create index time_by_day on gamification.time_segments(user_id,start_at,end_at);
create index time_by_session on gamification.time_segments(session_id);
create index time_pending on gamification.time_segments(received_at,id) where verification_status='pending';
alter table gamification.study_sessions enable row level security;
alter table gamification.study_sessions force row level security;
alter table gamification.time_segments enable row level security;
alter table gamification.time_segments force row level security;
revoke all on gamification.study_sessions,gamification.time_segments from public,anon,authenticated,service_role;
grant select,insert,update on gamification.study_sessions,gamification.time_segments,
 gamification.learning_days to gamification_writer;
create policy writer_sessions on gamification.study_sessions to gamification_writer using(user_id=auth.uid()) with check(user_id=auth.uid());
create policy writer_segments on gamification.time_segments to gamification_writer using(user_id=auth.uid()) with check(user_id=auth.uid());
create policy writer_days on gamification.learning_days to gamification_writer using(user_id=auth.uid()) with check(user_id=auth.uid());
grant execute on function gamification.counter_map_total(jsonb),gamification.is_counter_map(jsonb,text[],int),
 gamification.is_whitelisted_object(jsonb,text[],int) to gamification_writer;

create function gamification.aggregate_time_day(p_user uuid,p_day date) returns void
language plpgsql security definer set search_path=pg_catalog as $$
declare lo timestamptz:=p_day::timestamp at time zone 'Asia/Ho_Chi_Minh';
 hi timestamptz:=(p_day+1)::timestamp at time zone 'Asia/Ho_Chi_Minh';
 total bigint; features jsonb; focuses jsonb;
begin
 with sources as (
   select * from gamification.time_segments where user_id=p_user and validity='valid'
     and verification_status='confirmed' and start_at<hi and coalesce(end_at,hi)>lo
 ), points as (
   select lo as at union select hi union select greatest(start_at,lo) from sources
   union select least(coalesce(end_at,hi),hi) from sources
 ), spans as (select at,lead(at) over(order by at) as till from points),
 chosen as (
   select floor(extract(epoch from(s.till-s.at))*1000)::bigint as ms,w.feature,w.focus
   from spans s cross join lateral (
     select feature,focus from sources
     where segment_kind='learning' and start_at<=s.at and end_at>=s.till
     order by case activity_state when 'foreground' then 0 else 1 end,
       last_interaction_at desc nulls last,id limit 1
   ) w where s.till>s.at and not exists(
     select from sources p where p.segment_kind='account_pause' and p.start_at<s.till and coalesce(p.end_at,hi)>s.at
   )
 )
 select coalesce(sum(ms),0),
   coalesce((select jsonb_object_agg(feature,ms) from (select feature,sum(ms) ms from chosen group by feature)x),'{}'),
   coalesce((select jsonb_object_agg(focus,ms) from (select focus,sum(ms) ms from chosen group by focus)x),'{}')
 into total,features,focuses from chosen;
 insert into gamification.learning_days(user_id,local_day,active_ms,feature_ms,focus_ms,source_version)
 select p_user,p_day,total,features,focuses,source_version from gamification.account_state where user_id=p_user
 on conflict(user_id,local_day) do update set active_ms=excluded.active_ms,feature_ms=excluded.feature_ms,
   focus_ms=excluded.focus_ms,source_version=excluded.source_version,revision=gamification.learning_days.revision+1;
 update gamification.account_state set total_active_ms=baseline_active_ms+
   (select coalesce(sum(active_ms),0) from gamification.learning_days where user_id=p_user) where user_id=p_user;
end $$;

create function public.open_study_session(p_client_session_key uuid,p_feature text,p_source_key uuid)
returns jsonb language plpgsql security definer set search_path=pg_catalog as $$
declare actor uuid:=auth.uid(); state gamification.account_state; session gamification.study_sessions; epoch bigint;
begin
 if actor is null then raise insufficient_privilege; end if;
 if p_client_session_key is null or p_feature is null or p_source_key is null then raise invalid_parameter_value; end if;
 perform gamification.source_gate();
 state:=gamification.initialize_account(actor);
 select * into state from gamification.account_state where user_id=actor for update;
 select * into session from gamification.study_sessions where user_id=actor and client_session_key=p_client_session_key;
 if found then
   if session.feature<>p_feature or session.source_key<>p_source_key::text then raise exception 'KEY_CONFLICT' using errcode='22023'; end if;
 else
   if p_feature in ('flashcard','synonym') then
     if not exists(select from public.vocabularies where id=p_source_key and user_id=actor)
       and not exists(select from public.topics where id=p_source_key and user_id=actor) then raise insufficient_privilege; end if;
   elsif p_feature='toeic' then
     if not exists(select from public.toeic_test_attempts where id=p_source_key and user_id=actor and status in ('in_progress','submitted')) then raise insufficient_privilege; end if;
   elsif p_feature='game' then
     if not exists(select from game_content.members where session_id=p_source_key and user_id=actor and left_at is null) then raise insufficient_privilege; end if;
   else raise invalid_parameter_value;
   end if;
   select writer_epoch into epoch from gamification.configs where is_active;
   insert into gamification.study_sessions(user_id,client_session_key,feature,source_key,time_control_version,writer_epoch)
   values(actor,p_client_session_key,p_feature,p_source_key::text,state.time_control_version,epoch) returning * into session;
 end if;
 return jsonb_build_object('sessionId',session.id,'serverNow',clock_timestamp(),'lastSequence',session.last_sequence,
   'controlVersion',state.time_control_version,'paused',state.time_paused);
end $$;

create function public.set_study_pause(p_paused boolean,p_expected_control_version bigint)
returns jsonb language plpgsql security definer set search_path=pg_catalog as $$
declare actor uuid:=auth.uid(); state gamification.account_state; now_at timestamptz:=clock_timestamp(); day date;
begin
 if actor is null then raise insufficient_privilege; end if;
 if p_paused is null or p_expected_control_version is null then raise invalid_parameter_value; end if;
 perform gamification.source_gate(); perform gamification.initialize_account(actor);
 select * into state from gamification.account_state where user_id=actor for update;
 if state.time_paused is distinct from p_paused then
   now_at:=clock_timestamp();
   if state.time_control_version<>p_expected_control_version then raise serialization_failure; end if;
   update gamification.account_state set time_paused=p_paused,time_control_version=time_control_version+1,
     time_control_changed_at=now_at,source_version=source_version+1 where user_id=actor returning * into state;
   if p_paused then
     insert into gamification.time_segments(user_id,segment_kind,time_control_version,start_at,verification_status)
       values(actor,'account_pause',state.time_control_version,now_at,'confirmed');
   else
     update gamification.time_segments set end_at=greatest(now_at,start_at+interval '1 microsecond')
       where user_id=actor and segment_kind='account_pause' and end_at is null;
   end if;
 end if;
 return jsonb_build_object('paused',state.time_paused,'controlVersion',state.time_control_version,'changedAt',state.time_control_changed_at);
end $$;

create function public.checkpoint_study_session(
 p_session_id uuid,p_sequence bigint,p_control_version bigint,p_state jsonb
) returns jsonb language plpgsql security definer set search_path=pg_catalog as $$
declare actor uuid:=auth.uid(); session gamification.study_sessions; state gamification.account_state;
 now_at timestamptz:=clock_timestamp(); last_interaction timestamptz; finish_at timestamptz;
 config jsonb; context jsonb; request_hash bytea; elapsed double precision;
 activity text; focus_value text; accepted text:='rejected'; piece record; prior uuid;
 previous_position double precision; current_position double precision; rate double precision;
 gap boolean; should_count boolean:=false;
 control_boundary timestamptz;
begin
 if actor is null then raise insufficient_privilege; end if;
 if p_session_id is null or p_sequence is null or p_sequence<1 or p_control_version is null
   or not gamification.is_whitelisted_object(p_state,
     array['foreground','interaction','long_read','audio_started','audio_playing','position','rate','seek','end','focus'],1024)
   then raise invalid_parameter_value; end if;
 if exists(select from jsonb_each(p_state) j where
   case when j.key in ('position','rate') then jsonb_typeof(j.value)<>'number'
     when j.key='focus' then jsonb_typeof(j.value)<>'string'
     else jsonb_typeof(j.value)<>'boolean' end) then raise invalid_parameter_value; end if;
 perform gamification.source_gate();
 select * into state from gamification.account_state where user_id=actor for update;
 select * into session from gamification.study_sessions where id=p_session_id and user_id=actor for update;
 if not found then raise insufficient_privilege; end if;
 now_at:=clock_timestamp();
 request_hash:=sha256(convert_to(jsonb_build_array(p_sequence,p_control_version,p_state)::text,'UTF8'));
 if p_sequence<=session.last_sequence then
   if p_sequence=session.last_sequence and request_hash is distinct from session.last_payload_hash then
     raise exception 'KEY_CONFLICT' using errcode='22023';
   end if;
   return jsonb_build_object('ackSequence',session.last_sequence,'controlVersion',state.time_control_version,'paused',state.time_paused);
 end if;
 if session.ended_at is not null then raise exception 'SOURCE_CLOSED' using errcode='55000'; end if;
 if p_control_version>state.time_control_version then raise serialization_failure; end if;
 context:=session.checkpoint_context;
 select parameters into config from gamification.configs where writer_epoch=session.writer_epoch;
 last_interaction:=coalesce((context->>'lastInteractionAt')::timestamptz,session.started_at);
 elapsed:=extract(epoch from(now_at-session.last_checkpoint_at));
 finish_at:=now_at;
 gap:=p_sequence<>session.last_sequence+1;
 focus_value:=coalesce(context->>'focus','unknown');
 if focus_value not in ('vocabulary','grammar','listening','reading','unknown') then raise invalid_parameter_value; end if;
 if session.play_state='active' and coalesce((context->>'foreground')::boolean,false) then
   finish_at:=least(now_at,last_interaction+make_interval(secs=>
     (case when context->>'long_read'='true' then config#>>'{idle_ms,long}' else config#>>'{idle_ms,short}' end)::double precision/1000));
   activity:='foreground'; should_count:=finish_at>session.last_checkpoint_at;
 elsif session.play_state='playing' and context->>'audio_started'='true'
   and session.feature in ('toeic','game') and coalesce((p_state->>'seek')::boolean,false)=false then
   previous_position:=(context->>'position')::double precision;
   current_position:=(p_state->>'position')::double precision;
   rate:=coalesce((context->>'rate')::double precision,1);
   if rate between 0.25 and 4 and current_position>=previous_position
     and current_position-previous_position<=elapsed*rate+2 then
     finish_at:=session.last_checkpoint_at+make_interval(secs=>least(elapsed,(current_position-previous_position)/rate));
     activity:=case when context->>'foreground'='true' then 'foreground' else 'background_audio' end;
     should_count:=finish_at>session.last_checkpoint_at;
   end if;
 end if;
 if p_control_version<>state.time_control_version then
   select min(start_at) into control_boundary from gamification.time_segments
     where user_id=actor and segment_kind='account_pause'
       and time_control_version>p_control_version and start_at>=session.last_checkpoint_at;
   finish_at:=least(finish_at,state.time_control_changed_at,coalesce(control_boundary,state.time_control_changed_at));
   should_count:=should_count and finish_at>session.last_checkpoint_at;
 end if;
 if should_count then
   accepted:=case when gap or (elapsed>60 and activity='foreground') then 'pending' else 'confirmed' end;
   for piece in
     select day::date as local_day,
       greatest(session.last_checkpoint_at,day at time zone 'Asia/Ho_Chi_Minh') as lo,
       least(finish_at,(day+interval '1 day') at time zone 'Asia/Ho_Chi_Minh') as hi
     from generate_series((session.last_checkpoint_at at time zone 'Asia/Ho_Chi_Minh')::date::timestamp,
       (finish_at at time zone 'Asia/Ho_Chi_Minh')::date::timestamp,interval '1 day') day
   loop
     if piece.hi<=piece.lo then continue; end if;
     prior:=null;
     if accepted='confirmed' then
       select id into prior from gamification.time_segments where session_id=session.id
         and end_at=piece.lo and verification_status='confirmed' and validity='valid'
         and activity_state=activity and focus=focus_value and last_interaction_at=last_interaction
         and time_control_version=p_control_version and (start_at at time zone 'Asia/Ho_Chi_Minh')::date=piece.local_day
       order by start_at desc limit 1;
     end if;
     if prior is not null then
       update gamification.time_segments set end_at=piece.hi,last_sequence=p_sequence,
         verification=jsonb_build_object('server_end',now_at,'position',current_position)
         where id=prior;
     else
       insert into gamification.time_segments(user_id,session_id,time_control_version,verification_status,
         first_sequence,last_sequence,start_at,end_at,feature,focus,activity_state,last_interaction_at,verification)
       values(actor,session.id,p_control_version,accepted,p_sequence,p_sequence,piece.lo,piece.hi,
         session.feature,focus_value,activity,last_interaction,
         jsonb_build_object('server_end',now_at,'position',current_position));
     end if;
     update gamification.account_state set source_version=source_version+1 where user_id=actor;
     perform gamification.aggregate_time_day(actor,piece.local_day);
   end loop;
 end if;
 focus_value:=coalesce(p_state->>'focus',focus_value);
 if focus_value not in ('vocabulary','grammar','listening','reading','unknown') then raise invalid_parameter_value; end if;
 context:=jsonb_build_object('foreground',coalesce((p_state->>'foreground')::boolean,false),
   'long_read',coalesce((p_state->>'long_read')::boolean,false),
   'lastInteractionAt',case when p_state->>'interaction'='true' then now_at else last_interaction end,
   'audio_started',coalesce((p_state->>'audio_started')::boolean,false),
   'position',p_state->'position','rate',coalesce(p_state->'rate','1'::jsonb),'focus',focus_value);
 update gamification.study_sessions set last_sequence=p_sequence,last_checkpoint_at=now_at,last_payload_hash=request_hash,
   checkpoint_context=context,time_control_version=state.time_control_version,
   play_state=case when p_state->>'end'='true' then 'ended'
     when p_state->>'audio_playing'='true' then 'playing' when p_state->>'foreground'='true' then 'active' else 'paused' end,
   ended_at=case when p_state->>'end'='true' then now_at end where id=session.id;
 return jsonb_build_object('ackSequence',p_sequence,'verificationStatus',accepted,'serverNow',now_at,
   'controlVersion',state.time_control_version,'paused',state.time_paused);
end $$;
grant usage on schema game_content to gamification_writer;
grant select on public.topics,public.toeic_test_attempts,game_content.members to gamification_writer;
create policy gamification_reads_topics on public.topics for select to gamification_writer using(user_id=auth.uid());
create policy gamification_reads_attempts on public.toeic_test_attempts for select to gamification_writer using(user_id=auth.uid());
create policy gamification_reads_members on game_content.members for select to gamification_writer using(user_id=auth.uid());
grant create on schema gamification,public to gamification_writer;
alter function gamification.aggregate_time_day(uuid,date) owner to gamification_writer;
alter function public.open_study_session(uuid,text,uuid) owner to gamification_writer;
alter function public.set_study_pause(boolean,bigint) owner to gamification_writer;
alter function public.checkpoint_study_session(uuid,bigint,bigint,jsonb) owner to gamification_writer;
revoke create on schema gamification,public from gamification_writer;
grant execute on function gamification.aggregate_time_day(uuid,date) to gamification_writer;
revoke all on function gamification.aggregate_time_day(uuid,date) from public,anon,authenticated,service_role;
revoke all on function public.open_study_session(uuid,text,uuid),public.set_study_pause(boolean,bigint) from public,anon,service_role;
grant execute on function public.open_study_session(uuid,text,uuid),public.set_study_pause(boolean,bigint) to authenticated;
revoke all on function public.checkpoint_study_session(uuid,bigint,bigint,jsonb) from public,anon,service_role;
grant execute on function public.checkpoint_study_session(uuid,bigint,bigint,jsonb) to authenticated;
