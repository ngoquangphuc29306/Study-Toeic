-- Integration check against real published ETS content; no learner history persists.
begin;
set local plpgsql.check_asserts=on;
insert into auth.users(id) values('da000000-0000-4000-8000-000000000009');
select set_config('request.jwt.claims','{"sub":"da000000-0000-4000-8000-000000000009","role":"authenticated"}',true);
do $$ declare t record; sid uuid; snapshot jsonb; tested int:=0; n int; begin
  for t in select id from public.toeic_tests where source='ETS' and status='published' and year in(2023,2024,2026) loop
    sid:=public.start_game_solo('dictation',jsonb_build_object('type','test','id',t.id),5,gen_random_uuid());
    assert (select count(*)=5 from game_content.rounds where session_id=sid);
    assert (select bool_and(prompt ?& array['audioPath','start','end','wordLengths'])
      and bool_and((prompt->>'end')::numeric>(prompt->>'start')::numeric)
      and bool_and(not(prompt ?| array['transcript','answer','answer_key']))
      from game_content.rounds where session_id=sid);
    snapshot:=public.get_game_state(sid);
    assert snapshot->'current'->'prompt' ? 'audioPath';
    assert not(snapshot->'current' ? 'answerKey');
    tested:=tested+1;
  end loop;
  assert tested=30,'Expected all 30 ETS tests to create playable 5-round dictation sessions';
  foreach n in array array[5,10,15,20] loop
    sid:=public.start_game_solo('dictation','{"type":"shared"}',n,gen_random_uuid());
    assert (select count(*)=n from game_content.rounds where session_id=sid),'Shared length failed';
  end loop;
end $$;
select 'ETS dictation sessions: 30/30 passed' result;
rollback;
