-- 401: five more kinds of work (data/commulingo/term-works.js WORK_KINDS):
-- series (a television serial; its episodes are parts), animation,
-- documentary (documentaries and newsreels), architecture (buildings and
-- city plans) and game (linked to a store or official page).
BEGIN;

ALTER TABLE commulingo_works DROP CONSTRAINT IF EXISTS commulingo_works_kind_check;
ALTER TABLE commulingo_works ADD CONSTRAINT commulingo_works_kind_check
    CHECK (kind IN ('film', 'series', 'animation', 'documentary', 'literature', 'stage', 'art', 'architecture', 'photo', 'music', 'game'));

COMMIT;
