#!/usr/bin/env node
// Rules of 「붉은 전선 1918–1920」 (public/js/war/ on scenarios/civil-war.js):
// a war played as history played it ends where history did, the save
// replays, the policies, cards, incidents and traits move what they say,
// the orders the rules refuse are refused, and every battle can be played
// to its end. (Balance is measured by scripts/war-balance.js, not here.)
// @group game
const assert = require('node:assert/strict');
const D = require('../../public/js/war/scenarios/civil-war.js');
const Engine = require('../../public/js/war/engine.js');
const B = require('../../public/js/war/battle.js');
const A = require('../../public/js/war/art.js').create(D);
const { checkScenario } = require('../lib/war-scenario-check');

const G = Engine.create(D);
const PRIORITY = ['south', 'northwest', 'east', 'volga', 'crimea', 'west', 'southwest', 'north'];

// The player reads the plain words (ui.words), never the rules' own.
assert.deepEqual(JSON.stringify(D).match(/압력|전투력/g), null, 'player text says 적의 힘·우리 힘');
assert.ok(D.ui.words && D.ui.words.strength && D.ui.words.pressure);

// The scenario's data: every id it names exists, every season fits the
// fronts, every railway joins Moscow's network, every speaker has a
// portrait and every board can be fought on (tests/lib/war-scenario-check.js).
assert.deepEqual(checkScenario(D), []);

// A competent plan: the train to the heaviest front, commissars by
// priority, then each division to the front furthest short of its pressure.
function plan(s, { requisition = false } = {}) {
    const t = G.turnData(s);
    const threats = G.threatsOf(s);
    const fronts = G.activeFronts(s).sort((a, b) => PRIORITY.indexOf(a) - PRIORITY.indexOf(b));
    const heaviest = fronts.slice().sort((a, b) => threats[b].pressure - threats[a].pressure)[0];
    for (const inc of G.incidentsOf(s)) if (!G.responseOf(s, inc)) assert.ok(G.act(s, 'respond', inc.history));
    if (t.cards.includes('train')) assert.ok(G.act(s, 'play', 'train', heaviest));
    if (requisition) assert.ok(G.act(s, 'play', 'requisition'));
    // The 1st Cavalry Army where history had it: the South-Western Front in 1920's summer, then Crimea.
    const cavalryAt = D.cards.konarmia.historyAt[t.id];
    if (cavalryAt && G.canPlay(s, 'konarmia', cavalryAt)) assert.ok(G.act(s, 'play', 'konarmia', cavalryAt));
    // An amnesty only while the party can bear it (command stays at 3).
    for (const id of ['amnesty', 'partyWeek', 'cavalry', 'propaganda']) {
        if (!t.cards.includes(id)) continue;
        if (s.stats.cohesion + G.cardStat(s, D.cards[id], id, 'cohesion') < 40) continue;
        G.act(s, 'play', id);
    }
    // The whole army laid out again; a division first to each front a leader goes to.
    fronts.forEach(f => assert.ok(G.act(s, 'alloc', f, 0)));
    fronts.slice(0, s.plan.commissars).forEach(f => { if (G.free(s) > 0) assert.ok(G.act(s, 'alloc', f, 1)); assert.ok(G.act(s, 'commissar', f, true)); });
    while (G.free(s) > 0) {
        const fc = G.forecast(s).fronts;
        const f = fronts.slice().sort((a, b) => fc[a].margin - fc[b].margin)[0];
        assert.ok(G.act(s, 'alloc', f, s.plan.alloc[f] + 1));
    }
}

// Sends the season; a season's battle goes as history went: taken as
// history took it (the engine's 'assume'), or Warsaw, which history lost
// and which opens the city when won, given up.
function send(s) {
    if (!G.act(s, 'settle')) return false;
    if (s.phase === 'battle' && s.battle.def.id === 'warsaw') while (s.phase === 'battle') assert.ok(G.act(s, 'b:end'));
    else if (s.phase === 'battle' && !s.battle.def.final) assert.ok(G.act(s, 'assume'));
    return true;
}
const answer = s => { for (const inc of G.incidentsOf(s)) if (!G.responseOf(s, inc)) assert.ok(G.act(s, 'respond', inc.history)); };
const historical = t => t.choice.history;
// Empties a plan that opened with last season's placements.
const clear = s => G.activeFronts(s).forEach(f => assert.ok(G.act(s, 'alloc', f, 0)));
// Plays the seasons as history did until the named one opens.
function until(s, id, pick = historical) {
    while (G.turnData(s).id !== id) {
        assert.ok(G.act(s, 'choose', pick(G.turnData(s))));
        answer(s); plan(s);
        assert.ok(send(s));
        assert.ok(G.act(s, 'next'));
    }
    return s;
}
// A whole war to the final battle.
function campaign(pick = historical, answerOf = inc => inc.history) {
    const s = G.start();
    while (s.phase === 'plan') {
        assert.ok(G.act(s, 'choose', pick(G.turnData(s))));
        for (const inc of G.incidentsOf(s)) assert.ok(G.act(s, 'respond', answerOf(inc)));
        plan(s);
        assert.ok(send(s));
        if (s.phase === 'review') assert.ok(G.act(s, 'next'));
    }
    return s;
}

// ── The campaign ──

// Every front a season asks divisions for must answer to them: from the
// historical line, an empty front and a crowded one end differently.
for (const [t, turn] of D.turns.entries()) {
    for (const [id, threat] of Object.entries(turn.threats)) {
        const s = G.start();
        s.turn = t;
        s.lines[id] = G.prevOf(t) < 0 ? D.startLines[id] : D.fronts[id].history[G.prevOf(t)];
        s.plan.choice = null;
        const outcomes = new Set([0, 20].map(strength => {
            const r = G.outcomeOf(s, id, strength - threat.pressure);
            return r.change + '/' + r.overflow;
        }));
        assert.ok(outcomes.size > 1, `${turn.id} ${id}: divisions change nothing`);
    }
}
assert.deepEqual(G.calendar(G.start()).map(i => D.turns[i].id), D.turns.map(t => t.id), 'every season is played');

// A leader goes only to a front with divisions, and comes back when its last division leaves.
{
    const s = G.start();
    clear(s);
    const [a] = G.activeFronts(s);
    assert.equal(G.act(s, 'commissar', a, true), false, 'no leader on an empty front');
    assert.ok(G.act(s, 'alloc', a, 1));
    assert.ok(G.act(s, 'commissar', a, true));
    assert.ok(G.act(s, 'alloc', a, 0));
    assert.equal(s.plan.commissar[a], false, 'the last division takes its leader along');
}

