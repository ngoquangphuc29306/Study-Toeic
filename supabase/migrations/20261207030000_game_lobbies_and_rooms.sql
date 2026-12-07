-- Phase 13 (Quick Matchmaking) + Phase 14 (Friend Rooms 2-8 players) + 5s Pre-game Countdown (`starts_at`).

-- 1. Add 5-second pre-game countdown timestamp (`starts_at`) to sessions so every game
--    shows the 5s preload countdown without eating into Round 1's timer.
alter table game_content.sessions add column if not exists starts_at timestamptz;

create or replace function game_content.new_session(p_kind text, p_mode text, p_scope jsonb, p_length int,
    p_players uuid[], p_request uuid, p_owner uuid) returns uuid
language plpgsql set search_path=pg_catalog as $$
declare
  s game_content.sessions; n int;
  standard int:=case p_kind when 'matching' then 5 when 'dictation' then 5 when 'sentence' then 6 else 10 end;
  duration int:=case p_kind when 'matching' then 30 when 'sentence' then 30 when 'dictation' then 25 when 'blast' then 10 else 15 end;
  t_start timestamptz;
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
  t_start:=clock_timestamp()+interval '5 seconds';
  update game_content.sessions set starts_at=t_start, deadline=t_start+make_interval(secs=>duration) where id=s.id;
  if p_owner is not null then update game_content.members set last_seen=clock_timestamp() where session_id=s.id; end if;
  return s.id;
end $$;

create or replace function public.get_game_state(p_session uuid) returns jsonb
language plpgsql security definer set search_path=pg_catalog as $$
declare actor uuid:=auth.uid(); t timestamptz; s game_content.sessions; playing boolean;
  current_prompt jsonb; review jsonb; result jsonb; players jsonb;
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
  select coalesce(jsonb_agg(jsonb_build_object(
      'userId', m.user_id,
      'displayName', coalesce(nullif(trim(p.display_name),''), 'Người chơi'),
      'avatarPath', p.avatar_path,
      'isMe', m.user_id=actor,
      'left', m.left_at is not null,
      'score', coalesce(res.score, round(coalesce(sub.pts,0))::int)
    ) order by coalesce(res.score, round(coalesce(sub.pts,0))::int) desc, m.user_id),'[]'::jsonb)
    into players
    from game_content.members m
    left join public.profiles p on p.id=m.user_id
    left join game_content.results res on res.session_id=m.session_id and res.user_id=m.user_id
    left join (
      select user_id, sum(points) pts from game_content.submissions where session_id=s.id group by user_id
    ) sub on sub.user_id=m.user_id
    where m.session_id=s.id;
  return jsonb_build_object('id',s.id,'kind',s.kind,'mode',s.mode,'scope',s.scope,'length',s.length,'round',s.current_round,
    'serverTime',t,'startsAt',s.starts_at,'deadline',s.deadline,'finishedAt',s.finished_at,'left',not playing,'current',current_prompt,
    'review',review,'result',result,'players',players);
end $$;

revoke all on function game_content.new_session(text,text,jsonb,int,uuid[],uuid,uuid) from public,anon,authenticated,service_role;
revoke all on function public.get_game_state(uuid) from public,anon,authenticated,service_role;
grant execute on function public.get_game_state(uuid) to authenticated;

-- 2. Unified Lobbies (Quick Matchmaking + Friend Rooms 2-8 players)
create table if not exists game_content.lobbies (
  id uuid primary key default gen_random_uuid(),
  mode text not null check (mode in ('quick','friends')),
  code text unique,
  kind text not null check (kind in ('grammar','dictation','blast','quiz','rain','matching','collocation','sentence')),
  length int not null check (length between 5 and 40),
  host_id uuid not null references auth.users on delete cascade,
  status text not null default 'waiting' check (status in ('waiting','countdown','started','closed')),
  version int not null default 1,
  countdown_ends_at timestamptz,
  session_id uuid references game_content.sessions,
  created_at timestamptz not null default clock_timestamp(),
  updated_at timestamptz not null default clock_timestamp()
);
create index if not exists game_lobbies_quick_open on game_content.lobbies(kind, length, created_at)
  where mode='quick' and status in ('waiting','countdown');
