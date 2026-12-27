// 「장갑열차」의 규칙. 화면 없이 도는 결정론적 시뮬레이션이다: 같은 씨앗과
// 같은 입력이면 같은 판이 나온다. 화면(armored-train.js)은 step()이 남긴
// state.events를 읽어 그리고, 테스트는 Node에서 봇으로 한 판을 끝까지 돈다.
// 자리는 선로를 따라 잰 거리 s와 선로에서 옆으로 벗어난 거리 d로 적는다.
(function (root) {
    'use strict';
    const K = {
        dt: 1 / 60,
        speeds: [-6, 0, 9, 20], accel: 6, brake: 7.5,
        burn: [0.12, 0.05, 0.12, 0.2],
        front: 22, half: 22, hitHalf: 14,
        hp: 100, coal: 100, ammo: 40,
        range: 130, reload: 1.6, turrets: [8.5, -17], splash: 8,
        mgRange: 34, mgEvery: 0.8,
        gunRange: 125, gunAim: 4.2, gunReload: 6.5, gunHit: 12, gunLull: 2,
        nestRange: 48, nestDps: 4,
        riderSpeed: 14, riderDps: 1.5,
        derail: 30, railing: 4, repairReach: 30,
        ram: [12, 25],
        fuse: 15, bridgeRepair: 12,
        bossHp: 10, bossHit: 10, bossReload: 4.5, bossHalf: 20, bossSpeed: 17,
        barkTime: 3.4,
        stationReach: 70,
        parTime: 330,
    };
    const rngOf = seed => { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };

    function create(script, seed) {
        const state = {
            phase: 'scene', scene: { id: 'intro', i: 0, next: 'run' }, reason: null,
            t: 0, pos: 0, speed: 0, throttle: 0, minPos: 0, act: 1,
            hp: K.hp, coal: K.coal, ammo: K.ammo,
            cool: K.turrets.map(() => 0), queued: null, mg: 0,
            ents: [], shots: [], incoming: [], events: [],
            bark: null, barkQueue: [], said: {}, repair: null, auto: null, halt: null,
            seed: seed >>> 0, calls: 0,
            stats: { shots: 0, kills: 0, taken: 0, derails: 0 },
        };
        script.level.forEach(item => state.ents.push(Object.assign({ id: state.ents.length, d: 0, awake: false }, item,
            item.type === 'nest' ? { hp: 2 } : item.type === 'gun' ? { hp: 1, cool: 1 } : item.type === 'block' ? { hp: 2 }
                : item.type === 'break' ? { time: item.time || 5, progress: 0, done: false } : item.type === 'sappers' ? { hp: 1, fuse: K.fuse }
                    : item.type === 'boss' ? { hp: K.bossHp, v: 0, cool: [2, 2 + K.bossReload / 2], clock: 0 } : {})));
        return state;
    }
    // One draw of the seeded sequence: the state carries how many were taken.
    const rand = state => { const r = rngOf(state.seed + state.calls * 7919)(); state.calls += 1; return r; };
    const emit = (state, type, more) => state.events.push(Object.assign({ type }, more));
    const say = (state, script, id) => { if (!state.said[id] && script.barks[id]) { state.said[id] = true; state.barkQueue.push(id); } };
    const alive = e => (e.hp === undefined ? true : e.hp > 0);
    // How far a point is from the train's hull.
    const reach = (state, s, d) => Math.hypot(Math.max(0, Math.abs(s - state.pos) - K.half), d);
    const riderOn = (state, e) => Math.abs(e.d) < 6 && Math.abs(e.s - state.pos) < K.half + 2;

    function hurt(state, script, amount, kind) {
        if (amount <= 0 || state.phase !== 'run') return;
        state.hp = Math.max(0, state.hp - amount); state.stats.taken += amount;
        emit(state, 'hurt', { amount, kind });
        say(state, script, 'firstHit');
        if (state.hp < 35) say(state, script, 'lowHp');
    }
    function kill(state, script, e) {
        e.hp = 0; state.stats.kills += 1; emit(state, 'kill', { id: e.id, kind: e.type, s: e.s, d: e.d });
        if (e.type === 'sappers') say(state, script, 'bridgeSaved');
        if (e.type === 'boss') say(state, script, 'bossDown');
    }
    // What stands on the rails ahead: a break not yet mended or a barricade.
    const obstacle = state => state.ents.filter(e => (e.type === 'break' && !e.done) || (e.type === 'block' && e.hp > 0))
        .filter(e => e.s >= state.pos + K.front - 1).sort((a, b) => a.s - b.s)[0];

    function drive(state, script, input) {
        if (input.throttle !== undefined && !state.auto) state.throttle = Math.max(-1, Math.min(2, Math.round(input.throttle)));
        let target = K.speeds[state.throttle + 1];
        if (state.auto) {
            const left = state.auto.s - state.pos;
            target = Math.min(K.speeds[3], Math.max(2, Math.sqrt(2 * 4 * Math.max(0, left))));
            state.throttle = left > 30 ? 2 : 1;
        }
        if (state.coal <= 0) target = 0;
        const rate = (Math.abs(target) < Math.abs(state.speed) || target * state.speed < 0 ? K.brake : K.accel) * K.dt;
        state.speed += Math.max(-rate, Math.min(rate, target - state.speed));
        state.coal = Math.max(0, state.coal - K.burn[state.throttle + 1] * K.dt);
        if (state.coal < 20) say(state, script, 'lowCoal');
        const ahead = obstacle(state);
        let pos = state.pos + state.speed * K.dt;
        if (pos < state.minPos) { pos = state.minPos; state.speed = 0; if (state.throttle < 0) state.throttle = 0; }
        if (ahead && pos + K.front >= ahead.s - 0.5 && state.speed > 0) {
            if (ahead.type === 'break') {
                if (state.speed > 4) {
                    ahead.time += K.railing; state.stats.derails += 1;
                    emit(state, 'derail', { id: ahead.id }); hurt(state, script, K.derail, 'derail'); say(state, script, 'derail');
                }
                pos = ahead.s - 0.5 - K.front;
            } else {
                ahead.hp = 0; emit(state, 'ram', { id: ahead.id, s: ahead.s });
                hurt(state, script, K.ram[state.speed > 10 ? 1 : 0], 'ram');
            }
            state.speed = 0; state.throttle = 0;
        }
        state.pos = pos;
        if (state.auto && state.auto.s - state.pos < 0.3) {
            const station = state.auto;
            state.pos = station.s; state.speed = 0; state.throttle = 0; state.auto = null; state.minPos = station.s; station.done = true;
            emit(state, 'arrive', { id: station.id });
            state.phase = 'scene'; state.scene = { id: station.scene, i: 0, next: station.final ? 'won' : 'halt' };
            state.halt = station.final ? null : { after: station.after };
            state.bark = null; state.barkQueue = [];
        }
    }

    function mend(state, script) {
        const ahead = obstacle(state);
        const near = ahead && ahead.type === 'break' && ahead.s - (state.pos + K.front) <= K.repairReach && Math.abs(state.speed) < 0.05;
        if (!near) { state.repair = null; return; }
        const blocked = state.ents.some(e => e.type === 'rider' && e.hp > 0 && riderOn(state, e));
        if (!state.repair || state.repair.id !== ahead.id) { emit(state, 'repairStart', { id: ahead.id }); say(state, script, 'repairStart'); }
        if (blocked) say(state, script, 'repairBlocked');
        else ahead.progress += K.dt;
        state.repair = { id: ahead.id, part: Math.min(1, ahead.progress / ahead.time), blocked };
        if (ahead.progress >= ahead.time) { ahead.done = true; state.repair = null; emit(state, 'repaired', { id: ahead.id }); }
    }

    function shoot(state, script, input) {
        state.cool = state.cool.map(c => Math.max(0, c - K.dt));
        if (input.fire) {
            if (Math.hypot(input.fire.s - state.pos, input.fire.d) > K.range) emit(state, 'far', {});
            else if (state.ammo <= 0) { emit(state, 'dry', {}); say(state, script, 'noAmmo'); } else state.queued = { s: input.fire.s, d: input.fire.d };
        }
        const q = state.queued;
        if (q && state.ammo > 0 && Math.hypot(q.s - state.pos, q.d) <= K.range + 15) {
            const ready = K.turrets.map((at, i) => ({ i, far: Math.abs(q.s - (state.pos + at)) })).filter(x => state.cool[x.i] <= 0).sort((a, b) => a.far - b.far)[0];
            if (ready) {
                const from = state.pos + K.turrets[ready.i];
                const flight = 0.5 + Math.hypot(q.s - from, q.d) / 120;
                state.shots.push({ turret: ready.i, s0: from, s: q.s, d: q.d, t: 0, flight });
                state.cool[ready.i] = K.reload; state.ammo -= 1; state.stats.shots += 1; state.queued = null;
                emit(state, 'fire', { turret: ready.i, s0: from, s: q.s, d: q.d, flight });
                if (state.ammo === 0) say(state, script, 'noAmmo');
            }
        } else if (q) state.queued = null;
        state.shots = state.shots.filter(shot => {
            shot.t += K.dt;
            if (shot.t < shot.flight) return true;
            emit(state, 'burst', { s: shot.s, d: shot.d, ours: true });
            state.ents.forEach(e => {
                if (!e.awake && e.type !== 'block' && e.type !== 'nest' && e.type !== 'gun') return;
                if (!(e.hp > 0)) return;
                const far = e.type === 'boss' ? Math.hypot(Math.max(0, Math.abs(shot.s - e.s) - K.bossHalf), shot.d - e.d) : Math.hypot(shot.s - e.s, shot.d - e.d);
                if (far > (e.type === 'boss' ? 6 : K.splash)) return;
                e.hp -= 1;
                if (e.hp <= 0) kill(state, script, e); else emit(state, 'dent', { id: e.id });
            });
            return false;
        });
    }

    // An enemy shell is laid on where the train will be if it keeps its speed:
    // the mark shows on the rails, and a change of speed takes the train off it.
    function lay(state, e, from) {
        const s = state.pos + state.speed * K.gunAim + (rand(state) - 0.5) * 3;
        state.incoming.push({ by: e.id, s, t: 0, flight: K.gunAim, hit: e.type === 'boss' ? K.bossHit : K.gunHit });
        emit(state, 'aim', { by: e.id, from, s, flight: K.gunAim });
    }

    function enemies(state, script) {
        const riders = [];
        state.ents.forEach(e => {
            if (!e.awake && e.wake !== undefined && state.pos >= e.wake) {
                e.awake = true;
                if (e.type === 'cav') {
                    for (let i = 0; i < e.n; i += 1) {
                        state.ents.push({ id: state.ents.length, type: 'rider', awake: true, hp: 1, s: e.s + (i - e.n / 2) * 6 + rand(state) * 4,
                            d: e.d + (rand(state) - 0.5) * 16, slot: (rand(state) - 0.5) * 36, side: Math.sign(e.d) || 1 });
                    }
                    emit(state, 'cavalry', { id: e.id, s: e.s, d: e.d });
                } else emit(state, 'wake', { id: e.id, kind: e.type });
                if (e.say) say(state, script, e.say);
            }
            if (!alive(e)) return;
            if (e.type === 'bark' && !e.done && state.pos >= e.s) { e.done = true; say(state, script, e.say); }
            if (e.type === 'nest' && reach(state, e.s, e.d) < K.nestRange) {
                hurt(state, script, K.nestDps * K.dt, 'mg');
                if (!e.firing) { e.firing = true; emit(state, 'nestOn', { id: e.id }); }
            } else if (e.type === 'nest' && e.firing) { e.firing = false; emit(state, 'nestOff', { id: e.id }); }
            if (e.type === 'gun' && Math.abs(e.s - state.pos) < K.gunRange) {
                e.cool -= K.dt;
                // One shell at a time: guns side by side wait until the last mark has landed and a breath after it,
                // so getting clear of one shell (by stopping, say) does not leave the train under the next.
                if (e.cool <= 0 && !(state.lull > 0)) { e.cool = K.gunReload; state.lull = K.gunAim + K.gunLull; lay(state, e, { s: e.s, d: e.d }); }
            }
            if (e.type === 'rider') {
                const ts = state.pos + e.slot + state.speed * 0.4, td = e.side * 3.5;
                const ds = ts - e.s, dd = td - e.d, far = Math.hypot(ds, dd), step = Math.min(far, K.riderSpeed * K.dt);
                if (far > 0.01) { e.s += ds / far * step; e.d += dd / far * step; }
                e.on = riderOn(state, e);
                if (e.on) hurt(state, script, K.riderDps * K.dt, 'saber');
                if (e.s < state.pos - 130) { e.hp = 0; emit(state, 'gone', { id: e.id }); } else riders.push(e);
            }
            if (e.type === 'sappers' && e.awake) {
                e.fuse -= K.dt;
                if (reach(state, e.s, e.d) < K.mgRange) riders.push(e);
                if (e.fuse <= 0) {
                    e.hp = 0; emit(state, 'blown', { id: e.id, s: e.s });
                    state.ents.push({ id: state.ents.length, type: 'break', awake: true, d: 0, s: e.s, time: K.bridgeRepair, progress: 0, done: false, bridge: true });
                    say(state, script, 'bridgeBlown');
                }
            }
            if (e.type === 'boss' && e.awake) {
                e.clock += K.dt;
                const want = state.pos + 26 * Math.sin(e.clock * 0.45), gap = want - e.s;
                const target = Math.max(-K.bossSpeed, Math.min(K.bossSpeed, gap * 0.9));
                e.v += Math.max(-4 * K.dt, Math.min(4 * K.dt, target - e.v));
                e.s += e.v * K.dt;
                e.cool = e.cool.map((c, i) => {
                    if (c - K.dt > 0) return c - K.dt;
                    lay(state, e, { s: e.s + (i ? -12 : 12), d: e.d });
                    return K.bossReload;
                });
            }
        });
        // The train's own machine guns pick off whoever rides up close.
        state.mg = Math.max(0, state.mg - K.dt);
        const close = riders.filter(e => e.hp > 0 && reach(state, e.s, e.d) < K.mgRange).sort((a, b) => reach(state, a.s, a.d) - reach(state, b.s, b.d))[0];
        if (close && state.mg <= 0) { state.mg = K.mgEvery; emit(state, 'mg', { s: close.s, d: close.d }); kill(state, script, close); }
        state.incoming = state.incoming.filter(shell => {
            shell.t += K.dt;
            if (shell.t < shell.flight) return true;
            const hit = Math.abs(shell.s - state.pos) < K.hitHalf;
            emit(state, 'burst', { s: shell.s, d: 0, ours: false, hit });
            if (hit) hurt(state, script, shell.hit, 'shell');
            return false;
        });
    }

    function barks(state, script) {
        if (state.bark) {
            state.bark.t += K.dt;
            if (state.bark.t >= K.barkTime) { state.bark.t = 0; state.bark.i += 1; if (state.bark.i >= script.barks[state.bark.id].length) state.bark = null; }
        }
        if (!state.bark && state.barkQueue.length) state.bark = { id: state.barkQueue.shift(), i: 0, t: 0 };
    }

    // One tick. input: { throttle, fire: { s, d }, advance, choice }.
    function step(state, script, input) {
        input = input || {};
        if (state.phase === 'scene') {
            if (!input.advance) return state;
            state.scene.i += 1;
            if (state.scene.i < script.scenes[state.scene.id].length) return state;
            const next = state.scene.next; state.scene = null; state.phase = next;
            if (next === 'won') emit(state, 'won', {});
            return state;
        }
        if (state.phase === 'halt') {
            const supply = script.supplies.find(x => x.id === input.choice);
            if (!supply) return state;
            state.hp = Math.min(K.hp, state.hp + (supply.hp || 0)); state.coal = Math.min(K.coal, state.coal + (supply.coal || 0)); state.ammo += supply.ammo || 0;
            emit(state, 'supplied', { id: supply.id }); state.act += 1;
            if (state.halt.after) { state.phase = 'scene'; state.scene = { id: state.halt.after, i: 0, next: 'run' }; } else state.phase = 'run';
            state.halt = null;
            return state;
        }
        if (state.phase !== 'run') return state;
        state.t += K.dt; if (state.lull > 0) state.lull -= K.dt;
        const station = state.ents.find(e => e.type === 'station' && !e.done);
        if (station && !state.auto && state.pos >= station.s - K.stationReach) { state.auto = station; emit(state, 'approach', { id: station.id }); }
        drive(state, script, input);
        if (state.phase !== 'run') return state;
        mend(state, script);
        shoot(state, script, input);
        enemies(state, script);
        barks(state, script);
        if (state.hp <= 0) { state.phase = 'lost'; state.reason = 'armor'; emit(state, 'lost', { reason: 'armor' }); } else if (state.coal <= 0 && Math.abs(state.speed) < 0.05) { state.phase = 'lost'; state.reason = 'coal'; emit(state, 'lost', { reason: 'coal' }); }
        return state;
    }

    // Stars of a finished run: arriving, arriving with half the armor, arriving in time.
    const stars = state => (state.phase === 'won' ? 1 + (state.hp >= 50 ? 1 : 0) + (state.t <= K.parTime ? 1 : 0) : 0);

    const api = { K, create, step, stars, obstacle, reach };
    // In the page `this` is the window; under require() it is the module's exports.
    root.ArmoredTrain = api;
})(this);
