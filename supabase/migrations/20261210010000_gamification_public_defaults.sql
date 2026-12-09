-- New policy: public visibility defaults on; existing choices remain versioned and unchanged.
set local lock_timeout='1s';
alter table gamification.privacy_history
 alter column leaderboard set default true,
 alter column hall set default true,
 alter column activity set default true,
 alter column profile set default true;