create index if not exists game_lobbies_code_open on game_content.lobbies(code)
  where mode='friends' and code is not null;

create table if not exists game_content.lobby_members (
  lobby_id uuid not null references game_content.lobbies on delete cascade,
  user_id uuid not null references auth.users on delete cascade,
  ready boolean not null default false,
  joined_at timestamptz not null default clock_timestamp(),
  last_seen timestamptz not null default clock_timestamp(),
  primary key (lobby_id, user_id)
);
create index if not exists game_lobby_members_user on game_content.lobby_members(user_id);

create table if not exists game_content.lobby_messages (
  id uuid primary key default gen_random_uuid(),
  lobby_id uuid not null references game_content.lobbies on delete cascade,
  user_id uuid not null references auth.users on delete cascade,
  body text not null check (char_length(trim(body)) between 1 and 200),
  created_at timestamptz not null default clock_timestamp()
);
create index if not exists game_lobby_messages_lobby on game_content.lobby_messages(lobby_id, created_at);

-- Helper: validate kind + length pair
create or replace function game_content.validate_lobby_config(p_kind text, p_length int) returns void
language plpgsql immutable set search_path=pg_catalog as $$
declare standard int;
begin
  if p_kind is null or p_kind not in ('grammar','dictation','blast','quiz','rain','matching','collocation','sentence') then
    raise exception 'Trò chơi không hợp lệ.' using errcode='22023';
  end if;
  standard:=case p_kind when 'matching' then 5 when 'dictation' then 5 when 'sentence' then 6 else 10 end;
  if p_length is null or p_length<standard or p_length>standard*4 or p_length%standard<>0 then
    raise exception 'Số câu không hợp lệ cho trò chơi này.' using errcode='22023';
  end if;
end $$;

-- Helper: generate 6-char room code without ambiguous characters (0/O/1/I)
create or replace function game_content.random_room_code() returns text
language plpgsql volatile set search_path=pg_catalog as $$
declare alphabet constant text:='ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  out_code text:=''; i int; idx int;
begin
  for i in 1..6 loop
    idx:=1+floor(random()*length(alphabet))::int;
    out_code:=out_code||substr(alphabet,idx,1);
  end loop;
  return out_code;
end $$;

-- Helper: launch session for a locked lobby row
create or replace function game_content.launch_lobby_session(p_lobby uuid) returns uuid
language plpgsql set search_path=pg_catalog as $$
declare l game_content.lobbies; player_ids uuid[]; sid uuid;
begin
  select * into strict l from game_content.lobbies where id=p_lobby for update;
  if l.session_id is not null then return l.session_id; end if;
  select array_agg(user_id order by joined_at, user_id) into player_ids
    from game_content.lobby_members where lobby_id=p_lobby;
  if coalesce(cardinality(player_ids),0) not between 2 and 8 then
    raise exception 'Cần ít nhất 2 người (tối đa 8 người) để bắt đầu.' using errcode='22023';
  end if;
  sid:=game_content.new_session(l.kind, l.mode, '{"type":"shared"}'::jsonb, l.length, player_ids, l.id, null);
  update game_content.lobbies
    set status='started', session_id=sid, countdown_ends_at=null, version=version+1, updated_at=clock_timestamp()
    where id=p_lobby;
  return sid;
end $$;

