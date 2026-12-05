#!/usr/bin/env node
// The enemy's named men and the player's aces (public/js/war/battle.js
// 「Gifts and aces」, 「조국 전선」 edition 8), on small boards: fanatic and
// stand (no surrender), fortress (lighter blows), mutual (a corps shoulder
// to shoulder), fallback (a step back when struck), twice (two actions on
// its turn), snipe (a first shot, once), a raid's pick (the weakest unit
// besides), and the wings' hunter, nine, escort and again.
// @group game
const assert = require('node:assert/strict');
const B = require('../../public/js/war/battle.js');

const TERRAIN = { '.': { name: '들', cost: 1, def: 0, cls: 'steppe' } };
const board = (units, more = {}) => B.start(Object.assign({
    id: 'test', sides: { player: 'red', enemy: 'grey' }, map: ['........', '........', '........', '........'],
    terrain: TERRAIN, goals: [], lines: {}, sectors: {}, turnLimit: 6, units,
}, more), {}, null);
const unit = (id, side, at, extra = {}) => Object.assign({ id, side, name: id, kind: 'inf', at, hp: 10, atk: 6, def: 2, mv: 3 }, extra);
const gift = (kind, more = {}) => ({ gift: Object.assign({ id: 'g', name: 'g', kind, who: ['x', 'x'], text: '' }, more) });

// stand and fanatic: ringed and broken, the unit does not lay down its arms; a fanatic's thinned ranks strike whole.
for (const kind of ['stand', 'fanatic']) {
    const ring = [unit('a', 'red', [0, 1]), unit('b', 'red', [1, 0]), unit('c', 'red', [1, 2]), unit('d', 'red', [2, 1])];
    const plain = board(ring.concat(unit('x', 'grey', [1, 1], { hp: 10 })));
    B.byId(plain, 'x').hp = 4;
    assert.ok(B.preview(plain, B.byId(plain, 'a'), B.byId(plain, 'x')).surrender || B.yields(plain, B.byId(plain, 'x'), 2));
    const b = board(ring.concat(unit('x', 'grey', [1, 1], Object.assign({ hp: 10 }, gift(kind)))));
    const x = B.byId(b, 'x');
    x.hp = 4;
    assert.equal(B.yields(b, x, 2), false, kind);
    const whole = B.hitParts(b, x, B.byId(b, 'a')).share;
    assert.equal(whole, kind === 'fanatic' ? 1 : 0.6 + 0.4 * 0.4);
}

// fortress: every blow on it is lighter. mutual: beside another of the corps a unit defends better, apart it does not.
{
    const b = board([unit('a', 'red', [0, 0]), unit('x', 'grey', [0, 1], Object.assign({ hp: 30 }, gift('fortress', { cut: 1 }))), unit('y', 'grey', [3, 7], { hp: 30 })]);
    const a = B.byId(b, 'a');
    const bare = B.hitParts(b, a, Object.assign({}, B.byId(b, 'x'), { gift: null })).total;
    assert.equal(B.hitParts(b, a, B.byId(b, 'x')).total, bare - 1);
    assert.equal(B.hitParts(b, a, B.byId(b, 'x')).shield, 1);
    assert.ok(!('shield' in B.hitParts(b, B.byId(b, 'x'), a)));
}
{
    const corps = gift('mutual', { units: ['x', 'y', 'z'], def: 1 });
    const b = board([unit('a', 'red', [0, 0]), unit('x', 'grey', [0, 1], { hp: 30 }), unit('y', 'grey', [0, 2], Object.assign({ hp: 30 }, corps)), unit('z', 'grey', [3, 7], { hp: 30 })]);
    assert.equal(B.shieldOf(b, B.byId(b, 'x')), 1);
    assert.equal(B.shieldOf(b, B.byId(b, 'z')), 0, 'apart from the others');
    B.byId(b, 'y').hp = 0;
    assert.equal(B.shieldOf(b, B.byId(b, 'x')), 0, 'the corps is gone with its bearer');
}

