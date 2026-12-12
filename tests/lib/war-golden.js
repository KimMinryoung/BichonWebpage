// The golden masters' common part (tests/unit/war-golden.js, war-golden-gpw.js;
// dev_docs/war-engine.md 7절): the view of a war that is hashed after every
// order, the replay, the recording's file and the command line. Each test
// brings its scenario and the bots that record its wars.
'use strict';
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');

// A seeded generator (mulberry32), so a recording is repeatable.
function rng(seed) {
    let a = seed >>> 0;
    return () => {
        a = (a + 0x6d2b79f5) >>> 0;
        let t = a;
        t = Math.imul(t ^ (t >>> 15), t | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

// The stable shape: keys sorted, numbers rounded, and no words. The games'
// words are data (data/war/, live as soon as saved) and no rule: a string
// in Korean is left out wherever it stands, so a recording outlives every
// change of wording. Ids are Latin and stay. A person's name is the people
// dictionary's, which the server does not have when a scenario is built: it
// stands there as ⟨id⟩ (scenarios/<id>.js nameOf), a word all the same.
const WORDS = /[ᄀ-ᇿ㄰-㆏가-힣⟨]/;
const worded = v => typeof v === 'string' && WORDS.test(v);
const r3 = v => (typeof v === 'number' ? Math.round(v * 1000) / 1000 : v);
function stable(v) {
    if (Array.isArray(v)) return v.filter(x => !worded(x)).map(stable);
    if (v && typeof v === 'object') return Object.fromEntries(Object.keys(v).sort().filter(k => !worded(v[k])).map(k => [k, stable(v[k])]));
    return r3(v);
}
const hash = v => crypto.createHash('sha1').update(JSON.stringify(v)).digest('hex').slice(0, 16);

function battleView(b) {
    if (!b) return null;
    return {
        id: b.def.id, turn: b.turn, result: b.result, turned: b.turned, wear: b.wear, reserve: b.reserve,
        feats: b.feats, fortBlows: b.fortBlows, captured: b.captured, held: Boolean(b.held), events: b.events,
        cover: Boolean(b.cover), creep: b.creep || null,
        wings: (b.wings || []).map(w => ({ id: w.id, hp: w.hp, flown: Boolean(w.flown) })),
        units: b.units.map(u => ({
            id: u.id, side: u.side, r: u.r, c: u.c, hp: u.hp, maxHp: u.maxHp, atk: u.atk, def: u.def, mv: u.mv,
            moved: Boolean(u.moved), acted: Boolean(u.acted), yielded: Boolean(u.yielded), struck: Boolean(u.struck),
            pinned: u.pinned === undefined ? null : u.pinned, feat: u.feat ? u.feat.id : null,
        })),
    };
}

// What the rules decide (and the screen reads) of a war: the same for every scenario.
function viewOf(G, D, s) {
    const out = {
        turn: s.turn, phase: s.phase, lines: s.lines, stats: s.stats, food: s.food, flags: s.flags,
        momentum: s.momentum, pursuit: s.pursuit, captured: s.captured, deserted: s.deserted, unrest: s.unrest,
        fallen: s.fallen, used: s.used, lastAlloc: s.lastAlloc,
        records: s.records, battles: s.battles, outcome: s.outcome, battle: battleView(s.battle),
    };
    if (s.phase === 'plan') {
        const p = s.plan;
        out.plan = { divisions: p.divisions, command: p.command, commissars: p.commissars, sources: p.sources, alloc: p.alloc, commissar: p.commissar, cards: p.cards, choice: p.choice, responses: p.responses };
        const fc = G.forecast(s);
        out.forecast = fc;
        out.bands = Object.fromEntries(Object.entries(fc.fronts).map(([id, f]) => [id, G.outcomeBands(id, s.lines[id], s.turn, f.pressure, s.plan.choice, G.capBattle(s, id), f.fx, f.cushion)]));
        const m = G.musterOf(s, fc);
        out.muster = m ? { muster: m.muster, units: m.units.map(({ id, kind, need, card, joins, at }) => ({ id, kind, need, card, joins, at })), strength: m.strength } : null;
        out.offered = Object.keys(D.cards).filter(id => G.cardOffered(s, id));
        out.canSettle = G.canSettle(s);
        out.threats = G.threatsOf(s);
    }
    return stable(out);
}

// A battle as the measuring bot's ordinary player fights it (scripts/
// war-balance.js; needed for a recording only), so wars reach the late boards.
function able(G, s, rand) {
    const Balance = require('../../scripts/war-balance.js');
    Balance.reseed(Math.floor(rand() * 1e6) + 1);
    const b = s.battle;
    for (const order of Balance.ordinaryBattle(b).orders || []) if (s.battle !== b || b.result || !G.act(s, 'b:' + order[0], ...order.slice(1))) break;
    for (let guard = 0; s.phase === 'battle' && s.battle === b && !b.result && guard < 40; guard++) G.act(s, 'b:end');
}

// The test's command line. `record()` plays the wars: [{ name, rules, edition, log }].
//   (none)                  replay the recording and compare
//   --write                 record the running version anew, replacing the recording
//   --view=<war>:<order>    print what is hashed after that order of that war (the
//                           order's number as a failure names it), to compare by
//                           diff with the same on another revision
function run({ G, D, fixture, self, record, argv = process.argv.slice(2) }) {
    const view = s => viewOf(G, D, s);
    const file = path.relative(process.cwd(), self);
    // Replays a war order by order: the hash after each, and of its save restored.
    const replay = (w, upTo = Infinity) => {
        const s = G.start();
        const steps = [];
        for (const entry of w.log.slice(0, upTo === Infinity ? undefined : upTo + 1)) steps.push(G.act(s, ...entry) ? hash(view(s)) : 'refused');
        if (upTo >= w.log.length) {
            const back = G.restore(G.serialize(s));
            steps.push(back ? hash(view(back)) : 'unrestorable');
            return { steps, state: back || s };
        }
        return { steps, state: s };
    };
    if (argv.includes('--write')) {
        const wars = record().map(w => Object.assign(w, { steps: replay(w).steps }));
        fs.mkdirSync(path.dirname(fixture), { recursive: true });
        fs.writeFileSync(fixture, JSON.stringify({ wars }) + '\n');
        const orders = wars.reduce((a, w) => a + w.log.length, 0);
        const battles = wars.reduce((a, w) => a + w.log.filter(e => e[0].startsWith('b:')).length, 0);
        console.log(`recorded ${wars.length} wars of rules ${G.RULES} edition ${G.EDITION}, ${orders} orders (${battles} battle orders)`);
        return;
    }
    const { wars } = JSON.parse(fs.readFileSync(fixture, 'utf8'));
    assert.ok(wars.length, 'no recording: run with --write');
    const show = argv.find(a => a.startsWith('--view='));
    if (show) {
        const at = show.lastIndexOf(':');
        const w = wars.find(x => x.name === show.slice('--view='.length, at));
        assert.ok(w, `no war of that name; there are: ${wars.map(x => x.name).join(', ')}`);
        console.log(JSON.stringify(view(replay(w, Number(show.slice(at + 1))).state), null, 1));
        return;
    }
    // A recording of another version replays on that version alone.
    const other = wars.find(w => w.rules !== G.RULES || w.edition !== G.EDITION);
    if (other) {
        assert.fail(`${other.name} was recorded on rules ${other.rules} edition ${other.edition}, the game is rules ${G.RULES} edition ${G.EDITION}: `
            + `keep the version it was recorded on (node scripts/war-freeze.js) and record anew (node ${file} --write)`);
    }
    for (const w of wars) {
        const { steps } = replay(w);
        for (let i = 0; i < w.steps.length; i++) {
            if (steps[i] === w.steps[i]) continue;
            assert.fail(`${w.name}: order ${i} ${JSON.stringify(w.log[i] || 'restore')} differs (${steps[i]} ≠ ${w.steps[i]}). `
                + `To see what: node ${file} --view="${w.name}:${i}" here and on the revision of the recording, and diff the two.`);
        }
    }
    console.log(`${path.basename(self, '.js')}: ${wars.length} wars replay as recorded`);
}

module.exports = { rng, able, run, viewOf, stable };
