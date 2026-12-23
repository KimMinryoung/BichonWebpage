// Older versions of the war games, kept whole for a week after a new one
// replaces them (scripts/war-freeze.js, dev_docs/war-engine.md 5): a save
// of an older version is played on that version's own scripts, styles and
// page, as they were, so the running engine and scenarios carry no rules
// but their own. config/war-frozen.json lists the snapshots; one past its
// `until` is no longer served (its files go with `war-freeze.js prune`).
const fs = require('fs');
const path = require('path');
const warText = require('./war-text');
const { pageTextOf } = warText;
const WarEngine = require('../public/js/war/engine');
const { SCENARIOS } = require('./war-map');

const ROOT = path.join(__dirname, '..');
const manifest = require('../config/war-frozen.json');
const viewDir = tag => `public/war-frozen/${tag}`;

// The snapshots that still serve a scenario, the newest first.
function liveFor(id, now = Date.now()) {
    return manifest.snapshots
        .filter(snap => snap.scenarios[id] && now < Date.parse(snap.until))
        .map(snap => Object.assign({ tag: snap.tag, until: snap.until }, snap.scenarios[id]))
        .reverse();
}

// What the page's gate (public/js/war-gate.js) needs to send a save to the
// version that plays it: the save's key, the running version, the older
// ones kept; on a kept version's page, which one it is.
function gateOf(id, tag = null, now = Date.now(), lang = 'ko') {
    const D = SCENARIOS[id];
    const live = liveFor(id, now);
    return {
        // (path: the page in the visitor's language, so a save sent to a kept version and back stays in it.)
        key: D.ui.save, path: `${lang === 'en' ? '/en' : ''}/games/${id}/`, rules: WarEngine.RULES, edition: D.edition || 1,
        kept: live.map(({ tag: t, rules, edition, older }) => ({ tag: t, rules, edition, older: Boolean(older) })),
        on: tag, until: tag ? (live.find(snap => snap.tag === tag) || {}).until || null : null,
    };
}

// A kept version's page: its view and the locals it was frozen with, or
// null when there is no such version (any longer). lang 'en': in English
// when the version was kept with its English words (war-freeze.js, since
// 2026-12-23) and the game is still offered in English; else in Korean.
// english: which it is.
const pages = new Map();
function frozenPage(id, tag, now = Date.now(), lang = 'ko') {
    if (typeof tag !== 'string' || !liveFor(id, now).some(snap => snap.tag === tag)) return null;
    const views = path.join(ROOT, 'views', viewDir(tag));
    const script = path.join(ROOT, 'public/js/war-frozen', tag, 'scenarios', `${id}.js`);
    const english = lang === 'en' && warText.englishOffered(id)
        && ['pages.en.json', `${id}.en.locals.json`].every(f => fs.existsSync(path.join(views, f)))
        && fs.existsSync(script.replace(/\.js$/, '.text.en.json'));
    const key = `${tag}/${id}/${english ? 'en' : 'ko'}`;
    if (!pages.has(key)) {
        const kept = require(path.join(views, `${id}${english ? '.en' : ''}.locals.json`));
        let scenario;
        if (english) {
            // The script built with its English words is not left as the module (the Korean page asks for the same file).
            const korean = require.cache[script];
            delete require.cache[script];
            scenario = warText.building('en', () => require(script));
            if (korean) require.cache[script] = korean; else delete require.cache[script];
        } else scenario = require(script);
        // The page's words as they were (war-freeze.js; a version kept before 2026-12-05 has them in its views).
        const wordsFile = path.join(views, english ? 'pages.en.json' : 'pages.json');
        const wt = fs.existsSync(wordsFile) ? { wt: pageTextOf(JSON.parse(fs.readFileSync(wordsFile, 'utf8'))) } : {};
        pages.set(key, {
            view: `${viewDir(tag)}/${id}`, english,
            locals: { ...wt, warEn: english, war: { id, lang: english ? 'en' : 'ko', english, map: kept.map, scenario, battle: null, battles: kept.battles }, warPage: kept.warPage, pageImage: kept.warPage ? kept.warPage.image : null },
        });
    }
    return pages.get(key);
}

// Whether a play report is of the running version: a war's save, or a
// battle report, by its stamp { rules, edition } (routes/war-plays.js keeps
// only those: an older version's log is replayed by no engine here).
function isCurrent(id, save) {
    const D = SCENARIOS[id];
    return Boolean(D) && save.rules === WarEngine.RULES && (save.edition || 1) === (D.edition || 1);
}

module.exports = { liveFor, gateOf, frozenPage, isCurrent, manifest };
