-- 406: admin MCP calls counted per Korean day (mcp/audit.js countCall).
-- commulingo_mcp_audit keeps a row per edit call only; read and ops calls
-- lived in the container log, which a deploy throws away. One row per day,
-- client, tool and outcome: how many calls, their total and longest time.
-- No arguments are stored. Rows older than 180 days are deleted by the writer.
BEGIN;
CREATE TABLE IF NOT EXISTS commulingo_mcp_calls_daily (
    day      date    NOT NULL,
    client   text    NOT NULL,
    tool     text    NOT NULL,
    outcome  text    NOT NULL CHECK (outcome IN ('ok', 'rejected', 'error', 'denied')),
    calls    integer NOT NULL DEFAULT 0 CHECK (calls >= 0),
    total_ms bigint  NOT NULL DEFAULT 0,
    max_ms   integer NOT NULL DEFAULT 0,
    PRIMARY KEY (day, client, tool, outcome)
);
DO $$ DECLARE app_role record; BEGIN
    FOR app_role IN SELECT DISTINCT grantee FROM information_schema.role_table_grants
        WHERE table_schema = 'public' AND table_name = 'commulingo_mcp_audit'
          AND privilege_type = 'INSERT' AND grantee <> 'PUBLIC'
    LOOP
        EXECUTE format('GRANT SELECT, INSERT, UPDATE, DELETE ON commulingo_mcp_calls_daily TO %I', app_role.grantee);
    END LOOP;
END $$;
COMMIT;