// Played as history played it, the war follows history to Perekop.
const hist = campaign();
assert.equal(hist.phase, 'battle');
assert.equal(hist.battle.def.id, 'perekop');
assert.equal(hist.records.length, G.calendar(hist).length);
for (const r of hist.records) {
    for (const [id, f] of Object.entries(r.fronts)) assert.equal(f.after, f.history, `${D.turns[r.turn].id} ${id}`);
}
assert.ok(hist.stats.peasants < 60, 'requisition costs the countryside');
// Arkhangelsk taken in the winter of 1920 pays once: the stores and the Northern Army's men.
{
    const winter = hist.records.find(r => D.turns[r.turn].id === 'counter');
    const prize = winter.spoils.find(x => x.prize);
    assert.ok(prize && prize.front === 'north' && prize.food === 3 && prize.divisions === 1, 'Arkhangelsk pays');
    assert.ok(hist.flags['prize:north']);
}
// The front's commander has a rule of his own, which is not pressure under a condition.
{
    const traitAt = (turn, front) => {
        const s = until(G.start(), turn);
        return G.forecast(s).fronts[front].traits.find(t => t.foe === 'denikin');
    };
    assert.equal(traitAt('directive', 'volga').name, D.commanders.wrangel.trait.name);
    assert.equal(traitAt('directive', 'south').kind, 'snowball');
    assert.equal(traitAt('orel', 'south').name, D.factions.denikin.trait.name, "Kutepov's corps keeps the officers' regiments");
}

// Traits: each faction's own, with the lever against it.
for (const [id, f] of Object.entries(D.factions)) {
    assert.ok(f.trait && f.trait.name && f.trait.text, `${id} has a trait`);
    if (f.trait.when) assert.ok(f.trait.rule && f.trait.by, `${id}: a counted trait says its rule`);
}
for (const t of D.turns) for (const th of Object.values(t.threats)) for (const foe of th.foes) assert.ok(D.factions[foe], `${t.id}: ${foe}`);
{
    // The Don raid: two divisions kept back take 2 off a Cossack front.
    const raid = G.start();
    G.act(raid, 'alloc', 'volga', raid.plan.divisions);
    const open = G.forecast(raid).fronts.volga.pressure;
    G.act(raid, 'alloc', 'volga', raid.plan.divisions - 2);
    assert.equal(G.forecast(raid).fronts.volga.pressure, open - 2, 'a reserve meets the Cossack raid');
    assert.ok(G.forecast(raid).fronts.volga.pressureParts.includes('돈 카자크 −2'));
}

// The Cheka is for a rising: idle without one, half the tied divisions back with one.
{
    const quiet = G.start();
    G.act(quiet, 'next');
    assert.equal(G.canPlay(quiet, 'cheka'), false);
    const s = until(G.start(), 'kazan');
    s.unrest = 4;
    const pool = s.plan.divisions;
    assert.ok(G.act(s, 'play', 'cheka'));
    assert.equal(s.plan.divisions, pool + Math.ceil(s.unrest / 2));
    assert.ok(G.act(s, 'unplay', 'cheka'));
    assert.equal(s.plan.divisions, pool);
}

// Propaganda shows on the pressure it lowers, this season and the next.
// (An empty plan also wakes the southern attackers' traits; set them aside.)
{
    const calm = until(G.start(), 'kolchak');
    const calmed = f => f.pressureParts.filter(p => !G.traitsOn(calm, 'south', G.threatsOf(calm).south).some(tr => p.startsWith(tr.short + ' ')));
    assert.deepEqual(calmed(G.forecast(calm).fronts.south), []);
    assert.ok(G.act(calm, 'play', 'propaganda'));
    assert.deepEqual(calmed(G.forecast(calm).fronts.south), ['간섭군 병사에게 선전 −2']);
    G.act(calm, 'choose', 'flank'); answer(calm); plan(calm); send(calm); G.act(calm, 'next');
    assert.deepEqual(calmed(G.forecast(calm).fronts.south), ['간섭군 병사에게 선전 −2'], 'and the season after');
}

// A front two cities or more off history's line meets that much more (or
// less) pressure, one city off none.
{
    const off = by => { const s = until(G.start(), 'counter'); s.lines.south -= by; clear(s); return G.forecast(s).fronts.south; };
    assert.deepEqual(off(1).pressureParts.filter(p => p.startsWith('역사보다')), [], 'one city behind is a slip');
    assert.ok(off(2).pressureParts.includes('역사보다 밀린 전선 +2'), 'two behind, a different war');
    assert.equal(off(3).pressure - off(0).pressure, 3);
}

// A thin southern front left empty loses Tula, and the war.
{
    const lost = until(G.start(), 'kolchak');
    lost.lines.south = 1;
    G.act(lost, 'choose', historical(G.turnData(lost)));
    answer(lost);
    const north = G.activeFronts(lost).find(f => f !== 'south');
    clear(lost);
    assert.ok(G.act(lost, 'alloc', north, lost.plan.divisions));
    assert.ok(send(lost));
    assert.equal(lost.phase, 'done');
    assert.equal(lost.outcome.kind, 'moscow');
}

// A front with no city left to lose carries the shortfall forward: the
// summer of 1918 left the east empty means a harder autumn there.
{
    const empty = G.start();
    G.act(empty, 'choose', 'experts');
    answer(empty);
    assert.ok(G.act(empty, 'alloc', 'volga', empty.plan.divisions));
    const east = G.forecast(empty).fronts.east;
    assert.equal(east.change, -5);
    assert.deepEqual(east.pressureParts, ['체코 군단 +2'], 'no train against the legion on its railway');
    assert.equal(east.momentum, 6, '8 short: three cities beyond Kazan, +2 each');
    assert.ok(send(empty));
    assert.ok(G.act(empty, 'next'));
    const autumn = G.forecast(empty).fronts.east;
    assert.equal(autumn.pressure, G.turnData(empty).threats.east.pressure + 6 + 2);
    assert.deepEqual(autumn.pressureParts, ['적의 기세 +6', '체코 군단 +2']);
}

