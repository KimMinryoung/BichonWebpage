-- 396: searches that found nothing, counted per Korean day
-- (routes/site-metrics.js POST /metrics/search-miss, services/search-misses.js).
-- The query is stored normalized (lower case, single spaces, at most 60
-- characters) with the language and the scope searched; the server runs the
-- search again and keeps only a query that really finds nothing. No IP,
-- cookie or visitor id is stored. Rows older than 90 days are deleted.
BEGIN;
CREATE TABLE IF NOT EXISTS site_search_misses (
    day date NOT NULL,
    query text NOT NULL CHECK (length(query) BETWEEN 2 AND 60),
    lang text NOT NULL CHECK (lang IN ('ko', 'en')),
    scope text NOT NULL CHECK (scope IN ('all', 'commulingo')),
    hits integer NOT NULL DEFAULT 0 CHECK (hits >= 0),
    PRIMARY KEY (day, query, lang, scope)
);
DO $$ DECLARE app_role record; BEGIN
    FOR app_role IN SELECT DISTINCT grantee FROM information_schema.role_table_grants
        WHERE table_schema = 'public' AND table_name = 'site_menu_views'
          AND privilege_type = 'INSERT' AND grantee <> 'PUBLIC'
    LOOP
        EXECUTE format('GRANT SELECT, INSERT, UPDATE, DELETE ON site_search_misses TO %I', app_role.grantee);
    END LOOP;
END $$;
COMMIT;
