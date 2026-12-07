-- Run after the game content migration. All fixtures and changes roll back.
begin;
set local plpgsql.check_asserts = on;
insert into auth.users(id) values ('c0000000-0000-4000-8000-000000000001'),('c0000000-0000-4000-8000-000000000002');
insert into public.collections(id,user_id,title) values
 ('cc000000-0000-4000-8000-000000000001','c0000000-0000-4000-8000-000000000001','private collection'),
 ('cc000000-0000-4000-8000-000000000002','c0000000-0000-4000-8000-000000000002','other');
insert into public.topics(id,user_id,collection_id,title) select id,user_id,id,'private topic' from public.collections where id::text like 'cc000000-%';
insert into public.vocabularies(id,user_id,topic_id,word,meaning,example,audio_url) values
 ('ca000000-0000-4000-8000-000000000000','c0000000-0000-4000-8000-000000000001','cc000000-0000-4000-8000-000000000001','secret','private','personal example','https://private.example/audio');
set local role authenticated;
set local request.jwt.claim.sub='c0000000-0000-4000-8000-000000000001';
select public.set_game_contribution('cc000000-0000-4000-8000-000000000001',false,true);
do $$ begin
 assert (select count(*)=1 and not bool_or(shared) from public.preview_game_contribution('cc000000-0000-4000-8000-000000000001'));
 begin perform public.set_game_contribution('cc000000-0000-4000-8000-000000000002',true,true);
 raise exception 'foreign consent accepted'; exception when insufficient_privilege then null; end;
 assert not has_schema_privilege(current_user,'game_content','usage');
end $$;
insert into public.vocabularies(id,user_id,topic_id,word,meaning,note,created_at) values
 ('ca000000-0000-4000-8000-000000000001','c0000000-0000-4000-8000-000000000001','cc000000-0000-4000-8000-000000000001','Invoice','hóa đơn','SECRET NOTE','2000-01-01');
reset role;
select game_content.process_jobs(100);
do $$ begin
 assert (select count(*)=1 from game_content.items where payload->>'word'='Invoice' and state='pending');
 assert not exists (select 1 from game_content.items where payload::text like '%SECRET%' or payload::text like '%secret%');
 assert not exists (select 1 from game_content.eligible where payload->>'word'='Invoice');
end $$;
-- An ordinary learner cannot moderate using editable profile metadata.
set local role authenticated;
set local request.jwt.claims='{"user_metadata":{"game_moderator":true}}';
do $$ begin
 begin perform public.game_moderation_queue(); raise exception 'learner could moderate';
 exception when insufficient_privilege then null; end;
end $$;
set local request.jwt.claims='{"app_metadata":{"game_moderator":true}}';
do $$ declare rec record;
begin
 select * into strict rec from public.game_moderation_queue() where payload->>'word'='Invoice';
 perform public.moderate_game_content(rec.item_id,rec.version,'approve',rec.payload ||
  '{"acceptedAnswers":["invoice","bill"],"collocation":{"stem":"___ an invoice","meaning":"lập hóa đơn","options":["issue","swim","sleep","bake"],"answer":0}}');
 begin perform public.moderate_game_content(rec.item_id,rec.version,'hide'); raise exception 'stale edit accepted';
 exception when raise_exception then if sqlerrm<>'Stale moderation version' then raise; end if; end;
end $$;
set local request.jwt.claim.sub='c0000000-0000-4000-8000-000000000002';
select public.set_game_contribution('cc000000-0000-4000-8000-000000000002',true,true);
insert into public.vocabularies(id,user_id,topic_id,word,meaning,part_of_speech) values
 ('ca000000-0000-4000-8000-000000000002','c0000000-0000-4000-8000-000000000002','cc000000-0000-4000-8000-000000000002','INVOICE','hóa đơn','noun'),
 ('ca000000-0000-4000-8000-000000000003','c0000000-0000-4000-8000-000000000002','cc000000-0000-4000-8000-000000000002','bad','bad','https://private.example/pos');
reset role;
insert into public.toeic_tests(id,name,set_name,year,source,media_folder,total_questions,duration_seconds)
values ('ce000000-0000-4000-8000-000000000001','Test 11','ETS 2030',2030,'ETS','2030/t11',3,180);
insert into public.toeic_questions(id,test_id,part,section,question_number,question_text,options,vocabulary_content,position,explanation_en)
values ('cf000000-0000-4000-8000-000000000001','ce000000-0000-4000-8000-000000000001',5,'reading',101,'The invoice is ____.',
  '{"A":"due","B":"paid","C":"late","D":"lost"}','{"items":[{"word":"invoice","partOfSpeech":"noun","meaningVi":"hóa đơn"},{"word":"missing","meaningVi":""}]}',101,'original explanation');
