#!/usr/bin/env node
// The war games' sound (public/js/war/ui/sound.js): which cue a battle's
// events ask for, the fallback from a variant to the bare name, and the
// scenario check of ui.sounds. No audio is played here.
// @group game
const assert = require('node:assert/strict');
const S = require('../../public/js/war/ui/sound.js');
const { checkScenario } = require('../lib/war-scenario-check.js');

const b = { units: [
    { id: 'tank', kind: 'tank', feat: { id: 'f1', kind: 'barrage' } },
    { id: 'rifle', kind: 'inf' },
    { id: 'train', kind: 'art', rail: true },
] };

// Events become cues in order, the most particular name first.
assert.deepEqual(S.cuesOf(b, [
    { type: 'move', id: 'rifle' },
    { type: 'feat', id: 'tank', feat: 'f1' },
    { type: 'attack', from: 'tank', to: 'rifle', dmg: 3 },
    { type: 'fall', id: 'rifle' },
    { type: 'air', id: 'rifle', mine: true },
    { type: 'turned', line: 'x' },
    { type: 'reserve', sector: 's' },
    { type: 'move', id: 'train' },
]), [
    ['move.inf', 'move'], ['feat.barrage', 'feat'], ['attack.tank', 'attack'], ['fall.inf', 'fall'], ['air.mine', 'air'], ['turned'], ['move.rail', 'move.art', 'move'],
]);

// Units cut off sound once a side (the player's own: cut.mine), and so does hunger, however many in one order.
const sided = { sides: { player: 'red', enemy: 'white' }, units: [{ id: 'r1', side: 'red' }, { id: 'w1', side: 'white' }, { id: 'w2', side: 'white' }] };
assert.deepEqual(S.cuesOf(sided, [
    { type: 'cut', id: 'w1' }, { type: 'cut', id: 'w2' }, { type: 'cut', id: 'r1' }, { type: 'relieved', id: 'r1' },
    { type: 'starve', id: 'w1', dmg: 2 }, { type: 'starve', id: 'w2', dmg: 2 },
]), [['cut'], ['cut.mine', 'cut'], ['starve']]);

// A variant the scenario lacks falls back to the bare name; a cue it does
// not name is silence.
const cues = { attack: 'a.mp3', 'attack.tank': 't.mp3' };
assert.equal(S.pick(cues, ['attack.tank', 'attack']), 'attack.tank');
assert.equal(S.pick(cues, ['attack.inf', 'attack']), 'attack');
assert.equal(S.pick(cues, ['fall.inf', 'fall']), null);

// Without a window the player is silent and says so.
const quiet = S.create({ cues });
assert.equal(quiet.has, true);
assert.equal(quiet.play('attack'), null);
assert.equal(S.create(null).has, false);

// Every cue the screen asks for is in CUES, and the check holds a
// scenario to them.
for (const name of ['move', 'attack', 'fall', 'feat', 'air', 'turned', 'turn', 'won', 'lost', 'settle', 'play', 'unplay', 'alloc', 'commissar', 'choose', 'respond', 'fronts', 'medal', 'next', 'battle', 'end']) assert.ok(S.CUES[name], name);
const D = require('../../public/js/war/scenarios/great-patriotic-war.js');
const withSounds = sounds => Object.assign({}, D, { ui: Object.assign({}, D.ui, { sounds }) });
assert.deepEqual(checkScenario(withSounds({ cues: { 'attack.tank': 'x.mp3', won: [{ src: 'w.mp3', gain: 0.5 }] } })), checkScenario(D));
const bad = checkScenario(withSounds({ cues: { boom: 'x.mp3', fall: [] } }));
assert.ok(bad.some(p => p.includes('cue boom')) && bad.some(p => p.includes('fall has a file')), bad.join('\n'));

console.log('war-sound: ok');
