-- Gate paid/AI-backed calls (vocab AI lookup, dictation Whisper alignment)
-- behind an explicit per-user grant, mirroring the existing game_moderator
-- app_metadata pattern (see game_content.moderator() in
-- 20261207010000_game_content.sql): the owner sets
-- raw_app_meta_data.ai_access = true for a user via the Supabase
-- Dashboard/Admin API — users can never set this on themselves, since
-- app_metadata is only writable through the service-role Admin API.
create or replace function public.has_ai_access() returns boolean
language sql stable set search_path=pg_catalog as $$
  select auth.uid() is not null and (auth.jwt()->'app_metadata'->>'ai_access') = 'true';
$$;

revoke all on function public.has_ai_access() from public, anon, service_role;
grant execute on function public.has_ai_access() to authenticated;
