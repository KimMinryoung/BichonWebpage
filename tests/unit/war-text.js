#!/usr/bin/env node
// The words of the war games' screen are data (data/war/text.json, served
// live by services/war-text.js): every text the screen asks for is there
// with the values it fills in, no Korean is written in the screen's script
// but particles and names looked up in a scenario, and a kept version's
// pages can be pointed at their own copy (scripts/war-freeze.js).
// @group game
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
// The parser ESLint brings (not a dependency of its own here).
const acorn = require(require.resolve('acorn', { paths: [require.resolve('eslint')] }));
const warText = require('../../services/war-text');

const ROOT = path.join(__dirname, '../..');
// The screen: game.js and its parts (war/ui/screen/*.js), in the order the page loads them.
const SCREEN = ['game.js', ...[...fs.readFileSync(path.join(ROOT, 'views/public/war/scripts.ejs'), 'utf8').matchAll(/\/js\/war\/ui\/(screen\/[\w-]+\.js)/g)].map(m => m[1])];
assert.deepEqual(SCREEN.slice(1).sort(), fs.readdirSync(path.join(ROOT, 'public/js/war/ui/screen')).map(f => `screen/${f}`).sort(), 'the page loads every part of the screen');
const src = SCREEN.map(f => fs.readFileSync(path.join(ROOT, 'public/js/war/ui', f), 'utf8')).join('\n');
const text = JSON.parse(fs.readFileSync(warText.FILE, 'utf8'));
const HAN = /[가-힣ㄱ-ㅎ]/;

// Every txt('key', …) names a text, and the text asks for no value the call does not give.
const used = new Set();
const korean = [];
(function walk(node, parent, key) {
    if (!node || typeof node.type !== 'string') return;
    if (node.type === 'CallExpression' && node.callee.type === 'Identifier' && node.callee.name === 'txt') {
        const [first, ...values] = node.arguments;
        assert.ok(first && first.type === 'Literal' && typeof first.value === 'string', `txt's key is written out (line ${node.loc.start.line})`);
        assert.ok(Object.hasOwn(text, first.value), `data/war/text.json has ${first.value} (line ${node.loc.start.line})`);
        used.add(first.value);
        const asked = [...text[first.value].matchAll(/\{(\d+)(?::[^}]*)?\}/g)].map(m => Number(m[1]));
        assert.ok(asked.every(i => i < values.length), `${first.value} asks for value ${Math.max(-1, ...asked)}, the screen gives ${values.length}`);
    }
    const written = node.type === 'Literal' && typeof node.value === 'string' ? node.value : node.type === 'TemplateLiteral' ? node.quasis.map(q => q.value.cooked).join('') : null;
    if (written !== null && HAN.test(written)) {
        const particle = parent.type === 'CallExpression' && parent.callee.name === 'josa' && parent.arguments[0] !== node;
        const looked = parent.type === 'BinaryExpression' && key === 'right' && /\.term$/.test(src.slice(parent.left.start, parent.left.end));
        if (!particle && !looked) korean.push(`line ${node.loc.start.line}: ${written.slice(0, 40)}`);
    }
    for (const k of Object.keys(node)) {
        const v = node[k];
        if (Array.isArray(v)) v.forEach(c => c && typeof c.type === 'string' && walk(c, node, k));
        else if (v && typeof v.type === 'string') walk(v, node, k);
    }
})(acorn.parse(src, { ecmaVersion: 'latest', sourceType: 'script', locations: true }), null, null);
assert.deepEqual(korean, [], 'the screen\'s words are in data/war/text.json, not in its scripts');
// Names the deployed screen still asks for stay in the file until the deploy, as the scenarios' do below
// (tests/fixtures/war-text-retiring.json, `screen`).
const leaving = new Set(require('../fixtures/war-text-retiring.json').screen || []);
assert.deepEqual(Object.keys(text).filter(k => !used.has(k) && !leaving.has(k)), [], 'no text the screen does not ask for');
assert.deepEqual([...leaving].filter(k => used.has(k) || !Object.hasOwn(text, k)), [], 'a retiring name is one the screen no longer asks for, still in the file');

