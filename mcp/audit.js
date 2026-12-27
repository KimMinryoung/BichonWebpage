// commulingo_mcp_audit rows for edit-scope calls (migration 287). Best effort:
// the write it describes has already committed or failed, so a failed audit
// insert is logged rather than turned into a failed call.
async function recordAudit(entry) {
    try {
        const db = require('../config/database');
        await db.query(
            `INSERT INTO commulingo_mcp_audit
                (client, tool, command, target_type, target_id, actor, outcome, args_hash, result, error, duration_ms)
             VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9::jsonb, $10, $11)`,
            [entry.client, entry.tool, entry.command || null, entry.targetType || null, entry.targetId || null,
                entry.actor || null, entry.outcome, entry.args, entry.result === undefined ? null : JSON.stringify(entry.result),
                entry.error ? String(entry.error).slice(0, 2000) : null, entry.ms]);
    } catch (err) {
        console.error('[mcp] audit insert failed:', err.message);
    }
}

// Every call, reads included, counted per Korean day in
// commulingo_mcp_calls_daily (migration 406): the stdout audit line goes with
// the container at each deploy. Counts gather in memory and are written every
// 30 s and at shutdown, so a busy reader (leninbot's sync makes some ten
// thousand calls a day) costs a handful of statements a minute.
const pending = new Map();
let timer = null;

function countCall({ client, tool, outcome, ms }) {
    const key = JSON.stringify([client, tool, outcome]);
    const sum = pending.get(key) || { calls: 0, total: 0, max: 0 };
    sum.calls++;
    sum.total += ms || 0;
    sum.max = Math.max(sum.max, ms || 0);
    pending.set(key, sum);
    if (!timer) timer = setTimeout(() => { flushCalls(); }, 30000).unref();
}

async function flushCalls() {
    if (timer) { clearTimeout(timer); timer = null; }
    if (!pending.size) return;
    const rows = [...pending].map(([key, sum]) => [...JSON.parse(key), sum.calls, sum.total, sum.max]);
    pending.clear();
    try {
        const db = require('../config/database');
        await db.query(
            `INSERT INTO commulingo_mcp_calls_daily (day, client, tool, outcome, calls, total_ms, max_ms)
             SELECT (now() AT TIME ZONE 'Asia/Seoul')::date, r.client, r.tool, r.outcome, r.calls, r.total_ms, r.max_ms
               FROM jsonb_to_recordset($1::jsonb) AS r(client text, tool text, outcome text, calls int, total_ms bigint, max_ms int)
             ON CONFLICT (day, client, tool, outcome) DO UPDATE SET calls = commulingo_mcp_calls_daily.calls + EXCLUDED.calls,
                 total_ms = commulingo_mcp_calls_daily.total_ms + EXCLUDED.total_ms,
                 max_ms = GREATEST(commulingo_mcp_calls_daily.max_ms, EXCLUDED.max_ms)`,
            [JSON.stringify(rows.map(([client, tool, outcome, calls, total, max]) => ({ client, tool, outcome, calls, total_ms: total, max_ms: max })))]);
        await db.query("DELETE FROM commulingo_mcp_calls_daily WHERE day < (now() AT TIME ZONE 'Asia/Seoul')::date - 180");
    } catch (err) {
        console.error('[mcp] call count write failed:', err.message);
    }
}

module.exports = { recordAudit, countCall, flushCalls };
