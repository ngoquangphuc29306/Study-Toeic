-- get_game_state must return the session's source scope so the client can
-- restart "Play Again" with the same source without relying on client-side
-- storage, which is lost across tabs, browsers and private sessions.
create or replace function public.get_game_state(p_session uuid) returns jsonb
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
  return jsonb_build_object('id',s.id,'kind',s.kind,'mode',s.mode,'scope',s.scope,'length',s.length,'round',s.current_round,
    'serverTime',t,'deadline',s.deadline,'finishedAt',s.finished_at,'left',not playing,'current',current_prompt,
    'review',review,'result',result);
end $$;

revoke all on function public.get_game_state(uuid) from public,anon,authenticated,service_role;
grant execute on function public.get_game_state(uuid) to authenticated;

comment on function public.get_game_state(uuid) is 'Member reconnect and heartbeat. Poll every 3 seconds while playing. Only closed rounds reveal answers. A 10-second lease at the final deadline distinguishes a present idle player from a disconnect. Returns the session''s source scope so clients can replay with the same source.';
