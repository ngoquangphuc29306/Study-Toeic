-- Isolated fixtures only. Never run against production.
begin;
select set_config('request.jwt.claim.sub','d1000000-0000-4000-8000-000000000001',true);
set local role authenticated;
do $$ begin
 begin
   perform public.preview_learning_share('feed','achievement',gen_random_uuid());
   raise exception 'Private account could preview publication';
 exception when insufficient_privilege then null; end;
end $$;
reset role;
insert into gamification.achievements(id,user_id,kind,group_code,milestone,achieved_at,config_id,evidence_ref)
 select v.id,'d1000000-0000-4000-8000-000000000001','badge',v.code,v.milestone,clock_timestamp(),c.id,'{"sourceVersion":1}'
 from (values('d1000000-0000-4000-8000-000000000601'::uuid,'words',50),
   ('d1000000-0000-4000-8000-000000000602'::uuid,'repair',10),
   ('d1000000-0000-4000-8000-000000000603'::uuid,'level_journey',5),
   ('d1000000-0000-4000-8000-000000000604'::uuid,'founder',1)) v(id,code,milestone)
 cross join gamification.configs c where c.is_active;
create temporary table share_checks(key text primary key,value jsonb);
grant select,insert,update on share_checks to authenticated;
insert into share_checks values('xp',(select to_jsonb(total_xp) from gamification.account_state where user_id=auth.uid()));
set local role authenticated;
do $$
declare consent jsonb; preview jsonb; card jsonb; replay jsonb; feed jsonb;
begin
 consent:=public.get_learning_privacy();
 consent:=public.set_learning_privacy('{"activity":true,"hall":true,"profile":true}',(consent->>'version')::bigint);
 preview:=public.preview_learning_share('feed','achievement','d1000000-0000-4000-8000-000000000601');
 card:=public.publish_learning_share('feed','achievement','d1000000-0000-4000-8000-000000000601',
   (preview->>'sourceRevision')::bigint,(preview->>'privacyVersion')::bigint);
 replay:=public.publish_learning_share('feed','achievement','d1000000-0000-4000-8000-000000000601',
   (preview->>'sourceRevision')::bigint,(preview->>'privacyVersion')::bigint);
 if card<>replay then raise exception 'Repeated publication moved or duplicated the card'; end if;
 insert into share_checks values('word_card',card);
 if public.get_learning_share((card->>'id')::uuid)->>'milestone'<>'50' then raise exception 'Deep link lost published value'; end if;
 preview:=public.preview_learning_share('feed','achievement','d1000000-0000-4000-8000-000000000602');
 if preview->>'sensitive'<>'true' then raise exception 'Repair milestone not treated as sensitive'; end if;
 begin
   perform public.publish_learning_share('feed','achievement','d1000000-0000-4000-8000-000000000602',
     (preview->>'sourceRevision')::bigint,(preview->>'privacyVersion')::bigint);
   raise exception 'Sensitive publication lacked explicit consent';
 exception when insufficient_privilege then null; end;
 perform public.publish_learning_share('feed','achievement','d1000000-0000-4000-8000-000000000602',
   (preview->>'sourceRevision')::bigint,(preview->>'privacyVersion')::bigint,true);
 feed:=public.get_learning_activity();
 if jsonb_array_length(feed->'items')<>1 or feed#>>'{items,0,group}'<>'daily_milestones'
   or feed#>>'{items,0,value}'<>'2' then raise exception 'Milestones spammed the community feed'; end if;
 preview:=public.preview_learning_share('hall','achievement','d1000000-0000-4000-8000-000000000603');
 card:=public.publish_learning_share('hall','achievement','d1000000-0000-4000-8000-000000000603',
   (preview->>'sourceRevision')::bigint,(preview->>'privacyVersion')::bigint);
 insert into share_checks values('hall_card',card);
 if jsonb_array_length(public.get_learning_hall()->'journeys')<>1 then raise exception 'Approved journey missing'; end if;
 begin
   perform public.preview_learning_share('hall','achievement','d1000000-0000-4000-8000-000000000604');
   raise exception 'Extra Hall journey group allowed';
 exception when invalid_parameter_value then null; end;
 perform public.set_learning_preferences('{"selectedBadges":["d1000000-0000-4000-8000-000000000601"]}');
 if jsonb_array_length(public.get_learning_profile(auth.uid())->'badges')<>1 then raise exception 'Public profile lost selected badge'; end if;
end $$;
reset role;
update gamification.achievements set validity='excluded' where id='d1000000-0000-4000-8000-000000000603';
set local role authenticated;
do $$ begin
 if jsonb_array_length(public.get_learning_hall()->'journeys')<>0 then raise exception 'Invalid source remained public'; end if;
 begin
   perform public.get_learning_share((select (value->>'id')::uuid from share_checks where key='hall_card'));
   raise exception 'Old URL exposed invalid achievement';
 exception when insufficient_privilege then null; end;
