-- 392: page-scoped term links on term and person pages. A word that is no
-- proper name (분트: the Jewish Bund on the RSDLP pages, the Japanese Bund on
-- the Anpo pages, бунт on a peasant-revolt page) stays search-only in the
-- corpus; a page that means one of them says so here:
-- [{lang, text, termId, reason}]. Events have had the column since migration
-- 366. Read by the term and people stores as termLinks; the page's linker
-- (linkify.js pageTerms) links exactly that text to that glossary entry. The
-- same page's no_auto_link still wins.

BEGIN;
SET LOCAL lock_timeout = '5s';
ALTER TABLE commulingo_terms
    ADD COLUMN IF NOT EXISTS term_links jsonb NOT NULL DEFAULT '[]'::jsonb
    CONSTRAINT commulingo_terms_term_links_array CHECK (jsonb_typeof(term_links) = 'array');
ALTER TABLE commulingo_people
    ADD COLUMN IF NOT EXISTS term_links jsonb NOT NULL DEFAULT '[]'::jsonb
    CONSTRAINT commulingo_people_term_links_array CHECK (jsonb_typeof(term_links) = 'array');
COMMENT ON COLUMN commulingo_terms.term_links IS
    'Page-scoped term links: [{lang: ko|en, text, termId, reason}] — exact strings this term page links to one glossary entry though the corpus leaves them unlinked (migration 392).';
COMMENT ON COLUMN commulingo_people.term_links IS
    'Page-scoped term links: [{lang: ko|en, text, termId, reason}] — exact strings this person page links to one glossary entry though the corpus leaves them unlinked (migration 392).';
COMMIT;
