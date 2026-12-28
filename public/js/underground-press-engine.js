// 「지하 인쇄소」의 규칙. 화면 없이 도는 결정론적 시뮬레이션이다: 같은 씨앗과
// 같은 입력이면 같은 밤이 나온다. 화면(underground-press.js)은 step()이 남긴
// state.events를 읽어 그리고, 테스트는 Node에서 봇으로 세 밤을 끝까지 돈다.
// 기계 소리는 0~1의 값 하나(leak)다: 굴 문이 닫히면 넷에 하나만 새고, 카스피해 북풍이 불면 절반 넘게 묻힌다.
(function (root) {
    'use strict';
    const K = {
        dt: 1 / 60,
        nightLen: 105,                      // 한 밤(초). 시계는 밤 10시에서 새벽 5시까지
        rpm: [0, 0.5, 1], spinUp: 0.6, spinDown: 0.45,
        rate: 20,                           // 빠르게 돌릴 때 1초에 찍는 장수
        paper0: 400, house0: 700, pileCap: 500, paperCap: 600, houseCap: 1600,
        carry: 160, hatchTime: 1.6,          // 굴로 나르는 장수(초당, 양쪽), 굴 문이 오르내리는 시간
        leakShut: 0.25,                     // 굴 문을 닫았을 때 새는 몫
        hear: { walk: 0.3, listen: 0.2, police: 0.2 },
        susGain: 18, susFade: 1.5, susRaid: 100, susAfter: 45, raidsMax: 3,
        come: { walk: 4.5, listen: 4.5, cab: 4, police: 4 }, near: { walk: 5, listen: 8 }, go: 3,
        cabWait: 16, cabPaper: 900, handover: 3,
        policeWait: 12, inspect: 8, forced: 25, backWarn: 1.6,
        windMuffle: 0.45, fireGain: 2, fireWalk: 3,   // 북풍이 소리를 묻는 몫, 유정에 불이 난 동안 의심이 오르는 배수, 불구경 가는 순사가 오기까지
        formeTime: 3, langs: 3,                        // 판을 갈아 끼우는 시간, 전단 언어 수
        barkTime: 3.6,
    };
    const rngOf = seed => { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };

    function create(script, seed) {
        return {
            phase: 'scene', scene: { id: 'intro', i: 0 }, reason: null,
            night: 0, t: 0, total: 0,
            throttle: 0, rpm: 0, hatch: 0, hatchWant: 0,
            paper: K.paper0, pile: 0, housePaper: K.house0, houseDone: 0,
            pileBy: [0, 0, 0], doneBy: [0, 0, 0], lang: 0, forme: 0,
            wind: 0, fire: 0, gusts: [], blazes: [],
            sent: script.nights.map(() => 0), sentBy: script.nights.map(() => [0, 0, 0]), sus: 0, raids: 0, hearing: false,
            visits: [], visitor: null, events: [],
            bark: null, barkQueue: [], said: {},
            seed: seed >>> 0, calls: 0,
        };
    }
    const rand = state => { state.calls += 1; return rngOf(state.seed + state.calls * 7919)(); };
    const leak = state => state.rpm * (K.leakShut + (1 - K.leakShut) * state.hatch) * (state.wind > 0 ? K.windMuffle : 1);
    // A night's share: the whole of it, or on a night of several languages an equal part in each.
    const share = night => night.quota / (night.langs || 1);
    const met = (state, night) => state.sentBy[state.night].slice(0, night.langs || 1).every(n => n >= share(night) - 0.5);
    const shut = state => state.hatch < 0.02;
    const delivered = state => state.sent.reduce((a, b) => a + b, 0);
    // The hour on the wall: ten in the evening to five in the morning.
    const hour = state => { const m = Math.floor(22 * 60 + Math.min(1, state.t / K.nightLen) * 7 * 60); return [Math.floor(m / 60) % 24, m % 60]; };

    function bark(state, script, id, once) {
        if (!script.barks[id] || (once !== false && state.said[id])) return;
        state.said[id] = true;
        if (!state.barkQueue.includes(id) && !(state.bark && state.bark.id === id)) state.barkQueue.push(id);
    }
    function startNight(state, script) {
        const night = script.nights[state.night];
        state.t = 0; state.throttle = 0; state.rpm = 0; state.hatch = 0; state.hatchWant = 0; state.visitor = null; state.hearing = false;
        state.sus *= 0.4;
        // Last night's sheets went with last night's cab: what was left is waste paper now.
        state.pile = 0; state.houseDone = 0; state.pileBy = [0, 0, 0]; state.doneBy = [0, 0, 0]; state.lang = 0; state.forme = 0; state.wind = 0; state.fire = 0;
        state.gusts = (night.winds || []).map(w => ({ t: w.t + (rand(state) - 0.5) * 4, len: w.len }));
        state.blazes = (night.fires || []).map(f => ({ t: f.t, len: f.len, quiet: Boolean(f.quiet) }));
        state.visits = night.visits.map(v => ({ type: v.type, back: Boolean(v.back), t: v.t + (v.type === 'cab' ? 0 : (rand(state) - 0.5) * 4) })).sort((a, b) => a.t - b.t);
        state.phase = 'run';
        state.events.push({ type: 'night', night: state.night });
        bark(state, script, 'start' + (state.night + 1));
    }
    function lose(state, reason) { state.phase = 'lost'; state.reason = reason; state.events.push({ type: 'lost', reason }); }
    function arrive(state, script, type, raid) {
        state.visitor = { type, stage: 'come', t: 0, raid: Boolean(raid) };
        state.events.push({ type: 'come', who: type, raid: Boolean(raid) });
        bark(state, script, raid ? 'raid' : type, !raid);
    }

    function step(state, script, input) {
        input = input || {};
        if (state.phase === 'won' || state.phase === 'lost') return state;
        if (state.phase === 'scene') {
            if (input.advance) {
                state.scene.i += 1;
                if (state.scene.i >= script.scenes[state.scene.id].length) {
                    if (state.scene.id === 'outro') { state.phase = 'won'; state.events.push({ type: 'won' }); } else startNight(state, script);
                }
            }
            return state;
        }
        const dt = K.dt, night = script.nights[state.night];
        state.t += dt; state.total += dt;

        // Hands: the lever, the trapdoor, the front door.
        if (input.throttle !== undefined) state.throttle = Math.max(0, Math.min(2, input.throttle));
        if (input.hatch !== undefined) { const want = input.hatch === 'toggle' ? (state.hatchWant ? 0 : 1) : input.hatch ? 1 : 0; if (want !== state.hatchWant) { state.hatchWant = want; state.events.push({ type: 'hatch', open: want === 1 }); } }
        const v0 = state.visitor;
        if (input.door && v0 && v0.stage === 'knock') {
            if (!shut(state)) { state.events.push({ type: 'refuse' }); bark(state, script, 'rule', false); } else {
                v0.stage = 'in'; v0.t = 0; state.events.push({ type: 'door', who: v0.type });
                if (v0.type === 'cab') {
                    const n = Math.round(state.houseDone), paper = Math.min(K.cabPaper, K.houseCap - state.housePaper);
                    const before = met(state, night);
                    state.doneBy.forEach((m, l) => { state.sentBy[state.night][l] += m; });
                    state.sent[state.night] += n; state.houseDone = 0; state.doneBy = [0, 0, 0]; state.housePaper += paper;
                    state.events.push({ type: 'handover', n, paper });
                    if (!before && met(state, night)) bark(state, script, 'quota', false);
                }
            }
        }

        // The forme: on a night of several languages it is changed with the machine stopped and the passage open
        // (the compositors set it in the house), and the change takes a moment.
        if (input.forme && (night.langs || 1) > 1 && state.forme <= 0) {
            if (state.hatch > 0.98 && state.rpm < 0.05) { state.forme = K.formeTime; state.throttle = 0; state.events.push({ type: 'forme' }); } else { state.events.push({ type: 'refuse' }); bark(state, script, 'formeRule', false); }
        }
        if (state.forme > 0) { state.forme -= dt; state.throttle = 0; if (state.forme <= 0) { state.lang = (state.lang + 1) % night.langs; state.events.push({ type: 'formeSet', lang: state.lang }); } }
        // The town: the north wind off the Caspian drowns the machine; a well on fire puts every constable on edge.
        if (state.gusts[0] && state.t >= state.gusts[0].t) { state.wind = state.gusts.shift().len; state.events.push({ type: 'wind' }); bark(state, script, 'wind'); }
        if (state.wind > 0) { state.wind -= dt; if (state.wind <= 0) state.events.push({ type: 'calm' }); }
        if (state.blazes[0] && state.t >= state.blazes[0].t) { const f = state.blazes.shift(); state.fire = f.len; state.events.push({ type: 'fire' }); bark(state, script, 'fire'); if (!f.quiet) { state.visits.push({ type: 'walk', back: false, t: state.t + K.fireWalk }); state.visits.sort((a, b) => a.t - b.t); } }
        if (state.fire > 0) state.fire -= dt;
        // The machine: the flywheel takes its time both ways.
        const target = K.rpm[state.throttle];
        state.rpm += Math.max(-K.spinDown * dt, Math.min(K.spinUp * dt, target - state.rpm));
        state.hatch += Math.max(-dt / K.hatchTime, Math.min(dt / K.hatchTime, state.hatchWant - state.hatch));
        const made = Math.min(K.rate * state.rpm * dt, state.paper, K.pileCap - state.pile);
        state.paper -= made; state.pile += made; state.pileBy[state.lang] += made;
        if (state.rpm > 0.1) {
            if (state.pile >= K.pileCap - 0.5) bark(state, script, 'full');
            else if (state.paper < 0.5) bark(state, script, state.housePaper < 1 ? 'noPaper' : 'empty', state.housePaper >= 1);
        }
        // The passage: with the trapdoor down in the cellar, paper goes in and printed sheets come out.
        if (state.hatch > 0.98) {
            const inn = Math.min(K.carry * dt, state.housePaper, K.paperCap - state.paper); state.housePaper -= inn; state.paper += inn;
            let out = Math.min(K.carry * dt, state.pile); state.pile -= out; state.houseDone += out;
            for (let l = 0; l < K.langs && out > 0; l += 1) { const part = Math.min(out, state.pileBy[l]); state.pileBy[l] -= part; state.doneBy[l] += part; out -= part; }
        }

        // Who is in the street.
        const due = state.visits[0];
        if (!state.visitor && state.sus >= K.susRaid) { state.raids += 1; if (state.raids >= K.raidsMax) { lose(state, 'watched'); return state; } arrive(state, script, 'police', true); }
        else if (!state.visitor && due && state.t >= due.t) { state.visits.shift(); arrive(state, script, due.type); state.visitor.back = due.back; }
        const v = state.visitor;
        let heard = false;
        if (v) {
            v.t += dt;
            const noise = leak(state), limit = K.hear[v.type];
            if (v.stage === 'come' && v.t >= K.come[v.type]) {
                v.t = 0;
                if (v.type === 'walk' || v.type === 'listen') { v.stage = 'near'; state.events.push({ type: 'near', who: v.type }); } else { v.stage = 'knock'; state.events.push({ type: 'knock', who: v.type }); }
            } else if (v.stage === 'near') {
                if (noise > limit) heard = true;
                if (state.sus >= K.susRaid) { state.raids += 1; if (state.raids >= K.raidsMax) { lose(state, 'watched'); return state; } state.visitor = null; arrive(state, script, 'police', true); state.visitor.t = K.come.police - 1.5; } else if (v.t >= K.near[v.type]) { v.stage = 'go'; v.t = 0; state.events.push({ type: 'go', who: v.type }); }
            } else if (v.stage === 'knock') {
                if (v.type === 'police' && noise > limit) heard = true;
                if (v.type === 'cab' && v.t >= K.cabWait) { v.stage = 'go'; v.t = 0; state.events.push({ type: 'go', who: 'cab', missed: true }); bark(state, script, 'missed', false); }
                if (v.type === 'police' && v.t >= K.policeWait) { v.stage = 'in'; v.t = 0; v.forced = true; state.sus = Math.min(K.susRaid, state.sus + K.forced); state.events.push({ type: 'door', who: 'police', forced: true }); }
            } else if (v.stage === 'in') {
                if (v.type === 'police') {
                    // In the house the search finds what is open or what it can hear.
                    if (!shut(state) || noise > limit) { lose(state, 'bust'); return state; }
                    if (v.t >= K.inspect) { v.stage = 'go'; v.t = 0; state.sus = v.raid ? K.susAfter : Math.max(0, state.sus - 20); state.events.push({ type: 'go', who: 'police', passed: true }); bark(state, script, 'passed'); }
                } else if (v.t >= K.handover) { v.stage = 'go'; v.t = 0; state.events.push({ type: 'go', who: 'cab' }); }
            } else if (v.stage === 'go' && v.t >= K.go) {
                // One who has passed may turn on his heel and come back to stand under the wall.
                if (v.type === 'walk' && v.back) { state.visitor = { type: 'listen', stage: 'come', t: K.come.listen - K.backWarn, raid: false, returned: true }; state.events.push({ type: 'back' }); bark(state, script, 'back'); } else state.visitor = null;
            }
        }
        if (heard) {
            state.sus = Math.min(K.susRaid, state.sus + K.susGain * dt * Math.min(2, leak(state) / K.hear[v.type]) * (state.fire > 0 ? K.fireGain : 1));
            if (!state.hearing) state.events.push({ type: 'heard' });
            bark(state, script, 'heard');
        } else if (state.fire <= 0) state.sus = Math.max(0, state.sus - K.susFade * dt);
        state.hearing = heard;

        // The passing words.
        if (state.bark) {
            state.bark.t += dt;
            if (state.bark.t >= K.barkTime) { state.bark.i += 1; state.bark.t = 0; if (state.bark.i >= script.barks[state.bark.id].length) state.bark = null; }
        }
        if (!state.bark && state.barkQueue.length) state.bark = { id: state.barkQueue.shift(), i: 0, t: 0 };

        // Dawn: what has left the house by now is the night's work.
        const busy = state.visitor && (state.visitor.stage === 'knock' || state.visitor.stage === 'in' || (state.visitor.type === 'cab' && state.visitor.stage === 'come'));
        if (state.t >= K.nightLen && !busy) {
            if (!met(state, night)) { lose(state, 'dawn'); return state; }
            state.visitor = null; state.bark = null; state.barkQueue.length = 0;
            state.events.push({ type: 'dawn', night: state.night });
            state.night += 1;
            if (state.night >= script.nights.length) { state.night = script.nights.length - 1; state.phase = 'scene'; state.scene = { id: 'outro', i: 0 }; } else { state.phase = 'scene'; state.scene = { id: script.nights[state.night].scene, i: 0 }; }
        }
        return state;
    }
    // Stars: the three nights done, a fifth more than asked sent out, and never once suspected enough for a search.
    function stars(state, script) {
        if (state.phase !== 'won') return 0;
        const asked = script.nights.reduce((a, n) => a + n.quota, 0);
        return 1 + (delivered(state) >= asked * 1.2 ? 1 : 0) + (state.raids === 0 ? 1 : 0);
    }
    root.UndergroundPress = { K, create, step, stars, leak, shut, delivered, hour, share, met };
})(this);