-- Helper: project lobby JSON for an authenticated member
create or replace function game_content.project_lobby(p_lobby uuid, p_actor uuid) returns jsonb
language plpgsql set search_path=pg_catalog as $$
declare l game_content.lobbies; members_json jsonb; msgs_json jsonb; t timestamptz:=clock_timestamp();
begin
  select * into strict l from game_content.lobbies where id=p_lobby;
  select coalesce(jsonb_agg(jsonb_build_object(
      'userId', m.user_id,
      'displayName', coalesce(nullif(trim(p.display_name),''), 'Người chơi'),
      'avatarPath', p.avatar_path,
      'ready', m.ready,
      'isHost', m.user_id=l.host_id,
      'isMe', m.user_id=p_actor,
      'joinedAt', m.joined_at
    ) order by m.joined_at, m.user_id),'[]'::jsonb)
    into members_json
    from game_content.lobby_members m
    left join public.profiles p on p.id=m.user_id
    where m.lobby_id=p_lobby;

  select coalesce(jsonb_agg(jsonb_build_object(
      'id', msg.id,
      'userId', msg.user_id,
      'displayName', coalesce(nullif(trim(p.display_name),''), 'Người chơi'),
      'body', msg.body,
      'createdAt', msg.created_at
    ) order by msg.created_at, msg.id),'[]'::jsonb)
    into msgs_json
    from (
      select * from game_content.lobby_messages
      where lobby_id=p_lobby order by created_at desc limit 40
    ) msg
    left join public.profiles p on p.id=msg.user_id;

  return jsonb_build_object(
    'id', l.id,
    'mode', l.mode,
    'code', l.code,
    'kind', l.kind,
    'length', l.length,
    'hostId', l.host_id,
    'status', l.status,
    'version', l.version,
    'countdownEndsAt', l.countdown_ends_at,
    'sessionId', l.session_id,
    'serverTime', t,
    'members', members_json,
    'messages', msgs_json
  );
end $$;

-- Phase 13: Join Quick Match queue atomically (one active quick queue per user; FIFO by same kind + length)
create or replace function public.join_quick_match(p_kind text, p_length int) returns jsonb
language plpgsql security definer set search_path=pg_catalog as $$
declare actor uuid:=auth.uid(); existing_id uuid; target_id uuid; cnt int; t timestamptz:=clock_timestamp();
  old_lobby record;
begin
  if actor is null then raise insufficient_privilege; end if;
  perform game_content.validate_lobby_config(p_kind, p_length);
  -- Serialize per-user concurrent quick-match clicks
  perform pg_advisory_xact_lock(hashtextextended('quick_user:'||actor::text, 0));

  -- Check if user is already in an open quick lobby
  select l.id into existing_id
    from game_content.lobbies l
    join game_content.lobby_members m on m.lobby_id=l.id and m.user_id=actor
    where l.mode='quick' and l.status in ('waiting','countdown')
    limit 1;

  if existing_id is not null then
    select * into old_lobby from game_content.lobbies where id=existing_id for update;
    if old_lobby.kind=p_kind and old_lobby.length=p_length then
      update game_content.lobby_members set last_seen=t where lobby_id=existing_id and user_id=actor;
      return game_content.project_lobby(existing_id, actor);
    else
      -- Leave previous quick lobby cleanly before queuing for another kind/length
      delete from game_content.lobby_members where lobby_id=existing_id and user_id=actor;
      select count(*) into cnt from game_content.lobby_members where lobby_id=existing_id;
      if cnt=0 then
        update game_content.lobbies set status='closed', countdown_ends_at=null, version=version+1, updated_at=t where id=existing_id;
      elsif cnt<2 and old_lobby.status='countdown' then
        update game_content.lobbies set status='waiting', countdown_ends_at=null, version=version+1, updated_at=t where id=existing_id;
      end if;
    end if;
  end if;

  -- Serialize matching bucket by (kind, length)
  perform pg_advisory_xact_lock(hashtextextended('quick_bucket:'||p_kind||':'||p_length::text, 0));

  -- Prune stale waiting quick lobbies (> 3 minutes without heartbeat)
  update game_content.lobbies l set status='closed', updated_at=t
    where l.mode='quick' and l.status in ('waiting','countdown')
      and not exists (select 1 from game_content.lobby_members m where m.lobby_id=l.id and m.last_seen > t - interval '3 minutes');

  -- Find earliest open quick lobby with same kind & length and < 8 members
  select l.id into target_id
    from game_content.lobbies l
    where l.mode='quick' and l.kind=p_kind and l.length=p_length
      and l.status in ('waiting','countdown')
      and (select count(*) from game_content.lobby_members m where m.lobby_id=l.id) < 8
    order by l.created_at asc, l.id asc
    limit 1
    for update skip locked;

  if target_id is null then
    insert into game_content.lobbies(mode, kind, length, host_id, status)
      values('quick', p_kind, p_length, actor, 'waiting') returning id into target_id;
    insert into game_content.lobby_members(lobby_id, user_id, ready, last_seen)
      values(target_id, actor, true, t);
  else
    insert into game_content.lobby_members(lobby_id, user_id, ready, last_seen)
      values(target_id, actor, true, t)
      on conflict (lobby_id, user_id) do update set last_seen=t;
    select count(*) into cnt from game_content.lobby_members where lobby_id=target_id;
    if cnt >= 8 then
      perform game_content.launch_lobby_session(target_id);
    elsif cnt >= 2 then
      update game_content.lobbies
        set status='countdown',
            countdown_ends_at=coalesce(countdown_ends_at, t + interval '10 seconds'),
            version=version+1, updated_at=t
        where id=target_id and status='waiting';
    end if;
  end if;

  return game_content.project_lobby(target_id, actor);
