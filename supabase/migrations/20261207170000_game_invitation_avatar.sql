-- Add inviterAvatarPath to poll_game_invitations so the invite toast can show
-- the inviter's real avatar instead of just initials (mirrors how
-- project_lobby/get_weekly_leaderboard already expose avatarPath).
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
      'inviterAvatarPath', pr.avatar_path,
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

revoke all on function public.poll_game_invitations() from public,anon,authenticated,service_role;
grant execute on function public.poll_game_invitations() to authenticated;
