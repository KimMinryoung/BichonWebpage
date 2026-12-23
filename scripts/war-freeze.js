#!/usr/bin/env node
// Keeps the war games as they are at a revision, whole, so the saves made on
// that version go on being played on it for a week after a new version
// replaces it (services/war-frozen.js, dev_docs/war-engine.md 5).
//
//   node scripts/war-freeze.js                 keep the version at HEAD (before a change
//                                              to the engine, a battle or a scenario that
//                                              raises RULES or a scenario's edition)
//   node scripts/war-freeze.js --rev=<commit>  keep the version at that commit (the one
//                                              deployed, when the change is already made)
//   node scripts/war-freeze.js --days=7        how long it is kept (from today)
//   node scripts/war-freeze.js --older         it also plays every save older than its own
//                                              (the last version that carried old rules)
//   node scripts/war-freeze.js prune           drop the versions past their `until`
//
// A kept version is a copy of public/js/war/, war.css, games.css and the
// game pages' views, with the paths between them rewritten, and each
// page's map and battle list as they are drawn today. A game whose English
// words are all in place at the revision (data/war/en/) is kept in English
// too: text.en.js, text/<id>.en.js, <id>.text.en.json, pages.en.json and
// <id>.en.locals.json, each the English over the Korean. Nothing in it is
// edited afterwards; it is deleted, not fixed.
'use strict';

const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const ROOT = path.join(__dirname, '..');
const MANIFEST = path.join(ROOT, 'config/war-frozen.json');
const args = process.argv.slice(2);
const opt = (name, fallback) => {
    const a = args.find(x => x.startsWith(`--${name}=`));
    return a ? a.slice(name.length + 3) : fallback;
};
// How the running pages name the screen's words (views/public/war/scripts.ejs).
const TEXT_SRC = '"/games/war-text.js?v=<%= warText.version() %>"';
// How a scenario's script asks for its words on the server.
const WORDS_MODULE = "require('../../../../services/war-text')";
const SCENARIO_TEXT_SRC = '"/games/war-text/<%= id %>.js?v=<%= warText.scenarioVersion(id) %>"';
const dirsOf = tag => [`public/js/war-frozen/${tag}`, `public/css/war-frozen/${tag}`, `views/public/war-frozen/${tag}`];
const readManifest = () => JSON.parse(fs.readFileSync(MANIFEST, 'utf8'));
const writeManifest = m => fs.writeFileSync(MANIFEST, JSON.stringify(m, null, 2) + '\n');

function prune() {
    const m = readManifest();
    const now = Date.now();
    const gone = m.snapshots.filter(snap => now >= Date.parse(snap.until));
    for (const snap of gone) {
        for (const dir of dirsOf(snap.tag)) fs.rmSync(path.join(ROOT, dir), { recursive: true, force: true });
        console.log(`dropped ${snap.tag} (kept until ${snap.until})`);
    }
    m.snapshots = m.snapshots.filter(snap => !gone.includes(snap));
    writeManifest(m);
    if (!gone.length) console.log('nothing past its time');
}

