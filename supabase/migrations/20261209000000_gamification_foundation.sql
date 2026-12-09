-- Gamification foundation: a private schema nothing is granted on, the owner/
-- source identity keys, the writer epoch, the TRIAL XP/Level config, and the
-- one-time account initialization.
--
-- Security pattern is copied from game_content (20261207010000_game_content.sql)
-- and rate_limit_hits (20261207150000_api_rate_limits.sql): the schema is never
-- exposed to PostgREST, every table is revoked from public/anon/authenticated/
-- service_role and runs with RLS + FORCE RLS and no policies, and every
-- privileged function is SECURITY DEFINER with a fixed search_path=pg_catalog
-- and schema-qualified identifiers. Access happens exclusively through RPCs
-- added by later migrations; there are no direct table grants, now or later.
--
-- This migration only CREATEs objects inside the new gamification schema. It
-- does not touch public, game_content or any existing table.

create schema gamification;
revoke all on schema gamification from public, anon, authenticated;
-- public's default-privilege lockdown does not extend to another schema, so a
-- future migration that forgets its revoke/grant pair fails safe here too.
alter default privileges in schema gamification revoke execute on functions from public;

-- ---------------------------------------------------------------------------
-- Immutable validators. Cross-table invariants are deferred constraint
-- triggers further down; these are single-row shape checks only.
-- ---------------------------------------------------------------------------

-- The task modes XP level B is defined for (P03_XP_ECONOMY §2, TS §3.1). One
-- source of truth for both the config validator and activity_receipts.mode.
create function gamification.mode_codes() returns text[]
language sql immutable parallel safe set search_path=pg_catalog as $$
  select array[
    'flashcard','vocab_quiz','typing','pronunciation',
    'synonym_quiz','synonym_match','synonym_multi','synonym_typing',
    'game_grammar','game_blast','game_quiz','game_rain','game_match',
    'game_collocation','game_sentence','game_dictation',
    'toeic_part12','toeic_part34','toeic_part5','toeic_part67'
  ]
$$;

