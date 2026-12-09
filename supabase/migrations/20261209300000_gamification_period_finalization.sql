-- T18. Local/staging first: source admission and historical publication fences.
set local lock_timeout='3s';
create function gamification.admit_learning_source() returns timestamptz
language plpgsql security definer set search_path=pg_catalog as $$
declare day_seen date; admitted timestamptz;
begin
 loop
   day_seen:=(clock_timestamp() at time zone 'Asia/Ho_Chi_Minh')::date;
   perform pg_advisory_xact_lock_shared(hashtext('gamification.admission'),day_seen-date '1970-01-01');
   admitted:=clock_timestamp();
   exit when (admitted at time zone 'Asia/Ho_Chi_Minh')::date=day_seen;
 end loop;
 return admitted;
end $$;
create function gamification.stamp_learning_admission() returns trigger
language plpgsql security definer set search_path=pg_catalog as $$
declare accepted timestamptz;
begin
 accepted:=gamification.admit_learning_source();
 if tg_op='INSERT' then new.received_at:=accepted; else new.received_at:=old.received_at; end if;
 return new;
end $$;
create trigger receipt_admission before insert on gamification.activity_receipts
 for each row execute function gamification.stamp_learning_admission();
create trigger time_admission before insert or update of end_at,verification_status on gamification.time_segments
 for each row execute function gamification.stamp_learning_admission();

create function gamification.learning_admission_clear(p_receive_until timestamptz) returns boolean
language sql stable security definer set search_path=pg_catalog as $$
 select not exists(select from pg_locks where locktype='advisory' and objsubid=2 and granted and mode='ShareLock'
   and classid::bigint=(hashtext('gamification.admission')::bigint & 4294967295)
   and objid::bigint<((p_receive_until at time zone 'Asia/Ho_Chi_Minh')::date-date '1970-01-01'))
$$;

-- Preserve the tested snapshot builder; the wrapper supplies the admission fence.
alter function gamification.stage_learning_period(uuid,bigint) rename to stage_learning_period_snapshot;
create function gamification.stage_learning_period(p_period uuid,p_generation bigint) returns boolean
language plpgsql security definer set search_path=pg_catalog as $$
declare p gamification.periods;
begin
 perform gamification.source_gate();
 select * into strict p from gamification.periods where id=p_period;
 if p.build_generation<>p_generation then return false; end if;
 if p.kind in ('final','record_cutoff') then
   if clock_timestamp()<p.receive_until or not gamification.learning_admission_clear(p.receive_until) then
     update gamification.periods set error_code=case when clock_timestamp()<p.receive_until then 'WAIT_WINDOW' else 'WAIT_ADMISSION' end,
       build_complete=false where id=p_period and build_generation=p_generation;
     return false;
   end if;
   -- A new generation, not a clock tick, must replace a previously incomplete conclusion.
   if p.build_complete and p.error_code is not null then return false; end if;
 end if;
 return gamification.stage_learning_period_snapshot(p_period,p_generation);
end $$;

create table gamification.record_holders (
 id uuid primary key default gen_random_uuid(),user_id uuid not null references auth.users(id) on delete cascade,
 criterion text not null check(criterion in ('xp','time','regularity')),established_cutoff timestamptz not null,
 ended_cutoff timestamptz,record_value bigint not null check(record_value>0),
 period_id uuid not null references gamification.periods(id),confirmed_at timestamptz not null default clock_timestamp(),
 revision bigint not null default 1 check(revision>0),validity text not null default 'valid' check(validity in ('valid','excluded')),
 unique(user_id,id),unique(user_id,criterion,established_cutoff),
 check(ended_cutoff is null or ended_cutoff>=established_cutoff)
);
create unique index record_holders_current on gamification.record_holders(user_id,criterion) where ended_cutoff is null;
create index record_holders_history on gamification.record_holders(criterion,established_cutoff,ended_cutoff);
alter table gamification.record_holders enable row level security;
alter table gamification.record_holders force row level security;
revoke all on gamification.record_holders from public,anon,authenticated,service_role;

alter function gamification.publish_learning_period(uuid,bigint) rename to publish_learning_period_projection;
create function gamification.publish_learning_period(p_period uuid,p_generation bigint) returns boolean
language plpgsql security definer set search_path=pg_catalog as $$
begin
 if exists(select from gamification.periods where id=p_period and kind='record_cutoff') then return false; end if;
 return gamification.publish_learning_period_projection(p_period,p_generation);
