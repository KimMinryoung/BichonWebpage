#!/usr/bin/env node
// Golden master of 「조국 전선」's rules (public/js/war/scenarios/
// great-patriotic-war.js): decision logs of whole wars, recorded by bots on
// the running version of the game (RULES and the scenario's edition, kept
// with each war), replayed order by order with a hash of what the rules
// decide after each one (numbers and ids, no wording: tests/lib/war-golden.js). A refactoring of the
// engine, the battle or the scenario must leave every hash as it was. A
// change meant to alter what a save replays to raises RULES or the
// edition: keep the version before it (node scripts/war-freeze.js) and
// record anew (--write).
//
//   node tests/unit/war-golden-gpw.js           replay and compare
//   node tests/unit/war-golden-gpw.js --write   record the running version anew (every bot),
//                                               replacing the recording
//   node tests/unit/war-golden-gpw.js --view=<war>:<order>   what is hashed there, to diff
// @group game
const path = require('node:path');
const B = require('../../public/js/war/battle.js');
const D = require('../../public/js/war/scenarios/great-patriotic-war.js');
const G = require('../../public/js/war/engine.js').create(D);
const Golden = require('../lib/war-golden');
const { rng } = Golden;
const able = (s, rand) => Golden.able(G, s, rand);

// ── Recording: bots that play many different wars ──

// The rehearsal's able plan (tests/unit/great-patriotic-war.js), its
// fork and incidents answered by pick; wild: orders at random first, many
// of them refused (they must stay refused).
function plan(s, pick, rand, wild) {
    const t = G.turnData(s);
    const fronts = G.activeFronts(s);
    if (wild) {
        const any = list => list[Math.floor(rand() * list.length)];
        for (let i = 0, n = 3 + Math.floor(rand() * 10); i < n; i++) {
            const k = rand();
            if (k < 0.15) G.act(s, 'choose', any(t.choice.options).id);
            else if (k < 0.4) G.act(s, 'play', any(t.cards), any(fronts));
            else if (k < 0.5) G.act(s, 'unplay', any(t.cards));
            else if (k < 0.6) G.act(s, 'commissar', any(fronts), rand() < 0.7);
            else G.act(s, 'alloc', any(fronts), Math.floor(rand() * 7));
        }
    }
    G.act(s, 'choose', pick(t.choice));
    for (const inc of G.incidentsOf(s)) G.act(s, 'respond', pick(inc));
    if (wild) return;
    const threats = G.threatsOf(s);
    const heavy = fronts.slice().sort((a, b) => threats[b].pressure - threats[a].pressure);
    for (const c of t.cards) {
        const card = D.cards[c];
        if (card.target === 'front') G.act(s, 'play', c, (card.historyAt && card.historyAt[t.id]) || heavy[0]);
        else G.act(s, 'play', c);
    }
    heavy.forEach(f => G.act(s, 'alloc', f, 0));
    heavy.slice(0, s.plan.commissars).forEach(f => { if (G.free(s) > 0) G.act(s, 'alloc', f, 1); G.act(s, 'commissar', f, true); });
    while (G.free(s) > 0) {
        const fc = G.forecast(s).fronts;
        const f = heavy.slice().sort((a, b) => fc[a].margin - fc[b].margin)[0];
        if (!G.act(s, 'alloc', f, s.plan.alloc[f] + 1)) break;
    }
}

// A battle by orders drawn among those allowed: blows where they can be
// struck, marches that lean to the goals (or the nearest enemy), feats,
// sorties and cover now and then, a march taken back.
function fight(s, rand, maxOrders = 600) {
    const b = s.battle;
    const near = (t, at) => Math.abs(t.r - at[0]) + Math.abs(t.c - at[1]);
    for (let orders = 0; s.phase === 'battle' && s.battle === b && !b.result && orders < maxOrders; orders++) {
        const mine = b.units.filter(u => B.isPlayer(b, u) && u.hp > 0 && !u.acted);
        for (const w of b.wings || []) {
            if (B.wingBlock(b, w) || rand() > 0.5) continue;
            const ts = B.wingTargets(b, w);
            if (w.kind === 'strike') G.act(s, 'b:sortie', w.id, ts[Math.floor(rand() * ts.length)].id);
            else G.act(s, 'b:cover', w.id);
        }
        if (!mine.length || rand() < 0.03) { G.act(s, 'b:end'); continue; }
        const u = mine[Math.floor(rand() * mine.length)];
        const k = rand();
        const ts = B.targets(b, u);
        if (k < 0.1 && u.feat && !B.featBlock(b, u)) {
            const aimed = B.featTargets(b, u);
            G.act(s, 'b:feat', u.id, aimed.length ? aimed[Math.floor(rand() * aimed.length)].id : undefined);
        } else if (ts.length && k < 0.7) {
            const best = ts.map(t => ({ t, p: B.preview(b, u, t) })).sort((x, y) => (y.p.dmg - y.p.counter) - (x.p.dmg - x.p.counter));
            G.act(s, 'b:attack', u.id, (rand() < 0.7 ? best[0] : best[Math.floor(rand() * best.length)]).t.id);
        } else if (B.canMove(b, u)) {
            const reach = B.reachable(b, u);
            if (!reach.length) { G.act(s, 'b:wait', u.id); continue; }
            const foes = b.units.filter(o => B.isEnemy(b, o) && o.hp > 0);
            const goal = (b.def.goals || []).length ? b.def.goals[Math.floor(rand() * b.def.goals.length)].at : foes.length ? [foes[0].r, foes[0].c] : [u.r, u.c];
            reach.sort((a, z) => near(a, goal) - near(z, goal));
            const t = rand() < 0.65 ? reach[0] : reach[Math.floor(rand() * reach.length)];
            G.act(s, 'b:move', u.id, t.r, t.c);
            if (rand() < 0.08) G.act(s, 'b:undo', u.id);
        } else {
            G.act(s, 'b:wait', u.id);
        }
    }
    for (let guard = 0; s.phase === 'battle' && s.battle === b && !b.result && guard < 40; guard++) G.act(s, 'b:end');
}

