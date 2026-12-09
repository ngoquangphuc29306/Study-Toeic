-- T17. Private projections only; rollout remains closed in Next.js.
-- Apply to an isolated database first: source invalidation is part of this migration.
set local lock_timeout='3s';
create table gamification.periods (
 id uuid primary key default gen_random_uuid(),kind text not null check(kind in ('live','comparison','final','record_cutoff')),
 criterion text not null check(criterion in ('xp','time','regularity')),
 period_kind text not null check(period_kind in ('day','week','month','all')),
 starts_at timestamptz not null,ends_at timestamptz,slot_at timestamptz not null,data_cutoff timestamptz not null,
 receive_until timestamptz,state text not null default 'pending' check(state in ('pending','published','correction_pending')),
 generation bigint not null default 0 check(generation>=0),build_generation bigint not null default 0,
 input_revision bigint not null default 0 check(input_revision>=0),built_input_revision bigint check(built_input_revision>=0),
 build_cutoff timestamptz,record_predecessor_id uuid references gamification.periods(id),
 record_predecessor_generation bigint check(record_predecessor_generation>0),build_complete boolean not null default false,
 source_digest bytea check(octet_length(source_digest)=32),updated_at timestamptz not null default clock_timestamp(),
 error_code text check(length(error_code)<=100),unique(kind,criterion,period_kind,starts_at,slot_at),
 check(ends_at is null or ends_at>starts_at),check(build_generation>=generation),
 check(data_cutoff>=starts_at and (ends_at is null or data_cutoff<=ends_at)),
 check(build_cutoff is null or (build_cutoff>=starts_at and (ends_at is null or build_cutoff<=ends_at))),
 check((record_predecessor_id is null)=(record_predecessor_generation is null))
);
create index periods_refresh on gamification.periods(kind,period_kind,state,updated_at);
alter table gamification.privacy_history add constraint privacy_history_owner_id unique(user_id,id);
create table gamification.period_entries (
 id uuid primary key default gen_random_uuid(),user_id uuid not null references auth.users(id) on delete cascade,
 period_id uuid not null references gamification.periods(id) on delete cascade,generation bigint not null check(generation>0),
 value bigint not null check(value>0),rank bigint not null check(rank>0),eligibility_ref uuid not null,
 source_version bigint not null check(source_version>=0),unique(user_id,id),unique(period_id,generation,user_id),
 foreign key(user_id,eligibility_ref) references gamification.privacy_history(user_id,id) deferrable initially deferred
);
create index period_entries_rank on gamification.period_entries(period_id,generation,rank,user_id);
alter table gamification.periods enable row level security;
alter table gamification.periods force row level security;
alter table gamification.period_entries enable row level security;
alter table gamification.period_entries force row level security;
revoke all on gamification.periods,gamification.period_entries from public,anon,authenticated,service_role;

create function gamification.register_learning_period(p_kind text,p_criterion text,p_period text,
 p_start timestamptz,p_end timestamptz,p_slot timestamptz) returns uuid
language plpgsql security definer set search_path=pg_catalog as $$
declare result uuid;
begin
 -- This call only registers metadata; the scheduler commits before any build.
 if not pg_try_advisory_xact_lock(hashtext('gamification.cutover'),0) then return null; end if;
 insert into gamification.periods(kind,criterion,period_kind,starts_at,ends_at,slot_at,data_cutoff,receive_until)
 values(p_kind,p_criterion,p_period,p_start,p_end,p_slot,p_start,
   case when p_kind in ('final','record_cutoff') then coalesce(p_end,p_slot)+interval '24 hours' end)
 on conflict(kind,criterion,period_kind,starts_at,slot_at) do nothing;
 select id into strict result from gamification.periods where kind=p_kind and criterion=p_criterion
   and period_kind=p_period and starts_at=p_start and slot_at=p_slot;
 return result;
end $$;