// Two texts are cut by another's words: they hold what is cut.
assert.ok(text['g.1'].includes(text['foeMarker.anchor']), 'g.1 holds foeMarker.anchor (the enemy marker\'s label is written in before it)');
assert.ok(text['ORDER_WORDS.4'].startsWith(text['undo.strip']), 'ORDER_WORDS.4 opens with undo.strip (the take-back button drops it)');

// The script the pages load: the texts as one assignment, named by their hash.
const made = warText.scriptOf('{"a":"</script>{0}"}');
assert.equal(made.script, 'window.WarText={"a":"\\u003c/script>{0}"};\n');
assert.match(made.version, /^[0-9a-f]{12}$/);
assert.notEqual(made.version, warText.scriptOf('{"a":"b"}').version);
assert.throws(() => warText.scriptOf('{"a":1}'), /not a text/);
assert.throws(() => warText.scriptOf('[]'), /not an object/);
assert.equal(warText.script(), warText.scriptOf(fs.readFileSync(warText.FILE, 'utf8')).script);

// The pages name the words as scripts/war-freeze.js looks for them.
const freeze = fs.readFileSync(path.join(ROOT, 'scripts/war-freeze.js'), 'utf8');
const scripts = fs.readFileSync(path.join(ROOT, 'views/public/war/scripts.ejs'), 'utf8');
for (const name of ['TEXT_SRC', 'SCENARIO_TEXT_SRC']) {
    const named = new RegExp(`const ${name} = '(.*)';`).exec(freeze)[1].replace(/\\'/g, '\'');
    assert.ok(scripts.includes(`src=${named}`), `views/public/war/scripts.ejs names the words as war-freeze.js expects (${name})`);
}
assert.ok(scripts.indexOf('/games/war-text/<%= id %>.js') < scripts.indexOf('/js/war/scenarios/<%= id %>.js'), 'a scenario\'s words are loaded before its script');

