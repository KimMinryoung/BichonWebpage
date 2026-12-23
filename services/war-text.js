// The words of the war games' screen (public/js/war/ui/game.js), kept as
// data: data/war/text.json, { key: text } with {0}, {1}… where the screen
// puts its values in ({0:name} carries a note for the editor; {{ and }} are
// braces). data/ is the host's own directory in production, so a change of
// the file is served at once, with no deploy: this module reads it again
// when its time stamp changes, and the page names the script by the text's
// hash. A file that does not parse leaves the last good text in place.
//
// English (dev_docs/war-engine.md 「영어 화면」): the same three kinds of file
// under data/war/en/ (text.json, pages.json, scenarios/<id>.json), each
// holding the keys it has in English; a key it lacks reads in Korean. A
// game is offered in English (englishOffered) once all three are there and
// data/war/en/public.json names it; the dev preview offers it as soon as
// the files are there. Every function below takes the language last
// ('en'; anything else is Korean), and `of(lang)` is the same set bound to
// one language, which is what a page's templates are handed.
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

// (WAR_TEXT_DIR: another directory of words, for the tests.)
const DIR = process.env.WAR_TEXT_DIR || path.join(__dirname, '..', 'data', 'war');
const langOf = lang => (lang === 'en' ? 'en' : 'ko');
const fileOf = (lang, ...parts) => path.join(DIR, ...(langOf(lang) === 'en' ? ['en'] : []), ...parts);
const FILE = fileOf('ko', 'text.json');
const safe = id => typeof id === 'string' && /^[a-z0-9-]+$/.test(id);

function parse(json) {
    const text = JSON.parse(json);
    if (!text || typeof text !== 'object' || Array.isArray(text)) throw new Error('not an object of texts');
    for (const [key, value] of Object.entries(text)) if (typeof value !== 'string') throw new Error(`${key} is not a text`);
    return text;
}
const hashOf = json => crypto.createHash('sha1').update(json).digest('hex').slice(0, 12);
// </script> cannot close the tag from inside a text; U+2028/9 end a line in old engines.
const bodyOf = words => JSON.stringify(words).replace(/</g, '\\u003c').replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029');
const SCREEN = 'window.WarText=';
const scenarioTarget = id => `(window.WarScenarioText=window.WarScenarioText||{})[${JSON.stringify(id)}]=`;

function scriptOf(json) {
    return { version: hashOf(json), script: `${SCREEN}${bodyOf(parse(json))};\n` };
}
const scenarioScriptOf = (id, json) => ({ version: hashOf(json), script: `${scenarioTarget(id)}${bodyOf(parse(json))};\n` });

// A words file as it stands now: { json, words }, read again when its time
// stamp changes; null when there is no such file. One that does not parse
// leaves the last good one (and throws when there never was one).
const files = new Map();   // path → { seen, entry }
function wordsFile(file, label) {
    const hit = files.get(file) || { seen: null, entry: null };
    let mtime;
    try {
        mtime = fs.statSync(file).mtimeMs;
    } catch (error) {
        files.delete(file);
        return null;
    }
    if (mtime === hit.seen && hit.entry) return hit.entry;
    try {
        const json = fs.readFileSync(file, 'utf8');
        hit.entry = { json, words: parse(json) };
        hit.seen = mtime;
    } catch (error) {
        if (!hit.entry) throw new Error(`war text (${file}): ${error.message}`);
        if (mtime !== hit.seen) { hit.seen = mtime; console.error(`[war text] ${label}: kept the last good text: ${error.message}`); }
    }
    files.set(file, hit);
    return hit.entry;
}
// The English of a file over its Korean: null while either is missing (or the English never parsed).
const merged = new WeakMap();   // the English entry → { ko, entry }
function wordsIn(lang, label, ...parts) {
    const ko = wordsFile(fileOf('ko', ...parts), label);
    if (langOf(lang) !== 'en') return ko;
    let en = null;
    try { en = wordsFile(fileOf('en', ...parts), `en ${label}`); } catch (error) { console.error(`[war text] ${error.message}`); }
    if (!ko || !en) return null;
    const hit = merged.get(en);
    if (hit && hit.ko === ko) return hit.entry;
    const entry = { json: `${ko.json}\n${en.json}`, words: Object.assign({}, ko.words, en.words) };
    merged.set(en, { ko, entry });
    return entry;
}
const made = new WeakMap();   // an entry → { version, script }
function scriptIn(entry, target) {
    if (!made.has(entry)) made.set(entry, { version: hashOf(entry.json), script: `${target}${bodyOf(entry.words)};\n` });
    return made.get(entry);
}

// ── The screen's words ──
function read(lang) {
    const entry = wordsIn(lang, 'text', 'text.json');
    if (!entry) throw new Error(`war text (${fileOf(lang, 'text.json')}): no such text`);
    return scriptIn(entry, SCREEN);
}

// ── A scenario's words (public/js/war/scenarios/<id>.js) ──
// data/war/scenarios/<id>.json, the same kind of file. The scenario's
// script asks for them by key (tx): in a browser from the script below, on
// the server from scenarioWords. A version kept by scripts/war-freeze.js
// has its words beside its script (<id>.text.json), as they were.
const scenarioFile = (id, lang) => fileOf(lang, 'scenarios', `${id}.json`);

