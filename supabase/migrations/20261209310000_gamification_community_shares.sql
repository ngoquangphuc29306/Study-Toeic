-- T19. Explicit, revocable publication; snapshots contain no private lesson text.
set local lock_timeout='3s';
create function gamification.valid_share_snapshot(v jsonb) returns boolean
language sql immutable set search_path=pg_catalog as $$
 select coalesce(gamification.is_whitelisted_object(v,array['group','milestone','value','unit','achievedAt','asOf','period','kind'],2048)
   and jsonb_typeof(v->'group')='string' and length(v->>'group') between 1 and 60
   and (v->'milestone'='null'::jsonb or (jsonb_typeof(v->'milestone')='number' and v->>'milestone'~'^[0-9]+$'))
   and (v->'value'='null'::jsonb or (jsonb_typeof(v->'value')='number' and v->>'value'~'^[0-9]+$'))
   and v->>'unit' in ('XP','giây','ngày','tuần','mốc','level')
   and jsonb_typeof(v->'achievedAt')='string' and jsonb_typeof(v->'asOf')='string'
   and (v->'period'='null'::jsonb or v->>'period' in ('week','month','all'))
   and v->>'kind' in ('milestone','session','honor'),false)
$$;
create table gamification.shares (
 id uuid primary key default gen_random_uuid(),user_id uuid not null references auth.users(id) on delete cascade,
 share_kind text not null check(share_kind in ('milestone','session','honor')),surface text not null check(surface in ('feed','hall')),
 achievement_id uuid,goal_id uuid,session_id uuid,period_entry_id uuid,record_holder_id uuid,
 local_day date not null,group_key text not null check(length(group_key) between 1 and 160
   and group_key~'^[a-z_]+(:[a-z_]+){0,2}(:[0-9]{4}-[0-9]{2}-[0-9]{2})?$'),
 published_at timestamptz not null default clock_timestamp(),revoked_at timestamptz,
 published_snapshot jsonb not null check(gamification.valid_share_snapshot(published_snapshot)),source_revision bigint not null check(source_revision>=0),
 display_validity text not null default 'valid' check(display_validity in ('valid','correction_pending','invalid')),
 content_revision bigint not null default 1 check(content_revision>0),unique(user_id,surface,local_day,group_key),
 check(num_nonnulls(achievement_id,goal_id,session_id,period_entry_id,record_holder_id)=1),
 check(surface<>'hall' or share_kind='honor'),check(goal_id is null or (surface='feed' and share_kind='milestone')),
 check(session_id is null or (surface='feed' and share_kind='session')),
 foreign key(user_id,achievement_id) references gamification.achievements(user_id,id) deferrable initially deferred,
 foreign key(user_id,goal_id) references gamification.goals(user_id,id) deferrable initially deferred,
 foreign key(user_id,session_id) references gamification.study_sessions(user_id,id) deferrable initially deferred,
 foreign key(user_id,period_entry_id) references gamification.period_entries(user_id,id) deferrable initially deferred,
 foreign key(user_id,record_holder_id) references gamification.record_holders(user_id,id) deferrable initially deferred
);
create index shares_read_surface on gamification.shares(surface,published_at desc,id) where revoked_at is null and display_validity='valid';
create index shares_owner on gamification.shares(user_id,published_at desc);
alter table gamification.shares enable row level security;
alter table gamification.shares force row level security;
revoke all on gamification.shares from public,anon,authenticated,service_role;
create trigger shares_publication_immutable before update on gamification.shares
 for each row execute function gamification.guard_immutable_columns('user_id','published_at','local_day','group_key','surface');

create function gamification.require_learning_actor() returns uuid
language plpgsql stable security definer set search_path=pg_catalog as $$
declare actor uuid:=auth.uid();
begin
 if actor is null or not exists(select from auth.users where id=actor) then raise insufficient_privilege; end if;
 return actor;