// Strength to spare chases the beaten enemy: each STEP beyond the city
// gained takes PURSUIT off the front's next fight, and it is spent there.
{
    const s = G.start();
    G.act(s, 'choose', 'experts');
    answer(s);
    assert.ok(G.act(s, 'alloc', 'volga', s.plan.divisions));
    G.act(s, 'play', 'train', 'volga');
    G.act(s, 'commissar', 'volga', true);
    const volga = G.forecast(s).fronts.volga;
    assert.ok(volga.margin >= 6, `volga margin ${volga.margin}`);
    assert.equal(volga.pursuit, G.PURSUIT * (Math.min(2, Math.floor(volga.margin / 3) - 1)));
    send(s); G.act(s, 'next');
    G.act(s, 'alloc', 'volga', s.plan.divisions);    // no reserve against the Cossack raid
    const autumn = G.forecast(s).fronts.volga;
    const eased = Math.min(G.turnData(s).threats.volga.pressure, volga.pursuit);
    assert.ok(autumn.pressureParts.includes(`추격 −${eased}`));
    G.act(s, 'alloc', 'volga', 0);
    G.act(s, 'choose', historical(G.turnData(s))); answer(s); send(s);
    assert.equal(s.pursuit.volga, 0, 'pursuit is spent in the fight it eases');
}

// Divisions kept in reserve eat half rations and fight nowhere.
{
    const s = G.start();
    G.act(s, 'choose', 'experts');
    answer(s);
    G.act(s, 'alloc', 'volga', 2);
    const fc = G.forecast(s);
    assert.equal(fc.supply.need, 2 + Math.ceil((s.plan.divisions - 2) / 2));
    assert.ok(G.canSettle(s), 'a season may be sent with divisions kept back');
    const grain = fc.supply.have - fc.supply.need;
    send(s);
    assert.equal(s.food, grain, 'what the reserve did not eat is kept');
}

// The railway: a plan opens with last season's placements; a division
// kept on its front is whole, one newly raised or out of reserve is whole,
// one moved from another front brings TRANSFER of its share.
{
    const s = G.start();
    G.act(s, 'choose', 'experts'); answer(s);
    assert.ok(G.act(s, 'alloc', 'volga', 2));
    assert.ok(G.act(s, 'alloc', 'east', 2));     // the rest kept back in Moscow
    const kept = s.plan.divisions - 4;
    send(s); G.act(s, 'next');
    assert.deepEqual(s.plan.alloc, { volga: 2, east: 2 }, 'last season\'s placements carry over');
    const fresh = s.plan.divisions - 4;
    assert.ok(fresh >= kept, 'the reserve is fresh this season');
    clear(s);
    assert.ok(G.act(s, 'alloc', 'east', s.plan.divisions));
    const east = G.forecast(s).fronts.east;
    assert.deepEqual([east.stay, east.fresh, east.moved], [2, fresh, 2], 'only the two from the Volga ride the rails');
    const rail = east.bonuses.find(x => x.kind === 'rail');
    assert.equal(rail.v, -Math.round(2 * east.perDivision * (1 - G.TRANSFER) * 10) / 10);
    // Fresh divisions go to the front furthest short, whatever the order.
    G.act(s, 'alloc', 'east', 2); G.act(s, 'alloc', 'volga', s.plan.divisions - 2);
    assert.equal(G.forecast(s).fronts.volga.moved, 0, 'the Volga needs no train while fresh divisions cover it');
}
// A pool that shrinks takes its divisions back from the fullest front
// instead of refusing the answer.
{
    const s = until(G.start(), 'directive');
    G.act(s, 'choose', historical(G.turnData(s)));
    while (G.free(s) > 0) G.act(s, 'alloc', 'south', s.plan.alloc.south + 1);
    const pool = s.plan.divisions;
    assert.ok(G.act(s, 'respond', 'hungary'));
    assert.equal(s.plan.divisions, pool - 2);
    assert.equal(G.allocated(s), pool - 2);
}

// Orders are checked: no settling before the fork, no overspending.
{
    const s0 = G.start();
    assert.equal(G.act(s0, 'settle'), false);
    assert.equal(G.act(s0, 'alloc', 'east', 99), false);
    assert.equal(G.act(s0, 'alloc', 'west', 1), false, 'a front not fought this season takes no divisions');
    assert.equal(G.act(s0, 'play', 'cavalry'), false, 'a card is offered only in its season');
    assert.ok(G.act(s0, 'play', 'train', 'east'));
    assert.equal(G.act(s0, 'play', 'train', 'volga'), false, 'one train');
    assert.ok(G.act(s0, 'unplay', 'train'));
    assert.equal(s0.plan.command, 3);
    assert.equal(G.act(s0, 'no-such-order'), false);
}

// Save and restore replay the same war; a tampered log is refused.
{
    const replay = G.restore(G.serialize(hist));
    assert.deepEqual(replay.lines, hist.lines);
    assert.deepEqual(replay.stats, hist.stats);
    assert.equal(replay.phase, 'battle');
    assert.equal(JSON.parse(G.serialize(hist)).edition, G.EDITION);
    // History's plan for Crimea, with the train sent there, brings every unit it may to Perekop.
    assert.deepEqual(hist.battle.units.filter(u => u.side === 'red').map(u => u.id).sort(),
        D.battles.perekop.units.filter(u => u.side === 'red' && !u.flag && !u.card).map(u => u.id).concat('rmk', 'rtr').sort());
    const bad = JSON.parse(G.serialize(hist));
    bad.log.splice(3, 0, ['alloc', 'east', 99]);
    assert.equal(G.restore(JSON.stringify(bad)), null);
    // An order refused late in the war: the war stands at the start of that season.
    const late = JSON.parse(G.serialize(hist));
    late.log.splice(late.log.length - 2, 0, ['alloc', 'east', 99]);
    const cut = G.restore(late);
    const seasonStart = hist.log.map(e => e[0]).lastIndexOf('next') + 1;
    assert.deepEqual(cut && cut.log, hist.log.slice(0, seasonStart), 'a log refused late: back to its season\'s start');
    assert.equal(G.restore('{'), null);
    // A save of another version (its rules or edition; none is the first)
    // is played on that version's kept copy, never here.
    const log = JSON.parse(G.serialize(hist)).log;
    for (const other of [{ rules: G.RULES, edition: G.EDITION + 1 }, { rules: G.RULES, edition: G.EDITION - 1 }, { rules: G.RULES }, { rules: G.RULES - 1, edition: G.EDITION }, { rules: G.RULES + 1, edition: G.EDITION }, { edition: G.EDITION }]) {
        assert.equal(G.restore(Object.assign({ version: G.VERSION, log }, other)), null, `another version: ${JSON.stringify(other)}`);
    }
}

