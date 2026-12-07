-- Generic per-user sliding-window rate limiter for server routes that call
-- metered external APIs (TOEIC AI lookup, game dictation audio alignment).
-- All access goes through check_rate_limit(); the table itself grants
-- nothing to anon/authenticated so a user cannot read or clear their own
-- (or anyone else's) hit counters directly.

create table if not exists public.rate_limit_hits (
  user_id uuid not null references auth.users on delete cascade,
  bucket text not null,
  window_start timestamptz not null,
  hit_count int not null default 0,
  primary key (user_id, bucket, window_start)
);

alter table public.rate_limit_hits enable row level security;
alter table public.rate_limit_hits force row level security;

revoke all on table public.rate_limit_hits from public, anon, authenticated;

create or replace function public.check_rate_limit(p_bucket text, p_limit int, p_window_seconds int)
returns boolean
language plpgsql security definer set search_path=pg_catalog as $$
declare actor uuid:=auth.uid(); ws timestamptz; cnt int;
begin
  if actor is null then raise insufficient_privilege; end if;
  if p_bucket is null or char_length(p_bucket) not between 1 and 64 then raise invalid_parameter_value; end if;
  if p_limit is null or p_limit < 1 or p_window_seconds is null or p_window_seconds < 1 then raise invalid_parameter_value; end if;

  ws := to_timestamp(floor(extract(epoch from clock_timestamp()) / p_window_seconds) * p_window_seconds);

  insert into public.rate_limit_hits(user_id, bucket, window_start, hit_count)
    values (actor, p_bucket, ws, 1)
    on conflict (user_id, bucket, window_start) do update set hit_count = rate_limit_hits.hit_count + 1
    returning hit_count into cnt;

  -- Best-effort cleanup of this user+bucket's expired windows (self-scoped, cheap).
  delete from public.rate_limit_hits
    where user_id = actor and bucket = p_bucket and window_start < ws - make_interval(secs => p_window_seconds * 4);

  return cnt <= p_limit;
end $$;

revoke all on function public.check_rate_limit(text,int,int) from public, anon, authenticated, service_role;
grant execute on function public.check_rate_limit(text,int,int) to authenticated;
