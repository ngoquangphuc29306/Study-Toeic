-- Gamification foundation hardening. Review follow-up to
-- 20261209000000_gamification_foundation.sql, which is already applied and is
-- therefore not edited: everything here is CREATE OR REPLACE / ALTER / DROP +
-- ADD against objects that migration created, still inside the gamification
-- schema and still touching nothing in public or game_content.
--
-- Seven corrections:
--   1. Validators returned NULL for incomplete JSON, and a CHECK passes on NULL.
--   2. Byte limits counted characters, and JSON values were not type-constrained.
--   3. xp_ledger was protected against UPDATE but not against DELETE.
--   4. A root target could change task_kind under its dependents, and two
--      concurrent transactions could each commit half of an anchor cycle.
--   5. Config pricing could be changed while a first receipt was uncommitted.
--   6. Deferred constraint triggers validated the firing event's NEW image
--      instead of the row's final committed state.
--   7. The SECURITY DEFINER helper was owned by the migration role and relied
--      on that role bypassing RLS, instead of the dedicated NOLOGIN execution
--      owner with narrow grants and explicit internal policies (DB §7).

-- ---------------------------------------------------------------------------
-- 1 + 2. Validators: FALSE (never NULL) for incomplete input, byte-accurate
-- size limits, and the specific business value shapes from the Data Dictionary.
-- ---------------------------------------------------------------------------

-- length() counts characters, so 1,000 three-byte characters slipped past a
-- 2KB budget. Byte limits are byte limits. The coalesce makes a missing or
-- non-object input FALSE rather than NULL, because a CHECK constraint accepts
-- NULL.
create or replace function gamification.is_bounded_object(v jsonb, max_bytes int) returns boolean
language sql immutable parallel safe set search_path=pg_catalog as $$
  select coalesce(jsonb_typeof(v) = 'object' and octet_length(v::text) <= max_bytes, false)
$$;

create or replace function gamification.is_whitelisted_object(v jsonb, allowed text[], max_bytes int) returns boolean
language sql immutable parallel safe set search_path=pg_catalog as $$
  select gamification.is_bounded_object(v, max_bytes)
     and not exists (select from jsonb_object_keys(v) k where k <> all (allowed))
$$;

