-- Run after the Game migrations on an isolated database. Fixtures roll back.
begin;
set local plpgsql.check_asserts=on;
insert into auth.users(id) values
  ('a1000000-0000-4000-8000-000000000001'),('a1000000-0000-4000-8000-000000000002'),('a1000000-0000-4000-8000-000000000003');
insert into public.toeic_tests(id,name,set_name,year,source,media_folder,total_questions,duration_seconds)
  values('a2000000-0000-4000-8000-000000000001','Test 1','ETS 2035',2035,'ETS','2035/t1',1,180);
insert into public.toeic_questions(id,test_id,part,section,question_number,question_text,options,vocabulary_content,position,explanation_en)
  select 'a3000000-0000-4000-8000-000000000001','a2000000-0000-4000-8000-000000000001',5,'reading',101,'The invoice is ____.','{"A":"due","B":"paid","C":"late","D":"lost"}',
    jsonb_build_object('items',jsonb_agg(jsonb_build_object('word','item '||n,'meaningVi','nghĩa '||n,'partOfSpeech','noun'))),101,'review only'
    from generate_series(1,24) n;
insert into public.toeic_question_answer_keys(question_id,correct_answer) values('a3000000-0000-4000-8000-000000000001','A');
update public.toeic_tests set status='published' where id='a2000000-0000-4000-8000-000000000001';
select game_content.process_jobs(100);
-- Member IDs and settings are fixed by the authenticated caller or the trusted lobby.
set local role authenticated;
set local request.jwt.claim.sub='a1000000-0000-4000-8000-000000000001';
do $$ declare sid uuid; req uuid:=gen_random_uuid(); alt uuid;
begin
  assert not has_function_privilege('anon','public.get_game_state(uuid)','execute');
  assert not has_schema_privilege(current_user,'game_content','usage');
  assert not has_function_privilege(current_user,'public.start_game_multiplayer(text,text,int,uuid[],uuid)','execute');
  begin perform game_content.expire_sessions(1); raise exception 'learner invoked sweep'; exception when insufficient_privilege then null; end;
  sid:=public.start_game_solo('quiz','{"type":"shared"}',10,req);
  assert sid=public.start_game_solo('quiz','{"type":"shared"}',10,req);
  begin perform public.start_game_solo('quiz','{"type":"shared"}',20,req);
    raise exception 'request reused with different settings'; exception when invalid_parameter_value then null; end;
  alt:=public.start_game_solo('quiz','{"type":"shared"}',10,gen_random_uuid());
  assert sid<>alt;
  perform set_config('game_test.solo',sid::text,true);
  perform set_config('game_test.rematch',alt::text,true);
end $$;
set local role service_role;
do $$ declare ids uuid[]:='{a1000000-0000-4000-8000-000000000001,a1000000-0000-4000-8000-000000000002}';
  sid uuid; req uuid:=gen_random_uuid();
begin
  sid:=public.start_game_multiplayer('quiz','quick',10,ids,req);
  assert sid=public.start_game_multiplayer('quiz','quick',10,array[ids[2],ids[1]],req);
  perform set_config('game_test.multi',sid::text,true);
  begin perform public.start_game_multiplayer('quiz','friends',1,ids,gen_random_uuid());
    raise exception 'short multiplayer accepted'; exception when invalid_parameter_value then null; end;
  begin perform public.start_game_multiplayer('quiz','friends',10,array[ids[1],ids[1]],gen_random_uuid());
    raise exception 'duplicate member'; exception when invalid_parameter_value then null; end;
end $$;
reset role;
do $$ declare sid uuid:=current_setting('game_test.solo')::uuid;
begin
  assert (select count(distinct seed)=2 from game_content.sessions where id in(sid,current_setting('game_test.rematch')::uuid));
  assert (select count(*)=10 from game_content.rounds where session_id=sid);
end $$;

