-- Game start latency: starting a solo game rebuilt the whole shared round pool on every click
-- (10k vocabulary items, 4k collocations ...) and then looked up grammar explanations with one
-- full active_sources scan per round. Measured on production: start_game_solo 2.0-3.1s for 20 rounds.
--
-- 1. The seed-independent part of the shared-scope pool is now cached per pool kind and refreshed
--    by pg_cron every 30 minutes (and inline when it is missing or older than 2 hours).
-- 2. Explanations for the chosen grammar rounds are resolved in one index-friendly query.
-- 3. Rounds picked from the cache are re-validated against the live item state, so an item hidden or
--    un-approved after the last refresh is skipped instead of being served.
-- Non-shared scopes (collection, test, year) keep the exact previous behaviour.
set local lock_timeout='3s';

create table game_content.pool_cache (
  kind text not null,
  id uuid not null,
  sources uuid[] not null,
  body jsonb not null,
  en text[] not null,
  vi text[] not null,
  possible_en text[],
  possible_vi text[]
);
create index pool_cache_kind_idx on game_content.pool_cache(kind);
create table game_content.pool_cache_state (
  kind text primary key,
  built_at timestamptz not null,
  row_count int not null
);
alter table game_content.pool_cache enable row level security;
alter table game_content.pool_cache_state enable row level security;
revoke all on game_content.pool_cache, game_content.pool_cache_state from public, anon, authenticated, service_role;

-- Seed-independent pool construction, previously inlined in build_rounds. The seed only breaks ties
-- between rows that share one identity.
create function game_content.compute_pool(p_kind text, p_scope jsonb, p_owner uuid, p_seed uuid)
returns setof game_content.round_item
language plpgsql stable set search_path=pg_catalog set work_mem='32MB' as $$
begin
  return query
  with candidates as materialized (select * from game_content.round_pool(p_kind,p_scope,p_owner)),
  scoped as materialized (
    select distinct on (identity) c.* from candidates c cross join lateral (
      select case when p_kind='matching' then jsonb_build_array(game_content.label(c.body->>'word'),game_content.label(c.body->>'meaning'))
        else to_jsonb(c.id) end identity
    ) dedup order by identity,md5(p_seed::text||c.id),c.id,c.sources
  ),
  solutions as (
    select game_content.label(s.body->>'stem') stem,game_content.label(s.body->>'meaning') meaning,
      array_agg(distinct game_content.label(s.body->'options'->>((s.body->>'answer')::int))) correct
    from scoped s where p_kind in ('grammar','collocation') group by 1,2
  ), raw as materialized (
    select s.* from scoped s left join solutions v on v.stem=game_content.label(s.body->>'stem')
      and v.meaning=game_content.label(s.body->>'meaning')
    where v.correct is null or not exists(select from jsonb_array_elements_text(s.body->'options') with ordinality x(opt,i)
      where i-1<>(s.body->>'answer')::int and game_content.label(opt)=any(v.correct))
  ),
  terms as materialized (
    select r.*,array(select distinct game_content.normal_answer(w) from jsonb_array_elements_text(
      jsonb_build_array(r.body->>'word')||coalesce(r.body->'acceptedAnswers','[]')) w where w is not null) en,
      array_remove(array[game_content.label(r.body->>'meaning'),nullif(game_content.label(r.body->>'equivalence'),'')],null) vi
    from raw r where not r.body ? 'word' or game_content.normal_answer(r.body->>'word')<>''
  ), pairs as materialized (
    select distinct w,m from terms t cross join unnest(t.en) w cross join unnest(t.vi) m
  ), by_word as (select w,array_agg(m) meanings from pairs group by w),
  by_meaning as (select m,array_agg(w) words from pairs group by m),
  words as (select t.id,array_agg(distinct w) possible_en from terms t cross join unnest(t.vi) m
    join by_meaning b using(m) cross join unnest(b.words) w group by t.id),
  meanings as (select t.id,array_agg(distinct m) possible_vi from terms t cross join unnest(t.en) w
    join by_word b using(w) cross join unnest(b.meanings) m group by t.id)
  select t.id,t.sources,t.body,t.en,t.vi,w.possible_en,m.possible_vi
  from terms t left join words w on w.id=t.id left join meanings m on m.id=t.id;