create function gamification.ranked_active_ms(p_user uuid,p_start timestamptz,p_cutoff timestamptz,p_receive_until timestamptz default null)
returns bigint language sql stable security definer set search_path=pg_catalog as $$
 with ranges as (
   select coalesce(range_agg(tstzrange(greatest(start_at,p_start),least(coalesce(end_at,p_cutoff),p_cutoff),'[)'))
     filter(where segment_kind='learning'),'{}'::tstzmultirange) learning,
     coalesce(range_agg(tstzrange(greatest(start_at,p_start),least(coalesce(end_at,p_cutoff),p_cutoff),'[)'))
     filter(where segment_kind='account_pause'),'{}'::tstzmultirange) pauses
   from gamification.time_segments where user_id=p_user and validity='valid' and verification_status='confirmed'
     and start_at<p_cutoff and coalesce(end_at,p_cutoff)>p_start
     and (p_receive_until is null or received_at<p_receive_until or adjustment_id is not null)
 ) select coalesce(floor(sum(extract(epoch from(upper(span)-lower(span))))*1000),0)::bigint
 from ranges cross join lateral unnest(learning-pauses) span
$$;

create function gamification.ranked_regularity(p_user uuid,p_period text,p_start timestamptz,p_cutoff timestamptz,
 p_receive_until timestamptz default null) returns bigint
language plpgsql stable security definer set search_path=pg_catalog as $$
declare last_day date:=((p_cutoff-interval '1 microsecond') at time zone 'Asia/Ho_Chi_Minh')::date;
 qualified boolean; prior_streak bigint:=0; longest bigint:=0; days bigint;
 opening gamification.learning_days; d date; first_day date; balance integer:=1; progress integer:=0; protected_run integer:=0;
begin
 -- Closed periods use deadline-eligible evidence for every day, never later mutable totals.
 if p_receive_until is not null then
   if p_period in ('week','month') then
     select count(*) into days from generate_series((p_start at time zone 'Asia/Ho_Chi_Minh')::date::timestamp,
       last_day::timestamp,interval '1 day') day where gamification.ranked_active_ms(p_user,
         day at time zone 'Asia/Ho_Chi_Minh',least(p_cutoff,(day+interval '1 day') at time zone 'Asia/Ho_Chi_Minh'),p_receive_until)>=300000;
     return days;
   end if;
   select * into opening from gamification.learning_days where user_id=p_user and legacy_verified and local_day<last_day
     order by local_day desc limit 1;
   prior_streak:=coalesce(opening.streak_after,0); longest:=coalesce(opening.longest_after,0);
   balance:=coalesce(opening.freeze_balance_after,1); progress:=coalesce(opening.freeze_progress_after,0);
   select coalesce(opening.local_day+1,min((start_at at time zone 'Asia/Ho_Chi_Minh')::date),last_day) into first_day
     from gamification.time_segments where user_id=p_user and segment_kind='learning' and start_at<p_cutoff;
   for d in select generate_series(first_day::timestamp,last_day::timestamp,interval '1 day')::date loop
     qualified:=gamification.ranked_active_ms(p_user,d::timestamp at time zone 'Asia/Ho_Chi_Minh',
       least(p_cutoff,(d+1)::timestamp at time zone 'Asia/Ho_Chi_Minh'),p_receive_until)>=300000;
     if qualified then
       prior_streak:=prior_streak+1; longest:=greatest(longest,prior_streak); protected_run:=0; progress:=progress+1;
       if progress=7 then progress:=0; if balance<3 then balance:=balance+1; end if; end if;
     elsif d<last_day and prior_streak>0 and exists(select from gamification.learning_days where user_id=p_user and local_day=d and incident_ref is not null) then
       protected_run:=0;
     elsif d<last_day and prior_streak>0 and balance>0 and protected_run<3 then
       balance:=balance-1; protected_run:=protected_run+1;
     elsif d<last_day then prior_streak:=0; protected_run:=0;
     end if;
   end loop;
   return case when p_period='day' then case when qualified then prior_streak else 0 end else longest end;
 end if;
 qualified:=gamification.ranked_active_ms(p_user,last_day::timestamp at time zone 'Asia/Ho_Chi_Minh',p_cutoff,p_receive_until)>=300000;
 select coalesce((select streak_after from gamification.learning_days where user_id=p_user and local_day<last_day
   order by local_day desc limit 1),0),coalesce((select max(longest_after) from gamification.learning_days
   where user_id=p_user and local_day<last_day),0) into prior_streak,longest;
 if p_period='day' then return case when qualified then prior_streak+1 else 0 end; end if;
 if p_period='all' then return greatest(longest,case when qualified then prior_streak+1 else 0 end); end if;
 select count(*) into days from gamification.learning_days where user_id=p_user and active_ms>=300000
   and local_day>=(p_start at time zone 'Asia/Ho_Chi_Minh')::date and local_day<last_day;
 return days+qualified::integer;