// fallback: struck by the player and standing, a step toward its rear, once a turn.
{
    const b = board([unit('a', 'red', [1, 1]), unit('c', 'red', [0, 2]), unit('x', 'grey', [1, 2], Object.assign({ hp: 40 }, gift('fallback', { to: [1, 7] })))]);
    assert.ok(B.act(b, 'attack', 'a', 'x'));
    const x = B.byId(b, 'x');
    assert.deepEqual([x.r, x.c], [1, 3]);
    assert.ok(b.events.some(e => e.type === 'fallback'));
    assert.ok(B.act(b, 'move', 'c', 0, 3));
    assert.ok(B.act(b, 'attack', 'c', 'x'));
    assert.deepEqual([x.r, x.c], [1, 3], 'one step a turn');
}

// twice: on its turn the unit acts twice (two blows on the unit beside it), on another once.
{
    const blows = turns => {
        const b = board([unit('a', 'red', [0, 0], { hp: 40 }), unit('x', 'grey', [0, 1], Object.assign({ role: 'hold' }, gift('twice', { turns })))]);
        assert.equal(B.giftsDue(b).length, turns.includes(1) ? 1 : 0);
        B.act(b, 'end');
        return b.events.filter(e => e.type === 'attack' && e.from === 'x').length;
    };
    assert.equal(blows([1]), 2);
    assert.equal(blows([3]), 1);
}

// snipe: once, the hunted arm within reach is struck first with no answer; then never again.
{
    const b = board([unit('t', 'red', [0, 0], { kind: 'tank', hp: 30 }), unit('i', 'red', [1, 2], { hp: 30 }),
        unit('x', 'grey', [0, 2], Object.assign({ kind: 'tank', role: 'hold' }, gift('snipe', { range: 2, vs: ['tank'], plus: 2 })))]);
    const x = B.byId(b, 'x'), t = B.byId(b, 't');
    const plain = B.hitParts(b, x, t).total;
    assert.deepEqual(B.giftsDue(b).map(g => g.unit.id), ['x']);
    B.act(b, 'end');
    assert.equal(t.hp, 30 - plain - 2);
    assert.equal(x.hp, 10, 'no answer');
    assert.ok(b.events.some(e => e.type === 'gift' && e.to === 't'));
    assert.equal(B.giftsDue(b).length, 0);
    B.act(b, 'end');
    assert.ok(!b.events.some(e => e.type === 'gift'), 'once a battle');
}

// A raid's pick: beside its listed target the weakest other unit. The fighters' hunter and nine; the strike wings' escort and again.
{
    const units = [unit('a', 'red', [0, 0]), unit('w', 'red', [1, 0], { hp: 5 }), unit('s', 'red', [2, 0]), unit('x', 'grey', [3, 7], { hp: 30, role: 'hold' })];
    const air = { turns: [1, 2, 3, 4], units: ['a'], atk: 2, ace: { id: 'r', kind: 'pick', who: ['x', 'x'] } };
    const wing = ace => [{ id: 'f', name: 'f', kind: 'fighter', hp: 3, ace }];
    const b = board(units, { air });
    assert.deepEqual(B.raidDue(b)[0].units.map(u => u.id), ['a', 'w']);
    B.act(b, 'end');
    assert.deepEqual(b.events.filter(e => e.type === 'air').map(e => e.id), ['a', 'w']);
    // hunter: covered on turn 1, the raids of the two turns after are lighter, the third whole again.
    const h = board(units, { air, wings: wing({ id: 'h', kind: 'hunter', cut: 1, turns: 2 }) });
    assert.ok(B.act(h, 'cover', 'f'));
    B.act(h, 'end');
    assert.ok(h.events.some(e => e.type === 'air-off'));
    B.act(h, 'end');
    assert.deepEqual(h.events.filter(e => e.type === 'air').map(e => e.dmg), [1, 1]);
    B.act(h, 'end');
    B.act(h, 'end');
    assert.deepEqual(h.events.filter(e => e.type === 'air').map(e => e.dmg), [2, 2]);
    // nine: the first cover costs no plane and no raid comes after it.
    const n = board(units, { air, wings: wing({ id: 'n', kind: 'nine' }) });
    assert.ok(B.act(n, 'cover', 'f'));
    assert.equal(n.wings[0].hp, 3);
    B.act(n, 'end'); B.act(n, 'end');
    assert.ok(!n.events.some(e => e.type === 'air') && n.events.some(e => e.type === 'air-off'));
    assert.equal(B.raidDue(n)[0].units.length, 0);
    // escort: a heavier strike. again: once, a second flight in the turn.
    const strike = ace => board(units, { wings: [{ id: 's', name: 's', kind: 'strike', hp: 4, atk: 4, ace }] });
    const plain = strike(null), e = strike({ id: 'e', kind: 'escort', plus: 1 }), g = strike({ id: 'k', kind: 'again' });
    const dmg = bb => B.wingPreview(bb, bb.wings[0], B.byId(bb, 'x')).dmg;
    assert.equal(dmg(e), dmg(plain) + 1);
    assert.ok(B.act(g, 'sortie', 's', 'x'));
    assert.ok(B.act(g, 'sortie', 's', 'x'), 'the ace flies again');
    assert.equal(B.act(g, 'sortie', 's', 'x'), false);
    B.act(g, 'end');
    assert.ok(B.act(g, 'sortie', 's', 'x'));
    assert.equal(B.act(g, 'sortie', 's', 'x'), false, 'once a battle');
}