function freeze() {
    const rev = execFileSync('git', ['rev-parse', '--short=8', opt('rev', 'HEAD')], { cwd: ROOT, encoding: 'utf8' }).trim();
    const today = new Date();
    const tag = `${today.toISOString().slice(0, 10).replace(/-/g, '')}-${rev}`;
    const m = readManifest();
    if (m.snapshots.some(snap => snap.tag === tag)) throw new Error(`${tag} is already kept`);
    const [js, css, views] = dirsOf(tag).map(dir => path.join(ROOT, dir));

    // The files as the revision has them, not as the working tree does.
    const stage = fs.mkdtempSync(path.join(os.tmpdir(), 'war-freeze-'));
    const archive = execFileSync('git', ['archive', rev, 'public/js/war', 'public/css/war.css', 'public/css/games.css', 'views/public/war', 'views/public/civil-war.ejs', 'views/public/great-patriotic-war.ejs'], { cwd: ROOT, maxBuffer: 1 << 28 });
    execFileSync('tar', ['-x', '-C', stage], { input: archive });
    fs.mkdirSync(path.dirname(js), { recursive: true });
    fs.mkdirSync(css, { recursive: true });
    fs.mkdirSync(path.dirname(views), { recursive: true });
    fs.cpSync(path.join(stage, 'public/js/war'), js, { recursive: true });
    for (const file of ['war.css', 'games.css']) fs.copyFileSync(path.join(stage, 'public/css', file), path.join(css, file));
    fs.cpSync(path.join(stage, 'views/public'), views, { recursive: true });
    fs.rmSync(stage, { recursive: true, force: true });

    // The screen's words (data/war/text.json, served live for the running
    // version) are kept as the revision had them, as a script of their own.
    // A revision from before the words were data has none, and asks for none.
    const shown = file => { try { return execFileSync('git', ['show', `${rev}:${file}`], { cwd: ROOT, maxBuffer: 1 << 26, stdio: ['ignore', 'pipe', 'ignore'] }).toString(); } catch { return null; } };
    // The English of a file over its Korean, as one file of words (null: no English at the revision).
    const over = (ko, en) => (ko === null || en === null ? null : JSON.stringify(Object.assign({}, JSON.parse(ko), JSON.parse(en)), null, 2) + '\n');
    const words = shown('data/war/text.json');
    if (words !== null) fs.writeFileSync(path.join(js, 'text.js'), require('../services/war-text').scriptOf(words).script);
    const wordsEn = over(words, shown('data/war/en/text.json'));
    const pagesEn = over(shown('data/war/pages.json'), shown('data/war/en/pages.json'));
    const english = [];   // the scenarios kept in English as well
    if (wordsEn !== null) fs.writeFileSync(path.join(js, 'text.en.js'), require('../services/war-text').scriptOf(wordsEn).script);
    if (pagesEn !== null) fs.writeFileSync(path.join(views, 'pages.en.json'), pagesEn);
    // Each scenario's words beside its script: <id>.text.json for the server
    // (services/war-text.js scenarioWords looks there first), text/<id>.js for the page.
    // The pages' own words (data/war/pages.json) beside the kept views: services/war-frozen.js gives the views their wt from it.
    try { fs.writeFileSync(path.join(views, 'pages.json'), execFileSync('git', ['show', `${rev}:data/war/pages.json`], { cwd: ROOT, maxBuffer: 1 << 26, stdio: ['ignore', 'pipe', 'ignore'] })); } catch { /* a revision whose pages carry their words */ }
    const scenarioWords = [];
    for (const file of fs.readdirSync(path.join(js, 'scenarios')).filter(f => f.endsWith('.js'))) {
        const id = file.slice(0, -3);
        let kept = null;
        try { kept = execFileSync('git', ['show', `${rev}:data/war/scenarios/${id}.json`], { cwd: ROOT, maxBuffer: 1 << 26, stdio: ['ignore', 'pipe', 'ignore'] }).toString(); } catch { kept = null; }
        if (kept === null) continue;
        fs.writeFileSync(path.join(js, 'scenarios', `${id}.text.json`), kept);
        fs.mkdirSync(path.join(js, 'text'), { recursive: true });
        fs.writeFileSync(path.join(js, 'text', `${id}.js`), require('../services/war-text').scenarioScriptOf(id, kept).script);
        const keptEn = wordsEn !== null && pagesEn !== null ? over(kept, shown(`data/war/en/scenarios/${id}.json`)) : null;
        if (keptEn !== null) {
            fs.writeFileSync(path.join(js, 'scenarios', `${id}.text.en.json`), keptEn);
            fs.writeFileSync(path.join(js, 'text', `${id}.en.js`), require('../services/war-text').scenarioScriptOf(id, keptEn).script);
            english.push(id);
        }
        // The kept script stands one folder deeper than the running one.
        const script = path.join(js, 'scenarios', file);
        const code = fs.readFileSync(script, 'utf8');
        if (!code.includes(WORDS_MODULE)) throw new Error(`${file} does not ask for its words as war-freeze.js expects`);
        fs.writeFileSync(script, code.replace(WORDS_MODULE, WORDS_MODULE.replace('../', '../../')));
        scenarioWords.push(id);
    }

    // The views name their scripts, styles and the site's partials from where they now stand.
    const rewrite = file => {
        const text = fs.readFileSync(file, 'utf8')
            .replaceAll("include('../partials/", "include('../../../partials/")
            // (war/page.ejs, the games' one template, stands a folder deeper.)
            .replaceAll("include('../../partials/", "include('../../../../partials/")
            .replaceAll('"/js/war/', `"/js/war-frozen/${tag}/`)
            .replaceAll('"/css/war.css', `"/css/war-frozen/${tag}/war.css`)
            .replaceAll('"/css/games.css', `"/css/war-frozen/${tag}/games.css`)
            // The screen's words as the revision had them (below), not the live text.
            // (warEn: the page is drawn in English, services/war-frozen.js frozenPage.)
            .replaceAll(TEXT_SRC, `"/js/war-frozen/${tag}/text<%= locals.warEn ? '.en' : '' %>.js"`)
            .replaceAll(SCENARIO_TEXT_SRC, `"/js/war-frozen/${tag}/text/<%= id %><%= locals.warEn ? '.en' : '' %>.js"`);
        fs.writeFileSync(file, text);
        return text;
    };
    const walk = dir => fs.readdirSync(dir, { withFileTypes: true }).flatMap(e => (e.isDirectory() ? walk(path.join(dir, e.name)) : [path.join(dir, e.name)]));
    const texts = walk(views).filter(f => f.endsWith('.ejs')).map(rewrite).join('\n');
    if (words !== null && !texts.includes(`/js/war-frozen/${tag}/text<%=`)) throw new Error('the kept pages do not name their own words (views/public/war/scripts.ejs changed how it names /games/war-text.js)');
    if (scenarioWords.length && !texts.includes(`/js/war-frozen/${tag}/text/<%= id %><%=`)) throw new Error('the kept pages do not name their scenario\'s own words (views/public/war/scripts.ejs changed how it names /games/war-text/<id>.js)');
    if (texts.includes('/games/war-text/')) throw new Error('the kept pages still ask for the live scenario words');
    if (words === null && texts.includes('/games/war-text.js')) throw new Error('the revision\'s pages ask for the screen\'s words but it has no data/war/text.json');
    if (!texts.includes('/js/war-gate.js')) throw new Error('the revision\'s pages have no version gate (views/public/war/scripts.ejs): a save could not leave them');

    // Each page's map and battles, drawn now from the kept scenario.
    const { mapOf } = require('../services/war-map');
    const { pagesOf } = require('../services/war-promos');
    const RULES = require(path.join(js, 'engine.js')).RULES;
    const scenarios = {};
    for (const file of fs.readdirSync(path.join(js, 'scenarios')).filter(f => f.endsWith('.js'))) {
        const D = require(path.join(js, 'scenarios', file));
        fs.writeFileSync(path.join(views, `${D.id}.locals.json`), JSON.stringify(Object.assign({ map: mapOf(D) }, pagesOf(D))) + '\n');
        if (english.includes(D.id)) {
            // The same scenario built with its English words (the script is one module: the English build does not stay as it).
            const script = path.join(js, 'scenarios', file);
            delete require.cache[script];
            const E = require('../services/war-text').building('en', () => require(script));
            delete require.cache[script];
            Object.defineProperty(E, 'lang', { value: 'en' });
            fs.writeFileSync(path.join(views, `${D.id}.en.locals.json`), JSON.stringify(Object.assign({ map: mapOf(E) }, pagesOf(E))) + '\n');
        }
        scenarios[D.id] = Object.assign({ rules: RULES, edition: D.edition || 1 }, args.includes('--older') ? { older: true } : {});
    }
    const until = new Date(today.getTime() + Number(opt('days', 7)) * 86400000);
    m.snapshots.push({ tag, rev, frozen: today.toISOString(), until: until.toISOString(), scenarios });
    writeManifest(m);
    if (english.length) console.log(`in English too: ${english.join(', ')}`);
    console.log(`kept ${tag} until ${until.toISOString()}: ${Object.entries(scenarios).map(([id, v]) => `${id} r${v.rules}e${v.edition}${v.older ? ' and older' : ''}`).join(', ')}`);
}

try {
    if (args[0] === 'prune') prune(); else freeze();
    process.exit(0);
} catch (err) {
    console.error(`war-freeze: ${err.message}`);
    process.exit(1);
}