end $$;
reset role;
update gamification.achievements set validity='valid' where id='d1000000-0000-4000-8000-000000000603';
set local role authenticated;
do $$ declare p jsonb; old_card jsonb; new_card jsonb; begin
 p:=public.preview_learning_share('hall','achievement','d1000000-0000-4000-8000-000000000603');
 select value into old_card from share_checks where key='hall_card';
 new_card:=public.publish_learning_share('hall','achievement','d1000000-0000-4000-8000-000000000603',
   (p->>'sourceRevision')::bigint,(p->>'privacyVersion')::bigint);
 if old_card->>'id'<>new_card->>'id' or old_card->>'publishedAt'<>new_card->>'publishedAt' then raise exception 'Source revalidation bumped feed timestamp'; end if;
end $$;
reset role;
-- Closed, source-backed session examples: four minutes, six minutes, five minutes.
insert into gamification.study_sessions(id,user_id,client_session_key,feature,started_at,ended_at,time_control_version,writer_epoch)
 select seed.id,auth.uid(),seed.id,'flashcard',clock_timestamp()-interval '10 minutes',clock_timestamp(),0,c.writer_epoch
 from unnest(array['d1000000-0000-4000-8000-000000000611'::uuid,'d1000000-0000-4000-8000-000000000612'::uuid,
   'd1000000-0000-4000-8000-000000000613'::uuid])seed(id) cross join gamification.configs c where c.is_active;
insert into gamification.time_segments(user_id,session_id,time_control_version,verification_status,first_sequence,last_sequence,
 start_at,end_at,feature,focus,activity_state)
 select auth.uid(),v.id,0,'confirmed',1,2,s.ended_at-v.duration,s.ended_at,'flashcard','vocabulary','foreground'
 from (values('d1000000-0000-4000-8000-000000000611'::uuid,interval '4 minutes'),
   ('d1000000-0000-4000-8000-000000000612'::uuid,interval '6 minutes'),
   ('d1000000-0000-4000-8000-000000000613'::uuid,interval '5 minutes'))v(id,duration)
 join gamification.study_sessions s on s.id=v.id;
