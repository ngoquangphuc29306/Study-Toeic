-- Release activation after native and managed verification of migrations33–35.
-- The trigger itself ignores accounts without an authoritative baseline.
set local lock_timeout='1s';
alter table game_content.submissions enable trigger game_submission_receipt;