end $$;

-- Use the same cutoff order as the record publisher to avoid a multi-period lock cycle.
create or replace function gamification.invalidate_learning_periods(p_criterion text,p_from timestamptz,p_to timestamptz,p_eligibility boolean default false)
returns void language plpgsql security definer set search_path=pg_catalog as $$
declare p gamification.periods; published_affected boolean;
begin
 perform gamification.source_gate();
 for p in select * from gamification.periods
   where (p_criterion is null or criterion=p_criterion)
     and ((p_eligibility and kind='live') or (not p_eligibility and starts_at<p_to and coalesce(ends_at,'infinity')>p_from))
   order by case criterion when 'xp' then 0 when 'time' then 1 else 2 end,
     case when kind='record_cutoff' then slot_at else starts_at end,id for update loop
   if p_eligibility or p_from<greatest(p.data_cutoff,coalesce(p.build_cutoff,p.data_cutoff)) then
     published_affected:=p.generation>0 and (p_eligibility or p_from<p.data_cutoff);
     update gamification.periods set input_revision=input_revision+1,
       state=case when published_affected then 'correction_pending' else state end,updated_at=clock_timestamp() where id=p.id;
   end if;
 end loop;
end $$;

create function gamification.prepare_learning_records(p_period uuid,p_generation bigint) returns jsonb
language plpgsql security definer set search_path=pg_catalog as $$
declare p gamification.periods; predecessor gamification.periods; first_cutoff timestamptz; prior_max bigint;
 current_max bigint; winner_ids uuid[]; h gamification.record_holders; previous_value bigint; previous_period uuid;
 updates jsonb:='[]'; additions jsonb:='[]'; removals jsonb; new_holder uuid;
begin
 perform gamification.source_gate();
 select * into strict p from gamification.periods where id=p_period;
 if p.kind<>'record_cutoff' or p.build_generation<>p_generation or not p.build_complete or p.error_code is not null
   or p.input_revision is distinct from p.built_input_revision then return null; end if;
 select (date_trunc('day',min(effective_at) at time zone 'Asia/Ho_Chi_Minh')+interval '1 day') at time zone 'Asia/Ho_Chi_Minh'
   into first_cutoff from gamification.configs;
 if p.build_cutoff>first_cutoff then
   select * into predecessor from gamification.periods where kind='record_cutoff' and criterion=p.criterion
     and period_kind='all' and starts_at=p.starts_at and slot_at=p.build_cutoff-interval '1 day';
   if predecessor.id is null or predecessor.state<>'published' or predecessor.input_revision is distinct from predecessor.built_input_revision then
     update gamification.periods set error_code='WAIT_PREDECESSOR' where id=p.id and build_generation=p_generation;
     return null;
   end if;
 elsif p.build_cutoff<>first_cutoff then raise invalid_parameter_value using message='INVALID_RECORD_CUTOFF'; end if;
 select coalesce(max(e.value),0) into prior_max from gamification.period_entries e join gamification.periods history
   on history.id=e.period_id and history.generation=e.generation where history.kind='record_cutoff' and history.criterion=p.criterion
   and history.starts_at=p.starts_at and history.slot_at<p.build_cutoff and history.state='published' and e.rank=1;
 select coalesce(max(value),0) into current_max from gamification.period_entries where period_id=p.id and generation=p_generation;
 select coalesce(array_agg(user_id),'{}') into winner_ids from gamification.period_entries
   where period_id=p.id and generation=p_generation and value=current_max and current_max>=prior_max;
 select coalesce(jsonb_agg(id),'[]') into removals from gamification.record_holders
   where criterion=p.criterion and established_cutoff>=p.build_cutoff;
 -- Existing intervals before C are trusted; rebuild only their suffix and future intervals.
 for h in select * from gamification.record_holders where criterion=p.criterion and validity='valid' and established_cutoff<p.build_cutoff
   and (ended_cutoff is null or ended_cutoff>=p.build_cutoff) order by id loop
   select max(e.value) into previous_value from gamification.period_entries e join gamification.periods history
     on history.id=e.period_id and history.generation=e.generation where e.user_id=h.user_id and history.kind='record_cutoff'
     and history.criterion=p.criterion and history.starts_at=p.starts_at and history.slot_at>=h.established_cutoff and history.slot_at<p.build_cutoff
     and history.state='published' and e.rank=1;
   if previous_value is null then raise exception 'Missing predecessor record evidence' using errcode='55000'; end if;
   select history.id into previous_period from gamification.period_entries e join gamification.periods history
     on history.id=e.period_id and history.generation=e.generation where e.user_id=h.user_id and history.kind='record_cutoff'
     and history.criterion=p.criterion and history.starts_at=p.starts_at and history.slot_at<p.build_cutoff and history.state='published' and e.value=previous_value
     order by history.slot_at desc limit 1;
   updates:=updates||jsonb_build_array(jsonb_build_object('id',h.id,'userId',h.user_id,
     'endedCutoff',case when current_max>prior_max and not h.user_id=any(winner_ids) then p.build_cutoff end,
     'value',case when h.user_id=any(winner_ids) then greatest(previous_value,current_max) else previous_value end,
     'periodId',case when h.user_id=any(winner_ids) then p.id else previous_period end));
 end loop;
 foreach new_holder in array winner_ids loop
   if not exists(select from jsonb_array_elements(updates) u where u->>'userId'=new_holder::text) then
     additions:=additions||jsonb_build_array(jsonb_build_object('id',coalesce((select id from gamification.record_holders
       where user_id=new_holder and criterion=p.criterion and established_cutoff=p.build_cutoff),gen_random_uuid()),'userId',new_holder,'value',current_max));
   end if;
 end loop;
 update gamification.periods set record_predecessor_id=predecessor.id,record_predecessor_generation=nullif(predecessor.generation,0)
   where id=p.id and build_generation=p_generation;
 return jsonb_build_object('periodId',p.id,'generation',p_generation,'predecessor',predecessor.id,
   'predecessorGeneration',predecessor.generation,'remove',removals,'update',updates,'add',additions);
