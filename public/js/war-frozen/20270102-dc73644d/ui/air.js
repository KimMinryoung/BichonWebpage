/* The air war played over the battle board (war/ui/game.js; screen only,
   the rules have already moved): a strike wing's sortie, the enemy's raid,
   the fighters taking the sky, a dogfight and a raid driven off, as planes
   flying in from their side's rear edge over the board, their shadows on
   the ground, bombs, blasts, tracers and a plane going down in smoke.
   Everything is drawn in board coordinates inside the board's SVG (it
   scrolls with the board) and moved by the Web Animations API on transform
   and opacity alone, each element's clock set to when its event was first
   drawn (fallAt), so a board drawn again carries on where it was. The
   reduced-motion setting gets a short flash where the blow fell. */
(function (root) {
    'use strict';

    const { svg } = root.WarDom;
    const { CELL } = root.WarGlyphs;
    const B = root.WarBattle;

    // When the lead plane is over its target, from the event's start (ms).
    const PASS = 800;
    // The board's own events that are drawn here.
    const TYPES = ['air', 'cover', 'dogfight', 'air-off'];

    // Planes from above, nose up, centred on (0, 0): parts drawn in order.
    const PLANE = 'M0-6.9c.8 0 1.2 1 1.3 3.2l.1 1.6 8.8 1.4v1.8l-8.8.2-.4 4 2.6 1v1.2h-7.2v-1.2l2.6-1-.4-4-8.8-.2V-.7l8.8-1.4.1-1.6C-1.2-5.9-.8-6.9 0-6.9z';
    const SHAPES = {
        // An Il-2 or a fighter: one engine, the wings well forward.
        strike: { parts: [PLANE], k: 1.55 },
        fighter: { parts: ['M0-7c.7 0 1 .9 1.1 2.8l.1 1.8 7.8 1.6v1.5l-7.8.4-.5 4.2 2.4 1v1.1H-3.1V6.3l2.4-1-.5-4.2-7.8-.4V-.8l7.8-1.6.1-1.8C-1-6.1-.7-7 0-7z'], k: 1.45 },
        // A twin-engined bomber: long straight wings, two nacelles.
        bomber: { parts: ['M-16-2.4L-1.8-3.6H1.8L16-2.4V.6L1.8 1.4H-1.8L-16 .6z', 'M-9.4-7h2.8v8.6h-2.8zM6.6-7h2.8v8.6H6.6z', 'M0-10.4c1.2 0 1.9 1.4 1.9 3.4V7.6l4.2 1.5v1.6H-6.1V9.1l4.2-1.5V-7c0-2 .7-3.4 1.9-3.4z'], k: 1.25 },
    };
    const BURST = (() => {
        const p = [];
        for (let i = 0; i < 16; i++) {
            const a = i * Math.PI / 8, r = i % 2 ? 4.2 : 10 - (i % 4) * .9;
            p.push(`${(r * Math.cos(a)).toFixed(1)} ${(r * Math.sin(a)).toFixed(1)}`);
        }
        return 'M' + p.join('L') + 'Z';
    })();

    const clamp01 = x => Math.max(0, Math.min(1, x));
    const add = (p, q, k = 1) => ({ x: p.x + q.x * k, y: p.y + q.y * k });
    const center = (r, c) => ({ x: c * CELL + CELL / 2, y: r * CELL + CELL / 2 });
    const rot = (d, t) => ({ x: d.x * Math.cos(t) - d.y * Math.sin(t), y: d.x * Math.sin(t) + d.y * Math.cos(t) });

    function create({ fallAt, still, badge }) {
        // Which way the player's planes fly (from their rear towards the
        // enemy), kept per board so it does not swing as the front moves.
        const heading = new WeakMap();
        const lengths = new WeakMap();
        let clipN = 0;

        function headingOf(b) {
            if (heading.has(b.def)) return heading.get(b.def);
            const mean = list => list.length ? { x: list.reduce((a, u) => a + u.c, 0) / list.length, y: list.reduce((a, u) => a + u.r, 0) / list.length } : null;
            const ours = mean(b.units.filter(u => u.hp > 0 && B.isPlayer(b, u)));
            const theirs = mean(b.units.filter(u => u.hp > 0 && B.isEnemy(b, u)));
            let d = { x: 0, y: -1 };
            if (ours && theirs) {
                const dx = theirs.x - ours.x, dy = theirs.y - ours.y;
                d = Math.abs(dx) >= Math.abs(dy) ? { x: Math.sign(dx) || 1, y: 0 } : { x: 0, y: Math.sign(dy) || -1 };
            }
            heading.set(b.def, d);
            return d;
        }

        // How far from p along d the board ends, plus room for a plane.
        function reach(W, H, p, d) {
            const ts = [];
            if (d.x > 1e-6) ts.push((W - p.x) / d.x); else if (d.x < -1e-6) ts.push(-p.x / d.x);
            if (d.y > 1e-6) ts.push((H - p.y) / d.y); else if (d.y < -1e-6) ts.push(-p.y / d.y);
            return Math.min(...ts) + 46;
        }

        // A scene: the elements of one event and what moves them. Each
        // mover is f(t) → { x, y, a?, s?, o? } over the scene's time.
        function scene(W, H) {
            const shadows = svg('g', { class: 'cw-air-shadows' });
            const sky = svg('g', { class: 'cw-air-sky' });
            const top = svg('g', { class: 'cw-air-top' });
            const movers = [];
            const tracks = [];
            let end = 0;
            const sc = { shadows, sky, top, movers, tracks, W, H, held: () => false };
            sc.until = t => { end = Math.max(end, t); };
            sc.end = () => end;
            return sc;
        }

        // A straight route through point p at time t0, along d at v px/ms.
        const line = (p, d, v, t0) => t => add(p, d, v * (t - t0));

        // A flight: a plane following route(t) (side: red ours, white theirs);
        // falls at fall (ms) in smoke and crashes; fires its guns in each [from, to].
        function plane(sc, { kind, side, route, fall = null, guns = [], spin = 1 }) {
            const shape = SHAPES[kind];
            const g = svg('g', { class: `cw-plane cw-air-plane is-${side}` });
            if (guns.length) {
                const tr = svg('path', { d: 'M-2.6-8V-58M2.6-8V-58', class: 'cw-air-tracer' });
                g.append(tr);
                sc.tracks.push([tr, guns]);
            }
            for (const d of shape.parts) g.append(svg('path', { d, class: 'cw-plane-body' }));
            const sh = svg('g', { class: 'cw-air-shadow' });
            for (const d of shape.parts) sh.append(svg('path', { d }));
            let f = t => Object.assign(route(t), { s: shape.k, alt: 1 });
            if (fall !== null) {
                // Hit: it slows, spins, sinks (its shadow closes in under
                // it), trails fire and smoke, and hits the ground.
                const p0 = route(fall), p1 = route(fall + 20);
                const v = { x: (p1.x - p0.x) / 20, y: (p1.y - p0.y) / 20 };
                const a0 = Math.atan2(v.y, v.x) * 180 / Math.PI + 90;
                const drift = { x: -v.y * spin, y: v.x * spin };
                const FALL = 520;
                const at = tau => { const k = tau / FALL; return add(add(p0, v, FALL * .12 * (1 - (1 - k) ** 2)), drift, FALL * .05 * k * k); };
                f = t => {
                    if (t <= fall) return Object.assign(route(t), { s: shape.k, alt: 1 });
                    const tau = Math.min(t - fall, FALL), k = tau / FALL;
                    return Object.assign(at(tau), { a: a0 + spin * 420 * k ** 1.3, s: shape.k * (1 - .6 * k), alt: 1 - k, o: tau >= FALL - 40 ? 0 : 1 });
                };
                for (let i = 0; i < 11; i++) {
                    const tau = 20 + i * (FALL - 60) / 10;
                    puff(sc, at(tau), fall + tau, 6 + i * .7, 520, 'cw-air-smoke' + (i < 4 ? ' is-fire' : ''));
                }
                // It burns out where it hits, unless that is on a unit (it would read as a blow).
                const down = at(FALL);
                if (!sc.held(Math.floor(down.y / CELL), Math.floor(down.x / CELL))) blast(sc, down, fall + FALL, .7, false);
                sc.until(fall + FALL + 300);
            }
            sc.movers.push([g, f], [sh, t => { const p = f(t); return { x: p.x + 15 * p.alt, y: p.y + 24 * p.alt, a: p.a, s: p.s * .9, o: p.o === undefined ? 1 : p.o }; }]);
            sc.sky.append(g);
            sc.shadows.append(sh);
            return f;
        }

        // A puff of smoke (or flak) at p from t, r wide at most, for ms.
        function puff(sc, p, t, r, ms, cls) {
            const c = svg('circle', { r: 1, class: cls });
            sc.sky.append(c);
            sc.movers.push([c, u => ({ x: p.x, y: p.y, a: 0, s: u < t ? .01 : 1 + (r - 1) * Math.min(1, (u - t) / ms) ** .6, o: u < t || u > t + ms ? 0 : .85 * (1 - (u - t) / ms) })]);
            sc.until(t + ms);
        }

        // Bombs landing at p at t: an orange burst and a cloud of dust.
        function blast(sc, p, t, k = 1, dust = true) {
            const fire = svg('g', { class: 'cw-air-blast' });
            fire.append(svg('path', { d: BURST, class: 'cw-air-fire' }), svg('circle', { r: 3.6, class: 'cw-air-core' }));
            sc.top.append(fire);
            sc.movers.push([fire, u => {
                const s = u - t;
                return { x: p.x, y: p.y, a: 0, s: s < 0 ? .01 : k * (.5 + 1.1 * Math.min(1, s / 160)), o: s < 0 || s > 560 ? 0 : s < 280 ? 1 : 1 - (s - 280) / 280 };
            }]);
            sc.until(t + 560);
            if (!dust) return;
            puff(sc, add(p, { x: 3, y: -4 }), t + 100, 9 * k, 620, 'cw-air-dust');
            puff(sc, add(p, { x: -4, y: 2 }), t + 160, 8 * k, 560, 'cw-air-dust');
            sc.until(t + 720);
        }

        // A stick of two bombs from a plane on route, landing at its spot
        // under the route as it passes at pass (they lag, so they show).
        function bombs(sc, route, pass, d, r) {
            const a = Math.atan2(d.y, d.x) * 180 / Math.PI + 90;
            for (const side of [-4, 4]) {
                const from = add(route(pass - 320), r, side), to = add(route(pass), r, side * 1.6);
                const bomb = svg('ellipse', { rx: 2, ry: 3.8, class: 'cw-air-bomb' });
                sc.shadows.append(bomb);
                sc.movers.push([bomb, u => {
                    const k = clamp01((u - pass + 320) / 420);
                    return { x: from.x + (to.x - from.x) * k, y: from.y + (to.y - from.y) * k, a, s: 1 - .45 * k, o: u < pass - 320 || u > pass + 100 ? 0 : 1 };
                }]);
            }
            blast(sc, route(pass), pass + 100, 1.15);
        }

        // A formation of n planes over target p at PASS + t0: offsets
        // (back, side) behind the lead. Returns each plane's route and pass time.
        const SLOTS = [[0, 0], [27, -25], [27, 25], [54, 0]];
        function formation(sc, { n, p, d, v, t0, kind, side, guns, bomb = true, losses = {} }) {
            const r = { x: -d.y, y: d.x };
            const out = [];
            for (let i = 0; i < n; i++) {
                const [back, off] = SLOTS[i];
                const pass = PASS + t0 + back / v;
                const route = line(add(p, r, off * .75), d, v, pass);
                const f = plane(sc, { kind, side, route, fall: losses[i] === undefined ? null : losses[i], guns: guns && i < 2 ? [[pass - 430, pass - 170]] : [], spin: off < 0 ? -1 : 1 });
                if (bomb) bombs(sc, route, pass, d, r);
                out.push({ route: f, pass });
            }
            sc.until(PASS + t0 + 900 + 40 / v);
            return out;
        }

        // The speed that brings a plane over p from beyond the board in
        // PASS ms and out again in as long, whichever side is the longer.
        function speed(W, H, p, d) {
            return Math.max(reach(W, H, p, d), reach(W, H, p, { x: -d.x, y: -d.y }), 170) / PASS;
        }
        // A slight slant, so the planes come in on a diagonal towards the board's middle.
        function slant(W, H, p, d) {
            const r = { x: -d.y, y: d.x };
            const side = (W / 2 - p.x) * r.x + (H / 2 - p.y) * r.y;
            return rot(d, side >= 0 ? .22 : -.22);
        }

        // ── The events ──

        function strike(sc, b, e, idx) {
            const t = b.units.find(u => u.id === e.id);
            if (!t) return null;
            const p = center(t.r, t.c);
            const mine = Boolean(e.mine);
            const base = headingOf(b);
            const d = slant(sc.W, sc.H, p, mine ? base : { x: -base.x, y: -base.y });
            const v = speed(sc.W, sc.H, p, d);
            const t0 = idx * 130;
            const wing = e.wing ? B.wingOf(b, e.wing) : null;
            const several = b.events.filter(x => x.type === 'air' && !x.wing && Boolean(x.mine) === mine).length > 1;
            const n = wing ? Math.max(2, Math.min(4, wing.hp + (e.loss || 0))) : mine ? (several ? 2 : 4) : (several ? 2 : 3);
            // Our planes lost on the way: the enemy's fighters on an
            // unescorted wing, else the flak over the target. The lead stays.
            const lost = wing ? Math.min(e.loss || 0, n - 1, 2) : 0;
            const bare = wing && (e.loss || 0) > 1 && !b.cover;
            const losses = {};
            for (let i = 0; i < lost; i++) losses[n - 1 - i] = PASS + t0 + (bare ? 110 + i * 80 : 170 + i * 100);
            const kind = mine ? 'strike' : 'bomber';
            const planes = formation(sc, { n, p, d, v, t0, kind, side: mine ? 'red' : 'white', guns: mine, losses });
            const r = { x: -d.y, y: d.x };
            if (wing && b.cover) {
                // The escort: a fighter on each flank, a little ahead.
                for (const off of [-34, 34]) plane(sc, { kind: 'fighter', side: 'red', route: line(add(add(p, r, off), d, 10), d, v, PASS + t0) });
            }
            if (bare) {
                // An enemy fighter cuts across the formation, guns firing.
                const at = PASS + t0 + 110;
                const meet = planes[n - 1].route(at - 40);
                const cross = rot(d, Math.PI * .62);
                plane(sc, { kind: 'fighter', side: 'white', route: line(meet, cross, v * 1.15, at - 40), guns: [[at - 330, at - 30]] });
            } else if (lost) {
                for (let i = 0; i < 5; i++) {
                    const q = planes[0].route(PASS + t0 + 60 + i * 70);
                    puff(sc, add(add(q, r, (i % 2 ? 1 : -1) * (14 + i * 3)), d, -10 - i * 4), PASS + t0 + 40 + i * 70, 4, 420, 'cw-air-flak');
                }
            }
            // The blow's number, when the first bombs land.
            const hit = PASS + t0 + 100;
            const tag = badge(0, 0, `−${e.dmg}`, 'is-' + (mine ? 'red' : 'white'));
            const g = svg('g', { class: 'cw-air-badge' });
            g.append(tag);
            sc.top.append(g);
            const bx = t.c * CELL + 40, by = t.r * CELL - 2;
            sc.movers.push([g, u => ({ x: bx, y: by, a: 0, s: u < hit ? .01 : u < hit + 110 ? .6 + .6 * (u - hit) / 110 : u < hit + 220 ? 1.2 - .2 * (u - hit - 110) / 110 : 1, o: u < hit ? 0 : 1 })]);
            return { hit, unit: t };
        }

        // Our fighters take the sky: a pair over the board's middle; with
        // the enemy's fighters there, one of theirs goes down (and one of
        // ours when the wing lost a plane).
        function sweep(sc, b, e) {
            const base = headingOf(b);
            // Over the front: halfway between the two sides.
            const alive = b.units.filter(u => u.hp > 0);
            const p = alive.length ? alive.reduce((a, u) => add(a, center(u.r, u.c), 1 / alive.length), { x: 0, y: 0 }) : { x: sc.W / 2, y: sc.H / 2 };
            const d = slant(sc.W, sc.H, add(p, { x: -base.y, y: base.x }, 40), base);
            const v = speed(sc.W, sc.H, p, d);
            const fight = b.events.find(x => x.type === 'dogfight');
            const r = { x: -d.y, y: d.x };
            const wing = B.wingOf(b, e.wing);
            const spared = b.events.some(x => x.type === 'ace' && x.wing === e.wing && wing && wing.ace && wing.ace.kind === 'nine');
            const losses = fight && !spared ? { 1: PASS + 140 } : {};
            formation(sc, { n: 2, p, d, v, t0: 0, kind: 'fighter', side: 'red', guns: Boolean(fight), bomb: false, losses });
            if (fight) {
                // Theirs comes in head-on, a little aside, guns firing, and is hit.
                const back = { x: -d.x, y: -d.y };
                plane(sc, { kind: 'fighter', side: 'white', route: line(add(p, r, 12), rot(back, .18), v, PASS - 60), fall: PASS - 40, guns: [[PASS - 360, PASS - 90]], spin: -1 });
                if (fight.left > 0) sc.until(PASS + 900);
            }
            sc.until(PASS + 900);
            return null;
        }

        // The enemy's raid driven off: bombers come for our lines, our
        // fighters dive on them, the lead goes down and the rest turn back.
        function drivenOff(sc, b, idx) {
            const base = headingOf(b);
            const ours = b.units.filter(u => u.hp > 0 && B.isPlayer(b, u));
            if (!ours.length) return null;
            const p = ours.reduce((a, u) => add(a, center(u.r, u.c), 1 / ours.length), { x: 0, y: 0 });
            const d = slant(sc.W, sc.H, p, { x: -base.x, y: -base.y });
            const v = speed(sc.W, sc.H, p, d);
            const r = { x: -d.y, y: d.x };
            const t0 = idx * 260;
            const turnAt = PASS + t0 - 260;
            const lead = line(p, d, v, PASS + t0);
            plane(sc, { kind: 'bomber', side: 'white', route: lead, fall: turnAt + 40, spin: 1 });
            // The wingman banks round and flies home.
            const wingRoute = line(add(add(p, r, -22), d, -20), d, v, PASS + t0 + 20 / v);
            const R = 26, TURN = 420;
            const q = wingRoute(turnAt);
            const c = add(q, r, -R);
            plane(sc, {
                kind: 'bomber', side: 'white', route: t => {
                    if (t <= turnAt) return wingRoute(t);
                    const k = Math.min(1, (t - turnAt) / TURN);
                    const ang = Math.PI * k;
                    const pt = add(add(c, r, R * Math.cos(ang)), d, R * Math.sin(ang));
                    if (k < 1) return pt;
                    return add(add(c, r, -R), d, -v * (t - turnAt - TURN));
                },
            });
            // Our fighter (two) diving across them with guns firing.
            const meet = lead(turnAt);
            const cross = rot({ x: -d.x, y: -d.y }, .5);
            for (const [k, off] of [[0, 0], [1, 18]]) plane(sc, { kind: 'fighter', side: 'red', route: line(add(meet, r, off), cross, v * 1.2, turnAt + 20 + k * 40), guns: [[turnAt - 170 + k * 40, turnAt + 30 + k * 40]] });
            sc.until(PASS + t0 + 1000);
            return null;
        }

        // The planes' clocks: each element's keyframes sampled from its
        // mover over the scene's length, set to how far in the scene is.
        function run(sc, since, shake) {
            const D = sc.end();
            const STEP = 40;
            for (const [node, f] of sc.movers) {
                const frames = [];
                let prev = null;
                for (let t = 0; t <= D; t += STEP) {
                    const p = f(t);
                    let a = p.a;
                    if (a === undefined) {
                        const q = f(t + 20);
                        a = Math.atan2(q.y - p.y, q.x - p.x) * 180 / Math.PI + 90;
                        if (prev !== null) while (a - prev > 180) a -= 360;
                        if (prev !== null) while (prev - a > 180) a += 360;
                    }
                    prev = a;
                    frames.push({ offset: t / D, transform: `translate(${p.x.toFixed(1)}px,${p.y.toFixed(1)}px) rotate(${a.toFixed(1)}deg) scale(${(p.s === undefined ? 1 : p.s).toFixed(3)})`, opacity: p.o === undefined ? 1 : p.o });
                }
                frames[frames.length - 1].offset = 1;
                const anim = node.animate(frames, { duration: D, fill: 'both' });
                anim.currentTime = Math.min(since, D);
            }
            for (const [node, spans] of sc.tracks) {
                const frames = [{ offset: 0, opacity: 0, strokeDashoffset: 0 }];
                for (const [from, to] of spans) {
                    frames.push({ offset: clamp01(from / D) - 1e-4, opacity: 0, strokeDashoffset: 0 });
                    frames.push({ offset: clamp01(from / D), opacity: 1, strokeDashoffset: 0 });
                    frames.push({ offset: clamp01(to / D), opacity: 1, strokeDashoffset: -(to - from) / 5 });
                    frames.push({ offset: clamp01(to / D) + 1e-4, opacity: 0, strokeDashoffset: 0 });
                }
                frames.push({ offset: 1, opacity: 0, strokeDashoffset: 0 });
                const anim = node.animate(frames.filter(x => x.offset >= 0 && x.offset <= 1), { duration: D, fill: 'both' });
                anim.currentTime = Math.min(since, D);
            }
            if (shake && since < shake.hit + 320) {
                const anim = shake.node.animate([{ translate: '0 0' }, { translate: '2.5px -2px' }, { translate: '-2.5px 1.5px' }, { translate: '1.5px 1px' }, { translate: '0 0' }], { duration: 300, delay: shake.hit });
                anim.currentTime = since;
            }
        }

        // When an event was first drawn; a new one starts now.
        function sinceOf(e) {
            if (!fallAt.has(e)) fallAt.set(e, performance.now());
            return performance.now() - fallAt.get(e);
        }

        // The board's air events still playing, drawn over the units; or
        // null. unitEl(id) gives a unit's drawing (it shakes when hit).
        // Returns { node, left }: left is how long the last of them has to run.
        function layer(b, unitEl) {
            const rows = b.def.map.length, cols = b.def.map[0].length;
            const W = cols * CELL, H = rows * CELL;
            const g = svg('g', { class: 'cw-air', 'aria-hidden': 'true' });
            let left = 0;
            const id = 'cwAirClip' + (++clipN % 1000);
            const clip = svg('clipPath', { id });
            clip.append(svg('rect', { x: 0, y: 0, width: W, height: H }));
            g.append(clip);
            const body = svg('g', { 'clip-path': `url(#${id})` });
            g.append(body);
            let raidN = 0, offN = 0;
            for (const e of b.events) {
                if (!TYPES.includes(e.type)) continue;
                const idx = e.type === 'air' && !e.wing ? raidN++ : e.type === 'air-off' ? offN++ : 0;
                if (e.type === 'dogfight') continue; // played with its cover
                const since = sinceOf(e);
                if (still()) {
                    // A short flash where the bombs fell, nothing flying.
                    const t = e.type === 'air' && b.units.find(u => u.id === e.id);
                    if (!t || since > 600) continue;
                    const p = center(t.r, t.c);
                    const fire = svg('g', { class: 'cw-air-blast', transform: `translate(${p.x} ${p.y})` });
                    fire.append(svg('path', { d: BURST, class: 'cw-air-fire' }), svg('circle', { r: 3.6, class: 'cw-air-core' }));
                    body.append(fire);
                    fire.animate([{ opacity: 1 }, { opacity: 1, offset: .6 }, { opacity: 0 }], { duration: 600, fill: 'both' }).currentTime = since;
                    left = Math.max(left, 600 - since);
                    continue;
                }
                const sc = scene(W, H);
                sc.held = (r, c) => b.units.some(u => u.hp > 0 && u.r === r && u.c === c);
                const out = e.type === 'air' ? strike(sc, b, e, idx) : e.type === 'cover' ? sweep(sc, b, e) : drivenOff(sc, b, idx);
                lengths.set(e, sc.end());
                if (since >= sc.end()) continue;
                body.append(sc.shadows, sc.sky, sc.top);
                const node = out && out.unit && unitEl(out.unit.id);
                run(sc, since, node ? { node, hit: out.hit } : null);
                left = Math.max(left, sc.end() - since);
            }
            return left > 0 ? { node: g, left } : null;
        }

        // Whether an event is still being flown (its plain marks wait).
        function busy(e) {
            if (!TYPES.includes(e.type) || still()) return false;
            if (!fallAt.has(e)) return true;
            return performance.now() - fallAt.get(e) < (lengths.get(e) || 2000);
        }

        // Skipped: the air events of a turn are done at once.
        function finish(events) {
            for (const e of events) if (TYPES.includes(e.type)) fallAt.set(e, -1e9);
        }

        return { layer, busy, finish, TYPES };
    }

    root.WarAir = { create, PASS, HIT: PASS + 100 };
})(window);
