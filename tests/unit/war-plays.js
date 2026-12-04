#!/usr/bin/env node
// Play logs of the war games (services/war-plays.js): a report is checked,
// and its log replayed by the game's engine, so the stored turn, phase and
// outcome are the rules' own; a forged log or a stranger's body is refused.
// @group game
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const D = require('../../public/js/war/scenarios/civil-war.js');
const G = require('../../public/js/war/engine.js').create(D);
const { normalize, replay, normalizeBattle, replayBattle, MAX_DECISIONS, MAX_MOVES } = require('../../services/war-plays');
const { isCurrent } = require('../../services/war-frozen');
const { requiresSessionStore } = require('../../config/route-policy');

const s = G.start();
G.act(s, 'choose', G.turnData(s).choice.history);
for (const inc of G.incidentsOf(s)) G.act(s, 'respond', inc.history);
G.act(s, 'alloc', 'east', 3);
G.act(s, 'settle');
const body = { runId: crypto.randomUUID(), attempt: 0, seq: 1, scenario: 'civil-war', save: JSON.parse(G.serialize(s)), narrow: true };

const play = normalize(body);
assert.ok(play, 'a report from the game');
// The browser's own id rides along when it is one; anything else is dropped.
assert.equal(play.device, null);
const dev = crypto.randomUUID();
assert.equal(normalize(Object.assign({}, body, { device: dev.toUpperCase() })).device, dev);
assert.equal(normalize(Object.assign({}, body, { device: 'me' })).device, null);
const r = replay(play);
assert.equal(r.replayed, s.log.length);
assert.equal(r.turn, s.turn);
assert.equal(r.phase, s.phase);
assert.equal(r.ended, false);
assert.equal(r.stats.workers, s.stats.workers);

// Refused: no run id, an unknown scenario, too long a log, a log the rules
// cannot replay.
for (const bad of [
    Object.assign({}, body, { runId: 'x' }),
    Object.assign({}, body, { scenario: 'nope' }),
    Object.assign({}, body, { attempt: -1 }),
    Object.assign({}, body, { save: Object.assign({}, body.save, { log: Array(MAX_DECISIONS + 1).fill(['settle']) }) }),
    Object.assign({}, body, { save: 'text' }),
]) assert.equal(normalize(bad), null);
assert.equal(replay(normalize(Object.assign({}, body, { save: Object.assign({}, body.save, { log: [['alloc', 'east', 99]] }) }))), null);
assert.equal(normalize(Object.assign({}, body, { save: Object.assign({}, body.save, { edition: 'x' }) })), null);
// A save of another version (a kept page's, services/war-frozen.js) is a
// report, but not of the running version: the route answers 204 and keeps
// nothing, and the engine here does not replay it.
for (const other of [{ rules: G.RULES - 1 }, { rules: G.RULES + 1 }, { edition: G.EDITION - 1 }, { edition: G.EDITION + 1 }, { edition: undefined }]) {
    const old = normalize(Object.assign({}, body, { save: Object.assign({}, body.save, other) }));
    assert.ok(old, `a report: ${JSON.stringify(other)}`);
    assert.equal(isCurrent(old.scenario, old.save), false);
    assert.equal(replay(old), null);
}
assert.ok(isCurrent(play.scenario, play.save));

// A war played to its end: the server's replay names the outcome.
const lost = G.start();
while (lost.phase !== 'done') {
    if (lost.phase === 'review') { G.act(lost, 'next'); continue; }
    if (lost.phase === 'battle') { assert.ok(G.act(lost, 'b:end')); continue; }
    const t = G.turnData(lost);
    if (!lost.plan.choice) G.act(lost, 'choose', t.choice.history);
    for (const inc of G.incidentsOf(lost)) if (!G.responseOf(lost, inc)) G.act(lost, 'respond', inc.history);
    G.activeFronts(lost).forEach(f => G.act(lost, 'alloc', f, 0));
    if (!G.act(lost, 'settle')) break;
}
const end = replay(normalize(Object.assign({}, body, { save: JSON.parse(G.serialize(lost)) })));
assert.equal(end.ended, true);
assert.equal(end.outcome, lost.outcome.kind);

// One battle on its own page: its moves replayed on the rehearsal.
{
    const b = G.rehearse('kazan');
    const from = b.log.length;
    assert.ok(G.act(b, 'b:end'));
    const half = { runId: crypto.randomUUID(), seq: 1, scenario: 'civil-war', battle: 'kazan', rules: b.rules, edition: b.edition, moves: b.log.slice(from), narrow: true };
    assert.ok(isCurrent('civil-war', normalizeBattle(half)));
    const mid = replayBattle(normalizeBattle(half));
    assert.deepEqual([mid.replayed, mid.turn, mid.ended, mid.result], [1, 2, false, null]);
    while (b.phase === 'battle') assert.ok(G.act(b, 'b:end'));
    const done = replayBattle(normalizeBattle(Object.assign({}, half, { seq: 2, moves: b.log.slice(from) })));
    assert.equal(done.ended, true);
    assert.equal(done.result, b.battles.kazan.result);
    assert.equal(done.stats.turns, b.battles.kazan.turns);
    assert.equal(done.replayed, b.log.length - from);
    // The final battle ends the war; its result is the battle's.
    const p = G.rehearse('perekop');
    const pFrom = p.log.length;
    while (p.phase === 'battle') assert.ok(G.act(p, 'b:end'));
    const final = replayBattle(normalizeBattle(Object.assign({}, half, { battle: 'perekop', moves: p.log.slice(pFrom) })));
    assert.equal(final.result, 'lost');
    // A move the rules refuse ends the replay there.
    const wrong = replayBattle(normalizeBattle(Object.assign({}, half, { moves: [['b:end'], ['b:move', 'nobody', 0, 0], ['b:end']] })));
    assert.equal(wrong.replayed, 1);
    // Refused: a battle without a page, a plan order among the moves, too
    // many moves, an edition that is not a number.
    for (const bad of [
        Object.assign({}, half, { battle: 'nope' }),
        Object.assign({}, half, { battle: 'toString' }),
        Object.assign({}, half, { moves: [['settle']] }),
        Object.assign({}, half, { moves: Array(MAX_MOVES + 1).fill(['b:end']) }),
        Object.assign({}, half, { runId: 'x' }),
        Object.assign({}, half, { edition: 'x' }),
    ]) assert.equal(normalizeBattle(bad), null);
    // A battle of another version (a kept page's, in the format it sends;
    // one without an edition is of the first): a report the route answers
    // 204 to and keeps nothing of, and nothing here replays it.
    for (const other of [{ rules: G.RULES - 1 }, { rules: G.RULES + 1 }, { edition: G.EDITION - 1 }, { edition: G.EDITION + 1 }, { edition: undefined }]) {
        const old = normalizeBattle(Object.assign({}, half, other));
        assert.ok(old, `a battle report: ${JSON.stringify(other)}`);
        assert.equal(isCurrent(old.scenario, old), false);
        assert.equal(replayBattle(old), null);
    }
}

// The route takes anonymous writes without the session store.
assert.equal(requiresSessionStore({ method: 'POST', path: '/games/plays' }), false);
assert.equal(requiresSessionStore({ method: 'POST', path: '/games/plays/battle' }), false);
console.log('war plays: reports checked and replayed');
