begin;
insert into auth.users(id) values ('d1000000-0000-4000-8000-000000000001');
insert into public.collections(id,user_id,title) values
 ('d1000000-0000-4000-8000-000000000002','d1000000-0000-4000-8000-000000000001','Test');
insert into public.topics(id,user_id,collection_id,title) values
 ('d1000000-0000-4000-8000-000000000003','d1000000-0000-4000-8000-000000000001','d1000000-0000-4000-8000-000000000002','Test');
insert into public.vocabularies(id,user_id,topic_id,word,meaning) values
 ('d1000000-0000-4000-8000-000000000004','d1000000-0000-4000-8000-000000000001','d1000000-0000-4000-8000-000000000003','  learning  ','học');
select set_config('request.jwt.claim.sub','d1000000-0000-4000-8000-000000000001',true);
set local role authenticated;
do $$ begin
 assert not has_table_privilege(current_user,'public.user_vocab_progress','UPDATE');
 assert not has_table_privilege(current_user,'public.user_vocab_progress','INSERT');
 assert not has_table_privilege(current_user,'public.user_vocab_progress','DELETE');
end $$;
select public.submit_vocabulary_rating('d1000000-0000-4000-8000-000000000004','good','d1000000-0000-4000-8000-000000000005');
select public.submit_vocabulary_rating('d1000000-0000-4000-8000-000000000004','good','d1000000-0000-4000-8000-000000000005');
reset role;
do $$ begin
 assert (select count(*)=1 from gamification.activity_receipts);
 assert (select review_count=1 and interval_hours=24 from public.user_vocab_progress where user_id=auth.uid());
 assert (select evidence->>'completion'='true' and processing_status='pending' from gamification.activity_receipts);
 assert (select source_version=1 and total_xp=0 from gamification.account_state where user_id=auth.uid());
 assert (public.submit_vocabulary_rating('d1000000-0000-4000-8000-000000000004','again','d1000000-0000-4000-8000-000000000005')->>'status'='idempotency_conflict');
end $$;
set local role authenticated;
select public.process_learning_activity((public.submit_vocabulary_rating(
 'd1000000-0000-4000-8000-000000000004','good','d1000000-0000-4000-8000-000000000005')->'activity'->>'reference')::uuid);
select public.process_learning_activity((public.submit_vocabulary_rating(
 'd1000000-0000-4000-8000-000000000004','good','d1000000-0000-4000-8000-000000000005')->'activity'->>'reference')::uuid);
reset role;
do $$ begin
 assert (select total_xp=1 from gamification.account_state where user_id=auth.uid());
 assert (select count(*)=1 and sum(delta_xp)=1 from gamification.xp_ledger where user_id=auth.uid());
 assert (gamification.level_progress(60,'{"base":60,"step":20,"cap":300}'::jsonb)->>'level')='2';
 assert (gamification.level_progress(60,'{"base":60,"step":20,"cap":300}'::jsonb)->>'xpIntoLevel')='0';
 assert (gamification.level_progress(60,'{"base":60,"step":20,"cap":300}'::jsonb)->>'xpToNextLevel')='80';
 assert (public.get_learning_progress('session',(select id from gamification.activity_receipts where user_id=auth.uid()))->'xp'->>'totalXp')='1';
end $$;
create function pg_temp.reject_receipt() returns trigger language plpgsql as $$
begin raise exception 'injected receipt failure'; end $$;
create trigger inject_receipt_failure before insert on gamification.activity_receipts
  for each row execute function pg_temp.reject_receipt();
set local role authenticated;
do $$ begin
  begin
    perform public.submit_vocabulary_rating('d1000000-0000-4000-8000-000000000004','hard','d1000000-0000-4000-8000-000000000006');
    raise exception 'Expected failure';
  exception when raise_exception then
    if sqlerrm <> 'injected receipt failure' then raise; end if;
  end;
end $$;
reset role;
drop trigger inject_receipt_failure on gamification.activity_receipts;
do $$ begin
  assert (select review_count=1 and interval_hours=24 from public.user_vocab_progress where user_id=auth.uid());
  assert (select count(*)=1 from public.review_logs where user_id=auth.uid());
end $$;
set local role authenticated;
select public.reset_vocabulary_progress('d1000000-0000-4000-8000-000000000004');
reset role;
do $$ begin
  assert not exists(select from public.user_vocab_progress where user_id=auth.uid());
  assert (select count(*)=1 from gamification.activity_receipts where user_id=auth.uid());
  assert (select total_xp=1 from gamification.account_state where user_id=auth.uid());
end $$;
delete from public.vocabularies where id='d1000000-0000-4000-8000-000000000004';
set local role authenticated;
do $$ begin
 assert public.submit_vocabulary_rating('d1000000-0000-4000-8000-000000000004','good','d1000000-0000-4000-8000-000000000005')->>'status'='source_deleted';
end $$;
reset role;
rollback;
