#!/usr/bin/env node
// What only the screen asks of the war games' rules (public/js/war/engine.js
// and battle.js): the answers that draw a board or a plan and decide no
// order, so no recorded war passes through them. Whether a leader's seat
// would be taken (canSeat), a front's prize still to be had (prizeOf), a
// unit's supply road and a tile shut to supply, a march that must halt, a
// unit pinned or silenced for the turn, a feat that is aimed.
// @group game
const assert = require('node:assert/strict');
const B = require('../../public/js/war/battle.js');
const D = require('../../public/js/war/scenarios/civil-war.js');
const G = require('../../public/js/war/engine.js').create(D);

// ── The plan ──
{
    const s = G.start();
    const front = G.activeFronts(s)[0];
    const seats = JSON.stringify(s.plan.commissar);
    assert.equal(G.canSeat(s, front, true), false, 'no leader goes to a front without divisions');
    assert.ok(G.act(s, 'alloc', front, 1));
    assert.equal(G.canSeat(s, front, true), true, 'a leader goes with a division');
    assert.equal(JSON.stringify(s.plan.commissar), seats, 'asking seats no one');
    assert.equal(G.canSeat(s, 'no-such-front', true), false);
    assert.ok(G.act(s, 'commissar', front, true), 'and the order is taken as it was foretold');
    assert.equal(G.canSeat(s, front, false), true, 'a leader seated can be called back');
}
{
    // Arkhangelsk's stores: to be had in the season that offers them, once, while the line is short of it.
    const prize = D.fronts.north.prize;
    assert.equal(G.prizeOf(G.start(), 'north'), null, 'not before its season');
    const season = D.turns.find(t => t.id === prize.when.turn);
    const s = G.rehearse(season.battle);
    assert.equal(G.turnData(s).id, season.id);
    s.lines.north = prize.at - 1;
    assert.equal(G.prizeOf(s, 'north'), prize);
    assert.equal(G.prizeOf(s, 'east'), null, 'a front without one');
    s.lines.north = prize.at;
    assert.equal(G.prizeOf(s, 'north'), null, 'the line already holds it');
    s.lines.north = prize.at - 1;
    s.flags['prize:north'] = true;
    assert.equal(G.prizeOf(s, 'north'), null, 'taken once');
}

// ── The board ──
const TERRAIN = { '.': { name: '들', cost: 1, def: 0, cls: 'steppe' } };
const board = (units, more = {}) => B.start(Object.assign({
    id: 'test', sides: { player: 'red', enemy: 'grey' }, map: ['.......', '.......', '.......', '.......', '.......'],
    terrain: TERRAIN, goals: [{ at: [0, 6], name: '마을' }], lines: {}, sectors: {}, turnLimit: 9, units,
}, more), {}, null);
const unit = (id, side, kind, at, extra = {}) => Object.assign({ id, side, name: id, kind, at, hp: 10, atk: 6, def: 2, mv: 3 }, extra);

// A supply road runs from the unit back to its side's source; a unit cut off has none, nor a board without supply.
{
    const supply = { player: [[4, 0]], enemy: [[2, 6]] };
    const b = board([
        unit('a', 'red', 'inf', [0, 3]), unit('c', 'red', 'inf', [4, 3]), unit('e', 'red', 'inf', [4, 5]),
        unit('foe', 'grey', 'inf', [2, 2]), unit('far', 'grey', 'inf', [0, 6]),
    ], { supply });
    const road = B.supplyRoad(b, B.byId(b, 'c'));
    assert.deepEqual(road[0], [4, 3], 'from where the unit stands');
    assert.deepEqual(road[road.length - 1], [4, 0], 'to its source');
    for (let i = 1; i < road.length; i++) assert.equal(Math.abs(road[i][0] - road[i - 1][0]) + Math.abs(road[i][1] - road[i - 1][1]), 1, 'tile by tile');
    assert.ok(B.supplyRoad(b, B.byId(b, 'foe')), 'open while the road east is clear');
    // An empty tile is shut to a side when only the other side stands beside it.
    assert.equal(B.supplyShut(b, 'grey', 0, 2), true, 'beside a red unit alone');
    assert.equal(B.supplyShut(b, 'red', 0, 2), false, 'not to the side that stands there');
    assert.equal(B.supplyShut(b, 'grey', 2, 5), false, 'no one beside it');
    assert.equal(B.supplyShut(b, 'grey', 0, 3), false, 'a tile a unit stands on');
    assert.equal(B.supplyShut(b, 'red', 2, 3), true, 'beside the grey unit alone');
    assert.ok(B.act(b, 'move', 'e', 2, 4));
    assert.ok(B.cutOff(b, B.byId(b, 'foe')));
    assert.equal(B.supplyRoad(b, B.byId(b, 'foe')), null, 'a unit cut off has no road');
    const plain = board([unit('a', 'red', 'inf', [4, 0]), unit('foe', 'grey', 'inf', [0, 6])]);
    assert.equal(B.supplyRoad(plain, B.byId(plain, 'a')), null, 'a board without supply draws none');
}

