// POST /metrics/menu-view { path, referrer } — one page view of a site menu, from
// public/js/nav.js. Mounted before the session-token CSRF gate like learning
// measurement: JSON + custom header + exact Origin keep cross-site browsers
// out without minting sessions for anonymous visitors.
const express = require('express');
const rateLimit = require('express-rate-limit');
const { clientKey } = require('../middleware/rate-limit');
const db = require('../config/database');
const { excluded, sameOrigin } = require('../services/measurement-exclusion');
const { menuForPath } = require('../services/menu-views');
const { DAILY_HOSTS, referrerHost } = require('../services/referrers');
const { SEEN_COOKIE, seenState } = require('../services/measurement-seen');

const router = express.Router();
const TODAY = `(now() AT TIME ZONE 'Asia/Seoul')::date`;

// A browser without the seen cookie (services/measurement-seen.js) counts in
// first_views rather than views: scrapers that open every page in a fresh,
// cookie-less browser (2026-10-09) never reach the main count.
const SEEN_MAX_AGE = 400 * 24 * 60 * 60 * 1000;

router.post('/', rateLimit({ windowMs: 60000, limit: 120, standardHeaders: true, legacyHeaders: false, keyGenerator: clientKey }), async (req, res) => {
    res.set('Cache-Control', 'private, no-store');
    if (excluded(req)) return res.status(204).end();
    if (!sameOrigin(req)) return res.status(403).end();
    const hit = menuForPath(req.body && req.body.path);
    if (!hit) return res.status(204).end();
    const { seen, next } = seenState(req.cookies);
    if (next) res.cookie(SEEN_COOKIE, next, { maxAge: SEEN_MAX_AGE, httpOnly: true, secure: true, sameSite: 'lax', path: '/metrics' });
    const host = referrerHost(req.body && req.body.referrer);
    try {
        // One statement for both counts. Per page only with the cookie:
        // cookie-less scrapers would add a row for every page they walk.
        await db.query(`WITH menu AS (
                            INSERT INTO site_menu_views (day, menu, lang, views, first_views)
                            VALUES ((now() AT TIME ZONE 'Asia/Seoul')::date, $1, $2, $3, $4)
                            ON CONFLICT (day, menu, lang) DO UPDATE SET views = site_menu_views.views + EXCLUDED.views,
                                first_views = site_menu_views.first_views + EXCLUDED.first_views)
                        INSERT INTO site_page_views (day, path, lang, views)
                        SELECT (now() AT TIME ZONE 'Asia/Seoul')::date, $5, $2, 1 WHERE $6::boolean
                        ON CONFLICT (day, path, lang) DO UPDATE SET views = site_page_views.views + 1`,
        [hit.menu, hit.lang, seen ? 1 : 0, seen ? 0 : 1, hit.path, seen]);
        // The referring site's host (migration 397), for every counted visit:
        // a reader arriving from a search engine is often a first view.
        if (host) {
            await db.query(`INSERT INTO site_referrers (day, host, menu, lang, views)
                            SELECT ${TODAY}, $1, $2, $3, 1
                             WHERE (SELECT count(DISTINCT host) FROM site_referrers WHERE day = ${TODAY}) < $4
                                OR EXISTS (SELECT 1 FROM site_referrers WHERE day = ${TODAY} AND host = $1)
                            ON CONFLICT (day, host, menu, lang) DO UPDATE SET views = site_referrers.views + 1`,
            [host, hit.menu, hit.lang, DAILY_HOSTS]);
        }
        res.status(204).end();
    } catch (err) {
        console.error('[menu views]', err.code || 'unavailable');
        res.status(503).end();
    }
});

// Retention runs independently of traffic; development must not purge production.
if (process.env.NODE_ENV === 'production' && process.env.DEV_MODE !== '1') {
    const purge = () => db.query(`DELETE FROM site_referrers WHERE day < ${TODAY} - 180`)
        .catch(err => console.error('[referrers retention]', err.code || 'unavailable'));
    purge();
    setInterval(purge, 24 * 60 * 60 * 1000).unref();
}

module.exports = router;
