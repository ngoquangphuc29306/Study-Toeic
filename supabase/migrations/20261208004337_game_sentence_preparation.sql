-- Only the game content queue is changed; saved session snapshots and exam history are untouched.
create table game_content.sentence_preparation_jobs (
  item_id uuid primary key references game_content.items on delete cascade,
  version bigint not null, available_at timestamptz not null
);
revoke all on game_content.sentence_preparation_jobs from public,anon,authenticated,service_role;

create function public.game_sentence_ready(p_test uuid default null)
returns int language sql stable security definer set search_path=pg_catalog as $$
  select count(*)::int from game_content.eligible where kind='sentence'
    and (p_test is null or p_test=any(test_ids))
$$;

create function public.game_sentence_work(p_test uuid default null,p_target int default 24)
returns jsonb language plpgsql security definer set search_path=pg_catalog as $$
declare ready int; candidates jsonb;
begin
  if p_target is null or p_target not between 1 and 24 then raise invalid_parameter_value; end if;
  perform game_content.process_jobs(100);
  ready:=public.game_sentence_ready(p_test);
  if ready>=p_target then return jsonb_build_object('ready',ready,'candidates','[]'::jsonb); end if;
  perform pg_advisory_xact_lock(8082026);
  if (select count(*) from game_content.sentence_preparation_jobs where available_at>clock_timestamp()
    and available_at<=clock_timestamp()+interval '2 minutes')>=24 then
    return jsonb_build_object('ready',ready,'candidates','[]'::jsonb);
  end if;
  with selected as (
    select i.id,i.version,i.raw from game_content.items i
    where i.kind='sentence' and i.state='pending'
      and regexp_count(i.raw->>'text','[A-Za-z]+') between 5 and 18
      and i.raw->>'text' !~ '(_{2,}|https?://|<|>|\[[0-9]+\])'
      and exists(select from game_content.active_sources a where a.item_id=i.id
        and a.source_type in ('question','passage') and (p_test is null or a.test_id=p_test))
      and not exists(select from game_content.sentence_preparation_jobs j where j.item_id=i.id
        and j.version=i.version and j.available_at>clock_timestamp())
    order by i.id limit least(12,p_target-ready+3) for update of i skip locked
  ), leased as (
    insert into game_content.sentence_preparation_jobs as j(item_id,version,available_at)
    select id,version,clock_timestamp()+interval '2 minutes' from selected
    on conflict(item_id) do update set version=excluded.version,available_at=excluded.available_at
    returning item_id
  ) select coalesce(jsonb_agg(jsonb_build_object('id',s.id,'version',s.version,'text',s.raw->>'text')),'[]')
      into candidates from selected s join leased l on l.item_id=s.id;
  return jsonb_build_object('ready',ready,'candidates',candidates);
end $$;

create function public.game_sentence_save(p_items jsonb,p_test uuid default null)
returns int language plpgsql security definer set search_path=pg_catalog as $$
declare item jsonb; i game_content.items; body jsonb;
begin
  if jsonb_typeof(p_items) is distinct from 'array' or jsonb_array_length(p_items)>24 then raise invalid_parameter_value; end if;
  for item in select value from jsonb_array_elements(p_items) loop
    select * into i from game_content.items where id=(item->>'id')::uuid for update;
    if found and i.kind='sentence' and i.state='pending' and i.version=(item->>'version')::bigint
      and exists(select from game_content.active_sources where item_id=i.id) then
      body:=game_content.curated(i,item->'payload');
      if jsonb_array_length(body->'chunks') not between 3 and 12 then raise invalid_parameter_value; end if;
      update game_content.items set state='approved',payload=body,version=version+1 where id=i.id;
      delete from game_content.sentence_preparation_jobs where item_id=i.id;
    end if;
  end loop;
  return public.game_sentence_ready(p_test);
end $$;
revoke all on function public.game_sentence_ready(uuid),public.game_sentence_work(uuid,int),public.game_sentence_save(jsonb,uuid)
  from public,anon,authenticated;
grant execute on function public.game_sentence_ready(uuid),public.game_sentence_work(uuid,int),public.game_sentence_save(jsonb,uuid)
  to service_role;

create function public.game_sentence_release(p_ids uuid[]) returns void
language sql security definer set search_path=pg_catalog as $$
  update game_content.sentence_preparation_jobs set available_at=clock_timestamp()+interval '1 hour'
    where item_id=any(p_ids)
$$;
revoke all on function public.game_sentence_release(uuid[]) from public,anon,authenticated;
grant execute on function public.game_sentence_release(uuid[]) to service_role;

-- A normal game request can warm the next newly imported ETS pool after responding.
create function public.game_sentence_next_test() returns uuid
language sql stable security definer set search_path=pg_catalog as $$
  with ready as (
    select test_id,count(*) n from game_content.eligible e cross join unnest(e.test_ids) test_id
    where e.kind='sentence' group by test_id
  )
  select t.id from public.toeic_tests t left join ready r on r.test_id=t.id
  where t.source='ETS' and t.status='published' and coalesce(r.n,0)<24
    and exists(select from game_content.active_sources a join game_content.items i on i.id=a.item_id
      where a.test_id=t.id and i.kind='sentence' and i.state='pending'
        and regexp_count(i.raw->>'text','[A-Za-z]+') between 5 and 18
        and i.raw->>'text' !~ '(_{2,}|https?://|<|>|\[[0-9]+\])'
        and not exists(select from game_content.sentence_preparation_jobs j where j.item_id=i.id and j.version=i.version
          and j.available_at>clock_timestamp()))
  order by t.year desc,t.id limit 1
$$;
revoke all on function public.game_sentence_next_test() from public,anon,authenticated;
grant execute on function public.game_sentence_next_test() to service_role;