end $$;

create function gamification.confirm_learning_records(p_period uuid,p_generation bigint,p_proposal jsonb) returns boolean
language plpgsql security definer set search_path=pg_catalog as $$
declare p gamification.periods; predecessor gamification.periods; proposed record; pred_id uuid;
begin
 perform gamification.source_gate();
 select criterion into strict p.criterion from gamification.periods where id=p_period;
 perform pg_advisory_xact_lock(hashtext('gamification.record_publish'),hashtext(p.criterion));
 pred_id:=(p_proposal->>'predecessor')::uuid;
 perform 1 from gamification.periods where id=p_period or id=pred_id order by slot_at,id for update;
 select * into strict p from gamification.periods where id=p_period;
 if p.generation=p_generation and p.state='published' then return true; end if;
 if p_proposal is null or p.kind<>'record_cutoff' or p_proposal->>'periodId'<>p.id::text
   or (p_proposal->>'generation')::bigint<>p_generation or p.build_generation<>p_generation
   or not p.build_complete or p.error_code is not null or p.input_revision is distinct from p.built_input_revision
   or clock_timestamp()<p.receive_until or p.record_predecessor_id is distinct from pred_id then return false; end if;
 if pred_id is not null then
   select * into strict predecessor from gamification.periods where id=pred_id;
   if predecessor.state<>'published' or predecessor.input_revision is distinct from predecessor.built_input_revision
     or predecessor.generation<>(p_proposal->>'predecessorGeneration')::bigint
     or predecessor.generation<>p.record_predecessor_generation or predecessor.slot_at<>p.build_cutoff-interval '1 day' then return false; end if;
 end if;
 if not gamification.publish_learning_period_projection(p_period,p_generation) then return false; end if;
 -- Keep invalidated source IDs for share provenance and audit; never erase a published reference.
 update gamification.record_holders set validity='excluded',ended_cutoff=greatest(established_cutoff,p.build_cutoff),revision=revision+1
   where criterion=p.criterion and validity='valid' and id in (select value::uuid from jsonb_array_elements_text(p_proposal->'remove'));
 for proposed in select value from jsonb_array_elements(p_proposal->'update') loop
   update gamification.record_holders set ended_cutoff=(proposed.value->>'endedCutoff')::timestamptz,
     record_value=(proposed.value->>'value')::bigint,period_id=(proposed.value->>'periodId')::uuid,
     revision=revision+1,confirmed_at=clock_timestamp() where id=(proposed.value->>'id')::uuid and criterion=p.criterion
       and (ended_cutoff,record_value,period_id) is distinct from
         ((proposed.value->>'endedCutoff')::timestamptz,(proposed.value->>'value')::bigint,(proposed.value->>'periodId')::uuid);
 end loop;
 for proposed in select value from jsonb_array_elements(p_proposal->'add') loop
   insert into gamification.record_holders(id,user_id,criterion,established_cutoff,record_value,period_id)
   values((proposed.value->>'id')::uuid,(proposed.value->>'userId')::uuid,p.criterion,p.build_cutoff,
     (proposed.value->>'value')::bigint,p.id)
   on conflict(user_id,criterion,established_cutoff) do update set validity='valid',ended_cutoff=null,
     record_value=excluded.record_value,period_id=excluded.period_id,revision=gamification.record_holders.revision+1,confirmed_at=clock_timestamp();
 end loop;
 return true;