// The language a scenario's script is being built in on the server
// (services/war-map.js builds one inside `building`): the script asks for
// its words with no language of its own.
let buildLang = 'ko';
function building(lang, build) {
    const before = buildLang;
    buildLang = langOf(lang);
    try { return build(); } finally { buildLang = before; }
}
// The words a scenario's script is built with on the server. dir: where the script stands.
function scenarioWords(id, dir) {
    const kept = dir ? path.join(dir, `${id}.text.json`) : null;
    if (kept && fs.existsSync(kept)) {
        // (A version kept since 2026-12-23 has its English beside it: <id>.text.en.json, the English over the Korean.)
        const english = path.join(dir, `${id}.text.en.json`);
        return JSON.parse(fs.readFileSync(buildLang === 'en' && fs.existsSync(english) ? english : kept, 'utf8'));
    }
    const entry = wordsIn(buildLang, id, 'scenarios', `${id}.json`);
    if (!entry) throw new Error(`war text (${scenarioFile(id, buildLang)}): no such text`);
    return entry.words;
}
function readScenario(id, lang) {
    if (!safe(id)) return null;
    let entry = null;
    try { entry = wordsIn(lang, id, 'scenarios', `${id}.json`); } catch (error) { return null; }
    return entry ? scriptIn(entry, scenarioTarget(id)) : null;
}

// ── The pages' words (views/public/civil-war.ejs, great-patriotic-war.ejs, war/*.ejs) ──
// data/war/pages.json: the templates ask for them with wt(key, …values)
// (the route hands them the language's: routes/redirects.js). A text is
// HTML as the template had it; the values put into {0}, {1}… are escaped.
// A kept version has its own copy (pageTextOf of the file war-freeze.js
// put beside its views).
const WarWords = require('../public/js/war/words');
const PAGES_FILE = fileOf('ko', 'pages.json');
const escapeHtml = v => String(v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&#34;', "'": '&#39;' })[c]);
const pageTextOf = words => WarWords.of(words, escapeHtml);
const pageTexts = new WeakMap();   // an entry → its text function
function readPages(lang) {
    const entry = wordsIn(lang, 'pages', 'pages.json') || wordsIn('ko', 'pages', 'pages.json');
    if (!entry) throw new Error(`war text (${PAGES_FILE}): no such text`);
    if (!pageTexts.has(entry)) pageTexts.set(entry, pageTextOf(entry.words));
    return { words: entry.words, text: pageTexts.get(entry) };
}
const pageTextIn = lang => (key, ...values) => readPages(lang).text(key, ...values);
// The texts under a prefix as they are written, by the rest of their names: what a page hands to its script (games.ejs → games.js).
function pageWordsUnder(prefix, lang) {
    const { words } = readPages(lang);
    return Object.fromEntries(Object.keys(words).filter(k => k.startsWith(prefix)).map(k => [k.slice(prefix.length), words[k]]));
}

// ── English ──
// Whether a game's English words are all in place (the three files), and
// whether the game is offered in English: in place and named in
// data/war/en/public.json (["civil-war", …], read live), or in place on the
// dev preview. A game not offered has no /en/ page (config/menu-languages.js).
const PUBLIC_FILE = fileOf('en', 'public.json');
const listed = { seen: null, ids: [] };
function publicIds() {
    let mtime;
    try { mtime = fs.statSync(PUBLIC_FILE).mtimeMs; } catch (error) { listed.seen = null; listed.ids = []; return listed.ids; }
    if (mtime !== listed.seen) {
        listed.seen = mtime;
        try {
            const ids = JSON.parse(fs.readFileSync(PUBLIC_FILE, 'utf8'));
            listed.ids = Array.isArray(ids) ? ids.filter(safe) : [];
        } catch (error) { console.error(`[war text] en public: ${error.message}`); }
    }
    return listed.ids;
}
function englishInPlace(id) {
    if (!safe(id)) return false;
    try {
        return Boolean(wordsIn('en', 'text', 'text.json') && wordsIn('en', 'pages', 'pages.json') && wordsIn('en', id, 'scenarios', `${id}.json`));
    } catch (error) { return false; }
}
const preview = (env = process.env) => env.DEV_MODE === '1';
const englishOffered = (id, env = process.env) => englishInPlace(id) && (preview(env) || publicIds().includes(id));
// The games offered in English among `ids`: the games list has an English page while there is one.
const GAMES = ['civil-war', 'great-patriotic-war'];
const englishGames = (env = process.env) => GAMES.filter(id => englishOffered(id, env));
// The language a game's page is drawn in for a visitor reading `lang`.
const langFor = (id, lang) => (langOf(lang) === 'en' && englishOffered(id) ? 'en' : 'ko');

const api = lang => ({
    lang: langOf(lang),
    version: () => read(lang).version, script: () => read(lang).script,
    scenarioVersion: id => (readScenario(id, lang) || {}).version || '',
    scenarioScript: id => (readScenario(id, lang) || {}).script || null,
    pageText: pageTextIn(lang), pageWordsUnder: prefix => pageWordsUnder(prefix, lang),
});
const bound = { ko: api('ko'), en: api('en') };

module.exports = Object.assign({}, bound.ko, {
    of: lang => bound[langOf(lang)],
    PAGES_FILE, pageTextOf, FILE, fileOf, scriptOf, scenarioFile, scenarioWords, scenarioScriptOf, building,
    englishInPlace, englishOffered, englishGames, langFor, PUBLIC_FILE,
});
