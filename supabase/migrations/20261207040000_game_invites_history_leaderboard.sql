-- Phase 15 (Invitations & 3-level preferences), Phase 16 (Game History & Review),
-- and Phase 17 (Weekly Leaderboard in Asia/Ho_Chi_Minh with all-games or per-game filter).

-- ============================================================================
-- PHASE 15: INVITE PREFERENCES, PRESENCE & INVITATIONS
-- ============================================================================
create table if not exists game_content.invite_preferences (
  user_id uuid primary key references auth.users on delete cascade,
  pref text not null default 'quiet' check (pref in ('quiet','always','off')),
  updated_at timestamptz not null default clock_timestamp()
);

create table if not exists game_content.presence (
  user_id uuid not null references auth.users on delete cascade,
  tab_id text not null,
  activity text not null check (activity in ('idle','practice','exam','game')),
  last_seen timestamptz not null default clock_timestamp(),
  primary key (user_id, tab_id)
);
create index if not exists game_presence_last_seen on game_content.presence(last_seen desc);

create table if not exists game_content.invitations (
  id uuid primary key default gen_random_uuid(),
  lobby_id uuid not null references game_content.lobbies on delete cascade,
  inviter_id uuid not null references auth.users on delete cascade,
  recipient_id uuid not null references auth.users on delete cascade,
  status text not null default 'pending' check (status in ('pending','accepted','declined','expired')),
  created_at timestamptz not null default clock_timestamp(),
  expires_at timestamptz not null default (clock_timestamp() + interval '20 seconds')
);
create index if not exists game_invitations_recipient_pending
  on game_content.invitations(recipient_id, expires_at) where status='pending';
create index if not exists game_invitations_cooldown
  on game_content.invitations(inviter_id, recipient_id, created_at desc);

create or replace function public.get_game_invite_pref() returns text
language plpgsql security definer set search_path=pg_catalog as $$
declare actor uuid:=auth.uid(); v text;
begin
  if actor is null then raise insufficient_privilege; end if;
  select pref into v from game_content.invite_preferences where user_id=actor;
  return coalesce(v, 'quiet');
end $$;

create or replace function public.set_game_invite_pref(p_pref text) returns text
language plpgsql security definer set search_path=pg_catalog as $$
declare actor uuid:=auth.uid();
begin
  if actor is null then raise insufficient_privilege; end if;
  if p_pref is null or p_pref not in ('quiet','always','off') then raise invalid_parameter_value; end if;
  insert into game_content.invite_preferences(user_id, pref, updated_at)
    values(actor, p_pref, clock_timestamp())
    on conflict(user_id) do update set pref=excluded.pref, updated_at=excluded.updated_at;
  return p_pref;
end $$;

create or replace function public.heartbeat_game_presence(p_tab_id text, p_activity text) returns void
language plpgsql security definer set search_path=pg_catalog as $$
declare actor uuid:=auth.uid();
begin
  if actor is null then return; end if;
  if p_tab_id is null or char_length(trim(p_tab_id)) not between 1 and 64 then raise invalid_parameter_value; end if;
  if p_activity is null or p_activity not in ('idle','practice','exam','game') then raise invalid_parameter_value; end if;
  insert into game_content.presence(user_id, tab_id, activity, last_seen)
    values(actor, trim(p_tab_id), p_activity, clock_timestamp())
    on conflict(user_id, tab_id) do update set activity=excluded.activity, last_seen=excluded.last_seen;
  delete from game_content.presence where user_id=actor and last_seen < clock_timestamp() - interval '2 minutes';
end $$;

-- Highest-priority active activity across all open tabs (exam > practice > game > idle)
create or replace function game_content.effective_activity(p_user uuid, p_now timestamptz) returns text
language sql stable set search_path=pg_catalog as $$
  select coalesce((
    select activity from game_content.presence
    where user_id=p_user and last_seen >= p_now - interval '45 seconds'
    order by case activity when 'exam' then 1 when 'practice' then 2 when 'game' then 3 else 4 end
    limit 1
  ), 'offline')
$$;

-- Invite up to 3 eligible online users with 60s per-recipient cooldown per inviter (Plan 15.2)
create or replace function public.send_game_invitations(p_lobby uuid) returns int
language plpgsql security definer set search_path=pg_catalog as $$
declare actor uuid:=auth.uid(); l game_content.lobbies; t timestamptz:=clock_timestamp(); sent int:=0;
  rec record;
