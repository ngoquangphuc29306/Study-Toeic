-- A multiword vocabulary entry supplies a complete phrase and its Vietnamese
-- meaning. Derive a blank and choices at play time for new ETS and user cards.
-- shortcut: unknown natural alternatives can remain; add editorial review when publishing a quality-certified pool.
create function game_content.auto_collocation_pool(p_scope jsonb,p_owner uuid)
returns table(id uuid,sources uuid[],body jsonb)
language sql stable set search_path=pg_catalog as $$
  with words as materialized (
    select e.item_id id,array[e.item_id] sources,e.payload->>'word' phrase,
      e.payload->>'meaning' meaning,e.test_ids,false private
    from game_content.eligible e where e.kind='vocabulary'
    union all
    select v.id,array[v.id],trim(v.word),trim(v.meaning),'{}'::uuid[],true
    from public.vocabularies v join public.topics t on t.id=v.topic_id
      join public.collections c on c.id=t.collection_id
    where p_scope->>'type'='collection' and c.id=(p_scope->>'id')::uuid
      and c.user_id=p_owner and t.user_id=p_owner and v.user_id=p_owner
  ), phrases as materialized (
    select w.*,split_part(w.phrase,' ',1) head,
      substr(w.phrase,strpos(w.phrase,' ')+1) tail
    from words w where w.phrase ~* '^[a-z][a-z''-]*( [a-z][a-z''-]*){1,5}$'
      and game_content.label(w.meaning)<>''
      and game_content.label(split_part(w.phrase,' ',1)) <> all(array[
        'a','an','the','this','that','these','those','to','for','of','in','on','at',
        'and','or','with','from','by','as','is','are','was','were','be','been',
        'i','you','he','she','it','we','they','my','your','our','their'])
      and concat_ws(' ',w.phrase,w.meaning) !~* '(https?://|www\.)'
  ), heads as materialized (
    select game_content.label(head) head from phrases group by game_content.label(head)
    order by count(*) desc,game_content.label(head) limit 24
  ), known as materialized (
    select game_content.label(tail) tail,array_agg(distinct game_content.label(head)) valid_heads
    from phrases group by game_content.label(tail)
  ), targets as (
    select p.* from phrases p where case p_scope->>'type'
      when 'collection' then p.private
      when 'shared' then not p.private
      when 'test' then not p.private and (p_scope->>'id')::uuid=any(p.test_ids)
      when 'year' then not p.private and exists(select from public.toeic_tests t
        where t.id=any(p.test_ids) and t.year=(p_scope->>'year')::int)
      else false end
  )
  select t.id,t.sources,jsonb_build_object('stem','___ '||t.tail,'meaning',t.meaning,
    'options',to_jsonb(array[t.head]||d.choices),'answer',0)
  from targets t join known k on k.tail=game_content.label(t.tail) cross join lateral (
    select array_agg(choice order by rank) choices from (
      select h.head choice,md5(t.id::text||':'||h.head) rank from heads h
      where h.head<>all(k.valid_heads)
      order by rank limit 3
    ) options
  ) d where cardinality(d.choices)=3
$$;

create or replace function game_content.round_pool(p_kind text,p_scope jsonb,p_owner uuid)
returns table(id uuid,sources uuid[],body jsonb) language plpgsql stable set search_path=pg_catalog as $$
declare scope_type text:=p_scope->>'type'; wanted text:=case when p_kind in ('quiz','blast','rain','matching') then 'vocabulary' else p_kind end;
begin
  if scope_type='collection' then
    if not exists(select from public.collections c where c.id=(p_scope->>'id')::uuid and c.user_id=p_owner)
      then raise insufficient_privilege; end if;
    if wanted not in ('vocabulary','collocation') then raise invalid_parameter_value; end if;
  end if;
  if wanted='collocation' then
    return query select a.id,a.sources,a.body from game_content.auto_collocation_pool(p_scope,p_owner) a;
  end if;
  if scope_type='collection' then
    return query
    with cards as materialized (
      select distinct on (game_content.label(v.word),game_content.label(v.part_of_speech),game_content.label(v.meaning))
        v.id,trim(v.word) word,trim(v.meaning) meaning,trim(v.part_of_speech) pos
      from public.vocabularies v join public.topics t on t.id=v.topic_id
      where t.collection_id=(p_scope->>'id')::uuid and t.user_id=p_owner and v.user_id=p_owner
        and game_content.label(v.word)<>'' and game_content.label(v.meaning)<>''
        and concat_ws(' ',v.word,v.meaning,v.part_of_speech) !~* '(https?://|www\.)'
      order by game_content.label(v.word),game_content.label(v.part_of_speech),game_content.label(v.meaning),v.id
    ), curated as materialized (
      select e.item_id,i.collocation_id,e.payload,i.payload->'collocation' collocation
      from game_content.eligible e join game_content.items i on i.id=e.item_id where e.kind='vocabulary'
    )
    select case when wanted='collocation' then c.collocation_id else v.id end,
      case when wanted='collocation' then array[c.collocation_id,c.item_id,v.id]
        when c.item_id is not null then array[v.id,c.item_id] else array[v.id] end,
      case when wanted='collocation' then c.collocation else
        jsonb_build_object('word',v.word,'meaning',v.meaning,'partOfSpeech',v.pos) ||
        (coalesce(c.payload,'{}') - array['word','meaning','partOfSpeech']) end
    from cards v left join curated c on game_content.label(v.word)=game_content.label(c.payload->>'word')
      and game_content.label(v.pos)=game_content.label(c.payload->>'partOfSpeech')
      and game_content.label(v.meaning)=game_content.label(c.payload->>'meaning')
    where wanted='vocabulary' or c.collocation is not null;
  else
    return query select e.item_id,case when e.kind='collocation' then array[e.item_id,i.id] else array[e.item_id] end,e.payload
    from game_content.eligible e left join game_content.items i on e.kind='collocation' and i.collocation_id=e.item_id
    where e.kind=wanted and (scope_type='shared' or
      (scope_type='test' and (p_scope->>'id')::uuid=any(e.test_ids)) or
      (scope_type='year' and exists(select from public.toeic_tests t where t.id=any(e.test_ids) and t.year=(p_scope->>'year')::int)));
  end if;
end $$;

revoke all on function game_content.auto_collocation_pool(jsonb,uuid) from public,anon,authenticated,service_role;