-- Acyclic two-member turn, per-player answer data, idempotent lock, and outsiders.
set local role authenticated;
do $$ declare sid uuid:=current_setting('game_test.multi')::uuid; state jsonb; receipt jsonb;
begin
  state:=public.get_game_state(sid);
  assert state->'review'='[]' and state->'current'->'prompt' ? 'options';
  assert not (state::text ~* 'source_ids|answerKey|seed|accuracy|points');
  perform set_config('game_test.prompt',(state#>'{current,prompt}')::text,true);
  begin perform public.submit_game_answer(sid,1,'5'); raise exception 'invalid option'; exception when invalid_parameter_value then null; end;
  receipt:=public.submit_game_answer(sid,1,'0');
  assert receipt=public.submit_game_answer(sid,1,'1');
  assert receipt='{"round":1,"revision":1,"finalized":true}';
  assert public.get_game_state(sid)#>'{current,answer}'='0';
  perform set_config('request.jwt.claim.sub','a1000000-0000-4000-8000-000000000003',true);
  begin perform public.get_game_state(sid); raise exception 'nonmember state'; exception when insufficient_privilege then null; end;
  begin perform public.submit_game_answer(sid,1,'0'); raise exception 'nonmember submission'; exception when insufficient_privilege then null; end;
  begin perform public.leave_game_session(sid); raise exception 'nonmember leave'; exception when insufficient_privilege then null; end;
  perform set_config('request.jwt.claim.sub','a1000000-0000-4000-8000-000000000002',true);
  state:=public.get_game_state(sid);
  assert state#>'{current,prompt}'=current_setting('game_test.prompt')::jsonb;
  assert state#>'{current,answer}'='null' and state->'review'='[]';
  perform public.submit_game_answer(sid,1,'1');
  state:=public.get_game_state(sid);
  assert state->>'round'='2' and jsonb_array_length(state->'review')=1;
  assert state#>'{review,0,answer}'='1' and state#>'{review,0}' ? 'answerKey';
  perform public.leave_game_session(sid);
  perform public.leave_game_session(sid);
  assert public.get_game_state(sid)->'current'='null';
  perform set_config('request.jwt.claim.sub','a1000000-0000-4000-8000-000000000001',true);
  state:=public.get_game_state(sid);
  assert state#>'{review,0,answer}'='0' and state->>'round'='2';
  for i in 2..10 loop perform public.submit_game_answer(sid,i,'0'); end loop;
  assert public.get_game_state(sid)#>>'{result,status}'='completed';
  perform set_config('request.jwt.claim.sub','a1000000-0000-4000-8000-000000000002',true);
  state:=public.get_game_state(sid);
  assert state#>>'{result,status}'='abandoned' and jsonb_array_length(state->'review')=1;
end $$;
reset role;
-- Use the server deadline to place submissions at the midpoint without sleeping 75 seconds.
do $$ declare sid uuid:=current_setting('game_test.solo')::uuid; k jsonb; state jsonb;
begin
  perform set_config('request.jwt.claim.sub','a1000000-0000-4000-8000-000000000001',true);
  for i in 1..10 loop
    select answer_key into strict k from game_content.rounds where session_id=sid and round_no=i;
    update game_content.sessions set deadline=clock_timestamp()+interval '7.5 seconds' where id=sid;
    perform public.submit_game_answer(sid,i,case when i<=8 then k else to_jsonb((k::int+1)%4) end);
  end loop;
  state:=public.get_game_state(sid);
  assert state#>'{result,score}'='760' and state#>'{result,correct}'='8';
  assert (select count(*)=1 from game_content.results where session_id=sid);
end $$;

-- Newer matching drafts win; a timed-out partial board gets its fraction with zero speed bonus.
do $$ declare sid uuid; key jsonb; draft jsonb; state jsonb;
begin
  sid:=public.start_game_solo('matching','{"type":"shared"}',5,gen_random_uuid());
  select answer_key into strict key from game_content.rounds where session_id=sid and round_no=1;
  draft:=jsonb_build_array(key->0,key->1,null,null);
  perform public.submit_game_answer(sid,1,draft,3);
  assert public.submit_game_answer(sid,1,'[null,null,null,null]',2)->>'revision'='3';
  assert public.get_game_state(sid)#>'{current,answer}'=draft;
  update game_content.sessions set deadline=clock_timestamp()-interval '1 second' where id=sid;
  assert public.submit_game_answer(sid,1,key,4)->>'status'='closed';
  state:=public.get_game_state(sid);
  assert state#>'{review,0,accuracy}'='0.5' and state#>'{review,0,points}'='90' and state->>'round'='2';
  select answer_key into strict key from game_content.rounds where session_id=sid and round_no=2;
  perform public.submit_game_answer(sid,2,key,1);
  assert public.get_game_state(sid)->>'round'='3';
end $$;

-- The sweeper catches up multiple missed deadlines. Online inactivity scores zero. Reopening after the end cannot resurrect a disconnect.
do $$ declare sid uuid; absent uuid:=current_setting('game_test.rematch')::uuid; cutoff timestamptz:=clock_timestamp()-interval '5 seconds';
begin
  sid:=public.start_game_solo('quiz','{"type":"shared"}',10,gen_random_uuid());
  update game_content.sessions set deadline=cutoff-9*interval '15 seconds' where id in (sid,absent);
  update game_content.members set last_seen=cutoff-interval '3 seconds' where session_id=sid;
  update game_content.members set last_seen=cutoff-interval '11 seconds' where session_id=absent;
  perform game_content.expire_sessions(100);
  perform game_content.expire_sessions(100);
  assert public.get_game_state(sid)#>'{result}'='{"status":"completed","score":0,"correct":0}';
  assert public.get_game_state(absent)#>>'{result,status}'='abandoned';
  assert (select count(*)=2 and bool_and(finished_at=cutoff) from game_content.results where session_id in(sid,absent));
end $$;

-- Explanation is frozen before source edits and revealed only after closure.
do $$ declare sid uuid; state jsonb;
begin
  sid:=public.start_game_solo('grammar','{"type":"test","id":"a2000000-0000-4000-8000-000000000001"}',1,gen_random_uuid());
  assert public.get_game_state(sid)::text not like '%review only%';
  update public.toeic_questions set explanation_en='new explanation' where id='a3000000-0000-4000-8000-000000000001';
  perform game_content.process_jobs(100);
  perform public.submit_game_answer(sid,1,'1');
  state:=public.get_game_state(sid);
  assert state#>>'{review,0,explanation}'='review only';
end $$;
-- Collection prompts, frozen answers and later reviews belong only to the owner.
insert into public.collections(id,user_id,title) values('ac000000-0000-4000-8000-000000000001','a1000000-0000-4000-8000-000000000001','private');
insert into public.topics(id,collection_id,user_id,title)
  select id,id,user_id,'private' from public.collections where id='ac000000-0000-4000-8000-000000000001';
insert into public.vocabularies(user_id,topic_id,word,meaning,note)
  select 'a1000000-0000-4000-8000-000000000001','ac000000-0000-4000-8000-000000000001','private term','private meaning','SECRET NOTE';
set local role authenticated;
set local request.jwt.claim.sub='a1000000-0000-4000-8000-000000000001';
do $$ declare sid uuid; scope jsonb:='{"type":"collection","id":"ac000000-0000-4000-8000-000000000001"}'; state jsonb;
begin
  sid:=public.start_game_solo('rain',scope,1,gen_random_uuid());
  assert public.get_game_state(sid)::text not like '%private term%';
  perform public.submit_game_answer(sid,1,'"private term"');
  state:=public.get_game_state(sid);
  assert state#>'{result,correct}'='1' and state::text not like '%SECRET NOTE%';
  perform set_config('request.jwt.claim.sub','a1000000-0000-4000-8000-000000000002',true);
  begin perform public.get_game_state(sid); raise exception 'foreign private review'; exception when insufficient_privilege then null; end;
  begin perform public.start_game_solo('rain',scope,1,gen_random_uuid());
    raise exception 'foreign collection start'; exception when insufficient_privilege then null; end;
end $$;
reset role;
-- Takedown removes all old text, including the learner's answer, even after a later approval.
do $$ declare sid uuid:=current_setting('game_test.multi')::uuid; x uuid; state jsonb;
begin
  perform set_config('request.jwt.claim.sub','a1000000-0000-4000-8000-000000000002',true);
  select source_ids[1] into strict x from game_content.rounds where session_id=sid and round_no=1;
  update game_content.items set state='hidden' where id=x;
  update game_content.items set state='approved' where id=x;
  state:=public.get_game_state(sid);
  assert state#>'{review,0,hidden}'='true' and not (state#>'{review,0}' ?| array['prompt','answer','answerKey','explanation']);
  assert (select count(*)=2 from game_content.results where session_id=sid);
end $$;

-- Removing a merged family's content still redacts its old aliases after another merge flattens the family.
do $$ declare sid uuid:=current_setting('game_test.multi')::uuid; x uuid; target uuid; successor uuid; state jsonb;
begin
  select source_ids[1] into strict x from game_content.rounds where session_id=sid and round_no=2;
  select id into strict target from game_content.items where kind='vocabulary' and id<>x order by id limit 1;
  select id into strict successor from game_content.items where kind='vocabulary' and id not in(x,target) order by id limit 1;
  update game_content.items set state='merged',merged_into=target where id=x;
  update game_content.items set state='hidden' where id=target;
  update game_content.items set state='approved' where id=target;
  update game_content.items set state='merged',merged_into=successor where id=target or merged_into=target;
  assert (select last_hidden_at is not null from game_content.items where id=x);
  perform set_config('request.jwt.claim.sub','a1000000-0000-4000-8000-000000000001',true);
  state:=public.get_game_state(sid);
  assert state#>'{review,1,hidden}'='true';
end $$;
rollback;