end $$;

create function gamification.period_values(p_period uuid,p_generation bigint)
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
     when 'xp' then (select coalesce(sum(delta_xp),0)::bigint from gamification.xp_ledger
       where user_id=a.user_id and effective_at>=a.starts_at and effective_at<a.build_cutoff)
     when 'time' then (gamification.ranked_active_ms(a.user_id,a.starts_at,a.build_cutoff,a.receive_until)
       +case when a.period_kind='all' then a.baseline_active_ms else 0 end)/1000
     else gamification.ranked_regularity(a.user_id,a.period_kind,a.starts_at,a.build_cutoff,a.receive_until) end measured
   from eligible a
 ) select user_id,measured,consent_id,source_version from values_at_cutoff where measured>0
$$;

create function gamification.period_has_pending(p_period uuid,p_cutoff timestamptz) returns boolean
language sql stable security definer set search_path=pg_catalog as $$
 select exists(select from gamification.periods p where p.id=p_period and (
   (p.criterion='xp' and exists(select from gamification.activity_receipts r
     where r.validity='valid' and r.processing_status<>'processed' and r.occurred_at>=p.starts_at and r.occurred_at<p_cutoff
       and (p.receive_until is null or r.received_at<p.receive_until)
       and exists(select from gamification.privacy_history h where h.user_id=r.user_id and h.leaderboard
         and ((p.kind='live' and h.valid_until is null) or (p.kind<>'live' and h.valid_from<p_cutoff and (h.valid_until is null or h.valid_until>=p_cutoff))))))
   or (p.criterion in ('time','regularity') and exists(select from gamification.time_segments t
     where t.validity='valid' and t.verification_status='pending' and t.start_at<p_cutoff and t.end_at>p.starts_at
       and (p.receive_until is null or t.received_at<p.receive_until)
       and exists(select from gamification.privacy_history h where h.user_id=t.user_id and h.leaderboard
         and ((p.kind='live' and h.valid_until is null) or (p.kind<>'live' and h.valid_from<p_cutoff and (h.valid_until is null or h.valid_until>=p_cutoff))))))
   or (p.criterion='regularity' and exists(select from public.user_streak_freezes f
     where f.baseline_day is not null and coalesce(f.last_resolved_day,f.baseline_day)<
       ((p_cutoff-interval '1 microsecond') at time zone 'Asia/Ho_Chi_Minh')::date-1
       and exists(select from gamification.privacy_history h where h.user_id=f.user_id and h.leaderboard
         and ((p.kind='live' and h.valid_until is null) or (p.kind<>'live' and h.valid_from<p_cutoff and (h.valid_until is null or h.valid_until>=p_cutoff))))))
 ))
$$;

