-- 395: a fourth learning event, 'reached': the run's first question came up.
-- A lesson opens on scene cards and a concept brief before its questions, so
-- started → answered alone cannot tell a reader who left during the reading
-- from one who saw the first question and left. One per run, step 0, lessons
-- only (a drill opens on its question). Counts only, like the other events.

BEGIN;
SET LOCAL lock_timeout = '5s';
ALTER TABLE commulingo_learning_events DROP CONSTRAINT commulingo_learning_events_event_check;
ALTER TABLE commulingo_learning_events ADD CONSTRAINT commulingo_learning_events_event_check
    CHECK (event IN ('started', 'reached', 'answered', 'completed'));
COMMIT;