end $$;

-- quiz, blast and rain share one vocabulary pool; every other kind owns its own.
create function game_content.pool_cache_kind(p_kind text) returns text
language sql immutable set search_path=pg_catalog as $$
  select case when p_kind in ('quiz','blast','rain') then 'vocabulary' else p_kind end
$$;

-- Returns the cached row count, or -1 when another transaction is already refreshing this kind.
create function game_content.refresh_pool_cache(p_cache_kind text) returns int
language plpgsql volatile set search_path=pg_catalog as $$
declare n int;
begin
  if p_cache_kind is null or p_cache_kind not in ('vocabulary','matching','grammar','collocation','dictation','sentence')
    then raise invalid_parameter_value; end if;
  if not pg_try_advisory_xact_lock(hashtextextended('game_pool_cache:'||p_cache_kind,0)) then return -1; end if;
  delete from game_content.pool_cache where kind=p_cache_kind;
  insert into game_content.pool_cache(kind,id,sources,body,en,vi,possible_en,possible_vi)
    select p_cache_kind,c.id,c.sources,c.body,c.en,c.vi,c.possible_en,c.possible_vi
    from game_content.compute_pool(case when p_cache_kind='vocabulary' then 'quiz' else p_cache_kind end,
      '{"type":"shared"}'::jsonb,null,'00000000-0000-0000-0000-000000000000') c;
  get diagnostics n = row_count;
  insert into game_content.pool_cache_state(kind,built_at,row_count) values(p_cache_kind,clock_timestamp(),n)
    on conflict(kind) do update set built_at=excluded.built_at,row_count=excluded.row_count;
  return n;
end $$;

create function game_content.ensure_pool_cache(p_kind text) returns void
language plpgsql volatile set search_path=pg_catalog as $$
declare ck text:=game_content.pool_cache_kind(p_kind); built timestamptz;
begin
  select built_at into built from game_content.pool_cache_state where kind=ck;
  if built is null or built<clock_timestamp()-interval '2 hours' then
    perform game_content.refresh_pool_cache(ck);
  end if;
end $$;

-- True when every source item that exists is still approved and none is hidden.
create function game_content.pool_sources_live(p_ids uuid[]) returns boolean
language sql stable set search_path=pg_catalog as $$
  select not exists(select from game_content.items i where i.id=any(p_ids) and i.state<>'approved')
    and not (game_content.hide_stamps(p_ids) ? 'hidden')
$$;

-- Same rows as active_sources(item_id, explanation) restricted to the requested items, using the
-- links/items indexes instead of scanning every link for every round.
create function game_content.grammar_explanations(p_ids uuid[], p_scope jsonb)
returns table(item_id uuid, explanation text)
language sql stable set search_path=pg_catalog as $$
  select distinct on (x.canon) x.canon, x.explanation
  from (
    select coalesce(i.merged_into,i.id) canon, l.source_id, l.explanation
    from game_content.items i
    join game_content.links l on l.item_id=i.id
    join game_content.jobs j on j.source_type=l.source_type and j.source_id=l.source_id
    where (i.id=any(p_ids) or i.merged_into=any(p_ids))
      and j.processed=j.revision and l.explanation is not null
      and (l.test_id is null or exists(select from public.toeic_tests t
        where t.id=l.test_id and t.source='ETS' and t.status='published'))
      and (l.source_type<>'card' or exists(select from game_content.shared_cards s
        join public.vocabularies v on v.id=s.card_id
        join public.topics t on t.id=v.topic_id and t.collection_id=s.collection_id
        where s.card_id=l.source_id))
      and case p_scope->>'type'
        when 'test' then l.test_id=(p_scope->>'id')::uuid
        when 'year' then exists(select from public.toeic_tests t where t.id=l.test_id and t.year=(p_scope->>'year')::int)
        else true end
  ) x
  where x.canon=any(p_ids)
  order by x.canon, x.source_id
$$;

