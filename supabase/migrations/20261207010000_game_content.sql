-- No learner can read the ingestion queue, source links, snapshots, or answer keys.
create schema game_content;
revoke all on schema game_content from public, anon, authenticated;
alter default privileges in schema game_content revoke execute on functions from public;

create table game_content.consent (
  collection_id uuid primary key references public.collections on delete cascade,
  existing boolean not null, future boolean not null
);
-- Explicit grants avoid trusting a learner-supplied created_at to decide whether a card is new.
create table game_content.shared_cards (
  card_id uuid primary key references public.vocabularies on delete cascade,
  collection_id uuid not null references game_content.consent on delete cascade
);
create index on game_content.shared_cards(collection_id);
create table game_content.jobs (
  source_type text not null check (source_type in ('card','question','passage')),
  source_id uuid not null, revision bigint not null default 1, processed bigint not null default 0,
  available_at timestamptz not null default clock_timestamp(), failures int not null default 0,
  error_state text, primary key(source_type,source_id)
);
create index game_content_ready on game_content.jobs(available_at) where processed < revision;
create table game_content.items (
  id uuid primary key default gen_random_uuid(), identity_hash bytea not null unique,
  kind text not null check (kind in ('vocabulary','grammar','sentence','dictation')),
  raw jsonb not null, payload jsonb not null,
  state text not null check (state in ('pending','approved','rejected','hidden','merged')),
  version bigint not null default 1, merged_into uuid references game_content.items,
  collocation_id uuid not null unique default gen_random_uuid()
);
create index on game_content.items(merged_into) where merged_into is not null;
create table game_content.links (
  source_type text not null, source_id uuid not null, item_id uuid not null references game_content.items,
  test_id uuid, explanation text, primary key (source_type,source_id,item_id),
  foreign key (source_type,source_id) references game_content.jobs on delete cascade
);
create index on game_content.links(item_id);
create table game_content.reports (
  item_id uuid not null references game_content.items, reporter uuid not null references auth.users on delete cascade,
  reason text not null, primary key(item_id,reporter)
);

create function game_content.label(v text) returns text language sql immutable parallel safe
set search_path=pg_catalog as $$ select lower(trim(regexp_replace(normalize(coalesce(v,''),NFC),'[[:space:]]+',' ','g'))) $$;

create function game_content.enqueue(typ text, id uuid) returns void language sql
set search_path=pg_catalog as $$
  insert into game_content.jobs as j(source_type,source_id) values(typ,id)
  on conflict(source_type,source_id) do update set revision=j.revision+1,
    available_at=clock_timestamp(),failures=0,error_state=null
$$;

create function game_content.card_grant_changed() returns trigger language plpgsql security definer
set search_path=pg_catalog as $$ begin
  perform game_content.enqueue('card',coalesce(new.card_id,old.card_id)); return null;
end $$;
create trigger changed after insert or delete on game_content.shared_cards
for each row execute function game_content.card_grant_changed();

create function game_content.card_changed() returns trigger language plpgsql security definer
set search_path=pg_catalog as $$
declare coll uuid;
begin
  if tg_op='UPDATE' and old.topic_id=new.topic_id then
    if (old.word,old.meaning,old.part_of_speech) is distinct from (new.word,new.meaning,new.part_of_speech)
        and exists(select from game_content.shared_cards where card_id=new.id) then
      perform game_content.enqueue('card',new.id);
    end if;
    return null;
  end if;
  if tg_op='UPDATE' then
    perform 1 from public.topics where id in (old.topic_id,new.topic_id) order by id for share;
    -- Moving a card never carries its old collection's permission across collections.
    delete from game_content.shared_cards s where s.card_id=new.id and s.collection_id <>
      (select collection_id from public.topics where id=new.topic_id);
    if exists(select from game_content.shared_cards where card_id=new.id) then
      perform game_content.enqueue('card',new.id);
    end if;
  else
    select c.id into coll from public.collections c join public.topics t on t.collection_id=c.id
      where t.id=new.topic_id for share of c,t;
    insert into game_content.shared_cards select new.id,coll from game_content.consent
      where collection_id=coll and future;
  end if;
  return null;
