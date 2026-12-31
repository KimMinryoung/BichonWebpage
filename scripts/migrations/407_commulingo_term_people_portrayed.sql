-- 407: a work shows a person. commulingo_term_people links a glossary entry to
-- everyone its text is about — for a work that is its characters, but also its
-- critics, censors and advisers (460 links on 121 works, 2026-12-31) — so the
-- person page could not list "works this person appears in" from the link
-- alone. portrayed marks the links where the person is a figure in the work (a
-- character of the musical, someone the memoir tells of). Written with
-- registry_edit term_person_portrayed_set or a term edit's peopleRelations;
-- outside the term's editorial revision, like relation and note (403).
BEGIN;

ALTER TABLE commulingo_term_people
    ADD COLUMN portrayed boolean NOT NULL DEFAULT false;

COMMIT;