// Command follows the party's cohesion.
assert.equal(G.commandOf(70), 4);
assert.equal(G.commandOf(39), 2);

// Incidents: each season's answer is required to send it and costs what it says.
{
    const s = G.start();
    G.act(s, 'choose', 'experts');
    assert.equal(G.canSettle(s), false, 'the Left SR rising wants an answer');
    assert.ok(G.act(s, 'play', 'kombedy'));
    assert.equal(G.act(s, 'respond', 'coalition'), false, 'the coalition will not have the kombedy in play');
    assert.ok(G.act(s, 'unplay', 'kombedy'));
    assert.ok(G.act(s, 'respond', 'coalition'));
    assert.equal(G.cardOffered(s, 'kombedy'), false, 'the coalition partner bars the committees of the poor');
    // Against the same plan with history's answer: the countryside and the
    // party move by the difference of the two answers.
    const purge = G.start();
    G.act(purge, 'choose', 'experts'); G.act(purge, 'respond', 'purge');
    for (const x of [s, purge]) G.act(x, 'alloc', 'east', x.plan.divisions);
    assert.ok(send(s)); assert.ok(send(purge));
    assert.equal(s.stats.peasants - purge.stats.peasants, 5);
    assert.equal(s.stats.cohesion - purge.stats.cohesion, -3);
    G.act(s, 'next');
    assert.equal(G.cardOffered(s, 'kombedy'), false, 'and keeps them barred in the autumn');
}
{
    // Decossackization suspended: the southern front's pressure eases.
    const s = until(G.start(), 'kolchak');
    G.act(s, 'choose', 'flank');
    G.act(s, 'respond', 'enforce');
    const enforced = G.forecast(s).fronts.south.pressure;
    G.act(s, 'respond', 'suspend');
    assert.equal(G.forecast(s).fronts.south.pressure, enforced - 3);
    assert.ok(G.forecast(s).fronts.south.pressureParts.includes('탈카자크화 지령 −3'));
    assert.deepEqual(G.incidentsOf(s).map(x => x.id), ['decossack', 'congress8']);
}
{
    // Mironov: pardoned in 1919, his 2nd Cavalry Army is offered for
    // Crimea alone in 1920 and joins at Perekop; executed, never.
    assert.ok(hist.flags.mironov);
    const executed = campaign(historical, inc => (inc.id === 'mironov' ? 'execute' : inc.history));
    assert.equal(executed.flags.mironov, undefined);
    const at = answerMironov => {
        const s = G.start();
        while (G.turnData(s).id !== 'perekop') {
            G.act(s, 'choose', historical(G.turnData(s)));
            for (const inc of G.incidentsOf(s)) G.act(s, 'respond', inc.id === 'mironov' ? answerMironov : inc.history);
            plan(s); send(s); G.act(s, 'next');
        }
        return s;
    };
    const p = at('pardon');
    assert.ok(G.cardOffered(p, 'mironov'));
    assert.equal(G.canPlay(p, 'mironov', 'crimea'), true);
    G.act(p, 'choose', 'makhno');
    assert.ok(G.act(p, 'alloc', 'crimea', p.plan.divisions));
    assert.ok(G.act(p, 'play', 'mironov', 'crimea'));
    assert.ok(G.musterOf(p).units.find(u => u.id === 'r2c').joins, 'the 2nd Cavalry Army rides to Perekop');
    assert.equal(G.cardOffered(at('execute'), 'mironov'), false);
}
// The Tsaritsyn group backed against the front's commander: the city
// eases this season, the southern front pays the next.
{
    const s = until(G.start(), 'tsaritsyn');
    G.act(s, 'choose', historical(G.turnData(s)));
    assert.ok(G.act(s, 'respond', 'recall'));
    const recalled = G.forecast(s).fronts.volga.pressure;
    assert.ok(G.act(s, 'respond', 'tsaritsyn'));
    assert.equal(G.forecast(s).fronts.volga.pressure, recalled - 2);
    plan(s); assert.ok(send(s)); assert.ok(G.act(s, 'next'));
    assert.ok(s.flags.tsaritsynGroup);
    assert.ok(G.forecast(s).fronts.south.pressureParts.includes('남부전선의 지휘 혼란 +3'));
}
// The military opposition's theses: specialists as advisers from the
// next season, and the divisions are worse for it.
{
    const s = until(G.start(), 'kolchak');
    G.act(s, 'choose', historical(G.turnData(s)));
    assert.ok(G.act(s, 'respond', 'opposition'));
    const q = G.quality(s);
    plan(s); assert.ok(send(s)); assert.ok(G.act(s, 'next'));
    assert.equal(Math.round((q - G.quality(s)) * 100), 15);
}
// The southern axis kept on the Don steppe: the south carries it.
{
    const s = until(G.start(), 'orel');
    G.act(s, 'choose', historical(G.turnData(s)));
    assert.ok(G.act(s, 'respond', 'shift'));
    const shifted = G.forecast(s).fronts;
    assert.ok(G.act(s, 'respond', 'don'));
    const kept = G.forecast(s).fronts;
    assert.equal(kept.south.pressure, shifted.south.pressure + 3);
    assert.equal(kept.volga.pressure, shifted.volga.pressure - 2);
    assert.ok(kept.south.pressureParts.includes('남부전선의 주공은 어디로 +3'));
}
// The quota relief: offered only while the requisition stands and before
// the tax in kind; it spends grain for the peasants' trust.
{
    const pickOr = id => t => (t.choice.options.some(o => o.id === id) ? id : historical(t));
    const s = until(G.start(), 'directive');
    assert.ok(G.cardOffered(s, 'relief'), 'offered under the requisition');
    const have = G.forecast(s).supply.have;
    assert.ok(G.act(s, 'play', 'relief'));
    assert.equal(G.forecast(s).supply.have, have - 6, 'it costs grain');
    assert.ok(!G.cardOffered(until(G.start(), 'directive', pickOr('market')), 'relief'), 'not with the market');
    assert.ok(!G.cardOffered(until(G.start(), 'poland', pickOr('tax')), 'relief'), 'not after the tax in kind');
}

