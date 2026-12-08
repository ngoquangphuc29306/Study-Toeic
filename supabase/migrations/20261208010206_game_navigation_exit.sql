create or replace function public.leave_lobby(p_lobby uuid) returns void
language plpgsql security definer set search_path=pg_catalog as $$
declare actor uuid:=auth.uid(); l game_content.lobbies; cnt int; next_host uuid; t timestamptz:=clock_timestamp();
begin
  if actor is null then raise insufficient_privilege; end if;
  select * into l from game_content.lobbies where id=p_lobby for update;
  if not found or l.status='closed' then return; end if;
  if l.status='started' then
    if l.session_id is not null then perform public.leave_game_session(l.session_id); end if;
    return;
  end if;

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
