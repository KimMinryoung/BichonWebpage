#!/usr/bin/env node
// The feats that are one commander's own (public/js/war/battle.js FEATS,
// 「조국 전선」 edition 7 and 「붉은 전선」 edition 5), on small boards:
// drive (a unit acts again at a cost), again (the unit itself), hug (no
// shell or bomb on a unit beside the enemy), ambush (the first enemy in
// reach is struck before it strikes), regroup (every unit moves further),
// twin (the turn's first blows harder), rally (men back), raid (a ride
// that strikes the lone harder), charge (harder by the tiles ridden),
// close (half the defender's defence). And that in both wars no two named
// commanders share a feat's kind.
// @group game
const assert = require('node:assert/strict');
const B = require('../../public/js/war/battle.js');

const TERRAIN = { '.': { name: '들', cost: 1, def: 0, cls: 'steppe' } };
const board = (units, more = {}) => B.start(Object.assign({
    id: 'test', sides: { player: 'red', enemy: 'grey' }, map: ['........', '........', '........', '........'],
    terrain: TERRAIN, goals: [], lines: {}, sectors: {}, turnLimit: 6, units,
}, more), {}, null);
const unit = (id, side, at, extra = {}) => Object.assign({ id, side, name: id, kind: 'inf', at, hp: 10, atk: 6, def: 2, mv: 3 }, extra);
const hq = (kind, more = {}) => unit('hq', 'red', [3, 0], { feat: Object.assign({ id: 'f', name: 'f', kind }, more) });

// drive: a unit that has acted loses a man and acts again; the staff is done.
{
    const b = board([hq('drive', { cost: 1 }), unit('a', 'red', [0, 0]), unit('x', 'grey', [0, 1], { hp: 30 })]);
    assert.equal(B.featBlock(b, B.byId(b, 'hq')), 'no-target', 'nobody has acted yet');
    assert.ok(B.act(b, 'attack', 'a', 'x'));
    const a = B.byId(b, 'a'), before = a.hp;
    assert.deepEqual(B.featTargets(b, B.byId(b, 'hq')).map(u => u.id), ['a']);
    assert.equal(B.featPreview(b, B.byId(b, 'hq'), a).dmg, 1);
    assert.ok(B.act(b, 'feat', 'hq', 'a'));
    assert.equal(a.hp, before - 1);
    assert.ok(!a.acted && !a.moved && B.byId(b, 'hq').acted);
    assert.ok(B.act(b, 'attack', 'a', 'x'), 'it strikes a second time');
    assert.equal(B.act(b, 'feat', 'hq', 'a'), false, 'once a battle');
}

// again: only once the unit has acted, and then it acts once more.
{
    const b = board([unit('a', 'red', [0, 0], { feat: { id: 'f', name: 'f', kind: 'again' } }), unit('x', 'grey', [0, 1], { hp: 30 })]);
    assert.equal(B.featBlock(b, B.byId(b, 'a')), 'fresh');
    assert.ok(B.act(b, 'attack', 'a', 'x'));
    assert.equal(B.featBlock(b, B.byId(b, 'a')), null);
    assert.ok(B.act(b, 'feat', 'a'));
    assert.ok(B.act(b, 'attack', 'a', 'x'));
    assert.equal(B.featBlock(b, B.byId(b, 'a')), 'used');
}

