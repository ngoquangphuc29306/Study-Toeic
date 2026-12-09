// Creates a disposable native PostgreSQL cluster; never connects to a configured Supabase database.
// Install embedded-postgres outside this repo and set GAMIFICATION_TEST_MODULES to that package.json.
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { tmpdir } from 'node:os';
import { join, resolve, sep } from 'node:path';
if (!process.env.GAMIFICATION_TEST_MODULES) throw new Error('Set GAMIFICATION_TEST_MODULES to the external test tools package.json');
const testRequire = createRequire(resolve(process.env.GAMIFICATION_TEST_MODULES));
const { default: EmbeddedPostgres } = await import(pathToFileURL(testRequire.resolve('embedded-postgres')).href);
import { randomUUID } from 'node:crypto';
import {cpSync,mkdtempSync,readFileSync,readdirSync,realpathSync,rmSync} from 'node:fs';
const root=fileURLToPath(new URL('../',import.meta.url));
const testRoot=mkdtempSync(join(tmpdir(),'easytoeic-gamification-'));
const sourceDirectory=join(testRoot,'source');const testPassword=randomUUID();
const cluster = new EmbeddedPostgres({
 databaseDir:sourceDirectory,
 user:'postgres',password:testPassword,port:55446,persistent:true,
 initdbFlags:['--encoding=UTF8','--locale=C'],
 postgresFlags:['-h','127.0.0.1'],onLog:()=>{},onError:()=>{}
});
await cluster.initialise(); await cluster.start();
let client=cluster.getPgClient(); await client.connect();
const db={exec:sql=>client.query(sql),close:async()=>{await client.end();await cluster.stop();}};
console.log('NATIVE POSTGRES', (await client.query('show server_version')).rows[0].server_version);
try {
process.on('unhandledRejection', error => {console.error(error.message, error.code, error.where); process.exit(1);});
process.on('uncaughtException', error => {console.error(error.message, error.code, error.where); process.exit(1);});
await db.exec(`create role anon; create role authenticated; create role service_role;
create schema auth; create table auth.users(id uuid primary key);
create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
create function auth.jwt() returns jsonb language sql stable as $$select coalesce(nullif(current_setting('request.jwt.claims',true),'')::jsonb,'{}'::jsonb)$$;
grant usage on schema auth to authenticated; grant execute on function auth.uid() to authenticated;`);
if(process.argv.includes('--full-schema')) {
 await db.exec(`alter table auth.users add column created_at timestamptz not null default clock_timestamp(),
   add column raw_app_meta_data jsonb not null default '{}',add column raw_user_meta_data jsonb not null default '{}',add column email text;
   create schema storage;
   create table storage.objects(id uuid primary key default gen_random_uuid(),bucket_id text,name text,owner uuid);
   create table storage.buckets(id text primary key,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);
   create function storage.foldername(text) returns text[] language sql immutable as $$select string_to_array($1,'/')$$;
   grant usage on schema storage to authenticated,service_role;
   alter default privileges in schema public grant select,insert,update,delete on tables to authenticated,service_role;`);
 for(const name of readdirSync(root+'/supabase/migrations').filter(name=>name.endsWith('.sql')).sort()) {
   let sql=readFileSync(root+'/supabase/migrations/'+name,'utf8');
   if(name==='20261209330000_gamification_gated_game_capture.sql' && process.argv.includes('--game-admission-red'))
     sql=sql.replace(' perform gamification.source_gate();','');
   if(name==='20261209340000_gamification_account_admission.sql' && process.argv.includes('--activation-admission-red'))
     sql=sql.replace("perform pg_advisory_xact_lock(hashtext('gamification.cutover'),0);",'perform gamification.source_gate();');
   await db.exec('begin;'+sql+';commit;');
   console.log('APPLIED FULL SCHEMA',name);
 }
 for(const name of ['game_sessions_verification.sql','game_sentence_preparation_verification.sql']) {
   await db.exec(readFileSync(root+'/supabase/tests/'+name,'utf8'));
   console.log('FULL SCHEMA PASS',name);
 }
 await db.exec(readFileSync(root+'/supabase/tests/gamification_game_rollout_verification.sql','utf8'));
 console.log('FULL SCHEMA GAME CAPTURE, RETRY, POLL, EXPIRY AND LEAVE PASS');
 await db.exec(readFileSync(root+'/supabase/tests/gamification_session_results_verification.sql','utf8'));
 console.log('WHOLE SESSION MATCHING / PRACTICE / EXAM / SYNONYM AND OWNER ISOLATION PASS');
 await db.exec(readFileSync(root+'/supabase/tests/gamification_public_defaults_verification.sql','utf8'));
 console.log('PUBLIC DEFAULTS, EXPLICIT OPT OUT AND NO AUTOMATIC SHARING PASS');
 // Keep a real legacy submission open while the operator attempts account cutover.
 const fixture=readFileSync(root+'/supabase/tests/gamification_game_rollout_verification.sql','utf8');
 await db.exec(fixture.split("set local request.jwt.claim.sub=")[0]+'commit;');
 for(const automatic of [false,true]) {
 const actor=automatic?'b1000000-0000-4000-8000-000000000001':'b1000000-0000-4000-8000-000000000002';
 await client.query("select set_config('request.jwt.claim.sub',$1,false)",[actor]);
 const sid=(await client.query("select public.start_game_solo('quiz','{\"type\":\"shared\"}',10,gen_random_uuid()) sid")).rows[0].sid;
 const a=cluster.getPgClient(),b=cluster.getPgClient();await a.connect();await b.connect();
 try {
   await a.query('begin;set role authenticated');
   await a.query("select set_config('request.jwt.claim.sub',$1,true)",[actor]);
   const legacy=(await a.query("select public.submit_game_answer($1,1,'0') data",[sid])).rows[0].data;
   if('activities' in legacy)throw new Error('Legacy response changed before cutover');
   const bpid=(await b.query('select pg_backend_pid() pid')).rows[0].pid;
   await b.query("set statement_timeout='5s'");
   if(automatic)await b.query("select set_config('request.jwt.claim.sub',$1,false)",[actor]);
   const cutting=automatic?b.query('select public.activate_learning_account()')
     :b.query("select gamification.cutover_learning_account($1,(select writer_epoch from gamification.configs where is_active),(clock_timestamp() at time zone 'Asia/Ho_Chi_Minh')::date-1,0,null,1)",[actor]);
   // Attach rejection immediately while observing the database wait state.
   const outcome=cutting.then(value=>({value}),error=>({error}));
   let waiting=false;
   for(let i=0;i<50;i++) {
     waiting=(await client.query("select wait_event='advisory' waiting from pg_stat_activity where pid=$1",[bpid])).rows[0]?.waiting===true;
     if(waiting)break;
     await new Promise(resolve=>setTimeout(resolve,10));
   }
   await a.query('commit');
   const cut=await outcome;
   if(cut.error)throw cut.error;
   if(!waiting)throw new Error('Cutover did not drain the legacy game submission');
   await a.query("select set_config('request.jwt.claim.sub',$1,false)",[actor]);
   const fresh=(await a.query("select public.submit_game_answer($1,2,'0') data",[sid])).rows[0].data;
   if(fresh.activities?.length!==1)throw new Error('Migrated submit did not capture the next new unit');
   const oldCount=(await client.query("select count(*)::int n from gamification.activity_receipts where user_id=$1 and source_key=$2",[actor,sid+':1:0'])).rows[0].n;
   if(oldCount!==0)throw new Error('Cutover backfilled the legacy game unit');
   console.log('TWO CONNECTION LEGACY GAME SUBMIT / '+(automatic?'AUTOMATIC ADMISSION':'OPERATOR CUTOVER')+' DRAIN PASS');
 } finally {await a.end();await b.end();}
 }
} else {
for (const name of ['20260730184631_initial_vertical_slice_schema.sql','20260731093114_create_user_vocab_progress.sql','20260731093115_create_review_logs.sql','20260804000000_harden_rating_idempotency_contract.sql','20261209000000_gamification_foundation.sql','20261209120000_gamification_foundation_hardening.sql',...(process.argv.includes('--red')?[]:['20261209130000_gamification_rating_receipt.sql'])]) {
 if(name==='20261209130000_gamification_rating_receipt.sql') {
   await db.exec(readFileSync(root+'/supabase/tests/gamification_foundation_verification.sql','utf8'));
   console.log('FOUNDATION SQL PASS');
   await db.exec(readFileSync(root+'/supabase/migrations/20260731093117_user_vocab_progress_rls.sql','utf8'));
   await db.exec(readFileSync(root+'/supabase/migrations/20260731093118_review_logs_rls.sql','utf8'));
 }
 await db.exec(readFileSync(root+'/supabase/migrations/'+name,'utf8')); console.log('APPLIED',name);
}
await db.exec(readFileSync(root+'/supabase/migrations/20261209140000_gamification_flashcard_allocation.sql','utf8'));
await db.exec(readFileSync(root+'/supabase/tests/gamification_rating_receipt_verification.sql','utf8'));console.log('RECEIPT AND ALLOCATION PASS');
const jobScript=readFileSync(root+'/supabase/tests/gamification_pending_verification.sql','utf8');
const jobParts=jobScript.split('call gamification.process_learning_pending(25);');
await db.exec(jobParts[0]);
await db.exec('call gamification.process_learning_pending(25)');
await db.exec(jobParts[1]);console.log('PENDING JOB PASS');
const setup=readFileSync(root+'/supabase/tests/gamification_rating_receipt_verification.sql','utf8').split('set local role authenticated;')[0];
await db.exec(setup+'commit;');
const first=cluster.getPgClient(); const second=cluster.getPgClient();
await first.connect();await second.connect();
try {
 for(const connection of [first,second]) await connection.query("select set_config('request.jwt.claim.sub','d1000000-0000-4000-8000-000000000001',false); set role authenticated");
 await Promise.all([
   first.query("select public.submit_vocabulary_rating('d1000000-0000-4000-8000-000000000004','hard','d1000000-0000-4000-8000-000000000006')"),
   second.query("select public.submit_vocabulary_rating('d1000000-0000-4000-8000-000000000004','good','d1000000-0000-4000-8000-000000000007')")
 ]);
 const checked=await client.query("select review_count from public.user_vocab_progress where user_id='d1000000-0000-4000-8000-000000000001'");
 if(checked.rows[0]?.review_count!==2) throw new Error('Concurrent SRS lost a review');
 const refs=(await client.query("select id from gamification.activity_receipts where user_id='d1000000-0000-4000-8000-000000000001' order by occurred_at")).rows;
 await Promise.all([first.query('select public.process_learning_activity($1)',[refs[0].id]),second.query('select public.process_learning_activity($1)',[refs[1].id])]);
 const totals=(await client.query("select total_xp::text from gamification.account_state where user_id='d1000000-0000-4000-8000-000000000001'")).rows;
 if(totals[0].total_xp!=='1') throw new Error('Concurrent allocation duplicated XP');
 console.log('TWO CONNECTION SOURCE AND ALLOCATION PASS');
} finally {await first.end();await second.end();}
await db.exec(readFileSync(root+'/supabase/migrations/20261209150000_gamification_target_evidence.sql','utf8'));
await db.exec('create schema game_content; create table game_content.members(session_id uuid,user_id uuid,left_at timestamptz); create table public.toeic_test_attempts(id uuid,user_id uuid,status text);');
await db.exec(readFileSync(root+'/supabase/migrations/20261209160000_gamification_learning_time.sql','utf8'));
await client.query("select set_config('request.jwt.claim.sub','d1000000-0000-4000-8000-000000000001',false);set role authenticated;");
const opened=(await client.query("select public.open_study_session('d1000000-0000-4000-8000-000000000008','flashcard','d1000000-0000-4000-8000-000000000004') as opened")).rows[0].opened;
await client.query("select public.checkpoint_study_session($1,1,0,$2)",[opened.sessionId,{foreground:true,interaction:true,focus:'vocabulary'}]);
await client.query("select public.checkpoint_study_session($1,2,0,$2)",[opened.sessionId,{foreground:true,interaction:false,focus:'vocabulary'}]);
console.log('TIME RPC SMOKE PASS');
await client.query('reset role');
await db.exec(readFileSync(root+'/supabase/migrations/20261207142000_user_streak_freezes.sql','utf8'));
// Supabase's existing public-schema SELECT default is absent in the bare auth stub.
await db.exec('grant select on public.user_streak_freezes to authenticated');
await db.exec(readFileSync(root+'/supabase/migrations/20261209170000_gamification_learning_days.sql','utf8'));
await client.query("insert into public.user_streak_freezes(user_id,baseline_day,baseline_current,baseline_longest) values('d1000000-0000-4000-8000-000000000001',(clock_timestamp() at time zone 'Asia/Ho_Chi_Minh')::date-1,5,10)");
await client.query("set role authenticated;select public.get_learning_day_status();");
console.log('DAY RPC SMOKE PASS');
await client.query('reset role');
await db.exec("alter table auth.users add column created_at timestamptz not null default '2020-01-01Z'");
await db.exec(readFileSync(root+'/supabase/migrations/20261209220000_gamification_personal_goals.sql','utf8'));
await db.exec(readFileSync(root+'/supabase/migrations/20261209230000_gamification_personal_projection.sql','utf8'));
await db.exec(readFileSync(root+'/supabase/tests/gamification_personal_goals_verification.sql','utf8'));
console.log('PERSONAL GOALS AND PROJECTION PASS');
await db.exec(readFileSync(root+'/supabase/migrations/20261209240000_gamification_achievements_preferences.sql','utf8'));
await db.exec(readFileSync(root+'/supabase/tests/gamification_achievements_verification.sql','utf8'));
console.log('ACHIEVEMENTS PREFERENCES AND QUOTA PASS');
await db.exec(readFileSync(root+'/supabase/migrations/20261209260000_fix_managed_auth_identity.sql','utf8'));
await db.exec(readFileSync(root+'/supabase/migrations/20261209270000_gamification_privacy.sql','utf8'));
await db.exec(readFileSync(root+'/supabase/tests/gamification_privacy_verification.sql','utf8'));
console.log('OWNER CONSENT, VERSION, REVOKE AND ISOLATION PASS');
const p1=cluster.getPgClient(),p2=cluster.getPgClient();await p1.connect();await p2.connect();
try {
 for(const c of [p1,p2]) await c.query("select set_config('request.jwt.claim.sub','d1000000-0000-4000-8000-000000000001',false); set role authenticated");
 const version=(await p1.query('select public.get_learning_privacy() as data')).rows[0].data.version;
 const race=await Promise.allSettled([p1.query('select public.set_learning_privacy($1,$2)',[{profile:true},version]),p2.query('select public.set_learning_privacy($1,$2)',[{hall:true},version])]);
 if(race.filter(r=>r.status==='fulfilled').length!==1 || race.filter(r=>r.status==='rejected'&&r.reason.code==='40001').length!==1) throw new Error('Consent race did not preserve one version');
 console.log('TWO CONNECTION CONSENT RACE PASS');
} finally {await p1.end();await p2.end();}
await db.exec("alter table auth.users add column raw_app_meta_data jsonb not null default '{}'::jsonb");
if(!process.argv.includes('--admin-red')) await db.exec(readFileSync(root+'/supabase/migrations/20261209280000_gamification_administration.sql','utf8'));
await db.exec(readFileSync(root+'/supabase/tests/gamification_administration_verification.sql','utf8'));
console.log('ADMIN PERMISSION, PREVIEW, REPLAY, AUDIT AND SRS PRESERVATION PASS');
await db.exec(readFileSync(root+'/supabase/tests/gamification_deletion_verification.sql','utf8'));
console.log('CONTENT DELETION PRESERVES XP AND ACCOUNT CASCADE ISOLATION PASS');
await db.exec('create table public.profiles(id uuid primary key,display_name text,avatar_path text)');
if(!process.argv.includes('--board-red')) await db.exec(readFileSync(root+'/supabase/migrations/20261209290000_gamification_leaderboard.sql','utf8'));
await db.exec(readFileSync(root+'/supabase/tests/gamification_leaderboard_verification.sql','utf8'));
console.log('LEADERBOARD GENERATION AND PUBLISH GATES PASS');
await db.exec('call gamification.refresh_learning_leaderboards()');
const boards=(await client.query("select count(*)::integer n from gamification.periods where kind='live' and state='published'")).rows[0].n;
if(boards!==12)throw new Error('Expected twelve live projections from top-level cron CALL, got '+boards);
console.log('POSTGRES TOP-LEVEL COMMITTING SCHEDULER PASS, 12 LIVE BOARDS');
const boardId=(await client.query("select id from gamification.periods where kind='live' and criterion='xp' and period_kind='week'")).rows[0].id;
const one=cluster.getPgClient(),two=cluster.getPgClient();await one.connect();await two.connect();
try{
 await one.query("select pg_advisory_lock(hashtext('gamification.period_builder'),hashtext($1))",[boardId]);
 const before=(await client.query('select build_generation from gamification.periods where id=$1',[boardId])).rows[0].build_generation;
 await two.query('call gamification.refresh_learning_period($1,clock_timestamp())',[boardId]);
 const after=(await client.query('select build_generation from gamification.periods where id=$1',[boardId])).rows[0].build_generation;
 if(before!==after)throw new Error('A second builder stole the session lock');
 await one.query("select pg_advisory_unlock(hashtext('gamification.period_builder'),hashtext($1))",[boardId]);
 const g=(await client.query('select gamification.begin_learning_period_build($1,clock_timestamp()) g',[boardId])).rows[0].g;
 await client.query('select gamification.stage_learning_period($1,$2)',[boardId,g]);
 const receipt=(await client.query("select id from gamification.activity_receipts where user_id='d1000000-0000-4000-8000-000000000001' limit 1")).rows[0].id;
 await one.query('begin'); await one.query("update gamification.activity_receipts set processing_status='error' where id=$1",[receipt]);
 const publishing=two.query('select gamification.publish_learning_period($1,$2) published',[boardId,g]);
 await new Promise(resolve=>setTimeout(resolve,30));await one.query('commit');
 if((await publishing).rows[0].published!==false)throw new Error('Publish ignored concurrent source correction');
 console.log('TWO CONNECTION BUILDER EXCLUSION AND CORRECTION/PUBLISH RACE PASS');
}finally{await one.end();await two.end();}
if(!process.argv.includes('--final-red'))await db.exec(readFileSync(root+'/supabase/migrations/20261209300000_gamification_period_finalization.sql','utf8'));
await db.exec(readFileSync(root+'/supabase/tests/gamification_finalization_verification.sql','utf8'));
console.log('FINALIZATION ADMISSION AND RECORD PUBLISH PASS');
await client.query("insert into gamification.configs(effective_at,is_active,writer_epoch,parameters) select clock_timestamp()-interval '5 days',false,9998,parameters from gamification.configs where is_active");
await db.exec('call gamification.finalize_learning_periods(2)');await db.exec('call gamification.finalize_learning_periods(2)');
const confirmed=(await client.query("select count(*)::integer n from gamification.periods where kind='record_cutoff' and state='published'")).rows[0].n;
if(confirmed<6)throw new Error('Bounded finalization failed to advance independent criteria');
const guard=await client.query("select id,ends_at,receive_until from gamification.periods where kind='final' and criterion='xp' and period_kind='week' order by ends_at desc limit 1");
if(!guard.rowCount)throw new Error('No weekly final was generated by scheduler');
const finalBoard=guard.rows[0];const a=cluster.getPgClient(),b=cluster.getPgClient();await a.connect();await b.connect();
try{
 await a.query('begin');await a.query("select pg_advisory_xact_lock_shared(hashtext('gamification.admission'),(($1::timestamptz-interval '1 second') at time zone 'Asia/Ho_Chi_Minh')::date-date '1970-01-01')",[finalBoard.receive_until]);
 const g=(await b.query('select gamification.begin_learning_period_build($1,$2) g',[finalBoard.id,finalBoard.ends_at])).rows[0].g;
 if((await b.query('select gamification.stage_learning_period($1,$2) staged',[finalBoard.id,g])).rows[0].staged!==false)throw new Error('Final ignored an uncommitted prior-day admission');
 const waiting=(await b.query('select error_code,build_complete from gamification.periods where id=$1',[finalBoard.id])).rows[0];
 if(waiting.error_code!=='WAIT_ADMISSION'||waiting.build_complete)throw new Error('Candidate was marked ready before the fence');
 await a.query('commit');
 await b.query('select gamification.stage_learning_period($1,$2)',[finalBoard.id,g]);
 if((await b.query('select gamification.publish_learning_period($1,$2) published',[finalBoard.id,g])).rows[0].published!==true)throw new Error('Final failed after fresh post-fence snapshot');
 console.log('BOUNDED COMMITTING FINALIZATION AND TWO-CONNECTION ADMISSION FENCE PASS');
}finally{await a.end();await b.end();}
if(!process.argv.includes('--shares-red'))await db.exec(readFileSync(root+'/supabase/migrations/20261209310000_gamification_community_shares.sql','utf8'));
await db.exec(readFileSync(root+'/supabase/tests/gamification_shares_verification.sql','utf8'));
console.log('COMMUNITY SHARE PERMISSIONS AND REVOCATION PASS');
await db.exec(readFileSync(root+'/supabase/migrations/20261209320000_gamification_account_cutover.sql','utf8'));
await db.exec(readFileSync(root+'/supabase/tests/gamification_cutover_verification.sql','utf8'));
console.log('ACCOUNT CUTOVER, LEGACY BALANCE AND UI ROLLBACK PASS');
await db.exec(readFileSync(root+'/supabase/tests/gamification_trial_verification.sql','utf8'));
console.log('TRIAL B PRICES AND LEVEL5/20/50/100 CURVE ARITHMETIC PASS (not observed learner sessions)');
const timeWriter=cluster.getPgClient(),consentWriter=cluster.getPgClient();
await timeWriter.connect(); await consentWriter.connect();
try {
 const user=randomUUID(); await client.query('insert into auth.users(id) values($1)',[user]);
 await client.query('select gamification.initialize_account($1)',[user]);
 await consentWriter.query("select set_config('request.jwt.claim.sub',$1,false)",[user]);
 await consentWriter.query("select public.set_learning_privacy('{\"leaderboard\":true}',0)");
 await timeWriter.query("set deadlock_timeout='100ms';set statement_timeout='3s';begin");
 await consentWriter.query("set deadlock_timeout='100ms';set statement_timeout='3s';begin");
 await timeWriter.query("select gamification.invalidate_learning_periods('time','-infinity','infinity')");
 const pid=(await consentWriter.query('select pg_backend_pid() pid')).rows[0].pid;
 const consentResult=consentWriter.query("select public.set_learning_privacy('{\"leaderboard\":false}',1)").then(()=>null,error=>error);
 let blocked=false;
 for(let attempt=0;attempt<50;attempt++) {
   blocked=(await client.query('select cardinality(pg_blocking_pids($1))>0 blocked',[pid])).rows[0].blocked;
   if(blocked) break; await new Promise(resolve=>setTimeout(resolve,10));
 }
 if(!blocked) throw new Error('Consent/time test did not overlap transactions');
 await timeWriter.query("select gamification.invalidate_learning_periods('regularity','-infinity','infinity')");
 await timeWriter.query('commit');
 const failure=await consentResult; if(failure) throw failure;
 await consentWriter.query('commit'); console.log('CROSS-USER CONSENT/TIME LOCK ORDER PASS');
} finally { await timeWriter.query('rollback').catch(()=>{});await consentWriter.query('rollback').catch(()=>{});await timeWriter.end();await consentWriter.end(); }
const legacy=cluster.getPgClient(),operator=cluster.getPgClient();await legacy.connect();await operator.connect();
try {
 const user=randomUUID(); await client.query('insert into auth.users(id) values($1)',[user]);
 await client.query('select gamification.initialize_account($1)',[user]);
 await client.query('insert into public.user_streak_freezes(user_id) values($1)',[user]);
 const epoch=(await client.query('select writer_epoch from gamification.configs where is_active')).rows[0].writer_epoch;
 const day=(await client.query("select ((clock_timestamp() at time zone 'Asia/Ho_Chi_Minh')::date-1)::text baseline_day")).rows[0].baseline_day;
 await legacy.query("select set_config('request.jwt.claim.sub',$1,false);",[user]);
 await legacy.query('set role authenticated;begin');
 await legacy.query('update public.user_streak_freezes set freeze_count=2 where user_id=$1',[user]);
 const pid=(await operator.query('select pg_backend_pid() pid')).rows[0].pid;
 const pending=operator.query('select gamification.cutover_learning_account($1,$2,$3,0,null,1)',[user,epoch,day]).then(()=>null,error=>error);
 let blocked=false;
 for(let attempt=0;attempt<50;attempt++) {
   blocked=(await client.query('select cardinality(pg_blocking_pids($1))>0 blocked',[pid])).rows[0].blocked;
   if(blocked)break;await new Promise(resolve=>setTimeout(resolve,10));
 }
 if(!blocked)throw new Error('Cutover did not drain in-flight legacy Freeze write');
 await legacy.query('commit');const conflict=await pending;
 if(conflict?.code!=='40001')throw new Error('Changed Freeze balance was overwritten by stale cutover');
 await operator.query('select gamification.cutover_learning_account($1,$2,$3,0,null,2)',[user,epoch,day]);
 const attempted=await legacy.query('update public.user_streak_freezes set freeze_count=0 where user_id=$1',[user]);
 if(attempted.rowCount!==0)throw new Error('Old tab wrote after cutover');
 console.log('TWO CONNECTION LEGACY WRITER DRAIN AND STALE BASELINE PASS');
} finally {await legacy.query('rollback').catch(()=>{});await legacy.end();await operator.end();}
const oldInsert=cluster.getPgClient(),newInsert=cluster.getPgClient();await oldInsert.connect();await newInsert.connect();
try {
 await client.query(`create function gamification.test_cutover_insert_pause() returns trigger language plpgsql as $$begin
   if current_setting('gamification.test_cutover_insert',true)='on' then
     perform pg_advisory_xact_lock(hashtext('gamification.test_cutover_insert'),0); end if; return new; end$$;
   create trigger test_cutover_insert_pause before insert on public.user_streak_freezes for each row execute function gamification.test_cutover_insert_pause()`);
 const user=randomUUID();await client.query('insert into auth.users(id) values($1)',[user]);await client.query('select gamification.initialize_account($1)',[user]);
 await oldInsert.query("select set_config('request.jwt.claim.sub',$1,false)",[user]);await oldInsert.query('set role authenticated');
 await oldInsert.query("select pg_advisory_lock(hashtext('gamification.test_cutover_insert'),0)");
 await newInsert.query("select set_config('gamification.test_cutover_insert','on',false)");
 const pid=(await newInsert.query('select pg_backend_pid() pid')).rows[0].pid;
 const epoch=(await client.query('select writer_epoch from gamification.configs where is_active')).rows[0].writer_epoch;
 const day=(await client.query("select ((clock_timestamp() at time zone 'Asia/Ho_Chi_Minh')::date-1)::text baseline_day")).rows[0].baseline_day;
 const applying=newInsert.query('select gamification.cutover_learning_account($1,$2,$3,0,null,1)',[user,epoch,day]).then(()=>null,error=>error);
 let blocked=false;for(let attempt=0;attempt<50;attempt++) {
   blocked=(await client.query('select cardinality(pg_blocking_pids($1))>0 blocked',[pid])).rows[0].blocked;
   if(blocked)break;await new Promise(resolve=>setTimeout(resolve,10));
 }
 if(!blocked)throw new Error('Missing-row cutover race did not reach insert boundary');
 await oldInsert.query('insert into public.user_streak_freezes(user_id,freeze_count) values($1,2)',[user]);
 await oldInsert.query("select pg_advisory_unlock(hashtext('gamification.test_cutover_insert'),0)");
 const failure=await applying;
 if(failure?.code!=='40001')throw new Error('Missing-row race activated an unverified legacy Freeze balance');
 if((await client.query('select baseline_day from public.user_streak_freezes where user_id=$1',[user])).rows[0].baseline_day!==null)
   throw new Error('Rejected missing-row cutover left an activated baseline');
 console.log('TWO CONNECTION MISSING FREEZE ROW INSERT RACE PASS');
}finally{await oldInsert.end();await newInsert.end();await client.query('drop trigger test_cutover_insert_pause on public.user_streak_freezes;drop function gamification.test_cutover_insert_pause()');}
const liveWriter=cluster.getPgClient();await liveWriter.connect();
try {
 const user='d1000000-0000-4000-8000-000000000001';
 await liveWriter.query("select set_config('request.jwt.claim.sub',$1,false)",[user]);await liveWriter.query('set role authenticated');
 const version=(await liveWriter.query('select public.get_learning_privacy() data')).rows[0].data.version;
 await liveWriter.query('select public.set_learning_privacy($1,$2)',[{leaderboard:true},version]);
 await client.query('call gamification.process_learning_pending(100)');
 const cutoff=(await client.query('select clock_timestamp() cutoff')).rows[0].cutoff;
 const period=(await client.query("select id from gamification.periods where kind='live' and criterion='xp' and period_kind='week'")).rows[0].id;
 const writes=[],publishes=[];
 for(let sample=0;sample<20;sample++) {
   const generation=(await client.query('select gamification.begin_learning_period_build($1,$2) g',[period,cutoff])).rows[0].g;
   await client.query('select gamification.stage_learning_period($1,$2)',[period,generation]);
   let started=performance.now();
   await liveWriter.query("select public.submit_vocabulary_rating('d1000000-0000-4000-8000-000000000004','again',$1)",[randomUUID()]);
   writes.push(performance.now()-started);started=performance.now();
   if(!(await client.query('select gamification.publish_learning_period($1,$2) published',[period,generation])).rows[0].published)
     throw new Error('New post-cutoff learning starved live publication');
   publishes.push(performance.now()-started);
 }
 const percentile=(samples,p)=>samples.sort((a,b)=>a-b)[Math.ceil(samples.length*p)-1].toFixed(2);
 console.log('NATIVE POST-CUTOFF TRAFFIC: 20/20 publishes; writer ms p50='+percentile(writes,.5)+' p95='+percentile(writes,.95)
   +'; publish ms p50='+percentile(publishes,.5)+' p95='+percentile(publishes,.95)+' (not managed cron/end-to-end lag)');
}finally{await liveWriter.end();}
if(process.argv.includes('--recovery-drill')) {
 const actor='d1000000-0000-4000-8000-000000000001',deletedOwner=randomUUID(),word=randomUUID(),requestKey=randomUUID();
 await client.query('insert into auth.users(id) values($1)',[deletedOwner]);await client.query('select gamification.initialize_account($1)',[deletedOwner]);
 const beforeXp=(await client.query('select total_xp::text xp from gamification.account_state where user_id=$1',[actor])).rows[0].xp;
 // Cold physical backup, entirely inside this disposable test cluster's directory.
 await client.end();await cluster.stop();cpSync(sourceDirectory,join(testRoot,'backup'),{recursive:true});
 await cluster.start();client=cluster.getPgClient();await client.connect();
 await client.query(`insert into public.vocabularies select (jsonb_populate_record(null::public.vocabularies,
   to_jsonb(v)||jsonb_build_object('id',$1::uuid,'word','recovery-evidence','created_at',clock_timestamp(),'updated_at',clock_timestamp()))).*
   from public.vocabularies v where id='d1000000-0000-4000-8000-000000000004'`,[word]);
 await client.query("select set_config('request.jwt.claim.sub',$1,false)",[actor]);
 await client.query('select public.submit_vocabulary_rating($1,$2,$3)',[word,'good',requestKey]);
 const rowSpecs=[['public.vocabularies','id',word],['gamification.targets','id',null],['gamification.target_aliases','source_key',word],
   ['public.review_logs','idempotency_key',requestKey],['public.user_vocab_progress','vocabulary_id',word],
   ['gamification.activity_receipts','source_key',requestKey]];
 const target=(await client.query("select target_id from gamification.target_aliases where user_id=$1 and source_kind='vocabulary' and source_key=$2",[actor,word])).rows[0].target_id;
 rowSpecs[1][2]=target;
 const preserved=[];
 for(const [table,key,value] of rowSpecs) {
   const row=(await client.query(`select to_jsonb(t) payload from ${table} t where user_id=$1 and ${key}::text=$2`,[actor,value])).rows;
   if(row.length!==1)throw new Error('Recovery drill expected one owned '+table+' row');preserved.push([table,row[0].payload]);
 }
 const version=(await client.query('select public.get_learning_privacy() data')).rows[0].data.version;
 await client.query('select public.set_learning_privacy($1,$2)',[{leaderboard:false,hall:false,activity:false,profile:false},version]);
 await client.query('delete from auth.users where id=$1',[deletedOwner]);
 cpSync(join(testRoot,'backup'),join(testRoot,'restored'),{recursive:true});
 const restoredCluster=new EmbeddedPostgres({databaseDir:join(testRoot,'restored'),user:'postgres',password:testPassword,
   port:55447,persistent:true,postgresFlags:['-h','127.0.0.1'],onLog:()=>{},onError:()=>{}});
 await restoredCluster.start();const restored=restoredCluster.getPgClient();await restored.connect();
 try {
   if((await restored.query('select count(*)::int n from public.review_logs where idempotency_key=$1',[requestKey])).rows[0].n!==0)
     throw new Error('Recovery backup accidentally contained a later learning write');
   await restored.query('begin');
   // Replay the verified post-backup source rows with their original IDs/receipt timestamp.
   await restored.query('alter table gamification.activity_receipts disable trigger receipt_admission');
   for(const [table,payload] of preserved) await restored.query(`insert into ${table} select (jsonb_populate_record(null::${table},$1::jsonb)).*`,[payload]);
   await restored.query('set constraints all immediate;set constraints all deferred');
   await restored.query('alter table gamification.activity_receipts enable trigger receipt_admission');
   // Requests recorded after the backup must be applied before serving any restored projection.
   await restored.query('delete from auth.users where id=$1',[deletedOwner]);
   await restored.query("select set_config('request.jwt.claim.sub',$1,true)",[actor]);
   const oldVersion=(await restored.query('select public.get_learning_privacy() data')).rows[0].data.version;
   await restored.query('select public.set_learning_privacy($1,$2)',[{leaderboard:false,hall:false,activity:false,profile:false},oldVersion]);
   await restored.query('commit');
   await restored.query("select set_config('request.jwt.claim.sub',$1,false)",[actor]);
   const receipt=preserved.find(([table])=>table==='gamification.activity_receipts')[1];
   await restored.query('select public.process_learning_activity($1)',[receipt.id]);
   await restored.query('select public.submit_vocabulary_rating($1,$2,$3)',[word,'good',requestKey]);
   await restored.query('select public.process_learning_activity($1)',[receipt.id]);
   const checks=(await restored.query(`select
     (select count(*)=1 from public.review_logs where user_id=$1 and idempotency_key=$2) one_review,
     (select id::text=$3 from gamification.activity_receipts where user_id=$1 and source_key=$2::text) same_receipt,
     (select total_xp=$4::bigint+1 from gamification.account_state where user_id=$1) xp_preserved,
     not exists(select from auth.users where id=$5) deletion_applied,
     not exists(select from gamification.account_state where user_id=$5) deleted_private_data,
     not exists(select from gamification.privacy_history where user_id=$1 and valid_until is null and (leaderboard or hall or activity or profile)) withdrawal_applied`,
     [actor,requestKey,receipt.id,beforeXp,deletedOwner])).rows[0];
   if(Object.values(checks).some(value=>value!==true))throw new Error('Recovery preservation checks failed: '+JSON.stringify(checks));
   console.log('COLD PHYSICAL BACKUP/RESTORE + POST-BACKUP RECEIPT/XP/DELETION/WITHDRAWAL PASS (native auth stub; not managed Auth/Storage)');
 }finally{await restored.end();await restoredCluster.stop();}
}
}
} catch(error) { console.error('ASSERTION FAILED',error.message,error.code,error.where); process.exitCode=1; } finally {
 try { await db.close();
   const directory=realpathSync(testRoot),boundary=realpathSync(tmpdir())+sep;
   if(!directory.startsWith(boundary+'easytoeic-gamification-'))throw new Error('Unsafe temporary cleanup path');
   rmSync(directory,{recursive:true,force:true,maxRetries:5,retryDelay:100});
 } catch(error) { console.warn('CLEANUP ONLY',error.message); }
}