function playWar({ seed, bot }) {
    const rand = rng(seed);
    const s = G.start();
    const other = t => (t.options.find(o => o.id !== t.history) || t.options[0]).id;
    const pick = bot === 'history' || bot === 'able' ? t => t.history : bot === 'other' ? other : t => (rand() < 0.5 ? t.history : other(t));
    for (let guard = 0; guard < 200 && s.phase !== 'done'; guard++) {
        if (s.phase === 'plan') {
            plan(s, pick, rand, bot === 'wild');
            if (!G.act(s, 'settle')) {
                for (const c of s.plan.cards.slice()) G.act(s, 'unplay', c.id);
                for (const id of G.activeFronts(s)) G.act(s, 'alloc', id, 0);
                if (!G.act(s, 'settle')) break;
            }
        } else if (s.phase === 'battle') {
            // Now and then a season's battle is taken as history won it.
            if (!s.battle.def.final && rand() < 0.2) G.act(s, 'assume');
            else if (bot === 'able' || (bot === 'coin' && rand() < 0.5)) able(s, rand);
            else fight(s, rand);
            if (s.phase === 'battle' && !s.battle.result) break;
        } else if (!G.act(s, 'next')) break;
    }
    return { rules: s.rules, edition: s.edition, log: s.log };
}

// A war that goes the distance: the rehearsal's plan (G.rehearsalPlan)
// after the fork and the incidents are answered by pick, a season's battle
// now and then taken as history won it (assume), the others fought by the
// ordinary player (able) or by orders drawn at random (fight); so wars
// reach the last seasons, their battles and the final one, won or lost.
function playFar({ seed, pick: how, assume }) {
    const rand = rng(seed);
    const s = G.start();
    const other = t => (t.options.find(o => o.id !== t.history) || t.options[0]).id;
    const pick = how === 'history' ? t => t.history : how === 'other' ? other : t => (rand() < 0.5 ? t.history : other(t));
    for (let guard = 0; guard < 300 && s.phase !== 'done'; guard++) {
        if (s.phase === 'plan') {
            G.act(s, 'choose', pick(G.turnData(s).choice));
            for (const inc of G.incidentsOf(s)) G.act(s, 'respond', pick(inc));
            G.rehearsalPlan(s);
            if (!G.act(s, 'settle')) {
                for (const c of s.plan.cards.slice()) G.act(s, 'unplay', c.id);
                for (const id of G.activeFronts(s)) G.act(s, 'alloc', id, 0);
                if (!G.act(s, 'settle')) break;
            }
        } else if (s.phase === 'battle') {
            const b = s.battle;
            const k = rand();
            if (!b.def.final && k < assume) G.act(s, 'assume');
            else if (k < assume + (1 - assume) * 0.8) able(s, rand);
            else fight(s, rand);
            // (An assumed prelude opens the season's own battle: fought next.)
            if (s.phase === 'battle' && s.battle === b && !b.result) break;
        } else if (!G.act(s, 'next')) break;
    }
    return { rules: s.rules, edition: s.edition, log: s.log };
}

// The recording: wars of the running version, played by every bot.
function record() {
    const wars = [];
    const add = (name, w) => wars.push(Object.assign({ name }, w));
    for (const bot of ['history', 'other']) add(bot, playWar({ seed: 7, bot }));
    for (let i = 1; i <= 14; i++) add(`coin #${i}`, playWar({ seed: 100 + i, bot: 'coin' }));
    for (let i = 1; i <= 8; i++) add(`wild #${i}`, playWar({ seed: 500 + i, bot: 'wild' }));
    for (let i = 1; i <= 10; i++) add(`able #${i}`, playWar({ seed: 900 + i, bot: 'able' }));
    // To the last season: every board fought, the final one won and lost.
    for (const [how, assume, i] of [['coin', 0.7, 2], ['coin', 0.4, 2], ['history', 0.6, 6], ['coin', 0.4, 3]]) add(`far ${how} #${i}`, playFar({ seed: 300 + i, pick: how, assume }));
    return wars;
}

Golden.run({ G, D, record, self: __filename, fixture: path.join(__dirname, '..', 'fixtures', 'great-patriotic-war-golden.json') });