begin
  if actor is null then raise insufficient_privilege; end if;
  select * into l from game_content.lobbies where id=p_lobby for update;
  if not found or l.status not in ('waiting','countdown') then
    raise exception 'Phòng không còn mở để gửi lời mời.' using errcode='22023';
  end if;
  if not exists(select 1 from game_content.lobby_members where lobby_id=p_lobby and user_id=actor) then
    raise insufficient_privilege;
  end if;
  if (select count(*) from game_content.lobby_members where lobby_id=p_lobby) >= 8 then
    return 0;
  end if;

  for rec in
    select distinct p.user_id
    from game_content.presence p
    left join game_content.invite_preferences pref on pref.user_id=p.user_id
    where p.user_id <> actor
      and p.last_seen >= t - interval '45 seconds'
      and coalesce(pref.pref, 'quiet') <> 'off'
      and game_content.effective_activity(p.user_id, t) <> 'exam'
      and (
        coalesce(pref.pref, 'quiet') = 'always'
        or game_content.effective_activity(p.user_id, t) = 'idle'
      )
      and not exists(select 1 from game_content.lobby_members lm where lm.lobby_id=p_lobby and lm.user_id=p.user_id)
      and not exists(
        select 1 from game_content.invitations inv
        where inv.inviter_id=actor and inv.recipient_id=p.user_id
          and inv.created_at > t - interval '60 seconds'
      )
    limit 3
  loop
    insert into game_content.invitations(lobby_id, inviter_id, recipient_id, status, created_at, expires_at)
      values(p_lobby, actor, rec.user_id, 'pending', t, t + interval '20 seconds');
    sent:=sent+1;
  end loop;

  return sent;
end $$;

-- Poll pending valid invitations for current user (re-verifies pref, activity, lobby open & < 8 members)
create or replace function public.poll_game_invitations() returns jsonb
language plpgsql security definer set search_path=pg_catalog as $$
declare actor uuid:=auth.uid(); t timestamptz:=clock_timestamp(); user_pref text; eff text; out_json jsonb;
begin
  if actor is null then return '[]'::jsonb; end if;
  select coalesce((select pref from game_content.invite_preferences where user_id=actor), 'quiet') into user_pref;
  if user_pref = 'off' then return '[]'::jsonb; end if;
  eff:=game_content.effective_activity(actor, t);
  if eff = 'exam' or (user_pref = 'quiet' and eff in ('practice','game')) then
    return '[]'::jsonb;
  end if;

  -- Mark expired or invalidated invitations cleanly
  update game_content.invitations inv set status='expired'
    from game_content.lobbies l
    where inv.lobby_id=l.id and inv.recipient_id=actor and inv.status='pending'
      and (inv.expires_at <= t or l.status not in ('waiting','countdown'));

  select coalesce(jsonb_agg(jsonb_build_object(
      'id', inv.id,
      'lobbyId', inv.lobby_id,
      'mode', l.mode,
      'code', l.code,
      'kind', l.kind,
      'length', l.length,
      'inviterName', coalesce(nullif(trim(pr.display_name),''), 'Bạn học'),
      'expiresAt', inv.expires_at,
      'serverTime', t
    ) order by inv.created_at desc),'[]'::jsonb)
    into out_json
    from game_content.invitations inv
    join game_content.lobbies l on l.id=inv.lobby_id
    left join public.profiles pr on pr.id=inv.inviter_id
    where inv.recipient_id=actor and inv.status='pending' and inv.expires_at > t
      and l.status in ('waiting','countdown')
      and (select count(*) from game_content.lobby_members lm where lm.lobby_id=l.id) < 8;

  return out_json;
end $$;

