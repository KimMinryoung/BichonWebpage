#!/usr/bin/env node
// Named leaders (engine.js personOf, the scenario's leaders.people): 「조국
// 전선」's Stavka representatives from edition 13 — who serves when, what
// each does on his front, Mekhlis's pinned seat — and that older editions
// keep the nameless token. Also the plan's 「결과 그대로」 step (stepOf):
// a division it spares must leave the front's result as it is even when the
// leader goes with the last one (2026-12-03 bug).
// @group game
const assert = require('node:assert/strict');
const Engine = require('../../public/js/war/engine.js');
const B = require('../../public/js/war/battle.js');
const D = require('../../public/js/war/scenarios/great-patriotic-war.js');
const CW = require('../../public/js/war/scenarios/civil-war.js');

const G = Engine.create(D);

// A war played as history chose (the rehearsal's plan, battles assumed)
// up to the plan of the season named, its fork and incidents answered.
function at(turnId, edition = G.EDITION, g = G) {
    const s = g.start(g.RULES, edition);
    for (let guard = 0; guard < 80; guard++) {
        if (s.phase === 'battle') { assert.ok(g.act(s, 'assume')); continue; }
        if (s.phase === 'review') { assert.ok(g.act(s, 'next')); continue; }
        const t = g.turnData(s);
        g.act(s, 'choose', t.choice.history);
        for (const inc of g.incidentsOf(s)) g.act(s, 'respond', inc.history);
        if (t.id === turnId) return s;
        g.rehearsalPlan(s);
        assert.ok(g.act(s, 'settle'), `${t.id}: settle`);
    }
    throw new Error(`${turnId} not reached`);
}
const seat = (s, front, n = 3) => { G.act(s, 'alloc', front, Math.max(s.plan.alloc[front], n)); };
const bonus = (s, front, label) => (G.forecast(s).fronts[front].bonuses.find(b => b.label === label) || {}).v;

// ── Every season has a named man for every seat (no nameless fill in 판 13) ──
for (const t of D.turns) {
    const s = { edition: 13, rules: G.RULES, turn: D.turns.indexOf(t), flags: {}, stats: {} };
    const people = Object.keys(D.leaders.people).filter(id => D.leaders.people[id].turns.includes(t.id));
    assert.ok(people.length >= t.commissars, `${t.id}: ${people.length} people for ${t.commissars} seats`);
    assert.ok(s);
}

// ── Older editions keep the nameless token ──
{
    const s = at('stalingrad', 12);
    assert.deepEqual(G.peopleOf(s), []);
    seat(s, 'south');
    assert.ok(G.act(s, 'commissar', 'south', true));
    assert.equal(s.plan.commissar.south, true);
    assert.equal(bonus(s, 'south', D.texts.leader), D.leaders.strength);
}

// ── Mekhlis: pinned on the Crimea's front while it fights, else placed and movable, never recalled ──
{
    const s = at('blau');
    assert.equal(s.plan.commissar.caucasus, 'lev-mekhlis', 'Kerch: the Caucasus front');
    assert.equal(G.act(s, 'commissar', 'caucasus', false), false, 'not recalled');
    assert.equal(G.act(s, 'commissar', 'south', 'lev-mekhlis'), false, 'not moved off his front');
    assert.equal(G.act(s, 'commissar', 'caucasus', 'zhukov'), false, 'not replaced');
    assert.equal(G.act(s, 'commissar', 'south', 'zhukov'), false, 'his is the season\'s one seat');
    G.act(s, 'alloc', 'caucasus', 0);
    assert.equal(s.plan.commissar.caucasus, 'lev-mekhlis', 'stays when the last army leaves');
    assert.equal(bonus(s, 'caucasus', '레프 메흘리스'), 1.5);

    const g = at('general');
    assert.ok(!('caucasus' in g.plan.commissar), 'no Crimean front this season');
    const where = G.seatOf(g, 'lev-mekhlis');
    assert.ok(where, 'he takes a seat anyway');
    const other = G.activeFronts(g).find(f => f !== where);
    assert.ok(G.act(g, 'commissar', other, 'lev-mekhlis'), 'the player picks the front');
    assert.equal(G.seatOf(g, 'lev-mekhlis'), other);
    assert.equal(G.act(g, 'commissar', other, false), false);
}