set local role authenticated;
do $$ declare p jsonb; c jsonb; consent jsonb; begin
 begin
   perform public.preview_learning_share('feed','session','d1000000-0000-4000-8000-000000000611');
   raise exception 'Four minute session shared';
 exception when invalid_parameter_value then null; end;
 p:=public.preview_learning_share('feed','session','d1000000-0000-4000-8000-000000000612');
 if (p#>>'{card,value}')::bigint<360 or (p#>>'{card,value}')::bigint>361 then raise exception 'Session mixed unrelated source time'; end if;
 c:=public.publish_learning_share('feed','session','d1000000-0000-4000-8000-000000000612',
   (p->>'sourceRevision')::bigint,(p->>'privacyVersion')::bigint);
 insert into share_checks values('session_card',c);
 p:=public.preview_learning_share('feed','session','d1000000-0000-4000-8000-000000000613');
 begin
   perform public.publish_learning_share('feed','session','d1000000-0000-4000-8000-000000000613',
     (p->>'sourceRevision')::bigint,(p->>'privacyVersion')::bigint);
   raise exception 'Second session card allowed for one learning day';
 exception when invalid_parameter_value then null; end;
 c:=public.get_learning_activity()#>'{items,0}';
 select value into c from share_checks where key='word_card';
 perform public.revoke_learning_share((c->>'id')::uuid,true);
 if exists(select from jsonb_array_elements(public.get_learning_activity()->'items') item where item->>'kind'='milestone') then
   raise exception 'Grouped revoke left other milestones public'; end if;
 if jsonb_array_length(public.get_learning_hall()->'journeys')<>1 then raise exception 'Feed revoke coupled Hall'; end if;
 p:=public.preview_learning_share('hall','achievement','d1000000-0000-4000-8000-000000000603');
 consent:=public.get_learning_privacy();
 consent:=public.set_learning_privacy('{"hall":false}',(consent->>'version')::bigint);
 begin
   perform public.publish_learning_share('hall','achievement','d1000000-0000-4000-8000-000000000603',
     (p->>'sourceRevision')::bigint,(p->>'privacyVersion')::bigint);
   raise exception 'Old consent preview published';
 exception when insufficient_privilege or serialization_failure then null; end;
 consent:=public.set_learning_privacy('{"hall":true}',(consent->>'version')::bigint);
 if jsonb_array_length(public.get_learning_hall()->'journeys')<>0 then raise exception 'Reenabled consent republished history'; end if;
 begin
   perform public.get_learning_share((select (value->>'id')::uuid from share_checks where key='hall_card'));
   raise exception 'Revoked old link became visible';
 exception when insufficient_privilege then null; end;
end $$;
reset role;
select set_config('request.jwt.claim.sub','d1000000-0000-4000-8000-000000000001',true);
set local role authenticated;
insert into share_checks values('session_preview',public.preview_learning_share('feed','session','d1000000-0000-4000-8000-000000000612'));
reset role;
update gamification.account_state set source_version=source_version+1 where user_id=auth.uid();
update gamification.time_segments set end_at=end_at-interval '30 seconds',revision=revision+1
 where session_id='d1000000-0000-4000-8000-000000000612';
set local role authenticated;
do $$ declare p jsonb; begin
 begin
   perform public.get_learning_share((select (value->>'id')::uuid from share_checks where key='session_card'));
   raise exception 'Corrected session still advertised excessive time';
 exception when insufficient_privilege then null; end;
 select value into p from share_checks where key='session_preview';
 begin
   perform public.publish_learning_share('feed','session','d1000000-0000-4000-8000-000000000612',
     (p->>'sourceRevision')::bigint,(p->>'privacyVersion')::bigint);
   raise exception 'Old session preview accepted after correction';
 exception when serialization_failure then null; end;
end $$;
reset role;
insert into public.profiles(id,display_name,avatar_path) values(auth.uid(),'Learner',auth.uid()::text||'/avatar-test.png')
 on conflict(id) do update set avatar_path=excluded.avatar_path;
set local role service_role;
do $$ begin
 if public.resolve_learning_avatar('d1000000-0000-4000-8000-000000000001','profile') is null then raise exception 'Authorized avatar unavailable'; end if;
end $$;
reset role;
update public.profiles set avatar_path=id::text||'/../other/avatar.png' where id=auth.uid();
set local role service_role;
do $$ begin
 if public.resolve_learning_avatar('d1000000-0000-4000-8000-000000000001','profile') is not null then raise exception 'Storage path traversal accepted'; end if;
end $$;
reset role;
do $$ begin
 if (select to_jsonb(total_xp) from gamification.account_state where user_id=auth.uid())<>(select value from share_checks where key='xp') then
   raise exception 'Sharing granted XP'; end if;
 if has_function_privilege('authenticated','public.resolve_learning_avatar(uuid,text,uuid)','execute') then raise exception 'Browser can resolve private Storage keys'; end if;
end $$;
insert into gamification.goals(id,user_id,period_kind,starts_on,metric,target,status,confirmed_at,completed)
 values('d1000000-0000-4000-8000-000000000621',auth.uid(),'week',date_trunc('week',clock_timestamp() at time zone 'Asia/Ho_Chi_Minh')::date-14,
 'learning_days',1,'active',clock_timestamp(),true);
set local role authenticated;
do $$ declare p jsonb; c jsonb; begin
 p:=public.preview_learning_share('feed','goal','d1000000-0000-4000-8000-000000000621');
 c:=public.publish_learning_share('feed','goal','d1000000-0000-4000-8000-000000000621',
   (p->>'sourceRevision')::bigint,(p->>'privacyVersion')::bigint);
 if c->>'group'<>'weekly_goals' or c->>'value'<>'1' then raise exception 'Completed week required a new badge'; end if;
 if not exists(select from jsonb_array_elements(public.get_learning_share_sources('feed')->'items') candidate
   where candidate->>'sourceRef'='d1000000-0000-4000-8000-000000000621') then raise exception 'Owner source picker lost completed week'; end if;
end $$;
reset role;
insert into gamification.shares(user_id,share_kind,surface,achievement_id,local_day,group_key,published_at,published_snapshot,source_revision)
 values(auth.uid(),'milestone','feed','d1000000-0000-4000-8000-000000000604',current_date-8,'founder',clock_timestamp()-interval '8 days',
 jsonb_build_object('group','founder','milestone',1,'value',null,'unit','mốc','achievedAt',clock_timestamp()-interval '8 days',
   'asOf',clock_timestamp()-interval '8 days','period',null,'kind','milestone'),1);
set local role authenticated;
do $$ begin
 if exists(select from jsonb_array_elements(public.get_learning_activity()->'items') item where item->>'group'='founder') then
   raise exception 'Expired community activity remained visible'; end if;
end $$;
reset role;
insert into auth.users(id) values('d1000000-0000-4000-8000-000000000699');
select set_config('request.jwt.claim.sub','d1000000-0000-4000-8000-000000000699',true);
select gamification.initialize_account(auth.uid());
set local role authenticated;
do $$ declare own_privacy jsonb; begin
 own_privacy:=public.get_learning_privacy();
 perform public.set_learning_privacy('{"activity":true}',(own_privacy->>'version')::bigint);
 begin
   perform public.preview_learning_share('feed','goal','d1000000-0000-4000-8000-000000000621');
   raise exception 'Cross-account source could be published';
 exception when insufficient_privilege then null; end;
 begin
   perform public.get_learning_profile(auth.uid());
   raise exception 'Private profile was exposed';
 exception when insufficient_privilege then null; end;
end $$;
reset role;
do $$ begin
 if not exists(select from gamification.shares where user_id='d1000000-0000-4000-8000-000000000001'
   and achievement_id='d1000000-0000-4000-8000-000000000604') then raise exception 'Display expiry erased durable metadata'; end if;
 if exists(select from jsonb_array_elements(public.get_learning_adjustment_history()) j
   where j->>'object_key'='d1000000-0000-4000-8000-000000000603') then raise exception 'Private share audit leaked to another user'; end if;
end $$;
rollback;