end $$;

create procedure gamification.refresh_learning_record(p_period uuid,p_cutoff timestamptz)
language plpgsql as $$
declare generation bigint; proposal jsonb; failed boolean:=false; problem text;
begin
 if not pg_catalog.pg_try_advisory_lock(pg_catalog.hashtext('gamification.period_builder'),pg_catalog.hashtext(p_period::text)) then return; end if;
 if exists(select from gamification.periods where id=p_period and state='published' and data_cutoff=p_cutoff
   and input_revision=built_input_revision) then
   perform pg_catalog.pg_advisory_unlock(pg_catalog.hashtext('gamification.period_builder'),pg_catalog.hashtext(p_period::text));
   return;
 end if;
 begin generation:=gamification.begin_learning_period_build(p_period,p_cutoff);
 exception when others then failed:=true; end;
 commit;
 if not failed then
   begin
     if gamification.stage_learning_period(p_period,generation) then proposal:=gamification.prepare_learning_records(p_period,generation); end if;
   exception when others then
     get stacked diagnostics problem=returned_sqlstate;
     update gamification.periods set error_code=problem,build_complete=false where id=p_period and build_generation=generation;
     failed:=true;
   end;
   commit;
 end if;
 if not failed and proposal is not null then
   begin perform gamification.confirm_learning_records(p_period,generation,proposal);
   exception when others then null; end;
   commit;
 end if;
 perform pg_catalog.pg_advisory_unlock(pg_catalog.hashtext('gamification.period_builder'),pg_catalog.hashtext(p_period::text));
end $$;
revoke all on procedure gamification.refresh_learning_record(uuid,timestamptz) from public,anon,authenticated,service_role;

create or replace function gamification.period_values(p_period uuid,p_generation bigint)
returns table(user_id uuid,value bigint,eligibility_ref uuid,source_version bigint)
language sql stable security definer set search_path=pg_catalog as $$
 with scope as (select * from gamification.periods where id=p_period and build_generation=p_generation),
 eligible as (
   select a.*,h.id consent_id,p.criterion,p.period_kind,p.starts_at,p.build_cutoff,p.receive_until
   from scope p cross join gamification.account_state a join gamification.privacy_history h on h.user_id=a.user_id
   where h.leaderboard and ((p.kind='live' and h.valid_until is null)
     or (p.kind<>'live' and h.valid_from<p.build_cutoff and (h.valid_until is null or h.valid_until>=p.build_cutoff)))
 ), values_at_cutoff as (
   select a.user_id,a.consent_id,a.source_version,case a.criterion
     when 'xp' then (select coalesce(sum(l.delta_xp),0)::bigint from gamification.xp_ledger l
       join gamification.activity_receipts r on r.user_id=l.user_id and r.id=l.receipt_id
       where l.user_id=a.user_id and l.effective_at>=a.starts_at and l.effective_at<a.build_cutoff
         and (a.receive_until is null or r.received_at<a.receive_until or l.adjustment_id is not null
           or exists(select from gamification.adjustments j where j.user_id=a.user_id and j.object_kind='receipt' and j.object_key=r.id::text)))
     when 'time' then (gamification.ranked_active_ms(a.user_id,a.starts_at,a.build_cutoff,a.receive_until)
       +case when a.period_kind='all' then a.baseline_active_ms else 0 end)/1000
     else gamification.ranked_regularity(a.user_id,a.period_kind,a.starts_at,a.build_cutoff,a.receive_until) end measured
   from eligible a
 ) select user_id,measured,consent_id,source_version from values_at_cutoff where measured>0
