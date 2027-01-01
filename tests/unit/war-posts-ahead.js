#!/usr/bin/env node
// The post alarm's forecast (public/js/war/battle.js postsAhead): the empty
// posts the enemy enters within its next turns if the player gives no more
// orders, found by playing those turns on a copy of the board. It leaves the
// board as it was, names the turn, the unit and its road, and on every
// battle of both wars foretells exactly what the rules then do when the
// player only ends turns.
// @group game
const assert = require('node:assert/strict');
const B = require('../../public/js/war/battle.js');

const TERRAIN = { '.': { name: '들', cost: 1, def: 0, cls: 'steppe' } };
const board = (units, more = {}) => B.start(Object.assign({
    id: 'test', sides: { player: 'red', enemy: 'grey' }, map: ['.........', '.........', '.........'],
    terrain: TERRAIN, goals: [], lines: {}, sectors: {}, turnLimit: 9, units,
}, more), {}, null);
const unit = (id, side, kind, at, extra = {}) => Object.assign({ id, side, name: id, kind, at, hp: 10, atk: 6, def: 2, mv: 3 }, extra);
const state = b => JSON.stringify(b, (k, v) => (k === 'def' || k === 'supplyCache' ? undefined : v));

// A raider two turns from an empty post: foretold two turns ahead with its
// road, then one; a unit on the post, and nothing is foretold.
{
    const post = { at: [1, 0], name: '역' };
    const b = board([unit('home', 'red', 'inf', [2, 2]), unit('r', 'grey', 'cav', [0, 7], { role: 'raid', mv: 4 })], { protect: post });
    const was = state(b);
    const two = B.postsAhead(b, 2);
    assert.equal(state(b), was, 'the board is left as it was');
    assert.equal(two.length, 1);
    assert.equal(two[0].post.name, '역');
    assert.equal(two[0].turns, 2);
    assert.equal(two[0].by, 'r');
    assert.deepEqual(two[0].path[0], [0, 7], 'the road starts where the raider stands');
    assert.deepEqual(two[0].path[two[0].path.length - 1], [1, 0], 'and ends on the post');
    assert.deepEqual(B.postsAhead(b, 1), [], 'not within one turn');
    assert.ok(B.act(b, 'end'));
    assert.equal(B.postsAhead(b, 2)[0].turns, 1, 'a turn later it is the turn now ending');
    assert.ok(B.act(b, 'move', 'home', 1, 0));
    assert.deepEqual(B.postsAhead(b, 2), [], 'a unit on the post: nothing to foretell');
}

// Every battle of both wars, the player only ending turns: what is foretold
// for the turn now ending is what happens, and the board is never touched.
let turns = 0, falls = 0;
for (const id of ['civil-war', 'great-patriotic-war']) {
    const D = require(`../../public/js/war/scenarios/${id}.js`);
    const G = require('../../public/js/war/engine.js').create(D);
    for (const battle of Object.keys(D.battles)) {
        const s = G.rehearse(battle);
        if (!s || !s.battle) continue;
        const b = s.battle;
        for (let i = 0; i < 14 && !b.result && s.battle === b; i++) {
            const was = state(b);
            const ahead = B.postsAhead(b, 2);
            assert.equal(state(b), was, `${battle} turn ${b.turn}: the board is left as it was`);
            const open = B.postsOf(b.def).filter(p => !B.unitAt(b, p.at[0], p.at[1]));
            const turn = b.turn;
            assert.ok(G.act(s, 'b:end'));
            turns++;
            for (const p of open) {
                const u = B.unitAt(b, p.at[0], p.at[1]);
                const fell = Boolean(u && B.isEnemy(b, u));
                const told = ahead.find(a => a.post === p && a.turns === 1);
                assert.equal(Boolean(told), fell, `${battle} turn ${turn}: ${p.name}`);
                if (told) { assert.equal(told.by, u.id); falls++; }
            }
        }
    }
}
assert.ok(falls > 0, 'some post falls on an idle board');
console.log(`war-posts-ahead: ${turns} idle turns of both wars foretold as the rules played them, ${falls} posts entered`);
