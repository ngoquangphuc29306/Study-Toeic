begin;
set local plpgsql.check_asserts=on;
insert into public.toeic_tests(id,name,set_name,year,source,media_folder,total_questions,duration_seconds,status)
values('da000000-0000-4000-8000-000000000001','Alignment fixture','ETS 2099',2099,'ETS','2099/t1',1,120,'published');
insert into game_content.jobs(source_type,source_id,processed) values('question','da000000-0000-4000-8000-000000000002',1);
insert into game_content.items(id,identity_hash,kind,state,raw,payload)
values('da000000-0000-4000-8000-000000000003',sha256(convert_to('alignment-fixture','UTF8')),'dictation','pending',
 '{"transcript":"Where is the meeting?","audioPath":"2099/t1/1.mp3","testId":"da000000-0000-4000-8000-000000000001","wholeSource":false}', '{}');
insert into game_content.links(source_type,source_id,item_id,test_id)
values('question','da000000-0000-4000-8000-000000000002','da000000-0000-4000-8000-000000000003','da000000-0000-4000-8000-000000000001');
do $$ declare result jsonb; begin
  assert not has_function_privilege('authenticated','public.game_dictation_alignment_work(uuid,int)','execute');
  assert not has_function_privilege('anon','public.game_dictation_alignment_finish(uuid,bigint,numeric,numeric)','execute');
  result:=public.game_dictation_alignment_work('da000000-0000-4000-8000-000000000001',5);
  assert (result->>'ready')::int=0 and jsonb_array_length(result->'candidates')=1;
  assert jsonb_array_length(public.game_dictation_alignment_work('da000000-0000-4000-8000-000000000001',5)->'candidates')=0,'duplicate worker lease';
  assert not public.game_dictation_alignment_finish('da000000-0000-4000-8000-000000000003',9,1,3),'stale write accepted';
  assert public.game_dictation_alignment_finish('da000000-0000-4000-8000-000000000003',1,1,3);
  assert (public.game_dictation_alignment_work('da000000-0000-4000-8000-000000000001',5)->>'ready')::int=1;
  assert not public.game_dictation_alignment_finish('da000000-0000-4000-8000-000000000003',1,1,3),'duplicate approval';
  update game_content.items set state='hidden' where id='da000000-0000-4000-8000-000000000003';
  assert (public.game_dictation_alignment_work('da000000-0000-4000-8000-000000000001',5)->>'ready')::int=0;
  assert not public.game_dictation_alignment_finish('da000000-0000-4000-8000-000000000003',3,1,3),'hidden item reinstated';
end $$;
-- A newly imported/published question joins the existing sync queue automatically.
insert into public.toeic_questions(id,test_id,part,section,question_number,question_text,options,audio_path,position)
values('da000000-0000-4000-8000-000000000004','da000000-0000-4000-8000-000000000001',2,'listening',7,
 'Please send the invoice today.','{"A":"Yes","B":"No","C":"Later","D":null}','2099/t1/7.mp3',0);
select game_content.process_jobs(1000);
do $$ declare r jsonb; iid uuid; begin
  r:=public.game_dictation_alignment_work('da000000-0000-4000-8000-000000000001',5);
  assert jsonb_array_length(r->'candidates')=1,'new ETS question not queued';
  iid:=(r->'candidates'->0->>'id')::uuid;
  assert (select count(*)=1 from public.game_dictation_alignment_related(iid));
  assert public.game_dictation_alignment_save_batch(jsonb_build_array(jsonb_build_object(
    'id',iid,'version',1,'start',2,'end',4)))=1;
  perform game_content.link_item('question','da000000-0000-4000-8000-000000000004',
    'da000000-0000-4000-8000-000000000001','dictation','"duplicate recording"',
    '{"transcript":"Please send the invoice today.","audioPath":"2099/t1/other.mp3","start":1,"end":3}',true);
  assert public.game_dictation_alignment_ready('da000000-0000-4000-8000-000000000001')=1,'duplicate transcript inflated ready count';
  perform public.game_dictation_audio_cache('2099/t1/7.mp3','v1','{"duration":5,"words":[]}'::jsonb);
  assert public.game_dictation_audio_cache('2099/t1/7.mp3','v1') is not null;
  assert public.game_dictation_audio_cache('2099/t1/7.mp3','v2') is null,'stale audio cache reused';
  assert not has_function_privilege('authenticated','public.game_dictation_audio_cache(text,text,jsonb)','execute');
end $$;
rollback;