$$;

create procedure gamification.finalize_learning_periods(p_limit integer default 8)
language plpgsql as $$
declare metric_code text; period_code text; launched timestamptz; first_cutoff timestamptz; at_time timestamptz:=clock_timestamp();
 candidate record; period_id uuid; step interval;
begin
 if p_limit is null or p_limit not between 1 and 32 then raise invalid_parameter_value; end if;
 select min(effective_at) into launched from gamification.configs;
 first_cutoff:=(date_trunc('day',launched at time zone 'Asia/Ho_Chi_Minh')+interval '1 day') at time zone 'Asia/Ho_Chi_Minh';
 foreach metric_code in array array['xp','time','regularity'] loop
   -- Oldest dirty/missing cutoff first; no record may leap over its predecessor.
   for candidate in
     select cutoff from generate_series(first_cutoff,
       (date_trunc('day',at_time at time zone 'Asia/Ho_Chi_Minh')-interval '1 day') at time zone 'Asia/Ho_Chi_Minh',interval '1 day') cutoff
     left join gamification.periods p on p.kind='record_cutoff' and p.criterion=metric_code and p.period_kind='all' and p.starts_at=launched and p.slot_at=cutoff
     where p.id is null or p.state<>'published' or p.input_revision is distinct from p.built_input_revision order by cutoff limit p_limit
   loop
     period_id:=gamification.register_learning_period('record_cutoff',metric_code,'all',launched,null,candidate.cutoff);
     commit;
     if period_id is null then exit; end if;
     call gamification.refresh_learning_record(period_id,candidate.cutoff);
     if not exists(select from gamification.periods where id=period_id and state='published') then exit; end if;
   end loop;
   foreach period_code in array array['week','month'] loop
     step:=case when period_code='week' then interval '7 days' else interval '1 month' end;
     for candidate in
       select start_local at time zone 'Asia/Ho_Chi_Minh' starts_at,(start_local+step) at time zone 'Asia/Ho_Chi_Minh' ends_at
       from generate_series(date_trunc(period_code,launched at time zone 'Asia/Ho_Chi_Minh'),
         date_trunc(period_code,at_time at time zone 'Asia/Ho_Chi_Minh')-step,step) start_local
       left join gamification.periods p on p.kind='final' and p.criterion=metric_code and p.period_kind=period_code
         and p.starts_at=start_local at time zone 'Asia/Ho_Chi_Minh'
       where (start_local+step) at time zone 'Asia/Ho_Chi_Minh'<=at_time-interval '24 hours'
         and (p.id is null or p.state<>'published' or p.input_revision is distinct from p.built_input_revision)
       order by start_local limit p_limit
     loop
       period_id:=gamification.register_learning_period('final',metric_code,period_code,candidate.starts_at,candidate.ends_at,candidate.ends_at);
       commit;
       if period_id is null then exit; end if;
       call gamification.refresh_learning_period(period_id,candidate.ends_at);
     end loop;
   end loop;
 end loop;
end $$;
revoke all on procedure gamification.finalize_learning_periods(integer) from public,anon,authenticated,service_role;

do $$ declare f record; begin
 for f in select p.oid::regprocedure signature from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='gamification'
   and p.proname in ('admit_learning_source','stamp_learning_admission','learning_admission_clear','stage_learning_period',
     'stage_learning_period_snapshot','publish_learning_period','publish_learning_period_projection','prepare_learning_records','confirm_learning_records') loop
   execute format('revoke all on function %s from public,anon,authenticated,service_role',f.signature);
 end loop;
end $$;

do $$ begin
 if exists(select from pg_extension where extname='pg_cron') then
   perform cron.schedule('gamification-finalization','*/5 * * * *','call gamification.finalize_learning_periods(8)');
 end if;
end $$;
