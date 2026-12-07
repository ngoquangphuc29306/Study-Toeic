create function game_content.normal_answer(t text) returns text language sql immutable strict
set search_path=pg_catalog as $$
  select trim(regexp_replace(regexp_replace(lower(normalize(translate(t,'’‘',''''''),NFC)),
    $re$(?<![[:alnum:]])'|'(?![[:alnum:]])$re$, ' ', 'g'), '[^[:alnum:]'']+', ' ', 'g'))
$$;

create function game_content.game_accuracy(p_kind text,p_key jsonb,p_answer jsonb)
returns numeric language plpgsql immutable set search_path=pg_catalog as $$
declare
  n int; a text; alt text; words text[]; expected text[]; d int[]; diagonal int; old int;
  i int; j int; best numeric:=0;
begin
  if p_answer is null or pg_column_size(p_answer)>16384 then raise invalid_parameter_value; end if;
  if p_kind in ('quiz','grammar','blast','collocation') then
    if p_answer::text !~ '^[0-3]$' then raise invalid_parameter_value; end if;
    return (p_answer=p_key)::int;
  elsif p_kind in ('matching','sentence') then
    n:=case when p_kind='matching' then 4 else jsonb_array_length(p_key->0) end;
    if jsonb_typeof(p_answer)<>'array' then raise invalid_parameter_value; end if;
    if jsonb_array_length(p_answer)<>n or exists(select from jsonb_array_elements(p_answer) v
       where case when v::text ~ '^[0-9]{1,2}$' then v::text::int>=n else v<>'null' or p_kind='sentence' end)
       or exists(select from jsonb_array_elements(p_answer) v where v<>'null' group by v having count(*)>1)
       then raise invalid_parameter_value; end if;
    if p_kind='sentence' then return exists(select from jsonb_array_elements(p_key) v where v=p_answer)::int; end if;
    return (select count(*)/4.0 from generate_series(0,3) k where p_answer->k=p_key->k);
  elsif p_kind in ('rain','dictation') then
    if jsonb_typeof(p_answer)<>'string' or length(p_answer#>>'{}')>2000 then raise invalid_parameter_value; end if;
    a:=game_content.normal_answer(p_answer#>>'{}');
    words:=string_to_array(a,' ');
    for alt in select game_content.normal_answer(v) from jsonb_array_elements_text(p_key) v loop
      if a=alt then return 1; end if;
      if p_kind='rain' or alt='' then continue; end if;
      expected:=string_to_array(alt,' ');
      n:=cardinality(expected);
      -- Each cell counts edits for a prefix of the submitted sentence.
      d:=array(select generate_series(0,cardinality(words)));
      for i in 1..n loop
        diagonal:=d[1]; d[1]:=i;
        for j in 1..cardinality(words) loop
          old:=d[j+1];
          d[j+1]:=least(old+1,d[j]+1,diagonal+(expected[i]<>words[j])::int);
          diagonal:=old;
        end loop;
      end loop;
      best:=greatest(best,1-d[cardinality(d)]::numeric/n);
    end loop;
    return best;
  end if;
  raise invalid_parameter_value;
end $$;

create function game_content.round_points(p_kind text,p_accuracy numeric,p_remaining numeric)
returns numeric language plpgsql immutable strict set search_path=pg_catalog as $$
declare standard int:=case p_kind when 'dictation' then 5 when 'matching' then 5 when 'sentence' then 6 else 10 end;
begin
  if p_accuracy not between 0 and 1 or p_kind not in ('grammar','quiz','blast','rain','collocation','matching','dictation','sentence')
    then raise invalid_parameter_value; end if;
  return p_accuracy*(900 + case when p_accuracy=1 or (p_kind='dictation' and p_accuracy>=.8)
    then 100*greatest(0,least(1,p_remaining)) else 0 end)/standard;
end $$;

revoke all on function game_content.normal_answer(text),game_content.game_accuracy(text,jsonb,jsonb),
  game_content.round_points(text,numeric,numeric) from public,anon,authenticated,service_role;

create function game_content.score_prompt(kind text,key jsonb,submission jsonb,prompt jsonb)
returns numeric language plpgsql immutable set search_path=pg_catalog as $$
declare result numeric:=game_content.game_accuracy(kind,key,submission);
begin
  if kind<>'sentence' or result=1 then return result; end if;
  -- Two identical tiles can trade places without changing what the learner wrote.
  return exists(select from jsonb_array_elements(key) accepted where not exists(
    select from generate_series(0,jsonb_array_length(submission)-1) k
    where prompt->'chunks'->((accepted->>k)::int) is distinct from prompt->'chunks'->((submission->>k)::int)
  ))::int;
end $$;
revoke all on function game_content.score_prompt(text,jsonb,jsonb,jsonb) from public,anon,authenticated,service_role;