insert into public.toeic_question_answer_keys(question_id,correct_answer) values ('cf000000-0000-4000-8000-000000000001','A');
insert into public.toeic_passages(id,test_id,part,transcript,audio_path,position) values
 ('cf000000-0000-4000-8000-000000000002','ce000000-0000-4000-8000-000000000001',3,
 'Please pay today. Your invoice is ready.','2030/t11/dialogue.mp3',0);
select game_content.process_jobs(100);
do $$ begin
 assert not exists(select from game_content.eligible where kind='grammar' or payload->>'word'='bad');
 assert (select count(*)=2 from game_content.active_sources where source_type='card');
end $$;
update public.toeic_tests set status='published' where id='ce000000-0000-4000-8000-000000000001';

-- A failed source rolls back its partial output while other sources can progress.
create function pg_temp.fail_link() returns trigger language plpgsql as $$ begin
 if new.source_type='question' then raise exception 'temporary ingestion failure'; end if; return new;
end $$;
create trigger simulated_error before insert on game_content.links for each row execute function pg_temp.fail_link();
select game_content.process_jobs(100);
do $$ begin
 assert exists(select from game_content.jobs where source_type='question' and failures=1 and processed<revision and available_at>clock_timestamp());
 assert not exists(select from game_content.eligible where kind='grammar');
end $$;
drop trigger simulated_error on game_content.links;
update game_content.jobs set available_at=clock_timestamp() where failures>0;
select game_content.process_jobs(100);
select game_content.enqueue('question','cf000000-0000-4000-8000-000000000001');
select game_content.enqueue('question','cf000000-0000-4000-8000-000000000001');
select game_content.process_jobs(100);
do $$ begin
 assert (select count(*)=1 from game_content.eligible where kind='vocabulary');
 assert (select count(*)=3 from game_content.active_sources a join game_content.items i on i.id=a.item_id where i.kind='vocabulary');
 assert (select count(*)=1 from game_content.eligible where kind='grammar' and payload->>'answer'='0' and test_ids=array['ce000000-0000-4000-8000-000000000001'::uuid]);
 assert (select count(*)=1 from game_content.eligible where kind='collocation');
 assert not exists(select from game_content.eligible where kind in ('sentence','dictation'));
end $$;
create temporary table grammar_original as select item_id,version from game_content.eligible where kind='grammar';
update public.toeic_questions set explanation_en='updated explanation' where id='cf000000-0000-4000-8000-000000000001';
select game_content.process_jobs(100);
do $$ begin assert (select payload->>'explanation'='updated explanation' from game_content.eligible where kind='grammar'); end $$;

do $$ begin
 assert exists(select from game_content.eligible e join grammar_original o using(item_id) where e.version>o.version);
end $$;
set local role authenticated;
do $$ declare rec record; begin
 select * into strict rec from public.game_moderation_queue('approved') where kind='grammar';
 perform public.moderate_game_content(rec.item_id,rec.version,'hide');
end $$;
reset role;
update public.toeic_questions set explanation_en='second correction' where id='cf000000-0000-4000-8000-000000000001';
select game_content.process_jobs(100);
do $$ begin assert not exists(select from game_content.eligible where kind='grammar'); end $$;
set local role authenticated;
do $$ declare rec record; begin
 select * into strict rec from public.game_moderation_queue('hidden') where kind='grammar';
 perform public.moderate_game_content(rec.item_id,rec.version,'approve');
end $$;
reset role;
set local role authenticated;
do $$ declare rec record;
begin
 select * into strict rec from public.game_moderation_queue() where kind='sentence' and payload->>'text'='Please pay today.';
 perform public.moderate_game_content(rec.item_id,rec.version,'approve','{"chunks":["Please","pay","today."],"orders":[[0,1,2]]}');
 select * into strict rec from public.game_moderation_queue() where kind='dictation' and payload->>'transcript'='Please pay today.';
 begin
   perform public.moderate_game_content(rec.item_id,rec.version,'approve','{"standalone":true}'); raise exception 'unchecked recording accepted';
 exception when raise_exception then if sqlerrm<>'Segment bounds required' then raise; end if; end;
 perform public.moderate_game_content(rec.item_id,rec.version,'approve','{"start":0.5,"end":2.1,"variants":["Please pay today"]}');
