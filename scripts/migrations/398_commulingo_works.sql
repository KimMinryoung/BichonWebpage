-- 398: works (작품) — a film, a novel, a play, a painting, a piece of music.
-- A work stays a glossary entry (commulingo_terms keeps its headword, aliases,
-- prose, evidence, revisions and every auto-link to it); this table adds the
-- facts that used to sit only in the prose, one row per work:
--
--   kind      what it is (data/commulingo/term-works.js WORK_KINDS)
--   creators  [{role, personId} | {role, name: {ko, en}}] in credit order
--   parts     [{title: {ko, en}, original, year, links}] for a series
--   links     [{provider: 'youtube', id, channel, official, checked}
--              | {provider: 'url', url, channel, official, checked}]
--             where the whole work can be watched, heard or seen
--
-- The year is the term's period; a text printed on the site is a reference
-- document that names the term (commulingo_docs entry.terms), as before.
-- Written with registry_edit term_work_set / term_work_remove.
BEGIN;

CREATE TABLE IF NOT EXISTS commulingo_works (
    term_id     TEXT PRIMARY KEY REFERENCES commulingo_terms (id) ON DELETE CASCADE ON UPDATE CASCADE,
    kind        TEXT NOT NULL CHECK (kind IN ('film', 'literature', 'stage', 'art', 'photo', 'music')),
    creators    JSONB NOT NULL DEFAULT '[]'::jsonb CHECK (jsonb_typeof(creators) = 'array'),
    parts       JSONB NOT NULL DEFAULT '[]'::jsonb CHECK (jsonb_typeof(parts) = 'array'),
    links       JSONB NOT NULL DEFAULT '[]'::jsonb CHECK (jsonb_typeof(links) = 'array'),
    updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON commulingo_works TO frontend;

COMMIT;
