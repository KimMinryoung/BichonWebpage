#!/usr/bin/env node
// Older versions of the war games (services/war-frozen.js, scripts/
// war-freeze.js): every version config/war-frozen.json lists has its files
// and its pages compile; one past its time is not served; and the page's
// gate (public/js/war-gate.js) sends each save to the version that plays it.
// @group game
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const ejs = require('ejs');
const WarEngine = require('../../public/js/war/engine.js');
const { liveFor, gateOf, frozenPage, isCurrent, manifest } = require('../../services/war-frozen');

const ROOT = path.join(__dirname, '../..');
const warText = require('../../services/war-text');
const HANGUL = /[가-힣]/;
const IDS = ['civil-war', 'great-patriotic-war'];

// ── The kept versions ──
for (const snap of manifest.snapshots) {
    assert.match(snap.tag, /^[\w-]+$/, `${snap.tag}: a tag that is safe in a path`);
    assert.ok(Date.parse(snap.until) > Date.parse(snap.frozen), `${snap.tag}: kept for some time`);
    const before = Date.parse(snap.until) - 1;
    for (const id of Object.keys(snap.scenarios)) {
        const page = frozenPage(id, snap.tag, before);
        assert.ok(page, `${snap.tag}: ${id} is served before its time is up`);
        assert.equal(page.locals.war.scenario.id, id);
        assert.equal(page.locals.war.scenario.edition || 1, snap.scenarios[id].edition, `${snap.tag}: ${id} is the edition the list names`);
        assert.ok(page.locals.war.map.svg && page.locals.war.map.points, `${snap.tag}: ${id} has its map`);
        const file = path.join(ROOT, 'views', page.view + '.ejs');
        const html = ejs.compile(fs.readFileSync(file, 'utf8'), { filename: file });
        assert.equal(typeof html, 'function');
        // The site's partials are found from where each of its views stands (compiling does not look).
        const viewDir = path.dirname(file);
        for (const dir of [viewDir, path.join(viewDir, 'war')]) for (const name of fs.existsSync(dir) ? fs.readdirSync(dir).filter(f => f.endsWith('.ejs')) : []) {
            for (const [, rel] of fs.readFileSync(path.join(dir, name), 'utf8').matchAll(/include\('((?:\.\.\/)+partials\/[\w-]+)'/g)) assert.ok(fs.existsSync(path.join(dir, rel + '.ejs')), `${snap.tag}: ${name} finds ${rel}`);
        }
        const scripts = fs.readFileSync(path.join(path.dirname(file), 'war/scripts.ejs'), 'utf8');
        assert.ok(scripts.includes('/js/war-gate.js'), `${snap.tag}: its page has the gate`);
        for (const [, src] of scripts.matchAll(/src="(\/js\/war-frozen\/[^"?<]+\.js)/g)) assert.ok(fs.existsSync(path.join(ROOT, 'public', src)), `${snap.tag}: ${src}`);
        assert.ok(!/src="\/js\/war\//.test(scripts), `${snap.tag}: no script of the running version`);
        // A version kept with its English words (war-freeze.js, since 2026-12-23) has every English file its page names,
        // is drawn in English for a reader of English while the game is offered in it, and stays Korean for the rest.
        const js = path.join(ROOT, 'public/js/war-frozen', snap.tag);
        const english = fs.existsSync(path.join(viewDir, `${id}.en.locals.json`));
        if (english) {
            for (const f of ['text.en.js', `text/${id}.en.js`, `scenarios/${id}.text.en.json`]) assert.ok(fs.existsSync(path.join(js, f)), `${snap.tag}: ${f}`);
            assert.ok(fs.existsSync(path.join(viewDir, 'pages.en.json')), `${snap.tag}: pages.en.json`);
            assert.ok(scripts.includes(`/js/war-frozen/${snap.tag}/text<%= locals.warEn ? '.en' : '' %>.js`), `${snap.tag}: its page names the words by language`);
            const ko = Object.keys(JSON.parse(fs.readFileSync(path.join(js, 'scenarios', `${id}.text.json`), 'utf8')));
            const en = JSON.parse(fs.readFileSync(path.join(js, 'scenarios', `${id}.text.en.json`), 'utf8'));
            assert.deepEqual(Object.keys(en).sort(), ko.sort(), `${snap.tag}: ${id}'s English words are the English over the Korean, key for key`);
        }
        const inEnglish = frozenPage(id, snap.tag, before, 'en');
        assert.equal(inEnglish.english, english && warText.englishOffered(id), `${snap.tag}: ${id} in English only when kept so and offered so`);
        assert.equal(inEnglish.locals.warEn, inEnglish.english);
        if (inEnglish.english) {
            assert.ok(!HANGUL.test(inEnglish.locals.war.scenario.title), `${snap.tag}: ${id}'s English page has the English scenario`);
            assert.ok(!HANGUL.test(inEnglish.locals.wt('play.cwTabs.button')), `${snap.tag}: and the English page words`);
            assert.equal(inEnglish.locals.war.lang, 'en');
        }
        const again = frozenPage(id, snap.tag, before);
        assert.equal(again.english, false);
        assert.equal(again.locals.war.scenario.title, page.locals.war.scenario.title, `${snap.tag}: the Korean page is unchanged after the English one was drawn`);
        assert.ok(HANGUL.test(again.locals.war.scenario.title));
        assert.equal(frozenPage(id, snap.tag, Date.parse(snap.until)), null, `${snap.tag}: not served once its time is up`);
        assert.ok(!liveFor(id, Date.parse(snap.until)).some(v => v.tag === snap.tag));
    }
}
assert.equal(frozenPage('civil-war', 'no-such-version'), null);
assert.equal(frozenPage('civil-war', ['x']), null);

