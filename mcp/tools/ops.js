// `ops` scope: operator diagnostics. Never deploys, migrates or purges.
const fs = require('fs');
const path = require('path');
const { str, int, arr, object } = require('../schema');

const ROOT = path.join(__dirname, '..', '..');
const AUDIT_NAME = /^audit-[a-z0-9-]+$/;
const AUDIT_ARG = /^[A-Za-z0-9_.,:=@/+-]{1,200}$/;
// Flags that make an audit script write (documents, or a file anywhere the
// container can): an MCP audit only reports. Run those from the shell.
const AUDIT_WRITE_FLAGS = new Set(['--apply', '--out']);
const READ_SQL = /^\s*(select|with|explain|table|values)\b/i;

// Columns of the commulingo_* tables a failed statement names (or the table list
// when none matches), appended to "column/relation does not exist" errors.
async function schemaHint(client, sql) {
    const named = [...new Set((sql.match(/\bcommulingo_\w+/g) || []))];
    const { rows } = await client.query(
        `SELECT table_name, string_agg(column_name, ', ' ORDER BY ordinal_position) AS cols
           FROM information_schema.columns
          WHERE table_schema = 'public' AND table_name LIKE 'commulingo%' GROUP BY 1 ORDER BY 1`);
    const hit = rows.filter(r => named.includes(r.table_name));
    if (hit.length) return 'Columns: ' + hit.map(r => `${r.table_name}(${r.cols})`).join('; ')
        + (/name_ko|name_en/.test(sql) ? '. People names are given_name_*/family_name_*; aliases are in commulingo_person_aliases / commulingo_term_aliases' : '');
    return 'Tables: ' + rows.map(r => r.table_name).join(', ');
}

const { badRequest } = require('../common');

// sql_read logs in as the read-only role scripts/query-db uses (leninbot_ro:
// pg_read_all_data, no write grants), so a statement can never write even if
// it slipped past the READ ONLY transaction. The admin container gets its env
// from .env: set DB_RO_PASSWORD there (or DB_RO_PASSWORD_FILE to a mounted
// file; DB_RO_USER defaults to leninbot_ro; host, port and database stay the
// app's, since query-db's DB_RO_HOST/PORT are the host-side mapping).
// Until one is set, sql_read keeps using the app's own login, guarded only by
// the READ ONLY transaction and the single prepared statement.
function readOnlyLogin() {
    let password = process.env.DB_RO_PASSWORD || '';
    if (!password && process.env.DB_RO_PASSWORD_FILE) {
        try { password = fs.readFileSync(process.env.DB_RO_PASSWORD_FILE, 'utf8').trim(); } catch { password = ''; }
    }
    if (!password) return null;
    return { user: process.env.DB_RO_USER || 'leninbot_ro', password };
}

function cut(text, maxChars) {
    return text.length > maxChars ? `${text.slice(0, maxChars)}…[+${text.length - maxChars} chars]` : text;
}

function auditScripts() {
    return fs.readdirSync(path.join(ROOT, 'scripts')).filter(name => name.endsWith('.js') && AUDIT_NAME.test(name.slice(0, -3)))
        .map(name => name.slice(0, -3)).sort();
}