end $$;
create trigger game_card_changed after insert or update on public.vocabularies
for each row execute function game_content.card_changed();
create function game_content.topic_moved() returns trigger language plpgsql security definer
set search_path=pg_catalog as $$ begin
  delete from game_content.shared_cards s using public.vocabularies v
    where v.id=s.card_id and v.topic_id=new.id and s.collection_id<>new.collection_id;
  return null;
end $$;
create trigger game_topic_moved after update of collection_id on public.topics
for each row when (old.collection_id<>new.collection_id) execute function game_content.topic_moved();

create function public.set_game_contribution(p_collection uuid,p_existing boolean,p_future boolean)
returns void language plpgsql security definer set search_path=pg_catalog as $$
begin
  perform 1 from public.collections where id=p_collection and user_id=auth.uid() for update;
  if not found then raise insufficient_privilege; end if;
  if p_existing is null or p_future is null then raise exception 'Invalid consent settings'; end if;
  if exists (select from game_content.consent where collection_id=p_collection and existing=p_existing and future=p_future) then return; end if;
  insert into game_content.consent values(p_collection,p_existing,p_future)
    on conflict(collection_id) do update set existing=excluded.existing,future=excluded.future;
  if p_existing then
    insert into game_content.shared_cards select v.id,p_collection from public.vocabularies v
      join public.topics t on t.id=v.topic_id where t.collection_id=p_collection for share of v,t on conflict do nothing;
  else
    delete from game_content.shared_cards where collection_id=p_collection;
  end if;
end $$;
create function public.get_game_contribution(p_collection uuid) returns jsonb language plpgsql stable security definer
set search_path=pg_catalog as $$ begin
  if not exists(select from public.collections where id=p_collection and user_id=auth.uid()) then raise insufficient_privilege; end if;
  return coalesce((select jsonb_build_object('existing',existing,'future',future) from game_content.consent where collection_id=p_collection),
    '{"existing":false,"future":false}');
end $$;
create function public.preview_game_contribution(p_collection uuid,p_limit int default 50,p_offset int default 0)
returns table(card_id uuid,word text,meaning text,part_of_speech text,shared boolean)
language plpgsql stable security definer set search_path=pg_catalog as $$ begin
  perform public.get_game_contribution(p_collection);
  return query select v.id,v.word,v.meaning,v.part_of_speech,s.card_id is not null
    from public.vocabularies v join public.topics t on t.id=v.topic_id left join game_content.shared_cards s on s.card_id=v.id
    where t.collection_id=p_collection order by v.id limit least(coalesce(p_limit,50),200) offset greatest(p_offset,0);
end $$;

create function game_content.ets_changed() returns trigger language plpgsql security definer
set search_path=pg_catalog as $$
declare typ text; sid uuid; tid uuid;
begin
  if tg_table_name='toeic_tests' then
    -- Inserted test rows have no children. Child triggers handle imports in the same transaction.
    for typ,sid in select 'question',id from public.toeic_questions where test_id=new.id
      union all select 'passage',id from public.toeic_passages where test_id=new.id
    loop perform game_content.enqueue(typ,sid); end loop;
  else
    if tg_table_name='toeic_question_answer_keys' then
      typ:='question'; sid:=coalesce(new.question_id,old.question_id);
      select test_id into tid from public.toeic_questions where id=sid;
      if tg_op='UPDATE' and old.question_id<>new.question_id then perform game_content.enqueue(typ,old.question_id); end if;
    else
      typ:=case when tg_table_name='toeic_questions' then 'question' else 'passage' end;
      sid:=coalesce(new.id,old.id); tid:=coalesce(new.test_id,old.test_id);
      if tg_op='UPDATE' and old.id<>new.id then perform game_content.enqueue(typ,old.id); end if;
    end if;
    perform 1 from public.toeic_tests where id=tid for share;
    -- Enqueue drafts too: a concurrent publication must never miss a newly inserted child.
    perform game_content.enqueue(typ,sid);
  end if;
  return null;