-- build_rounds now reads the cached pool for the shared scope (volatile: it may refresh the cache).
create or replace function game_content.build_rounds(p_kind text, p_scope jsonb, p_length integer, p_seed uuid, p_owner uuid)
returns table(prompt jsonb, answer_key jsonb, source_ids uuid[])
language plpgsql volatile set search_path=pg_catalog as $$
declare
  base int:=case p_kind when 'matching' then 5 when 'dictation' then 5 when 'sentence' then 6 else 10 end;
  pool game_content.round_item[]; n int; item game_content.round_item; candidate game_content.round_item;
  chosen int[]; used boolean[]; prior int; candidate_idx int; offset_idx int; target int;
  layout int[]; salt text; seen jsonb:='{}'; seen_words jsonb:='{}'; signature text; target_word text; option_field text;
  total int:=0; viable boolean; cache_kind text; from_cache boolean:=false;
begin
  if p_kind is null or p_kind not in ('grammar','dictation','blast','quiz','rain','matching','collocation','sentence')
    or p_seed is null or (p_owner is null and p_scope->>'type'<>'shared') or p_length is null or p_length<=0 or p_length>base*4
    or (p_length>=base and p_length%base<>0) or (p_length<base and p_owner is null)
    or jsonb_typeof(p_scope) is distinct from 'object' or coalesce(p_scope->>'type','') not in ('shared','year','test','collection')
    then raise invalid_parameter_value; end if;
  if p_scope->>'type' in ('test','collection') then
    if (p_scope->>'id')::uuid is null or p_scope-array['type','id']<>'{}' then raise invalid_parameter_value; end if;
  elsif p_scope->>'type'='year' then
    if jsonb_typeof(p_scope->'year') is distinct from 'number' or p_scope->>'year' !~ '^[0-9]{4}$'
      or p_scope-array['type','year']<>'{}' then raise invalid_parameter_value; end if;
  elsif p_scope-'type'<>'{}' then raise invalid_parameter_value; end if;

  if p_scope->>'type'='shared' then
    cache_kind:=game_content.pool_cache_kind(p_kind);
    perform game_content.ensure_pool_cache(p_kind);
    select array_agg(row(c.id,c.sources,c.body,c.en,c.vi,c.possible_en,c.possible_vi)::game_content.round_item
      order by md5(p_seed::text||c.id),c.id) into pool
    from game_content.pool_cache c where c.kind=cache_kind;
    from_cache:=pool is not null;
  end if;
  if pool is null then
    select array_agg(row(t.id,t.sources,t.body,t.en,t.vi,t.possible_en,t.possible_vi)::game_content.round_item
      order by md5(p_seed::text||t.id),t.id) into pool
    from game_content.compute_pool(p_kind,p_scope,p_owner,p_seed) t;
  end if;
  n:=coalesce(cardinality(pool),0);
  used:=array_fill(false,array[n]);
  for target in 1..n loop
    item:=pool[target]; salt:=p_seed::text||item.id;
    signature:=case p_kind
      when 'quiz' then jsonb_build_array(game_content.label(item.body->>'word'),game_content.label(item.body->>'partOfSpeech'))::text
      when 'blast' then jsonb_build_array(game_content.label(item.body->>'meaning'),game_content.label(item.body->>'partOfSpeech'))::text
      when 'rain' then jsonb_build_array(game_content.label(item.body->>'meaning'),game_content.label(item.body->>'partOfSpeech'))::text
      when 'collocation' then jsonb_build_array(game_content.label(item.body->>'stem'),game_content.label(item.body->>'meaning'))::text
      when 'grammar' then game_content.label(item.body->>'stem')
      when 'dictation' then game_content.label(item.body->>'transcript')
      else item.id::text end;
    target_word:=case when p_kind in ('blast','rain') then game_content.normal_answer(item.body->>'word') end;
    if used[target] or seen ? signature or seen_words ? target_word then continue; end if;
    source_ids:=item.sources;
    if p_kind in ('grammar','collocation') then
      select array_agg(k order by md5(salt||':choices:'||k),k) into layout from generate_series(0,3) k;
      prompt:=jsonb_build_object('stem',item.body->>'stem') || case when p_kind='collocation' then jsonb_build_object('meaning',item.body->>'meaning') else '{}'::jsonb end ||jsonb_build_object('options',
        array(select item.body->'options'->>k from unnest(layout) k));
      answer_key:=to_jsonb(array_position(layout,(item.body->>'answer')::int)-1);
    elsif p_kind='dictation' then
      prompt:=jsonb_strip_nulls(jsonb_build_object(
        'audioPath',item.body->'audioPath',
        'testId',item.body->'testId',
        'start',item.body->'start',
        'end',item.body->'end',
        'wordLengths',to_jsonb(array(
          select char_length(part)
          from unnest(string_to_array(game_content.normal_answer(item.body->>'transcript'),' ')) part
          where part<>''
        ))
      ));
      answer_key:=jsonb_build_array(item.body->>'transcript')||coalesce(item.body->'variants','[]');
    elsif p_kind='sentence' then
      select s.prompt,s.answer_key into prompt,answer_key from game_content.sentence_layout(item.body,salt) s;
      if not found then continue; end if;
    elsif p_kind='rain' then
      if not item.possible_en <@ item.en then continue; end if;
      prompt:=jsonb_build_object(
        'meaning',item.body->>'meaning',
        'partOfSpeech',item.body->>'partOfSpeech',
        'wordLengths',to_jsonb(array(
          select char_length(part)
          from unnest(string_to_array(game_content.normal_answer(item.body->>'word'),' ')) part
          where part<>''
        ))
      );
      answer_key:=jsonb_build_array(item.body->>'word')||coalesce(item.body->'acceptedAnswers','[]');
    else
      chosen:=array[target];
      offset_idx:=((hashtextextended(salt||':distractors',0) & 2147483647)%n)::int;
      for step in 0..n-1 loop
        candidate_idx:=1+(offset_idx+step)%n; candidate:=pool[candidate_idx];
        if candidate_idx=target or used[candidate_idx] then continue; end if;
        viable:=true;
        foreach prior in array chosen loop
          if p_kind='matching' then
            viable:=not (candidate.en && (pool[prior]).possible_en or candidate.vi && (pool[prior]).possible_vi
              or (pool[prior]).en && candidate.possible_en or (pool[prior]).vi && candidate.possible_vi);
          elsif p_kind='quiz' then
            viable:=not (candidate.vi && (case when prior=target then item.possible_vi else (pool[prior]).vi end));
          else
            viable:=not (candidate.en && (case when prior=target then item.possible_en else (pool[prior]).en end));
          end if;
          exit when not viable;
        end loop;
        if viable then chosen:=array_append(chosen,candidate_idx); end if;
        exit when cardinality(chosen)=4;
      end loop;
      if cardinality(chosen)<4 then continue; end if;
      select array_agg(k order by md5(salt||':choices:'||k),k) into layout from unnest(chosen) k;
      if p_kind='matching' then
        foreach prior in array chosen loop used[prior]:=true; end loop;
        select array_agg(k order by md5(salt||':left:'||k),k) into chosen from unnest(chosen) k;
        prompt:=jsonb_build_object('left',array(select (pool[k]).body->>'word' from unnest(chosen) k),
          'right',array(select (pool[k]).body->>'meaning' from unnest(layout) k));
        answer_key:=to_jsonb(array(select array_position(layout,k)-1 from unnest(chosen) k));
      else
        option_field:=case when p_kind='quiz' then 'meaning' else 'word' end;
        prompt:=jsonb_build_object(case when p_kind='quiz' then 'word' else 'meaning' end,
          case when p_kind='quiz' then item.body->>'word' else item.body->>'meaning' end,
          'partOfSpeech',item.body->>'partOfSpeech','options',array(select (pool[k]).body->>option_field from unnest(layout) k));
        answer_key:=to_jsonb(array_position(layout,target)-1);
      end if;
      source_ids:=array(select u from unnest(chosen) k cross join lateral unnest((pool[k]).sources) u);
    end if;
    -- A cached pool can be a few minutes old: never serve an item hidden or withdrawn since.
    if from_cache and not game_content.pool_sources_live(source_ids) then continue; end if;
    total:=total+1;
    if total>p_length then raise exception 'Short game length must match available rounds'; end if;
    seen:=seen||jsonb_build_object(signature,true);
    if target_word is not null then seen_words:=seen_words||jsonb_build_object(target_word,true); end if;
    return next;
    exit when total=p_length and p_length>=base;
  end loop;
  if total<p_length then raise exception 'Insufficient eligible game rounds (% of %)',total,p_length; end if;
