// @group game
// 「장갑열차」: the rules run without a screen, so players written here take a
// whole run each. What they prove is in war-engine.md's spirit (6.4): a player
// who reads the board arrives, one who does not does not.
const assert = require('node:assert/strict');
const g = require('../../public/js/armored-train-engine.js').ArmoredTrain;
const script = require('../../public/js/armored-train-script.js').ArmoredTrainScript;
const { K } = g;

// A player: each tick it sees the state and answers with an input.
// skill.dodge: changes speed under a laid shell. skill.shoot: fires. skill.brake: stops before what blocks the rails.
function play(skill, seed, limit) {
    const state = g.create(script, seed === undefined ? 1 : seed);
    let ticks = 0, supplyTurn = 0;
    const end = (limit || 1200) / K.dt;
    while (state.phase !== 'won' && state.phase !== 'lost' && ticks < end) {
        ticks += 1; state.events.length = 0;
        if (state.phase === 'scene') { g.step(state, script, { advance: true }); continue; }
        if (state.phase === 'halt') {
            const want = state.hp < 60 ? 'armor' : state.ammo < 25 ? 'ammo' : state.coal < 45 ? 'coal' : ['armor', 'ammo'][supplyTurn % 2];
            supplyTurn += 1; g.step(state, script, { choice: want }); continue;
        }
        const input = {};
        let throttle = 2;
        const ahead = g.obstacle(state);
        if (skill.brake && ahead) {
            const gap = ahead.s - (state.pos + K.front);
            const stop = state.speed * state.speed / (2 * K.brake) + 6;
            if (ahead.type === 'break') throttle = gap <= 3 ? 0 : gap < stop + 4 ? 0 : gap < 60 ? 1 : 2;
            else if (ahead.type === 'block' && gap < 50) throttle = 1;
        }
        if (skill.dodge) {
            // Under a laid shell: whichever of standing, crawling, running or backing leaves the mark soonest.
            const threat = state.incoming.filter(shell => Math.abs(shell.s - (state.pos + state.speed * (shell.flight - shell.t))) < K.hitHalf + 3)[0];
            if (threat) {
                const left = threat.flight - threat.t;
                const after = level => { let v = state.speed, p = state.pos; for (let t = 0; t < left; t += K.dt) { const target = K.speeds[level + 1]; const rate = (Math.abs(target) < Math.abs(v) || target * v < 0 ? K.brake : K.accel) * K.dt; v += Math.max(-rate, Math.min(rate, target - v)); p += v * K.dt; } return p; };
                const safe = [2, 0, 1, -1].filter(level => {
                    const p = after(level);
                    if (ahead && p + K.front > ahead.s - 4) return false;
                    return state.incoming.every(shell => Math.abs(shell.s - p) > K.hitHalf + 1 || shell.flight - shell.t > left + 1.5);
                });
                if (safe.length) throttle = safe[0];
            }
        }
        input.throttle = throttle;
        if (skill.shoot && state.ammo > 0 && state.cool.some(c => c <= 0) && !state.queued) {
            const targets = state.ents.filter(e => e.hp > 0 && ['gun', 'nest', 'sappers', 'boss', 'rider', 'block'].includes(e.type) && (e.awake || ['gun', 'nest', 'block'].includes(e.type)))
                .filter(e => Math.hypot(e.s - state.pos, e.d) < K.range - 2 && !state.shots.some(shot => Math.hypot(shot.s - e.s, shot.d - e.d) < 10))
                .filter(e => e.type !== 'rider' || Math.hypot(e.s - state.pos, e.d) > 45)
                .sort((a, b) => (b.type === 'sappers') - (a.type === 'sappers') || (b.type === 'gun') - (a.type === 'gun') || Math.abs(a.s - state.pos) - Math.abs(b.s - state.pos));
            const e = targets[0];
            if (e) {
                const flight = 0.5 + Math.hypot(e.s - state.pos, e.d) / 120;
                input.fire = e.type === 'boss' ? { s: e.s + e.v * flight, d: e.d } : { s: e.s, d: e.d };
            }
        }
        g.step(state, script, input);
    }
    return state;
}
const summary = s => `${s.phase}${s.reason ? '(' + s.reason + ')' : ''} at ${Math.round(s.pos)}m, ${Math.round(s.t)}s, armor ${Math.round(s.hp)}, coal ${Math.round(s.coal)}, shells ${s.ammo}, stars ${g.stars(s)}`;