// 「붉은 전선」's kinds. unshaken: thinned ranks strike whole. raider: harder against its arms. pounce: harder
// against a unit on the ground beyond the ford. outflank: on its turn the unit appears behind the line, then acts.
// A snipe may wait for a unit past a column.
{
    const b = board([unit('a', 'red', [0, 0], { hp: 30 }), unit('g', 'red', [1, 1], { kind: 'art', hp: 30 }),
        unit('x', 'grey', [0, 1], gift('unshaken')), unit('y', 'grey', [1, 2], gift('raider', { vs: ['art'], plus: 2 })),
        unit('z', 'grey', [1, 0], gift('pounce', { rows: [0, 0], cols: [0, 3], plus: 3 }))]);
    const [a, g, x, y, z] = ['a', 'g', 'x', 'y', 'z'].map(id => B.byId(b, id));
    x.hp = 5;
    assert.equal(B.hitParts(b, x, a).share, 1);
    assert.equal(B.hitParts(b, y, g).gifted, 2);
    assert.ok(!('gifted' in B.hitParts(b, y, a)));
    assert.equal(B.hitParts(b, z, a).gifted, 3);
    assert.ok(!('gifted' in B.hitParts(b, z, g)), 'the gun stands outside the ground');
}
{
    const b = board([unit('a', 'red', [0, 0], { hp: 30 }), unit('x', 'grey', [3, 7], Object.assign({ role: 'hold' }, gift('outflank', { turn: 2, to: [0, 0] })))]);
    assert.equal(B.giftsDue(b).length, 0);
    B.act(b, 'end');
    assert.deepEqual([B.byId(b, 'x').r, B.byId(b, 'x').c], [3, 7]);
    assert.equal(B.giftsDue(b).length, 1, 'told the turn it comes');
    B.act(b, 'end');
    const x = B.byId(b, 'x');
    assert.equal(Math.abs(x.r) + Math.abs(x.c), 1, 'beside the tile it made for, which was taken');
    assert.ok(b.events.some(e => e.type === 'gift' && e.from) && b.events.some(e => e.type === 'attack' && e.from === 'x'), 'and it strikes from there');
}
{
    const b = board([unit('a', 'red', [0, 0], { hp: 30 }), unit('x', 'grey', [0, 2], Object.assign({ kind: 'art', range: 2, role: 'hold' }, gift('snipe', { range: 3, from: 1, plus: 2 })))]);
    assert.equal(B.giftsDue(b).length, 0, 'not yet past the column');
    assert.ok(B.act(b, 'move', 'a', 1, 1));
    assert.equal(B.giftsDue(b).length, 1);
}
{
    const D = require('../../public/js/war/scenarios/civil-war.js');
    const KINDS = ['outflank', 'raider', 'snipe', 'unshaken', 'twice', 'pounce'];
    const seen = new Set();
    for (const [id, def] of Object.entries(D.battles)) {
        const b = B.start(def, {}, null);
        for (const u of b.units.concat(b.pending).filter(x => x.gift)) {
            seen.add(u.gift.kind);
            assert.ok(KINDS.includes(u.gift.kind) && D.portraits[u.gift.who[1]] && u.gift.text && u.gift.history && u.side === b.sides.enemy, `${id} ${u.id}`);
            if (u.gift.to) assert.ok(B.inside ? B.inside(b, ...u.gift.to) : def.map[u.gift.to[0]][u.gift.to[1]], `${id} ${u.id}: where it appears`);
        }
    }
    assert.deepEqual([...seen].sort(), KINDS.slice().sort());
}