// Spoils: a front where the enemy broke (strength to spare for a pursuit)
// gives up grain at once and prisoners for the next season's draft.
{
    const s = G.start();
    answer(s);
    assert.ok(G.act(s, 'choose', G.turnData(s).choice.history));
    clear(s);
    const fronts = G.activeFronts(s);
    const light = fronts.slice().sort((a, b) => G.threatsOf(s)[a].pressure - G.threatsOf(s)[b].pressure)[0];
    assert.ok(G.act(s, 'alloc', light, s.plan.divisions));
    assert.ok(G.act(s, 'commissar', light, true));
    assert.ok(G.act(s, 'play', 'train', light));
    assert.ok(G.forecast(s).fronts[light].pursuit > 0, 'the whole army on the lightest front breaks it');
    const grain = G.forecast(s).supply;
    assert.ok(send(s));
    const r = s.records[0];
    assert.equal(r.spoils.length, 1);
    assert.equal(r.spoils[0].front, light);
    assert.ok(r.spoils[0].what);
    assert.equal(s.food, Math.max(0, grain.have - grain.need) + G.SPOILS_FOOD);
    assert.equal(s.captured, 1);
    assert.ok(G.act(s, 'next'));
    assert.ok(s.plan.sources.some(x => x.label === '포로 편입' && x.n === 1));
    assert.equal(G.restore(G.serialize(s)).captured, 1, 'saved and restored, the spoils come again');
}

// The card's bar: every strength from 0 up, in steps of 0.1, falls in the
// band whose result the settlement gives it, and neighbouring bands differ;
// Warsaw opened by its battle, won or not.
for (const warsaw of [null, 'won']) {
    const s = G.start();
    if (warsaw) s.battles.warsaw = { result: warsaw };
    for (let t = 0; t < D.turns.length; t++) {
        for (const id of warsaw ? ['west'] : Object.keys(D.fronts)) {   // (Warsaw's battle is the western front's alone)
            for (const line of [0, 1, 2, D.fronts[id].cities.length]) {
                if (line > D.fronts[id].cities.length) continue;
                for (const pressure of [0, 1, 4, 9, 15]) {
                    for (const choice of [null, 'warsaw']) {
                        const bands = G.outcomeBands(id, line, t, pressure, choice, G.capBattle(s, id, t));
                        assert.equal(bands[0].from, 0);
                        assert.equal(bands[bands.length - 1].to, null);
                        for (let i = 1; i < bands.length; i++) {
                            assert.equal(bands[i - 1].to, bands[i].from);
                            assert.ok(bands[i - 1].change !== bands[i].change || bands[i - 1].overflow !== bands[i].overflow || bands[i - 1].pursuit !== bands[i].pursuit);
                        }
                        for (let x = 0; x <= pressure + 12; x = Math.round((x + 0.1) * 10) / 10) {
                            s.lines[id] = line; s.turn = t; s.plan.choice = choice;
                            const r = G.outcomeOf(s, id, x - pressure, pressure);
                            const b = bands.find(b => x >= b.from && (b.to === null || x < b.to));
                            if (b.change !== r.change || b.overflow !== r.overflow || b.pursuit !== r.pursuit) assert.fail(`${id} t${t} line ${line} p${pressure} x${x}: band ${[b.change, b.overflow, b.pursuit]}, settled ${[r.change, r.overflow, r.pursuit]}`);
                        }
                    }
                }
            }
        }
    }
}

// The march on Warsaw: the battle comes with the march alone; the 1st
// Cavalry Army goes to one front a season; Warsaw taken pays at once and
// in the last season; lost, it costs three divisions as history did.
{
    const march = win => {
        const s = until(G.start(), 'poland');
        assert.ok(s.flags.cavalry);
        assert.ok(G.act(s, 'choose', 'curzon'));
        assert.equal(G.battleOf(s), null, 'no battle on the Curzon line');
        assert.ok(G.act(s, 'choose', 'warsaw'));
        assert.equal(G.battleOf(s).id, 'warsaw');
        answer(s);
        const fc0 = G.forecast(s).fronts;
        assert.ok(!fc0.southwest.parts.includes('제1기병군 +4') && !fc0.crimea.parts.includes('제1기병군 +4'), 'the cavalry is nowhere until sent');
        assert.ok(G.act(s, 'play', 'train', 'west'));
        const command = s.plan.command;
        assert.ok(G.act(s, 'play', 'konarmia', 'west'));
        assert.equal(s.plan.command, command, 'sending the cavalry costs no command');
        assert.equal(G.canPlay(s, 'konarmia', 'crimea'), false, 'one army, one front');
        assert.ok(G.forecast(s).fronts.west.parts.includes('부됸니의 제1기병군 +4'));
        for (const f of G.activeFronts(s)) assert.ok(G.act(s, 'alloc', f, 0));
        assert.ok(G.act(s, 'alloc', 'west', 6));
        assert.ok(G.act(s, 'commissar', 'west', true));
        assert.ok(G.musterOf(s).units.find(u => u.id === 'r1c').joins, 'the 1st Cavalry Army joins');
        assert.ok(G.act(s, 'settle'));
        assert.equal(s.phase, 'battle');
        if (win) assert.ok(G.act(s, 'assume'));
        else while (s.phase === 'battle') assert.ok(G.act(s, 'b:end'));
        assert.equal(s.phase, 'review');
        return s;
    };
    const won = march(true), lost = march(false);
    assert.equal(won.lines.west, 3, 'Warsaw taken');
    assert.equal(lost.lines.west, D.fronts.west.history[lost.turn], 'routed before the Vistula as history');
    assert.ok(won.flags.warsawTaken && !lost.flags.warsawTaken);
    assert.equal(won.deserted, 0);
    assert.equal(lost.deserted, D.fronts.west.cap.failed.deserted);
    const reward = D.fronts.west.cap.reached.reward;
    assert.ok(won.records[won.records.length - 1].notes.includes(reward.note));
    assert.equal(G.battleResult(won, 'west'), null, 'the battle moves no strength: it opens Warsaw');
    const back = G.restore(G.serialize(won));
    assert.deepEqual(back.lines, won.lines);
    assert.deepEqual(back.stats, won.stats);
    // The last season: the western divisions come south, Wrangel stands
    // alone, and a western division joins at Perekop.
    for (const s of [won, lost]) assert.ok(G.act(s, 'next'));
    const draft = s => s.plan.sources.find(x => x.label === '폴란드와 강화하고 돌아온 서부전선');
    assert.equal(draft(won).n, 4);
    assert.equal(draft(lost), undefined);
    assert.ok(G.forecast(won).fronts.crimea.pressureParts.includes('바르샤바 함락: 고립된 브란겔 −3'));
    assert.ok(!G.forecast(lost).fronts.crimea.pressureParts.some(p => p.startsWith('바르샤바 함락')));
    assert.ok(G.musterOf(won).units.find(u => u.id === 'rwz'), 'a western division at Perekop');
    assert.equal(G.musterOf(lost).units.find(u => u.id === 'rwz'), undefined);
    assert.ok(G.when(won, D.epilogue.texts[0].when) && !G.when(lost, D.epilogue.texts[0].when), "Warsaw's afterword");
}

