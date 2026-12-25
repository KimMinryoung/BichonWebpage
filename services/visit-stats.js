// Visit statistics for the admin page /admin/visits: the daily totals, menus,
// pages, referring sites and failed searches over the last `days` Korean days,
// read from the aggregate tables the page beacons fill (services/menu-views.js,
// services/referrers.js, services/search-misses.js).
const db = require('../config/database');
const { MENUS, menuLabel } = require('./menu-views');
const { titlesFor } = require('./page-titles');

const PERIODS = [7, 14, 30, 90];
const SINCE = `(now() AT TIME ZONE 'Asia/Seoul')::date - ($1::int - 1)`;

function periodOf(value) {
    const days = Number(value);
    return PERIODS.includes(days) ? days : 14;
}

// Bars for one daily series: x and width in a 0..1000 box, height in 0..100.
function bars(daily, key) {
    const peak = Math.max(1, ...daily.map(row => row[key]));
    const step = 1000 / Math.max(1, daily.length);
    const gap = Math.min(4, step * 0.2);
    return {
        peak,
        bars: daily.map((row, index) => {
            const height = Math.round((row[key] / peak) * 1000) / 10;
            return { day: row.day, value: row[key], x: Math.round((index * step + gap / 2) * 10) / 10, width: Math.round((step - gap) * 10) / 10, y: 100 - height, height };
        }),
    };
}

// Change against the period before, in whole percent; null when that period
// has nothing to compare with.
function change(now, before) {
    return before > 0 ? Math.round(((now - before) / before) * 100) : null;
}

// The dashboard's two tiles: views today and over the last 7 Korean days.
async function headline() {
    const { rows } = await db.query(
        `SELECT COALESCE(SUM(views) FILTER (WHERE day = today), 0)::int AS today,
                COALESCE(SUM(views), 0)::int AS week
           FROM site_menu_views, (SELECT (now() AT TIME ZONE 'Asia/Seoul')::date AS today) t
          WHERE day > today - 7`);
    return rows[0];
}

async function load(daysValue, lang = 'ko') {
    const days = periodOf(daysValue);
    const [daily, menus, pages, referrers, misses, before] = await Promise.all([
        db.query(
            `SELECT d::date::text AS day,
                    COALESCE(SUM(v.views), 0)::int AS views,
                    COALESCE(SUM(v.views) FILTER (WHERE v.lang = 'en'), 0)::int AS en,
                    COALESCE(SUM(v.first_views), 0)::int AS first
               FROM generate_series(${SINCE}, (now() AT TIME ZONE 'Asia/Seoul')::date, interval '1 day') d
               LEFT JOIN site_menu_views v ON v.day = d::date
              GROUP BY d ORDER BY d`, [days]),
        db.query(
            `SELECT menu, SUM(views)::int AS views,
                    COALESCE(SUM(views) FILTER (WHERE day = (now() AT TIME ZONE 'Asia/Seoul')::date), 0)::int AS today,
                    COALESCE(SUM(views) FILTER (WHERE lang = 'en'), 0)::int AS en,
                    SUM(first_views)::int AS first
               FROM site_menu_views WHERE day >= ${SINCE} GROUP BY menu`, [days]),
        db.query(
            `SELECT path, SUM(views)::int AS views,
                    COALESCE(SUM(views) FILTER (WHERE lang = 'en'), 0)::int AS en
               FROM site_page_views WHERE day >= ${SINCE}
              GROUP BY path ORDER BY views DESC, path LIMIT 30`, [days]),
        db.query(
            `SELECT host, SUM(views)::int AS views,
                    COALESCE(SUM(views) FILTER (WHERE lang = 'en'), 0)::int AS en,
                    (SELECT array_agg(menu ORDER BY n DESC)
                       FROM (SELECT menu, SUM(views) AS n FROM site_referrers m
                              WHERE m.host = r.host AND m.day >= ${SINCE}
                              GROUP BY menu ORDER BY n DESC LIMIT 3) top) AS menus
               FROM site_referrers r WHERE day >= ${SINCE}
              GROUP BY host ORDER BY views DESC, host LIMIT 20`, [days]),
        db.query(
            `SELECT query, SUM(hits)::int AS hits, MAX(day)::text AS last_day
               FROM site_search_misses WHERE day >= ${SINCE}
              GROUP BY query ORDER BY hits DESC, last_day DESC LIMIT 20`, [days]),
        db.query(
            `SELECT COALESCE(SUM(views), 0)::int AS views,
                    COALESCE(SUM(views) FILTER (WHERE lang = 'en'), 0)::int AS en,
                    COALESCE(SUM(first_views), 0)::int AS first
               FROM site_menu_views
              WHERE day < ${SINCE} AND day >= ${SINCE} - $1::int`, [days]),
    ]);
    const titles = await titlesFor(pages.rows.map(row => row.path), lang);
    const prev = before.rows[0];
    const first = daily.rows.reduce((sum, row) => sum + row.first, 0);
    const byMenu = new Map(menus.rows.map(row => [row.menu, row]));
    const views = daily.rows.reduce((sum, row) => sum + row.views, 0);
    const en = daily.rows.reduce((sum, row) => sum + row.en, 0);
    return {
        days,
        periods: PERIODS,
        totals: {
            views,
            perDay: Math.round(views / daily.rows.length),
            enShare: views ? Math.round((en / views) * 100) : 0,
            first,
            viewsChange: change(views, prev.views),
            enShareBefore: prev.views ? Math.round((prev.en / prev.views) * 100) : null,
            firstChange: change(first, prev.first),
        },
        daily: daily.rows,
        viewBars: bars(daily.rows, 'views'),
        firstBars: bars(daily.rows, 'first'),
        menus: MENUS.map(([menu]) => ({ label: menuLabel(menu, lang), ...(byMenu.get(menu) || { views: 0, today: 0, en: 0, first: 0 }) }))
            .sort((a, b) => b.views - a.views),
        pages: pages.rows.map(row => ({ ...row, title: titles.get(row.path) || '' })),
        referrers: referrers.rows.map(row => ({ ...row, menus: (row.menus || []).map(menu => menuLabel(menu, lang)) })),
        misses: misses.rows,
    };
}

module.exports = { PERIODS, periodOf, bars, change, headline, load };