// ── Mekhlis: a fight lost on his front costs the staff 5 ──
{
    const run = lose => {
        const s = at('blau');
        G.rehearsalPlan(s);
        if (lose) { G.act(s, 'alloc', 'caucasus', 0); assert.ok(G.forecast(s).fronts.caucasus.margin < -D.outcome.slack); }
        assert.ok(G.act(s, 'settle'));
        while (s.phase === 'battle') G.act(s, 'assume');
        return s.records[s.records.length - 1].ledger.items.some(i => i.label === '메흘리스의 고발' && i.d.staff === -5);
    };
    assert.equal(run(true), true, 'lost: the staff pays');
}

// ── Zhukov +3 at 인력 −2; Voroshilov +2 at Leningrad, +0.5 elsewhere ──
{
    const s = at('typhoon');
    for (const f of G.activeFronts(s)) seat(s, f, 2);
    assert.ok(G.act(s, 'commissar', 'west', 'zhukov'));
    assert.equal(bonus(s, 'west', '게오르기 주코프'), 3);
    assert.ok(G.act(s, 'commissar', 'north', 'voroshilov'), 'the one seat moves to whoever is sent');
    assert.equal(G.seatOf(s, 'zhukov'), null);
    assert.equal(bonus(s, 'north', '클리멘트 보로실로프'), 2);
    assert.ok(G.act(s, 'commissar', 'south', 'voroshilov'));
    assert.equal(bonus(s, 'south', '클리멘트 보로실로프'), 0.5);
    assert.ok(G.act(s, 'commissar', 'west', 'zhukov'));
    G.act(s, 'settle');
    while (s.phase === 'battle') G.act(s, 'assume');
    assert.ok(s.records[s.records.length - 1].ledger.items.some(i => i.label === '게오르기 주코프' && i.d.manpower === -2));
}

// ── Vasilevsky takes the enemy commander's rule off his front ──
{
    const s = at('stalingrad');
    seat(s, 'south');
    const th = G.threatsOf(s).south;
    assert.equal(G.leadOf(s, th).who[1], 'friedrich-paulus');
    assert.ok(G.fxOf(s, 'south', th));
    assert.ok(G.act(s, 'commissar', 'south', 'vasilevsky'));
    const off = G.threatsOf(s).south;
    assert.equal(off.unled, 'paulus');
    assert.equal(G.leadOf(s, off), null);
    assert.equal(G.fxOf(s, 'south', off), null);
    assert.ok(G.traitsOn(s, 'south', off).every(t => t.name !== D.commanders.paulus.trait.name), 'his rule is gone, his army has none in its place');
    assert.equal(G.forecast(s).fronts.south.fx, undefined);
}

// ── Timoshenko: a fight lost there loses a city fewer ──
{
    const s = at('barbarossa');
    seat(s, 'west', 1);
    assert.ok(G.act(s, 'commissar', 'west', 'timoshenko'));
    const f = G.forecast(s).fronts.west;
    assert.equal(f.cushion, 1);
    const plain = G.outcomeBands('west', s.lines.west, s.turn, f.pressure, s.plan.choice, G.capBattle(s, 'west'), s.rules, f.fx);
    const eased = G.outcomeBands('west', s.lines.west, s.turn, f.pressure, s.plan.choice, G.capBattle(s, 'west'), s.rules, f.fx, 1);
    assert.equal(Math.min(...eased.map(b => b.change)), Math.min(0, Math.min(...plain.map(b => b.change)) + 1), 'the worst band loses one city fewer');
}

// ── Voronov: the battle's artillery attacks +1; Novikov: the air army +2 more ──
{
    const s = at('stalingrad');
    seat(s, 'south');
    assert.ok(G.act(s, 'commissar', 'south', 'nikolai-voronov'));
    const m = G.musterOf(s);
    assert.deepEqual(m.muster.arms, { art: 1 });
    const def = D.battles.stalingrad;
    const plain = B.start(def, s.flags, Object.assign({}, m.muster, { arms: undefined }), { rules: s.rules, edition: s.edition });
    const armed = B.start(def, s.flags, m.muster, { rules: s.rules, edition: s.edition });
    const guns = armed.units.filter(u => u.side === 'red' && u.kind === 'art');
    assert.ok(guns.length, 'the board has red guns');
    for (const u of guns) assert.equal(u.atk, plain.units.find(x => x.id === u.id).atk + 1);
    for (const u of armed.units.filter(x => x.kind !== 'art')) assert.equal(u.atk, plain.units.find(x => x.id === u.id).atk);

    const n = at('kursk');
    seat(n, 'southwest');
    assert.ok(G.act(n, 'commissar', 'southwest', 'alexander-novikov'));
    assert.equal(bonus(n, 'southwest', '알렉산드르 노비코프'), 1);
    assert.ok(G.act(n, 'play', 'airarmy', 'southwest'));
    assert.equal(bonus(n, 'southwest', '알렉산드르 노비코프'), 3);
}

