-- Read-only permission probe: no JWT impersonation, account or learning writes.
begin read only;
do $$ begin
 perform set_config('role','gamification_writer',true);
 perform gamification.request_user_id();
 perform 1 from public.vocabularies where user_id=gamification.request_user_id() limit 1;
 perform 1 from gamification.account_state where user_id=gamification.request_user_id() limit 1;
 execute 'reset role';
end $$;
rollback;