// A kept scenario's script is built with the words beside it: the English ones for an English build when they are there.
{
    const dir = fs.mkdtempSync(path.join(require('node:os').tmpdir(), 'war-kept-'));
    fs.writeFileSync(path.join(dir, 'x.text.json'), JSON.stringify({ a: '가', b: '나' }));
    assert.deepEqual(warText.building('en', () => warText.scenarioWords('x', dir)), { a: '가', b: '나' }, 'kept without English: Korean in either language');
    fs.writeFileSync(path.join(dir, 'x.text.en.json'), JSON.stringify({ a: 'A', b: '나' }));
    assert.deepEqual(warText.building('en', () => warText.scenarioWords('x', dir)), { a: 'A', b: '나' });
    assert.deepEqual(warText.building('ko', () => warText.scenarioWords('x', dir)), { a: '가', b: '나' });
    assert.deepEqual(warText.scenarioWords('x', dir), { a: '가', b: '나' }, 'outside a build: Korean');
    fs.rmSync(dir, { recursive: true, force: true });
}

for (const id of IDS) {
    const gate = gateOf(id);
    // The gate keeps the visitor's language in the address it sends a save to.
    assert.equal(gate.path, `/games/${id}/`);
    assert.equal(gateOf(id, null, Date.now(), 'en').path, `/en/games/${id}/`);
    assert.equal(gate.rules, WarEngine.RULES);
    assert.equal(gate.on, null);
    assert.ok(isCurrent(id, { rules: gate.rules, edition: gate.edition }));
    assert.ok(!isCurrent(id, { rules: gate.rules, edition: gate.edition - 1 }));
    assert.ok(!isCurrent(id, { rules: gate.rules - 1, edition: gate.edition }));
}