end $$;
create function gamification.community_person(p_user uuid,p_surface text,p_reference uuid) returns jsonb
language sql stable security definer set search_path=pg_catalog as $$
 select jsonb_build_object('userId',a.user_id,'displayName',coalesce(nullif(btrim(p.display_name),''),'Người học'),
   'level',(gamification.level_progress(a.total_xp,c.parameters->'level')->>'level')::bigint,
   'avatarUrl',case when p.avatar_path is not null then '/api/gamification/avatar?user='||a.user_id||'&surface='||p_surface||
     case when p_reference is not null then '&reference='||p_reference else '' end end)
 from gamification.account_state a cross join gamification.configs c left join public.profiles p on p.id=a.user_id
 where a.user_id=p_user and c.is_active
$$;
create function gamification.share_session_ms(p_user uuid,p_session uuid) returns bigint
language sql stable security definer set search_path=pg_catalog as $$
 with bounds as (select started_at,coalesce(ended_at,statement_timestamp()) finished from gamification.study_sessions where user_id=p_user and id=p_session),
 ranges as (select coalesce(range_agg(tstzrange(greatest(t.start_at,b.started_at),least(t.end_at,b.finished),'[)'))
     filter(where t.segment_kind='learning'),'{}'::tstzmultirange) learning,
   coalesce(range_agg(tstzrange(greatest(t.start_at,b.started_at),least(coalesce(t.end_at,b.finished),b.finished),'[)'))
     filter(where t.segment_kind='account_pause'),'{}'::tstzmultirange) pauses
   from gamification.time_segments t cross join bounds b where t.user_id=p_user and t.validity='valid' and t.verification_status='confirmed'
     and (t.session_id=p_session or t.segment_kind='account_pause') and t.start_at<b.finished and coalesce(t.end_at,b.finished)>b.started_at)
 select coalesce(floor(sum(extract(epoch from(upper(span)-lower(span))))*1000),0)::bigint
 from ranges cross join lateral unnest(learning-pauses) span
$$;

create function gamification.learning_share_source(p_user uuid,p_surface text,p_kind text,p_ref uuid) returns jsonb
language plpgsql stable security definer set search_path=pg_catalog as $$
declare a gamification.achievements; g gamification.goals; s gamification.study_sessions; e gamification.period_entries;
 p gamification.periods; h gamification.record_holders; source_version bigint; group_code text; group_key text;
 mark bigint; measured bigint; unit text:='mốc'; achieved timestamptz; snapshot_at timestamptz:=statement_timestamp();
 period_kind text; card_kind text; revision bigint; sensitive boolean:=false;
