// @group game
// 「지하 인쇄소」: the rules run without a screen, so players written here take the
// three nights each. A player who watches the street and the stacks prints the
// three nights; one who leaves the trapdoor open, or never opens the door in
// time, does not (war-engine.md 6.4 in spirit).
const assert = require('node:assert/strict');
const g = require('../../public/js/underground-press-engine.js').UndergroundPress;
const script = require('../../public/js/underground-press-script.js').UndergroundPressScript;
const { K } = g;

// skill.street: shuts the trapdoor and slows for whoever is in the street. skill.door: opens to a knock.
// skill.plan: has the printed sheets in the house before the cab comes. skill.lag: seconds a person takes to react.
function play(skill, seed, limit) {
    const state = g.create(script, seed === undefined ? 1 : seed);
    let ticks = 0, seen = null, seenAt = 0;
    const end = (limit || 900) / K.dt, lag = skill.lag || 0;
    while (state.phase !== 'won' && state.phase !== 'lost' && ticks < end) {
        ticks += 1; state.events.length = 0;
        if (state.phase === 'scene') { g.step(state, script, { advance: true }); seen = null; continue; }
        const v = state.visitor, key = v ? v.type + (v.raid ? '!' : '') + (v.returned ? '<' : '') : '';
        if (key !== seen) { seen = key; seenAt = state.total; }
        const aware = state.total - seenAt >= lag ? v : null;   // what the player has taken in
        const input = {};
        let throttle = 2, hatch = false;
        const next = state.visits[0], nextIn = next ? next.t - state.t : Infinity;
        const cabIn = (state.visits.find(x => x.type === 'cab') || { t: Infinity }).t - state.t;
        const want = state.pile > 250 || (state.paper < 200 && state.housePaper > 0) || (skill.plan && cabIn < 10 && state.pile > 20);
        if (want && (!skill.street || nextIn > 2.5 || (next && next.type === 'cab'))) hatch = true;
        if (state.hatch > 0.5 && !want && (state.pile > 5 || (state.paper < K.paperCap - 5 && state.housePaper > 0))) hatch = true;   // finish the carry
        if (skill.plan && cabIn < 1.2) hatch = false;
        if (aware && aware.stage !== 'go') {
            if (aware.type === 'cab') { if (skill.door) { hatch = false; if (aware.stage === 'knock' && g.shut(state)) input.door = true; } }
            else if (skill.street) { hatch = false; if (aware.type === 'listen' && state.wind < 1 && (aware.stage === 'near' || aware.t > K.come.listen - 2.5)) throttle = 1; }
            if (aware.type === 'police' && skill.door) { hatch = false; if (aware.stage !== 'come' || aware.t > K.come.police - 2.5) throttle = 1; if (aware.stage === 'knock' && g.shut(state) && g.leak(state) <= K.hear.police) input.door = true; }
        }
        // A night of several tongues: when this one has its share (and a margin), stop, open and change the forme.
        const night = script.nights[state.night], langs = night.langs || 1;
        if (langs > 1 && skill.forme !== false) {
            const made = l => state.sentBy[state.night][l] + state.doneBy[l] + state.pileBy[l], per = g.share(night) + 40;
            const lacking = [0, 1, 2].some(l => l !== state.lang && made(l) < per);
            if (state.forme > 0) { throttle = 0; hatch = true; } else if (made(state.lang) >= per && lacking && !(state.visitor && state.visitor.stage !== 'go' && (state.visitor.type === 'cab' || state.visitor.type === 'police')) && !(next && (next.type === 'cab' || next.type === 'police') && nextIn < 6)) {   // a stopped machine makes no sound: a constable in the lane is no bar
                throttle = 0; hatch = true; if (state.hatch > 0.98 && state.rpm < 0.05) input.forme = true;
            }
        }
        input.throttle = throttle; input.hatch = hatch;
        g.step(state, script, input);
    }
    return state;
}
const summary = s => `${s.phase}${s.reason ? '(' + s.reason + ')' : ''} night ${s.night + 1} at ${Math.round(s.t)}s, sent ${s.sent.map(Math.round).join('/')}, suspicion ${Math.round(s.sus)}, searches ${s.raids}, stars ${g.stars(s, script)}`;
const PLAYERS = [
    ['reader', { street: true, door: true, plan: true }],
    ['slow hands', { street: true, door: true, plan: true, lag: 1.5 }],
    ['no plan', { street: true, door: true }],
    ['open trapdoor', { door: true, plan: true }],
    ['deaf to knocks', { street: true, plan: true }],
    ['one tongue', { street: true, door: true, plan: true, forme: false }],
    ['lever only', {}],
];
if (process.argv.includes('--report')) {
    for (const [name, skill] of PLAYERS) for (const seed of [1, 2, 3]) console.log(name.padEnd(14), seed, summary(play(skill, seed)));
    process.exit(0);
}

