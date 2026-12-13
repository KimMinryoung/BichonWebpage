-- 399: pictures (그림·사진·포스터) shown on CommuLingo pages. The file itself is
-- in the public R2 bucket cyber-lenin-assets under commulingo/media/, named by
-- its content hash (scripts/sync-media-r2 uploads it), and is served from
-- https://assets.cyber-lenin.com; this table says what the picture is and why
-- it may be shown:
--
--   file        '<32 hex of the file's sha256>.<jpg|png|webp>'
--   caption     what the picture shows, both languages
--   credit      who made it and when, one line
--   source_url  the page the file was taken from
--   license     public-domain | cc0 | cc-by | cc-by-sa
--
-- commulingo_media_uses puts a picture on a page, in order; one picture can be
-- on several pages. Written with registry_edit media_upsert / media_remove /
-- media_use_set (data/commulingo/media.js).
BEGIN;

CREATE TABLE IF NOT EXISTS commulingo_media (
    id          TEXT PRIMARY KEY CHECK (id ~ '^[a-z0-9][a-z0-9-]{0,199}$'),
    file        TEXT NOT NULL CHECK (file ~ '^[0-9a-f]{32}\.(jpg|png|webp)$'),
    width       INTEGER NOT NULL CHECK (width > 0),
    height      INTEGER NOT NULL CHECK (height > 0),
    caption_ko  TEXT NOT NULL CHECK (length(btrim(caption_ko)) > 0),
    caption_en  TEXT NOT NULL CHECK (length(btrim(caption_en)) > 0),
    credit      TEXT NOT NULL CHECK (length(btrim(credit)) > 0),
    source_url  TEXT NOT NULL CHECK (source_url ~ '^https://'),
    license     TEXT NOT NULL CHECK (license IN ('public-domain', 'cc0', 'cc-by', 'cc-by-sa')),
    updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS commulingo_media_uses (
    entity_type TEXT NOT NULL CHECK (entity_type IN ('term')),
    entity_id   TEXT NOT NULL,
    media_id    TEXT NOT NULL REFERENCES commulingo_media (id) ON DELETE CASCADE ON UPDATE CASCADE,
    sort_order  INTEGER NOT NULL DEFAULT 0,
    PRIMARY KEY (entity_type, entity_id, media_id)
);

GRANT SELECT, INSERT, UPDATE, DELETE ON commulingo_media, commulingo_media_uses TO frontend;

COMMIT;
