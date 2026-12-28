// Legacy URLs and the nonogram page. Mounted before express.static and the
// CSRF gate, exactly where these handlers sat in server.js.
const express = require('express');
const crypto = require('crypto');
const { setNoStore } = require('../utils/http');
const { languagePath, absoluteUrl } = require('../utils/seo');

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
const { warMap, SCENARIOS, scenarioIn } = require('../services/war-map');
const { battlesOf, battlePage, gamePage, playMinutes } = require('../services/war-promos');
const { gateOf, frozenPage } = require('../services/war-frozen');
const warPeople = require('../services/war-people');
const { missingPeople } = warPeople;
const warText = require('../services/war-text');
const { dayOf: warDay } = require('../public/js/war/words');
const { asyncHandler } = require('../utils/async-handler');
// The names are looked up once the server starts, so the first page has them.
for (const id of Object.keys(SCENARIOS)) warPeople.ready(id, SCENARIOS[id]);
// A script of words is asked for by its hash (?v=), and the hash says which
// language's it is: the English one when v is the English version, the
// Korean one otherwise (so a kept version's page, and a request without v,
// read Korean). No language in the address: ?lang= and /en/ belong to pages.
const versionOf = read => { try { return read(); } catch (error) { return ''; } };
const wordsAsked = (v, version) => (v && versionOf(() => version(warText.of('en'))) === v ? warText.of('en') : warText.of('ko'));
const keptFor = (req, version) => (req.query.v === version ? 'public, max-age=31536000, immutable' : 'no-cache');
// The words of the war games' screen (data/war/text.json, read live): the
// pages name this script by the text's hash, so it may be kept for good.
router.get('/games/war-text.js', (req, res) => {
    const words = wordsAsked(req.query.v, w => w.version());
    res.type('application/javascript');
    res.setHeader('Cache-Control', keptFor(req, words.version()));
    res.send(words.script());
});
// A war's page: the whole war, or one battle of it (battle: its id) played
// on its own. Each with its title, words and share image.
// A scenario's words (data/war/scenarios/<id>.json), loaded before its script.
router.get('/games/war-text/:id.js', (req, res, next) => {
    const words = wordsAsked(req.query.v, w => w.scenarioVersion(req.params.id));
    const script = words.scenarioScript(req.params.id);
    if (!script) return next();
    res.type('application/javascript');
    res.setHeader('Cache-Control', keptFor(req, words.scenarioVersion(req.params.id)));
    res.send(script);
});
// The names of the people a scenario names, as the people dictionary has
// them (services/war-people.js), loaded before the scenario's script. Read
// live, outside the kept versions, so a spelling fixed in the dictionary is
// the game's at once. The English names when v is their version.
const namesIn = (id, lang) => {
    const language = warText.langFor(id, lang);
    return warPeople.namesScript(id, scenarioIn(id, language), language);
};
router.get('/games/war-names/:id.js', asyncHandler(async (req, res, next) => {
    const id = req.params.id;
    if (!Object.hasOwn(SCENARIOS, id)) return next();
    let lang = 'ko';
    if (warText.englishOffered(id)) {
        await warPeople.ready(id, scenarioIn(id, 'en'), 'en');
        const english = namesIn(id, 'en');
        if (english && req.query.v === english.version) lang = 'en';
    }
    await warPeople.ready(id, scenarioIn(id, lang), lang);
    const made = namesIn(id, lang);
    res.type('application/javascript');
    res.setHeader('Cache-Control', keptFor(req, made ? made.version : null));
    res.send(made ? made.script : '');
}));
// The pages' templates name the words' scripts by their hash (views/public/war/scripts.ejs, games.ejs)
// and ask for their own words with wt (data/war/pages.json): these are the
// Korean ones; a war's page in English is handed the English ones (warLocals).
// warDay: the day a battle was fought, from its date's text (the help's list of battles, war/page.ejs).
// warNamesVersion: the names script's version for a scenario (views/public/war/scripts.ejs).
const namesVersion = (id, lang) => { const made = Object.hasOwn(SCENARIOS, id) ? namesIn(id, lang) : null; return made ? made.version : ''; };
router.use((req, res, next) => { res.locals.warText = warText.of('ko'); res.locals.wt = warText.pageText; res.locals.warDay = warDay; res.locals.warMinutes = id => playMinutes(SCENARIOS[id]); res.locals.warNamesVersion = id => namesVersion(id, 'ko'); next(); });
// A war's page in the language its visitor reads (res.locals.lang): English
// when the game is offered in English (services/war-text.js englishOffered;
// a game that is not has no /en/ address, config/menu-languages.js), Korean
// otherwise. Waits for the first look-up of the English names.
const warLocals = (id, battle = null) => async (lang, path) => {
    const language = warText.langFor(id, lang);
    const words = warText.of(language);
    const scenario = scenarioIn(id, language);
    if (language === 'en') await warPeople.ready(id, scenario, language);
    const page = battle ? battlePage(id, battle, language) : gamePage(id, language);
    return {
        // noCard: the people it names without a card on the site (their names are not links).
        // english: the game has an English page (the language menu and hreflang offer it).
        war: {
            id, lang: language, english: warText.englishOffered(id), map: warMap(id, language), scenario, battle, battles: battlesOf(id, language),
            noCard: missingPeople(id, scenario, language), names: warPeople.peopleNames(id, scenario, language),
        },
        warPage: page,
        pageImage: page ? page.image : null,
        // The whole war keeps a save: the gate sends it to the version that plays it.
        warGate: battle ? null : gateOf(id, null, Date.now(), language),
        warText: words, wt: words.pageText, warNamesVersion: sid => namesVersion(sid, language),
        pagePath: path, hasEnglishVersion: warText.englishOffered(id), canonicalUrl: absoluteUrl((language === 'en' ? '/en' : '') + path),
    };
};
// The games list: each war with its poster and its battles to play one at a
// time (the list offers the first few, the war's page all of them).
// In English it lists the games offered in English, with the English words.
// scripts: what the list's script loads for a save of each (the words and names by their versions, so in the page's language).
const listLocals = lang => {
    const english = lang === 'en' && warText.englishGames().length > 0;
    const language = english ? 'en' : 'ko';
    const words = warText.of(language);
    const ids = ['civil-war', 'great-patriotic-war'].filter(id => !english || warText.englishOffered(id));
    return {
        wars: Object.fromEntries(ids.map(id => [id, { page: gamePage(id, language), battles: battlesOf(id, language) }])),
        warScripts: Object.fromEntries(ids.map(id => [id, [`/games/war-text/${id}.js?v=${words.scenarioVersion(id)}`, `/games/war-names/${id}.js?v=${namesVersion(id, language)}`]])),
        warText: words, wt: words.pageText,
        pagePath: '/games/', hasEnglishVersion: warText.englishGames().length > 0, canonicalUrl: absoluteUrl((english ? '/en' : '') + '/games/'),
    };
};
const gameLocals = { '/games/civil-war/': warLocals('civil-war'), '/games/great-patriotic-war/': warLocals('great-patriotic-war') };
const englishPrefix = req => (req.urlLanguage === 'en' ? '/en' : '');
// One battle on its own (services/war-promos.js): the war before it as
// history went, nothing saved; the page a CommuLingo card or a shared link
// opens. An unknown battle is not found.
router.get('/games/:scenario/battle/:battle', asyncHandler(async (req, res, next) => {
    const { scenario, battle } = req.params;
    if (!battlePage(scenario, battle)) return next();
    const path = `/games/${scenario}/battle/${battle}/`;
    if (!req.path.endsWith('/')) return res.redirect(301, englishPrefix(req) + path + new URL(req.originalUrl, 'http://localhost').search);
    setNoStore(res);
    if (res.locals.isAuthenticated) {
        req.session.csrfToken = req.session.csrfToken || crypto.randomBytes(32).toString('hex');
        res.locals.csrfToken = req.session.csrfToken;
    }
    try {
        res.render('public/' + scenario, await warLocals(scenario, battle)(res.locals.lang, path));
    } catch (error) { next(error); }
}));