create or replace function public.respond_game_invitation(p_invitation uuid, p_accept boolean) returns jsonb
language plpgsql security definer set search_path=pg_catalog as $$
declare actor uuid:=auth.uid(); inv game_content.invitations; l game_content.lobbies; t timestamptz:=clock_timestamp();
begin
  if actor is null then raise insufficient_privilege; end if;
  select * into inv from game_content.invitations where id=p_invitation and recipient_id=actor for update;
  if not found then raise exception 'Lời mời không tồn tại.' using errcode='22023'; end if;
  if not coalesce(p_accept, false) then
    update game_content.invitations set status='declined' where id=p_invitation;
    return jsonb_build_object('accepted', false);
  end if;

  if inv.status <> 'pending' or inv.expires_at <= t then
    update game_content.invitations set status='expired' where id=p_invitation;
    raise exception 'Lời mời này đã hết hạn.' using errcode='22023';
  end if;

  select * into l from game_content.lobbies where id=inv.lobby_id for update;
  if not found or l.status not in ('waiting','countdown') then
    update game_content.invitations set status='expired' where id=p_invitation;
    raise exception 'Phòng đã bắt đầu hoặc đã đóng.' using errcode='22023';
  end if;
  if (select count(*) from game_content.lobby_members where lobby_id=l.id) >= 8 then
    update game_content.invitations set status='expired' where id=p_invitation;
    raise exception 'Phòng đã đủ 8 người.' using errcode='22023';
  end if;

  update game_content.invitations set status='accepted' where id=p_invitation;
  return jsonb_build_object(
    'accepted', true,
    'mode', l.mode,
    'code', l.code,
    'kind', l.kind,
    'length', l.length,
    'lobbyId', l.id
  );
end $$;

-- ============================================================================
-- PHASE 16: GAME HISTORY & REVIEW (strictly scoped to auth.uid())
-- ============================================================================
create or replace function public.get_game_history(
  p_kind text default null,
  p_mode text default null,
  p_limit int default 20,
  p_offset int default 0
) returns jsonb
language plpgsql security definer set search_path=pg_catalog as $$
declare actor uuid:=auth.uid(); lim int:=greatest(1, least(50, coalesce(p_limit, 20)));
  off int:=greatest(0, coalesce(p_offset, 0));
  total_count int; items_json jsonb;
begin
  if actor is null then raise insufficient_privilege; end if;
  if p_kind is not null and p_kind not in ('grammar','dictation','blast','quiz','rain','matching','collocation','sentence') then
    raise invalid_parameter_value;
  end if;
  if p_mode is not null and p_mode not in ('solo','quick','friends') then
    raise invalid_parameter_value;
  end if;

  select count(*) into total_count
    from game_content.results r
    join game_content.sessions s on s.id=r.session_id
    where r.user_id=actor
      and (p_kind is null or s.kind=p_kind)
      and (p_mode is null or s.mode=p_mode);

  with ranked as (
    select r.session_id, r.user_id, r.finished_at, r.status, r.score, r.correct,
      s.kind, s.mode, s.length, s.scope,
      (select count(*) from game_content.results r2 where r2.session_id=r.session_id) as player_count,
      (select 1 + count(*) from game_content.results r2 where r2.session_id=r.session_id and r2.score > r.score) as room_rank
    from game_content.results r
    join game_content.sessions s on s.id=r.session_id
    where r.user_id=actor
      and (p_kind is null or s.kind=p_kind)
      and (p_mode is null or s.mode=p_mode)
    order by r.finished_at desc, r.session_id desc
    limit lim offset off
  )
  select coalesce(jsonb_agg(jsonb_build_object(
    'sessionId', session_id,
    'kind', kind,
    'mode', mode,
    'length', length,
    'scope', scope,
    'status', status,
    'score', score,
    'correct', correct,
    'finishedAt', finished_at,
    'playerCount', player_count,
    'rank', case when mode='solo' then null else room_rank end
  ) order by finished_at desc, session_id desc),'[]'::jsonb)
  into items_json from ranked;

  return jsonb_build_object('total', total_count, 'items', items_json);
end $$;

-- ============================================================================
-- PHASE 17: WEEKLY LEADERBOARD (Asia/Ho_Chi_Minh, all games or per-game filter)
-- ============================================================================
create index if not exists game_results_weekly_lookup
  on game_content.results(finished_at, session_id, user_id) where status='completed';