end $$;
create trigger game_ets_status after update of source,status on public.toeic_tests for each row
when ((old.source,old.status) is distinct from (new.source,new.status)) execute function game_content.ets_changed();
create trigger game_ets_question after insert or update or delete on public.toeic_questions for each row execute function game_content.ets_changed();
create trigger game_ets_passage after insert or update or delete on public.toeic_passages for each row execute function game_content.ets_changed();
create trigger game_ets_key after insert or update or delete on public.toeic_question_answer_keys for each row execute function game_content.ets_changed();

-- All keys include the kind and normalized semantic identity; large meanings never become btree index values.
create function game_content.link_item(typ text,sid uuid,tid uuid,k text,identity_parts jsonb,body jsonb,auto_approve boolean)
returns void language plpgsql set search_path=pg_catalog as $$
declare iid uuid; h bytea:=sha256(convert_to(jsonb_build_array(k,identity_parts)::text,'UTF8'));
begin
  insert into game_content.items as i(identity_hash,kind,raw,payload,state)
    values(h,k,body,body,case when auto_approve then 'approved' else 'pending' end)
    on conflict(identity_hash) do nothing returning id into iid;
  if iid is null then
    select id into iid from game_content.items where identity_hash=h;
    if auto_approve then
      update game_content.items set state='approved',version=version+1 where id=iid and state='pending';
    end if;
  end if;
  insert into game_content.links values(typ,sid,iid,tid,case when k='grammar' then body->>'explanation' end) on conflict do nothing;
end $$;

create function game_content.link_word(typ text,sid uuid,tid uuid,w text,m text,pos text)
returns void language plpgsql set search_path=pg_catalog as $$ begin
  if game_content.label(w)='' or game_content.label(m)='' or w ~* '(https?://|www\.)' or m ~* '(https?://|www\.)'
     or pos ~* '(https?://|www\.)' or length(w)>200 or length(m)>4000 or length(pos)>100 then return; end if;
  perform game_content.link_item(typ,sid,tid,'vocabulary',
    jsonb_build_array(game_content.label(w),game_content.label(pos),game_content.label(m)),
    jsonb_build_object('word',trim(w),'meaning',trim(m),'partOfSpeech',trim(coalesce(pos,''))),typ='question');
end $$;

create function game_content.link_sentences(typ text,sid uuid,tid uuid,source_text text,audio text)
returns void language plpgsql set search_path=pg_catalog as $$
declare sentence text; body jsonb;
begin
  for sentence in select trim(s) from regexp_split_to_table(source_text,'(?<=[.!?])[[:space:]]+(?=[A-Z])') s
  loop
    if length(sentence)>600 or sentence !~ '^[A-Z]' or sentence !~ '[.!?]["”'']?$'
      or sentence ~ '(-{3,}|_{2,}|\.{3,}|…|[<>{}\n])' or regexp_count(sentence,'[A-Za-z]+')<3 then continue; end if;
    perform game_content.link_item(typ,sid,tid,'sentence',to_jsonb(game_content.label(sentence)),jsonb_build_object('text',sentence),false);
    if nullif(trim(audio),'') is not null then
      body:=jsonb_build_object('transcript',sentence,'audioPath',audio,'testId',tid,'wholeSource',sentence=trim(source_text));
      -- Rechecking bounds is required if the containing transcript or audio reference changes.
      perform game_content.link_item(typ,sid,tid,'dictation',jsonb_build_array(sid,audio,source_text,sentence),body,false);
    end if;
  end loop;