end $$;

-- Phase 14: Create Friend Room with unique 6-char code
create or replace function public.create_friend_room(p_kind text, p_length int) returns jsonb
language plpgsql security definer set search_path=pg_catalog as $$
declare actor uuid:=auth.uid(); room_code text; lid uuid; tries int:=0; t timestamptz:=clock_timestamp();
begin
  if actor is null then raise insufficient_privilege; end if;
  perform game_content.validate_lobby_config(p_kind, p_length);
  loop
    tries:=tries+1;
    room_code:=game_content.random_room_code();
    begin
      insert into game_content.lobbies(mode, code, kind, length, host_id, status)
        values('friends', room_code, p_kind, p_length, actor, 'waiting') returning id into lid;
      exit;
    exception when unique_violation then
      if tries >= 10 then raise exception 'Không thể tạo mã phòng lúc này, thử lại nhé.'; end if;
    end;
  end loop;
  insert into game_content.lobby_members(lobby_id, user_id, ready, last_seen)
    values(lid, actor, true, t);
  return game_content.project_lobby(lid, actor);
end $$;

-- Phase 14: Join Friend Room by 6-char code (atomic seat limit 8, allows member reconnect)
create or replace function public.join_friend_room(p_code text) returns jsonb
language plpgsql security definer set search_path=pg_catalog as $$
declare actor uuid:=auth.uid(); clean_code text:=upper(trim(coalesce(p_code,'')));
  l game_content.lobbies; already_in boolean; cnt int; t timestamptz:=clock_timestamp();
begin
  if actor is null then raise insufficient_privilege; end if;
  if clean_code !~ '^[A-Z0-9]{6}$' then
    raise exception 'Mã phòng phải gồm đúng 6 ký tự chữ hoặc số.' using errcode='22023';
  end if;
  select * into l from game_content.lobbies where mode='friends' and code=clean_code for update;
  if not found or l.status='closed' then
    raise exception 'Phòng không tồn tại hoặc đã đóng.' using errcode='22023';
  end if;

  select exists(select 1 from game_content.lobby_members where lobby_id=l.id and user_id=actor) into already_in;
  if already_in then
    update game_content.lobby_members set last_seen=t where lobby_id=l.id and user_id=actor;
    return game_content.project_lobby(l.id, actor);
  end if;

  if l.status='started' then
    raise exception 'Phòng này đã bắt đầu ván chơi rồi.' using errcode='22023';
  end if;

  select count(*) into cnt from game_content.lobby_members where lobby_id=l.id;
  if cnt >= 8 then
    raise exception 'Phòng đã đủ tối đa 8 người.' using errcode='22023';
  end if;

  insert into game_content.lobby_members(lobby_id, user_id, ready, last_seen)
    values(l.id, actor, false, t);
  update game_content.lobbies set version=version+1, updated_at=t where id=l.id;
  return game_content.project_lobby(l.id, actor);
end $$;

-- Phase 14: Host updates game kind/length -> resets other members' ready state
create or replace function public.update_friend_room_settings(p_lobby uuid, p_kind text, p_length int) returns jsonb
language plpgsql security definer set search_path=pg_catalog as $$
declare actor uuid:=auth.uid(); l game_content.lobbies; t timestamptz:=clock_timestamp();
begin
  if actor is null then raise insufficient_privilege; end if;
  perform game_content.validate_lobby_config(p_kind, p_length);
  select * into l from game_content.lobbies where id=p_lobby for update;
  if not found or l.mode<>'friends' or l.status<>'waiting' then
    raise exception 'Không thể đổi cài đặt phòng lúc này.' using errcode='22023';
  end if;
  if l.host_id<>actor then raise insufficient_privilege; end if;

  update game_content.lobbies
    set kind=p_kind, length=p_length, version=version+1, updated_at=t
    where id=p_lobby;
  -- Changing game/length forces non-host members to confirm ready again (Plan 14.4)
  update game_content.lobby_members
    set ready=(user_id=actor)
    where lobby_id=p_lobby;
  return game_content.project_lobby(p_lobby, actor);
