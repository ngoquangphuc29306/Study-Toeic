-- Security hardening: every existing public-schema function already ends its
-- migration with an explicit `revoke all ... grant execute ... to authenticated`
-- pair, but nothing enforced that for a *future* migration that forgets one —
-- Postgres's default would silently leave such a function executable by
-- anon/authenticated. Mirror the same default-privilege lockdown already in
-- place for the game_content schema (see 20261207010000_game_content.sql) so a
-- forgotten revoke/grant block fails safe instead of fails open.
alter default privileges in schema public revoke execute on functions from public;
