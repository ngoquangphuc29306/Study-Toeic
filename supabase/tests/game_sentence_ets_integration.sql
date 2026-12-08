-- Real ETS pools, real round builder and grading; all sessions/users roll back.
begin;
set local plpgsql.check_asserts=on;
insert into auth.users(id) values('aa000000-0000-4000-8000-000000000009');
select set_config('request.jwt.claims','{"sub":"aa000000-0000-4000-8000-000000000009","role":"authenticated"}',true);
do $$ declare t record; sid uuid; second_id uuid; n int; tested int:=0; snapshot jsonb; begin
  for t in select id from public.toeic_tests where source='ETS' and status='published' and year in(2023,2024,2026) loop
    assert public.game_sentence_ready(t.id)>=24,'ETS test still missing 24 sentence puzzles';
    foreach n in array array[6,12,18,24] loop
      sid:=public.start_game_solo('sentence',jsonb_build_object('type','test','id',t.id),n,gen_random_uuid());
      assert (select count(*)=n from game_content.rounds where session_id=sid);
      assert (select bool_and(jsonb_array_length(prompt->'chunks') between 3 and 12)
        and bool_and(not(prompt ?| array['orders','answer','answer_key'])) from game_content.rounds where session_id=sid);
      snapshot:=public.get_game_state(sid);
      assert snapshot->'current'->'prompt' ? 'chunks';
      assert not(snapshot->'current' ? 'answerKey');
    end loop;
    second_id:=public.start_game_solo('sentence',jsonb_build_object('type','test','id',t.id),24,gen_random_uuid());
    assert (select jsonb_agg(prompt order by round_no) from game_content.rounds where session_id=sid)
      is distinct from (select jsonb_agg(prompt order by round_no) from game_content.rounds where session_id=second_id),'randomization repeated';
    tested:=tested+1;
  end loop;
  assert tested=30,'expected all 30 ETS tests';
end $$;
rollback;
