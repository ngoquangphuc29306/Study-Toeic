-- Run with ON_ERROR_STOP after content and rounds. All source fixtures roll back.
begin;
set local plpgsql.check_asserts=on;
insert into auth.users(id) values ('e0000000-0000-4000-8000-000000000001'),('e0000000-0000-4000-8000-000000000002');
insert into public.toeic_tests(id,name,set_name,year,source,media_folder,total_questions,duration_seconds,status)
values ('e0000000-0000-4000-8000-000000000003','Test 1','ETS 2033',2033,'ETS','2033/t01',1,180,'published');
insert into public.collections(id,user_id,title) values
 ('e0000000-0000-4000-8000-000000000004','e0000000-0000-4000-8000-000000000001','private');
insert into public.topics(id,user_id,collection_id,title) values
 ('e0000000-0000-4000-8000-000000000005','e0000000-0000-4000-8000-000000000001','e0000000-0000-4000-8000-000000000004','private');
insert into public.vocabularies(user_id,topic_id,word,meaning,part_of_speech,note,collocations)
select 'e0000000-0000-4000-8000-000000000001','e0000000-0000-4000-8000-000000000005',
  'Word '||n,'Meaning '||n,'noun','secret note','unreviewed free text' from generate_series(1,4)n;

create function pg_temp.add_item(k text,p jsonb,s text) returns void language plpgsql as $$
declare sid uuid:=md5(k||s)::uuid; tid uuid:='e0000000-0000-4000-8000-000000000003';
begin
  insert into game_content.jobs(source_type,source_id,processed) values('question',sid,1);
  insert into game_content.items(id,identity_hash,kind,raw,payload,state)
    values(sid,sha256(convert_to(k||s,'UTF8')),k,p,p,'approved');
  insert into game_content.links(source_type,source_id,item_id,test_id) values('question',sid,sid,tid);
end $$;

do $$ declare body jsonb; begin
 for i in 1..32 loop
   body:=jsonb_build_object('word','Word '||i,'meaning','Meaning '||i,'partOfSpeech','noun',
      'acceptedAnswers',jsonb_build_array('Variant '||i),
      'collocation',jsonb_build_object('stem','___ phrase '||i,'meaning','Phrase '||i,
      'options',jsonb_build_array('c'||i,'x','y','z'),'answer',0));
   perform pg_temp.add_item('vocabulary',body,i::text);
   perform pg_temp.add_item('grammar',jsonb_build_object('stem','Use ___ in '||i,'options','["x","grammar-key","y","z"]'::jsonb,
     'answer',1,'explanation','secret explanation'),i::text);
   perform pg_temp.add_item('sentence',jsonb_build_object('chunks',jsonb_build_array('We','say','say',i::text),
     'orders','[[0,1,2,3],[3,0,1,2]]'::jsonb),i::text);
   perform pg_temp.add_item('dictation',jsonb_build_object('audioPath','clip-'||i||'.mp3','testId','e0000000-0000-4000-8000-000000000003',
     'start',1,'end',2,'transcript','We listen to '||i||'.','variants',jsonb_build_array('We listen '||i)),i::text);
 end loop;
end $$;

create function pg_temp.rounds(k text,n int,seed int,scope jsonb default '{"type":"shared"}')
returns table(prompt jsonb,answer_key jsonb,source_ids uuid[]) language sql as $$
 select * from game_content.build_rounds(k,scope,n,md5(seed::text)::uuid,'e0000000-0000-4000-8000-000000000001')
$$;