begin
 if p_surface is null or p_surface not in ('feed','hall') or p_kind is null or p_kind not in ('achievement','goal','session','entry','record')
   or p_ref is null then raise invalid_parameter_value; end if;
 select state.source_version into strict source_version from gamification.account_state state where user_id=p_user;
 if p_kind='achievement' then
   select * into strict a from gamification.achievements where id=p_ref and user_id=p_user and validity='valid';
   if p_surface='hall' and (a.kind<>'badge' or a.group_code not in ('recall','repair','weekly_goals','streak_rhythm','level_journey')) then
     raise invalid_parameter_value; end if;
   group_code:=case when a.kind='level' then 'level_journey' else a.group_code end; group_key:=group_code;
   mark:=a.milestone; achieved:=a.achieved_at; revision:=coalesce((a.evidence_ref->>'sourceVersion')::bigint,0);
   sensitive:=a.group_code='repair';card_kind:=case when p_surface='hall' then 'honor' else 'milestone' end;
 elsif p_kind='goal' then
   if p_surface<>'feed' then raise invalid_parameter_value; end if;
   select * into strict g from gamification.goals goal where goal.id=p_ref and goal.user_id=p_user and goal.period_kind='week'
     and goal.is_current and goal.status='active' and goal.confirmed_at is not null and goal.completed;
   if (gamification.goal_view(g)->>'pending')::boolean then raise exception 'PENDING' using errcode='55000'; end if;
   group_code:='weekly_goals';group_key:='weekly_goals:'||g.starts_on::text; mark:=null; measured:=1; unit:='tuần';
   achieved:=((g.starts_on+7)::timestamp at time zone 'Asia/Ho_Chi_Minh')-interval '1 microsecond';
   snapshot_at:=g.confirmed_at;revision:=source_version;card_kind:='milestone';
 elsif p_kind='session' then
   if p_surface<>'feed' then raise invalid_parameter_value; end if;
   select * into strict s from gamification.study_sessions where id=p_ref and user_id=p_user and ended_at is not null;
   if exists(select from gamification.time_segments where session_id=s.id and validity='valid' and verification_status='pending') then
     raise exception 'PENDING' using errcode='55000'; end if;
   measured:=gamification.share_session_ms(p_user,s.id);
   if measured<300000 then raise invalid_parameter_value using message='SESSION_TOO_SHORT'; end if;
   group_code:='session';group_key:='session';measured:=measured/1000;unit:='giây';achieved:=s.ended_at;revision:=source_version;card_kind:='session';
 elsif p_kind='entry' then
   select * into strict e from gamification.period_entries where id=p_ref and user_id=p_user and rank=1;
   select * into strict p from gamification.periods pr where pr.id=e.period_id and pr.kind='final' and pr.period_kind in ('week','month')
     and pr.state='published' and pr.generation=e.generation and pr.input_revision=pr.built_input_revision;
   group_code:='leader_'||p.criterion;group_key:='honor:'||p.criterion||':'||p.period_kind||':'||(p.starts_at at time zone 'Asia/Ho_Chi_Minh')::date::text;
   measured:=e.value;unit:=case p.criterion when 'xp' then 'XP' when 'time' then 'giây' else 'ngày' end;
   achieved:=p.ends_at-interval '1 microsecond';snapshot_at:=p.data_cutoff;period_kind:=p.period_kind;revision:=p.generation;card_kind:='honor';
 else
   select * into strict h from gamification.record_holders where id=p_ref and user_id=p_user and validity='valid';
   select * into strict p from gamification.periods where id=h.period_id and state='published' and input_revision=built_input_revision;
   group_code:='record_'||h.criterion;group_key:='record:'||h.criterion||':'||(h.established_cutoff at time zone 'Asia/Ho_Chi_Minh')::date::text;
   measured:=h.record_value;unit:=case h.criterion when 'xp' then 'XP' when 'time' then 'giây' else 'ngày' end;
   achieved:=h.established_cutoff-interval '1 microsecond';snapshot_at:=p.data_cutoff;period_kind:='all';revision:=h.revision;card_kind:='honor';
 end if;
 return jsonb_build_object('snapshot',jsonb_build_object('group',group_code,'milestone',mark,'value',measured,'unit',unit,
   'achievedAt',achieved,'asOf',snapshot_at,'period',period_kind,'kind',card_kind),'groupKey',group_key,
   'localDay',(achieved at time zone 'Asia/Ho_Chi_Minh')::date,'revision',revision,'sensitive',sensitive);
exception when no_data_found then raise insufficient_privilege;
end $$;

create function public.preview_learning_share(p_surface text,p_source_kind text,p_source_ref uuid) returns jsonb
language plpgsql security definer set search_path=pg_catalog as $$
declare actor uuid:=gamification.require_learning_actor(); consent gamification.privacy_history; source jsonb;
begin
 select * into consent from gamification.privacy_history where user_id=actor and valid_until is null;
 if consent.id is null then raise insufficient_privilege; end if;
 if (p_surface='feed' and not consent.activity) or (p_surface='hall' and not consent.hall) then raise insufficient_privilege; end if;
 source:=gamification.learning_share_source(actor,p_surface,p_source_kind,p_source_ref);
 return jsonb_build_object('sourceRef',p_source_ref,'sourceKind',p_source_kind,'surface',p_surface,'sourceRevision',(source->>'revision')::bigint,
   'privacyVersion',consent.version,'sensitive',(source->>'sensitive')::boolean,
   'card',source->'snapshot'||jsonb_build_object('id',p_source_ref,'person',gamification.community_person(actor,p_surface,null),
     'publishedAt',statement_timestamp(),'isMine',true));
end $$;
revoke all on function public.preview_learning_share(text,text,uuid) from public,anon,service_role;
grant execute on function public.preview_learning_share(text,text,uuid) to authenticated;