end $$;
create function game_content.sync_source(typ text,sid uuid) returns void language plpgsql set search_path=pg_catalog as $$
declare q public.toeic_questions; p public.toeic_passages; v public.vocabularies; elem jsonb; choices text[]; key text; body jsonb;
begin
  delete from game_content.links where source_type=typ and source_id=sid;
  if typ='card' then
    select v1.* into v from public.vocabularies v1 join public.topics t on t.id=v1.topic_id
      join game_content.shared_cards s on s.card_id=v1.id and s.collection_id=t.collection_id where v1.id=sid;
    if found then perform game_content.link_word(typ,sid,null,v.word,v.meaning,v.part_of_speech); end if;
  elsif typ='question' then
    select source.* into q from public.toeic_questions source join public.toeic_tests t on t.id=source.test_id
      where source.id=sid and t.status='published' and t.source='ETS';
    if not found then return; end if;
    if jsonb_typeof(q.vocabulary_content->'items')='array' then
      for elem in select value from jsonb_array_elements(q.vocabulary_content->'items')
      loop
        if jsonb_typeof(elem->'word')='string' and jsonb_typeof(elem->'meaningVi')='string' then
          perform game_content.link_word(typ,sid,q.test_id,elem->>'word',elem->>'meaningVi',elem->>'partOfSpeech');
        end if;
      end loop;
    end if;
    if q.part=5 and regexp_count(q.question_text,'-{3,}|_{2,}|\.{3,}|…')=1 and q.question_text ~ '[A-Za-z]' then
      select correct_answer into key from public.toeic_question_answer_keys where question_id=sid;
      choices:=array[q.options->>'A',q.options->>'B',q.options->>'C',q.options->>'D'];
      if key is not null and (select count(distinct nullif(game_content.label(c),''))=4 from unnest(choices) c) then
        body:=jsonb_build_object('stem',q.question_text,'options',choices,'answer',ascii(key)-65,'explanation',coalesce(q.explanation_vi,q.explanation_en));
        perform game_content.link_item(typ,sid,q.test_id,'grammar',body-'explanation',body,true);
      end if;
    end if;
    perform game_content.link_sentences(typ,sid,q.test_id,q.question_text,case when q.section='listening' then q.audio_path end);
  else
    select source.* into p from public.toeic_passages source join public.toeic_tests t on t.id=source.test_id
      where source.id=sid and t.status='published' and t.source='ETS';
    if not found then return; end if;
    perform game_content.link_sentences(typ,sid,p.test_id,p.transcript,p.audio_path);
    if jsonb_typeof(p.content->'documents')='array' then
      for elem in select value from jsonb_array_elements(p.content->'documents') loop
        perform game_content.link_sentences(typ,sid,p.test_id,elem->>'body',null);
      end loop;
    end if;
  end if;
end $$;

create function game_content.process_jobs(batch_size int default 100) returns int language plpgsql security definer
set search_path=pg_catalog as $$
declare j game_content.jobs; n int:=0; previous_grammar uuid;
begin
  for j in select * from game_content.jobs where processed<revision and available_at<=clock_timestamp()
    order by available_at,source_type,source_id limit least(greatest(batch_size,1),1000) for update skip locked
  loop
    begin
      select i.id into previous_grammar from game_content.links l join game_content.items i on i.id=l.item_id
        where l.source_type=j.source_type and l.source_id=j.source_id and i.kind='grammar';
      perform game_content.sync_source(j.source_type,j.source_id);
      update game_content.jobs set processed=revision,failures=0,error_state=null where source_type=j.source_type and source_id=j.source_id;
      if j.source_type='question' then
        -- Keep a stable item when explanations change. The first live source supplies its explanation.
        with affected as (
          select previous_grammar id union select i.id from game_content.items i join game_content.links l on l.item_id=i.id
            where l.source_type='question' and l.source_id=j.source_id and i.kind='grammar'
        ), current_text as (
          select a.id,(select s.explanation from game_content.active_sources s where s.item_id=a.id and s.explanation is not null
            order by s.source_id limit 1) explanation from affected a where a.id is not null
        )
        update game_content.items i set raw=i.raw||jsonb_build_object('explanation',c.explanation),
          payload=i.payload||jsonb_build_object('explanation',c.explanation),version=i.version+1 from current_text c
          where i.id=c.id and i.payload->>'explanation' is distinct from c.explanation;
      end if;
      n:=n+1;
    exception when others then
      update game_content.jobs set failures=failures+1,error_state=sqlstate,
        available_at=clock_timestamp()+make_interval(secs=>least(3600,5*(1<<least(failures,9))))
        where source_type=j.source_type and source_id=j.source_id;
    end;
  end loop;
  return n;
end $$;