// ── The scenarios' words (data/war/scenarios/<id>.json) ──
// Every tx('key', …) names a text with the values it asks for; no Korean is
// written in a scenario's script; and the scenario is built from the words.
for (const id of ['civil-war', 'great-patriotic-war']) {
    const file = path.join(ROOT, 'public/js/war/scenarios', `${id}.js`);
    const code = fs.readFileSync(file, 'utf8');
    const words = JSON.parse(fs.readFileSync(warText.scenarioFile(id), 'utf8'));
    const asked = new Set();
    const left = [];
    (function walk(node) {
        if (!node || typeof node.type !== 'string') return;
        if (node.type === 'CallExpression' && node.callee.type === 'Identifier' && node.callee.name === 'tx') {
            const [first, ...values] = node.arguments;
            assert.ok(first && first.type === 'Literal' && Object.hasOwn(words, first.value), `${id}: the words have ${first && first.value} (line ${node.loc.start.line})`);
            asked.add(first.value);
            const places = [...words[first.value].matchAll(/\{(\d+)(?::[^}]*)?\}/g)].map(m => Number(m[1]));
            assert.ok(places.every(i => i < values.length), `${id}: ${first.value} asks for a value the script does not give`);
        }
        const written = node.type === 'Literal' && typeof node.value === 'string' ? node.value : node.type === 'TemplateLiteral' ? node.quasis.map(q => q.value.cooked).join('') : null;
        if (written !== null && HAN.test(written)) left.push(`line ${node.loc.start.line}: ${written.slice(0, 40)}`);
        for (const k of Object.keys(node)) {
            const v = node[k];
            if (Array.isArray(v)) v.forEach(c => c && typeof c.type === 'string' && walk(c));
            else if (v && typeof v.type === 'string') walk(v);
        }
    })(acorn.parse(code, { ecmaVersion: 'latest', sourceType: 'script', locations: true }));
    assert.ok(code.includes(/const WORDS_MODULE = "(.*)";/.exec(freeze)[1]), `${id}: asks for its words as war-freeze.js expects`);
    assert.deepEqual(left, [], `${id}: the scenario's words are in data/war/scenarios/${id}.json, not in its script`);
    // Names the deployed script still asks for stay in the file until the deploy
    // (the file is live, the script is not): tests/fixtures/war-text-retiring.json lists them, empty otherwise.
    const retiring = new Set(require('../fixtures/war-text-retiring.json')[id] || []);
    assert.deepEqual(Object.keys(words).filter(k => !asked.has(k) && !retiring.has(k)), [], `${id}: no text the scenario does not ask for`);
    assert.deepEqual([...retiring].filter(k => asked.has(k) || !Object.hasOwn(words, k)), [], `${id}: a retiring name is one the script no longer asks for, still in the file`);
    assert.equal(require(file).title, words['data.title'], `${id}: built from its words`);
    const made = warText.scenarioScriptOf(id, '{"a":"b"}');
    assert.equal(made.script, `(window.WarScenarioText=window.WarScenarioText||{})["${id}"]={"a":"b"};\n`);
    assert.equal(warText.scenarioScript(id), warText.scenarioScriptOf(id, fs.readFileSync(warText.scenarioFile(id), 'utf8')).script);
}
// ── The pages' words (data/war/pages.json) ──
// The game pages' templates hold no Korean but in comments and comparisons;
// every text they ask for is there (a game's under "<scenario>:…", asked
// through W in war/page.ejs and its partials), and no text is left over but
// the names the deployed templates still ask for (war-text-retiring.json).
{
    const words = JSON.parse(fs.readFileSync(warText.PAGES_FILE, 'utf8'));
    const GAMES = ['civil-war', 'great-patriotic-war'];
    const asked = new Set();
    const views = ['public/civil-war.ejs', 'public/great-patriotic-war.ejs', 'public/games.ejs', 'partials/games-war-battles.ejs', ...fs.readdirSync(path.join(ROOT, 'views/public/war')).map(f => `public/war/${f}`)];
    for (const view of views) {
        const code = fs.readFileSync(path.join(ROOT, 'views', view), 'utf8').replace(/<%#[\s\S]*?%>/g, '');
        for (const m of code.matchAll(/\bwt\('([^']+)'/g)) {
            assert.ok(Object.hasOwn(words, m[1]), `${view}: the words have ${m[1]}`);
            asked.add(m[1]);
        }
        // W('name'): each game's own text, or one only some have (W.has, W.each: name, name#2…)
        const own = /help-state-(.+)\.ejs$/.exec(view);
        for (const m of code.matchAll(/\bW(\.has|\.each)?\('([^']+)'/g)) {
            for (const id of own ? [own[1]] : GAMES) {
                const key = `${id}:${m[2]}`;
                if (!m[1]) assert.ok(Object.hasOwn(words, key) || code.includes(`W.has('${m[2]}')`), `${view}: the words have ${key}`);
                for (let n = 1, k = key; Object.hasOwn(words, k); n++, k = `${key}#${n + 0}`) { asked.add(k); if (m[1] !== '.each') break; if (n === 1) k = key; }
            }
        }
        for (const m of code.matchAll(/pageWordsUnder\('([^']+)'\)/g)) Object.keys(words).filter(k => k.startsWith(m[1])).forEach(k => asked.add(k));
        const left = code.replace(/[!=]==\s*'[^']*'/g, '').split('\n').filter(line => HAN.test(line));
        assert.deepEqual(left, [], `${view}: its words are in data/war/pages.json`);
    }
    const retiring = new Set(require('../fixtures/war-text-retiring.json').pages || []);
    assert.deepEqual(Object.keys(words).filter(k => !asked.has(k) && !retiring.has(k)), [], 'no text the pages do not ask for');
    assert.equal(warText.pageTextOf({ a: '<b>{0:name}</b> {{1}}' })('a', '<x>'), '<b>&lt;x&gt;</b> {1}', 'a text is HTML, its values are escaped');
    assert.ok(!/[가-힣]/.test(fs.readFileSync(path.join(ROOT, 'public/js/games.js'), 'utf8').replace(/\/\/.*|\/\*[\s\S]*?\*\//g, '')), 'games.js has its lines from the page');
}
assert.equal(warText.scenarioScript('../x'), null, 'no file outside the scenarios\' words is read');
assert.equal(warText.scenarioScript('nothing'), null);

console.log('war text: ok');