end $$;

-- Phase 14: Toggle member ready status
create or replace function public.toggle_lobby_ready(p_lobby uuid, p_ready boolean) returns jsonb
language plpgsql security definer set search_path=pg_catalog as $$
declare actor uuid:=auth.uid(); l game_content.lobbies; t timestamptz:=clock_timestamp();
begin
  if actor is null then raise insufficient_privilege; end if;
  select * into l from game_content.lobbies where id=p_lobby for update;
  if not found or l.status<>'waiting' then
    raise exception 'Phòng không còn ở trạng thái chờ.' using errcode='22023';
  end if;
  update game_content.lobby_members set ready=coalesce(p_ready,false), last_seen=t
    where lobby_id=p_lobby and user_id=actor;
  if not found then raise insufficient_privilege; end if;
  update game_content.lobbies set version=version+1, updated_at=t where id=p_lobby;
  return game_content.project_lobby(p_lobby, actor);
end $$;

-- Shared: Start lobby immediately (Quick Match >= 2 players, or Friend Room host when >= 2 players ready)
create or replace function public.start_lobby_now(p_lobby uuid) returns jsonb
language plpgsql security definer set search_path=pg_catalog as $$
declare actor uuid:=auth.uid(); l game_content.lobbies; cnt int; unready int;
begin
  if actor is null then raise insufficient_privilege; end if;
  select * into l from game_content.lobbies where id=p_lobby for update;
  if not found then raise exception 'Phòng không tồn tại.' using errcode='22023'; end if;
  if not exists(select 1 from game_content.lobby_members where lobby_id=p_lobby and user_id=actor) then
    raise insufficient_privilege;
  end if;
  if l.status='started' and l.session_id is not null then
    return game_content.project_lobby(p_lobby, actor);
  end if;
  if l.status='closed' then
    raise exception 'Phòng đã đóng.' using errcode='22023';
  end if;
  if l.mode='friends' and l.host_id<>actor then
    raise exception 'Chỉ chủ phòng mới có thể bắt đầu ván.' using errcode='42501';
  end if;
  select count(*), count(*) filter (where not ready and user_id<>l.host_id)
    into cnt, unready
    from game_content.lobby_members where lobby_id=p_lobby;
  if cnt < 2 then
    raise exception 'Cần ít nhất 2 người để bắt đầu ván.' using errcode='22023';
  end if;
  if l.mode='friends' and unready > 0 then
    raise exception 'Vẫn còn thành viên chưa sẵn sàng.' using errcode='22023';
  end if;
  perform game_content.launch_lobby_session(p_lobby);
  return game_content.project_lobby(p_lobby, actor);
end $$;

-- Shared: Get lobby state (heartbeat + auto-start when quick countdown ends)
create or replace function public.get_lobby_state(p_lobby uuid) returns jsonb
language plpgsql security definer set search_path=pg_catalog as $$
declare actor uuid:=auth.uid(); l game_content.lobbies; cnt int; t timestamptz:=clock_timestamp();
begin
  if actor is null then raise insufficient_privilege; end if;
  select * into l from game_content.lobbies where id=p_lobby for update;
  if not found then raise exception 'Phòng không tồn tại.' using errcode='22023'; end if;
  if not exists(select 1 from game_content.lobby_members where lobby_id=p_lobby and user_id=actor) then
    raise insufficient_privilege;
  end if;
  update game_content.lobby_members set last_seen=t where lobby_id=p_lobby and user_id=actor;

  if l.mode='quick' and l.status='countdown' then
    select count(*) into cnt from game_content.lobby_members where lobby_id=p_lobby;
    if cnt < 2 then
      update game_content.lobbies set status='waiting', countdown_ends_at=null, version=version+1, updated_at=t where id=p_lobby;
    elsif l.countdown_ends_at is not null and l.countdown_ends_at <= t then
      perform game_content.launch_lobby_session(p_lobby);
    end if;
  end if;

  return game_content.project_lobby(p_lobby, actor);