create function gamification.begin_learning_period_build(p_period uuid,p_cutoff timestamptz) returns bigint
language plpgsql security definer set search_path=pg_catalog as $$
declare result bigint;
begin
 perform gamification.source_gate();
 if p_cutoff is null or p_cutoff>clock_timestamp() then raise invalid_parameter_value; end if;
 update gamification.periods set build_generation=greatest(build_generation,generation)+1,build_cutoff=p_cutoff,
   build_complete=false,built_input_revision=null,error_code=null,source_digest=null,updated_at=clock_timestamp()
 where id=p_period returning build_generation into strict result;
 return result;
end $$;

create function gamification.stage_learning_period(p_period uuid,p_generation bigint) returns boolean
language plpgsql security definer set search_path=pg_catalog as $$
declare p gamification.periods; waiting boolean; digest bytea;
begin
 perform gamification.source_gate();
 select * into strict p from gamification.periods where id=p_period;
 if p.build_generation<>p_generation or p_generation<=p.generation then return false; end if;
 if p.build_complete then return true; end if;
 -- The candidate, pending conclusion and input revision are read in one statement snapshot.
 with scope as materialized (select * from gamification.periods where id=p_period),
 values_now as materialized (select * from gamification.period_values(p_period,p_generation)),
 inserted as (insert into gamification.period_entries(user_id,period_id,generation,value,rank,eligibility_ref,source_version)
   select user_id,p_period,p_generation,value,rank() over(order by value desc),eligibility_ref,source_version from values_now
   on conflict(period_id,generation,user_id) do nothing returning id),
 conclusion as (select s.input_revision,gamification.period_has_pending(p_period,s.build_cutoff) pending,
   sha256(convert_to(jsonb_build_object('values',(select jsonb_agg(to_jsonb(v) order by user_id) from values_now v),
     'inputRevision',s.input_revision,'cutoff',s.build_cutoff,'pending',gamification.period_has_pending(p_period,s.build_cutoff))::text,'UTF8')) digest,
   (select count(*) from inserted) count from scope s)
 update gamification.periods target set build_complete=true,built_input_revision=c.input_revision,source_digest=c.digest,
   error_code=case when p.kind in ('final','record_cutoff') and clock_timestamp()<p.receive_until then 'WAIT_WINDOW'
     when c.pending then 'WAIT_SOURCE' end,updated_at=clock_timestamp()
 from conclusion c where target.id=p_period and target.build_generation=p_generation;
 return found;
end $$;

create function gamification.publish_learning_period(p_period uuid,p_generation bigint) returns boolean
language plpgsql security definer set search_path=pg_catalog as $$
declare p gamification.periods;
begin
 perform gamification.source_gate();
 select * into strict p from gamification.periods where id=p_period for update;
 if p.generation=p_generation and p.state='published' then return true; end if;
 if p.build_generation<>p_generation or not p.build_complete or p.built_input_revision is distinct from p.input_revision
   or p.error_code is not null or (p.kind in ('final','record_cutoff') and clock_timestamp()<p.receive_until) then return false; end if;
 update gamification.periods set generation=p_generation,data_cutoff=build_cutoff,state='published',updated_at=clock_timestamp() where id=p_period;
 return true;
end $$;

create function gamification.invalidate_learning_periods(p_criterion text,p_from timestamptz,p_to timestamptz,p_eligibility boolean default false)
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