if (process.argv.includes('--report')) {
    for (const [name, skill] of [['reader', { brake: true, shoot: true, dodge: true }], ['no dodge', { brake: true, shoot: true }], ['no gun', { brake: true, dodge: true }], ['no brake', { shoot: true, dodge: true }], ['lever only', {}]]) {
        for (const seed of [1, 2, 3]) console.log(name.padEnd(11), seed, summary(play(skill, seed)));
    }
    process.exit(0);
}

// The level is in order of the rails and every line it names is written.
for (const item of script.level) if (item.say) assert.ok(script.barks[item.say], `bark ${item.say} is written`);
for (const item of script.level.filter(x => x.type === 'station')) {
    assert.ok(script.scenes[item.scene], `scene ${item.scene} is written`);
    if (item.after) assert.ok(script.scenes[item.after], `scene ${item.after} is written`);
}
for (const lines of [...Object.values(script.scenes), ...Object.values(script.barks)]) for (const l of lines) assert.ok(script.cast[l.who] && l.text, 'a line has its speaker and words');
assert.equal(script.level.filter(x => x.type === 'station').pop().s, script.length);

// The same seed and the same hands make the same run.
assert.equal(JSON.stringify(play({ brake: true, shoot: true, dodge: true }, 7)), JSON.stringify(play({ brake: true, shoot: true, dodge: true }, 7)));

// A player who reads the board arrives, whatever the seed, with armor to spare.
for (const seed of [1, 2, 3, 4, 5]) {
    const run = play({ brake: true, shoot: true, dodge: true }, seed);
    assert.equal(run.phase, 'won', `reader, seed ${seed}: ${summary(run)}`);
    assert.ok(run.hp >= 40, `reader keeps armor, seed ${seed}: ${summary(run)}`);
}
// What the game asks for is needed: without gunnery the train does not arrive.
// (Never braking derails at every break and arrives, if at all, on its last plates. Never dodging
// arrives on its last plates too since the guns fire one shell at a time, 2026-12-27: the second act
// was too hard for a person, who got clear of one shell only to sit under the next.)
for (const [name, skill] of [['no gun', { brake: true, dodge: true }], ['lever only', {}]]) {
    for (const seed of [1, 2, 3]) {
        const run = play(skill, seed);
        assert.equal(run.phase, 'lost', `${name}, seed ${seed}: ${summary(run)}`);
    }
}
for (const seed of [1, 2, 3]) {
    const run = play({ brake: true, shoot: true }, seed);
    assert.ok(run.phase === 'lost' || run.hp < 30, `no dodge keeps no armor, seed ${seed}: ${summary(run)}`);
}
// Standing still runs out of coal.
const idle = g.create(script, 1);
while (idle.phase === 'scene') g.step(idle, script, { advance: true });
for (let i = 0; i < 3000 / K.dt && idle.phase === 'run'; i += 1) g.step(idle, script, {});
assert.equal(idle.phase, 'lost'); assert.equal(idle.reason, 'coal');
// The English script: the same people, scenes and passing words, line for line (the engine counts lines), and the same words of the screen.
{
    const S = require('../../public/js/armored-train-script.js').ArmoredTrainScript;
    const keys = o => Object.keys(o).sort();
    assert.deepEqual(keys(S.en.cast), keys(S.cast));
    for (const part of ['scenes', 'barks']) {
        assert.deepEqual(keys(S.en[part]), keys(S[part]));
        for (const k of keys(S[part])) assert.deepEqual(S.en[part][k].map(l => l.who), S[part][k].map(l => l.who), `en ${part}.${k}`);
    }
    assert.deepEqual(keys(S.en.endings), keys(S.endings));
    assert.equal(S.en.acts.length, S.acts.length);
    assert.deepEqual(keys(S.en.words), keys(S.words));
    assert.ok(!/[가-힣]/.test(JSON.stringify(S.en)), 'no Korean in the English script');
}
console.log('armored train: ok');