for (const [path, view] of [['/games/', 'games'], ['/games/strike/', 'strike'], ['/games/armored-train/', 'armored-train'], ['/games/underground-press/', 'underground-press'], ['/games/civil-war/', 'civil-war'], ['/games/great-patriotic-war/', 'great-patriotic-war']]) {
    router.get(path, asyncHandler(async (req, res, next) => {
        setNoStore(res);
        if (!req.path.endsWith('/')) {
            return res.redirect(301, englishPrefix(req) + path + new URL(req.originalUrl, 'http://localhost').search);
        }
        if (res.locals.isAuthenticated) {
            req.session.csrfToken = req.session.csrfToken || crypto.randomBytes(32).toString('hex');
            res.locals.csrfToken = req.session.csrfToken;
        }
        // ?v=<tag>: an older version of a war, kept for the saves made on it
        // (services/war-frozen.js); an unknown or expired one is the running page.
        // A kept version is as it was: in English too when it was kept with its English words (since 2026-12-23).
        const frozen = gameLocals[path] && req.query.v ? frozenPage(view, req.query.v, Date.now(), res.locals.lang) : null;
        if (frozen) {
            res.setHeader('X-Robots-Tag', 'noindex');
            const language = frozen.english ? 'en' : 'ko';
            if (frozen.english) await warPeople.ready(view, frozen.locals.war.scenario, 'en');
            return res.render(frozen.view, Object.assign({ pagePath: path, hasEnglishVersion: frozen.english, canonicalUrl: res.locals.siteOrigin + (frozen.english ? '/en' : '') + path },
                frozen.locals, { warGate: gateOf(view, req.query.v, Date.now(), language), warNamesVersion: sid => namesVersion(sid, language) }));
        }
        try {
            if (path === '/games/' && res.locals.lang === 'en') await Promise.all(warText.englishGames().map(id => warPeople.ready(id, scenarioIn(id, 'en'), 'en')));
            res.render('public/' + view, gameLocals[path] ? await gameLocals[path](res.locals.lang, path)
                : path === '/games/' ? listLocals(res.locals.lang)
                    // 「장갑열차」 and 「지하 인쇄소」 have their English in their own views and scripts; the strike game is Korean only.
                    : { pagePath: path, hasEnglishVersion: view !== 'strike', canonicalUrl: res.locals.siteOrigin + (view !== 'strike' ? englishPrefix(req) : '') + path });
        } catch (error) { next(error); }
    }));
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