// hug: a unit beside the enemy is not shelled from afar nor bombed; one
// standing apart is. The next turn the guns fire again.
{
    const units = [
        hq('hug'), unit('near', 'red', [0, 1]), unit('apart', 'red', [2, 3]),
        unit('x', 'grey', [0, 0], { atk: 1 }), unit('gun', 'grey', [0, 3], { kind: 'art', range: 2, role: 'hold' }),
    ];
    const air = { turns: [1, 2], units: ['near', 'apart'], dmg: 2 };
    const b = board(units, { air });
    const gun = B.byId(b, 'gun'), near = B.byId(b, 'near'), apart = B.byId(b, 'apart');
    assert.ok(B.targets(b, gun).includes(near));
    assert.ok(B.act(b, 'feat', 'hq'));
    assert.ok(B.hugging(b, near) && !B.hugging(b, apart));
    assert.deepEqual(B.targets(b, gun).map(u => u.id), ['apart'], 'the gun cannot fire on the unit that hugs its own');
    assert.deepEqual(B.raidDue(b)[0].units.map(u => u.id), ['apart']);
    B.act(b, 'end');
    assert.ok(!b.events.some(e => e.type === 'air' && e.id === 'near'), 'no bomb on it either');
    assert.ok(b.events.some(e => e.type === 'air' && e.id === 'apart'));
    assert.ok(b.events.some(e => e.type === 'attack' && e.from === 'x' && e.to === 'near'), 'the enemy beside it still strikes');
    assert.ok(!B.hugging(b, near), 'it lasts until the side\'s next turn');
    assert.ok(B.targets(b, gun).includes(near));
}

// ambush: the first enemy unit to come within reach is struck first, with
// no counter; it waits through a quiet turn.
{
    const b = board([
        unit('tank', 'red', [0, 0], { feat: { id: 'f', name: 'f', kind: 'ambush', plus: 3 } }),
        unit('x', 'grey', [0, 5], { role: 'push', hp: 4 }),
    ], { protect: { at: [0, 0], name: '거점' } });
    assert.ok(B.act(b, 'feat', 'tank'));
    const tank = B.byId(b, 'tank');
    assert.ok(tank.ambush && tank.acted);
    B.act(b, 'end');
    assert.ok(tank.ambush, 'nobody came: it lies in wait still');
    B.act(b, 'end');
    const sprung = b.events.findIndex(e => e.type === 'ambush');
    assert.ok(sprung >= 0 && !tank.ambush);
    assert.equal(tank.hp, 10, 'the enemy fell before it struck');
    assert.ok(!B.byId(b, 'x'));
}

// regroup: every unit that has not moved moves further, for this turn.
{
    const b = board([hq('regroup', { mv: 2 }), unit('a', 'red', [0, 0]), unit('m', 'red', [1, 0]), unit('x', 'grey', [3, 7])]);
    assert.ok(B.act(b, 'move', 'm', 1, 1));
    assert.ok(B.act(b, 'feat', 'hq'));
    assert.equal(B.byId(b, 'a').mv, 5);
    assert.equal(B.byId(b, 'm').mv, 3, 'a unit that had moved gains nothing');
    assert.ok(B.act(b, 'move', 'a', 0, 5));
    B.act(b, 'end');
    assert.equal(B.byId(b, 'a').mv, 3);
}

// twin: the turn's first two plain blows strike harder, the third does not.
{
    const b = board([
        hq('twin', { plus: 3, blows: 2 }), unit('a', 'red', [0, 0]), unit('b', 'red', [1, 0]), unit('c', 'red', [2, 0]),
        unit('x', 'grey', [0, 1], { hp: 40 }), unit('y', 'grey', [1, 1], { hp: 40 }), unit('z', 'grey', [2, 1], { hp: 40 }),
    ]);
    const plain = B.preview(b, B.byId(b, 'a'), B.byId(b, 'x')).dmg;
    assert.ok(B.act(b, 'feat', 'hq'));
    assert.equal(B.preview(b, B.byId(b, 'a'), B.byId(b, 'x')).dmg, plain + 3);
    assert.equal(B.preview(b, B.byId(b, 'a'), B.byId(b, 'x')).parts.twin, 3);
    assert.ok(B.act(b, 'attack', 'a', 'x'));
    assert.ok(B.act(b, 'attack', 'b', 'y'));
    assert.equal(B.preview(b, B.byId(b, 'c'), B.byId(b, 'z')).parts.twin, 0, 'two blows, no more');
}