create or replace function gamification.is_counter_map(m jsonb, allowed text[], max_bytes int) returns boolean
language sql immutable parallel safe set search_path=pg_catalog as $$
  select gamification.is_whitelisted_object(m, allowed, max_bytes)
     and not exists (
       select from jsonb_each(m) e
       where jsonb_typeof(e.value) <> 'number'
          or (e.value #>> '{}') !~ '^[0-9]+$')
$$;

create or replace function gamification.is_distinct_array(v anyarray, max_len int) returns boolean
language sql immutable parallel safe set search_path=pg_catalog as $$
  select coalesce(
    v is not null
    and coalesce(array_ndims(v), 1) = 1
    and cardinality(v) <= max_len
    and cardinality(v) = (select count(distinct x) from unnest(v) x), false)
$$;

-- Every mandatory key must be present with the right JSON type and the
-- approved value, the root and each nested object must carry exactly the
-- approved key set, and anything missing makes the whole predicate FALSE.
create or replace function gamification.is_config_parameters(p jsonb) returns boolean
language sql immutable parallel safe set search_path=pg_catalog as $$
  select coalesce(
    gamification.is_whitelisted_object(p, array[
      'xp_table','base_window_hours','day_qualify_ms','idle_ms','level','bonus_xp','mode_xp'], 16384)
    and (select count(*) from jsonb_object_keys(p)) = 7
    and jsonb_typeof(p -> 'xp_table') = 'string'
    and p ->> 'xp_table' = 'B'
    and jsonb_typeof(p -> 'base_window_hours') = 'number'
    and p ->> 'base_window_hours' = '168'
    and jsonb_typeof(p -> 'day_qualify_ms') = 'number'
    and p ->> 'day_qualify_ms' = '300000'
    and gamification.is_counter_map(p -> 'idle_ms', array['short','long'], 256)
    and (select count(*) from jsonb_object_keys(p -> 'idle_ms')) = 2
    and gamification.is_counter_map(p -> 'level', array['base','step','cap'], 256)
    and (select count(*) from jsonb_object_keys(p -> 'level')) = 3
    and p #>> '{level,base}' = '60'
    and p #>> '{level,step}' = '20'
    and p #>> '{level,cap}' = '300'
    and gamification.is_counter_map(p -> 'bonus_xp', array['due','repair','recall'], 256)
    and (select count(*) from jsonb_object_keys(p -> 'bonus_xp')) = 3
    and p #>> '{bonus_xp,due}' = '1'
    and p #>> '{bonus_xp,repair}' = '1'
    and p #>> '{bonus_xp,recall}' = '2'
    and gamification.is_counter_map(p -> 'mode_xp', gamification.mode_codes(), 2048)
    and (select count(*) from jsonb_object_keys(p -> 'mode_xp'))
        = cardinality(gamification.mode_codes())
    and not exists (
      select from jsonb_each(p -> 'mode_xp') e where (e.value #>> '{}') !~ '^[1-4]$')
  , false)
$$;

create or replace function gamification.is_valid_milestone(p_kind text, p_group text, p_milestone int) returns boolean
language sql immutable parallel safe set search_path=pg_catalog as $$
  select coalesce(case
    when p_kind is null or p_group is null or p_milestone is null or p_milestone <= 0 then false
    when p_kind = 'level' then p_group = 'level'
    when p_kind <> 'badge' then false
    else p_milestone = any (case p_group
      when 'level_journey' then array[5,20,50,100]
      when 'streak_rhythm' then array[7,30,100]
      when 'active_time'   then array[1,10,50]
      when 'recall'        then array[10,30,100]
      when 'repair'        then array[10,30,100]
      when 'words'         then array[50,200,500]
      when 'synonyms'      then array[20,100,300]
      when 'games'         then array[50,200,500]
      when 'toeic'         then array[50,200,500]
      when 'weekly_goals'  then array[1,4,12]
      when 'founder'       then array[1]
      else array[]::int[]
    end)
  end, false)
$$;

-- Receipt evidence: every approved key has exactly one approved value shape.
-- Key presence alone let {"completion":{"unexpected":true}} through.
create or replace function gamification.is_receipt_evidence(v jsonb) returns boolean
language sql immutable parallel safe set search_path=pg_catalog as $$
  select coalesce(
    gamification.is_bounded_object(v, 2048)
    and not exists (
      select from jsonb_each(v) e
      where case e.key
        when 'completion'               then jsonb_typeof(e.value) <> 'boolean'
        when 'independent'              then jsonb_typeof(e.value) <> 'boolean'
        when 'answer_exposed'           then jsonb_typeof(e.value) <> 'boolean'
        when 'new_word_known'           then jsonb_typeof(e.value) <> 'boolean'
        when 'schedule_ref'             then jsonb_typeof(e.value) <> 'string'
                                          or octet_length(e.value #>> '{}') not between 1 and 256
        when 'submitted_answer_version' then jsonb_typeof(e.value) <> 'number'
                                          or (e.value #>> '{}') !~ '^[0-9]+$'
        else true
      end)
  , false)
$$;

-- An ID, a counter, a flag, or a bounded label. Nothing structural.
create or replace function gamification.is_evidence_scalar(x jsonb) returns boolean
language sql immutable parallel safe set search_path=pg_catalog as $$
  select coalesce(
    jsonb_typeof(x) = 'boolean'
    or (jsonb_typeof(x) = 'number' and (x #>> '{}') ~ '^-?[0-9]+$')
    or (jsonb_typeof(x) = 'string' and octet_length(x #>> '{}') between 1 and 256)
  , false)
$$;

-- A range is two such scalars, as a 2-element array or an object of from/to.
create or replace function gamification.is_evidence_range(x jsonb) returns boolean
language sql immutable parallel safe set search_path=pg_catalog as $$
  select coalesce(case jsonb_typeof(x)
    when 'array' then jsonb_array_length(x) = 2
      and not exists (select from jsonb_array_elements(x) e where not gamification.is_evidence_scalar(e.value))
    when 'object' then (select count(*) from jsonb_object_keys(x)) = 2
      and not exists (select from jsonb_object_keys(x) k where k not in ('from','to'))
      and not exists (select from jsonb_each(x) e where not gamification.is_evidence_scalar(e.value))
    else false
  end, false)
$$;

-- Achievement evidence is "chỉ IDs/counters/range" (DB §4.13): a bounded object
-- whose every value is a scalar ID/counter/flag or a range. Group-specific keys
-- stay open, but arbitrary nested documents and rule expressions do not.
create or replace function gamification.is_evidence_ref(v jsonb) returns boolean
language sql immutable parallel safe set search_path=pg_catalog as $$
  select coalesce(
    gamification.is_bounded_object(v, 2048)
    and (select count(*) from jsonb_object_keys(v)) <= 16
    and not exists (
      select from jsonb_each(v) e
      where not gamification.is_evidence_scalar(e.value)
        and not gamification.is_evidence_range(e.value))
  , false)
$$;

alter table gamification.activity_receipts drop constraint activity_receipts_evidence_valid;
alter table gamification.activity_receipts add constraint activity_receipts_evidence_valid
  check (gamification.is_receipt_evidence(evidence));

alter table gamification.achievements drop constraint achievements_evidence_ref_bounded;
alter table gamification.achievements add constraint achievements_evidence_ref_valid
  check (gamification.is_evidence_ref(evidence_ref));

-- ---------------------------------------------------------------------------
-- 3. xp_ledger is append-only against DELETE too, while the auth.users cascade
-- that clears a deleted account must keep working. A cascade reaches the child
-- only after the auth.users row itself is gone, so the owning account's
-- presence distinguishes a direct delete from account deletion.
-- ---------------------------------------------------------------------------

create or replace function gamification.reject_delete_unless_account_gone() returns trigger
language plpgsql security definer set search_path=pg_catalog as $$
begin
  if exists (select from auth.users u where u.id = old.user_id) then
    raise exception 'gamification.% is append-only and cannot be deleted', tg_table_name
      using errcode='23514';
  end if;
  return old;
end $$;

create trigger xp_ledger_no_direct_delete before delete on gamification.xp_ledger
  for each row execute function gamification.reject_delete_unless_account_gone();

-- ---------------------------------------------------------------------------
-- 4 + 6. The target anchor guard now validates the row's final committed state
-- (reloaded by primary key, because a deferred trigger fires at COMMIT after
-- every write in the transaction), revalidates a root's inbound links when the
-- root's own task_kind changes, and serializes anchor changes per account.
-- ---------------------------------------------------------------------------

create or replace function gamification.guard_target_anchor() returns trigger
language plpgsql security definer set search_path=pg_catalog as $$
declare subject gamification.targets;
begin
  -- Without this, two READ COMMITTED transactions can each repoint an
  -- independent root at the other, each still seeing the other root as
  -- self-anchored, and both commit a cycle. Serializing per account means the
  -- second one re-reads the first one's committed anchor and is rejected.
  perform pg_advisory_xact_lock(hashtext('gamification.target_anchor'), hashtext(new.user_id::text));

  select * into subject from gamification.targets t where t.id = new.id;
  -- The row was deleted later in the same transaction; nothing to validate.
  if not found then return null; end if;

  if not exists (
    select from gamification.targets a
    where a.user_id = subject.user_id and a.id = subject.reward_target_id
      and a.reward_target_id = a.id and a.task_kind = subject.task_kind
  ) then
    raise exception 'target % anchor must be a self-anchored target of the same task kind', subject.id
      using errcode='23514';
  end if;

  if subject.reward_target_id <> subject.id and exists (
    select from gamification.targets d
    where d.user_id = subject.user_id and d.reward_target_id = subject.id and d.id <> subject.id
  ) then
    raise exception 'target % delegates its anchor and cannot be an anchor itself', subject.id
      using errcode='23514';
  end if;

  -- Changing a root's task_kind does not fire its dependents' own triggers, so
  -- the root has to check them itself or the links go stale.
  if subject.reward_target_id = subject.id and exists (
    select from gamification.targets d
    where d.user_id = subject.user_id and d.reward_target_id = subject.id and d.id <> subject.id
      and d.task_kind <> subject.task_kind
  ) then
    raise exception 'target % anchors a different task kind and cannot change its own', subject.id
      using errcode='23514';
  end if;

  return null;
end $$;

-- ---------------------------------------------------------------------------
-- 5. Config pricing and receipt creation share a lock, so a config can no
-- longer be repriced while a first receipt is still uncommitted and therefore
-- invisible to the freeze check.
--
-- Source transactions must call gamification.writer_gate(config_id) *before*
-- reading the config's parameters and keep running to commit (TS §2.2's
-- "shared writer gate" is the first lock in the source lock order). The
-- receipt insert trigger takes the same lock as a backstop, which closes the
-- receipt-then-reprice ordering outright; the reprice-then-receipt ordering
-- additionally needs the caller to have taken the gate before its read, which
-- is why the gate is a callable function and not only a trigger.
-- ---------------------------------------------------------------------------

create or replace function gamification.writer_gate(p_config uuid) returns void
language plpgsql set search_path=pg_catalog as $$
begin
  if p_config is null then raise null_value_not_allowed; end if;
  perform pg_advisory_xact_lock_shared(
    hashtext('gamification.config_pricing'), hashtext(p_config::text));
end $$;

create or replace function gamification.hold_config_pricing() returns trigger
language plpgsql security definer set search_path=pg_catalog as $$
begin
  perform gamification.writer_gate(new.config_id);
  return new;
end $$;

create trigger activity_receipts_hold_config_pricing before insert on gamification.activity_receipts
  for each row execute function gamification.hold_config_pricing();

create or replace function gamification.guard_config_after_use() returns trigger
language plpgsql security definer set search_path=pg_catalog as $$
begin
  if (old.effective_at, old.parameters) is not distinct from (new.effective_at, new.parameters) then
    return new;
  end if;
  -- Blocks until every in-flight receipt holding the gate shared has committed
  -- or rolled back; the following read then runs on a fresh snapshot.
  perform pg_advisory_xact_lock(hashtext('gamification.config_pricing'), hashtext(old.id::text));
  if exists (select from gamification.activity_receipts r where r.config_id = old.id) then
    raise exception 'config % is frozen: a receipt was already issued under it', old.id
      using errcode='23514';
  end if;
  return new;
end $$;

-- ---------------------------------------------------------------------------
-- 6. The other two deferred constraint triggers reload their row by primary
-- key as well, so a transaction that writes the same row more than once is
-- judged on its final state rather than on an intermediate NEW image.
-- ---------------------------------------------------------------------------

create or replace function gamification.guard_account_decorations() returns trigger
language plpgsql security definer set search_path=pg_catalog as $$
declare subject gamification.account_state;
begin
  select * into subject from gamification.account_state a where a.user_id = new.user_id;
  if not found then return null; end if;

  if exists (
    select from unnest(subject.selected_badges) b
    where not exists (
      select from gamification.achievements a
      where a.user_id = subject.user_id and a.id = b and a.kind = 'badge' and a.validity = 'valid')
  ) then
    raise exception 'selected badge is not an earned valid badge of this account' using errcode='23514';
  end if;
  if subject.avatar_frame is not null and not exists (
    select from gamification.achievements a
    where a.user_id = subject.user_id and a.kind = 'badge' and a.group_code = 'level_journey'
      and a.milestone = subject.avatar_frame and a.validity = 'valid'
  ) then
    raise exception 'avatar frame % is not unlocked', subject.avatar_frame using errcode='23514';
  end if;
  if subject.title_level is not null and not exists (
    select from gamification.achievements a
    where a.user_id = subject.user_id and a.kind = 'badge' and a.group_code = 'level_journey'
      and a.milestone = subject.title_level and a.validity = 'valid'
  ) then
    raise exception 'title level % is not unlocked', subject.title_level using errcode='23514';
  end if;
  return null;
end $$;

create or replace function gamification.guard_learning_day_axes() returns trigger
language plpgsql security definer set search_path=pg_catalog as $$
declare subject gamification.learning_days;
begin
  select * into subject from gamification.learning_days d
    where d.user_id = new.user_id and d.local_day = new.local_day;
  if not found then return null; end if;

  if subject.legacy_verified and subject.feature_ms = '{}'::jsonb and subject.focus_ms = '{}'::jsonb then
    return null;
  end if;
  if gamification.counter_map_total(subject.feature_ms) <> subject.active_ms
     or gamification.counter_map_total(subject.focus_ms) <> subject.active_ms then
    raise exception 'learning day %/% axes must total active_ms', subject.user_id, subject.local_day
      using errcode='23514';
  end if;
  return null;
end $$;

-- ---------------------------------------------------------------------------
-- 7. Least-privilege ownership for SECURITY DEFINER helpers (DB §7: "owner là
-- role NOLOGIN có grant hẹp... Không cho role đó BYPASSRLS tùy ý; policy nội
-- bộ chỉ đúng bảng/thao tác cần").
--
-- gamification_writer is NOLOGIN, has no role attributes at all (no superuser,
-- no BYPASSRLS, no CREATEROLE), holds grants on exactly the three tables
-- initialize_account touches and exactly the operations it performs, and
-- reaches rows only through the explicit internal policies below. It is the
-- pattern every later task's privileged helper should be owned by.
--
-- The validating triggers are SECURITY DEFINER and stay owned by the migration
-- role, following game_content's trigger functions, so that enforcing an
-- invariant never requires widening this role's read surface.
-- ---------------------------------------------------------------------------

do $$ begin
  if not exists (select from pg_roles where rolname = 'gamification_writer') then
    create role gamification_writer nologin;
  end if;
end $$;

-- Needed to transfer ownership, and so the migration role can still invoke the
-- helper it no longer owns.
grant gamification_writer to current_user;

grant usage on schema gamification to gamification_writer;
grant select on gamification.configs to gamification_writer;
grant select, insert on gamification.account_state to gamification_writer;
grant select, insert on gamification.privacy_history to gamification_writer;
-- Validators reachable from the CHECK constraints on the rows it inserts.
grant execute on function gamification.is_distinct_array(anyarray, int) to gamification_writer;
grant execute on function gamification.milestone_type_codes() to gamification_writer;
grant execute on function gamification.badge_group_codes() to gamification_writer;

-- RLS stays on with FORCE RLS; these are the only policies in the schema and
-- they cover only what the helper does. Row scoping is the helper's own
-- auth.uid()/owner checks plus the primary keys; the role cannot reach any
-- other table at all, with or without a policy.
create policy writer_reads_active_config on gamification.configs
  for select to gamification_writer using (true);
create policy writer_reads_account on gamification.account_state
  for select to gamification_writer using (true);
create policy writer_opens_account on gamification.account_state
  for insert to gamification_writer with check (true);
create policy writer_reads_consent on gamification.privacy_history
  for select to gamification_writer using (true);
create policy writer_opens_consent on gamification.privacy_history
  for insert to gamification_writer with check (true);

-- Managed PostgreSQL requires the recipient to have CREATE for ownership transfer.
grant create on schema gamification to gamification_writer;
alter function gamification.initialize_account(uuid) owner to gamification_writer;
revoke create on schema gamification from gamification_writer;

-- ---------------------------------------------------------------------------
-- Re-assert default deny over everything created above.
-- ---------------------------------------------------------------------------

revoke all on all functions in schema gamification from public, anon, authenticated, service_role;
revoke all on all tables in schema gamification from public, anon, authenticated, service_role;
revoke all on schema gamification from public, anon, authenticated, service_role;
