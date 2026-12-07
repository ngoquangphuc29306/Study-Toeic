-- Frozen prompts and keys are private. Only the member-scoped RPC below projects them.
create table game_content.sessions (
  id uuid primary key default gen_random_uuid(),
  request_owner uuid, request_id uuid not null,
  unique nulls not distinct (request_owner, request_id),
  seed uuid not null default gen_random_uuid(),
  kind text not null check (kind in ('grammar','dictation','blast','quiz','rain','matching','collocation','sentence')),
  mode text not null check (mode in ('solo','quick','friends')),
  scope jsonb not null, length int not null check (length between 1 and 40),
  seconds int not null, created_at timestamptz not null default clock_timestamp(),
  current_round int not null default 1, deadline timestamptz, finished_at timestamptz
);
create index game_session_due on game_content.sessions(deadline) where finished_at is null;

create table game_content.members (
  session_id uuid not null references game_content.sessions on delete cascade,
  user_id uuid not null references auth.users on delete cascade,
  last_seen timestamptz, left_at timestamptz, primary key(session_id,user_id)
);
create index on game_content.members(user_id);
create table game_content.rounds (
  session_id uuid not null references game_content.sessions on delete cascade, round_no int not null,
  prompt jsonb not null, answer_key jsonb not null, source_ids uuid[] not null, hide_stamps jsonb not null, explanation text,
  closed_at timestamptz, primary key(session_id,round_no)
);
create table game_content.submissions (
  session_id uuid not null, round_no int not null, user_id uuid not null,
  answer jsonb not null, revision int not null, finalized boolean not null,
  accuracy numeric not null check (accuracy between 0 and 1), points numeric not null,
  received_at timestamptz not null, primary key(session_id,round_no,user_id),
  foreign key(session_id,round_no) references game_content.rounds on delete cascade,
  foreign key(session_id,user_id) references game_content.members on delete cascade
);
create table game_content.results (
  session_id uuid not null, user_id uuid not null, finished_at timestamptz not null,
  status text not null check (status in ('completed','abandoned')), score int not null,
  correct int not null, primary key(session_id,user_id),
  foreign key(session_id,user_id) references game_content.members on delete cascade
);
create index on game_content.results(user_id, finished_at desc, session_id);
create index on game_content.results(finished_at) where status='completed';

-- A later edit or approval must never redisplay a pre-takedown snapshot.
alter table game_content.items add column last_hidden_at timestamptz;
create function game_content.mark_hidden() returns trigger language plpgsql set search_path=pg_catalog as $$
begin
  new.last_hidden_at:=clock_timestamp();
  -- A later merge can reparent every alias, so retain the takedown on aliases themselves.
  update game_content.items set last_hidden_at=new.last_hidden_at where merged_into=new.id;
  return new;
end $$;
create trigger mark_hidden before update of state on game_content.items for each row
when (new.state='hidden') execute function game_content.mark_hidden();

-- Compare the moderation state visible to the builder's SQL snapshot with today's state.
-- Wall-clock ordering alone misses a hide transaction that started before the build but committed later.
create function game_content.hide_stamps(p_ids uuid[])
returns jsonb language sql stable set search_path=pg_catalog as $$
  with sources as (
    select i.id,greatest(i.last_hidden_at,parent.last_hidden_at) stamp,
      i.state='hidden' or parent.state='hidden' hidden
    from unnest(p_ids) src(id) join game_content.items i on i.id=src.id
      left join game_content.items parent on parent.id=i.merged_into
  )
  select coalesce(jsonb_object_agg(id::text,extract(epoch from stamp)) filter(where stamp is not null),'{}')
      || case when bool_or(hidden) then '{"hidden":true}'::jsonb else '{}' end from sources
$$;
create function game_content.new_session(p_kind text, p_mode text, p_scope jsonb, p_length int,
    p_players uuid[], p_request uuid, p_owner uuid) returns uuid
language plpgsql set search_path=pg_catalog as $$
declare
  s game_content.sessions; n int;
  standard int:=case p_kind when 'matching' then 5 when 'dictation' then 5 when 'sentence' then 6 else 10 end;
  duration int:=case p_kind when 'matching' then 30 when 'sentence' then 30 when 'dictation' then 25 when 'blast' then 10 else 15 end;
