-- 397: where readers come from, counted per Korean day (routes/menu-views.js,
-- services/referrers.js). Only the referring site's host name is stored
-- (lower case, without "www."), with the menu and language of the page it led
-- to; links within the site are not counted, and a page opened without a
-- referrer is not counted either. No path, query, IP, cookie or visitor id is
-- stored. At most 300 hosts a day; rows older than 180 days are deleted.
BEGIN;
CREATE TABLE IF NOT EXISTS site_referrers (
    day date NOT NULL,
    host text NOT NULL CHECK (host ~ '^[a-z0-9][a-z0-9.-]{0,99}$'),
    menu text NOT NULL CHECK (menu ~ '^[a-z][a-z.]{0,39}$'),
    lang text NOT NULL CHECK (lang IN ('ko', 'en')),
    views integer NOT NULL DEFAULT 0 CHECK (views >= 0),
    PRIMARY KEY (day, host, menu, lang)
);
DO $$ DECLARE app_role record; BEGIN
    FOR app_role IN SELECT DISTINCT grantee FROM information_schema.role_table_grants
        WHERE table_schema = 'public' AND table_name = 'site_menu_views'
          AND privilege_type = 'INSERT' AND grantee <> 'PUBLIC'
    LOOP
        EXECUTE format('GRANT SELECT, INSERT, UPDATE, DELETE ON site_referrers TO %I', app_role.grantee);
    END LOOP;
END $$;
COMMIT;
