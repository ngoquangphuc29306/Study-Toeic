-- Run after the Gamification foundation migration on an isolated database.
-- Fixtures roll back.
--
-- Covers Task T01's Definition of Done: creating an account twice is still
-- 0 XP / Lv.1 with consent off, and anon, owner A/B, game_moderator and
-- service_role can neither read nor write the private tables, call the helper,
-- nor borrow another account's foreign keys.
begin;
set local plpgsql.check_asserts=on;

insert into auth.users(id) values
  ('c1000000-0000-4000-8000-000000000001'),
  ('c1000000-0000-4000-8000-000000000002');

-- The migration seeds exactly one active TRIAL config holding writer epoch 1.
do $$ begin
  assert (select count(*)=1 from gamification.configs where is_active);
  assert (select writer_epoch=1 and validation_status='trial' from gamification.configs where is_active);
  assert (select parameters->>'xp_table'='B' from gamification.configs where is_active);
  assert (select parameters#>>'{level,base}'='60' and parameters#>>'{level,step}'='20'
            and parameters#>>'{level,cap}'='300' from gamification.configs where is_active);
  -- The complete XP table B keyed by task mode, nothing missing and nothing extra.
  assert (select count(*)=cardinality(gamification.mode_codes())
            from gamification.configs c, jsonb_object_keys(c.parameters->'mode_xp') k where c.is_active);
  assert (select (parameters#>>'{mode_xp,flashcard}')='1' and (parameters#>>'{mode_xp,typing}')='2'
            and (parameters#>>'{mode_xp,game_sentence}')='3' and (parameters#>>'{mode_xp,toeic_part67}')='4'
            from gamification.configs where is_active);
end $$;

-- A second active config, or a config missing approved keys, is rejected.
do $$ begin
  begin
    insert into gamification.configs(effective_at,is_active,writer_epoch,parameters)
      select clock_timestamp()+interval '1 day',true,2,parameters from gamification.configs where is_active;
    raise exception 'two active configs accepted';
  exception when unique_violation then null; end;
  begin
    insert into gamification.configs(effective_at,is_active,writer_epoch,parameters)
      values (clock_timestamp()+interval '2 days',false,3,'{"xp_table":"B"}');
    raise exception 'incomplete config parameters accepted';
  exception when check_violation then null; end;
  begin
    insert into gamification.configs(effective_at,is_active,writer_epoch,parameters)
      select clock_timestamp()+interval '3 days',false,0,parameters from gamification.configs where is_active;
    raise exception 'non-positive writer epoch accepted';
  exception when check_violation then null; end;
end $$;

-- Creating an account twice is still 0 XP / Lv.1 with all four public
-- toggles off, and never a second consent row.
do $$ declare uid uuid:='c1000000-0000-4000-8000-000000000001'; first gamification.account_state;
begin
  first:=gamification.initialize_account(uid);
  assert first.total_xp=0 and first.total_active_ms=0 and first.baseline_active_ms=0;
  assert first.source_version=0 and first.derived_version=0 and first.privacy_version=0;
  assert first.selected_badges='{}' and first.avatar_frame is null and first.title_level is null;
  assert first.xp_started_at=(select effective_at from gamification.configs where is_active);
  -- Replay is a no-op: same initialization instant, same zeroed totals.
  assert (gamification.initialize_account(uid)).initialized_at=first.initialized_at;
  perform gamification.initialize_account(uid);
  assert (select count(*)=1 from gamification.account_state where user_id=uid);
  assert (select total_xp=0 from gamification.account_state where user_id=uid);
  assert (select count(*)=1 from gamification.privacy_history where user_id=uid);
  assert (select version=0 and valid_until is null and not leaderboard and not hall
            and not activity and not profile from gamification.privacy_history where user_id=uid);
  -- 0 XP is Level 1 with 0/60 under the seeded TRIAL curve min(60+20*(L-1),300).
  assert (select total_xp=0 from gamification.account_state where user_id=uid);
  perform gamification.initialize_account('c1000000-0000-4000-8000-000000000002');
  assert (select count(*)=2 from gamification.account_state);
  assert (select count(*)=2 from gamification.privacy_history where valid_until is null);
  begin perform gamification.initialize_account(null); raise exception 'null user accepted';
  exception when null_value_not_allowed then null; end;
end $$;

-- A second open consent row for the same account is impossible.
do $$ begin
  begin
    insert into gamification.privacy_history(user_id,version)
      values ('c1000000-0000-4000-8000-000000000001',1);
    raise exception 'second current consent row accepted';
  exception when unique_violation then null; end;
end $$;

-- Immutable columns stay immutable.
do $$ begin
  begin
    update gamification.account_state set initialized_at=clock_timestamp()
      where user_id='c1000000-0000-4000-8000-000000000001';
    raise exception 'initialized_at rewritten';
  exception when check_violation then null; end;
end $$;

-- Permission matrix: nothing in the schema is reachable by anon,
-- authenticated or service_role, with or without a game_moderator claim.
do $$ declare r text; t text;
begin
  foreach r in array array['anon','authenticated','service_role'] loop
    assert not has_schema_privilege(r,'gamification','usage'),
      format('%s has gamification schema usage',r);
    assert not has_schema_privilege(r,'gamification','create');
    assert not has_function_privilege(r,'gamification.initialize_account(uuid)','execute'),
      format('%s can call initialize_account',r);
    foreach t in array array['configs','adjustments','account_state','targets','target_aliases',
      'privacy_history','activity_receipts','xp_entitlements','xp_ledger','learning_days','achievements'] loop
      assert not has_table_privilege(r,'gamification.'||t,'select'), format('%s can select %s',r,t);
      assert not has_table_privilege(r,'gamification.'||t,'insert'), format('%s can insert %s',r,t);
      assert not has_table_privilege(r,'gamification.'||t,'update'), format('%s can update %s',r,t);
      assert not has_table_privilege(r,'gamification.'||t,'delete'), format('%s can delete %s',r,t);
      assert (select relrowsecurity and relforcerowsecurity from pg_class c
                join pg_namespace n on n.oid=c.relnamespace
                where n.nspname='gamification' and c.relname=t), format('%s lacks RLS/FORCE RLS',t);
      -- Access is RPC-only, so no table carries a policy that could leak rows.
      assert (select count(*)=0 from pg_policies p
                where p.schemaname='gamification' and p.tablename=t), format('%s has a policy',t);
    end loop;
  end loop;
end $$;

-- The same denial holds at runtime for a learner and for a game_moderator.
set local role authenticated;
set local request.jwt.claim.sub='c1000000-0000-4000-8000-000000000001';
do $$ begin
  assert not has_schema_privilege(current_user,'gamification','usage');
  begin perform 1 from gamification.account_state; raise exception 'learner read account_state';
  exception when insufficient_privilege then null; end;
  begin perform 1 from gamification.xp_ledger; raise exception 'learner read xp_ledger';
  exception when insufficient_privilege then null; end;
  begin perform gamification.initialize_account(auth.uid()); raise exception 'learner called helper';
  exception when insufficient_privilege then null; end;
  perform set_config('request.jwt.claim.app_metadata','{"game_moderator":true}',true);
  begin perform 1 from gamification.activity_receipts; raise exception 'moderator read receipts';
  exception when insufficient_privilege then null; end;
  begin perform 1 from gamification.privacy_history; raise exception 'moderator read consent';
  exception when insufficient_privilege then null; end;
end $$;
set local role service_role;
do $$ begin
  begin perform 1 from gamification.account_state; raise exception 'service_role read account_state';
  exception when insufficient_privilege then null; end;
  begin perform gamification.initialize_account(gen_random_uuid()); raise exception 'service_role called helper';
  exception when insufficient_privilege then null; end;
end $$;
reset role;

-- Owner/source identity: the reward anchor is self-referential, one level
-- deep, same task kind, and never borrowed from another account.
do $$
declare a uuid:='c1000000-0000-4000-8000-000000000001'; b uuid:='c1000000-0000-4000-8000-000000000002';
  t1 uuid:=gen_random_uuid(); t2 uuid:=gen_random_uuid(); t3 uuid:=gen_random_uuid(); tb uuid:=gen_random_uuid();
begin
  insert into gamification.targets(id,user_id,identity_key,task_kind,reward_target_id)
    values (t1,a,sha256('a-anchor'),'vocabulary',t1),
           (t2,a,sha256('a-sense'),'vocabulary',t1),
           (tb,b,sha256('b-anchor'),'vocabulary',tb);
  set constraints all immediate;
  assert (select count(*)=3 from gamification.targets);
  perform set_config('gamification_test.anchor',t1::text,true);
  perform set_config('gamification_test.sense',t2::text,true);
  perform set_config('gamification_test.other',tb::text,true);

  -- Two levels of indirection would let a correction walk a chain.
  begin
    insert into gamification.targets(id,user_id,identity_key,task_kind,reward_target_id)
      values (t3,a,sha256('a-chain'),'vocabulary',t2);
    set constraints all immediate;
    raise exception 'depth-2 anchor accepted';
  exception when check_violation then null; end;

  -- A borrowed anchor would merge two accounts.
  begin
    insert into gamification.targets(id,user_id,identity_key,task_kind,reward_target_id)
      values (gen_random_uuid(),a,sha256('a-borrow'),'vocabulary',tb);
    set constraints all immediate;
    raise exception 'cross-account anchor accepted';
  exception when foreign_key_violation then null; end;

  -- An anchor of a different task kind would mix learning units.
  begin
    insert into gamification.targets(id,user_id,identity_key,task_kind,reward_target_id)
      values (gen_random_uuid(),a,sha256('a-kind'),'toeic',t1);
    set constraints all immediate;
    raise exception 'cross-kind anchor accepted';
  exception when check_violation then null; end;

  -- The same fingerprint cannot be claimed twice inside one account, but two
  -- accounts may each hold it.
  begin
    insert into gamification.targets(id,user_id,identity_key,task_kind,reward_target_id)
      values (gen_random_uuid(),a,sha256('a-anchor'),'vocabulary',t1);
    raise exception 'duplicate identity_key accepted';
  exception when unique_violation then null; end;
  insert into gamification.targets(id,user_id,identity_key,task_kind,reward_target_id)
    select gen_random_uuid(),b,sha256('a-anchor'),'vocabulary',tb;
  set constraints all immediate;

  -- A borrowed alias target is equally impossible.
  begin
    insert into gamification.target_aliases(user_id,source_kind,source_key,target_id)
      values (a,'vocabulary','vocab:1',tb);
    set constraints all immediate;
    raise exception 'cross-account alias accepted';
  exception when foreign_key_violation then null; end;
  insert into gamification.target_aliases(user_id,source_kind,source_key,target_id)
    values (a,'vocabulary','vocab:1',t2);
  set constraints all immediate;
  begin
    insert into gamification.target_aliases(user_id,source_kind,source_key,target_id)
      values (a,'vocabulary','vocab:1',t1);
    raise exception 'duplicate alias source key accepted';
  exception when unique_violation then null; end;
end $$;

-- Receipts: the business day is derived from occurred_at in Asia/Ho_Chi_Minh,
-- evidence keys are whitelisted, and the opportunity key is unique per account.
do $$
declare a uuid:='c1000000-0000-4000-8000-000000000001'; b uuid:='c1000000-0000-4000-8000-000000000002';
  t1 uuid:=current_setting('gamification_test.anchor')::uuid;
  t2 uuid:=current_setting('gamification_test.sense')::uuid;
  tb uuid:=current_setting('gamification_test.other')::uuid;
  cfg uuid; rid uuid:=gen_random_uuid();
  -- 17:30 UTC is already the next calendar day in Vietnam.
  occurred timestamptz:=timestamptz '2026-12-09 17:30:00+00';
begin
  select id into strict cfg from gamification.configs where is_active;
  insert into gamification.activity_receipts(id,user_id,source_kind,source_key,source_version,payload_hash,
      target_id,reward_target_id,mapping_version,occurred_at,local_day,config_id,mode,evidence)
    values (rid,a,'vocabulary_rating','review:1',0,sha256('p1'),t2,t1,1,occurred,
      date '2026-12-10',cfg,'flashcard','{"completion":true,"independent":true}');
  set constraints all immediate;
  perform set_config('gamification_test.receipt',rid::text,true);
  assert (select processing_status='pending' and validity='valid' and not repair_claim_valid
            and not recall_claim_valid from gamification.activity_receipts where id=rid);

  begin
    insert into gamification.activity_receipts(user_id,source_kind,source_key,source_version,payload_hash,
        target_id,reward_target_id,mapping_version,occurred_at,local_day,config_id,mode)
      values (a,'vocabulary_rating','review:2',0,sha256('p2'),t2,t1,1,occurred,date '2026-12-09',cfg,'flashcard');
    raise exception 'client-supplied local_day accepted';
  exception when check_violation then null; end;

  begin
    insert into gamification.activity_receipts(user_id,source_kind,source_key,source_version,payload_hash,
        target_id,reward_target_id,mapping_version,occurred_at,local_day,config_id,mode,evidence)
      values (a,'vocabulary_rating','review:3',0,sha256('p3'),t2,t1,1,occurred,date '2026-12-10',cfg,
        'flashcard','{"total_xp":9999}');
    raise exception 'unknown evidence key accepted';
  exception when check_violation then null; end;

  begin
    insert into gamification.activity_receipts(user_id,source_kind,source_key,source_version,payload_hash,
        target_id,reward_target_id,mapping_version,occurred_at,local_day,config_id,mode)
      values (a,'vocabulary_rating','review:4',0,sha256('p4'),t2,t1,1,occurred,date '2026-12-10',cfg,'typing_fast');
    raise exception 'unknown mode accepted';
  exception when check_violation then null; end;

  begin
    insert into gamification.activity_receipts(user_id,source_kind,source_key,source_version,payload_hash,
        target_id,reward_target_id,mapping_version,occurred_at,local_day,config_id,mode,repair_claim_valid)
      values (a,'vocabulary_rating','review:5',0,sha256('p5'),t2,t1,1,occurred,date '2026-12-10',cfg,'flashcard',true);
    raise exception 'repair claim without evidence accepted';
  exception when check_violation then null; end;

  -- Borrowing another account's target as evidence.
  begin
    insert into gamification.activity_receipts(user_id,source_kind,source_key,source_version,payload_hash,
        target_id,reward_target_id,mapping_version,occurred_at,local_day,config_id,mode)
      values (a,'vocabulary_rating','review:6',0,sha256('p6'),tb,t1,1,occurred,date '2026-12-10',cfg,'flashcard');
    set constraints all immediate;
    raise exception 'cross-account receipt target accepted';
  exception when foreign_key_violation then null; end;

  -- The same opportunity key may not be issued twice to one account, but the
  -- other account owns its own key space.
  begin
    insert into gamification.activity_receipts(user_id,source_kind,source_key,source_version,payload_hash,
        target_id,reward_target_id,mapping_version,occurred_at,local_day,config_id,mode)
      values (a,'vocabulary_rating','review:1',1,sha256('p7'),t2,t1,1,occurred,date '2026-12-10',cfg,'flashcard');
    raise exception 'duplicate opportunity key accepted';
  exception when unique_violation then null; end;
  insert into gamification.activity_receipts(user_id,source_kind,source_key,source_version,payload_hash,
      target_id,reward_target_id,mapping_version,occurred_at,local_day,config_id,mode)
    values (b,'vocabulary_rating','review:1',0,sha256('p8'),tb,tb,1,occurred,date '2026-12-10',cfg,'flashcard');
  set constraints all immediate;

  begin
    update gamification.activity_receipts set received_at=clock_timestamp() where id=rid;
    raise exception 'received_at rewritten';
  exception when check_violation then null; end;
end $$;

-- A config that already priced a turn can no longer be repriced.
do $$ declare cfg uuid;
begin
  select id into strict cfg from gamification.configs where is_active;
  begin
    update gamification.configs set effective_at=effective_at+interval '1 hour' where id=cfg;
    raise exception 'config effective_at changed after first receipt';
  exception when check_violation then null; end;
  begin
    update gamification.configs set parameters=parameters||'{"day_qualify_ms":1}'::jsonb where id=cfg;
    raise exception 'config parameters changed after first receipt';
  exception when check_violation then null; end;
  -- Non-pricing columns stay editable.
  update gamification.configs set validation_status='validated' where id=cfg;
  update gamification.configs set validation_status='trial' where id=cfg;
end $$;

-- Entitlements and the ledger: one live entitlement per target and day, bonus
-- tiers backed by evidence, and append-only rows.
do $$
declare a uuid:='c1000000-0000-4000-8000-000000000001';
  t1 uuid:=current_setting('gamification_test.anchor')::uuid;
  rid uuid:=current_setting('gamification_test.receipt')::uuid;
  cfg uuid; ent uuid:=gen_random_uuid(); lid uuid;
begin
  select id into strict cfg from gamification.configs where is_active;
  insert into gamification.xp_entitlements(id,user_id,reward_target_id,local_day,
      first_base_receipt_id,first_base_at,base_xp)
    values (ent,a,t1,date '2026-12-10',rid,timestamptz '2026-12-09 17:30:00+00',1);
  set constraints all immediate;

  begin
    insert into gamification.xp_entitlements(user_id,reward_target_id,local_day,base_xp)
      values (a,t1,date '2026-12-10',0);
    raise exception 'second active entitlement for the same target and day accepted';
  exception when unique_violation then null; end;
  -- A retired allocation keeps its ledger trail without blocking the live one.
  update gamification.xp_entitlements set active=false, base_xp=0,
    first_base_receipt_id=null, first_base_at=null where id=ent;
  insert into gamification.xp_entitlements(user_id,reward_target_id,local_day) values (a,t1,date '2026-12-10');
  set constraints all immediate;
  update gamification.xp_entitlements set active=false where user_id=a and active and id<>ent;
  update gamification.xp_entitlements set active=true, base_xp=1,
    first_base_receipt_id=rid, first_base_at=timestamptz '2026-12-09 17:30:00+00' where id=ent;

  begin
    update gamification.xp_entitlements set base_xp=2, first_base_receipt_id=null, first_base_at=null where id=ent;
    raise exception 'base XP without a consuming receipt accepted';
  exception when check_violation then null; end;
  begin
    update gamification.xp_entitlements set bonus_xp=2, bonus_kind='due',
      bonus_receipt_id=rid, bonus_target_id=t1 where id=ent;
    raise exception 'due bonus priced at 2 accepted';
  exception when check_violation then null; end;
  begin
    update gamification.xp_entitlements set bonus_xp=1, bonus_kind=null where id=ent;
    raise exception 'bonus without evidence accepted';
  exception when check_violation then null; end;
  update gamification.xp_entitlements set bonus_xp=2, bonus_kind='recall',
    bonus_receipt_id=rid, bonus_target_id=t1 where id=ent;

  insert into gamification.xp_ledger(user_id,entitlement_id,allocation_revision,component,receipt_id,
      delta_xp,effective_at,config_id)
    values (a,ent,1,'base',rid,1,timestamptz '2026-12-09 17:30:00+00',cfg)
    returning id into lid;
  set constraints all immediate;
  begin
    insert into gamification.xp_ledger(user_id,entitlement_id,allocation_revision,component,receipt_id,
        delta_xp,effective_at,config_id)
      values (a,ent,1,'base',rid,-1,timestamptz '2026-12-09 17:30:00+00',cfg);
    raise exception 'two ledger rows for one receipt, component and revision accepted';
  exception when unique_violation then null; end;
  begin
    insert into gamification.xp_ledger(user_id,entitlement_id,allocation_revision,component,receipt_id,
        delta_xp,effective_at,config_id)
      values (a,ent,2,'base',rid,0,timestamptz '2026-12-09 17:30:00+00',cfg);
    raise exception 'zero delta accepted';
  exception when check_violation then null; end;
  begin
    update gamification.xp_ledger set delta_xp=5 where id=lid;
    raise exception 'ledger row rewritten';
  exception when check_violation then null; end;
  -- A correction is a second revision carrying the net delta.
  insert into gamification.xp_ledger(user_id,entitlement_id,allocation_revision,component,receipt_id,
      delta_xp,effective_at,config_id)
    values (a,ent,2,'base',rid,-1,timestamptz '2026-12-09 17:30:00+00',cfg);
  set constraints all immediate;
  assert (select sum(delta_xp)=0 from gamification.xp_ledger where entitlement_id=ent);
end $$;

-- Days: both statistics axes account for exactly the day's active time.
do $$ declare a uuid:='c1000000-0000-4000-8000-000000000001';
begin
  insert into gamification.learning_days(user_id,local_day,active_ms,feature_ms,focus_ms,state)
    values (a,date '2026-12-10',300000,'{"flashcard":300000}','{"vocabulary":300000}','learned');
  set constraints all immediate;
  begin
    insert into gamification.learning_days(user_id,local_day,active_ms,feature_ms,focus_ms)
      values (a,date '2026-12-11',300000,'{"flashcard":200000}','{"vocabulary":300000}');
    set constraints all immediate;
    raise exception 'axis total mismatch accepted';
  exception when check_violation then null; end;
  begin
    insert into gamification.learning_days(user_id,local_day,active_ms,feature_ms,focus_ms)
      values (a,date '2026-12-12',1000,'{"podcast":1000}','{"vocabulary":1000}');
    raise exception 'unknown feature axis key accepted';
  exception when check_violation then null; end;
  begin
    insert into gamification.learning_days(user_id,local_day,active_ms,feature_ms,focus_ms,state)
      values (a,date '2026-12-13',299999,'{"flashcard":299999}','{"vocabulary":299999}','learned');
    raise exception 'learned day below the 300 s threshold accepted';
  exception when check_violation then null; end;
  begin
    insert into gamification.learning_days(user_id,local_day,state) values (a,date '2026-12-14','protected');
    raise exception 'protected day without a protection basis accepted';
  exception when check_violation then null; end;
  begin
    insert into gamification.learning_days(user_id,local_day,streak_after,longest_after)
      values (a,date '2026-12-15',5,4);
    raise exception 'longest shorter than the current streak accepted';
  exception when check_violation then null; end;
  -- A verified legacy day carries time without per-axis provenance.
  insert into gamification.learning_days(user_id,local_day,active_ms,state,protection,legacy_verified)
    values (a,date '2026-11-01',0,'learned','legacy',true);
  set constraints all immediate;
end $$;

-- Achievements: milestones are validated per group, and decorations must be
-- unlocked by this account's own confirmed badges.
do $$ declare a uuid:='c1000000-0000-4000-8000-000000000001'; cfg uuid; badge uuid:=gen_random_uuid();
begin
  select id into strict cfg from gamification.configs where is_active;
  assert cardinality(gamification.badge_group_codes())=11;
  begin
    insert into gamification.achievements(user_id,kind,group_code,milestone,achieved_at,config_id,evidence_ref)
      values (a,'badge','streak_rhythm',5,clock_timestamp(),cfg,'{}');
    raise exception 'milestone outside the group catalog accepted';
  exception when check_violation then null; end;
  begin
    insert into gamification.achievements(user_id,kind,group_code,milestone,achieved_at,config_id,evidence_ref)
      values (a,'badge','level',5,clock_timestamp(),cfg,'{}');
    raise exception 'badge in the level history group accepted';
  exception when check_violation then null; end;

  -- A decoration that was never earned cannot be displayed.
  begin
    update gamification.account_state set avatar_frame=5 where user_id=a;
    set constraints all immediate;
    raise exception 'locked avatar frame accepted';
  exception when check_violation then null; end;
  begin
    update gamification.account_state set selected_badges=array[gen_random_uuid()] where user_id=a;
    set constraints all immediate;
    raise exception 'unearned badge displayed';
  exception when check_violation then null; end;

  insert into gamification.achievements(id,user_id,kind,group_code,milestone,achieved_at,config_id,evidence_ref)
    values (badge,a,'badge','level_journey',5,clock_timestamp(),cfg,'{"level":5}');
  insert into gamification.achievements(user_id,kind,group_code,milestone,achieved_at,config_id,evidence_ref)
    values (a,'level','level',5,clock_timestamp(),cfg,'{"total_xp":360}');
  set constraints all immediate;
  update gamification.account_state set avatar_frame=5, title_level=5, selected_badges=array[badge] where user_id=a;
  set constraints all immediate;
  begin
    update gamification.account_state set selected_badges=array[badge,badge,badge,badge] where user_id=a;
    raise exception 'more than three displayed badges accepted';
  exception when check_violation then null; end;

  -- Another account cannot display this account's badge.
  perform gamification.initialize_account('c1000000-0000-4000-8000-000000000002');
  begin
    update gamification.account_state set selected_badges=array[badge]
      where user_id='c1000000-0000-4000-8000-000000000002';
    set constraints all immediate;
    raise exception 'badge borrowed across accounts';
  exception when check_violation then null; end;
end $$;

-- Settings validators the preferences RPC will rely on.
do $$ declare a uuid:='c1000000-0000-4000-8000-000000000001';
begin
  begin
    update gamification.account_state set reminder_days=array[1,1,2]::smallint[] where user_id=a;
    raise exception 'duplicate reminder day accepted';
  exception when check_violation then null; end;
  begin
    update gamification.account_state set reminder_days=array[8]::smallint[] where user_id=a;
    raise exception 'reminder day outside 1..7 accepted';
  exception when check_violation then null; end;
  begin
    update gamification.account_state set reminder_enabled=true, reminder_time=null where user_id=a;
    raise exception 'reminder enabled without a time accepted';
  exception when check_violation then null; end;
  begin
    update gamification.account_state set auto_share_types=array['total_xp'] where user_id=a;
    raise exception 'unknown milestone share type accepted';
  exception when check_violation then null; end;
  update gamification.account_state set reminder_enabled=true, reminder_time=time '20:00',
    reminder_days=array[1,3,5]::smallint[], auto_share_types=array['level','streak_rhythm'] where user_id=a;
  begin
    update gamification.account_state set derived_version=1 where user_id=a;
    raise exception 'derived version ahead of the source accepted';
  exception when check_violation then null; end;
end $$;

-- Adjustments are reachable as an FK target from the start and keep a reason.
do $$ declare a uuid:='c1000000-0000-4000-8000-000000000001'; adj uuid:=gen_random_uuid(); req uuid:=gen_random_uuid();
begin
  insert into gamification.adjustments(id,user_id,actor_id,request_key,object_kind,object_key,reason,
      before_state,after_state,expected_version)
    values (adj,a,a,req,'receipt','review:1','support ticket 1','{}','{}',0);
  set constraints all immediate;
  begin
    insert into gamification.adjustments(user_id,request_key,object_kind,object_key,reason,
        before_state,after_state,expected_version)
      values (a,req,'receipt','review:1','retry','{}','{}',0);
    raise exception 'duplicate adjustment request key accepted';
  exception when unique_violation then null; end;
  begin
    insert into gamification.adjustments(user_id,request_key,object_kind,object_key,reason,
        before_state,after_state,expected_version)
      values (a,gen_random_uuid(),'receipt','review:1','','{}','{}',0);
    raise exception 'adjustment without a reason accepted';
  exception when check_violation then null; end;
  -- Corrections reference an adjustment inside the same account only.
  begin
    insert into gamification.achievements(user_id,kind,group_code,milestone,achieved_at,config_id,
        evidence_ref,adjustment_id)
      select 'c1000000-0000-4000-8000-000000000002','badge','founder',1,clock_timestamp(),id,'{}',adj
        from gamification.configs where is_active;
    set constraints all immediate;
    raise exception 'cross-account adjustment reference accepted';
  exception when foreign_key_violation then null; end;
end $$;

-- Deleting the account removes every private row it owns.
do $$ declare a uuid:='c1000000-0000-4000-8000-000000000001';
begin
  delete from auth.users where id=a;
  assert (select count(*)=0 from gamification.account_state where user_id=a);
  assert (select count(*)=0 from gamification.privacy_history where user_id=a);
  assert (select count(*)=0 from gamification.targets where user_id=a);
  assert (select count(*)=0 from gamification.target_aliases where user_id=a);
  assert (select count(*)=0 from gamification.activity_receipts where user_id=a);
  assert (select count(*)=0 from gamification.xp_entitlements where user_id=a);
  assert (select count(*)=0 from gamification.xp_ledger where user_id=a);
  assert (select count(*)=0 from gamification.learning_days where user_id=a);
  assert (select count(*)=0 from gamification.achievements where user_id=a);
  assert (select count(*)=0 from gamification.adjustments where user_id=a);
  -- The other account keeps everything.
  assert (select count(*)=1 from gamification.account_state);
  assert (select count(*)=1 from gamification.activity_receipts);
end $$;
rollback;
