-- Pictures on event and person pages too (migration 399 allowed glossary pages only).
ALTER TABLE commulingo_media_uses DROP CONSTRAINT commulingo_media_uses_entity_type_check;
ALTER TABLE commulingo_media_uses ADD CONSTRAINT commulingo_media_uses_entity_type_check
    CHECK (entity_type IN ('term', 'event', 'person'));