// Every line has its speaker, every night its scene, and the visits are in order of the clock.
for (const lines of [...Object.values(script.scenes), ...Object.values(script.barks)]) for (const l of lines) assert.ok(script.cast[l.who] && l.text, 'a line has its speaker and words');
for (const l of Object.values(script.endings)) assert.ok(script.cast[l.who] && l.text);
for (const night of script.nights) {
    assert.ok(script.scenes[night.scene], `scene ${night.scene} is written`);
    assert.ok(night.visits.every((v, i) => !i || v.t - night.visits[i - 1].t >= 12), 'visits leave each other room');
    assert.equal(night.visits[night.visits.length - 1].type, 'cab', 'the last caller of a night is the cab');
    assert.ok(night.visits.every(v => v.t < K.nightLen - 8));
}
assert.ok(script.scenes.outro && ['start1', 'start2', 'start3', 'walk', 'listen', 'cab', 'police', 'raid', 'rule', 'back', 'wind', 'fire', 'formeRule'].every(id => script.barks[id]));

// The same seed and the same hands make the same nights.
assert.equal(JSON.stringify(play(PLAYERS[0][1], 7)), JSON.stringify(play(PLAYERS[0][1], 7)));

// A player who watches the street prints all three nights unsearched, whatever the seed; so does one a second and a half slow.
for (const seed of [1, 2, 3, 4, 5]) {
    const run = play(PLAYERS[0][1], seed);
    assert.equal(run.phase, 'won', `reader, seed ${seed}: ${summary(run)}`);
    assert.equal(g.stars(run, script), 3, `reader, seed ${seed}: ${summary(run)}`);
    const slow = play(PLAYERS[1][1], seed);
    assert.equal(slow.phase, 'won', `slow hands, seed ${seed}: ${summary(slow)}`);
}
// What the game asks for is needed.
for (const name of ['open trapdoor', 'deaf to knocks', 'one tongue', 'lever only']) {
    for (const seed of [1, 2, 3]) {
        const run = play(Object.fromEntries(PLAYERS)[name], seed);
        assert.equal(run.phase, 'lost', `${name}, seed ${seed}: ${summary(run)}`);
    }
}
// The rule of the house: the door does not open with the trapdoor down.
{
    const s = g.create(script, 1);
    while (s.phase === 'scene') g.step(s, script, { advance: true });
    while (!(s.visitor && s.visitor.type === 'cab' && s.visitor.stage === 'knock')) g.step(s, script, { hatch: true, throttle: 0 });
    s.events.length = 0; g.step(s, script, { door: true });
    assert.ok(s.events.some(e => e.type === 'refuse')); assert.equal(s.visitor.stage, 'knock');
}
// The English script: the same people, scenes and passing words, line for line, and the same words of the screen.
{
    const keys = o => Object.keys(o).sort();
    assert.deepEqual(keys(script.en.cast), keys(script.cast));
    for (const part of ['scenes', 'barks']) {
        assert.deepEqual(keys(script.en[part]), keys(script[part]));
        for (const k of keys(script[part])) assert.deepEqual(script.en[part][k].map(l => l.who), script[part][k].map(l => l.who), `en ${part}.${k}`);
    }
    assert.deepEqual(keys(script.en.endings), keys(script.endings));
    assert.equal(script.en.nightNames.length, script.nights.length);
    assert.equal(script.en.langs.length, script.langs.length);
    for (const part of ['scenes']) for (const k of keys(script[part])) assert.deepEqual(script.en[part][k].map(l => Boolean(l.place)), script[part][k].map(l => Boolean(l.place)), `en ${part}.${k} places`);
    assert.deepEqual(keys(script.en.words), keys(script.words));
    assert.ok(!/[가-힣]/.test(JSON.stringify(script.en)), 'no Korean in the English script');
}
console.log('underground press: ok');
