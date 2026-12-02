#!/usr/bin/env node
// The enemy's commanders (public/js/war/engine.js leadOf; 「조국 전선」
// edition 7, 「붉은 전선」 edition 5): on the fronts the scenario's `leads`
// names as his, a commander's rule stands in for his army's trait. Each
// works another way; none is pressure under a condition except Wrangel's.
// An earlier edition's war has none of it.
// @group game
const assert = require('node:assert/strict');
const Engine = require('../../public/js/war/engine.js');

const load = id => { const D = require(`../../public/js/war/scenarios/${id}.js`); return { D, G: Engine.create(D) }; };

for (const id of ['great-patriotic-war', 'civil-war']) {
    const { D } = load(id);
    const kinds = {};
    for (const [cid, c] of Object.entries(D.commanders)) {
        assert.ok(D.portraits[c.who[1]], `${id} ${cid}: a face`);
        assert.ok(c.trait.name && c.trait.rule && c.trait.text, `${id} ${cid}: a rule told`);
        if (c.faction) assert.ok(D.factions[c.faction], `${id} ${cid}: ${c.faction}`);
        const kind = c.trait.kind || 'pressure';
        assert.ok(!kinds[kind], `${id}: ${cid} and ${kinds[kind]} work the same way (${kind})`);
        kinds[kind] = cid;
        assert.ok(!/없으면 적의 힘 \+/.test(c.trait.rule), `${id} ${cid}: not the old shape`);
    }
    const led = new Set();
    for (const [turn, fronts] of Object.entries(D.leads)) {
        const t = D.turns.find(x => x.id === turn);
        assert.ok(t, `${id}: season ${turn}`);
        for (const [front, v] of Object.entries(fronts)) {
            const cid = typeof v === 'string' ? v : v.lead;
            assert.ok(t.threats[front], `${id} ${turn}: a threat on ${front}`);
            assert.ok(D.commanders[cid], `${id} ${turn} ${front}: ${cid}`);
            const c = D.commanders[cid];
            if (c.faction) assert.ok(t.threats[front].foes.includes(c.faction), `${id} ${turn} ${front}: ${cid}'s army attacks there`);
            for (const f of c.trait.fronts || []) assert.ok(D.fronts[f], `${id} ${cid}: front ${f}`);
            led.add(cid);
        }
    }
    assert.deepEqual([...led].sort(), Object.keys(D.commanders).sort(), `${id}: every commander leads somewhere`);
}

// 「조국 전선」, the first season.
{
    const { D, G } = load('great-patriotic-war');
    const s = G.start();
    assert.equal(G.turnData(s).id, 'barbarossa');
    G.act(s, 'choose', G.turnData(s).choice.history);
    const threats = G.threatsOf(s);
    assert.equal(G.leadOf(s, threats.north), D.commanders.leeb);
    assert.equal(G.traitOf(s, 'agn', threats.north), D.commanders.leeb.trait);
    assert.equal(G.leadOf(s, threats.southwest), null, 'a front without a named commander keeps the army\'s trait');
    // Leeb's siege: a front left empty loses one city more than history, no more, and the stores pay.
    for (const f of Object.keys(s.plan.alloc)) assert.ok(G.act(s, 'alloc', f, 0));
    const fc = G.forecast(s).fronts;
    const hist = id => D.fronts[id].history[0] - s.lines[id];
    assert.equal(fc.north.change, Math.max(-s.lines.north, hist('north') - 1));
    assert.deepEqual(fc.north.toll, { food: -2 });
    // Guderian's wedge: every city lost beyond history's comes back as pressure.
    const beyond = hist('west') - fc.west.change;
    assert.ok(beyond > 0 && fc.west.momentum >= beyond * 2, 'the wedge drives on');
    // The bar's bands are the settlement's.
    const bands = G.outcomeBands('north', s.lines.north, s.turn, fc.north.pressure, s.plan.choice, G.capBattle(s, 'north'), s.rules, fc.north.fx);
    assert.equal(bands[0].change, fc.north.change);
    assert.ok(bands[0].toll && !bands[bands.length - 1].toll);
    // The same war in the edition before: the army group's trait, no rule of a commander's.
    const old = G.start(G.RULES, 6);
    G.act(old, 'choose', G.turnData(old).choice.history);
    assert.equal(G.leadOf(old, G.threatsOf(old).north), null);
    assert.equal(G.traitOf(old, 'agn', G.threatsOf(old).north), D.factions.agn.trait);
    assert.ok(!('fx' in G.forecast(old).fronts.north));
}

// Hoth strikes the thinner of the two southern fronts; Heinrici's emptied trench halves a card.
{
    const { D, G } = load('great-patriotic-war');
    const s = G.start();
    const to = id => {
        for (let guard = 0; guard < 200 && G.turnData(s).id !== id; guard++) {
            if (s.phase === 'battle') assert.ok(G.act(s, 'assume'));
            else if (s.phase === 'review') assert.ok(G.act(s, 'next'));
            else { G.act(s, 'choose', G.turnData(s).choice.history); for (const inc of G.incidentsOf(s)) G.act(s, 'respond', inc.history); G.rehearsalPlan(s); assert.ok(G.act(s, 'settle')); }
        }
        if (s.phase === 'review') G.act(s, 'next');
        G.act(s, 'choose', G.turnData(s).choice.history);
        for (const inc of G.incidentsOf(s)) G.act(s, 'respond', inc.history);
    };
    to('blau');
    const set = (f, n) => assert.ok(G.act(s, 'alloc', f, n));
    set('caucasus', 0); set('south', 2); set('southwest', 2);
    const even = G.forecast(s).fronts;
    set('south', 1);
    const thin = G.forecast(s).fronts;
    assert.equal(thin.south.pressure, even.south.pressure + 3, 'his weight falls on the thinner front');
    assert.equal(thin.southwest.pressure, Math.max(0, even.southwest.pressure - 3));
    assert.ok(thin.southwest.traits.find(t => t.kind === 'shift').on);
    to('berlin');
    assert.equal(G.threatsOf(s).west.pressure, 8);
    const card = Object.keys(D.cards).find(c => D.cards[c].bonus && G.cardOffered(s, c));
    for (const c of s.plan.cards.slice()) G.act(s, 'unplay', c.id);
    const bare = G.forecast(s).fronts.west.strength;
    assert.ok(G.act(s, 'play', card, 'west'));
    assert.equal(G.forecast(s).fronts.west.strength, bare + Math.ceil(D.cards[card].bonus / 2));
}

console.log('war-commanders: the enemy commanders\' rules');