// rally: thinned units within two tiles get men back, never past their strength.
{
    const b = board([
        hq('rally', { heal: 2, reach: 2 }), unit('a', 'red', [2, 0]), unit('far', 'red', [0, 5]), unit('x', 'grey', [3, 7]),
    ]);
    assert.equal(B.featBlock(b, B.byId(b, 'hq')), 'no-wounded');
    B.byId(b, 'a').hp = 9; B.byId(b, 'far').hp = 5;
    assert.ok(B.act(b, 'feat', 'hq'));
    assert.equal(B.byId(b, 'a').hp, 10);
    assert.equal(B.byId(b, 'far').hp, 5);
}

// raid: a ride past the enemy, and this turn a blow at a unit standing alone is harder.
{
    const b = board([
        unit('cav', 'red', [0, 0], { kind: 'cav', mv: 4, feat: { id: 'f', name: 'f', kind: 'raid', mv: 3, flank: 3 } }),
        unit('wall', 'grey', [0, 2]), unit('lone', 'grey', [2, 6], { hp: 30 }),
    ]);
    const cav = B.byId(b, 'cav'), lone = B.byId(b, 'lone');
    assert.ok(B.featReach(b, cav).some(t => t.r === 2 && t.c === 5), 'the preview reaches past the wall');
    assert.ok(B.act(b, 'feat', 'cav'));
    assert.ok(B.act(b, 'move', 'cav', 2, 5));
    assert.equal(B.preview(b, cav, lone).parts.flank, 3);
    B.act(b, 'end');
    assert.equal(cav.flank, 0);
    assert.equal(cav.mv, 4);
}

// charge: harder by the tiles ridden this turn, up to its cap, and answered.
{
    const b = board([
        unit('cav', 'red', [0, 0], { kind: 'cav', mv: 5, feat: { id: 'f', name: 'f', kind: 'charge', plus: 4 } }),
        unit('x', 'grey', [0, 6], { hp: 40 }),
    ]);
    const cav = B.byId(b, 'cav'), x = B.byId(b, 'x');
    assert.equal(B.featBlock(b, cav), 'still');
    assert.ok(B.act(b, 'move', 'cav', 0, 5));
    assert.equal(B.featMod(cav).plus, 4, 'five tiles ridden, four counted');
    const p = B.featPreview(b, cav, x);
    assert.equal(p.dmg, B.preview(b, cav, x).dmg + 4);
    assert.ok(p.counter > 0, 'the charge is answered');
    assert.ok(B.act(b, 'feat', 'cav', 'x'));
}
{
    const b = board([
        unit('cav', 'red', [0, 0], { kind: 'cav', feat: { id: 'f', name: 'f', kind: 'charge', plus: 4 } }), unit('x', 'grey', [0, 1], { hp: 40 }),
    ]);
    assert.equal(B.featBlock(b, B.byId(b, 'cav')), 'still', 'a charge from a standstill is none');
}

// close: the blow meets half the defender's own defence.
{
    const b = board([
        unit('tank', 'red', [0, 0], { feat: { id: 'f', name: 'f', kind: 'close', plus: 2 } }),
        unit('x', 'grey', [0, 1], { hp: 40, def: 5 }),
    ]);
    const tank = B.byId(b, 'tank'), x = B.byId(b, 'x');
    const p = B.featPreview(b, tank, x);
    assert.equal(p.parts.pierce, 2);
    assert.equal(p.dmg, B.preview(b, tank, x).dmg + 2 + 2);
    assert.ok(p.counter > 0);
}

// ── The kinds of 「조국 전선」 edition 14 and 「붉은 전선」 edition 11 ──
const FORT = Object.assign({ t: { name: '참호', cost: 2, def: 2, fort: 'line', cls: 'fort' }, f: { name: '숲', cost: 2, def: 1, cls: 'wood' } }, TERRAIN);
const gun = (kind, more = {}) => unit('gun', 'red', [3, 0], { kind: 'art', range: 2, feat: Object.assign({ id: 'f', name: 'f', kind }, more) });