create or replace function public.get_weekly_leaderboard(
  p_kind text default null,
  p_limit int default 20,
  p_offset int default 0
) returns jsonb
language plpgsql security definer set search_path=pg_catalog as $$
declare actor uuid:=auth.uid();
  lim int:=greatest(1, least(50, coalesce(p_limit, 20)));
  off int:=greatest(0, coalesce(p_offset, 0));
  vn_now timestamp:=timezone('Asia/Ho_Chi_Minh', clock_timestamp());
  week_start_vn timestamp:=date_trunc('week', vn_now);
  week_start timestamptz:=week_start_vn at time zone 'Asia/Ho_Chi_Minh';
  week_end timestamptz:=(week_start_vn + interval '7 days') at time zone 'Asia/Ho_Chi_Minh';
  total_players int;
  top_three jsonb;
  rows_json jsonb;
  me_json jsonb;
begin
  if p_kind is not null and p_kind not in ('grammar','dictation','blast','quiz','rain','matching','collocation','sentence') then
    raise invalid_parameter_value;
  end if;

  with totals as (
    select r.user_id,
      sum(r.score)::int as total_score,
      count(*)::int as games_played,
      sum(r.correct)::int as total_correct,
      max(r.finished_at) as last_finished_at
    from game_content.results r
    join game_content.sessions s on s.id=r.session_id
    where r.status='completed'
      and r.finished_at >= week_start
      and r.finished_at < week_end
      and (p_kind is null or s.kind=p_kind)
    group by r.user_id
  ),
  ranked as (
    select t.user_id,
      rank() over (order by t.total_score desc)::int as rank_pos,
      t.total_score,
      t.games_played,
      t.total_correct,
      t.last_finished_at,
      coalesce(nullif(trim(p.display_name),''), 'Người chơi') as display_name,
      p.avatar_path
    from totals t
    left join public.profiles p on p.id=t.user_id
  )
  select
    (select count(*)::int from ranked),
    (select coalesce(jsonb_agg(jsonb_build_object(
      'userId', user_id,
      'rank', rank_pos,
      'displayName', display_name,
      'avatarPath', avatar_path,
      'totalScore', total_score,
      'gamesPlayed', games_played,
      'totalCorrect', total_correct,
      'isMe', user_id = actor
    ) order by rank_pos, total_score desc, user_id),'[]'::jsonb)
     from (select * from ranked order by rank_pos, total_score desc, user_id limit 3) t3),
    (select coalesce(jsonb_agg(jsonb_build_object(
      'userId', user_id,
      'rank', rank_pos,
      'displayName', display_name,
      'avatarPath', avatar_path,
      'totalScore', total_score,
      'gamesPlayed', games_played,
      'totalCorrect', total_correct,
      'isMe', user_id = actor
    ) order by rank_pos, total_score desc, user_id),'[]'::jsonb)
     from (select * from ranked order by rank_pos, total_score desc, user_id limit lim offset off) pg),
    (select jsonb_build_object(
      'userId', m.user_id,
      'rank', m.rank_pos,
      'displayName', m.display_name,
      'avatarPath', m.avatar_path,
      'totalScore', m.total_score,
      'gamesPlayed', m.games_played,
      'totalCorrect', m.total_correct,
      'gapToNextRank', (
        select min(above.total_score - m.total_score)
        from ranked above where above.total_score > m.total_score
      )
    ) from ranked m where m.user_id = actor)
  into total_players, top_three, rows_json, me_json;

  return jsonb_build_object(
    'kind', p_kind,
    'weekStart', week_start,
    'weekEnd', week_end,
    'totalPlayers', coalesce(total_players, 0),
    'topThree', coalesce(top_three, '[]'::jsonb),
    'rows', coalesce(rows_json, '[]'::jsonb),
    'me', me_json
  );
end $$;

revoke all on function game_content.effective_activity(uuid,timestamptz) from public,anon,authenticated,service_role;
revoke all on function public.get_game_invite_pref(),
  public.set_game_invite_pref(text),
  public.heartbeat_game_presence(text,text),
  public.send_game_invitations(uuid),
  public.poll_game_invitations(),
  public.respond_game_invitation(uuid,boolean),
  public.get_game_history(text,text,int,int),
  public.get_weekly_leaderboard(text,int,int) from public,anon,authenticated,service_role;

grant execute on function public.get_game_invite_pref(),
  public.set_game_invite_pref(text),
  public.heartbeat_game_presence(text,text),
  public.send_game_invitations(uuid),
  public.poll_game_invitations(),
  public.respond_game_invitation(uuid,boolean),
  public.get_game_history(text,text,int,int),
  public.get_weekly_leaderboard(text,int,int) to authenticated;
