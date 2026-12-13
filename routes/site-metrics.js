// POST /metrics/vitals { path, device, lcp, inp, cls } and
// POST /metrics/client-error { source, line, column, message }, from
// public/js/site-vitals.js. Mounted before the session-token CSRF gate like
// the menu-view beacon, with the same exclusions and same-origin check
// (services/measurement-exclusion.js); web vitals only from a browser that
// was here before this page (services/measurement-seen.js). Stored as daily counts only
// (services/web-vitals.js, migration 375).
// POST /metrics/search-miss { q, scope, lang }, from
// public/js/site-search-suggest.js: a search that found nothing, kept only
// when the same search finds nothing here too (services/search-misses.js,
// migration 396).
const express = require('express');
const rateLimit = require('express-rate-limit');
const { clientKey } = require('../middleware/rate-limit');
const db = require('../config/database');
const { excluded, sameOrigin } = require('../services/measurement-exclusion');
const { menuForPath } = require('../services/menu-views');
const { returning } = require('../services/measurement-seen');
const { bucketFor, normalizeError } = require('../services/web-vitals');
const { SCOPES, DAILY_QUERIES, normalizeMiss } = require('../services/search-misses');

const router = express.Router();
const limit = () => rateLimit({ windowMs: 60000, limit: 60, standardHeaders: true, legacyHeaders: false, keyGenerator: clientKey });
const TODAY = `(now() AT TIME ZONE 'Asia/Seoul')::date`;

function gate(req, res) {
    res.set('Cache-Control', 'private, no-store');
    if (excluded(req)) { res.status(204).end(); return false; }
    if (!sameOrigin(req)) { res.status(403).end(); return false; }
    return true;
}

router.post('/vitals', limit(), async (req, res) => {
    if (!gate(req, res)) return;
    const body = req.body || {};
    const hit = menuForPath(body.path);
    const device = body.device === 'mobile' ? 'mobile' : body.device === 'desktop' ? 'desktop' : null;
    if (!hit || !device) return res.status(204).end();
    // Fresh cookie-less browsers (scrapers) are not readers: their samples
    // outnumbered the desktop views (services/measurement-seen.js).
    if (!returning(req.cookies)) return res.status(204).end();
    const rows = ['lcp', 'inp', 'cls']
        .map(metric => [metric, bucketFor(metric, body[metric])])
        .filter(([, bucket]) => bucket !== null);
    if (!rows.length) return res.status(204).end();
    try {
        await db.query(`INSERT INTO site_web_vitals (day, menu, metric, device, bucket, samples)
                        SELECT ${TODAY}, $1, m.metric, $2, m.bucket, 1
                          FROM unnest($3::text[], $4::smallint[]) AS m(metric, bucket)
                        ON CONFLICT (day, menu, metric, device, bucket)
                        DO UPDATE SET samples = site_web_vitals.samples + 1`,
        [hit.menu, device, rows.map(r => r[0]), rows.map(r => r[1])]);
        res.status(204).end();
    } catch (err) {
        console.error('[web vitals]', err.code || 'unavailable');
        res.status(503).end();
    }
});

router.post('/client-error', limit(), async (req, res) => {
    if (!gate(req, res)) return;
    const error = normalizeError(req.body, 'https://' + req.headers.host);
    if (!error) return res.status(204).end();
    try {
        await db.query(`INSERT INTO site_client_errors (day, source, message, hits)
                        VALUES (${TODAY}, $1, $2, 1)
                        ON CONFLICT (day, source, message) DO UPDATE SET hits = site_client_errors.hits + 1`,
        [error.source, error.message]);
        res.status(204).end();
    } catch (err) {
        console.error('[client errors]', err.code || 'unavailable');
        res.status(503).end();
    }
});

router.post('/search-miss', limit(), async (req, res) => {
    if (!gate(req, res)) return;
    const miss = normalizeMiss(req.body);
    if (!miss) return res.status(204).end();
    try {
        // Required here, not at the top: the search loads the dictionaries.
        const { siteSearch } = require('../services/site-search');
        const result = await siteSearch({ query: miss.query, lang: miss.lang, scope: miss.scope, selfPath: SCOPES[miss.scope] });
        if (result.sections.length || result.failed.length) return res.status(204).end();
        await db.query(`INSERT INTO site_search_misses (day, query, lang, scope, hits)
                        SELECT ${TODAY}, $1, $2, $3, 1
                         WHERE (SELECT count(*) FROM site_search_misses WHERE day = ${TODAY}) < $4
                            OR EXISTS (SELECT 1 FROM site_search_misses WHERE day = ${TODAY} AND query = $1 AND lang = $2 AND scope = $3)
                        ON CONFLICT (day, query, lang, scope) DO UPDATE SET hits = site_search_misses.hits + 1`,
        [miss.query, miss.lang, miss.scope, DAILY_QUERIES]);
        res.status(204).end();
    } catch (err) {
        console.error('[search misses]', err.code || err.message || 'unavailable');
        res.status(503).end();
    }
});

// Retention runs independently of traffic; development must not purge production.
if (process.env.NODE_ENV === 'production' && process.env.DEV_MODE !== '1') {
    const purge = () => db.query("DELETE FROM site_search_misses WHERE day < (now() AT TIME ZONE 'Asia/Seoul')::date - 90")
        .catch(err => console.error('[search misses retention]', err.code || 'unavailable'));
    purge();
    setInterval(purge, 24 * 60 * 60 * 1000).unref();
}

module.exports = router;