// A march ends beside an enemy, but for the units that ride on past him.
{
    const b = board([
        unit('foot', 'red', 'inf', [4, 0]), unit('rider', 'red', 'cav', [4, 1], { role: 'raid' }), unit('tank', 'red', 'inf', [4, 2], { breaks: true }),
        unit('foe', 'grey', 'inf', [2, 3]),
    ]);
    const [foot, rider, tank] = ['foot', 'rider', 'tank'].map(id => B.byId(b, id));
    assert.equal(B.halts(b, foot, 2, 2), true, 'beside the enemy');
    assert.equal(B.halts(b, foot, 4, 4), false, 'in the open');
    assert.equal(B.halts(b, rider, 2, 2), false, 'a raider rides on');
    assert.equal(B.halts(b, tank, 2, 2), false, 'a unit that breaks through goes on');
}

// A spoiling barrage pins what it strikes for the turn; a creeping one silences the enemy within its reach.
{
    const b = board([
        unit('guns', 'red', 'art', [4, 0], { range: 4, feat: { id: 'spoil', name: '역포격', kind: 'spoil', reach: 4, dmg: 1 } }),
        unit('near', 'grey', 'inf', [2, 1]), unit('far', 'grey', 'inf', [0, 6]),
    ]);
    const [guns, near, far] = ['guns', 'near', 'far'].map(id => B.byId(b, id));
    assert.equal(B.featAimed(guns), false, 'a barrage over an area is aimed at no one unit');
    assert.equal(B.stuck(b, near), false);
    assert.ok(B.act(b, 'feat', 'guns'));
    assert.equal(B.stuck(b, near), true, 'pinned this turn');
    assert.equal(B.stuck(b, far), false, 'out of reach');
    assert.ok(B.act(b, 'end'));
    assert.equal(B.stuck(b, near), false, 'free the turn after');
}
{
    const b = board([
        unit('guns', 'red', 'art', [4, 0], { range: 3, feat: { id: 'creep', name: '이중 탄막', kind: 'creep', reach: 3 } }),
        unit('aimer', 'red', 'inf', [4, 1], { feat: { id: 'strike', name: '돌격', kind: 'strike', plus: 2 } }),
        unit('near', 'grey', 'inf', [2, 1]), unit('far', 'grey', 'inf', [0, 6]),
    ]);
    const [aimer, near, far] = ['aimer', 'near', 'far'].map(id => B.byId(b, id));
    assert.equal(B.featAimed(aimer), true, 'a blow is aimed at a unit');
    assert.equal(B.featAimed(far), false, 'a unit without a feat');
    assert.equal(B.muted(b, near), false);
    assert.ok(B.act(b, 'feat', 'guns'));
    assert.equal(B.muted(b, near), true, 'under the curtain of fire');
    assert.equal(B.muted(b, far), false, 'beyond it');
    assert.equal(B.muted(b, aimer), false, 'never its own side');
    assert.ok(B.act(b, 'end'));
    assert.equal(B.muted(b, near), false, 'lifted the turn after');
}

console.log('war-screen-asks: the seat, the prize, the supply road, the halt, the pinned and the silenced, the aimed feat');