create function gamification.share_source_valid(s gamification.shares) returns boolean
language sql stable security definer set search_path=pg_catalog as $$
 select case when s.achievement_id is not null then exists(select from gamification.achievements where id=s.achievement_id and user_id=s.user_id and validity='valid')
 when s.goal_id is not null then exists(select from gamification.goals where id=s.goal_id and user_id=s.user_id and is_current
   and status='active' and completed and confirmed_at is not null)
 when s.session_id is not null then gamification.share_session_ms(s.user_id,s.session_id)>=greatest(300000,
   coalesce((s.published_snapshot->>'value')::bigint,0)*1000)
   and not exists(select from gamification.time_segments where session_id=s.session_id and validity='valid' and verification_status='pending')
 when s.period_entry_id is not null then exists(select from gamification.period_entries e join gamification.periods p on p.id=e.period_id
   where e.id=s.period_entry_id and e.user_id=s.user_id and e.rank=1 and p.kind='final' and p.state='published'
     and p.generation=e.generation and p.input_revision=p.built_input_revision)
 else exists(select from gamification.record_holders h join gamification.periods p on p.id=h.period_id
   where h.id=s.record_holder_id and h.user_id=s.user_id and h.validity='valid' and p.state='published' and p.input_revision=p.built_input_revision
     and h.record_value>=coalesce((s.published_snapshot->>'value')::bigint,0)) end
$$;
create function gamification.share_visible(s gamification.shares) returns boolean
language sql stable security definer set search_path=pg_catalog as $$
 select s.revoked_at is null and s.display_validity='valid' and exists(select from gamification.privacy_history h
   where h.user_id=s.user_id and h.valid_until is null and case s.surface when 'feed' then h.activity else h.hall end)
   and gamification.share_source_valid(s)
$$;
create function gamification.public_share_card(s gamification.shares,p_viewer uuid) returns jsonb
language sql stable security definer set search_path=pg_catalog as $$
 select s.published_snapshot||jsonb_build_object('id',s.id,'person',gamification.community_person(s.user_id,s.surface,s.id),
   'publishedAt',s.published_at,'isMine',s.user_id=p_viewer)||
   case when s.record_holder_id is not null then jsonb_build_object('recordState',case when
     (select ended_cutoff from gamification.record_holders where id=s.record_holder_id) is null then 'current' else 'past' end) else '{}'::jsonb end
$$;

create function public.publish_learning_share(p_surface text,p_source_kind text,p_source_ref uuid,
 p_source_revision bigint,p_privacy_version bigint,p_sensitive_confirmed boolean default false) returns jsonb
language plpgsql security definer set search_path=pg_catalog as $$
declare actor uuid:=gamification.require_learning_actor(); preview jsonb; source jsonb; existing gamification.shares;
 saved gamification.shares; period_ref uuid; key text; day date; audit uuid; object_kind text;
