// Legacy URLs and the nonogram page. Mounted before express.static and the
// CSRF gate, exactly where these handlers sat in server.js.
const express = require('express');
const crypto = require('crypto');
const { setNoStore } = require('../utils/http');
const { languagePath } = require('../utils/seo');

const router = express.Router();

function nonogramCanonical(req) {
    const url = new URL(req.originalUrl, 'http://localhost');
    url.searchParams.delete('v');
    const query = url.searchParams.toString();
    return '/nonogram/' + (query ? `?${query}` : '');
}

router.get('/nonogram', (req, res, next) => {
    // Non-strict routing also matches /nonogram/ — that one renders below.
    if (req.path !== '/nonogram') return next();
    setNoStore(res);
    res.redirect(301, nonogramCanonical(req));
});

router.get('/nonogram/', (req, res) => {
    const url = new URL(req.originalUrl, 'http://localhost');
    if (url.searchParams.has('v')) {
        setNoStore(res);
        return res.redirect(301, nonogramCanonical(req));
    }
    if (res.locals.isAuthenticated) {
        req.session.csrfToken = req.session.csrfToken || crypto.randomBytes(32).toString('hex');
        res.locals.csrfToken = req.session.csrfToken;
    }
    setNoStore(res);
    res.render('public/nonogram');
});

router.get('/nonogram/index.html', (req, res) => {
    res.redirect(301, nonogramCanonical(req));
});

// Public games do not need database queries. A war game draws its map
// from the event-control document cached in memory.
const { warMap, SCENARIOS } = require('../services/war-map');
const { battlesOf, battlePage, gamePage, dayOf: warDay } = require('../services/war-promos');
const { gateOf, frozenPage } = require('../services/war-frozen');
const warPeople = require('../services/war-people');
const { missingPeople } = warPeople;
// The names are looked up once the server starts, so the first page has them.
for (const id of Object.keys(SCENARIOS)) warPeople.ready(id, SCENARIOS[id]);
const warText = require('../services/war-text');
// The words of the war games' screen (data/war/text.json, read live): the
// pages name this script by the text's hash, so it may be kept for good.
router.get('/games/war-text.js', (req, res) => {
    res.type('application/javascript');
    res.setHeader('Cache-Control', req.query.v === warText.version() ? 'public, max-age=31536000, immutable' : 'no-cache');
    res.send(warText.script());
});
// A war's page: the whole war, or one battle of it (battle: its id) played
// on its own. Each with its title, words and share image.
// A scenario's words (data/war/scenarios/<id>.json), loaded before its script.
router.get('/games/war-text/:id.js', (req, res, next) => {
    const script = warText.scenarioScript(req.params.id);
    if (!script) return next();
    res.type('application/javascript');
    res.setHeader('Cache-Control', req.query.v === warText.scenarioVersion(req.params.id) ? 'public, max-age=31536000, immutable' : 'no-cache');
    res.send(script);
});
// The names of the people a scenario names, as the people dictionary has
// them (services/war-people.js), loaded before the scenario's script. Read
// live, outside the kept versions, so a spelling fixed in the dictionary is
// the game's at once.
router.get('/games/war-names/:id.js', async (req, res, next) => {
    const scenario = SCENARIOS[req.params.id];
    if (!scenario) return next();
    await warPeople.ready(req.params.id, scenario);
    const made = warPeople.namesScript(req.params.id, scenario);
    res.type('application/javascript');
    res.setHeader('Cache-Control', made && req.query.v === made.version ? 'public, max-age=31536000, immutable' : 'no-cache');
    res.send(made ? made.script : '');
});
// The pages' templates name the words' scripts by their hash (views/public/war/scripts.ejs, games.ejs)
// and ask for their own words with wt (data/war/pages.json).
// warDay: the day a battle was fought, from its date's text (the help's list of battles, war/page.ejs).
// warNames: the names script's version for a scenario (views/public/war/scripts.ejs).
const warNamesVersion = id => { const made = SCENARIOS[id] ? warPeople.namesScript(id, SCENARIOS[id]) : null; return made ? made.version : ''; };
router.use((req, res, next) => { res.locals.warText = warText; res.locals.wt = warText.pageText; res.locals.warDay = warDay; res.locals.warNamesVersion = warNamesVersion; next(); });
const warLocals = (id, battle = null) => () => {
    const page = battle ? battlePage(id, battle) : gamePage(id);
    return {
        // noCard: the people it names without a card on the site (their names are not links).
        war: { id, map: warMap(id), scenario: SCENARIOS[id], battle, battles: battlesOf(id), noCard: missingPeople(id, SCENARIOS[id]), names: warPeople.peopleNames(id, SCENARIOS[id]) },
        warPage: page,
        pageImage: page ? page.image : null,
        // The whole war keeps a save: the gate sends it to the version that plays it.
        warGate: battle ? null : gateOf(id),
    };
};
// The games list: each war with its poster and its battles to play one at a
// time (the list offers the first few, the war's page all of them).
const listLocals = () => ({ wars: Object.fromEntries(['civil-war', 'great-patriotic-war'].map(id => [id, { page: gamePage(id), battles: battlesOf(id) }])) });
const gameLocals = { '/games/civil-war/': warLocals('civil-war'), '/games/great-patriotic-war/': warLocals('great-patriotic-war') };
// One battle on its own (services/war-promos.js): the war before it as
// history went, nothing saved; the page a CommuLingo card or a shared link
// opens. An unknown battle is not found.
router.get('/games/:scenario/battle/:battle', (req, res, next) => {
    const { scenario, battle } = req.params;
    const page = battlePage(scenario, battle);
    if (!page) return next();
    const path = `/games/${scenario}/battle/${battle}/`;
    if (!req.path.endsWith('/')) return res.redirect(301, path + new URL(req.originalUrl, 'http://localhost').search);
    setNoStore(res);
    if (res.locals.isAuthenticated) {
        req.session.csrfToken = req.session.csrfToken || crypto.randomBytes(32).toString('hex');
        res.locals.csrfToken = req.session.csrfToken;
    }
    res.render('public/' + scenario, Object.assign({ pagePath: path, hasEnglishVersion: false, canonicalUrl: res.locals.siteOrigin + path }, warLocals(scenario, battle)()));
});