create function gamification.invalidate_period_source() returns trigger
language plpgsql security definer set search_path=pg_catalog as $$
declare old_data jsonb; new_data jsonb; lo timestamptz; hi timestamptz; criterion text;
begin
 if tg_op<>'INSERT' then old_data:=to_jsonb(old); end if;
 if tg_op<>'DELETE' then new_data:=to_jsonb(new); end if;
 if tg_table_name='privacy_history' then
   -- Account creation's default-private consent cannot affect any rank.
   if tg_op='INSERT' and new.version=0 and not new.leaderboard then return null; end if;
   perform gamification.invalidate_learning_periods(null,'-infinity','infinity',true);
   return null;
 elsif tg_table_name in ('xp_ledger','activity_receipts') then
   criterion:='xp';
   lo:=least((old_data->>case when tg_table_name='xp_ledger' then 'effective_at' else 'occurred_at' end)::timestamptz,
     (new_data->>case when tg_table_name='xp_ledger' then 'effective_at' else 'occurred_at' end)::timestamptz);
   hi:=lo+interval '1 microsecond';
 elsif tg_table_name='time_segments' then
   lo:=least((old_data->>'start_at')::timestamptz,(new_data->>'start_at')::timestamptz);
   hi:=greatest(case when old_data is not null then coalesce((old_data->>'end_at')::timestamptz,'infinity') else '-infinity' end,
     case when new_data is not null then coalesce((new_data->>'end_at')::timestamptz,'infinity') else '-infinity' end);
   -- Extending a coalesced interval after C does not change its already-built prefix.
   if tg_op='UPDATE' and (old_data-array['end_at','last_sequence','verification','revision','adjustment_id'])
      is not distinct from (new_data-array['end_at','last_sequence','verification','revision','adjustment_id']) then
     if old_data->>'end_at' is not distinct from new_data->>'end_at' then return null; end if;
     lo:=least(coalesce((old_data->>'end_at')::timestamptz,'infinity'),coalesce((new_data->>'end_at')::timestamptz,'infinity'));
   end if;
   perform gamification.invalidate_learning_periods('time',lo,hi);
   perform gamification.invalidate_learning_periods('regularity',lo,'infinity');
   return null;
 elsif tg_table_name='learning_days' then
   criterion:='regularity';
   -- The partial cutoff day is computed from segments; this checkpoint affects following days.
   lo:=(least((old_data->>'local_day')::date,(new_data->>'local_day')::date)+1)::timestamp at time zone 'Asia/Ho_Chi_Minh';
   hi:='infinity';
 else
   lo:='-infinity'; hi:='infinity';
   perform gamification.invalidate_learning_periods('time',lo,hi);
   perform gamification.invalidate_learning_periods('regularity',lo,hi);
   return null;
 end if;
 perform gamification.invalidate_learning_periods(criterion,lo,hi);
 return null;
end $$;

create trigger rank_ledger_source after insert or delete on gamification.xp_ledger
 for each row execute function gamification.invalidate_period_source();
create trigger rank_receipt_source after insert or update of validity,processing_status,processed_version or delete on gamification.activity_receipts
 for each row execute function gamification.invalidate_period_source();
create trigger rank_time_source after insert or update or delete on gamification.time_segments
 for each row execute function gamification.invalidate_period_source();
create trigger rank_day_source after insert or update of state,active_ms,streak_after,longest_after,confirmed_at or delete on gamification.learning_days
 for each row execute function gamification.invalidate_period_source();
create trigger rank_consent_source after insert or update or delete on gamification.privacy_history
 for each row execute function gamification.invalidate_period_source();
create trigger rank_baseline_source after update of baseline_active_ms on gamification.account_state
 for each row when(old.baseline_active_ms is distinct from new.baseline_active_ms) execute function gamification.invalidate_period_source();

create procedure gamification.refresh_learning_period(p_period uuid,p_cutoff timestamptz)
language plpgsql as $$
declare generation bigint; locked boolean; failed boolean:=false; problem text;
begin
 -- Session lock spans short transactions, never participates in the learning writer's lock order.
 locked:=pg_catalog.pg_try_advisory_lock(pg_catalog.hashtext('gamification.period_builder'),pg_catalog.hashtext(p_period::text));
 if not locked then return; end if;
 begin generation:=gamification.begin_learning_period_build(p_period,p_cutoff);
 exception when others then failed:=true; end;
 commit;
 if not failed then
   begin perform gamification.stage_learning_period(p_period,generation);
   exception when others then
     get stacked diagnostics problem=returned_sqlstate;
     update gamification.periods set error_code=problem,build_complete=false where id=p_period and build_generation=generation;
     failed:=true;
   end;
   commit;
 end if;
 if not failed then
   begin perform gamification.publish_learning_period(p_period,generation);
   exception when others then null; end;
   commit;
 end if;
 perform pg_catalog.pg_advisory_unlock(pg_catalog.hashtext('gamification.period_builder'),pg_catalog.hashtext(p_period::text));
