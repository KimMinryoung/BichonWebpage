#!/usr/bin/env node
// The war games' measuring tools still work (scripts/war-balance.js, its
// baseline scripts/war-baseline.json, scripts/war-campaign.js). They are run
// by hand, so a change to the rules that breaks a bot would show only at the
// next measure or the next golden recording (tests/lib/war-golden.js fights
// with the ordinary player). Here the ordinary player fights every battle of
// both wars once: it ends each battle, every order it gives is one the rules
// take, the same seed gives the same battle, and the board it was handed is
// left as it was. The baseline is of the running version and of its battles.
// Not a measure of difficulty (that is the tools' own work, by hand).
// @group game
const assert = require('node:assert/strict');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const Engine = require('../../public/js/war/engine.js');
const Balance = require('../../scripts/war-balance.js');
const baseline = require('../../scripts/war-baseline.json');

let fought = 0;
for (const id of ['civil-war', 'great-patriotic-war']) {
    const D = require(`../../public/js/war/scenarios/${id}.js`);
    const G = Engine.create(D);
    for (const battle of Object.keys(D.battles)) {
        const s = G.rehearse(battle);
        assert.ok(s && s.phase === 'battle' && s.battle.def.id === battle, `${id} ${battle}: the rehearsal opens its board`);
        const before = JSON.stringify(s.battle.units.map(u => [u.id, u.r, u.c, u.hp]));
        Balance.reseed(7);
        const end = Balance.ordinaryBattle(s.battle);
        assert.ok(end.result === 'won' || end.result === 'lost', `${id} ${battle}: the battle ends`);
        assert.ok(end.orders.length > 0 && end.turns >= 1, `${id} ${battle}: orders were given`);
        assert.equal(JSON.stringify(s.battle.units.map(u => [u.id, u.r, u.c, u.hp])), before, `${id} ${battle}: the bot plays on a copy`);
        assert.ok(s.battle.turn === 1 && !s.battle.result, `${id} ${battle}: the bot plays on a copy`);
        Balance.reseed(7);
        assert.deepEqual(Balance.ordinaryBattle(s.battle).orders, end.orders, `${id} ${battle}: the same seed, the same battle`);
        // The orders are the rules' own: the engine takes each, and the battle ends as the bot saw it end.
        const board = s.battle;
        end.orders.forEach((order, i) => assert.ok(s.battle === board && G.act(s, 'b:' + order[0], ...order.slice(1)), `${id} ${battle}: order ${i} ${JSON.stringify(order)} is refused`));
        assert.equal(board.result || 'lost', end.result, `${id} ${battle}: the engine's result is the bot's`);
        fought++;
    }
    // The baseline was measured on this version, on these battles (after a new edition:
    // node scripts/war-baseline.js --write, with the golden masters' --write).
    const kept = baseline.scenarios[id];
    assert.ok(kept, `${id}: no baseline`);
    assert.deepEqual([kept.rules, kept.edition], [G.RULES, G.EDITION], `${id}: the baseline is of rules ${kept.rules} edition ${kept.edition}, the game of rules ${G.RULES} edition ${G.EDITION}: measure again (nice node scripts/war-baseline.js --write)`);
    assert.deepEqual([...new Set(Object.values(kept.results).map(r => r.battle))].sort(), Object.keys(D.battles).sort(), `${id}: the baseline's battles are the game's`);
    for (const [key, r] of Object.entries(kept.results)) assert.ok(r.runs === baseline.runs && r.wins >= 0 && r.wins <= r.runs, `${id} ${key}: a win rate`);
}

// The campaign's measure plays a war through, for each scenario (a process each: the tool reads its scenario from its arguments).
for (const id of ['civil-war', 'great-patriotic-war']) {
    const run = spawnSync(process.execPath, [path.join(__dirname, '..', '..', 'scripts', 'war-campaign.js'), 'history', 'opposite', `--scenario=${id}`], { encoding: 'utf8' });
    assert.equal(run.status, 0, `${id}: war-campaign fails\n${run.stderr}`);
    assert.match(run.stdout, /history\s+1판 · 패배 0 /, `${id}: played as history answered, the competent plan does not lose the war`);
    assert.match(run.stdout, /opposite\s+1판 · 패배 [01] /, `${id}: the other answers play to an end`);
}
console.log(`war-balance: the ordinary player ends ${fought} battles by the rules, the baseline is the running version's, the campaign measure runs`);