// ── A save of 판 13 replays its leaders ──
{
    const s = at('kursk');
    G.rehearsalPlan(s);
    const again = G.restore(G.serialize(s));
    assert.deepEqual(again.plan.commissar, s.plan.commissar);
}

// ── 「붉은 전선」 판 10: the commissars by name, a nameless one where no one fits ──
{
    const C = Engine.create(CW);
    const seats = { czech: 1, kazan: 2, perekop: 3 };
    for (const t of CW.turns) {
        const people = Object.keys(CW.leaders.people).filter(id => CW.leaders.people[id].turns.includes(t.id));
        for (const id of people) assert.ok(CW.portraits[id], `${id}: a portrait`);
        if (seats[t.id] === undefined) assert.ok(people.length >= t.commissars, `${t.id}: ${people.length} for ${t.commissars}`);
    }
    const s = at('kazan', 10, C);
    assert.deepEqual(C.peopleOf(s), ['smilga']);
    assert.equal(C.namelessSeats(s), 1, 'Kazan: Smilga and a nameless commissar');
    const old = at('kazan', 9, C);
    assert.deepEqual(C.peopleOf(old), []);
    // Smilga: the battle's lead units defend one more.
    const front = CW.battles.kazan.front;
    C.act(s, 'alloc', front, Math.max(2, s.plan.alloc[front]));
    assert.ok(C.act(s, 'commissar', front, 'smilga'));
    const m = C.musterOf(s);
    assert.equal(m.muster.steady, 1);
    const lead = CW.battles.kazan.units.find(u => u.lead && u.side === 'red');
    const with1 = B.start(CW.battles.kazan, s.flags, Object.assign({}, m.muster, { steady: undefined }), { rules: s.rules, edition: 10 });
    const with2 = B.start(CW.battles.kazan, s.flags, m.muster, { rules: s.rules, edition: 10 });
    const u1 = with1.units.find(u => u.id === lead.id), u2 = with2.units.find(u => u.id === lead.id);
    assert.ok(u1 && u2, 'the lead unit takes the field');
    assert.equal(u2.def, u1.def + 1);
    // Stalin's cost and Ordzhonikidze's south.
    const t = at('orel', 10, C);
    for (const f of C.activeFronts(t)) C.act(t, 'alloc', f, Math.max(2, t.plan.alloc[f]));
    C.activeFronts(t).forEach(f => C.act(t, 'commissar', f, false));
    assert.ok(C.act(t, 'commissar', 'south', 'ordzhonikidze'));
    assert.equal(C.forecast(t).fronts.south.bonuses.find(b => b.kind === 'commissar').v, 2);
}

// ── 「결과 그대로」 is always true: the spare taken, the result is the same ──
// (Before 2026-12-03 the step was tried with the divisions alone, but the
// order also recalls the leader with the last one: the button cut a front's
// strength by the leader's and moved its result.)
for (const [scenario, ids] of [[D, ['barbarossa', 'typhoon', 'stalingrad', 'kursk', 'bagration']], [CW, null]]) {
    const g = scenario === D ? G : Engine.create(CW);
    const turns = ids || g.calendar(g.start()).map(i => scenario.turns[i].id);
    let caught = 0;
    for (const id of turns) {
        for (const ed of scenario === D ? [12, 13] : [g.EDITION]) {
            const s = at(id, ed, g);
            g.rehearsalPlan(s);
            // Each front with its leader and one division: the naive step would spare it.
            for (const f of g.activeFronts(s)) {
                if (!s.plan.commissar[f]) continue;
                const rank = r => [r.change, r.momentum || 0, r.pursuit || 0].join();
                const now = rank(g.forecast(s).fronts[f]);
                const n = s.plan.alloc[f];
                // The old way: the divisions alone, the leader left in place.
                s.plan.alloc[f] = 0;
                const naive = rank(g.forecast(s).fronts[f]);
                s.plan.alloc[f] = n;
                const step = g.stepOf(s, f);
                const t = JSON.parse(g.serialize(s));
                const s2 = g.restore(t);
                assert.ok(g.act(s2, 'alloc', f, n - step.spare) || step.spare === 0);
                assert.equal(rank(g.forecast(s2).fronts[f]), now, `${scenario.id} ${id} ${f}: −${step.spare} keeps the result`);
                if (naive === now && step.spare < n) caught++;
            }
        }
    }
    assert.ok(caught > 0, `${scenario.id}: a front whose last division takes its leader along is found and not spared`);
}

console.log('war-leaders: named leaders, the pinned seat, the spare step');