end $$;
revoke all on procedure gamification.refresh_learning_period(uuid,timestamptz) from public,anon,authenticated,service_role;

create function gamification.period_bounds(p_period text,p_at timestamptz)
returns table(starts_at timestamptz,ends_at timestamptz) language sql stable security definer set search_path=pg_catalog as $$
 select case when p_period='all' then (select min(effective_at) from gamification.configs)
   else date_trunc(p_period,p_at at time zone 'Asia/Ho_Chi_Minh') at time zone 'Asia/Ho_Chi_Minh' end,
   case when p_period='all' then null else
     (date_trunc(p_period,p_at at time zone 'Asia/Ho_Chi_Minh')+
       case p_period when 'day' then interval '1 day' when 'week' then interval '7 days' else interval '1 month' end)
       at time zone 'Asia/Ho_Chi_Minh' end
$$;

create procedure gamification.refresh_learning_leaderboards()
language plpgsql as $$
declare criterion text; period_kind text; lo timestamptz; hi timestamptz; id uuid; compared timestamptz;
 at_time timestamptz:=clock_timestamp();
begin
 foreach criterion in array array['xp','time','regularity'] loop
   foreach period_kind in array array['day','week','month','all'] loop
     select b.starts_at,b.ends_at into lo,hi from gamification.period_bounds(period_kind,at_time)b;
     id:=gamification.register_learning_period('live',criterion,period_kind,lo,hi,lo);
     commit;
     if id is not null then call gamification.refresh_learning_period(id,at_time); end if;
     compared:=date_trunc(case when period_kind='day' then 'hour' else 'day' end,at_time at time zone 'Asia/Ho_Chi_Minh')
       at time zone 'Asia/Ho_Chi_Minh';
     if period_kind<>'day' then compared:=compared-interval '1 day'; end if;
     if compared>lo then
       id:=gamification.register_learning_period('comparison',criterion,period_kind,lo,hi,compared);
       commit;
       if id is not null then call gamification.refresh_learning_period(id,compared); end if;
     end if;
   end loop;
 end loop;
end $$;
revoke all on procedure gamification.refresh_learning_leaderboards() from public,anon,authenticated,service_role;

create function public.get_learning_leaderboard(p_criterion text default 'xp',p_period text default 'week',
 p_generation bigint default null,p_cursor integer default 0) returns jsonb
language plpgsql security definer set search_path=pg_catalog as $$
declare actor uuid:=auth.uid(); p gamification.periods; lo timestamptz; hi timestamptz; compared timestamptz;
 comparison uuid; participating boolean; result jsonb; own_rank bigint;