// stairs: the wing's cover costs the enemy's fighters two planes. night: the enemy's sky does not touch the wing.
{
    const units = [unit('a', 'red', [0, 0]), unit('x', 'grey', [3, 7], { hp: 30, role: 'hold' })];
    const sky = { sky: 2, skyWing: { name: 'f', hp: 4 } };
    const b = board(units, Object.assign({ wings: [{ id: 'f', name: 'f', kind: 'fighter', hp: 3, ace: { id: 's', kind: 'stairs' } },
        { id: 'n', name: 'n', kind: 'strike', hp: 4, atk: 3, ace: { id: 'n', kind: 'night' } }, { id: 'd', name: 'd', kind: 'strike', hp: 4, atk: 3 }] }, sky));
    const x = B.byId(b, 'x');
    const night = B.wingPreview(b, B.wingOf(b, 'n'), x), day = B.wingPreview(b, B.wingOf(b, 'd'), x);
    assert.ok(!night.bare && night.loss === 1 && day.bare && day.loss === 3 && night.dmg > day.dmg);
    assert.ok(B.act(b, 'cover', 'f'));
    assert.equal(b.foeWings.find(w => w.kind === 'fighter').hp, 2);
    B.act(b, 'end');
    assert.ok(B.act(b, 'cover', 'f'));
    assert.equal(B.skyOf(b), 0, 'two covers and the sky is open');
}

// tally: each cover of the wing makes the enemy's raids a point lighter for the rest of the battle.
{
    const units = [unit('a', 'red', [0, 0], { hp: 9 }), unit('x', 'grey', [3, 7], { hp: 30, role: 'hold' })];
    const b = board(units, { air: { turns: [1, 2, 3], units: ['a'], atk: 3 }, wings: [{ id: 'f', name: 'f', kind: 'fighter', hp: 1, ace: { id: 't', kind: 'tally', cut: 1 } }] });
    const raid = B.raidsOf(b.def)[0];
    assert.equal(B.raidDmg(b, raid, B.byId(b, 'a')), 3);
    assert.ok(B.act(b, 'cover', 'f'));
    B.act(b, 'end');
    assert.equal(B.byId(b, 'a').hp, 9, 'the covered turn: no raid');
    assert.equal(B.raidDmg(b, raid, B.byId(b, 'a')), 2);
    B.act(b, 'end');
    assert.equal(B.byId(b, 'a').hp, 7, 'the next raid is a point lighter');
}

// A season's prelude (engine.js): the Kuban is fought before Kursk; its win sends a wing more to Kursk.
{
    const D = require('../../public/js/war/scenarios/great-patriotic-war.js');
    const G = require('../../public/js/war/engine.js').create(D);
    const s = G.rehearse('kuban');
    assert.equal(G.turnData(s).id, 'kursk');
    assert.equal(s.battle.def.id, 'kuban');
    assert.equal(G.nextBattleOf(Object.assign({}, s, { battles: {} })).id, 'kuban');
    assert.ok(G.act(s, 'assume'));
    assert.equal(s.battle.def.id, 'kursk', 'then the season\'s own battle');
    assert.ok(s.flags.kubanWon && s.battle.wings.some(w => w.id === 'w4s'));
    assert.equal(G.nextBattleOf(s).id, 'kursk');
    // Lost, the Kuban sends nothing.
    const l = G.rehearse('kuban');
    for (let i = 0; i < 12 && l.battle.def.id === 'kuban'; i++) G.act(l, 'b:end');
    assert.equal(l.battle.def.id, 'kursk');
    assert.equal(l.battles.kuban.result, 'lost');
    assert.ok(!l.flags.kubanWon && !l.battle.wings.some(w => w.id === 'w4s'));
}