begin
  if p_request is null or p_scope is null or p_length is null or p_length not between 1 and standard*4
    or p_kind is null or p_kind not in ('grammar','dictation','blast','quiz','rain','matching','collocation','sentence')
    or (p_length%standard<>0 and (p_mode<>'solo' or p_length>=standard)) then raise invalid_parameter_value; end if;
  insert into game_content.sessions(request_owner,request_id,kind,mode,scope,length,seconds)
    values(p_owner,p_request,p_kind,p_mode,p_scope,p_length,duration)
    on conflict(request_owner,request_id) do nothing returning * into s;
  if not found then
    select * into strict s from game_content.sessions where request_owner is not distinct from p_owner and request_id=p_request;
    if (s.kind,s.mode,s.scope,s.length) is distinct from (p_kind,p_mode,p_scope,p_length)
      or (select array_agg(user_id order by user_id) from game_content.members where session_id=s.id)
         is distinct from array(select x from unnest(p_players) x order by x) then
      raise exception 'Start request already used with different settings' using errcode='22023';
    end if;
    return s.id;
  end if;
  insert into game_content.members(session_id,user_id) select s.id,x from unnest(p_players) x;
  insert into game_content.rounds(session_id,round_no,prompt,answer_key,source_ids,hide_stamps,explanation)
    select s.id,r.ordinality,r.prompt,r.answer_key,r.source_ids,game_content.hide_stamps(r.source_ids)-'hidden',e.explanation
    from game_content.build_rounds(p_kind,p_scope,p_length,s.seed,p_owner) with ordinality r
    left join lateral (select a.explanation from game_content.active_sources a
      where p_kind='grammar' and a.item_id=r.source_ids[1] and a.explanation is not null
        and case p_scope->>'type' when 'test' then a.test_id=(p_scope->>'id')::uuid when 'year' then exists
          (select from public.toeic_tests t where t.id=a.test_id and t.year=(p_scope->>'year')::int) else true end
      order by a.source_id limit 1) e on true;
  get diagnostics n = row_count;
  if n<>p_length then raise exception 'Insufficient eligible rounds' using errcode='22023'; end if;
  update game_content.sessions set deadline=clock_timestamp()+make_interval(secs=>duration) where id=s.id;
  if p_owner is not null then update game_content.members set last_seen=clock_timestamp() where session_id=s.id; end if;
  return s.id;
end $$;

create function public.start_game_solo(p_kind text,p_scope jsonb,p_length int,p_request uuid) returns uuid
language plpgsql security definer set search_path=pg_catalog as $$
declare actor uuid:=auth.uid();
begin
  if actor is null then raise insufficient_privilege; end if;
  return game_content.new_session(p_kind,'solo',p_scope,p_length,array[actor],p_request,actor);
end $$;

-- The lobby service passes the roster already atomically claimed by matchmaking or ready checks.
create function public.start_game_multiplayer(p_kind text,p_mode text,p_length int,p_players uuid[],p_request uuid)
returns uuid language plpgsql security definer set search_path=pg_catalog as $$
begin
  if p_mode is null or p_mode not in ('quick','friends') or p_players is null or array_ndims(p_players) is distinct from 1
    or cardinality(p_players) not between 2 and 8
    or cardinality(p_players)<>(select count(distinct u) from unnest(p_players) u) then raise invalid_parameter_value; end if;
  return game_content.new_session(p_kind,p_mode,'{"type":"shared"}',p_length,p_players,p_request,null);
end $$;

-- Serialize every state transition on the session, including submissions on different players.
create function game_content.lock_member(p_session uuid,p_actor uuid) returns void
language plpgsql set search_path=pg_catalog as $$
begin
  perform from game_content.sessions s where s.id=p_session and exists
    (select from game_content.members m where m.session_id=s.id and m.user_id=p_actor) for update;
  if not found then raise insufficient_privilege; end if;
end $$;

-- Caller owns the session row lock. Chaining from each actual deadline preserves time while all tabs are closed.
create function game_content.advance(p_session uuid,p_now timestamptz) returns void
language plpgsql set search_path=pg_catalog as $$
declare s game_content.sessions; active int; pending int; closed timestamptz;
begin
  select * into strict s from game_content.sessions where id=p_session;
  while s.finished_at is null loop
    select count(*),count(*) filter (where a.finalized is not true) into active,pending
    from game_content.members m left join game_content.submissions a
      on (a.session_id,a.round_no,a.user_id)=(m.session_id,s.current_round,m.user_id)
    where m.session_id=s.id and m.left_at is null;
    if s.deadline>p_now and pending>0 then return; end if;
    closed:=least(s.deadline,p_now);
    update game_content.rounds set closed_at=closed where session_id=s.id and round_no=s.current_round;
    if s.current_round=s.length or active=0 then
      update game_content.sessions set finished_at=closed,deadline=null where id=s.id;
      insert into game_content.results(session_id,user_id,finished_at,status,score,correct)
      select s.id,m.user_id,closed,
        case when m.left_at is null and (m.last_seen>=closed-interval '10 seconds' or
          coalesce(bool_or(a.round_no=s.length and a.finalized),false))
          then 'completed' else 'abandoned' end,
        round(coalesce(sum(a.points),0))::int, count(*) filter (where a.accuracy=1)
      from game_content.members m left join game_content.submissions a
        on (a.session_id,a.user_id)=(m.session_id,m.user_id)
      where m.session_id=s.id group by m.user_id,m.last_seen,m.left_at;
      return;
    end if;
    update game_content.sessions set current_round=current_round+1,deadline=closed+make_interval(secs=>s.seconds)
      where id=s.id returning * into s;
  end loop;