// prep: every enemy in the guns' reach loses men (never the last), a trench under one is worn, the far one is whole.
{
    const b = board([gun('prep', { dmg: 3 }), unit('x', 'grey', [3, 1], { hp: 2 }), unit('y', 'grey', [2, 1]), unit('z', 'grey', [0, 7])],
        { map: ['........', '........', '.t......', '........'], terrain: FORT, lines: { line: { name: '선', rear: { rows: [0, 0], cols: [0, 0] } } } });
    const before = B.groundOf(b, 2, 1);
    // The ground it covers, any tile of which the screen takes as the press that uses it: the guns' reach on the board.
    assert.deepEqual(B.featField(b, B.byId(b, 'gun')).map(t => `${t.r},${t.c}`).sort(), ['1,0', '2,0', '2,1', '3,1', '3,2']);
    assert.ok(B.act(b, 'feat', 'gun'));
    assert.deepEqual(B.featField(b, B.byId(b, 'gun')), []);
    assert.equal(B.byId(b, 'x').hp, 1);
    assert.equal(B.byId(b, 'y').hp, 7);
    assert.equal(B.byId(b, 'z').hp, 10);
    assert.equal(B.groundOf(b, 2, 1), before - 1);
    assert.ok(B.byId(b, 'gun').acted);
}
{
    const b = board([gun('prep', { dmg: 3 }), unit('z', 'grey', [0, 7])]);
    assert.equal(B.featBlock(b, B.byId(b, 'gun')), 'no-target');
}

// creep: this turn an enemy within the guns' reach does not answer a blow; one beyond it does, and so does it the turn after.
{
    const b = board([
        gun('creep', { reach: 3 }), unit('a', 'red', [3, 2]), unit('c', 'red', [0, 6]),
        unit('x', 'grey', [3, 3], { hp: 40 }), unit('far', 'grey', [0, 7], { hp: 40 }),
    ]);
    assert.ok(B.preview(b, B.byId(b, 'a'), B.byId(b, 'x')).counter > 0);
    assert.ok(B.act(b, 'feat', 'gun'));
    assert.equal(B.preview(b, B.byId(b, 'a'), B.byId(b, 'x')).counter, 0);
    assert.ok(B.preview(b, B.byId(b, 'c'), B.byId(b, 'far')).counter > 0, 'beyond the curtain the enemy answers');
    assert.ok(B.preview(b, B.byId(b, 'x'), B.byId(b, 'a')).counter > 0, 'the enemy\'s own blows are answered');
    B.act(b, 'end');
    assert.ok(B.preview(b, B.byId(b, 'a'), B.byId(b, 'x')).counter > 0, 'for the one turn');
}

// spoil: the enemy in reach loses a man and stays where it is through its turn (it strikes what stands beside it); another marches.
{
    const b = board([
        gun('spoil', { reach: 4, dmg: 1 }), unit('a', 'red', [1, 1]),
        unit('x', 'grey', [3, 4], { role: 'push' }), unit('y', 'grey', [1, 2], { role: 'push' }), unit('z', 'grey', [0, 7], { role: 'push' }),
    ], { protect: { at: [3, 0], name: '거점' } });
    assert.ok(B.act(b, 'feat', 'gun'));
    assert.equal(B.byId(b, 'x').hp, 9);
    assert.equal(B.byId(b, 'z').hp, 10);
    B.act(b, 'end');
    const x = B.byId(b, 'x'), z = B.byId(b, 'z');
    assert.deepEqual([x.r, x.c], [3, 4], 'pinned');
    assert.notDeepEqual([z.r, z.c], [0, 7], 'out of reach, it marched');
    assert.ok(b.events.some(e => e.type === 'attack' && e.from === 'y' && e.to === 'a'), 'pinned, it still strikes the unit beside it');
    B.act(b, 'end');
    assert.notDeepEqual([B.byId(b, 'x').r, B.byId(b, 'x').c], [3, 4], 'the turn after it marches');
}

// direct: no ground counted, no answer.
{
    const b = board([gun('direct', { plus: 2 }), unit('x', 'grey', [2, 1], { hp: 40 })], { map: ['........', '........', '.t......', '........'], terrain: FORT, lines: { line: { name: '선', rear: { rows: [0, 0], cols: [0, 0] } } } });
    const g = B.byId(b, 'gun'), x = B.byId(b, 'x');
    const p = B.featPreview(b, g, x);
    assert.equal(p.dmg, B.preview(b, g, x).dmg + 2 + 2);
    assert.equal(p.counter, 0);
}