end $$;
reset role;
create temporary table frozen as select * from game_content.eligible;
do $$ begin
 assert (select count(*)=5 from frozen);
 assert exists(select from frozen where kind='dictation' and payload->>'audioPath'='2030/t11/dialogue.mp3' and payload->>'end'='2.1');
end $$;
update public.toeic_tests set status='archived' where id='ce000000-0000-4000-8000-000000000001';
do $$ begin
 assert not exists(select from game_content.eligible where kind in ('grammar','sentence','dictation'));
 assert exists(select from game_content.eligible where kind='vocabulary' and cardinality(test_ids)=0);
 assert (select count(*)=5 from frozen);
end $$;
set local role authenticated;
select public.set_game_contribution('cc000000-0000-4000-8000-000000000002',false,false);
reset role;
do $$ begin assert (select count(*)=1 from game_content.active_sources where source_type='card'); end $$;

-- A source edit hides the previous word before the worker runs and creates a pending new meaning.
set local role authenticated;
set local request.jwt.claim.sub='c0000000-0000-4000-8000-000000000001';
update public.vocabularies set meaning='revised meaning' where id='ca000000-0000-4000-8000-000000000001';
reset role;
do $$ begin assert not exists(select from game_content.eligible); end $$;
select game_content.process_jobs(100);
set local role authenticated;
do $$ declare rec record;
begin
 select * into strict rec from public.game_moderation_queue() where payload->>'meaning'='revised meaning';
 perform public.moderate_game_content(rec.item_id,rec.version,'reject');
end $$;
reset role;
do $$ begin assert not exists(select from game_content.eligible); end $$;
set local role authenticated;
insert into public.vocabularies(id,user_id,topic_id,word,meaning) values
 ('ca000000-0000-4000-8000-000000000004','c0000000-0000-4000-8000-000000000001','cc000000-0000-4000-8000-000000000001','invoice','a bill'),
 ('ca000000-0000-4000-8000-000000000005','c0000000-0000-4000-8000-000000000001','cc000000-0000-4000-8000-000000000001','invoice','the bill');
reset role;
select game_content.process_jobs(100);
set local role authenticated;
do $$ declare target record; src record;
begin
 select * into strict target from public.game_moderation_queue() where payload->>'meaning'='a bill';
 select * into strict src from public.game_moderation_queue() where payload->>'meaning'='the bill';
 perform public.moderate_game_content(target.item_id,target.version,'approve');
 perform public.moderate_game_content(src.item_id,src.version,'merge',null,target.item_id);
 perform public.report_game_content(target.item_id,'translation problem');
 select * into strict target from public.game_moderation_queue('reported') where item_id=target.item_id;
 assert target.source_count=2 and target.reports='["translation problem"]'::jsonb;
 perform public.moderate_game_content(target.item_id,target.version,'hide');
end $$;
reset role;
do $$ begin
 assert not exists(select from game_content.eligible);
 assert (select count(*)=5 from frozen);
end $$;
-- Historic cards enter only when explicitly selected. A missed job is recreated by reconciliation.
set local role authenticated;
select public.set_game_contribution('cc000000-0000-4000-8000-000000000001',true,false);
reset role;
delete from game_content.jobs where source_id='ca000000-0000-4000-8000-000000000000';
select game_content.reconcile_sources();
select game_content.process_jobs(100);
do $$ begin assert exists(select from game_content.items i join game_content.active_sources a on a.item_id=i.id where i.payload->>'word'='secret' and i.state='pending'); end $$;
set local role authenticated;
select public.set_game_contribution('cc000000-0000-4000-8000-000000000001',false,false);
reset role;
do $$ begin assert not exists(select from game_content.active_sources where source_type='card'); end $$;
set local role anon;
do $$ begin
 assert not has_schema_privilege(current_user,'game_content','usage');
 assert not has_function_privilege(current_user,'public.game_moderation_queue(text,int,int)','execute');
 assert not has_function_privilege(current_user,'public.preview_game_contribution(uuid,int,int)','execute');
end $$;
reset role;
set local role service_role;
select * from game_content.eligible;
rollback;
