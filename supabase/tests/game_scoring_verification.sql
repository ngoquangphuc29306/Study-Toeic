begin;
set local plpgsql.check_asserts=on;
do $$ begin
  assert game_content.round_points('quiz',1,.5)*8=760;
  assert game_content.game_accuracy('matching','[2,1,0,3]','[2,null,null,3]')=.5;
  assert game_content.game_accuracy('dictation','["Please send the invoice today."]','"please SEND the invoice"')=.8;
  assert game_content.game_accuracy('dictation','["Anna called Tom."]','"Tom called Anna."')<.8;
  assert game_content.game_accuracy('rain','["bill","invoice"]','" Invoice "')=1;
  assert game_content.normal_answer($q$‘Don’t leave.’$q$)=$q$don't leave$q$;
  assert game_content.game_accuracy('sentence','[[0,2,1],[2,0,1]]','[2,0,1]')=1;
  assert game_content.score_prompt('sentence','[[0,1,2]]','[2,1,0]','{"chunks":["a","b","a"]}')=1;
  begin perform game_content.game_accuracy('quiz','0','"0"'); raise exception 'accepted malformed input'; exception when invalid_parameter_value then null; end;
  begin perform game_content.game_accuracy('matching','[2,1,0,3]','[2,2,null,null]'); raise exception 'accepted duplicate'; exception when invalid_parameter_value then null; end;
end $$;
rollback;