// rout: the target is thrown a tile straight back; with a unit behind it, it stays.
{
    const cav = more => unit('cav', 'red', [1, 1], { kind: 'cav', feat: { id: 'f', name: 'f', kind: 'rout', plus: 2 } });
    const b = board([cav(), unit('x', 'grey', [1, 2], { hp: 40 })]);
    assert.equal(B.featPreview(b, B.byId(b, 'cav'), B.byId(b, 'x')).dmg, B.preview(b, B.byId(b, 'cav'), B.byId(b, 'x')).dmg + 2);
    assert.ok(B.act(b, 'feat', 'cav', 'x'));
    assert.deepEqual([B.byId(b, 'x').r, B.byId(b, 'x').c], [1, 3]);
    assert.ok(b.events.some(e => e.type === 'fallback' && e.pushed));
    const held = board([cav(), unit('x', 'grey', [1, 2], { hp: 40 }), unit('y', 'grey', [1, 3])]);
    assert.ok(B.act(held, 'feat', 'cav', 'x'));
    assert.deepEqual([B.byId(held, 'x').r, B.byId(held, 'x').c], [1, 2]);
}

// trail: this turn the side crosses rough ground as open ground, the enemy does not; the unit that lays it is done.
{
    const b = board([
        unit('a', 'red', [0, 0], { feat: { id: 'f', name: 'f', kind: 'trail' } }), unit('m', 'red', [1, 0]), unit('x', 'grey', [3, 7]),
    ], { map: ['.fff....', '.fff....', '........', '........'], terrain: FORT });
    const can = (id, r, c) => B.reachable(b, B.byId(b, id)).some(t => t.r === r && t.c === c);
    assert.ok(!can('m', 1, 3));
    assert.ok(B.act(b, 'feat', 'a'));
    assert.ok(can('m', 1, 3) && B.byId(b, 'a').acted);
    assert.equal(B.enterCost(b, B.byId(b, 'x'), 0, 1), 2, 'the enemy wades as before');
    B.act(b, 'end');
    assert.ok(!can('m', 1, 3), 'for the one turn');
}

// parley: this turn a broken enemy unit gives up with two units beside it; without the summons it takes three.
{
    const units = () => [hq('parley', { ring: 2 }), unit('a', 'red', [0, 0]), unit('c', 'red', [1, 1]), unit('x', 'grey', [0, 1], { hp: 6, maxHp: 12 })];
    const plain = board(units());
    plain.units.find(u => u.id === 'x').maxHp = 20;
    assert.ok(!B.preview(plain, B.byId(plain, 'a'), B.byId(plain, 'x')).surrender);
    const b = board(units());
    b.units.find(u => u.id === 'x').maxHp = 20;
    assert.ok(B.act(b, 'feat', 'hq'));
    assert.ok(B.preview(b, B.byId(b, 'a'), B.byId(b, 'x')).surrender);
    assert.ok(B.act(b, 'attack', 'a', 'x'));
    assert.ok(b.events.some(e => e.type === 'surrender'));
}

// In each war, no two named commanders
// share a feat's kind (a commander may keep his own in two battles).
for (const id of ['great-patriotic-war', 'civil-war']) {
    const D = require(`../../public/js/war/scenarios/${id}.js`);
    const owner = {};
    for (const def of Object.values(D.battles)) {
        for (const u of def.units) {
            if (!u.feat || !u.person) continue;
            assert.ok(B.FEATS[u.feat.kind], `${id} ${u.id}: ${u.feat.kind}`);
            assert.ok(!owner[u.feat.kind] || owner[u.feat.kind] === u.person[1], `${id}: ${u.feat.kind} is ${owner[u.feat.kind]}'s and ${u.person[1]}'s`);
            owner[u.feat.kind] = u.person[1];
        }
    }
}

console.log('war-feats: each commander\'s own feat');