// ── Battles ──

// The campaign fights Kazan when September 1918 is sent, and its result
// joins the east's strength before the settlement.
{
    const s = until(G.start(), 'kazan');
    G.act(s, 'choose', 'terror'); plan(s);
    assert.ok(G.musterOf(s).units.find(u => u.id === 'k2a'));
    assert.ok(G.act(s, 'settle'));
    assert.equal(s.phase, 'battle');
    assert.equal(s.battle.def.id, 'kazan');
    assert.equal(G.act(s, 'alloc', 'east', 0), false, 'the plan is frozen while Kazan is fought');
    const saved = G.serialize(s);
    // Lost: every Red unit waits until the turns run out.
    const lost = G.restore(saved);
    while (lost.phase === 'battle') assert.ok(G.act(lost, 'b:end'));
    assert.equal(lost.phase, 'review');
    assert.equal(lost.battles.kazan.result, 'lost');
    const east = lost.records[lost.records.length - 1].fronts.east;
    assert.ok(east.parts.includes('카잔 탈환 실패 −6'), east.parts.join());
    // A save in the middle of the battle comes back to it.
    const mid = G.restore(saved);
    assert.equal(mid.phase, 'battle');
    assert.equal(mid.battle.def.id, 'kazan');
}
// Simbirsk: a win pays the east +3, a loss or an assumed battle is history's.
{
    const s = G.rehearse('simbirsk');
    assert.equal(G.battleOf(s).id, 'simbirsk');
    s.battles.simbirsk = { result: 'won', turns: 6 };
    assert.equal(G.battleResult(s, 'east').v, 3);
    s.battles.simbirsk = { result: 'lost', turns: 7 };
    assert.equal(G.battleResult(s, 'east'), null);
    s.battles.simbirsk = { result: 'won', turns: null, assumed: true };
    assert.equal(G.battleResult(s, 'east'), null, 'an assumed battle goes as history did');
}

// The plan's muster shapes the Red units: the pressure met, hunger, the
// commissar, the cards and the choices.
{
    const P = D.battles.perekop;
    const muster = (margin, more = {}) => Object.assign({ margin, fed: 1, commissar: false, cards: [] }, more);
    assert.equal(B.start(P, { makhno: true }, muster(-1)).units.some(u => u.id === 'r1c'), false, 'the cavalry waits for the pressure to be met');
    const hungry = B.start(P, {}, muster(6, { fed: 0.8 }));
    assert.equal(B.byId(hungry, 'r15').hp, 8, 'a hungry division brings fewer men');
    assert.equal(B.byId(hungry, 'w1').hp, P.units.find(u => u.id === 'w1').hp, 'the Whites are not fed by the Red plan');
    const led = B.start(P, {}, muster(6, { commissar: true, cards: ['train'] }));
    assert.equal(B.byId(led, 'r15').def, 4, 'the commissar steadies the Sivash division');
    assert.ok(B.byId(led, 'rtr'), 'the train runs where it was sent');
    assert.equal(B.start(P, {}, muster(6)).units.some(u => u.id === 'rtr'), false);
    assert.equal(B.start(P, {}).units.some(u => u.id === 'rmk'), false, 'no Makhnovists without the Starobilsk agreement');
    assert.ok(B.start(P, { curzon: true }).units.some(u => u.id === 'rcz'));
    // The 2nd Cavalry Army (its card) comes in by Perekop on turn 7.
    const late = B.start(P, {}, muster(6, { cards: ['mironov'] }));
    assert.equal(late.pending.find(u => u.id === 'r2c').arrive, 7);
    const S = D.battles.simbirsk;
    assert.equal(B.start(S, {}, muster(-1, { commissar: true })).units.some(u => u.id === 'sinz'), false, 'the Inza regiment waits for the pressure');
    const O = D.battles.orel;
    assert.equal(B.start(O, {}, muster(0, { commissar: true })).units.some(u => u.id === 'opv' || u.id === 'otw' || u.id === 'otr'), false, 'a thin muster leaves Pavlov, the Tula workers and the train behind');
    const W = D.battles.warsaw;
    assert.deepEqual(['r21', 'r2', 'r10', 'rhg', 'r8'].filter(id => B.byId(B.start(W, {}, muster(-1, { commissar: true, cards: ['train', 'konarmia'] })), id)), []);
}

// An armoured train starts on its board's railway, keeps to it, and runs fast along it.
for (const def of Object.values(D.battles)) {
    const train = def.units.find(u => u.rail);
    if (!train) continue;
    const b = B.start(def, {}, null);
    const u = b.units.find(x => x.id === train.id);
    assert.ok(B.onRail(b, u.r, u.c), `${def.id}: the train starts on the line`);
    assert.ok(B.reachable(b, u).every(t => B.onRail(b, t.r, t.c)), `${def.id}: the train keeps to the line`);
    assert.ok(B.reachable(b, u).length > 0, `${def.id}: the line runs somewhere`);
    assert.equal(u.mv, train.railMv || train.mv);
}

