-- 403: what a person has to do with a glossary entry. commulingo_term_people
-- held only the pair, so mirrors (the leninbot knowledge graph) could say no
-- more than "is related to". relation is one short line (the person's part:
-- "제1서기로 창립을 주도", "1946년 결의로 제명"), note an optional sentence with
-- the detail, as on commulingo_history_event_people. Each is written in both
-- languages or left empty. Written with registry_edit term_person_relation_set;
-- the term's editorial revision does not include them.
BEGIN;

ALTER TABLE commulingo_term_people
    ADD COLUMN relation_ko text,
    ADD COLUMN relation_en text,
    ADD COLUMN note_ko text,
    ADD COLUMN note_en text,
    ADD CONSTRAINT commulingo_term_people_relation_pair CHECK ((relation_ko IS NULL) = (relation_en IS NULL)),
    ADD CONSTRAINT commulingo_term_people_note_pair CHECK ((note_ko IS NULL) = (note_en IS NULL)),
    ADD CONSTRAINT commulingo_term_people_note_needs_relation CHECK (note_ko IS NULL OR relation_ko IS NOT NULL);

COMMIT;