end $$;

create or replace function game_content.new_session(p_kind text, p_mode text, p_scope jsonb, p_length integer, p_players uuid[], p_request uuid, p_owner uuid)
returns uuid
language plpgsql set search_path=pg_catalog as $$
declare
  s game_content.sessions; n int;
  standard int:=case p_kind when 'matching' then 5 when 'dictation' then 5 when 'sentence' then 6 else 10 end;
  duration int:=case p_kind when 'matching' then 30 when 'sentence' then 30 when 'dictation' then 25 when 'blast' then 10 else 15 end;
  t_start timestamptz;
begin
  if p_request is null or p_scope is null or p_length is null or p_length not between 1 and standard*4
    or p_kind is null or p_kind not in ('grammar','dictation','blast','quiz','rain','matching','collocation','sentence')
    or (p_length%standard<>0 and (p_mode<>'solo' or p_length>=standard)) then raise invalid_parameter_value; end if;
  insert into game_content.sessions(request_owner,request_id,kind,mode,scope,length,seconds)
    values(p_owner,p_request,p_kind,p_mode,p_scope,p_length,duration)
    on conflict(request_owner,request_id) do nothing returning * into s;
  if not found then
    select * into strict s from game_content.sessions where request_owner is not distinct from p_owner and request_id=p_request;
    if (s.kind,s.mode,s.scope,s.length) is distinct from (p_kind,p_mode,p_scope,p_length)
      or (select array_agg(user_id order by user_id) from game_content.members where session_id=s.id)
         is distinct from array(select x from unnest(p_players) x order by x) then
      raise exception 'Start request already used with different settings' using errcode='22023';
    end if;
    return s.id;
  end if;
  insert into game_content.members(session_id,user_id) select s.id,x from unnest(p_players) x;
  with built as materialized (
    select r.ordinality,r.prompt,r.answer_key,r.source_ids
    from game_content.build_rounds(p_kind,p_scope,p_length,s.seed,p_owner) with ordinality r
  ), notes as materialized (
    select x.item_id,x.explanation from game_content.grammar_explanations(
      case when p_kind='grammar' then array(select b.source_ids[1] from built b) else '{}'::uuid[] end,p_scope) x
  )
  insert into game_content.rounds(session_id,round_no,prompt,answer_key,source_ids,hide_stamps,explanation)
    select s.id,b.ordinality,b.prompt,b.answer_key,b.source_ids,game_content.hide_stamps(b.source_ids)-'hidden',e.explanation
    from built b left join notes e on e.item_id=b.source_ids[1];
  get diagnostics n = row_count;
  if n<>p_length then raise exception 'Insufficient eligible rounds' using errcode='22023'; end if;
  t_start:=clock_timestamp()+interval '5 seconds';
  update game_content.sessions set starts_at=t_start, deadline=t_start+make_interval(secs=>duration) where id=s.id;
  if p_owner is not null then update game_content.members set last_seen=clock_timestamp() where session_id=s.id; end if;
  return s.id;
end $$;

revoke all on function game_content.compute_pool(text,jsonb,uuid,uuid),game_content.pool_cache_kind(text),
  game_content.refresh_pool_cache(text),game_content.ensure_pool_cache(text),game_content.pool_sources_live(uuid[]),
  game_content.grammar_explanations(uuid[],jsonb) from public,anon,authenticated,service_role;

-- Warm the cache so the first player after deploy does not pay for the rebuild.
select game_content.refresh_pool_cache(k)
  from unnest(array['vocabulary','matching','grammar','collocation','dictation','sentence']) k;

do $$ begin
  if exists(select from pg_extension where extname='pg_cron') then
    perform cron.schedule('game-pool-cache-refresh','*/30 * * * *',
      $cron$select game_content.refresh_pool_cache(k) from unnest(array['vocabulary','matching','grammar','collocation','dictation','sentence']) k$cron$);
  end if;
end $$;

comment on table game_content.pool_cache is 'Seed-independent shared-scope round pools, refreshed by cron every 30 minutes.';