end $$;

-- Shared: Leave lobby (host transfer, empty room close + code invalidation, quick countdown revert)
create or replace function public.leave_lobby(p_lobby uuid) returns void
language plpgsql security definer set search_path=pg_catalog as $$
declare actor uuid:=auth.uid(); l game_content.lobbies; cnt int; next_host uuid; t timestamptz:=clock_timestamp();
begin
  if actor is null then raise insufficient_privilege; end if;
  select * into l from game_content.lobbies where id=p_lobby for update;
  if not found or l.status in ('started','closed') then return; end if;

  delete from game_content.lobby_members where lobby_id=p_lobby and user_id=actor;
  select count(*) into cnt from game_content.lobby_members where lobby_id=p_lobby;
  if cnt = 0 then
    update game_content.lobbies
      set status='closed', code=null, countdown_ends_at=null, version=version+1, updated_at=t
      where id=p_lobby;
    return;
  end if;

  if l.host_id = actor then
    select user_id into next_host from game_content.lobby_members
      where lobby_id=p_lobby order by joined_at asc, user_id asc limit 1;
    update game_content.lobbies set host_id=next_host, version=version+1, updated_at=t where id=p_lobby;
    update game_content.lobby_members set ready=true where lobby_id=p_lobby and user_id=next_host;
  end if;

  if l.mode='quick' and l.status='countdown' and cnt < 2 then
    update game_content.lobbies
      set status='waiting', countdown_ends_at=null, version=version+1, updated_at=t
      where id=p_lobby;
  else
    update game_content.lobbies set version=version+1, updated_at=t where id=p_lobby;
  end if;
end $$;

-- Shared: Send lobby chat message (supports 3 quick-chat chips & short text)
create or replace function public.send_lobby_message(p_lobby uuid, p_body text) returns jsonb
language plpgsql security definer set search_path=pg_catalog as $$
declare actor uuid:=auth.uid(); clean text:=trim(coalesce(p_body,''));
  l game_content.lobbies;
begin
  if actor is null then raise insufficient_privilege; end if;
  if char_length(clean) < 1 or char_length(clean) > 200 then
    raise exception 'Tin nhắn không hợp lệ.' using errcode='22023';
  end if;
  select * into l from game_content.lobbies where id=p_lobby;
  if not found or l.status='closed' then
    raise exception 'Phòng đã đóng.' using errcode='22023';
  end if;
  if not exists(select 1 from game_content.lobby_members where lobby_id=p_lobby and user_id=actor) then
    raise insufficient_privilege;
  end if;
  insert into game_content.lobby_messages(lobby_id, user_id, body) values(p_lobby, actor, clean);
  update game_content.lobbies set version=version+1, updated_at=clock_timestamp() where id=p_lobby;
  return game_content.project_lobby(p_lobby, actor);
end $$;

revoke all on function game_content.validate_lobby_config(text,int),
  game_content.random_room_code(),
  game_content.launch_lobby_session(uuid),
  game_content.project_lobby(uuid,uuid) from public,anon,authenticated,service_role;

revoke all on function public.join_quick_match(text,int),
  public.create_friend_room(text,int),
  public.join_friend_room(text),
  public.update_friend_room_settings(uuid,text,int),
  public.toggle_lobby_ready(uuid,boolean),
  public.start_lobby_now(uuid),
  public.get_lobby_state(uuid),
  public.leave_lobby(uuid),
  public.send_lobby_message(uuid,text) from public,anon,authenticated,service_role;

grant execute on function public.join_quick_match(text,int),
  public.create_friend_room(text,int),
  public.join_friend_room(text),
  public.update_friend_room_settings(uuid,text,int),
  public.toggle_lobby_ready(uuid,boolean),
  public.start_lobby_now(uuid),
  public.get_lobby_state(uuid),
  public.leave_lobby(uuid),
  public.send_lobby_message(uuid,text) to authenticated;