do $$
declare k text; n int; run jsonb; replay jsonb; other jsonb; r record; b jsonb; answer text; correct jsonb; order_key jsonb;
begin
 foreach k in array array['grammar','collocation','dictation','rain','blast','quiz','matching','sentence'] loop
   n:=case k when 'matching' then 5 when 'dictation' then 5 when 'sentence' then 6 else 10 end;
   select jsonb_agg(to_jsonb(t) order by ord) into run from pg_temp.rounds(k,n,77) with ordinality t(prompt,answer_key,source_ids,ord);
   select jsonb_agg(to_jsonb(t) order by ord) into replay from pg_temp.rounds(k,n,77) with ordinality t(prompt,answer_key,source_ids,ord);
   select jsonb_agg(to_jsonb(t) order by ord) into other from pg_temp.rounds(k,n,85) with ordinality t(prompt,answer_key,source_ids,ord);
   assert jsonb_array_length(run)=n and run=replay and run<>other,k||' seed/count';
   assert (select count(distinct t.source_ids[1])=n from pg_temp.rounds(k,n,77)t),k||' duplicate target';
   if k='matching' then
     assert (select count(distinct id)=n*4 from pg_temp.rounds(k,n,77)t cross join unnest(t.source_ids) id);
   end if;
   if k in ('blast','quiz','grammar','collocation') then
     assert (select count(distinct t.answer_key)>=2 from pg_temp.rounds(k,n,77)t),k||' fixed key';
   end if;
   for r in select * from pg_temp.rounds(k,n,77) loop
     assert not r.prompt ?| array['answer','answer_key','acceptedAnswers','transcript','variants','orders','source_ids','explanation'];
     select e.payload into strict b from game_content.eligible e where e.item_id=r.source_ids[1];
     if k in ('blast','quiz','grammar','collocation') then
       answer:=r.prompt->'options'->>(r.answer_key::int);
       assert (select count(distinct v)=4 from jsonb_array_elements_text(r.prompt->'options')v);
       assert answer=case k when 'blast' then b->>'word' when 'quiz' then b->>'meaning' else b->'options'->>((b->>'answer')::int) end;
     elsif k='matching' then
       for i in 0..3 loop
         select e.payload into strict b from game_content.eligible e where e.item_id=r.source_ids[i+1];
         assert r.prompt->'left'->>i=b->>'word' and r.prompt->'right'->>((r.answer_key->>i)::int)=b->>'meaning';
       end loop;
     elsif k='sentence' then
       assert jsonb_array_length(r.answer_key)=2;
       for i in 0..1 loop
         order_key:=r.answer_key->i;
         select jsonb_agg(r.prompt->'chunks'->v::int order by j) into correct from jsonb_array_elements_text(order_key) with ordinality x(v,j);
         assert correct=(select jsonb_agg(b->'chunks'->v::int order by j) from jsonb_array_elements_text(b->'orders'->i) with ordinality x(v,j));
         assert correct<>(r.prompt->'chunks'),'already solved with interchangeable chunks';
       end loop;
     elsif k='rain' then
       assert r.answer_key ? (b->>'word') and r.answer_key @> (b->'acceptedAnswers') and not r.prompt ? 'word';
     elsif k='dictation' then
       assert r.answer_key ? (b->>'transcript') and r.answer_key @> (b->'variants') and r.prompt->>'audioPath'=b->>'audioPath';
     end if;
   end loop;
 end loop;
end $$;

-- A multiword vocabulary entry is enough to make a collocation round without
-- manually attaching a separate collocation payload. New ETS links and private
-- cards must become playable through the same pool.
do $$ begin
  for i in 1..12 loop
    perform pg_temp.add_item('vocabulary',jsonb_build_object(
      'word','Action'||chr(64+i)||' the document '||chr(64+i),'meaning','Hành động '||i||' với tài liệu',
      'partOfSpeech','phrase'), 'auto-phrase-'||i);
  end loop;
end $$;
insert into public.vocabularies(user_id,topic_id,word,meaning,part_of_speech)
select 'e0000000-0000-4000-8000-000000000001','e0000000-0000-4000-8000-000000000005',
  'Privateaction'||chr(64+n)||' the document '||chr(64+n),'Thao tác cá nhân '||n,'phrase' from generate_series(1,10)n;
do $$ declare c jsonb:='{"type":"collection","id":"e0000000-0000-4000-8000-000000000004"}'; begin
  assert (select count(*)=10 from pg_temp.rounds('collocation',10,43));
  assert (select count(*)=10 from pg_temp.rounds('collocation',10,43,
    '{"type":"test","id":"e0000000-0000-4000-8000-000000000003"}'));
  assert (select count(*)=10 from pg_temp.rounds('collocation',10,43,c));
  assert not exists(select from pg_temp.rounds('collocation',10,43,c) r
    where r.prompt->>'stem' !~ '^___ the document [A-J]$' or jsonb_array_length(r.prompt->'options')<>4);
end $$;
-- Later content appears without editing a game-specific seed list.
select pg_temp.add_item('vocabulary',
  '{"word":"Expand the portfolio","meaning":"mở rộng danh mục","partOfSpeech":"phrase"}'::jsonb,
  'auto-phrase-added-later');
insert into public.vocabularies(user_id,topic_id,word,meaning,part_of_speech)
values ('e0000000-0000-4000-8000-000000000001','e0000000-0000-4000-8000-000000000005',
  'Review the schedule','xem lại lịch trình','phrase');
do $$ begin
  assert (select count(*)=13 from game_content.auto_collocation_pool(
    '{"type":"test","id":"e0000000-0000-4000-8000-000000000003"}',
    'e0000000-0000-4000-8000-000000000001'));
  assert (select count(*)=11 from game_content.auto_collocation_pool(
    '{"type":"collection","id":"e0000000-0000-4000-8000-000000000004"}',
    'e0000000-0000-4000-8000-000000000001'));
end $$;

