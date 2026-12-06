#!/usr/bin/env node
// The war games' condition language (public/js/war/cond.js) on a state of
// its own: every key and every comparison, whether a scenario uses it yet
// or not, and the refusal of a key or a comparison it does not know.
// @group game
const assert = require('node:assert/strict');
const Cond = require('../../public/js/war/cond.js');

const s = {
    turn: 3, flags: { peace: true }, stats: { workers: 40 },
    plan: { choice: 'hold', cards: [{ id: 'train', target: 'east' }, { id: 'levy' }], commissar: { east: true, west: false }, alloc: { east: 2 } },
};
const ctx = { turnId: 'autumn', front: 'east', free: 1, won: true, historyDiff: -2 };
const holds = (cond, more) => Cond.holds(s, cond, Object.assign({}, ctx, more));

// The comparisons, each on both sides of its edge.
for (const [op, below, at, above] of [['<', true, false, false], ['<=', true, true, false], ['>', false, false, true], ['>=', false, true, true], ['==', false, true, false], ['!=', true, false, true]]) {
    assert.deepEqual([39, 40, 41].map(n => holds({ stat: ['workers', op, n] })), [above, at, below], `40 ${op} 39, 40, 41`);
}
assert.throws(() => holds({ stat: ['workers', '=', 40] }), /unknown comparison/);

// The keys.
assert.ok(holds(null) && holds({}));
assert.ok(holds({ flag: 'peace' }) && !holds({ flag: 'war' }));
assert.ok(holds({ noFlag: 'war' }) && !holds({ noFlag: 'peace' }));
assert.ok(holds({ choice: 'hold' }) && !holds({ choice: 'withdraw' }));
assert.ok(holds({ turn: 'autumn' }) && holds({ turn: ['spring', 'autumn'] }) && !holds({ turn: 'spring' }));
assert.ok(holds({ turnMin: 3 }) && !holds({ turnMin: 4 }));
assert.ok(holds({ card: 'train' }) && !holds({ card: 'train' }, { front: 'west' }) && !holds({ card: 'levy' }), 'a card sent to this front');
assert.ok(holds({ played: 'levy' }) && holds({ played: 'train' }) && !holds({ played: 'cheka' }));
assert.ok(holds({ leader: true }) && holds({ leader: false }, { front: 'west' }) && !holds({ leader: true }, { front: 'west' }));
assert.ok(holds({ alloc: ['>=', 2] }) && holds({ alloc: ['==', 0] }, { front: 'west' }));
assert.ok(holds({ reserve: ['==', 1] }) && !holds({ reserve: ['>', 1] }));
assert.ok(holds({ won: true }) && !holds({ won: false }) && holds({ won: false }, { won: undefined }));
assert.ok(holds({ historyDiff: ['<', 0] }) && !holds({ historyDiff: ['>=', 0] }));
assert.ok(holds({ not: { flag: 'war' } }) && !holds({ not: { flag: 'peace' } }));
assert.ok(holds({ all: [{ flag: 'peace' }, { turnMin: 3 }] }) && !holds({ all: [{ flag: 'peace' }, { turnMin: 4 }] }));
assert.ok(holds({ any: [{ flag: 'war' }, { turnMin: 3 }] }) && !holds({ any: [{ flag: 'war' }, { turnMin: 4 }] }) && !holds({ any: [] }));
// Several keys in one condition must all hold.
assert.ok(holds({ flag: 'peace', choice: 'hold' }) && !holds({ flag: 'peace', choice: 'withdraw' }));
// Out of the plan (a review, an ending) the plan's keys do not hold.
const done = Object.assign({}, s, { plan: null });
assert.ok(!Cond.holds(done, { choice: 'hold' }, ctx) && !Cond.holds(done, { played: 'levy' }, ctx) && Cond.holds(done, { alloc: ['==', 0] }, ctx));
assert.throws(() => holds({ flags: 'peace' }), /unknown condition key/);
// Every key the language has is tried above.
const tried = ['flag', 'noFlag', 'choice', 'turn', 'turnMin', 'card', 'played', 'leader', 'alloc', 'reserve', 'stat', 'won', 'historyDiff', 'not', 'all', 'any'];
assert.deepEqual(Object.keys(Cond.KEYS).sort(), tried.slice().sort(), 'a new key: try it here');

console.log('war-cond: every key and comparison');
