-- Incident containment: restore the pre-Gamification game write path.
-- Keep existing results/receipts; suspend only new game XP capture.
set local lock_timeout='3s';
alter table game_content.submissions disable trigger game_submission_receipt;
create or replace function public.submit_game_answer(p_session uuid,p_round integer,p_answer jsonb,p_revision integer default 1)
returns jsonb language plpgsql security definer set search_path=pg_catalog as $$
begin
 return game_content.submit_game_answer_source(p_session,p_round,p_answer,p_revision);
end $$;