for (const [path, view] of [['/games/', 'games'], ['/games/strike/', 'strike'], ['/games/civil-war/', 'civil-war'], ['/games/great-patriotic-war/', 'great-patriotic-war']]) {
    router.get(path, (req, res) => {
        setNoStore(res);
        if (!req.path.endsWith('/')) {
            return res.redirect(301, (req.urlLanguage === 'en' ? '/en' : '') + path + new URL(req.originalUrl, 'http://localhost').search);
        }
        if (res.locals.isAuthenticated) {
            req.session.csrfToken = req.session.csrfToken || crypto.randomBytes(32).toString('hex');
            res.locals.csrfToken = req.session.csrfToken;
        }
        // ?v=<tag>: an older version of a war, kept for the saves made on it
        // (services/war-frozen.js); an unknown or expired one is the running page.
        const frozen = gameLocals[path] && req.query.v ? frozenPage(view, req.query.v) : null;
        if (frozen) {
            res.setHeader('X-Robots-Tag', 'noindex');
            return res.render(frozen.view, Object.assign({ pagePath: path, hasEnglishVersion: false, canonicalUrl: res.locals.siteOrigin + path }, frozen.locals, { warGate: gateOf(view, req.query.v) }));
        }
        res.render('public/' + view, Object.assign({ pagePath: path, hasEnglishVersion: false, canonicalUrl: res.locals.siteOrigin + path }, gameLocals[path] ? gameLocals[path]() : path === '/games/' ? listLocals() : {}));
    });
}

router.get('/favicon.ico', (req, res) => {
    res.redirect(301, 'https://assets.cyber-lenin.com/favicon.ico');
});

router.get(['/apple-touch-icon.png', '/apple-touch-icon-precomposed.png'], (req, res) => {
    res.redirect(301, 'https://assets.cyber-lenin.com/apple-touch-icon.png');
});

router.get(['/img/og-image.jpg', '/img/og-image.png'], (req, res) => {
    res.redirect(301, 'https://assets.cyber-lenin.com/og-image.jpg');
});

router.get('/reports/research/setlog-privacy-audit', (req, res) => {
    res.status(410).type('text/plain').send('Gone');
});

// The drill index is /commulingo/drill; the plural is the guess people type.
router.get(/^\/commulingo\/drills(\/.*)?$/, (req, res) => {
    const url = new URL(req.originalUrl, 'http://localhost');
    const target = '/commulingo/drill' + (req.params[0] || '');
    res.redirect(301, languagePath(target, req.urlLanguage === 'en' ? 'en' : 'ko') + url.search);
});

module.exports = router;