end $$;

create function public.submit_game_answer(p_session uuid,p_round int,p_answer jsonb,p_revision int default 1)
returns jsonb language plpgsql security definer set search_path=pg_catalog as $$
declare actor uuid:=auth.uid(); t timestamptz; s game_content.sessions; r game_content.rounds;
  a game_content.submissions; acc numeric; final boolean; remaining numeric;
begin
  perform game_content.lock_member(p_session,actor);
  t:=clock_timestamp();
  perform game_content.advance(p_session,t);
  select * into strict s from game_content.sessions where id=p_session;
  if p_round is null or p_round not between 1 and s.length or p_revision is null or p_revision<1 then raise invalid_parameter_value; end if;
  select * into a from game_content.submissions where (session_id,round_no,user_id)=(s.id,p_round,actor);
  if a.finalized or a.revision>=p_revision then
    return jsonb_build_object('round',p_round,'revision',a.revision,'finalized',a.finalized);
  end if;
  if s.finished_at is not null or s.current_round<>p_round then
    return jsonb_build_object('round',p_round,'status',case when p_round>s.current_round then 'not_open' else 'closed' end);
  end if;
  if exists(select from game_content.members where session_id=s.id and user_id=actor and left_at is not null) then
    raise insufficient_privilege;
  end if;
  select * into strict r from game_content.rounds where (session_id,round_no)=(s.id,p_round);
  if not (r.hide_stamps @> game_content.hide_stamps(r.source_ids)) then
    return jsonb_build_object('round',p_round,'status','hidden');
  end if;
  if p_answer is null or p_answer='null'::jsonb then raise invalid_parameter_value; end if;
  acc:=game_content.score_prompt(s.kind,r.answer_key,p_answer,r.prompt);
  final:=s.kind<>'matching' or not (p_answer @> '[null]'::jsonb);
  remaining:=extract(epoch from (s.deadline-t))/s.seconds;
  insert into game_content.submissions(session_id,round_no,user_id,answer,revision,finalized,accuracy,points,received_at)
  values(s.id,p_round,actor,p_answer,p_revision,final,acc,game_content.round_points(s.kind,acc,remaining),t)
  on conflict(session_id,round_no,user_id) do update set answer=excluded.answer,revision=excluded.revision,
    finalized=excluded.finalized,accuracy=excluded.accuracy,points=excluded.points,received_at=excluded.received_at;
  update game_content.members set last_seen=t where session_id=s.id and user_id=actor;
  perform game_content.advance(s.id,t);
  return jsonb_build_object('round',p_round,'revision',p_revision,'finalized',final);
end $$;

create function public.get_game_state(p_session uuid) returns jsonb
language plpgsql security definer set search_path=pg_catalog as $$
declare actor uuid:=auth.uid(); t timestamptz; s game_content.sessions; playing boolean;
  current_prompt jsonb; review jsonb; result jsonb;