begin
 perform gamification.source_gate();
 perform 1 from gamification.account_state where user_id=actor for update;
 if p_source_kind='entry' then select period_id into period_ref from gamification.period_entries where id=p_source_ref and user_id=actor;
 elsif p_source_kind='record' then select period_id into period_ref from gamification.record_holders where id=p_source_ref and user_id=actor; end if;
 if period_ref is not null then perform 1 from gamification.periods where id=period_ref for share; end if;
 if p_source_kind='record' then perform 1 from gamification.record_holders where id=p_source_ref and user_id=actor for share; end if;
 preview:=public.preview_learning_share(p_surface,p_source_kind,p_source_ref);
 if (preview->>'sourceRevision')::bigint is distinct from p_source_revision or (preview->>'privacyVersion')::bigint is distinct from p_privacy_version then
   raise serialization_failure using message='VERSION_CONFLICT'; end if;
 if (preview->>'sensitive')::boolean and p_sensitive_confirmed is distinct from true then raise insufficient_privilege; end if;
 source:=gamification.learning_share_source(actor,p_surface,p_source_kind,p_source_ref);
 key:=source->>'groupKey';day:=(source->>'localDay')::date;
 select * into existing from gamification.shares where user_id=actor and surface=p_surface and local_day=day and group_key=key;
 if existing.id is not null then
   if existing.revoked_at is not null then raise exception 'SHARE_REVOKED' using errcode='55000'; end if;
   if existing.session_id is not null and existing.session_id<>p_source_ref then raise invalid_parameter_value using message='DAILY_SESSION_SHARE_USED'; end if;
   if existing.achievement_id is not null and existing.display_validity='valid' and gamification.share_source_valid(existing)
     and (existing.published_snapshot->>'milestone')::bigint>
     coalesce((source#>>'{snapshot,milestone}')::bigint,0) then return gamification.public_share_card(existing,actor); end if;
   if existing.display_validity='valid' and existing.source_revision=p_source_revision
     and (existing.published_snapshot-'asOf')=((source->'snapshot')-'asOf') then return gamification.public_share_card(existing,actor); end if;
 end if;
 insert into gamification.shares(user_id,surface,share_kind,achievement_id,goal_id,session_id,period_entry_id,record_holder_id,
   local_day,group_key,published_snapshot,source_revision)
 values(actor,p_surface,source#>>'{snapshot,kind}',case when p_source_kind='achievement' then p_source_ref end,
   case when p_source_kind='goal' then p_source_ref end,case when p_source_kind='session' then p_source_ref end,
   case when p_source_kind='entry' then p_source_ref end,case when p_source_kind='record' then p_source_ref end,
   day,key,source->'snapshot',p_source_revision)
 on conflict(user_id,surface,local_day,group_key) do update set achievement_id=excluded.achievement_id,goal_id=excluded.goal_id,
   session_id=excluded.session_id,period_entry_id=excluded.period_entry_id,record_holder_id=excluded.record_holder_id,
   share_kind=excluded.share_kind,published_snapshot=excluded.published_snapshot,source_revision=excluded.source_revision,
   display_validity='valid',content_revision=gamification.shares.content_revision+1 returning * into saved;
 if existing.id is not null then
   object_kind:=case p_source_kind when 'achievement' then 'achievement' when 'goal' then 'goal' when 'session' then 'time' else 'period' end;
   insert into gamification.adjustments(user_id,actor_id,request_key,object_kind,object_key,reason,before_state,after_state,expected_version)
   values(actor,null,gen_random_uuid(),object_kind,p_source_ref::text,'Cập nhật thẻ thành tích đã chia sẻ',
     jsonb_build_object('shareId',existing.id,'publishedAt',existing.published_at,'snapshot',existing.published_snapshot,'revision',existing.content_revision),
     jsonb_build_object('shareId',saved.id,'publishedAt',saved.published_at,'snapshot',saved.published_snapshot,'revision',saved.content_revision),p_source_revision);
 end if;
 return gamification.public_share_card(saved,actor);
end $$;
revoke all on function public.publish_learning_share(text,text,uuid,bigint,bigint,boolean) from public,anon,service_role;
grant execute on function public.publish_learning_share(text,text,uuid,bigint,bigint,boolean) to authenticated;

create function public.revoke_learning_share(p_share uuid,p_group boolean default false) returns void
language plpgsql security definer set search_path=pg_catalog as $$
declare actor uuid:=gamification.require_learning_actor(); s gamification.shares;
begin
 perform gamification.source_gate();perform 1 from gamification.account_state where user_id=actor for update;
 select * into strict s from gamification.shares where id=p_share and user_id=actor;
 update gamification.shares set revoked_at=coalesce(revoked_at,clock_timestamp()),display_validity='invalid'
   where user_id=actor and (id=s.id or (p_group and s.surface='feed' and s.share_kind='milestone'
     and surface='feed' and share_kind='milestone' and local_day=s.local_day));
exception when no_data_found then raise insufficient_privilege;
end $$;
revoke all on function public.revoke_learning_share(uuid,boolean) from public,anon,service_role;
grant execute on function public.revoke_learning_share(uuid,boolean) to authenticated;

create function gamification.revoke_private_shares() returns trigger
language plpgsql security definer set search_path=pg_catalog as $$
begin
 update gamification.shares set revoked_at=clock_timestamp(),display_validity='invalid' where user_id=new.user_id and revoked_at is null
   and ((surface='feed' and not new.activity) or (surface='hall' and not new.hall));
 return null;
end $$;
create trigger consent_revokes_shares after insert on gamification.privacy_history for each row execute function gamification.revoke_private_shares();

create function gamification.invalidate_shared_source() returns trigger
language plpgsql security definer set search_path=pg_catalog as $$
begin
 if tg_table_name='achievements' then
   if new.validity='excluded' then update gamification.shares set display_validity='invalid' where achievement_id=new.id and revoked_at is null; end if;
 elsif tg_table_name='goals' then
   if new.completed is distinct from true or new.status<>'active' or not new.is_current then
     update gamification.shares set display_validity='invalid' where goal_id=new.id and revoked_at is null; end if;
 elsif tg_table_name='record_holders' then
   if new.validity='excluded' then update gamification.shares set display_validity='invalid' where record_holder_id=new.id and revoked_at is null; end if;
 end if;
 return null;
end $$;
create trigger achievement_share_validity after update of validity on gamification.achievements for each row execute function gamification.invalidate_shared_source();
create trigger goal_share_validity after update of completed,status,is_current on gamification.goals for each row execute function gamification.invalidate_shared_source();
create trigger record_share_validity after update of validity on gamification.record_holders for each row execute function gamification.invalidate_shared_source();

create function gamification.invalidate_session_shares() returns trigger
language plpgsql security definer set search_path=pg_catalog as $$
declare subject uuid; session_ref uuid;
begin
 if tg_op='DELETE' then subject:=old.user_id;session_ref:=old.session_id; else subject:=new.user_id;session_ref:=new.session_id; end if;
 update gamification.shares s set display_validity='correction_pending' where s.user_id=subject and s.session_id is not null
   and (session_ref is null or s.session_id=session_ref) and s.revoked_at is null and s.display_validity='valid'
   and not gamification.share_source_valid(s);
 return null;
end $$;
create trigger time_share_validity after insert or update or delete on gamification.time_segments
 for each row execute function gamification.invalidate_session_shares();

create function public.get_learning_share(p_share uuid) returns jsonb
language plpgsql security definer set search_path=pg_catalog as $$
declare actor uuid:=gamification.require_learning_actor(); s gamification.shares;
begin
 select * into s from gamification.shares where id=p_share;
 if s.id is null or not gamification.share_visible(s) then raise insufficient_privilege; end if;
 return gamification.public_share_card(s,actor);
end $$;
revoke all on function public.get_learning_share(uuid) from public,anon,service_role;
grant execute on function public.get_learning_share(uuid) to authenticated;

create function public.get_learning_activity(p_cursor integer default 0) returns jsonb
language plpgsql security definer set search_path=pg_catalog as $$
declare actor uuid:=gamification.require_learning_actor(); result jsonb;
begin
 if p_cursor is null or p_cursor<0 or p_cursor>1000000 then raise invalid_parameter_value; end if;
 with visible as materialized (select s from gamification.shares s where s.surface='feed'
   and s.published_at>=statement_timestamp()-interval '7 days' and gamification.share_visible(s)),
 milestones as (select (s).user_id,(s).local_day,count(*) n,min((s).published_at) published_at,
   max(((s).published_snapshot->>'asOf')::timestamptz) as_of,(array_agg(s order by (s).published_at,(s).id))[1] representative
   from visible where (s).share_kind='milestone' group by (s).user_id,(s).local_day),
 cards as (
   select (s).id,(s).published_at,gamification.public_share_card(s,actor) card from visible where (s).share_kind<>'milestone'
   union all select (m.representative).id,m.published_at,gamification.public_share_card(m.representative,actor)||
     case when m.n>1 then jsonb_build_object('group','daily_milestones','milestone',null,'value',m.n,'unit','mốc','asOf',m.as_of) else '{}'::jsonb end
     from milestones m), page as (select * from cards order by published_at desc,id offset p_cursor limit 20)
 select jsonb_build_object('asOf',statement_timestamp(),'items',coalesce((select jsonb_agg(card order by published_at desc,id) from page),'[]'),
   'nextCursor',case when (select count(*) from cards)>p_cursor+20 then (p_cursor+20)::text end) into result;
 return result;
end $$;
revoke all on function public.get_learning_activity(integer) from public,anon,service_role;
grant execute on function public.get_learning_activity(integer) to authenticated;

create function public.get_learning_hall(p_period text default 'week',p_group text default 'all',p_cursor integer default 0) returns jsonb
language plpgsql security definer set search_path=pg_catalog as $$
declare actor uuid:=gamification.require_learning_actor(); result jsonb;
begin
 if p_period is null or p_period not in ('week','month','all') or p_group is null
   or p_group not in ('all','recall','repair','weekly_goals','streak_rhythm','level_journey')
   or p_cursor is null or p_cursor<0 or p_cursor>1000000 then raise invalid_parameter_value; end if;
 with visible as materialized (select s.*,gamification.public_share_card(s,actor) card from gamification.shares s
   where s.surface='hall' and gamification.share_visible(s)),
 leaders_all as (select * from visible where period_entry_id is not null and (p_period='all' or published_snapshot->>'period'=p_period)),
 journeys_all as (select * from visible where achievement_id is not null and (p_group='all' or published_snapshot->>'group'=p_group)),
 records_all as (select * from visible where record_holder_id is not null),
 leaders as (select * from leaders_all order by published_at desc,id offset p_cursor limit 20),
 journeys as (select * from journeys_all order by published_at desc,id offset p_cursor limit 20),
 records as (select * from records_all order by published_at desc,id offset p_cursor limit 20)
 select jsonb_build_object('asOf',statement_timestamp(),
   'leaders',coalesce((select jsonb_agg(card order by published_at desc,id) from leaders),'[]'),
   'journeys',coalesce((select jsonb_agg(card order by published_at desc,id) from journeys),'[]'),
   'records',coalesce((select jsonb_agg(card order by published_at desc,id) from records),'[]'),
   'nextCursor',case when greatest((select count(*) from leaders_all),(select count(*) from journeys_all),
     (select count(*) from records_all))>p_cursor+20 then (p_cursor+20)::text end) into result;
 return result;
end $$;
revoke all on function public.get_learning_hall(text,text,integer) from public,anon,service_role;
grant execute on function public.get_learning_hall(text,text,integer) to authenticated;

create function public.get_learning_profile(p_user uuid) returns jsonb
language plpgsql security definer set search_path=pg_catalog as $$
declare actor uuid:=gamification.require_learning_actor(); state gamification.account_state; badges jsonb;
begin
 if not exists(select from gamification.privacy_history where user_id=p_user and valid_until is null and profile) then raise insufficient_privilege; end if;
 select * into strict state from gamification.account_state where user_id=p_user;
 select coalesce(jsonb_agg(jsonb_build_object('group',a.group_code,'milestone',a.milestone) order by selected.position),'[]')
 into badges from unnest(state.selected_badges) with ordinality selected(id,position)
   join gamification.achievements a on a.user_id=p_user and a.id=selected.id and a.validity='valid';
 return jsonb_build_object('person',gamification.community_person(p_user,'profile',null),'badges',badges,
   'avatarFrame',state.avatar_frame,'titleLevel',state.title_level);
end $$;
revoke all on function public.get_learning_profile(uuid) from public,anon,service_role;
grant execute on function public.get_learning_profile(uuid) to authenticated;

create function public.get_learning_share_sources(p_surface text,p_cursor integer default 0) returns jsonb
language plpgsql security definer set search_path=pg_catalog as $$
declare actor uuid:=gamification.require_learning_actor(); candidate record; source jsonb; items jsonb:='[]'; count_seen integer:=0;
 existing gamification.shares;
begin
 if p_surface is null or p_surface not in ('feed','hall') or p_cursor is null or p_cursor<0 or p_cursor>1000000 then raise invalid_parameter_value; end if;
 for candidate in
   select * from (
     select 'achievement' kind,id,achieved_at at_time from gamification.achievements where user_id=actor and validity='valid'
       and (p_surface='feed' or (kind='badge' and group_code in ('recall','repair','weekly_goals','streak_rhythm','level_journey')))
     union all select 'goal',id,confirmed_at from gamification.goals where user_id=actor and p_surface='feed' and period_kind='week'
       and is_current and status='active' and completed and confirmed_at is not null
     union all select 'session',id,ended_at from gamification.study_sessions where user_id=actor and p_surface='feed' and ended_at is not null
     union all select 'entry',e.id,p.ends_at from gamification.period_entries e join gamification.periods p on p.id=e.period_id
       where e.user_id=actor and e.rank=1 and p.kind='final' and p.state='published' and p.generation=e.generation
     union all select 'record',id,confirmed_at from gamification.record_holders where user_id=actor and validity='valid'
   ) candidates order by at_time desc,id offset p_cursor limit 50
 loop
   count_seen:=count_seen+1;
   begin
     source:=gamification.learning_share_source(actor,p_surface,candidate.kind,candidate.id);
     select * into existing from gamification.shares where user_id=actor and surface=p_surface and local_day=(source->>'localDay')::date
       and group_key=source->>'groupKey';
     items:=items||jsonb_build_array(source->'snapshot'||jsonb_build_object('sourceRef',candidate.id,'sourceKind',candidate.kind,
       'published',existing.id is not null and existing.revoked_at is null and existing.display_validity='valid',
       'revoked',existing.revoked_at is not null,'blocked',case when existing.revoked_at is not null then 'Đã thu hồi hoạt động này'
         when existing.session_id is not null and existing.session_id<>candidate.id then 'Đã chia sẻ một phiên trong ngày này' end));
   exception when insufficient_privilege or invalid_parameter_value or object_not_in_prerequisite_state then null;
   end;
 end loop;
 return jsonb_build_object('items',items,'nextCursor',case when count_seen=50 then (p_cursor+50)::text end);
end $$;
revoke all on function public.get_learning_share_sources(text,integer) from public,anon,service_role;
grant execute on function public.get_learning_share_sources(text,integer) to authenticated;

create or replace function public.get_learning_adjustment_history() returns jsonb
language plpgsql security definer set search_path=pg_catalog as $$
declare actor uuid:=gamification.require_learning_actor();
begin
 return coalesce((select jsonb_agg(to_jsonb(j)) from (select id,object_kind,object_key,created_at,
   reason,before_state,coalesce(after_state->'result',after_state) after_state from gamification.adjustments
   where user_id=actor order by created_at desc,id desc limit 50)j),'[]');
end $$;

-- Only the Next.js image proxy can resolve a private Storage key, after current consent checks.
create function public.resolve_learning_avatar(p_user uuid,p_surface text,p_reference uuid default null) returns text
language plpgsql security definer set search_path=pg_catalog as $$
declare allowed boolean:=false; s gamification.shares; path text;
begin
 if p_surface='profile' then
   allowed:=exists(select from gamification.privacy_history where user_id=p_user and valid_until is null and profile);
 elsif p_surface='leaderboard' then
   allowed:=exists(select from gamification.period_entries e join gamification.periods p on p.id=e.period_id
     join gamification.privacy_history h on h.user_id=e.user_id and h.valid_until is null
     where e.id=p_reference and e.user_id=p_user and p.state='published' and p.generation=e.generation and h.leaderboard);
 elsif p_surface in ('feed','hall') then
   select * into s from gamification.shares where id=p_reference and user_id=p_user and surface=p_surface;
   allowed:=s.id is not null and gamification.share_visible(s);
 end if;
 if not allowed then raise insufficient_privilege; end if;
 select avatar_path into path from public.profiles where id=p_user;
 if path is null or length(path)>256 or split_part(path,'/',1)<>p_user::text or path!~'^[A-Za-z0-9][A-Za-z0-9./_-]*$'
   or string_to_array(path,'/')&&array['..','.',''] then return null; end if;
 return path;
end $$;
revoke all on function public.resolve_learning_avatar(uuid,text,uuid) from public,anon,authenticated;
grant execute on function public.resolve_learning_avatar(uuid,text,uuid) to service_role;

do $$ declare f record; begin
 for f in select p.oid::regprocedure signature from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='gamification'
   and p.proname in ('valid_share_snapshot','require_learning_actor','community_person','share_session_ms','learning_share_source',
     'share_source_valid','share_visible','public_share_card','revoke_private_shares','invalidate_shared_source','invalidate_session_shares') loop
   execute format('revoke all on function %s from public,anon,authenticated,service_role',f.signature);
 end loop;
end $$;