// Perekop's ground: guns wear a fortification, the ford closes when the
// wind turns, the fog of the first two turns shortens the guns.
{
    const b = B.start(D.battles.perekop, {});
    const w1 = B.byId(b, 'w1');
    const before = B.defenseOf(b, w1);
    Object.assign(B.byId(b, 'r6g'), { r: 2, c: 1 });   // beside it: the fog keeps the guns short
    assert.ok(B.act(b, 'attack', 'r6g', 'w1'));
    assert.equal(B.defenseOf(b, w1), before - 1);
    const tide = B.start(D.battles.perekop, {});
    assert.ok(B.fogged(tide));
    const gun = tide.units.find(u => u.range > 1);
    assert.equal(B.rangeNow(tide, gun), 1);
    assert.deepEqual(tide.fog, [1, 2]);
    for (let i = 0; i < D.battles.perekop.windTurns; i++) B.act(tide, 'end');
    assert.equal(B.fogged(tide), false);
    assert.equal(B.fordOpen(tide), false);
    const r15 = B.byId(tide, 'r15');
    assert.ok(!B.reachable(tide, r15).some(t => B.terrain(tide, t.r, t.c).ford), 'no wading into the flooded Sivash');
}
// Kazan: a boat keeps to the river and passes under the bridge.
{
    const b = B.start(D.battles.kazan, {});
    const boat = B.byId(b, 'kfl');
    assert.ok(B.reachable(b, boat).every(t => B.terrain(b, t.r, t.c).water || B.terrain(b, t.r, t.c).span));
    assert.ok(!B.reachable(b, B.byId(b, 'k5l')).some(t => B.terrain(b, t.r, t.c).water), 'no wading the Volga');
}
// Warsaw's strike group waits for its hour, then marches.
{
    const b = B.start(D.battles.warsaw, {});
    assert.equal(B.marching(b, B.byId(b, 'wl1')), false);
    b.turn = 2;
    assert.equal(B.marching(b, B.byId(b, 'wl1')), true);
}
// Tsaritsyn, a board to be held: kept to the last turn without the goal, it is won as held.
{
    const def = D.battles.tsaritsyn;
    const quiet = Object.assign({}, def, { units: def.units.filter(u => u.side === 'red' || u.role === 'hold' || (u.role === 'field' && !u.reach)) });
    const b = B.start(quiet, {}, { margin: 0, fed: 1, commissar: true, cards: [] });
    while (!b.result) assert.ok(B.act(b, 'end'));
    assert.deepEqual([b.result, b.held, b.turn], ['won', true, def.turnLimit]);
}

// Feats: a unit's decisive moment, once a battle.
{
    // The flotilla's night raid: three more, no counter, once.
    const k = B.start(D.battles.kazan, {});
    const boat = B.byId(k, 'kfl');
    boat.r = 4; boat.c = 7;
    const battery = B.byId(k, 'wk4');
    const plain = B.preview(k, boat, battery);
    const raid = B.preview(k, boat, battery, B.featMod(boat));
    assert.equal(raid.dmg, Math.min(battery.hp, plain.dmg + 3));
    assert.equal(raid.counter, 0);
    assert.ok(B.act(k, 'feat', 'kfl', 'wk4'));
    assert.ok(k.feats['night-raid'] && boat.acted);
    assert.equal(B.featBlock(k, boat), 'used');
    assert.equal(B.act(k, 'feat', 'kfl', 'wk4'), false, 'once a battle');
    // The third assault: after two Red blows on a fortification, the Wall's ground counts for nothing.
    const p = B.start(D.battles.perekop, {}, { margin: 6, fed: 1, commissar: false, cards: [] });
    const r51 = B.byId(p, 'r51a');
    r51.r = 2; r51.c = 1;
    assert.equal(B.featBlock(p, r51), 'early');
    p.fortBlows = 2;
    assert.equal(B.featBlock(p, r51), null);
    const wall = B.byId(p, 'w1');
    assert.ok(B.preview(p, r51, wall, B.featMod(r51)).dmg > B.preview(p, r51, wall).dmg);
    assert.ok(B.act(p, 'feat', 'r51a', 'w1'));
    assert.equal(B.featBlock(p, B.byId(p, 'r51b')), 'used', 'the brigade shares the one assault');
    // Surrender: a White unit broken below half its men with three Red units beside it comes over.
    const y = B.start(D.battles.perekop, {}, { margin: 6, fed: 1, commissar: false, cards: [] });
    const foe = B.byId(y, 'w5');
    foe.hp = 4;
    const ring = ['r15', 'r52', 'r30'].map(id => B.byId(y, id));
    [[7, 2], [8, 1], [8, 3]].forEach(([r, c], i) => { ring[i].r = r; ring[i].c = c; });
    const view = B.preview(y, ring[0], foe);
    assert.ok(view.surrender && view.counter === 0);
    assert.ok(B.act(y, 'attack', 'r15', 'w5'));
    assert.equal(foe.side, 'red');
    assert.ok(foe.acted && foe.yielded);
    assert.equal(y.captured, 1);
    assert.ok(y.events.some(e => e.type === 'surrender' && e.id === 'w5'));
}

// Battle orders replay through the campaign save; the turn's orders are
// taken back one by one, a screen's halt with its move, never past the turn's start.
{
    const war = G.restore(G.serialize(hist));
    const r52 = B.byId(war.battle, 'r52');
    const step = B.reachable(war.battle, r52)[0];
    assert.ok(G.act(war, 'b:move', 'r52', step.r, step.c));
    assert.ok(G.act(war, 'b:end'));
    const again = G.restore(G.serialize(war));
    assert.equal(again.battle.turn, 2);
    assert.deepEqual(again.battle.units.map(u => [u.id, u.r, u.c, u.hp]), war.battle.units.map(u => [u.id, u.r, u.c, u.hp]));
    assert.equal(G.act(war, 'b:move', 'w1', 4, 1), false, 'White units take no Red orders');
    const t = G.restore(G.serialize(war));
    const start = t.battle.units.map(u => [u.id, u.r, u.c, u.hp, u.acted]);
    assert.equal(G.canTakeBack(t), false, 'nothing to take back at the turn start');
    const u = B.byId(t.battle, 'r52');
    const to = B.reachable(t.battle, u).find(m => m.r !== u.r || m.c !== u.c);
    assert.ok(G.act(t, 'b:move', 'r52', to.r, to.c));
    assert.ok(G.act(t, 'b:wait', 'r52', 'auto'));
    const other = t.battle.units.find(x => B.isPlayer(t.battle, x) && x.id !== 'r52' && !x.acted);
    assert.ok(G.act(t, 'b:wait', other.id));
    let back = G.takeBack(t);
    assert.deepEqual(back.order, ['b:wait', other.id]);
    back = G.takeBack(back.state);
    assert.equal(back.order[0], 'b:move', 'the halt goes with its move');
    assert.deepEqual(back.state.battle.units.map(x => [x.id, x.r, x.c, x.hp, x.acted]), start);
    assert.equal(G.takeBack(back.state), null);
}
// A move is taken back until the unit acts.
{
    const b = B.start(D.battles.perekop, {});
    const u = B.byId(b, 'r15');
    const to = B.reachable(b, u).find(m => m.r !== u.r || m.c !== u.c);
    const from = [u.r, u.c];
    assert.ok(B.act(b, 'move', 'r15', to.r, to.c));
    assert.ok(B.act(b, 'undo', 'r15'));
    assert.deepEqual([u.r, u.c, u.moved], [...from, false]);
    assert.equal(B.act(b, 'undo', 'r15'), false, 'one move, one undo');
}