begin
  perform game_content.lock_member(p_session,actor);
  t:=clock_timestamp();
  perform game_content.advance(p_session,t);
  select * into strict s from game_content.sessions where id=p_session;
  select left_at is null into playing from game_content.members where session_id=s.id and user_id=actor;
  if s.finished_at is null and playing then
    update game_content.members set last_seen=t where session_id=s.id and user_id=actor;
    select case when not (r.hide_stamps @> game_content.hide_stamps(r.source_ids)) then jsonb_build_object('hidden',true)
      else jsonb_build_object('prompt',r.prompt,'answer',a.answer,'revision',a.revision,'submitted',coalesce(a.finalized,false)) end
      into current_prompt from game_content.rounds r left join game_content.submissions a
        on (a.session_id,a.round_no,a.user_id)=(r.session_id,r.round_no,actor)
      where (r.session_id,r.round_no)=(s.id,s.current_round);
  end if;
  select coalesce(jsonb_agg(jsonb_build_object('round',r.round_no,'accuracy',coalesce(a.accuracy,0),
      'points',coalesce(a.points,0)) || case when not (r.hide_stamps @> game_content.hide_stamps(r.source_ids))
      then jsonb_build_object('hidden',true) else jsonb_build_object('prompt',r.prompt,'answerKey',r.answer_key,'answer',a.answer,'explanation',r.explanation) end
      order by r.round_no),'[]'::jsonb) into review
    from game_content.rounds r left join game_content.submissions a on
      (a.session_id,a.round_no,a.user_id)=(r.session_id,r.round_no,actor)
    join game_content.members m on m.session_id=r.session_id and m.user_id=actor
    where r.session_id=s.id and r.closed_at is not null and (m.left_at is null or r.closed_at<=m.left_at or a.user_id is not null);
  select jsonb_build_object('status',status,'score',score,'correct',correct) into result
    from game_content.results where session_id=s.id and user_id=actor;
  return jsonb_build_object('id',s.id,'kind',s.kind,'mode',s.mode,'length',s.length,'round',s.current_round,
    'serverTime',t,'deadline',s.deadline,'finishedAt',s.finished_at,'left',not playing,'current',current_prompt,
    'review',review,'result',result);
end $$;

create function public.leave_game_session(p_session uuid) returns void
language plpgsql security definer set search_path=pg_catalog as $$
declare actor uuid:=auth.uid(); t timestamptz;
begin
  perform game_content.lock_member(p_session,actor);
  t:=clock_timestamp();
  perform game_content.advance(p_session,t);
  if exists(select from game_content.sessions where id=p_session and finished_at is null) then
    update game_content.members set left_at=t where session_id=p_session and user_id=actor and left_at is null;
    perform game_content.advance(p_session,t);
  end if;
end $$;

create function game_content.expire_sessions(p_limit int default 100) returns int
language plpgsql security definer set search_path=pg_catalog as $$
declare sid uuid; n int:=0;
begin
  if p_limit is null or p_limit not between 1 and 1000 then raise invalid_parameter_value; end if;
  for sid in select id from game_content.sessions where finished_at is null and deadline<=statement_timestamp()
      order by deadline,id limit p_limit for update skip locked loop
    perform game_content.advance(sid,clock_timestamp());
    n:=n+1;
  end loop;
  return n;
end $$;

alter table game_content.sessions enable row level security;
alter table game_content.members enable row level security;
alter table game_content.rounds enable row level security;
alter table game_content.submissions enable row level security;
alter table game_content.results enable row level security;
revoke all on game_content.sessions,game_content.members,game_content.rounds,game_content.submissions,game_content.results
  from public,anon,authenticated,service_role;
revoke all on function game_content.mark_hidden(),game_content.hide_stamps(uuid[]),
  game_content.new_session(text,text,jsonb,int,uuid[],uuid,uuid),game_content.lock_member(uuid,uuid),
  game_content.advance(uuid,timestamptz),game_content.expire_sessions(int),
  public.start_game_solo(text,jsonb,int,uuid),public.start_game_multiplayer(text,text,int,uuid[],uuid),
  public.submit_game_answer(uuid,int,jsonb,int),public.get_game_state(uuid),public.leave_game_session(uuid)
  from public,anon,authenticated,service_role;
grant execute on function public.start_game_solo(text,jsonb,int,uuid),public.submit_game_answer(uuid,int,jsonb,int),
  public.get_game_state(uuid),public.leave_game_session(uuid) to authenticated;
grant execute on function public.start_game_multiplayer(text,text,int,uuid[],uuid),game_content.expire_sessions(int) to service_role;

comment on function public.get_game_state(uuid) is 'Member reconnect and heartbeat. Poll every 3 seconds while playing. Only closed rounds reveal answers. A 10-second lease at the final deadline distinguishes a present idle player from a disconnect.';
comment on function public.submit_game_answer(uuid,int,jsonb,int) is 'Use the one-based round number from get_game_state and a monotonically increasing matching revision starting at 1. The receipt acknowledges the stored revision, without revealing accuracy.';
comment on function public.start_game_solo(text,jsonb,int,uuid) is 'Return a new session UUID or replay the previous start for this member and request UUID. Supply a fresh request UUID for Play Again.';
do $$ begin
  if exists(select from pg_extension where extname='pg_cron') then
    perform cron.schedule('game-session-expiry','5 seconds','select game_content.expire_sessions(100)');
  else raise notice 'Schedule SELECT game_content.expire_sessions(100) every 5 seconds on this PostgreSQL installation.';
  end if;
end $$;
