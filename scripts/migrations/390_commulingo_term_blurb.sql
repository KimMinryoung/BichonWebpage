-- A one-sentence definition per glossary term (owner, 2026-11-29), in its own
-- column like the history events' blurb (389). The term page shows it in bold
-- above the definition, and it stands in for the term in a link preview, on
-- the term list and as the page description. It does not overlap the
-- definition: a later data move takes each definition's first sentence into
-- blurb and leaves the rest in definition, so the whole text is blurb + ' ' +
-- definition (term-blurb.js composeTermText). Empty until written; readers
-- then use the definition alone, as before.
BEGIN;
ALTER TABLE commulingo_terms
    ADD COLUMN IF NOT EXISTS blurb_ko TEXT NOT NULL DEFAULT '',
    ADD COLUMN IF NOT EXISTS blurb_en TEXT NOT NULL DEFAULT '';
COMMIT;
