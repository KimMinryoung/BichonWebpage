// Older versions of the war games, kept whole for a week after a new one
// replaces them (scripts/war-freeze.js, dev_docs/war-engine.md 5): a save
// of an older version is played on that version's own scripts, styles and
// page, as they were, so the running engine and scenarios carry no rules
// but their own. config/war-frozen.json lists the snapshots; one past its
// `until` is no longer served (its files go with `war-freeze.js prune`).
const fs = require('fs');
const path = require('path');
const { pageTextOf } = require('./war-text');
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
function gateOf(id, tag = null, now = Date.now()) {
    const D = SCENARIOS[id];
    const live = liveFor(id, now);
    return {
        key: D.ui.save, path: `/games/${id}/`, rules: WarEngine.RULES, edition: D.edition || 1,
        kept: live.map(({ tag: t, rules, edition, older }) => ({ tag: t, rules, edition, older: Boolean(older) })),
        on: tag, until: tag ? (live.find(snap => snap.tag === tag) || {}).until || null : null,
    };
}

// A kept version's page: its view and the locals it was frozen with, or
// null when there is no such version (any longer).
const pages = new Map();
function frozenPage(id, tag, now = Date.now()) {
    if (typeof tag !== 'string' || !liveFor(id, now).some(snap => snap.tag === tag)) return null;
    const key = `${tag}/${id}`;
    if (!pages.has(key)) {
        const kept = require(path.join(ROOT, 'views', viewDir(tag), `${id}.locals.json`));
        const scenario = require(path.join(ROOT, 'public/js/war-frozen', tag, 'scenarios', `${id}.js`));
        // The page's words as they were (war-freeze.js; a version kept before 2026-12-05 has them in its views).
        const wordsFile = path.join(ROOT, 'views', viewDir(tag), 'pages.json');
        const wt = fs.existsSync(wordsFile) ? { wt: pageTextOf(JSON.parse(fs.readFileSync(wordsFile, 'utf8'))) } : {};
        pages.set(key, {
            view: `${viewDir(tag)}/${id}`,
            locals: { ...wt, war: { id, map: kept.map, scenario, battle: null, battles: kept.battles }, warPage: kept.warPage, pageImage: kept.warPage ? kept.warPage.image : null },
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
