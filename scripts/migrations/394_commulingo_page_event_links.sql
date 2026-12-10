-- 394: page-scoped event links on event, term and person pages. A name that
-- several events share (2월 혁명: Russia 1917 in the corpus at large, France
-- 1848 on the 1848 pages) links on a page to the event that page means:
-- [{lang, text, eventId, reason}]. The same shape as term_links (migrations
-- 366, 392) and person_links (379). Read by the three stores as eventLinks;
-- the page's linker (linkify.js pageEvents) links exactly that text to that
-- event. The same page's no_auto_link still wins.

BEGIN;
SET LOCAL lock_timeout = '5s';
ALTER TABLE commulingo_history_events
    ADD COLUMN IF NOT EXISTS event_links jsonb NOT NULL DEFAULT '[]'::jsonb
    CONSTRAINT commulingo_history_events_event_links_array CHECK (jsonb_typeof(event_links) = 'array');
ALTER TABLE commulingo_terms
    ADD COLUMN IF NOT EXISTS event_links jsonb NOT NULL DEFAULT '[]'::jsonb
    CONSTRAINT commulingo_terms_event_links_array CHECK (jsonb_typeof(event_links) = 'array');
ALTER TABLE commulingo_people
    ADD COLUMN IF NOT EXISTS event_links jsonb NOT NULL DEFAULT '[]'::jsonb
    CONSTRAINT commulingo_people_event_links_array CHECK (jsonb_typeof(event_links) = 'array');
COMMENT ON COLUMN commulingo_history_events.event_links IS
    'Page-scoped event links: [{lang: ko|en, text, eventId, reason}] — exact strings this event page links to another event (migration 394).';
COMMENT ON COLUMN commulingo_terms.event_links IS
    'Page-scoped event links: [{lang: ko|en, text, eventId, reason}] — exact strings this term page links to one event (migration 394).';
COMMENT ON COLUMN commulingo_people.event_links IS
    'Page-scoped event links: [{lang: ko|en, text, eventId, reason}] — exact strings this person page links to one event (migration 394).';
COMMIT;