// ── The gate, on a page of its own ──
function visit(gate, save, lang = 'ko') {
    const store = new Map(save ? [[gate.key, JSON.stringify(save)]] : []);
    const out = { went: null, notes: [], store };
    const heading = { after: p => out.notes.push(p.textContent) };
    const sandbox = {
        document: {
            currentScript: { dataset: { gate: JSON.stringify(gate) } }, readyState: 'complete',
            documentElement: { lang },
            querySelector: () => heading, createElement: () => ({}), addEventListener: () => {},
        },
        localStorage: { getItem: k => (store.has(k) ? store.get(k) : null), removeItem: k => store.delete(k) },
        location: { replace: url => { out.went = url; } },
        window: {},
    };
    vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'public/js/war-gate.js'), 'utf8'), sandbox);
    return out;
}
const base = { key: 'k', path: '/games/x/', rules: 16, edition: 5, on: null, until: null };
const kept = [{ tag: 'b', rules: 16, edition: 4, older: false }, { tag: 'a', rules: 16, edition: 3, older: true }];
const save = (rules, edition) => Object.assign({ version: 1, rules, log: [] }, edition ? { edition } : {});

let v = visit(Object.assign({}, base, { kept }), null);
assert.deepEqual([v.went, v.notes.length], [null, 0], 'no save: the running page');
v = visit(Object.assign({}, base, { kept }), save(16, 5));
assert.deepEqual([v.went, v.store.size], [null, 1], 'a save of the running version stays');
v = visit(Object.assign({}, base, { kept }), save(16, 4));
assert.equal(v.went, '/games/x/?v=b', 'a save of a kept version goes to it');
v = visit(Object.assign({}, base, { kept }), save(16, 3));
assert.equal(v.went, '/games/x/?v=a');
v = visit(Object.assign({}, base, { kept }), save(9));
assert.equal(v.went, '/games/x/?v=a', 'an older save goes to the version that plays the older ones');
v = visit(Object.assign({}, base, { kept: [kept[0]] }), save(16, 3));
assert.deepEqual([v.went, v.store.size, v.notes.length], [null, 0, 1], 'a save no version plays is dropped, with a line');
v = visit(Object.assign({}, base, { kept: [] }), save(16, 6));
assert.deepEqual([v.went, v.store.size], [null, 0], 'a save from a later version than the page is dropped too');

const onB = Object.assign({}, base, { kept, on: 'b', until: '2026-12-11T00:00:00.000Z' });
v = visit(onB, save(16, 4));
assert.deepEqual([v.went, v.notes.length], [null, 1], 'a kept version plays its own save and says until when');
assert.equal(visit(onB, null).went, '/games/x/', 'a kept version without a save: the running page');
assert.equal(visit(onB, save(16, 5)).went, '/games/x/', 'the running version\'s save leaves a kept page');
assert.equal(visit(onB, save(16, 3)).went, '/games/x/', 'another version\'s save leaves it too (the running page sends it on)');
assert.equal(visit(Object.assign({}, onB, { on: 'gone' }), save(16, 4)).went, '/games/x/');

// ── The gate's lines in English, and the /en/ address ──
{
    const en = { key: 'k', path: '/en/games/x/', rules: 16, edition: 5, on: null, until: null };
    const keptEn = [{ tag: 'b', rules: 16, edition: 4, older: false }];
    const saveOf = (rules, edition) => ({ version: 1, rules, edition, log: [] });
    let e = visit(Object.assign({}, en, { kept: keptEn }), saveOf(16, 4), 'en');
    assert.equal(e.went, '/en/games/x/?v=b', 'a save of a kept version goes to its English page');
    e = visit(Object.assign({}, en, { kept: [] }), saveOf(16, 3), 'en');
    assert.equal(e.notes.length, 1);
    assert.ok(!HANGUL.test(e.notes[0]) && /earlier version/.test(e.notes[0]), 'the dropped save is told in English');
    e = visit(Object.assign({}, en, { kept: keptEn, on: 'b', until: '2026-12-11T00:00:00.000Z' }), saveOf(16, 4), 'en');
    assert.ok(!HANGUL.test(e.notes[0]) && /December/.test(e.notes[0]), 'and until when the kept version is played');
    e = visit(Object.assign({}, en, { kept: [] }), saveOf(16, 3));
    assert.ok(HANGUL.test(e.notes[0]), 'the Korean page says it in Korean');
}

console.log(`war-frozen: ${manifest.snapshots.length} kept version(s), the gate sends each save to its version`);
