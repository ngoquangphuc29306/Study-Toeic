-- Configuration arithmetic only; no claim about measured learning speed or effectiveness.
begin;
do $$
declare config gamification.configs; sample record; actual bigint;
begin
 select * into strict config from gamification.configs where is_active;
 if config.validation_status<>'trial' or config.parameters->>'xp_table'<>'B' then
   raise exception 'MVP trial configuration was silently finalized or changed'; end if;
 for sample in select * from (values
   ('flashcard',1),('typing',2),('vocab_quiz',1),('synonym_quiz',1),('synonym_typing',2),
   ('game_quiz',1),('game_rain',2),('game_grammar',2),('game_sentence',3),('game_dictation',4),
   ('toeic_part12',2),('toeic_part34',3),('toeic_part5',2),('toeic_part67',4)) weights(mode,xp) loop
   if (config.parameters#>>array['mode_xp',sample.mode])::integer<>sample.xp then
     raise exception 'TRIAL B price changed for %',sample.mode; end if;
 end loop;
 for sample in select * from (values
   (0,1),(59,1),(60,2),(139,2),(140,3),(359,4),(360,5),(2039,12),(2040,13),(2339,13),(2340,14),
   (4139,19),(4140,20),(13140,50),(28140,100)) milestones(xp,level) loop
   actual:=(gamification.level_progress(sample.xp,config.parameters->'level')->>'level')::bigint;
   if actual<>sample.level then raise exception 'Level threshold mismatch: XP% → %',sample.xp,actual; end if;
 end loop;
 if config.parameters#>>'{mode_xp,game_quiz}' is distinct from config.parameters#>>'{mode_xp,vocab_quiz}' then
   raise exception 'Same quiz task receives different XP by entry point'; end if;
end $$;
rollback;
