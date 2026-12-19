-- 402: a picture may be a commissioned work (data/commulingo/media.js LICENSES):
-- art the site paid an artist for, shown with the artist's credit and a link
-- to the artist's own page.
BEGIN;

ALTER TABLE commulingo_media DROP CONSTRAINT IF EXISTS commulingo_media_license_check;
ALTER TABLE commulingo_media ADD CONSTRAINT commulingo_media_license_check
    CHECK (license IN ('public-domain', 'cc0', 'cc-by', 'cc-by-sa', 'commissioned'));

COMMIT;