-- Backfill only published ETS. Existing learner cards require explicit permission.
create function game_content.reconcile_sources() returns void language sql security definer set search_path=pg_catalog as $$
  insert into game_content.jobs(source_type,source_id)
  select 'question',q.id from public.toeic_questions q join public.toeic_tests t on t.id=q.test_id where t.source='ETS' and t.status='published'
  union all select 'passage',p.id from public.toeic_passages p join public.toeic_tests t on t.id=p.test_id where t.source='ETS' and t.status='published'
  union all select 'card',card_id from game_content.shared_cards
  on conflict do nothing
$$;
select game_content.reconcile_sources();
create view game_content.active_sources as
  select coalesce(i.merged_into,i.id) item_id,l.source_type,l.source_id,l.test_id,l.explanation
    from game_content.links l join game_content.items i on i.id=l.item_id
    join game_content.jobs j using(source_type,source_id) where j.processed=j.revision
      and (l.test_id is null or exists(select from public.toeic_tests t where t.id=l.test_id and t.source='ETS' and t.status='published'))
      and (l.source_type<>'card' or exists(select from game_content.shared_cards s join public.vocabularies v on v.id=s.card_id
        join public.topics t on t.id=v.topic_id and t.collection_id=s.collection_id where s.card_id=l.source_id));

create view game_content.eligible as
with active as (
  select item_id,coalesce(array_agg(distinct test_id) filter(where test_id is not null),'{}') test_ids,
    (array_agg(explanation order by source_id) filter(where explanation is not null))[1] explanation
  from game_content.active_sources group by item_id
)
select i.id item_id,i.version,i.kind,
  case when i.kind='grammar' then i.payload||jsonb_build_object('explanation',a.explanation) else i.payload-'collocation' end payload,a.test_ids
  from active a join game_content.items i on i.id=a.item_id where i.state='approved'
union all
select i.collocation_id,i.version,'collocation',i.payload->'collocation',a.test_ids
  from active a join game_content.items i on i.id=a.item_id where i.state='approved' and i.payload ? 'collocation';

create function game_content.moderator() returns void language plpgsql stable set search_path=pg_catalog as $$ begin
  if auth.uid() is null or (auth.jwt()->'app_metadata'->>'game_moderator') is distinct from 'true' then raise insufficient_privilege; end if;
end $$;
create function public.game_moderation_queue(p_state text default 'pending',p_limit int default 50,p_offset int default 0)
returns table(item_id uuid,version bigint,kind text,state text,payload jsonb,source_count bigint,reports jsonb)
language plpgsql stable security definer set search_path=pg_catalog as $$ begin
  perform game_content.moderator();
  return query select i.id,i.version,i.kind,i.state,i.payload,count(*),
    coalesce((select jsonb_agg(r.reason order by r.reason) from game_content.reports r where r.item_id=i.id),'[]'::jsonb)
    from game_content.items i join game_content.active_sources a on a.item_id=i.id where
      (i.state=p_state or (p_state='reported' and exists(select from game_content.reports r where r.item_id=i.id)))
    group by i.id order by i.id limit least(coalesce(p_limit,50),200) offset greatest(p_offset,0);
end $$;
create function public.report_game_content(p_item uuid,p_reason text) returns void
language plpgsql security definer set search_path=pg_catalog as $$
declare iid uuid;
begin
  if auth.uid() is null then raise insufficient_privilege; end if;
  if p_reason is null or length(trim(p_reason)) not between 1 and 500 then raise exception 'Invalid report'; end if;
  select i.id into iid from game_content.items i where (i.id=p_item or i.collocation_id=p_item)
    and exists(select from game_content.eligible e where e.item_id=p_item);
  if iid is null then raise exception 'Item unavailable'; end if;
  insert into game_content.reports values(iid,auth.uid(),trim(p_reason))
    on conflict(item_id,reporter) do update set reason=excluded.reason;
end $$;