begin
 if actor is null or not exists(select from auth.users where id=actor) then raise insufficient_privilege; end if;
 if p_criterion is null or p_criterion not in ('xp','time','regularity') or p_period is null
   or p_period not in ('day','week','month','all') or p_cursor is null or p_cursor<0 or p_cursor>1000000 then raise invalid_parameter_value; end if;
 select b.starts_at,b.ends_at into lo,hi from gamification.period_bounds(p_period,clock_timestamp())b;
 select * into p from gamification.periods where kind='live' and criterion=p_criterion and period_kind=p_period and starts_at=lo;
 select coalesce((select leaderboard from gamification.privacy_history where user_id=actor and valid_until is null),false) into participating;
 result:=jsonb_build_object('status','updating','criterion',p_criterion,'period',p_period,'generation',coalesce(p.generation,0),
   'asOf',null,'top','[]'::jsonb,'entries','[]'::jsonb,'me',null,'nearby','[]'::jsonb,'nextCursor',null,'participating',participating);
 if p.id is null or p.state<>'published' or p.generation=0 or (p_generation is not null and p_generation<>p.generation) then return result; end if;
 -- A revoked current participant can never leave stale rank numbers in a filtered snapshot.
 if exists(select from gamification.period_entries e left join gamification.privacy_history h on h.user_id=e.user_id
   and h.valid_until is null where e.period_id=p.id and e.generation=p.generation and (h.leaderboard is distinct from true or h.id<>e.eligibility_ref)) then
   return result;
 end if;
 compared:=date_trunc(case when p_period='day' then 'hour' else 'day' end,clock_timestamp() at time zone 'Asia/Ho_Chi_Minh') at time zone 'Asia/Ho_Chi_Minh';
 if p_period<>'day' then compared:=compared-interval '1 day'; end if;
 select id into comparison from gamification.periods where kind='comparison' and criterion=p_criterion and period_kind=p_period
   and starts_at=lo and slot_at=compared and state='published';
 select rank into own_rank from gamification.period_entries where period_id=p.id and generation=p.generation and user_id=actor;
 with rows as materialized (
   select e.rank,e.user_id,jsonb_build_object('entryId',e.id,'userId',e.user_id,
     'displayName',coalesce(nullif(btrim(profile.display_name),''),'Người học'),
     'avatarUrl',case when profile.avatar_path is not null then '/api/gamification/avatar?user='||e.user_id||'&surface=leaderboard&reference='||e.id end,
     'level',(gamification.level_progress(a.total_xp,c.parameters->'level')->>'level')::bigint,
     'value',e.value,'rank',e.rank,'delta',(select old.rank-e.rank from gamification.period_entries old
       join gamification.periods cp on cp.id=old.period_id and cp.generation=old.generation
       where old.period_id=comparison and old.user_id=e.user_id)) data
   from gamification.period_entries e join gamification.account_state a on a.user_id=e.user_id
     cross join gamification.configs c left join public.profiles profile on profile.id=e.user_id
   where e.period_id=p.id and e.generation=p.generation and c.is_active
 ), page as (select * from rows order by rank,user_id offset p_cursor limit 20)
 select jsonb_build_object('status','ready','criterion',p_criterion,'period',p_period,'generation',p.generation,'asOf',p.data_cutoff,
   'top',coalesce((select jsonb_agg(data order by rank,user_id) from rows where rank<=3),'[]'),
   'entries',coalesce((select jsonb_agg(data order by rank,user_id) from page),'[]'),
   'me',(select data from rows where user_id=actor),'nearby',coalesce((select jsonb_agg(data order by rank,user_id)
     from rows where own_rank is not null and rank between greatest(1,own_rank-2) and own_rank+2),'[]'),
   'nextCursor',case when (select count(*) from rows)>p_cursor+20 then (p_cursor+20)::text end,'participating',participating) into result;
 return result;
end $$;
revoke all on function public.get_learning_leaderboard(text,text,bigint,integer) from public,anon,service_role;
grant execute on function public.get_learning_leaderboard(text,text,bigint,integer) to authenticated;

do $$ declare f record; begin
 for f in select p.oid::regprocedure signature from pg_proc p join pg_namespace n on n.oid=p.pronamespace
   where n.nspname='gamification' and p.proname in ('register_learning_period','ranked_active_ms','ranked_regularity','period_values',
     'period_has_pending','begin_learning_period_build','stage_learning_period','publish_learning_period',
     'invalidate_learning_periods','invalidate_period_source','period_bounds') loop
   execute format('revoke all on function %s from public,anon,authenticated,service_role',f.signature);
 end loop;
end $$;

-- PostgreSQL-only TRIAL cadence. A missing cron extension remains a release check.
do $$ begin
 if exists(select from pg_extension where extname='pg_cron') then
   perform cron.schedule('gamification-leaderboards','*/5 * * * *','call gamification.refresh_learning_leaderboards()');
 end if;
end $$;