// airlift: while the enemy holds the strip the garrison gets a man back each enemy turn, and it does not give up; the strip lost, no more.
{
    const lift = { id: 'lift', name: 'lift', kind: 'airlift', at: [3, 7], heal: 1, who: ['x', 'x'] };
    const b = B.start({
        id: 'test', sides: { player: 'red', enemy: 'grey' }, map: ['........', '........', '........', '........'],
        terrain: { '.': { name: '들', cost: 1, def: 0, cls: 'steppe' } }, goals: [], lines: {}, sectors: {}, turnLimit: 6,
        units: [
            { id: 'a', side: 'red', name: 'a', kind: 'inf', at: [0, 0], hp: 10, atk: 6, def: 2, mv: 3 },
            { id: 'hq', side: 'grey', name: 'hq', kind: 'inf', at: [3, 6], hp: 10, atk: 4, def: 2, mv: 2, role: 'field', reach: 0, gift: lift },
            { id: 'strip', side: 'grey', name: 'strip', kind: 'inf', at: [3, 7], hp: 10, atk: 4, def: 2, mv: 2, role: 'field', reach: 0 },
        ],
    }, {}, null);
    const hq = B.byId(b, 'hq');
    hq.hp = 4;
    assert.ok(!B.yields(b, hq, 2), 'it does not give up');
    B.act(b, 'end');
    assert.equal(hq.hp, 5);
    assert.ok(b.events.some(e => e.type === 'gift' && e.heal === 1));
    B.byId(b, 'strip').hp = 0;
    B.act(b, 'end');
    assert.equal(hq.hp, 5, 'the strip lost, nothing lands');
}

// low: a wing brought in low counts the target's ground one less.
{
    const mk = ace => B.start({
        id: 'test', sides: { player: 'red', enemy: 'grey' }, map: ['.C......', '........'],
        terrain: { '.': { name: '들', cost: 1, def: 0, cls: 'steppe' }, C: { name: '시가', cost: 2, def: 3, cls: 'town' } }, goals: [], lines: {}, sectors: {}, turnLimit: 6,
        units: [{ id: 'a', side: 'red', name: 'a', kind: 'inf', at: [1, 7], hp: 10, atk: 6, def: 2, mv: 3 }, { id: 'x', side: 'grey', name: 'x', kind: 'inf', at: [0, 1], hp: 20, atk: 4, def: 2, mv: 2 }],
        wings: [{ id: 's', name: 's', kind: 'strike', hp: 4, atk: 5, ace }],
    }, {}, null);
    const dmg = bb => B.wingPreview(bb, bb.wings[0], B.byId(bb, 'x')).dmg;
    assert.equal(dmg(mk(null)), 2);
    assert.equal(dmg(mk({ id: 'p', kind: 'low', who: ['p', 'p'] })), 3);
}

// 「조국 전선」: every gift and ace is of a kind the engine knows and names a man with a face.
{
    const D = require('../../public/js/war/scenarios/great-patriotic-war.js');
    const KINDS = ['fanatic', 'stand', 'fortress', 'mutual', 'fallback', 'twice', 'snipe', 'airlift'], WINGS = ['hunter', 'nine', 'escort', 'again', 'stairs', 'night', 'tally', 'low'];
    let gifts = 0, aces = 0;
    for (const [id, def] of Object.entries(D.battles)) {
        const b = B.start(def, { twoBlows: true }, null);
        for (const u of b.units.concat(b.pending).filter(x => x.gift)) {
            gifts++;
            assert.ok(KINDS.includes(u.gift.kind) && D.portraits[u.gift.who[1]] && u.gift.text && u.gift.history, `${id} ${u.id}`);
            assert.ok(u.side === b.sides.enemy, `${id} ${u.id}: the enemy's`);
            for (const o of u.gift.units || []) assert.ok(def.units.some(x => x.id === o), `${id} ${u.id}: ${o}`);
        }
        for (const w of b.wings.filter(x => x.ace)) { aces++; assert.ok(WINGS.includes(w.ace.kind) && D.portraits[w.ace.who[1]] && w.ace.text, `${id} ${w.id}`); }
    }
    assert.equal(gifts, 8);
    assert.equal(aces, 8);
    assert.equal(B.raidsOf(B.start(D.battles.stalingrad, {}, null).def)[0].ace.kind, 'pick');
}

console.log('war-gifts: the enemy\'s named men and the aces');
