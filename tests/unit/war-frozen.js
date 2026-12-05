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
        assert.equal(frozenPage(id, snap.tag, Date.parse(snap.until)), null, `${snap.tag}: not served once its time is up`);
        assert.ok(!liveFor(id, Date.parse(snap.until)).some(v => v.tag === snap.tag));
    }
}
assert.equal(frozenPage('civil-war', 'no-such-version'), null);
assert.equal(frozenPage('civil-war', ['x']), null);

for (const id of IDS) {
    const gate = gateOf(id);
    assert.equal(gate.rules, WarEngine.RULES);
    assert.equal(gate.on, null);
    assert.ok(isCurrent(id, { rules: gate.rules, edition: gate.edition }));
    assert.ok(!isCurrent(id, { rules: gate.rules, edition: gate.edition - 1 }));
    assert.ok(!isCurrent(id, { rules: gate.rules - 1, edition: gate.edition }));
}

// ── The gate, on a page of its own ──
function visit(gate, save) {
    const store = new Map(save ? [[gate.key, JSON.stringify(save)]] : []);
    const out = { went: null, notes: [], store };
    const heading = { after: p => out.notes.push(p.textContent) };
    const sandbox = {
        document: {
            currentScript: { dataset: { gate: JSON.stringify(gate) } }, readyState: 'complete',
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

console.log(`war-frozen: ${manifest.snapshots.length} kept version(s), the gate sends each save to its version`);