module.exports = [
    {
        scope: 'ops',
        readOnly: true,
        name: 'site_activity',
        description: 'Recent site activity over the last `days` Korean days (default 7): views per menu (site_menu_views, both '
            + 'languages and per language), the most viewed paths (site_page_views), browser errors from the site\'s own scripts '
            + '(site_client_errors, by source and message), the searches that found nothing (site_search_misses, by query, language and scope), the sites readers came from (site_referrers, by host with the menus they landed on) and the MCP edit calls that were rejected or failed (commulingo_mcp_audit, '
            + 'by tool and message) and every MCP call, reads included, per client and tool (mcpCalls from commulingo_mcp_calls_daily: calls, rejected, failed, average and longest time). Use it instead of hand SQL for "what broke lately / what do readers open / what did they look for and not find".',
        inputSchema: object({
            days: int('Korean days to cover, today included (default 7)', 1, 90),
            top: int('Rows per list (default 20)', 1, 200),
        }),
        async handler({ days = 7, top = 20 }) {
            const db = require('../../config/database');
            const since = `(now() AT TIME ZONE 'Asia/Seoul')::date - ($1::int - 1)`;
            const [menus, paths, errors, rejected, misses, referrers, calls] = await Promise.all([
                db.query(`SELECT menu, SUM(views)::int AS views,
                                 SUM(views) FILTER (WHERE lang = 'ko')::int AS ko, SUM(views) FILTER (WHERE lang = 'en')::int AS en
                            FROM site_menu_views WHERE day >= ${since} GROUP BY menu ORDER BY views DESC`, [days]),
                db.query(`SELECT path, SUM(views)::int AS views FROM site_page_views WHERE day >= ${since}
                           GROUP BY path ORDER BY views DESC LIMIT $2`, [days, top]),
                db.query(`SELECT source, message, SUM(hits)::int AS hits, MIN(day)::text AS first_day, MAX(day)::text AS last_day
                            FROM site_client_errors WHERE day >= ${since} GROUP BY source, message ORDER BY hits DESC LIMIT $2`, [days, top]),
                db.query(`SELECT tool, outcome, left(error, 300) AS error, count(*)::int AS calls, max(created_at) AS last_at
                            FROM commulingo_mcp_audit
                           WHERE outcome <> 'ok' AND (created_at AT TIME ZONE 'Asia/Seoul')::date >= ${since}
                           GROUP BY tool, outcome, left(error, 300) ORDER BY calls DESC LIMIT $2`, [days, top]),
                db.query(`SELECT query, lang, scope, SUM(hits)::int AS hits, COUNT(*)::int AS days, MAX(day)::text AS last_day
                            FROM site_search_misses WHERE day >= ${since} GROUP BY query, lang, scope
                           ORDER BY hits DESC, last_day DESC LIMIT $2`, [days, top]),
                db.query(`SELECT host, SUM(views)::int AS views, SUM(ko)::int AS ko, SUM(en)::int AS en,
                                 json_object_agg(menu, views ORDER BY views DESC) AS menus
                            FROM (SELECT host, menu, SUM(views)::int AS views,
                                         SUM(views) FILTER (WHERE lang = 'ko') AS ko, SUM(views) FILTER (WHERE lang = 'en') AS en
                                    FROM site_referrers WHERE day >= ${since} GROUP BY host, menu) r
                           GROUP BY host ORDER BY views DESC LIMIT $2`, [days, top]),
                db.query(`SELECT client, tool, SUM(calls)::int AS calls,
                                 COALESCE(SUM(calls) FILTER (WHERE outcome = 'rejected'), 0)::int AS rejected,
                                 COALESCE(SUM(calls) FILTER (WHERE outcome IN ('error', 'denied')), 0)::int AS failed,
                                 ROUND(SUM(total_ms)::numeric / NULLIF(SUM(calls), 0))::int AS avg_ms, MAX(max_ms)::int AS max_ms
                            FROM commulingo_mcp_calls_daily WHERE day >= ${since}
                           GROUP BY client, tool ORDER BY calls DESC LIMIT $2`, [days, top]),
            ]);
            return { days, menuViews: menus.rows, topPaths: paths.rows, clientErrors: errors.rows, mcpRejections: rejected.rows, mcpCalls: calls.rows,
                searchMisses: misses.rows, referrers: referrers.rows };
        },
    },
    {
        scope: 'ops',
        readOnly: true,
        name: 'service_status',
        description: 'Revision, uptime, Postgres/Redis readiness and memory of the admin process (mcp/main.js, its own container apart from the website).',
        inputSchema: object({}),
        async handler() {
            const { readiness } = require('../../utils/readiness');
            const memory = process.memoryUsage();
            return {
                revision: process.env.GIT_SHA || null,
                nodeEnv: process.env.NODE_ENV || 'development',
                uptimeSeconds: Math.round(process.uptime()),
                ready: await readiness(),
                memoryMb: { rss: Math.round(memory.rss / 1048576), heapUsed: Math.round(memory.heapUsed / 1048576) },
            };
        },
    },
    {
        scope: 'ops',
        readOnly: true,
        name: 'sql_read',
        description: 'One read-only SQL statement against the production database (SELECT/WITH/EXPLAIN), for checks no typed read tool '
            + 'covers. Runs as a single prepared statement in a READ ONLY transaction on its own connection as the read-only role '
            + '(leninbot_ro, when DB_RO_PASSWORD is configured; role says which login ran it), 10 s timeout, rows capped. '
            + 'Prefer the typed tools (person_get, registry_get, aliases_lookup, dataset_rows); this never writes.',
        inputSchema: object({
            sql: str('One SELECT/WITH/EXPLAIN statement; $1… placeholders for params', { maxLength: 20000 }),
            params: arr('Placeholder values', 50),
            limit: int('Max rows returned (default 200)', 1, 5000, { default: 200 }),
        }, ['sql']),
        async handler({ sql, params = [], limit }) {
            if (!READ_SQL.test(sql)) throw badRequest('sql must start with SELECT, WITH, EXPLAIN, TABLE or VALUES');
            // Scalars, or arrays of scalars (for = ANY($1)).
            const scalar = value => value === null || typeof value !== 'object';
            if (params.some(value => !(scalar(value) || (Array.isArray(value) && value.every(scalar))))) {
                throw badRequest('params must be scalars or arrays of scalars');
            }
            const { Client } = require('pg');
            // A connection of its own, closed afterwards, so nothing the statement
            // leaves behind (a session advisory lock, a setting) reaches the pool.
            const login = readOnlyLogin();
            const client = new Client({ ...require('../../config/database').options, ...(login || {}), application_name: 'commulingo-mcp-sql-read' });
            await client.connect();
            try {
                await client.query("BEGIN TRANSACTION READ ONLY");
                await client.query("SET LOCAL statement_timeout = '10s'");
                // A named query is a prepared statement: exactly one statement, so
                // "...; COMMIT; DELETE ..." cannot ride along.
                const name = `mcp-sql-read-${require('node:crypto').createHash('sha256').update(sql).digest('hex').slice(0, 16)}`;
                const result = await client.query({ name, text: sql, values: params });
                await client.query('ROLLBACK');
                const rows = result.rows || [];
                return { role: login ? login.user : 'app', rowCount: rows.length, truncated: rows.length > limit, fields: (result.fields || []).map(f => f.name), rows: rows.slice(0, limit) };
            } catch (err) {
                err.status = err.status || 400;
                // A guessed table or column name is the commonest failure: name the real ones.
                if (err.code === '42703' || err.code === '42P01') {
                    await client.query('ROLLBACK').catch(() => {});
                    const hint = await schemaHint(client, sql).catch(() => '');
                    if (hint) err.message += `. ${hint}`;
                }
                throw err;
            } finally {
                await client.end().catch(() => {});
            }
        },
    },
    {
        scope: 'ops',
        name: 'audit_run',
        description: 'Run one of the deployed scripts/audit-*.js checks in the app container (the deployed release: a script added or '
            + 'changed since the last deploy is not there yet) and return its exit code and output. name without .js; omit it to list them. '
            + 'Example: audit-link-fires with args [ko].',
        inputSchema: object({
            name: str('Audit script name, e.g. audit-person-card-fields'),
            args: arr('Arguments (letters, digits, _ . , : = @ / + -)', 20),
            maxChars: int('Cut stdout/stderr at this length (default 60000)', 1000, 2000000, { default: 60000 }),
            timeoutSeconds: int('Kill after (default 300)', 10, 900, { default: 300 }),
        }),
        async handler({ name, args = [], maxChars, timeoutSeconds }) {
            const available = auditScripts();
            if (!name) return { available };
            if (!available.includes(name)) throw badRequest(`unknown audit: ${name}; available: ${available.join(', ')}`);
            if (!args.every(arg => typeof arg === 'string' && AUDIT_ARG.test(arg))) throw badRequest('args must be plain tokens');
            const writing = args.find(arg => AUDIT_WRITE_FLAGS.has(arg.split('=')[0]));
            if (writing) throw badRequest(`${writing} writes; audit_run only reads (run the script from a shell)`);
            const { execFile } = require('child_process');
            const started = Date.now();
            const outcome = await new Promise(resolve => {
                execFile(process.execPath, [path.join(ROOT, 'scripts', `${name}.js`), ...args],
                    { cwd: ROOT, timeout: timeoutSeconds * 1000, maxBuffer: 64 * 1024 * 1024, env: process.env },
                    (err, stdout, stderr) => resolve({ err, stdout: String(stdout || ''), stderr: String(stderr || '') }));
            });
            return {
                name, args,
                exitCode: outcome.err ? (Number.isInteger(outcome.err.code) ? outcome.err.code : null) : 0,
                killed: !!(outcome.err && outcome.err.killed),
                seconds: Math.round((Date.now() - started) / 1000),
                stdout: cut(outcome.stdout, maxChars),
                stderr: cut(outcome.stderr, maxChars),
            };
        },
    },
    {
        scope: 'ops',
        name: 'stores_refresh',
        description: 'Reload the CommuLingo stores now (people, terms, events, documents, data documents, link reviews, blocklist) instead of '
            + 'waiting up to a minute for their refresh, so a check right after a write sees it: this admin process at once, the website on '
            + 'the notice this sends (website: true when it went out). The public URL can still serve Cloudflare\'s copy for 60 s; check '
            + 'through 127.0.0.1:3000 or ?verify=<timestamp>.',
        inputSchema: object({}),
        async handler() {
            const { refreshStores, notifyStoreRefresh } = require('../../data/commulingo/store-refresh');
            const result = await refreshStores();
            try {
                await notifyStoreRefresh();
                result.website = true;
            } catch (err) {
                result.website = `notice failed: ${err.message}`;
            }
            return result;
        },
    },
];
