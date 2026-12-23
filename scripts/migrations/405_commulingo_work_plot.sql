-- 405: the plot of a work (data/commulingo/term-works.js checkPlot), kept
-- apart from the entry's prose so the page can print it folded: a reader who
-- has not seen the work opens only the episodes or stretches already watched.
--
--   plot  [{part: n, summary: {ko, en}} | {title: {ko, en}, summary: {ko, en}}]
--         in story order; `part` is the 1-based index of an entry of `parts`
--         (an episode of a series), `title` names a stretch of a work that has
--         no parts (a game's day, a novel's book).
BEGIN;

ALTER TABLE commulingo_works
    ADD COLUMN IF NOT EXISTS plot JSONB NOT NULL DEFAULT '[]'::jsonb CHECK (jsonb_typeof(plot) = 'array');

COMMIT;
