-- Already-open clients reset via owner-scoped REST DELETE. Preserve that
-- intent while applying the same account serialization as the new reset RPC.
-- Schedule INSERT/UPDATE remain RPC-only, so due evidence cannot be forged.
create function gamification.serialize_legacy_progress_reset() returns trigger
language plpgsql security definer set search_path=pg_catalog as $$
begin
  if current_setting('role',true)='authenticated' then
    if auth.uid() is null or auth.uid()<>old.user_id then raise insufficient_privilege; end if;
    perform gamification.source_gate();
    perform gamification.initialize_account(old.user_id);
    perform 1 from gamification.account_state where user_id=old.user_id for update;
  end if;
  return old;
end $$;
create trigger serialize_legacy_progress_reset before delete on public.user_vocab_progress
  for each row execute function gamification.serialize_legacy_progress_reset();
revoke all on function gamification.serialize_legacy_progress_reset() from public,anon,authenticated,service_role;
grant delete on public.user_vocab_progress to authenticated;