create function game_content.string_list(v jsonb,min_size int,max_size int) returns boolean
language plpgsql immutable set search_path=pg_catalog as $$ begin
  if jsonb_typeof(v) is distinct from 'array' then return false; end if;
  return jsonb_array_length(v) between min_size and max_size and not exists (
    select from jsonb_array_elements(v) e where jsonb_typeof(e)<>'string' or length(trim(e#>>'{}')) not between 1 and 600);
end $$;
create function game_content.curated(i game_content.items,p jsonb) returns jsonb
language plpgsql immutable set search_path=pg_catalog as $$
declare c jsonb; ord jsonb; chunks jsonb; n int; reconstructed text; canonical boolean:=false; body jsonb;
begin
  if jsonb_typeof(p) is distinct from 'object' or length(p::text)>24000 then raise exception 'Invalid curated content'; end if;
  if i.kind='vocabulary' then
    if jsonb_typeof(p->'word') is distinct from 'string' or jsonb_typeof(p->'meaning') is distinct from 'string'
       or length(trim(p->>'word')) not between 1 and 200 or length(trim(p->>'meaning')) not between 1 and 4000
       or length(coalesce(p->>'partOfSpeech',''))>100 or p::text ~* '(https?://|www\.)' then raise exception 'Invalid word'; end if;
    body:=jsonb_build_object('word',trim(p->>'word'),'meaning',trim(p->>'meaning'),'partOfSpeech',trim(coalesce(p->>'partOfSpeech','')));
    if p ? 'acceptedAnswers' then
      if not game_content.string_list(p->'acceptedAnswers',1,32) then raise exception 'Invalid variants'; end if;
      body:=body||jsonb_build_object('acceptedAnswers',p->'acceptedAnswers');
    end if;
    if p ? 'equivalence' then
      if jsonb_typeof(p->'equivalence')<>'string' or length(trim(p->>'equivalence')) not between 1 and 200 then raise exception 'Invalid equivalence'; end if;
      body:=body||jsonb_build_object('equivalence',game_content.label(p->>'equivalence'));
    end if;
    if p ? 'collocation' then
      c:=p->'collocation';
      if jsonb_typeof(c->'stem') is distinct from 'string' or jsonb_typeof(c->'meaning') is distinct from 'string'
        or regexp_count(c->>'stem','_{2,}')<>1 or (c->>'stem') !~ '[A-Za-z]'
        or length(trim(c->>'meaning')) not between 1 and 600 or not game_content.string_list(c->'options',4,4)
        or jsonb_typeof(c->'answer') is distinct from 'number' or (c->>'answer') !~ '^[0-3]$' then raise exception 'Invalid collocation'; end if;
      if (select count(distinct game_content.label(v)) from jsonb_array_elements_text(c->'options') v)<>4 then raise exception 'Duplicate choices'; end if;
      body:=body||jsonb_build_object('collocation',jsonb_build_object('stem',c->>'stem','meaning',c->>'meaning','options',c->'options','answer',c->'answer'));
    end if;
  elsif i.kind='sentence' then
    chunks:=p->'chunks';
    if not game_content.string_list(chunks,2,32) or jsonb_typeof(p->'orders') is distinct from 'array' then raise exception 'Invalid chunks'; end if;
    if jsonb_array_length(p->'orders') not between 1 and 16 then raise exception 'Invalid orders'; end if;
    n:=jsonb_array_length(chunks);
    for ord in select value from jsonb_array_elements(p->'orders') loop
      if jsonb_typeof(ord)<>'array' or jsonb_array_length(ord)<>n then raise exception 'Invalid order'; end if;
      if exists(select from jsonb_array_elements(ord) x where jsonb_typeof(x)<>'number' or x::text !~ '^[0-9]{1,2}$') then raise exception 'Invalid chunk index'; end if;
      if (select count(distinct x::int)<>n or max(x::int)>=n from jsonb_array_elements_text(ord) x) then raise exception 'Invalid permutation'; end if;
      select string_agg(chunks->>(x::int),' ' order by seq) into reconstructed from jsonb_array_elements_text(ord) with ordinality a(x,seq);
      canonical:=canonical or game_content.label(reconstructed)=game_content.label(i.raw->>'text');
    end loop;
    if not canonical then raise exception 'Chunks must reconstruct the source'; end if;
    body:=jsonb_build_object('chunks',chunks,'orders',p->'orders');
  elsif i.kind='dictation' then
    if p->'standalone'='true'::jsonb then
      if i.raw->'wholeSource'<>'true'::jsonb then raise exception 'Segment bounds required'; end if;
    elsif jsonb_typeof(p->'start') is distinct from 'number' or jsonb_typeof(p->'end') is distinct from 'number' or
      (p->>'start')::numeric<0 or (p->>'end')::numeric<=(p->>'start')::numeric then raise exception 'Verified audio bounds required';
    end if;
    body:=i.raw-'wholeSource';
    if p->'standalone' is distinct from 'true'::jsonb then body:=body||jsonb_build_object('start',p->'start','end',p->'end'); end if;
    if p ? 'variants' then
      if not game_content.string_list(p->'variants',1,32) then raise exception 'Invalid transcripts'; end if;
      body:=body||jsonb_build_object('variants',p->'variants');
    end if;
  else body:=i.raw;
  end if;
  return body;
end $$;
create function public.moderate_game_content(p_item uuid,p_version bigint,p_action text,p_payload jsonb default null,p_target uuid default null)
returns void language plpgsql security definer set search_path=pg_catalog as $$
declare i game_content.items; target game_content.items; body jsonb;
begin
  perform game_content.moderator();
  select * into strict i from game_content.items where id=p_item for update;
  if i.version is distinct from p_version or i.state='merged' then raise exception 'Stale moderation version'; end if;
  if not exists (select from game_content.active_sources where item_id=p_item) then raise exception 'Source withdrawn'; end if;
  if p_action in ('approve','edit') then
    if p_payload is null and i.state='approved' then body:=i.payload;
    else body:=game_content.curated(i,coalesce(p_payload,i.payload)); end if;
    update game_content.items set state='approved',payload=body,version=version+1 where id=p_item;
  elsif p_action in ('reject','hide') then
    update game_content.items set state=case when p_action='hide' then 'hidden' else 'rejected' end,version=version+1 where id=p_item;
  elsif p_action='merge' then
    select * into strict target from game_content.items where id=p_target for update;
    if target.id=i.id or i.kind<>'vocabulary' or target.kind<>'vocabulary' or target.state<>'approved'
       or not exists(select from game_content.active_sources where item_id=p_target) then raise exception 'Invalid merge target'; end if;
    -- Keep one hop even if an already-merged family is merged again.
    update game_content.items set merged_into=p_target,state='merged',version=version+1 where id=p_item or merged_into=p_item;
    update game_content.items set version=version+1 where id=p_target;
  else raise exception 'Unknown moderation action';
  end if;
  delete from game_content.reports where item_id=p_item;
end $$;

-- SECURITY DEFINER entry points are granted individually. Inner functions and tables remain private.
revoke all on all functions in schema game_content from public,anon,authenticated,service_role;
revoke all on all tables in schema game_content from public,anon,authenticated,service_role;
grant usage on schema game_content to service_role;
grant select on game_content.eligible to service_role;
grant execute on function game_content.process_jobs(int) to service_role;
revoke all on function public.set_game_contribution(uuid,boolean,boolean),public.get_game_contribution(uuid),
 public.preview_game_contribution(uuid,int,int),public.game_moderation_queue(text,int,int),
 public.report_game_content(uuid,text),public.moderate_game_content(uuid,bigint,text,jsonb,uuid) from public,anon,authenticated;
grant execute on function public.set_game_contribution(uuid,boolean,boolean),public.get_game_contribution(uuid),
 public.preview_game_contribution(uuid,int,int),public.game_moderation_queue(text,int,int),
 public.report_game_content(uuid,text),public.moderate_game_content(uuid,bigint,text,jsonb,uuid) to authenticated;

-- Supabase ships pg_cron; plain PostgreSQL installations may call the same worker from their scheduler.
do $$ begin
  if exists(select from pg_available_extensions where name='pg_cron') then
    create extension if not exists pg_cron;
    perform cron.schedule('game-content-reconcile','11 2 * * *','select game_content.reconcile_sources()');
    perform cron.schedule('game-content-sync','* * * * *','select game_content.process_jobs(500)');
  else raise notice 'Schedule SELECT game_content.process_jobs(500) once per minute and SELECT game_content.reconcile_sources() daily on this PostgreSQL installation.';
  end if;
end $$;
