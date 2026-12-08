begin;
set local plpgsql.check_asserts=on;
insert into public.toeic_tests(id,name,set_name,year,source,media_folder,total_questions,duration_seconds)
values('aa000000-0000-4000-8000-000000000001','Test new','ETS 2035',2035,'ETS','2035/new',1,180);
insert into public.toeic_questions(id,test_id,part,section,question_number,question_text,options,position)
values('aa000000-0000-4000-8000-000000000002','aa000000-0000-4000-8000-000000000001',5,'reading',101,
  'The warehouse manager checked the monthly inventory.', '{"A":"one","B":"two","C":"three","D":"four"}',101);
update public.toeic_tests set status='published' where id='aa000000-0000-4000-8000-000000000001';
do $$ declare work jsonb; item jsonb; result int; tid uuid:='aa000000-0000-4000-8000-000000000001';
begin
  assert not has_function_privilege('authenticated','public.game_sentence_work(uuid,int)','execute');
  assert not has_function_privilege('anon','public.game_sentence_save(jsonb,uuid)','execute');
  perform game_content.process_jobs(100);
  assert public.game_sentence_next_test()=tid,'newly published ETS pool not selected for background preparation';
  work:=public.game_sentence_work(tid,6);
  assert (work->>'ready')::int=0 and jsonb_array_length(work->'candidates')=1,'new ETS source not discovered automatically';
  item:=work->'candidates'->0;
  assert jsonb_array_length(public.game_sentence_work(tid,6)->'candidates')=0,'duplicate lease';
  result:=public.game_sentence_save(jsonb_build_array(item||jsonb_build_object('version',-1,'payload',
    '{"chunks":["The warehouse manager","checked","the monthly inventory."],"orders":[[0,1,2]]}'::jsonb)),tid);
  assert result=0,'stale version accepted';
  begin
    perform public.game_sentence_save(jsonb_build_array(item||jsonb_build_object('payload',
      '{"chunks":["Invented source","checked","the monthly inventory."],"orders":[[0,1,2]]}'::jsonb)),tid);
    raise exception 'invented source accepted';
  exception when raise_exception then
    if sqlerrm='invented source accepted' then raise; end if;
  end;
  result:=public.game_sentence_save(jsonb_build_array(item||jsonb_build_object('payload',
    '{"chunks":["The warehouse manager","checked","the monthly inventory."],"orders":[[0,1,2]]}'::jsonb)),tid);
  assert result=1,'prepared source not playable';
  update game_content.items set state='hidden' where id=(item->>'id')::uuid;
  perform public.game_sentence_save(jsonb_build_array(item),tid);
  assert public.game_sentence_ready(tid)=0,'hidden item resurrected';
  update public.toeic_tests set status='archived' where id=tid;
  assert public.game_sentence_ready(tid)=0,'withdrawn source playable';
end $$;
rollback;