-- Alternate spellings and editorial meaning-equivalence groups apply to distractors too.
update game_content.items set payload=payload||'{"equivalence":"group 11"}' where kind='vocabulary'
 and payload->>'word' in ('Word 11','Word 12');
update game_content.items set payload=payload||'{"acceptedAnswers":["Word 13"]}' where kind='vocabulary' and payload->>'word'='Word 14';
do $$ declare r record; begin
 for i in 1..4 loop
   for r in select * from pg_temp.rounds('quiz',30,i) loop
     if r.prompt->>'word' in ('Word 11','Word 12') then assert not (r.prompt->'options' ?& array['Meaning 11','Meaning 12']); end if;
   end loop;
   for r in select * from pg_temp.rounds('blast',30,i) loop
     if r.prompt->>'meaning'='Meaning 14' then assert not (r.prompt->'options' ? 'Word 13'); end if;
   end loop;
 end loop;
end $$;

do $$ declare c jsonb:='{"type":"collection","id":"e0000000-0000-4000-8000-000000000004"}'; begin
 assert (select count(*)=4 from pg_temp.rounds('quiz',4,4,c));
 assert (select count(*)=1 from pg_temp.rounds('matching',1,4,c));
 assert (select count(*)=4 from pg_temp.rounds('collocation',4,4,c));
 assert not exists(select from pg_temp.rounds('rain',4,4,c) r where r.prompt::text like '%secret%' or r.prompt::text like '%unreviewed%');
 assert (select count(*)=10 from pg_temp.rounds('grammar',10,4,'{"type":"year","year":2033}'));
 assert (select count(*)=10 from pg_temp.rounds('grammar',10,4,'{"type":"test","id":"e0000000-0000-4000-8000-000000000003"}'));
 assert (select count(*)=10 from game_content.build_rounds('quiz','{"type":"shared"}',10,gen_random_uuid(),null));
 begin perform pg_temp.rounds('grammar',10,4,'{"type":"year","year":2034}'); raise exception 'bad year';
 exception when raise_exception then if sqlerrm not like 'Insufficient eligible%' then raise; end if; end;
 begin perform pg_temp.rounds('quiz',2,4,c); raise exception 'truncated a larger pool';
 exception when raise_exception then if sqlerrm not like 'Short game length%' then raise; end if; end;
 begin perform game_content.build_rounds('rain','{"type":"shared"}',9,gen_random_uuid(),null); raise exception 'short shared pool'; exception when invalid_parameter_value then null; end;
 begin perform game_content.build_rounds('rain',c,4,gen_random_uuid(),'e0000000-0000-4000-8000-000000000002'); raise exception 'foreign collection';
 exception when insufficient_privilege then null; end;
 assert not exists(select from game_content.sentence_layout('{"chunks":["Yes","yes"],"orders":[[0,1]]}','s'));
end $$;

-- Two curators attached conflicting keys to the same visible collocation.
-- Both have the other known answer as a distractor, so neither layout is playable.
select pg_temp.add_item('vocabulary',jsonb_build_object('word','Other collocation','meaning','extra','partOfSpeech','noun',
  'collocation','{"stem":"___ phrase 1","meaning":"Phrase 1","options":["c1","x","y","z"],"answer":1}'::jsonb),'ambiguous');
do $$ begin
 assert not exists(select from pg_temp.rounds('collocation',30,1) r where r.prompt->>'stem'='___ phrase 1');
end $$;

-- Two translations of the same word and curated equivalent meanings cannot be wrong options.
update public.vocabularies set word='Word 1' where word='Word 2' and topic_id='e0000000-0000-4000-8000-000000000005';
insert into public.vocabularies(user_id,topic_id,word,meaning,part_of_speech)
select 'e0000000-0000-4000-8000-000000000001','e0000000-0000-4000-8000-000000000005','Other '||n,
  case when n=6 then 'Meaning 2' else 'Meaning '||n end,'noun' from generate_series(5,10)n;
do $$ declare r record; c jsonb:='{"type":"collection","id":"e0000000-0000-4000-8000-000000000004"}'; begin
 for seed in 1..8 loop
   for r in select * from pg_temp.rounds('quiz',9,seed,c) loop
     if r.prompt->>'word'='Word 1' then assert not (r.prompt->'options' ?& array['Meaning 1','Meaning 2']); end if;
   end loop;
   assert (select count(distinct a.answer_key->>0)=8 from pg_temp.rounds('rain',8,seed,c) a);
 end loop;
end $$;
-- Privileges checked independently of the non-exposed schema.
do $$ begin
 assert not has_function_privilege('anon','game_content.build_rounds(text,jsonb,int,uuid,uuid)','execute');
 assert not has_function_privilege('authenticated','game_content.build_rounds(text,jsonb,int,uuid,uuid)','execute');
end $$;
rollback;
