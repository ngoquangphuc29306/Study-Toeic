-- Round generation runs once per session in the lifecycle transaction. Only snapshots leave it.
create type game_content.round_item as (
  id uuid, sources uuid[], body jsonb, en text[], vi text[], possible_en text[], possible_vi text[]
);

create function game_content.round_pool(p_kind text,p_scope jsonb,p_owner uuid)
returns table(id uuid,sources uuid[],body jsonb) language plpgsql stable set search_path=pg_catalog as $$
declare scope_type text:=p_scope->>'type'; wanted text:=case when p_kind in ('quiz','blast','rain','matching') then 'vocabulary' else p_kind end;
begin
  if scope_type='collection' then
    if not exists(select from public.collections c where c.id=(p_scope->>'id')::uuid and c.user_id=p_owner)
      then raise insufficient_privilege; end if;
    if wanted not in ('vocabulary','collocation') then raise invalid_parameter_value; end if;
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
    -- Private free-text collocations have no reviewed distractors or verified blank.
    where wanted='vocabulary' or c.collocation is not null;
  else
    return query select e.item_id,case when e.kind='collocation' then array[e.item_id,i.id] else array[e.item_id] end,e.payload
    from game_content.eligible e left join game_content.items i on e.kind='collocation' and i.collocation_id=e.item_id
    where e.kind=wanted and (scope_type='shared' or
      (scope_type='test' and (p_scope->>'id')::uuid=any(e.test_ids)) or
      (scope_type='year' and exists(select from public.toeic_tests t where t.id=any(e.test_ids) and t.year=(p_scope->>'year')::int)));
  end if;
end $$;

-- Starting with the seeded arrangement, visit unique text permutations until one is unsolved.
-- At most the number of reviewed orders plus one attempts, including identical-chunk cases.
create function game_content.sentence_layout(body jsonb,salt text)
returns table(prompt jsonb,answer_key jsonb) language plpgsql immutable set search_path=pg_catalog as $$
declare chunks jsonb:=body->'chunks'; n int:=jsonb_array_length(chunks); layout int[]; labels text[];
  valid_labels jsonb; pivot int; successor int; tmp int;
begin
  select array_agg(i order by md5(salt||':'||i),i),array_agg(game_content.label(chunks->>i) order by i)
    into layout,labels from generate_series(0,n-1) i;
  select jsonb_agg((select jsonb_agg(labels[v::int+1] order by pos)
    from jsonb_array_elements_text(o) with ordinality x(v,pos))) into valid_labels from jsonb_array_elements(body->'orders') o;
  for attempt in 0..jsonb_array_length(valid_labels) loop
    if not exists(select from jsonb_array_elements(valid_labels) o where
      o=to_jsonb(array(select labels[i+1] from unnest(layout) i))) then
      prompt:=jsonb_build_object('chunks',array(select chunks->>i from unnest(layout) i));
      select jsonb_agg((select jsonb_agg(array_position(layout,v::int)-1 order by pos)
        from jsonb_array_elements_text(o) with ordinality x(v,pos)) order by seq)
        into answer_key from jsonb_array_elements(body->'orders') with ordinality a(o,seq);
      return next; return;
    end if;
    pivot:=n-1;
    while pivot>0 and labels[layout[pivot]+1] collate "C">=labels[layout[pivot+1]+1] collate "C" loop pivot:=pivot-1; end loop;
    if pivot>0 then
      successor:=n;
      while labels[layout[successor]+1] collate "C"<=labels[layout[pivot]+1] collate "C" loop successor:=successor-1; end loop;
      tmp:=layout[pivot]; layout[pivot]:=layout[successor]; layout[successor]:=tmp;
    end if;
    layout:=layout[1:pivot] || array(select layout[k] from generate_series(n,pivot+1,-1) k);
  end loop;
end $$;

create function game_content.build_rounds(p_kind text,p_scope jsonb,p_length int,p_seed uuid,p_owner uuid)
returns table(prompt jsonb,answer_key jsonb,source_ids uuid[])
language plpgsql stable set search_path=pg_catalog as $$
declare
  base int:=case p_kind when 'matching' then 5 when 'dictation' then 5 when 'sentence' then 6 else 10 end;
  pool game_content.round_item[]; n int; item game_content.round_item; candidate game_content.round_item;
  chosen int[]; used boolean[]; prior int; candidate_idx int; offset_idx int; target int;
  layout int[]; salt text; seen jsonb:='{}'; seen_words jsonb:='{}'; signature text; target_word text; option_field text;
  total int:=0; viable boolean;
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

  -- Build the scoped pool once. Cross-sense lookup prevents an alternative translation
  -- of the target from reappearing as a distractor via a completely different card.
  with candidates as materialized (select * from game_content.round_pool(p_kind,p_scope,p_owner)),
  scoped as materialized (
    -- Matching shows no part of speech; identical visible pairs occupy one slot.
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
  select array_agg(row(t.id,t.sources,t.body,t.en,t.vi,w.possible_en,m.possible_vi)::game_content.round_item
    order by md5(p_seed::text||t.id),t.id) into pool from terms t
    left join words w on w.id=t.id left join meanings m on m.id=t.id;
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
      prompt:=jsonb_strip_nulls(jsonb_build_object('audioPath',item.body->'audioPath','testId',item.body->'testId','start',item.body->'start','end',item.body->'end'));
      answer_key:=jsonb_build_array(item.body->>'transcript')||coalesce(item.body->'variants','[]');
    elsif p_kind='sentence' then
      select s.prompt,s.answer_key into prompt,answer_key from game_content.sentence_layout(item.body,salt) s;
      if not found then continue; end if;
    elsif p_kind='rain' then
      if not item.possible_en <@ item.en then continue; end if;
      prompt:=jsonb_build_object('meaning',item.body->>'meaning','partOfSpeech',item.body->>'partOfSpeech');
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
        -- Both columns get their own permutation. The key maps left slot to right slot.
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
    total:=total+1;
    if total>p_length then raise exception 'Short game length must match available rounds'; end if;
    seen:=seen||jsonb_build_object(signature,true);
    if target_word is not null then seen_words:=seen_words||jsonb_build_object(target_word,true); end if;
    return next;
    exit when total=p_length and p_length>=base;
  end loop;
  if total<p_length then raise exception 'Insufficient eligible game rounds (% of %)',total,p_length; end if;
end $$;

revoke all on function game_content.round_pool(text,jsonb,uuid),game_content.sentence_layout(jsonb,text),
  game_content.build_rounds(text,jsonb,int,uuid,uuid) from public,anon,authenticated,service_role;