// A war lost by a season's plan: the screen sees it coming, and afterwards
// plans that season again from the plan as it was left.
{
    const s = until(G.start(), 'orel');
    assert.equal(G.canRetrySeason(s), false);
    assert.ok(G.act(s, 'choose', historical(G.turnData(s))));
    answer(s);
    plan(s);
    const others = G.activeFronts(s).filter(f => f !== 'south');
    assert.ok(G.act(s, 'alloc', 'south', 0));
    assert.ok(G.act(s, 'alloc', others[0], s.plan.alloc[others[0]] + G.free(s)));
    assert.ok(s.lines.south + G.forecast(s).fronts.south.change <= D.fronts.south.defeat.at, 'the plan dooms Tula, as the screen warns');
    const planned = G.serialize(s);
    assert.ok(G.act(s, 'settle'));
    assert.equal(s.phase, 'battle');
    assert.ok(G.act(s, 'assume'));
    assert.equal(s.phase, 'done');
    assert.equal(s.outcome.kind, 'moscow');
    assert.equal(G.canRetryBattle(s), false, 'not lost in a battle');
    assert.ok(G.canRetrySeason(s));
    const again = G.retrySeason(G.restore(G.serialize(s)));
    assert.equal(G.turnData(again).id, 'orel');
    assert.equal(G.serialize(again), planned, 'the plan as it was left');
}
// A war lost in a battle (the final one, given up) fights it again from its first turn.
{
    const s = G.restore(G.serialize(hist));
    assert.equal(G.canRetryBattle(s), false);
    const atStart = G.serialize(s);
    while (s.phase === 'battle') assert.ok(G.act(s, 'b:end'));
    assert.equal(s.phase, 'done');
    assert.ok(G.canRetryBattle(s));
    assert.equal(s.battles.perekop.lost, B.lost(s.battle));
    const again = G.retryBattle(G.restore(G.serialize(s)));
    assert.equal(again.battle.turn, 1);
    assert.equal(G.serialize(again), atStart);
}

// Every battle of the war, opened by the rehearsal, played to its end by a
// plain player: each unit strikes the first target it may, else steps
// towards the goal; no order throws, every accepted one leaves the board
// whole, and the battle comes to a result.
for (const id of Object.keys(D.battles)) {
    const s = G.rehearse(id);
    assert.ok(s && s.phase === 'battle' && s.battle.def.id === id && s.battle.turn === 1, `rehearse ${id}`);
    assert.equal(G.restore(G.serialize(s)).battle.def.id, id);
    const goal = s.battle.def.goals[0].at;
    const dist = t => Math.abs(t.r - goal[0]) + Math.abs(t.c - goal[1]);
    const whole = b => {
        const live = b.units.filter(u => u.hp > 0);
        assert.equal(new Set(live.map(u => u.r * 100 + u.c)).size, live.length, `${id}: one unit a tile`);
        for (const u of live) assert.ok(u.hp <= u.maxHp && b.def.map[u.r] && b.def.map[u.r][u.c] !== undefined, `${id}: ${u.id} on the board`);
    };
    let orders = 0;
    while (s.phase === 'battle' && orders < 2000) {
        const b = s.battle;
        for (const u of b.units.filter(x => B.isPlayer(b, x) && x.hp > 0)) {
            if (s.phase !== 'battle' || b.result) break;
            if (!B.targets(b, u).length && B.canMove(b, u)) {
                const step = B.reachable(b, u).filter(t => dist(t) < dist(u)).sort((x, z) => dist(x) - dist(z))[0];
                if (step && G.act(s, 'b:move', u.id, step.r, step.c)) { orders++; whole(b); }
            }
            const target = !b.result && B.targets(b, u)[0];
            if (target && G.act(s, 'b:attack', u.id, target.id)) { orders++; whole(b); }
        }
        if (s.phase === 'battle') { assert.ok(G.act(s, 'b:end'), `${id}: the turn ends`); orders++; }
    }
    assert.ok(['won', 'lost'].includes(s.battles[id] && s.battles[id].result), `${id}: a result (${orders} orders)`);
}

// ── Words and pictures ──

// Voices: every season has a few, short enough for a bubble; every board opens with one.
for (const t of D.turns) {
    assert.ok(t.voices && t.voices.length >= 2, `${t.id}: voices`);
    for (const v of t.voices) assert.ok(v.text && v.text.length <= 120, `${t.id}: ${v.text}`);
}
for (const [id, def] of Object.entries(D.battles)) assert.ok(def.voices && def.voices.some(v => v.when === 'start'), `${id}: opening voices`);
// Every dilemma and incident is argued out by at least two speakers.
for (const t of D.turns) for (const x of [t.choice].concat(t.incident || [])) assert.ok(x.talk && x.talk.length >= 2, `${t.id}: ${x.title} debate`);
for (const id of Object.keys(A.people)) assert.match(A.portrait(id, id), /role="img"/);
// A portrait with a photograph has its picture on disk and is shown by that file; the others stay drawn.
{
    const fs = require('node:fs'), path = require('node:path');
    const photos = Object.entries(D.portraits).filter(([, p]) => p.photo);
    assert.ok(photos.length >= 40);
    for (const [id, p] of photos) {
        const file = `portraits/${id}-v${p.photo.v || 1}.webp`;
        assert.ok(fs.existsSync(path.join(__dirname, '..', '..', 'public', 'images', 'civil-war', file)), file);
        assert.ok(A.portrait(id, id).includes(`<image href="/images/civil-war/${file}"`));
    }
    for (const id of ['red-soldier', 'nykyfor-hryhoriv']) assert.ok(!A.portrait(id).includes('<image'), `${id} stays drawn`);
}
// The screen's medal and merits: words for each, and a par inside the turn
// limit of a battle without a quick reward.
assert.ok(D.ui.medal && D.ui.medal.name && D.ui.medal.rule, 'ui.medal');
assert.ok(D.ui.merits && D.ui.merits.whole, 'ui.merits');
for (const def of Object.values(D.battles)) {
    const par = (def.reward && def.reward.quick) || def.par;
    assert.ok(par && par < def.turnLimit, `${def.id}: a quick merit inside ${def.turnLimit} turns`);
}

console.log('civil-war: campaign, policies, save, battle, bar and voice checks passed');