-- The eleven approved badge groups (BUSINESS_RULES "Danh mục áp dụng cho
-- BR-BADGE-01 và BR-BADGE-02"), in catalog order.
create function gamification.badge_group_codes() returns text[]
language sql immutable parallel safe set search_path=pg_catalog as $$
  select array[
    'level_journey','streak_rhythm','active_time','recall','repair',
    'words','synonyms','games','toeic','weekly_goals','founder'
  ]
$$;

-- Milestone types a learner may pre-authorize for sharing: the badge groups
-- plus the level history group.
create function gamification.milestone_type_codes() returns text[]
language sql immutable parallel safe set search_path=pg_catalog as $$
  select gamification.badge_group_codes() || array['level']
$$;

create function gamification.is_bounded_object(v jsonb, max_bytes int) returns boolean
language sql immutable parallel safe set search_path=pg_catalog as $$
  select jsonb_typeof(v) = 'object' and length(v::text) <= max_bytes
$$;

-- A bounded object whose keys all come from a fixed whitelist. CHECK
-- constraints may not contain subqueries, so key iteration lives in here.
create function gamification.is_whitelisted_object(v jsonb, allowed text[], max_bytes int) returns boolean
language sql immutable parallel safe set search_path=pg_catalog as $$
  select gamification.is_bounded_object(v, max_bytes)
     and not exists (select from jsonb_object_keys(v) k where k <> all (allowed))
$$;

-- Every key is whitelisted and every value is a non-negative integer.
create function gamification.is_counter_map(m jsonb, allowed text[], max_bytes int) returns boolean
language sql immutable parallel safe set search_path=pg_catalog as $$
  select gamification.is_whitelisted_object(m, allowed, max_bytes)
     and not exists (
       select from jsonb_each(m) e
       where jsonb_typeof(e.value) <> 'number'
          or (e.value #>> '{}') !~ '^[0-9]+$')
$$;

create function gamification.counter_map_total(m jsonb) returns bigint
language sql immutable parallel safe set search_path=pg_catalog as $$
  select coalesce(sum((e.value #>> '{}')::bigint), 0) from jsonb_each(m) e
$$;

create function gamification.is_distinct_array(v anyarray, max_len int) returns boolean
language sql immutable parallel safe set search_path=pg_catalog as $$
  select v is not null
     and coalesce(array_ndims(v), 1) = 1
     and cardinality(v) <= max_len
     and cardinality(v) = (select count(distinct x) from unnest(v) x)
$$;

-- The TRIAL config shape: the complete XP table B keyed by task mode, plus the
-- approved Level curve min(60+20*(L-1),300) and the fixed business constants.
create function gamification.is_config_parameters(p jsonb) returns boolean
language sql immutable parallel safe set search_path=pg_catalog as $$
  select gamification.is_bounded_object(p, 16384)
     and p ->> 'xp_table' = 'B'
     and p ->> 'base_window_hours' = '168'
     and p ->> 'day_qualify_ms' = '300000'
     and p #>> '{level,base}' = '60'
     and p #>> '{level,step}' = '20'
     and p #>> '{level,cap}' = '300'
     and p #>> '{bonus_xp,due}' = '1'
     and p #>> '{bonus_xp,repair}' = '1'
     and p #>> '{bonus_xp,recall}' = '2'
     and (p #>> '{idle_ms,short}') ~ '^[0-9]+$'
     and (p #>> '{idle_ms,long}') ~ '^[0-9]+$'
     and jsonb_typeof(p -> 'mode_xp') = 'object'
     and (select count(*) from jsonb_object_keys(p -> 'mode_xp'))
         = cardinality(gamification.mode_codes())
     and not exists (
       select from jsonb_each(p -> 'mode_xp') e
       where e.key <> all (gamification.mode_codes())
          or jsonb_typeof(e.value) <> 'number'
          or (e.value #>> '{}') !~ '^[1-4]$')
$$;

-- Milestones allowed per achievement group. Level history accepts any level;
-- badges accept only the approved tiers of their own group.
create function gamification.is_valid_milestone(p_kind text, p_group text, p_milestone int) returns boolean
language sql immutable parallel safe set search_path=pg_catalog as $$
  select case
    when p_milestone is null or p_milestone <= 0 then false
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
  end
$$;

-- ---------------------------------------------------------------------------
-- 4.1 configs — versioned XP/Level configuration and the writer epoch.
-- ---------------------------------------------------------------------------

create table gamification.configs (
  id uuid primary key default gen_random_uuid(),
  effective_at timestamptz not null unique,
  is_active boolean not null default false,
  writer_epoch bigint not null unique,
  parameters jsonb not null,
  validation_status text not null default 'trial',
  created_at timestamptz not null default clock_timestamp(),
  constraint configs_writer_epoch_positive check (writer_epoch > 0),
  constraint configs_parameters_valid check (gamification.is_config_parameters(parameters)),
  constraint configs_validation_status_known check (validation_status in ('trial','validated'))
);
-- Partial unique: at most one active writer generation, many inactive versions.
create unique index configs_single_active on gamification.configs(is_active) where is_active;

-- ---------------------------------------------------------------------------
-- 4.19 adjustments — created before anything that references it, so the FKs
-- from xp_ledger and achievements resolve without a later ALTER TABLE.
-- Only T15's admin RPCs ever write here.
-- ---------------------------------------------------------------------------

create table gamification.adjustments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  -- Deleting an admin keeps the audit row but drops the actor identity.
  actor_id uuid references auth.users(id) on delete set null,
  request_key uuid not null,
  object_kind text not null,
  object_key text not null,
  reason text not null,
  before_state jsonb not null,
  after_state jsonb not null,
  expected_version bigint not null,
  created_at timestamptz not null default clock_timestamp(),
  constraint adjustments_request_key_unique unique (user_id, request_key),
  constraint adjustments_owner_key unique (user_id, id),
  constraint adjustments_object_kind_known check
    (object_kind in ('target','receipt','time','day','goal','achievement','period')),
  constraint adjustments_object_key_bounded check (length(object_key) <= 256),
  constraint adjustments_reason_required check (length(reason) between 1 and 1000),
  constraint adjustments_before_state_bounded check (gamification.is_bounded_object(before_state, 8192)),
  constraint adjustments_after_state_bounded check (gamification.is_bounded_object(after_state, 8192)),
  constraint adjustments_expected_version_nonnegative check (expected_version >= 0)
);
create index adjustments_audit on gamification.adjustments(user_id, created_at desc);

-- ---------------------------------------------------------------------------
-- 4.2 account_state — one row per learner, derived totals and settings.
-- ---------------------------------------------------------------------------

create table gamification.account_state (
  user_id uuid primary key references auth.users(id) on delete cascade,
  initialized_at timestamptz not null default clock_timestamp(),
  xp_started_at timestamptz not null,
  total_xp bigint not null default 0,
  total_active_ms bigint not null default 0,
  source_version bigint not null default 0,
  derived_version bigint not null default 0,
  privacy_version bigint not null default 0,
  reminder_enabled boolean not null default false,
  reminder_days smallint[] not null default '{}',
  reminder_time time,
  reminder_paused boolean not null default false,
  last_reminder_day date,
  celebration_enabled boolean not null default true,
  selected_badges uuid[] not null default '{}',
  avatar_frame integer,
  title_level integer,
  auto_share_types text[] not null default '{}',
  last_status_seen_version bigint not null default 0,
  time_paused boolean not null default false,
  time_control_version bigint not null default 0,
  time_control_changed_at timestamptz not null default clock_timestamp(),
  baseline_active_ms bigint not null default 0,
  constraint account_state_total_xp_nonnegative check (total_xp >= 0),
  constraint account_state_total_active_ms_nonnegative check (total_active_ms >= 0),
  constraint account_state_source_version_nonnegative check (source_version >= 0),
  -- Derived totals never claim to have processed more than the source offers.
  constraint account_state_derived_version_range check (derived_version between 0 and source_version),
  constraint account_state_privacy_version_nonnegative check (privacy_version >= 0),
  constraint account_state_reminder_days_valid check
    (gamification.is_distinct_array(reminder_days, 7) and reminder_days <@ array[1,2,3,4,5,6,7]::smallint[]),
  constraint account_state_reminder_time_required check (not reminder_enabled or reminder_time is not null),
  constraint account_state_selected_badges_valid check (gamification.is_distinct_array(selected_badges, 3)),
  constraint account_state_avatar_frame_known check (avatar_frame is null or avatar_frame in (5,20,50,100)),
  constraint account_state_title_level_known check (title_level is null or title_level in (5,20,50,100)),
  constraint account_state_auto_share_types_valid check
    (gamification.is_distinct_array(auto_share_types, 12)
     and auto_share_types <@ gamification.milestone_type_codes()),
  constraint account_state_last_status_seen_nonnegative check (last_status_seen_version >= 0),
  constraint account_state_time_control_version_nonnegative check (time_control_version >= 0),
  constraint account_state_baseline_active_ms_nonnegative check (baseline_active_ms >= 0)
);

-- ---------------------------------------------------------------------------
-- 4.3 targets — per-account learning task identity and the reward anchor.
-- ---------------------------------------------------------------------------

create table gamification.targets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  identity_key bytea not null,
  task_kind text not null,
  sense_status text not null default 'unresolved',
  -- Self-anchored when independent; the FK carries user_id so an anchor can
  -- never be borrowed from another account.
  reward_target_id uuid not null,
  anchor_linked_at timestamptz,
  mapping_version bigint not null default 1,
  created_at timestamptz not null default clock_timestamp(),
  constraint targets_owner_key unique (user_id, id),
  constraint targets_identity_unique unique (user_id, identity_key),
  constraint targets_identity_key_length check (octet_length(identity_key) = 32),
  constraint targets_task_kind_known check
    (task_kind in ('vocabulary','synonym','toeic','grammar','collocation','sentence','dictation')),
  constraint targets_sense_status_known check (sense_status in ('unresolved','confirmed')),
  constraint targets_mapping_version_positive check (mapping_version > 0),
  constraint targets_reward_anchor_fkey foreign key (user_id, reward_target_id)
    references gamification.targets(user_id, id) deferrable initially deferred
);

-- ---------------------------------------------------------------------------
-- 4.4 target_aliases — stable source keys that resolve to a confirmed target.
-- ---------------------------------------------------------------------------

create table gamification.target_aliases (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  source_kind text not null,
  source_key text not null,
  target_id uuid not null,
  created_at timestamptz not null default clock_timestamp(),
  constraint target_aliases_source_unique unique (user_id, source_kind, source_key),
  constraint target_aliases_source_kind_known check (source_kind in (
    'vocabulary','sentence','synonym_relation','game_item',
    'toeic_question','toeic_passage','phrase_fallback','fingerprint')),
  constraint target_aliases_source_key_bounded check (length(source_key) between 1 and 256),
  constraint target_aliases_target_fkey foreign key (user_id, target_id)
    references gamification.targets(user_id, id) deferrable initially deferred
);
create index target_aliases_by_target on gamification.target_aliases(user_id, target_id);

-- ---------------------------------------------------------------------------
-- 4.18 privacy_history — the four public toggles, all default off.
-- ---------------------------------------------------------------------------

create table gamification.privacy_history (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  version bigint not null,
  valid_from timestamptz not null default clock_timestamp(),
  valid_until timestamptz,
  leaderboard boolean not null default false,
  hall boolean not null default false,
  activity boolean not null default false,
  profile boolean not null default false,
  constraint privacy_history_version_unique unique (user_id, version),
  constraint privacy_history_version_nonnegative check (version >= 0),
  constraint privacy_history_window_ordered check (valid_until is null or valid_until > valid_from)
);
-- Partial unique: exactly one open consent row is the current one.
create unique index privacy_history_current on gamification.privacy_history(user_id)
  where valid_until is null;
create index privacy_history_timeline on gamification.privacy_history(user_id, valid_from desc);

-- ---------------------------------------------------------------------------
-- 4.5 activity_receipts — the minimal, source-independent evidence of a turn.
-- No FK to review_logs/vocabularies/attempts: those cascade on content
-- deletion and do not cover game/TOEIC/synonym sources (DB §4.5).
-- ---------------------------------------------------------------------------

create table gamification.activity_receipts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  source_kind text not null,
  source_key text not null,
  source_version bigint not null,
  payload_hash bytea not null,
  target_id uuid not null,
  reward_target_id uuid not null,
  mapping_version bigint not null,
  -- gamification.study_sessions arrives in T06; that task adds the deferrable
  -- composite FK (user_id, session_id) once the table exists. Nothing writes
  -- this column before then.
  session_id uuid,
  occurred_at timestamptz not null,
  received_at timestamptz not null default clock_timestamp(),
  local_day date not null,
  config_id uuid not null,
  mode text not null,
  repair_error_receipt_id uuid,
  repair_consumed_at timestamptz,
  repair_claim_valid boolean not null default false,
  recall_support_receipt_id uuid,
  recall_confirmed_at timestamptz,
  recall_claim_valid boolean not null default false,
  due_at_before timestamptz,
  due_eligible boolean not null default false,
  rating text,
  objective_correct boolean,
  evidence jsonb not null default '{}',
  validity text not null default 'valid',
  processing_status text not null default 'pending',
  processed_version bigint not null default 0,
  retry_at timestamptz,
  error_code text,
  constraint activity_receipts_owner_key unique (user_id, id),
  constraint activity_receipts_source_unique unique (user_id, source_kind, source_key),
  constraint activity_receipts_source_kind_known check (source_kind in
    ('vocabulary_rating','synonym_unit','game_unit','toeic_practice','toeic_exam')),
  constraint activity_receipts_source_key_bounded check (length(source_key) between 1 and 256),
  constraint activity_receipts_source_version_nonnegative check (source_version >= 0),
  constraint activity_receipts_payload_hash_length check (octet_length(payload_hash) = 32),
  constraint activity_receipts_mapping_version_positive check (mapping_version > 0),
  -- The business day is always derived from the server timestamp, never sent
  -- by a client.
  constraint activity_receipts_local_day_derived check
    (local_day = (occurred_at at time zone 'Asia/Ho_Chi_Minh')::date),
  constraint activity_receipts_mode_known check (mode = any (gamification.mode_codes())),
  constraint activity_receipts_repair_pair check
    (repair_consumed_at is null or repair_error_receipt_id is not null),
  constraint activity_receipts_repair_consumed_at_anchored check
    (repair_consumed_at is null or repair_consumed_at = occurred_at),
  constraint activity_receipts_repair_claim_backed check
    (not repair_claim_valid or (repair_error_receipt_id is not null and repair_consumed_at is not null)),
  constraint activity_receipts_recall_pair check
    (recall_confirmed_at is null or recall_support_receipt_id is not null),
  constraint activity_receipts_recall_claim_backed check
    (not recall_claim_valid or (recall_support_receipt_id is not null and recall_confirmed_at is not null)),
  constraint activity_receipts_rating_known check
    (rating is null or rating in ('again','hard','good','easy','mastered')),
  constraint activity_receipts_evidence_valid check (gamification.is_whitelisted_object(
    evidence,
    array['completion','independent','answer_exposed','schedule_ref',
          'submitted_answer_version','new_word_known'],
    2048)),
  constraint activity_receipts_validity_known check (validity in ('valid','excluded')),
  constraint activity_receipts_processing_status_known check
    (processing_status in ('pending','processed','error')),
  constraint activity_receipts_processed_version_nonnegative check (processed_version >= 0),
  constraint activity_receipts_error_code_bounded check (error_code is null or length(error_code) <= 100),
  constraint activity_receipts_target_fkey foreign key (user_id, target_id)
    references gamification.targets(user_id, id) deferrable initially deferred,
  constraint activity_receipts_reward_target_fkey foreign key (user_id, reward_target_id)
    references gamification.targets(user_id, id) deferrable initially deferred,
  constraint activity_receipts_config_fkey foreign key (config_id)
    references gamification.configs(id) deferrable initially deferred,
  constraint activity_receipts_repair_source_fkey foreign key (user_id, repair_error_receipt_id)
    references gamification.activity_receipts(user_id, id) deferrable initially deferred,
  constraint activity_receipts_recall_support_fkey foreign key (user_id, recall_support_receipt_id)
    references gamification.activity_receipts(user_id, id) deferrable initially deferred
);
create index activity_receipts_due on gamification.activity_receipts(retry_at, received_at, id)
  where processing_status in ('pending','error');
create index activity_receipts_allocation_order
  on gamification.activity_receipts(user_id, reward_target_id, occurred_at, id);
create index activity_receipts_evidence_order
  on gamification.activity_receipts(user_id, target_id, occurred_at desc) where validity = 'valid';
create index activity_receipts_repair_window
  on gamification.activity_receipts(user_id, repair_consumed_at) where repair_claim_valid;
create index activity_receipts_repair_source
  on gamification.activity_receipts(user_id, repair_error_receipt_id)
  where repair_error_receipt_id is not null;
create index activity_receipts_recall_support
  on gamification.activity_receipts(user_id, recall_support_receipt_id)
  where recall_support_receipt_id is not null;
create index activity_receipts_by_config on gamification.activity_receipts(config_id);

-- ---------------------------------------------------------------------------
-- 4.6 xp_entitlements — the current allocation per reward target and day.
-- ---------------------------------------------------------------------------

create table gamification.xp_entitlements (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  reward_target_id uuid not null,
  local_day date not null,
  active boolean not null default true,
  first_base_receipt_id uuid,
  first_base_at timestamptz,
  base_xp integer not null default 0,
  bonus_receipt_id uuid,
  bonus_target_id uuid,
  bonus_kind text,
  bonus_xp smallint not null default 0,
  revision bigint not null default 1,
  constraint xp_entitlements_owner_key unique (user_id, id),
  constraint xp_entitlements_base_xp_nonnegative check (base_xp >= 0),
  constraint xp_entitlements_first_base_pair check
    ((first_base_receipt_id is null) = (first_base_at is null)),
  -- Base XP only exists once a receipt actually consumed the entitlement.
  constraint xp_entitlements_base_xp_backed check
    (base_xp = 0 or (first_base_receipt_id is not null and first_base_at is not null)),
  constraint xp_entitlements_bonus_kind_known check (bonus_kind is null or bonus_kind in ('due','repair','recall')),
  constraint xp_entitlements_bonus_xp_range check (bonus_xp between 0 and 2),
  -- One highest-qualifying bonus tier: due/repair are worth 1, recall 2.
  constraint xp_entitlements_bonus_backed check (case bonus_xp
    when 0 then bonus_kind is null and bonus_receipt_id is null and bonus_target_id is null
    else bonus_kind is not null and bonus_receipt_id is not null and bonus_target_id is not null
         and bonus_xp = (case bonus_kind when 'recall' then 2 else 1 end)
  end),
  constraint xp_entitlements_revision_positive check (revision > 0),
  constraint xp_entitlements_reward_target_fkey foreign key (user_id, reward_target_id)
    references gamification.targets(user_id, id) deferrable initially deferred,
  constraint xp_entitlements_bonus_target_fkey foreign key (user_id, bonus_target_id)
    references gamification.targets(user_id, id) deferrable initially deferred,
  constraint xp_entitlements_first_base_receipt_fkey foreign key (user_id, first_base_receipt_id)
    references gamification.activity_receipts(user_id, id) deferrable initially deferred,
  constraint xp_entitlements_bonus_receipt_fkey foreign key (user_id, bonus_receipt_id)
    references gamification.activity_receipts(user_id, id) deferrable initially deferred
);
-- Partial unique: one live entitlement per target and day; retired rows stay
-- for the ledger trail.
create unique index xp_entitlements_active_day
  on gamification.xp_entitlements(user_id, reward_target_id, local_day) where active;
create index xp_entitlements_base_window
  on gamification.xp_entitlements(user_id, reward_target_id, first_base_at desc)
  where active and base_xp > 0;
create index xp_entitlements_bonus_target on gamification.xp_entitlements(user_id, bonus_target_id)
  where bonus_target_id is not null;
create index xp_entitlements_first_base_receipt
  on gamification.xp_entitlements(user_id, first_base_receipt_id) where first_base_receipt_id is not null;
create index xp_entitlements_bonus_receipt
  on gamification.xp_entitlements(user_id, bonus_receipt_id) where bonus_receipt_id is not null;

-- ---------------------------------------------------------------------------
-- 4.7 xp_ledger — append-only net deltas; the reconciliation source for
-- account_state.total_xp.
-- ---------------------------------------------------------------------------

create table gamification.xp_ledger (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  entitlement_id uuid not null,
  allocation_revision bigint not null,
  component text not null,
  receipt_id uuid not null,
  delta_xp integer not null,
  effective_at timestamptz not null,
  config_id uuid not null,
  adjustment_id uuid,
  created_at timestamptz not null default clock_timestamp(),
  -- One net delta per receipt and component within an allocation revision.
  constraint xp_ledger_allocation_unique unique (entitlement_id, allocation_revision, component, receipt_id),
  constraint xp_ledger_allocation_revision_positive check (allocation_revision > 0),
  constraint xp_ledger_component_known check (component in ('base','bonus')),
  constraint xp_ledger_delta_nonzero check (delta_xp <> 0),
  constraint xp_ledger_entitlement_fkey foreign key (user_id, entitlement_id)
    references gamification.xp_entitlements(user_id, id) deferrable initially deferred,
  constraint xp_ledger_receipt_fkey foreign key (user_id, receipt_id)
    references gamification.activity_receipts(user_id, id) deferrable initially deferred,
  constraint xp_ledger_config_fkey foreign key (config_id)
    references gamification.configs(id) deferrable initially deferred,
  constraint xp_ledger_adjustment_fkey foreign key (user_id, adjustment_id)
    references gamification.adjustments(user_id, id) deferrable initially deferred
);
create index xp_ledger_by_period on gamification.xp_ledger(user_id, effective_at, id);
create index xp_ledger_by_receipt on gamification.xp_ledger(user_id, receipt_id);
create index xp_ledger_by_config on gamification.xp_ledger(config_id);
create index xp_ledger_by_adjustment on gamification.xp_ledger(user_id, adjustment_id)
  where adjustment_id is not null;

-- ---------------------------------------------------------------------------
-- 4.10 learning_days — one shared day result. The reconcile RPC is T07's job.
-- ---------------------------------------------------------------------------

create table gamification.learning_days (
  user_id uuid not null references auth.users(id) on delete cascade,
  local_day date not null,
  active_ms bigint not null default 0,
  feature_ms jsonb not null default '{}',
  focus_ms jsonb not null default '{}',
  xp_total bigint not null default 0,
  new_words integer not null default 0,
  state text not null default 'open',
  protection text,
  incident_ref text,
  confirmed_at timestamptz,
  revision bigint not null default 0,
  source_version bigint not null default 0,
  streak_after integer not null default 0,
  longest_after integer not null default 0,
  freeze_balance_after integer not null default 0,
  freeze_progress_after smallint not null default 0,
  legacy_verified boolean not null default false,
  primary key (user_id, local_day),
  constraint learning_days_active_ms_range check (active_ms between 0 and 86400000),
  constraint learning_days_feature_ms_valid check (gamification.is_counter_map(
    feature_ms, array['flashcard','synonym','game','toeic','other'], 1024)),
  constraint learning_days_focus_ms_valid check (gamification.is_counter_map(
    focus_ms, array['vocabulary','grammar','listening','reading','unknown'], 1024)),
  constraint learning_days_xp_total_nonnegative check (xp_total >= 0),
  constraint learning_days_new_words_nonnegative check (new_words >= 0),
  constraint learning_days_state_known check
    (state in ('open','qualified','pending','learned','protected','missed')),
  constraint learning_days_protection_known check (protection is null or protection in ('freeze','incident','legacy')),
  constraint learning_days_protected_needs_protection check (state <> 'protected' or protection is not null),
  -- A real learned day needs the 300 s threshold; legacy days carry their own
  -- verified basis instead.
  constraint learning_days_learned_threshold check
    (state <> 'learned' or active_ms >= 300000 or legacy_verified),
  constraint learning_days_incident_ref_bounded check (incident_ref is null or length(incident_ref) <= 256),
  constraint learning_days_revision_nonnegative check (revision >= 0),
  constraint learning_days_source_version_nonnegative check (source_version >= 0),
  constraint learning_days_streak_after_nonnegative check (streak_after >= 0),
  constraint learning_days_longest_after_covers_streak check (longest_after >= streak_after),
  constraint learning_days_freeze_balance_nonnegative check (freeze_balance_after >= 0),
  constraint learning_days_freeze_progress_range check (freeze_progress_after between 0 and 6)
);

-- ---------------------------------------------------------------------------
-- 4.13 achievements — milestone history. Claim RPCs are T12's job.
-- ---------------------------------------------------------------------------

create table gamification.achievements (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  kind text not null,
  group_code text not null,
  milestone integer not null,
  achieved_at timestamptz not null,
  config_id uuid not null,
  evidence_ref jsonb not null,
  validity text not null default 'valid',
  announced_at timestamptz,
  adjustment_id uuid,
  constraint achievements_owner_key unique (user_id, id),
  constraint achievements_milestone_unique unique (user_id, kind, group_code, milestone),
  constraint achievements_kind_known check (kind in ('level','badge')),
  constraint achievements_group_code_known check
    (group_code = 'level' or group_code = any (gamification.badge_group_codes())),
  constraint achievements_milestone_valid check (gamification.is_valid_milestone(kind, group_code, milestone)),
  constraint achievements_evidence_ref_bounded check (gamification.is_bounded_object(evidence_ref, 2048)),
  constraint achievements_validity_known check (validity in ('valid','excluded')),
  constraint achievements_config_fkey foreign key (config_id)
    references gamification.configs(id) deferrable initially deferred,
  constraint achievements_adjustment_fkey foreign key (user_id, adjustment_id)
    references gamification.adjustments(user_id, id) deferrable initially deferred
);
create index achievements_by_config on gamification.achievements(config_id);
create index achievements_by_adjustment on gamification.achievements(user_id, adjustment_id)
  where adjustment_id is not null;

-- ---------------------------------------------------------------------------
-- Immutability and cross-table invariants.
-- ---------------------------------------------------------------------------

create function gamification.guard_immutable_columns() returns trigger
language plpgsql set search_path=pg_catalog as $$
declare col text;
begin
  foreach col in array tg_argv loop
    if to_jsonb(old) -> col is distinct from to_jsonb(new) -> col then
      raise exception 'gamification.%.% is immutable', tg_table_name, col using errcode='23514';
    end if;
  end loop;
  return new;
end $$;

create trigger account_state_immutable_columns before update on gamification.account_state
  for each row execute function gamification.guard_immutable_columns('initialized_at');
create trigger targets_immutable_columns before update on gamification.targets
  for each row execute function gamification.guard_immutable_columns('created_at');
create trigger activity_receipts_immutable_columns before update on gamification.activity_receipts
  for each row execute function gamification.guard_immutable_columns('received_at');
create trigger adjustments_immutable_columns before update on gamification.adjustments
  for each row execute function gamification.guard_immutable_columns('created_at');

-- The ledger is append-only: corrections are new rows carrying the net delta.
-- DELETE stays available solely for the auth.users cascade on account deletion.
create function gamification.reject_update() returns trigger
language plpgsql set search_path=pg_catalog as $$
begin
  raise exception 'gamification.% is append-only', tg_table_name using errcode='23514';
end $$;

create trigger xp_ledger_append_only before update on gamification.xp_ledger
  for each row execute function gamification.reject_update();

-- effective_at and parameters are frozen once a receipt was issued under the
-- config, so no learner's past turn can be repriced.
create function gamification.guard_config_after_use() returns trigger
language plpgsql set search_path=pg_catalog as $$
begin
  if (old.effective_at, old.parameters) is distinct from (new.effective_at, new.parameters)
     and exists (select from gamification.activity_receipts r where r.config_id = old.id) then
    raise exception 'config % is frozen: a receipt was already issued under it', old.id
      using errcode='23514';
  end if;
  return new;
end $$;

create trigger configs_frozen_after_use before update on gamification.configs
  for each row execute function gamification.guard_config_after_use();

-- The reward anchor stays exactly one level deep and inside one account: an
-- anchor must be self-anchored and of the same task kind, and a target that
-- delegates its anchor may not itself be anchored to.
create function gamification.guard_target_anchor() returns trigger
language plpgsql set search_path=pg_catalog as $$
begin
  if not exists (
    select from gamification.targets a
    where a.user_id = new.user_id and a.id = new.reward_target_id
      and a.reward_target_id = a.id and a.task_kind = new.task_kind
  ) then
    raise exception 'target % anchor must be a self-anchored target of the same task kind', new.id
      using errcode='23514';
  end if;
  if new.reward_target_id <> new.id and exists (
    select from gamification.targets d
    where d.user_id = new.user_id and d.reward_target_id = new.id and d.id <> new.id
  ) then
    raise exception 'target % delegates its anchor and cannot be an anchor itself', new.id
      using errcode='23514';
  end if;
  return null;
end $$;

create constraint trigger targets_anchor_depth after insert or update on gamification.targets
  deferrable initially deferred for each row execute function gamification.guard_target_anchor();

-- Decorations must be unlocked by this account's own confirmed achievements.
-- No achievement rows exist yet; the guard is already correct against the
-- schema shape for when T12 starts writing them.
create function gamification.guard_account_decorations() returns trigger
language plpgsql set search_path=pg_catalog as $$
begin
  if exists (
    select from unnest(new.selected_badges) b
    where not exists (
      select from gamification.achievements a
      where a.user_id = new.user_id and a.id = b and a.kind = 'badge' and a.validity = 'valid')
  ) then
    raise exception 'selected badge is not an earned valid badge of this account' using errcode='23514';
  end if;
  if new.avatar_frame is not null and not exists (
    select from gamification.achievements a
    where a.user_id = new.user_id and a.kind = 'badge' and a.group_code = 'level_journey'
      and a.milestone = new.avatar_frame and a.validity = 'valid'
  ) then
    raise exception 'avatar frame % is not unlocked', new.avatar_frame using errcode='23514';
  end if;
  if new.title_level is not null and not exists (
    select from gamification.achievements a
    where a.user_id = new.user_id and a.kind = 'badge' and a.group_code = 'level_journey'
      and a.milestone = new.title_level and a.validity = 'valid'
  ) then
    raise exception 'title level % is not unlocked', new.title_level using errcode='23514';
  end if;
  return null;
end $$;

create constraint trigger account_state_decorations after insert or update on gamification.account_state
  deferrable initially deferred for each row execute function gamification.guard_account_decorations();

-- Both statistics axes must account for exactly the day's active time.
-- Deferred so a reconcile transaction can write the total and the breakdown in
-- any order. Legacy days carry verified time without per-axis provenance.
create function gamification.guard_learning_day_axes() returns trigger
language plpgsql set search_path=pg_catalog as $$
begin
  if new.legacy_verified and new.feature_ms = '{}'::jsonb and new.focus_ms = '{}'::jsonb then
    return null;
  end if;
  if gamification.counter_map_total(new.feature_ms) <> new.active_ms
     or gamification.counter_map_total(new.focus_ms) <> new.active_ms then
    raise exception 'learning day %/% axes must total active_ms', new.user_id, new.local_day
      using errcode='23514';
  end if;
  return null;
end $$;

create constraint trigger learning_days_axes_total after insert or update on gamification.learning_days
  deferrable initially deferred for each row execute function gamification.guard_learning_day_axes();

-- ---------------------------------------------------------------------------
-- One-time account initialization. Idempotent: a second call never resets XP,
-- never re-opens consent, and never adds a second consent row.
-- ---------------------------------------------------------------------------

create function gamification.initialize_account(p_user uuid) returns gamification.account_state
language plpgsql security definer set search_path=pg_catalog as $$
declare launched_at timestamptz; state gamification.account_state;
begin
  if p_user is null then raise null_value_not_allowed; end if;
  select c.effective_at into launched_at from gamification.configs c where c.is_active;
  if launched_at is null then
    raise exception 'no active gamification config' using errcode='55000';
  end if;
  -- XP starts at 0 / Level 1 from the launch epoch; nothing before it converts.
  insert into gamification.account_state(user_id, xp_started_at) values (p_user, launched_at)
    on conflict (user_id) do nothing;
  -- All four public toggles default off, recorded as a row so that "no row" can
  -- never be read as "opted in" (BR-PRIV-01).
  insert into gamification.privacy_history(user_id, version) values (p_user, 0)
    on conflict (user_id) where valid_until is null do nothing;
  select * into strict state from gamification.account_state a where a.user_id = p_user;
  return state;
end $$;

-- ---------------------------------------------------------------------------
-- The TRIAL config: XP table B (P03_XP_ECONOMY §2) and the approved Level cost
-- min(60+20*(L-1),300) (TS §3.1). writer_epoch 1 is the first write gate
-- generation; validation_status stays 'trial' until the runtime evaluation in
-- P03 §9 completes. Seeded before FORCE RLS so the insert does not depend on
-- the migration role's RLS bypass.
-- ---------------------------------------------------------------------------

insert into gamification.configs(effective_at, is_active, writer_epoch, parameters, validation_status)
values (
  timestamptz '2026-12-09 00:00:00+07',
  true,
  1,
  jsonb_build_object(
    'xp_table', 'B',
    'base_window_hours', 168,
    'day_qualify_ms', 300000,
    'idle_ms', jsonb_build_object('short', 120000, 'long', 300000),
    'level', jsonb_build_object('base', 60, 'step', 20, 'cap', 300),
    'bonus_xp', jsonb_build_object('due', 1, 'repair', 1, 'recall', 2),
    'mode_xp', jsonb_build_object(
      'flashcard', 1, 'vocab_quiz', 1, 'typing', 2, 'pronunciation', 2,
      'synonym_quiz', 1, 'synonym_match', 1, 'synonym_multi', 2, 'synonym_typing', 2,
      'game_grammar', 2, 'game_blast', 1, 'game_quiz', 1, 'game_rain', 2, 'game_match', 1,
      'game_collocation', 2, 'game_sentence', 3, 'game_dictation', 4,
      'toeic_part12', 2, 'toeic_part34', 3, 'toeic_part5', 2, 'toeic_part67', 4
    )
  ),
  'trial'
);

-- ---------------------------------------------------------------------------
-- Default deny. No table or function in this schema is reachable by anon,
-- authenticated or service_role, and the schema is not in the exposed API
-- schema list, so PostgREST cannot see it either. Later tasks add public
-- SECURITY DEFINER wrappers and grant EXECUTE on those wrappers only.
-- ---------------------------------------------------------------------------

revoke all on all functions in schema gamification from public, anon, authenticated, service_role;
revoke all on all tables in schema gamification from public, anon, authenticated, service_role;

alter table gamification.configs            enable row level security;
alter table gamification.configs            force  row level security;
alter table gamification.adjustments        enable row level security;
alter table gamification.adjustments        force  row level security;
alter table gamification.account_state      enable row level security;
alter table gamification.account_state      force  row level security;
alter table gamification.targets            enable row level security;
alter table gamification.targets            force  row level security;
alter table gamification.target_aliases     enable row level security;
alter table gamification.target_aliases     force  row level security;
alter table gamification.privacy_history    enable row level security;
alter table gamification.privacy_history    force  row level security;
alter table gamification.activity_receipts  enable row level security;
alter table gamification.activity_receipts  force  row level security;
alter table gamification.xp_entitlements    enable row level security;
alter table gamification.xp_entitlements    force  row level security;
alter table gamification.xp_ledger          enable row level security;
alter table gamification.xp_ledger          force  row level security;
alter table gamification.learning_days      enable row level security;
alter table gamification.learning_days      force  row level security;
alter table gamification.achievements       enable row level security;
alter table gamification.achievements       force  row level security;
