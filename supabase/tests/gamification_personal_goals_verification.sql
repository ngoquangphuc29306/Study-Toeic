-- Isolated fixture only. Never run against production accounts.
begin;
select set_config('request.jwt.claim.sub','d1000000-0000-4000-8000-000000000001',true);
set local role authenticated;
do $$
declare g jsonb; retry jsonb; overview jsonb;
begin
 perform public.submit_vocabulary_rating('d1000000-0000-4000-8000-000000000004','good',
   'd1000000-0000-4000-8000-000000000099');
 g:=public.set_learning_goal('day','active_minutes',10,null,false,'set',0);
 if g->>'revision'<>'1' or g->>'target'<>'10' then raise exception 'Incorrect initial daily goal'; end if;
 retry:=public.set_learning_goal('day','active_minutes',10,null,false,'set',0);
 if retry->>'id'<>g->>'id' then raise exception 'Goal retry created another revision'; end if;
 begin
   perform public.set_learning_goal('day','active_minutes',15,null,false,'set',0);
   raise exception 'Stale goal update succeeded';
 exception when serialization_failure then null;
 end;
 perform public.set_learning_goal('day','active_minutes',15,null,false,'set',1);
 g:=public.set_learning_goal('week','learning_days',3,'reading',false,'set',0);
 if (g->>'startsOn')::date<>date_trunc('week',clock_timestamp() at time zone 'Asia/Ho_Chi_Minh')::date+7
   then raise exception 'Weekly change affected current week'; end if;
 overview:=public.get_learning_progress('overview',null,'week');
 if overview#>>'{weekGoal,status}'<>'orientation' then raise exception 'First week not orientation'; end if;
 if overview->>'newWordsSupported'<>'false' then raise exception 'Legacy unknown history became new words'; end if;
 if overview#>>'{dayGoal,revision}'<>'2' then raise exception 'Incorrect current daily revision'; end if;
 perform public.set_learning_goal('week','learning_days',3,'reading',true,'set',1);
 perform public.set_learning_goal('week','learning_days',3,null,false,'stop_repeat',1);
 overview:=public.get_learning_progress('overview',null,'week');
 if overview#>>'{weekGoal,status}'<>'orientation' or overview#>>'{nextWeekGoal,status}'<>'cancelled'
   then raise exception 'Stop repeat incorrectly cancelled current or retained automatic next week'; end if;
end $$;
reset role;
do $$ begin
 if exists(select from gamification.activity_receipts where source_key='d1000000-0000-4000-8000-000000000099'
   and evidence ? 'new_word_known') then raise exception 'Legacy new-word evidence must remain unknown'; end if;
 if (select count(*) from gamification.goals where user_id='d1000000-0000-4000-8000-000000000001'
   and period_kind='day')<>2 then raise exception 'Daily revision history lost or duplicated'; end if;
 if has_table_privilege('authenticated','gamification.goals','update')
   or has_function_privilege('anon','public.get_learning_progress(text,uuid,text)','execute') then
   raise exception 'Unexpected goal privilege'; end if;
end $$;
insert into auth.users(id,created_at) values('d1000000-0000-4000-8000-000000000101',clock_timestamp());
insert into public.collections(id,user_id,title) values('d1000000-0000-4000-8000-000000000102',
 'd1000000-0000-4000-8000-000000000101','New account');
insert into public.topics(id,user_id,collection_id,title) values('d1000000-0000-4000-8000-000000000103',
 'd1000000-0000-4000-8000-000000000101','d1000000-0000-4000-8000-000000000102','New account');
insert into public.vocabularies(id,user_id,topic_id,word,meaning) values('d1000000-0000-4000-8000-000000000104',
 'd1000000-0000-4000-8000-000000000101','d1000000-0000-4000-8000-000000000103','learning','học');
select set_config('request.jwt.claim.sub','d1000000-0000-4000-8000-000000000101',true);
set local role authenticated;
do $$ declare overview jsonb; begin
 perform public.submit_vocabulary_rating('d1000000-0000-4000-8000-000000000104','good','d1000000-0000-4000-8000-000000000105');
 perform public.submit_vocabulary_rating('d1000000-0000-4000-8000-000000000104','again','d1000000-0000-4000-8000-000000000106');
 perform public.set_learning_goal('day','new_words',1,null,false,'set',0);
 overview:=public.get_learning_progress('overview',null,'day');
 if overview->>'newWordsSupported'<>'true' or overview#>>'{dayGoal,progress}'<>'1' then
   raise exception 'Verified first word missing or counted twice'; end if;
 if overview->>'xp'<>'0' or overview->>'todayQualified'<>'false' then
   raise exception 'Word goal incorrectly depended on XP or granted a learning day'; end if;
end $$;
reset role;
rollback;
