-- Isolated test DB only. This script commits fixtures to exercise cron CALL.
begin;
insert into auth.users(id) values ('d2000000-0000-4000-8000-000000000001');
insert into public.collections(id,user_id,title) values
 ('d2000000-0000-4000-8000-000000000002','d2000000-0000-4000-8000-000000000001','Test');
insert into public.topics(id,user_id,collection_id,title) values
 ('d2000000-0000-4000-8000-000000000003','d2000000-0000-4000-8000-000000000001','d2000000-0000-4000-8000-000000000002','Test');
insert into public.vocabularies(id,user_id,topic_id,word,meaning) values
 ('d2000000-0000-4000-8000-000000000004','d2000000-0000-4000-8000-000000000001','d2000000-0000-4000-8000-000000000003','  learning  ','học');
select set_config('request.jwt.claim.sub','d2000000-0000-4000-8000-000000000001',true);
set local role authenticated;
select public.submit_vocabulary_rating('d2000000-0000-4000-8000-000000000004','good','d2000000-0000-4000-8000-000000000005');
reset role;
commit;
-- Must run at top level, outside a caller transaction.
call gamification.process_learning_pending(25);
begin;
do $$ begin
 assert (select total_xp=1 from gamification.account_state where user_id='d2000000-0000-4000-8000-000000000001');
 assert not exists(select from gamification.activity_receipts where user_id='d2000000-0000-4000-8000-000000000001' and processing_status<>'processed');
end $$;
delete from auth.users where id='d2000000-0000-4000-8000-000000000001';
commit;

