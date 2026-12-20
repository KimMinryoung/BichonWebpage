-- 404: one more kind of work (data/commulingo/term-works.js WORK_KINDS):
-- song (a song with words; its text can stand in the entry's body).
BEGIN;

ALTER TABLE commulingo_works DROP CONSTRAINT IF EXISTS commulingo_works_kind_check;
ALTER TABLE commulingo_works ADD CONSTRAINT commulingo_works_kind_check
    CHECK (kind IN ('film', 'series', 'animation', 'documentary', 'literature', 'stage', 'art', 'architecture', 'photo', 'music', 'song', 'game'));

COMMIT;
