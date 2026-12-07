-- Align existing pending ETS sentences without changing questions, attempts or results.
create table game_content.dictation_alignment_jobs (
  item_id uuid primary key references game_content.items on delete cascade,
  version bigint not null, available_at timestamptz not null default now()
);
revoke all on game_content.dictation_alignment_jobs from public,anon,authenticated,service_role;

create function public.game_dictation_alignment_work(p_test uuid default null,p_target int default 5)
returns jsonb language plpgsql security definer set search_path=pg_catalog as $$
declare ready int; candidates jsonb;
begin
  if p_target not between 1 and 20 or p_target is null then raise invalid_parameter_value; end if;
  select count(distinct game_content.label(e.payload->>'transcript')) into ready
    from game_content.eligible e where e.kind='dictation' and (p_test is null or p_test=any(e.test_ids));
  if ready>=p_target then return jsonb_build_object('ready',ready,'candidates','[]'::jsonb); end if;
  -- Bound provider concurrency across users; cooldown entries do not hold a lease.
  perform pg_advisory_xact_lock(7072026);
  if (select count(*) from game_content.dictation_alignment_jobs where available_at>clock_timestamp()
    and available_at<=clock_timestamp()+interval '2 minutes')>=4 then
    return jsonb_build_object('ready',ready,'candidates','[]'::jsonb);
  end if;
  with selected as (
    select i.id,i.version,i.raw from game_content.items i
    where i.kind='dictation' and i.state='pending'
      and regexp_count(i.raw->>'transcript','[A-Za-z]+') between 3 and 35
      and exists(select from game_content.active_sources a where a.item_id=i.id and a.source_type in ('question','passage')
        and (p_test is null or a.test_id=p_test))
      and not exists(select from game_content.dictation_alignment_jobs j where j.item_id=i.id
        and j.version=i.version and j.available_at>clock_timestamp())
    order by case when exists(select from game_content.dictation_audio_cache c where c.path=i.raw->>'audioPath') then 0 else 1 end,
      case when exists(select from game_content.links l join public.toeic_questions q on q.id=l.source_id
      where l.item_id=i.id and q.part=2) then 0 else 1 end,i.id
    limit least(2,p_target-ready) for update of i skip locked
  ), leased as (
    insert into game_content.dictation_alignment_jobs as j(item_id,version,available_at)
    select id,version,clock_timestamp()+interval '2 minutes' from selected
    on conflict(item_id) do update set version=excluded.version,available_at=excluded.available_at
    returning item_id
  ) select coalesce(jsonb_agg(jsonb_build_object('id',s.id,'version',s.version,
    'transcript',s.raw->>'transcript','audioPath',s.raw->>'audioPath','testId',s.raw->>'testId')),'[]')
    into candidates from selected s join leased l on l.item_id=s.id;
  return jsonb_build_object('ready',ready,'candidates',candidates);
end $$;

create function public.game_dictation_alignment_finish(p_item uuid,p_version bigint,p_start numeric default null,p_end numeric default null)
returns boolean language plpgsql security definer set search_path=pg_catalog as $$
declare i game_content.items;
begin
  select * into i from game_content.items where id=p_item for update;
  if not found or i.version<>p_version or i.kind<>'dictation' or i.state<>'pending'
    or not exists(select from game_content.active_sources where item_id=i.id) then return false; end if;
  if p_start is null or p_end is null then
    update game_content.dictation_alignment_jobs set available_at=clock_timestamp()+interval '1 hour' where item_id=i.id;
    return false;
  end if;
  if p_start::text in ('NaN','Infinity','-Infinity') or p_end::text in ('NaN','Infinity','-Infinity')
    or p_start<0 or p_end<=p_start or p_end-p_start>25 then raise invalid_parameter_value; end if;
  update game_content.items set state='approved',version=version+1,
    payload=(raw-'wholeSource')||jsonb_build_object('start',p_start,'end',p_end,'alignment','exact-word-timestamps') where id=i.id;
  delete from game_content.dictation_alignment_jobs where item_id=i.id;
  return true;
end $$;
revoke all on function public.game_dictation_alignment_work(uuid,int),public.game_dictation_alignment_finish(uuid,bigint,numeric,numeric)
  from public,anon,authenticated;
grant execute on function public.game_dictation_alignment_work(uuid,int),public.game_dictation_alignment_finish(uuid,bigint,numeric,numeric)
  to service_role;

create table game_content.dictation_audio_cache (
  path text primary key, etag text not null, recognition jsonb not null,
  check(length(path)<=2000 and length(etag)<=200 and octet_length(recognition::text)<=500000)
);
revoke all on game_content.dictation_audio_cache from public,anon,authenticated,service_role;
create function public.game_dictation_audio_cache(p_path text,p_etag text,p_recognition jsonb default null)
returns jsonb language plpgsql security definer set search_path=pg_catalog as $$
declare cached jsonb;
begin
  if p_recognition is not null then
    if jsonb_typeof(p_recognition->'words') is distinct from 'array'
      or jsonb_typeof(p_recognition->'duration') is distinct from 'number' then raise invalid_parameter_value; end if;
    insert into game_content.dictation_audio_cache values(p_path,p_etag,p_recognition)
      on conflict(path) do update set etag=excluded.etag,recognition=excluded.recognition;
  end if;
  select recognition into cached from game_content.dictation_audio_cache where path=p_path and etag=p_etag;
  return cached;
end $$;
revoke all on function public.game_dictation_audio_cache(text,text,jsonb) from public,anon,authenticated;
grant execute on function public.game_dictation_audio_cache(text,text,jsonb) to service_role;

create function public.game_dictation_alignment_related(p_item uuid)
returns table(id uuid,version bigint,transcript text)
language sql stable security definer set search_path=pg_catalog as $$
  select i.id,i.version,i.raw->>'transcript' from game_content.items i
    join game_content.items target on target.id=p_item and target.kind='dictation'
  where i.kind='dictation' and i.state='pending'
    and i.raw->>'audioPath'=target.raw->>'audioPath' and i.raw->>'testId'=target.raw->>'testId'
    and exists(select from game_content.active_sources a where a.item_id=i.id)
  order by i.id limit 100
$$;
revoke all on function public.game_dictation_alignment_related(uuid) from public,anon,authenticated;
grant execute on function public.game_dictation_alignment_related(uuid) to service_role;

create function public.game_dictation_alignment_save_batch(p_items jsonb)
returns int language plpgsql security definer set search_path=pg_catalog as $$
declare item jsonb; saved int:=0;
begin
  if jsonb_typeof(p_items) is distinct from 'array' or jsonb_array_length(p_items)>100 then raise invalid_parameter_value; end if;
  for item in select value from jsonb_array_elements(p_items) loop
    if public.game_dictation_alignment_finish((item->>'id')::uuid,(item->>'version')::bigint,
      (item->>'start')::numeric,(item->>'end')::numeric) then saved:=saved+1; end if;
  end loop;
  return saved;
end $$;
revoke all on function public.game_dictation_alignment_save_batch(jsonb) from public,anon,authenticated;
grant execute on function public.game_dictation_alignment_save_batch(jsonb) to service_role;

create function public.game_dictation_alignment_ready(p_test uuid default null)
returns int language sql stable security definer set search_path=pg_catalog as $$
  select count(distinct game_content.label(payload->>'transcript'))::int from game_content.eligible
  where kind='dictation' and (p_test is null or p_test=any(test_ids))
$$;
revoke all on function public.game_dictation_alignment_ready(uuid) from public,anon,authenticated;
grant execute on function public.game_dictation_alignment_ready(uuid) to service_role;
