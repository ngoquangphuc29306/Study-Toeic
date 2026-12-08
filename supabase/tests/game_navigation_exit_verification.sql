begin;
set local plpgsql.check_asserts=on;
insert into auth.users(id) values('aa100000-0000-4000-8000-000000000001'),('aa100000-0000-4000-8000-000000000002');
select set_config('request.jwt.claims','{"sub":"aa100000-0000-4000-8000-000000000001","role":"authenticated"}',true);
do $$ declare sid uuid; lid uuid; uid uuid:='aa100000-0000-4000-8000-000000000001'; begin
  sid:=game_content.new_session('sentence','friends','{"type":"shared"}',6,
    array[uid,'aa100000-0000-4000-8000-000000000002'::uuid],gen_random_uuid(),null);
  insert into game_content.lobbies(mode,kind,length,host_id,status,session_id)
    values('friends','sentence',6,uid,'started',sid) returning id into lid;
  perform public.leave_lobby(lid);
  assert (select left_at is not null from game_content.members where session_id=sid and user_id=uid),
    'navbar exit ignored a lobby that started while joining';
  assert (select left_at is null from game_content.members where session_id=sid and user_id<>uid),'other player was removed';
end $$;
rollback;
