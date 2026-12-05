// The words of the war games' screen (public/js/war/ui/game.js), kept as
// data: data/war/text.json, { key: text } with {0}, {1}… where the screen
// puts its values in ({0:name} carries a note for the editor; {{ and }} are
// braces). data/ is the host's own directory in production, so a change of
// the file is served at once, with no deploy: this module reads it again
// when its time stamp changes, and the page names the script by the text's
// hash. A file that does not parse leaves the last good text in place.
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const FILE = path.join(__dirname, '..', 'data', 'war', 'text.json');
let seen = null;      // the file's mtime at the last read
let current = null;   // { version, script }

function scriptOf(json) {
    const text = JSON.parse(json);
    if (!text || typeof text !== 'object' || Array.isArray(text)) throw new Error('not an object of texts');
    for (const [key, value] of Object.entries(text)) if (typeof value !== 'string') throw new Error(`${key} is not a text`);
    // </script> cannot close the tag from inside a text; U+2028/9 end a line in old engines.
    const body = JSON.stringify(text).replace(/</g, '\\u003c').replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029');
    return { version: crypto.createHash('sha1').update(json).digest('hex').slice(0, 12), script: `window.WarText=${body};\n` };
}

function read() {
    let mtime;
    try {
        mtime = fs.statSync(FILE).mtimeMs;
        if (mtime === seen && current) return current;
        current = scriptOf(fs.readFileSync(FILE, 'utf8'));
        seen = mtime;
    } catch (error) {
        if (!current) throw new Error(`war text (${FILE}): ${error.message}`);
        if (mtime !== seen) { seen = mtime; console.error(`[war text] kept the last good text: ${error.message}`); }
    }
    return current;
}

// ── A scenario's words (public/js/war/scenarios/<id>.js) ──
// data/war/scenarios/<id>.json, the same kind of file. The scenario's
// script asks for them by key (tx): in a browser from the script below, on
// the server from scenarioWords. A version kept by scripts/war-freeze.js
// has its words beside its script (<id>.text.json), as they were.
const SCENARIO_DIR = path.join(__dirname, '..', 'data', 'war', 'scenarios');
const scenarioFile = id => path.join(SCENARIO_DIR, `${id}.json`);
const safe = id => typeof id === 'string' && /^[a-z0-9-]+$/.test(id);

// The words a scenario's script is built with on the server. dir: where the script stands.
function scenarioWords(id, dir) {
    const kept = dir ? path.join(dir, `${id}.text.json`) : null;
    return JSON.parse(fs.readFileSync(kept && fs.existsSync(kept) ? kept : scenarioFile(id), 'utf8'));
}

const scenarioScriptOf = (id, json) => {
    const made = scriptOf(json);
    return { version: made.version, script: made.script.replace('window.WarText=', `(window.WarScenarioText=window.WarScenarioText||{})[${JSON.stringify(id)}]=`) };
};
const scenarios = new Map();   // id → { seen, current }
function readScenario(id) {
    if (!safe(id)) return null;
    const hit = scenarios.get(id) || { seen: null, current: null };
    let mtime;
    try {
        mtime = fs.statSync(scenarioFile(id)).mtimeMs;
        if (mtime === hit.seen && hit.current) return hit.current;
        hit.current = scenarioScriptOf(id, fs.readFileSync(scenarioFile(id), 'utf8'));
        hit.seen = mtime;
    } catch (error) {
        if (!hit.current) return null;
        if (mtime !== hit.seen) { hit.seen = mtime; console.error(`[war text] ${id}: kept the last good text: ${error.message}`); }
    }
    scenarios.set(id, hit);
    return hit.current;
}

// ── The pages' words (views/public/civil-war.ejs, great-patriotic-war.ejs, war/*.ejs) ──
// data/war/pages.json: the templates ask for them with wt(key, …values)
// (res.locals, routes/redirects.js). A text is HTML as the template had it;
// the values put into {0}, {1}… are escaped. A kept version has its own
// copy (pageTextOf of the file war-freeze.js put beside its views).
const WarWords = require('../public/js/war/words');
const PAGES_FILE = path.join(__dirname, '..', 'data', 'war', 'pages.json');
const escapeHtml = v => String(v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&#34;', "'": '&#39;' })[c]);
const pageTextOf = words => WarWords.of(words, escapeHtml);
const pages = { seen: null, words: null, text: null };
function readPages() {
    let mtime;
    try {
        mtime = fs.statSync(PAGES_FILE).mtimeMs;
        if (mtime !== pages.seen || !pages.text) { pages.words = JSON.parse(fs.readFileSync(PAGES_FILE, 'utf8')); pages.text = pageTextOf(pages.words); pages.seen = mtime; }
    } catch (error) {
        if (!pages.text) throw error;
        if (mtime !== pages.seen) { pages.seen = mtime; console.error(`[war text] pages: kept the last good text: ${error.message}`); }
    }
    return pages;
}
const pageText = (key, ...values) => readPages().text(key, ...values);
// The texts under a prefix as they are written, by the rest of their names: what a page hands to its script (games.ejs → games.js).
function pageWordsUnder(prefix) {
    const { words } = readPages();
    return Object.fromEntries(Object.keys(words).filter(k => k.startsWith(prefix)).map(k => [k.slice(prefix.length), words[k]]));
}

module.exports = {
    PAGES_FILE, pageText, pageTextOf, pageWordsUnder,
    FILE, scriptOf, version: () => read().version, script: () => read().script,
    scenarioFile, scenarioWords, scenarioScriptOf,
    scenarioVersion: id => (readScenario(id) || {}).version || '',
    scenarioScript: id => (readScenario(id) || {}).script || null,
};
