/* Part of the war games' screen (war/ui/game.js): the strategic map: its fronts, routes, enemy markers and the zoom on an operation.
   The parts are one screen cut by subject; they share the object ui
   (window.WarScreen), which holds the state more than one part touches and
   the functions and values one part gives the others. */
(function (ui) {
    'use strict';

    const { txt, D, G, A, U, W, el, svg, picture, signed, textWidth, star, starIcon, MAP_MARKS, markOf, $, NARROW, MOTION_MS, stillMotion, mapEl,
        points, phases, LABEL_AT, routeOf, paintBasemap, render, foeAs, renderVoice } = ui;
    Object.assign(ui, { zoomOperation, showSpot, overlayRoot, renderMap, fateOf, showFront, mapSeen, awaitMap, revealCard, withSpotlight,
        bindSpotlight, renderControlPhase });

    let lit = null;                 // the front whose card the pointer or focus is on
    let frontBoxes = {};            // map: each active front's extent, in map units
    let fitKey = null;              // the season and width the map was last fitted for


    // On a narrow screen the speaker slides into the map's view.
    // While an operation is told the map closes in on it (wide screens
    // too, inside the frame's height): its whole drawing in the upper half
    // of the view, its bubble under it. After, the map goes back.
    let opZoom = null;
    function zoomOperation(id) {
        if (opZoom === id) return;
        const root = mapEl.querySelector('svg');
        opZoom = id;
        if (!id) {
            mapEl.classList.remove('is-op-zoom');
            mapEl.style.removeProperty('--opk');
            if (!NARROW.matches) { root.style.width = overlayRoot().style.width = ''; mapEl.style.height = ''; }
            fitKey = null;
            fitMap();
            paintBasemap();
            return;
        }
        const steps = points.operations[id];
        const b = steps[steps.length - 1].box;
        const W = Number(root.getAttribute('viewBox').split(' ')[2]);
        const fw = mapEl.clientWidth, fh = mapEl.clientHeight;
        if (!fw || !fh) return;
        mapEl.style.height = `${fh}px`;
        mapEl.classList.add('is-op-zoom');
        const was = root.getBoundingClientRect().width / W;
        // A phone's frame is short: the drawing takes its top third.
        const [tall, top] = NARROW.matches ? [0.3, 0.03] : [0.45, 0.15];
        const k = Math.min(Math.max(NARROW.matches ? fw / W : was, Math.min(fw * 0.7 / (b.x1 - b.x0), fh * tall / (b.y1 - b.y0))), was * 4);
        root.style.width = overlayRoot().style.width = `${Math.round(W * k)}px`;
        // Words and arrows keep their size on screen however close it goes.
        mapEl.style.setProperty('--opk', k.toFixed(3));
        paintBasemap();
        mapEl.scrollTo({ left: (b.x0 + b.x1) / 2 * k - fw / 2, top: b.y0 * k - fh * top, behavior: 'auto' });
    }

    // On a phone the map's short frame slides to a speaker at (x, y) so
    // its bubble (need: its height with the tail) fits above it, or, too
    // tall for that, below it. True when it moved.
    function showSpot(x, y, need) {
        if (!NARROW.matches) return false;
        const { scrollLeft: l, scrollTop: t, clientWidth: w, clientHeight: h } = mapEl;
        // Slid only as far as it takes, so the front the map was fitted to stays in sight.
        const across = x < l + 40 ? x - 60 : x > l + w - 40 ? x - w + 60 : l;
        const above = need + 20 <= h;
        const fits = above ? y - need >= t && y <= t + h - 20 : y >= t + 10 && y + need <= t + h;
        const down = fits ? t : above ? y - need - 6 : y - 14;
        if (across === l && down === t) return false;
        mapEl.scrollTo({ left: across, top: down, behavior: 'auto' });
        return mapEl.scrollLeft !== l || mapEl.scrollTop !== t;
    }

    // The game's layer sits in its own svg over the basemap's, on its own
    // compositing layer: redrawing it or playing its motion then never
    // repaints the coastline, rivers and history's areas. Painting them
    // with every frame of the season's motion tore the enlarged phone map
    // into stale tiles.
    let overSvg = null;
    function overlayRoot() {
        if (overSvg) return overSvg;
        overSvg = svg('svg', { viewBox: mapEl.querySelector('svg').getAttribute('viewBox'), class: 'cw-map-over' });
        mapEl.append(overSvg);
        return overSvg;
    }

    // The game's layer over the basemap: front chains from Moscow, cities
    // held (filled red) or lost (hollow), the contested city's badge.
    function renderMap() {
        const root = overlayRoot();
        let layer = root.querySelector('#cwOverlay');
        if (layer) layer.remove();
        layer = svg('g', { id: 'cwOverlay' });
        const fc = ui.s.phase === 'plan' ? G.forecast(ui.s).fronts : null;
        const results = ui.s.phase === 'plan' ? null : ui.s.records[ui.s.records.length - 1].fronts;
        const active = fc ? G.activeFronts(ui.s) : Object.keys(results);
        const turn = fc ? ui.s.turn : ui.s.records[ui.s.records.length - 1].turn;
        const key = `${turn}:${fc ? 'plan' : 'review'}`;
        if (ui.motion.key !== key) ui.motion = { key, at: mapSeen() || !('IntersectionObserver' in window) ? performance.now() : null };
        if (ui.motion.at === null) awaitMap();
        layer.classList.add(fc ? 'is-plan' : 'is-review');
        const since = ui.motion.at === null ? 0 : performance.now() - ui.motion.at;
        if (ui.motion.at === null || since < MOTION_MS) {
            layer.classList.add(ui.motion.at === null ? 'is-waiting' : 'is-entering');
            layer.style.setProperty('--since', `${Math.round(since)}ms`);
        }
        const avoid = [];   // boxes the attackers' markers keep clear of
        // Every word on the map with its box (shared with avoid), so that settleWords can move or drop the ones that collide.
        const words = [], titles = [];
        frontBoxes = {};
        ui.markers = {};
        // The main lines' names (the lines themselves are in the basemap).
        for (const r of points.railways || []) {
            const [x, y] = r.at;
            const label = svg('text', { x, y, 'text-anchor': 'middle', class: 'cw-railway-label' }, r.name);
            layer.append(label);
            const w = textWidth(r.name, 9.5);
            const box = { x0: x - w / 2, x1: x + w / 2, y0: y - 9, y1: y + 2 };
            avoid.push(box);
            words.push({ kind: 'soft', el: label, box });
        }
        // Places the words name that no front runs through: regions and
        // rivers in faint italics, towns with a small dot, and places off
        // the map at its edge with an arrow their way.
        for (const p of points.places || []) {
            if (p.kind === 'town') layer.append(svg('circle', { cx: p.x, cy: p.y, r: 2, class: 'cw-place-dot' }));
            const side = p.kind === 'town' && !p.pos;
            const x = side ? p.x + 4 : p.x, y = p.pos === 'below' ? p.y + 11 : p.pos === 'above' ? p.y - 5 : side ? p.y + 3 : p.y;
            const label = svg('text', { x, y, 'text-anchor': side ? 'start' : 'middle', class: `cw-map-place is-${p.kind}` }, p.name);
            layer.append(label);
            // The markers keep clear of a region's name too (the Donbas under the Southern Front's).
            const w = textWidth(p.name, 12);
            const box = { x0: side ? x : x - w / 2, x1: side ? x + w : x + w / 2, y0: y - 11, y1: y + 3 };
            avoid.push(box);
            if (p.kind === 'town') words.push({ kind: 'fixed', box: { x0: p.x - 3, x1: p.x + 3, y0: p.y - 3, y1: p.y + 3 } }, { kind: 'point', el: label, box, pt: p, w, at: [[4, 3, 'start'], [-4, 3, 'end'], [0, 11, 'middle'], [0, -5, 'middle']] });
            else words.push({ kind: 'soft', el: label, box });
        }
        const ARROW = { east: '→', west: '←', north: '↑', south: '↓' };
        for (const p of points.beyond || []) {
            const anchor = p.side === 'east' ? 'end' : p.side === 'west' ? 'start' : 'middle';
            const x = p.x + (p.side === 'east' ? -4 : p.side === 'west' ? 4 : 0);
            const y = p.y + (p.side === 'south' ? -5 : p.side === 'north' ? 12 : 3);
            layer.append(svg('text', { x, y, 'text-anchor': anchor, class: 'cw-map-place is-beyond' }, p.side === 'west' || p.side === 'north' ? `${ARROW[p.side]} ${p.name}` : `${p.name} ${ARROW[p.side]}`));
            const w = textWidth(p.name, 9.5) + 14, x0 = anchor === 'end' ? x - w : anchor === 'start' ? x : x - w / 2;
            words.push({ kind: 'fixed', box: { x0, x1: x0 + w, y0: y - 9, y1: y + 2 } });
        }
        // The front as one line across the fronts: through the point
        // between each front's last held city and the next, in the order
        // the fronts lie around the capital (a ring when they lie all
        // round it); history's front dotted beside it where it differs.
        {
            const hub = points.hub;
            const edge = (id, n) => {
                const pts = points.fronts[id];
                const a = n > 0 ? pts[Math.min(n, pts.length) - 1] : hub;
                if (n >= pts.length) { const b4 = pts[pts.length - 2] || hub; return { x: a.x + (a.x - b4.x) * .3, y: a.y + (a.y - b4.y) * .3 }; }
                return { x: (a.x + pts[n].x) / 2, y: (a.y + pts[n].y) / 2 };
            };
            const angle = id => { const z = points.fronts[id][points.fronts[id].length - 1]; return Math.atan2(z.y - hub.y, z.x - hub.x); };
            const ring = D.frontOrder.slice().sort((a, b) => angle(a) - angle(b));
            let gap = 0, from = 0;
            ring.forEach((id, i) => {
                const g = (angle(ring[(i + 1) % ring.length]) - angle(id) + 2 * Math.PI) % (2 * Math.PI) || 2 * Math.PI;
                if (g > gap) { gap = g; from = (i + 1) % ring.length; }
            });
            const order = ring.slice(from).concat(ring.slice(0, from));
            const closed = gap < Math.PI * 0.8;
            // A smooth line through the points (quadratic curves through their midpoints).
            const curve = list => {
                if (list.length < 2) return '';
                const mid = (a, b) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
                if (closed) {
                    const n = list.length, m0 = mid(list[n - 1], list[0]);
                    return `M${m0.x} ${m0.y}` + list.map((p, i) => { const m = mid(p, list[(i + 1) % n]); return `Q${p.x} ${p.y} ${m.x} ${m.y}`; }).join('') + 'Z';
                }
                let d = `M${list[0].x} ${list[0].y}`;
                for (let i = 1; i < list.length - 1; i++) { const m = mid(list[i], list[i + 1]); d += `Q${list[i].x} ${list[i].y} ${m.x} ${m.y}`; }
                return d + `L${list[list.length - 1].x} ${list[list.length - 1].y}`;
            };
            const before = G.prevOf(ui.s.turn);
            const histAt = id => (ui.s.phase === 'plan' ? (before < 0 ? D.startLines[id] : D.fronts[id].history[before]) : D.fronts[id].history[ui.s.turn]);
            if (order.some(id => histAt(id) !== ui.s.lines[id])) layer.append(svg('path', { d: curve(order.map(id => edge(id, histAt(id)))), class: 'cw-frontline is-history' }));
            layer.append(svg('path', { d: curve(order.map(id => edge(id, ui.s.lines[id]))), class: 'cw-frontline' }));
        }
        for (const id of D.frontOrder) {
            const pts = points.fronts[id];
            const line = ui.s.lines[id];
            const isActive = active.includes(id);
            // The forecast line while planning: cities to lose or retake get
            // a dashed ring in the colour they will turn, and the chain runs
            // solid to the line both now and after, dashed over the change.
            const after = fc && fc[id] ? line + fc[id].change : line;
            const chain = [points.hub, ...pts];
            const pathOf = list => routeOf(list).map(p => `${p.x},${p.y}`).join(' ');
            const steady = Math.min(line, after);
            const moving = Math.max(line, after);
            const front = svg('g', { 'data-front': id });
            layer.append(front);
            if (isActive) titles.push({ id, pts, front });
            front.append(svg('polyline', { points: pathOf(chain), class: 'cw-chain' }));
            if (isActive) {
                // The held stretch along the railway it was held by.
                if (steady > 0) front.append(svg('polyline', { points: pathOf(chain.slice(0, steady + 1)), class: 'cw-rail' }));
                front.append(svg('polyline', { points: pathOf(chain.slice(0, steady + 1)), class: 'cw-chain is-active' }));
                if (moving > steady) front.append(svg('polyline', { points: pathOf(chain.slice(steady, moving + 1)), class: 'cw-chain is-active is-moving' }));
            }
            const foeKind = isActive ? ui.holderOf(id, turn).kind : null;
            pts.forEach((p, i) => {
                const held = i < line;
                const r = isActive ? 5.5 : 4.5;
                // In the review a city that changed hands pops in its new colour.
                const flipped = results && results[id] && (i < results[id].before) !== held;
                front.append(svg('circle', { cx: p.x, cy: p.y, r, class: 'cw-city ' + (held ? 'is-held' : 'is-lost k-' + ui.holderOf(id, turn).kind) + (flipped ? ' is-flipped' : '') }));
                if (held !== (i < after)) {
                    front.append(svg('circle', { cx: p.x, cy: p.y, r: r + 4, class: 'cw-ring-under' }));
                    front.append(svg('circle', { cx: p.x, cy: p.y, r: r + 4, class: 'cw-ring ' + (held ? 'k-' + foeKind : 'is-red') }));
                }
                const [dx, dy, anchor] = LABEL_AT[p.name] || [8, 4, 'start'];
                const label = svg('text', { x: p.x + dx, y: p.y + dy, 'text-anchor': anchor, class: 'cw-city-label' + (isActive ? ' is-active' : '') }, p.name);
                front.append(label);
                const w = textWidth(p.name, 11);
                const x0 = anchor === 'end' ? p.x + dx - w : p.x + dx;
                const box = { x0, x1: x0 + w, y0: p.y + dy - 10, y1: p.y + dy + 3 };
                avoid.push({ x0: p.x - 10, x1: p.x + 10, y0: p.y - 10, y1: p.y + 10 }, box);
                words.push({ kind: 'fixed', box: { x0: p.x - r - 1, x1: p.x + r + 1, y0: p.y - r - 1, y1: p.y + r + 1 } });
                // A fighting front's cities keep their names where the scenario put them; the others' give way.
                words.push(isActive ? { kind: 'fixed', box, el: label, front: id } : { kind: 'point', front: id, el: label, box, pt: p, w, at: [[dx, dy, anchor], [-8, 4, 'end'], [8, 4, 'start'], [0, 17, 'middle'], [0, -9, 'middle']] });
            });
        }
        const m = points.hub;
        layer.append(svg('circle', { cx: m.x, cy: m.y, r: 13, class: 'cw-moscow-ring' }));
        layer.append(svg('path', { d: star(m.x, m.y, 10, 4.2), class: 'cw-moscow' }));
        layer.append(svg('text', { x: m.x + 11, y: m.y + 4, class: 'cw-city-label is-capital' }, m.name));
        avoid.push({ x0: m.x - 10, x1: m.x + 11 + textWidth(m.name, 13), y0: m.y - 10, y1: m.y + 6 });
        words.push({ kind: 'fixed', box: { x0: m.x - 14, x1: m.x + 11 + textWidth(m.name, 13), y0: m.y - 14, y1: m.y + 14 } });
        const soft = settleWords(words, titles, avoid);
        // Cities' and towns' names go over every line (a later front's chain ran through an earlier one's names).
        for (const w of words) {
            if (!w.el || w.kind === 'soft') continue;
            if (w.front) w.el.setAttribute('data-front', w.front);
            layer.append(w.el);
        }
        const marked = avoid.length;
        // A card with a map mark (glyph: Trotsky's train, a cavalry army)
        // sits on the railway where it must: the markers and the strength
        // icons keep clear of it. A second mark on the front stands behind
        // the first on the same line (glyphs.js MAP_MARKS order).
        const marks = {};
        const sent = (id, test) => ui.s.plan && ui.s.plan.alloc[id] !== undefined && ui.s.plan.cards.some(c => c.target === id && test(D.cards[c.id]));
        for (const id of active) {
            marks[id] = [];
            for (const glyph of Object.keys(MAP_MARKS)) {
                if (!sent(id, card => markOf(card) === glyph)) continue;
                const mark = markOnRail(id, 24 + 30 * marks[id].length, glyph);
                marks[id].push(mark);
                avoid.push(mark.box);
            }
        }
        const gliding = new Set();
        for (const [i, id] of active.entries()) {
            const marker = foeMarker(id, points.fronts[id], ui.s.lines[id], fc && fc[id], results && results[id], avoid);
            frontBoxes[id] = [marker.box, ...points.fronts[id].map(p => ({ x0: p.x - 12, x1: p.x + 60, y0: p.y - 12, y1: p.y + 12 }))].reduce(unite);
            ui.markers[id] = marker;
            marker.g.setAttribute('data-front', id);
            marker.g.style.setProperty('--order', i);
            layer.append(marker.g);
            // The legion and Wrangel come down their railway from beyond.
            if (fc && marker.g.classList.contains('m-rail')) glide(`foe:${id}`, marker.g.querySelector('.cw-foe-body'), foeRoute(id), i * 220, gliding);
            if (ui.s.plan && ui.s.plan.alloc[id] !== undefined) {
                const pips = troopPips(id, marker, avoid);
                pips.setAttribute('data-front', id);
                layer.append(pips);
                const line = ui.s.lines[id];
                // The divisions and the train run out from Moscow by rail,
                // each unit on its own: one sent later runs out by itself.
                if (fc && line > 0) {
                    const route = routeOf([points.hub, ...points.fronts[id].slice(0, line)]);
                    pips.querySelectorAll('[data-unit]').forEach((u, k) => {
                        const name = `${u.dataset.unit}:${id}`;
                        shift(name, u, glide(name, u, route, i * 220 + 500 + k * 45, gliding));
                    });
                }
                for (const [k, mark] of marks[id].entries()) {
                    mark.g.setAttribute('data-front', id);
                    layer.append(mark.g);
                    if (fc) glide(`${mark.glyph}:${id}`, mark.g, mark.route, i * 220 + 650 + 100 * k, gliding);
                }
            }
        }
        for (const kept of [glides.start, glides.pos, glides.shift]) for (const name of Object.keys(kept)) if (!gliding.has(name)) delete kept[name];
        // A railway's, a region's or a river's name under an attacker's marker or the strength icons goes.
        for (const w of soft) if (avoid.slice(marked).some(o => hit(w.box, o))) w.el.remove();
        root.insertBefore(layer, root.querySelector('#cwOp'));
        markPicked();
        spotlight(lit);
        renderControlPhase();
        fitMap();
        renderVoice();
    }

    // Units sliding along a railway, quick and smooth (Web Animations, as
    // the keyframes follow each route): a translate from each point of the
    // route to its end, so the unit, wherever it is drawn beside the line,
    // runs parallel to it at an even speed. Those on the map as the season
    // opens go in turn with the entrance (paused like it while the map is
    // out of view); one added later (the train sent, a front's first
    // division) sets off at once. Each start is kept, so a redraw mid-way
    // carries on.
    const glides = { key: null, start: {}, pos: {}, shift: {} };
    function glide(name, node, route, delay, seen) {
        seen.add(name);
        if (glides.key !== ui.motion.key) Object.assign(glides, { key: ui.motion.key, start: {}, pos: {}, shift: {} });
        if (stillMotion() || route.length < 2) return false;
        const end = route[route.length - 1];
        const at = [0];
        for (let i = 1; i < route.length; i++) at.push(at[i - 1] + Math.hypot(route[i].x - route[i - 1].x, route[i].y - route[i - 1].y));
        const total = at[at.length - 1];
        if (total < 4) return false;
        const duration = Math.min(1100, 450 + total * 0.9);
        const now = performance.now();
        const entering = ui.motion.at === null || now - ui.motion.at < MOTION_MS;
        if (glides.start[name] === undefined && ui.motion.at !== null) glides.start[name] = entering ? Math.max(now, ui.motion.at + delay) : now;
        const start = glides.start[name];
        if (start !== undefined && now - start >= duration) return false;
        const frames = route.map((p, i) => ({
            offset: at[i] / total,
            translate: `${(p.x - end.x).toFixed(1)}px ${(p.y - end.y).toFixed(1)}px`,
            fillOpacity: i ? 1 : 0,
            strokeOpacity: i ? 1 : 0,
        }));
        const anim = node.animate(frames, { duration, delay: start === undefined ? delay : start - now, easing: 'cubic-bezier(.25, .1, .2, 1)', fill: 'backwards' });
        if (start === undefined) anim.pause();
        return true;
    }

    // A unit already on the map whose slot moved (the row regrown by a
    // division or the commissar sent) slides over to it on its own.
    function shift(name, node, running) {
        const x = Number(node.dataset.x), y = Number(node.dataset.y);
        const was = glides.pos[name];
        glides.pos[name] = { x, y };
        if (running || stillMotion()) { delete glides.shift[name]; return; }
        const now = performance.now();
        if (was && (was.x !== x || was.y !== y)) glides.shift[name] = { dx: was.x - x, dy: was.y - y, at: now };
        const sh = glides.shift[name];
        if (!sh || now - sh.at >= 300) return;
        node.animate([{ translate: `${sh.dx.toFixed(1)}px ${sh.dy.toFixed(1)}px` }, { translate: '0px 0px' }], { duration: 300, delay: sh.at - now, easing: 'cubic-bezier(.25, .1, .2, 1)', fill: 'backwards' });
    }

    // The way the attackers on a rail front come: down the railway from
    // the far end of their front to the first city they hold, led in
    // from beyond along the last stretch so the run is never too short.
    function foeRoute(id) {
        const pts = points.fronts[id];
        const line = ui.s.lines[id];
        const n = pts.length;
        const far = pts.slice(Math.min(line, n - 1)).reverse();
        const route = far.length > 1 ? routeOf(far) : [far[0]];
        let total = 0;
        for (let i = 1; i < route.length; i++) total += Math.hypot(route[i].x - route[i - 1].x, route[i].y - route[i - 1].y);
        if (total < 110) {
            const a = route[0];
            const b = route.length > 1 ? route[1] : (n > 1 ? pts[n - 2] : points.hub);
            const len = Math.hypot(a.x - b.x, a.y - b.y) || 1;
            const lead = 110 - total;
            route.unshift({ x: a.x + (a.x - b.x) / len * lead, y: a.y + (a.y - b.y) / len * lead });
        }
        return route;
    }

    // How the season went for the attacker: beaten back (the Reds took
    // a city, or held with strength to spare) or surging on (it took one).
    function fateOf(result) {
        return result.after < result.before ? 'surging' : result.after > result.before || result.margin >= 0 ? 'beaten' : null;
    }

    const unite = (a, b) => ({ x0: Math.min(a.x0, b.x0), x1: Math.max(a.x1, b.x1), y0: Math.min(a.y0, b.y0), y1: Math.max(a.y1, b.y1) });

    // A narrow screen draws the map too small to read whole. Each season
    // (its plan, its result) opens on the fronts that fight, as large as fits (and never smaller
    // than readable, never larger than twice that); the rest is a swipe
    // away inside the frame. Panning by hand is kept until the next season.
    function fitMap() {
        if (opZoom) return;
        const root = mapEl.querySelector('svg');
        if (!NARROW.matches) { root.style.width = overlayRoot().style.width = ''; mapEl.style.height = ''; fitKey = null; return; }
        const fw = mapEl.clientWidth;
        const key = `${ui.motion.key}:${fw}`;
        if (!fw || key === fitKey || !Object.keys(frontBoxes).length) return;
        fitKey = key;
        const [, , W, H] = root.getAttribute('viewBox').split(' ').map(Number);
        const fh = Math.round(Math.min(fw * H / W, window.innerHeight * 0.36));
        mapEl.style.height = fh + 'px';
        const m = points.hub;
        const all = Object.values(frontBoxes).reduce(unite, { x0: m.x - 12, x1: m.x + 70, y0: m.y - 12, y1: m.y + 12 });
        const PAD = 12;
        const fit = Math.min(fw / (all.x1 - all.x0 + 2 * PAD), fh / (all.y1 - all.y0 + 2 * PAD));
        const scale = Math.min(Math.max(fit, fw / W, 0.85), 1.7);
        root.style.width = overlayRoot().style.width = `${Math.round(W * scale)}px`;
        paintBasemap();
        // Cut short of all of them: open on the picked front while planning,
        // on the front whose line moved most in a season's result.
        const focus = ui.s.phase === 'plan' ? ui.picked : movedMost();
        const box = scale > fit && frontBoxes[focus] ? frontBoxes[focus] : all;
        frameBox(box, box === all ? null : ui.markers[focus] && ui.markers[focus].box, scale);
    }
    function movedMost() {
        const r = ui.s.records[ui.s.records.length - 1];
        if (!r) return ui.picked;
        const shift = f => Math.abs(f.after - f.before) * 100 + Math.abs(f.margin || 0);
        return Object.keys(r.fronts).reduce((a, z) => !a || shift(r.fronts[z]) > shift(r.fronts[a]) ? z : a, null) || ui.picked;
    }
    // Centres the frame on a front's box, but never with the attacker's
    // marker (and its name) cut off: that is what the front is about.
    function frameBox(box, keep, scale, behavior) {
        const { clientWidth: w, clientHeight: h } = mapEl;
        const PAD = 8;
        let left = (box.x0 + box.x1) / 2 * scale - w / 2, top = (box.y0 + box.y1) / 2 * scale - h / 2;
        if (keep) {
            left = Math.min(Math.max(left, keep.x1 * scale + PAD - w), keep.x0 * scale - PAD);
            top = Math.min(Math.max(top, keep.y1 * scale + PAD - h), keep.y0 * scale - PAD);
        }
        mapEl.scrollTo({ left, top, behavior: behavior || 'auto' });
    }

    // A front picked off the map's view slides into it, its marker whole.
    function showFront(id) {
        const box = frontBoxes[id];
        if (!NARROW.matches || !box) return;
        const root = mapEl.querySelector('svg');
        const scale = root.getBoundingClientRect().width / Number(root.getAttribute('viewBox').split(' ')[2]);
        const { scrollLeft: l, scrollTop: t, clientWidth: w, clientHeight: h } = mapEl;
        const keep = ui.markers[id] && ui.markers[id].box;
        const inside = x => x.x0 * scale >= l && x.x1 * scale <= l + w && x.y0 * scale >= t && x.y1 * scale <= t + h;
        if (inside(box) || (keep && inside(keep) && (box.x1 - box.x0) * scale > w)) return;
        frameBox(box, keep, scale, stillMotion() ? 'auto' : 'smooth');
    }
    window.addEventListener('resize', () => { if (ui.s && !$('cwCampaign').hidden) { fitMap(); paintBasemap(); } });
    // Two fingers on the map (a narrow screen, where it scrolls in its
    // frame): it grows and shrinks about the point between them, from the
    // frame's width up to 2.6 times the drawing; the bitmap under it is
    // stretched meanwhile and drawn anew when the fingers lift.
    let pinch = null;
    const spread = e => Math.hypot(e.touches[0].clientX - e.touches[1].clientX, e.touches[0].clientY - e.touches[1].clientY);
    mapEl.addEventListener('touchstart', e => {
        if (e.touches.length !== 2 || !NARROW.matches || opZoom) { pinch = null; return; }
        const root = mapEl.querySelector('svg');
        const W = Number(root.getAttribute('viewBox').split(' ')[2]);
        pinch = { d: spread(e) || 1, W, scale: root.getBoundingClientRect().width / W };
    }, { passive: true });
    mapEl.addEventListener('touchmove', e => {
        if (!pinch || e.touches.length !== 2) return;
        e.preventDefault();
        const root = mapEl.querySelector('svg');
        const now = root.getBoundingClientRect().width / pinch.W;
        const next = Math.min(Math.max(pinch.scale * spread(e) / pinch.d, mapEl.clientWidth / pinch.W), 2.6);
        const box = mapEl.getBoundingClientRect();
        const cx = (e.touches[0].clientX + e.touches[1].clientX) / 2 - box.left, cy = (e.touches[0].clientY + e.touches[1].clientY) / 2 - box.top;
        const mx = (mapEl.scrollLeft + cx) / now, my = (mapEl.scrollTop + cy) / now;
        const w = `${Math.round(pinch.W * next)}px`;
        root.style.width = overlayRoot().style.width = w;
        const bitmap = mapEl.querySelector('.cw-map-bitmap');
        if (bitmap) { bitmap.style.width = w; bitmap.style.height = 'auto'; }
        mapEl.scrollTo(mx * next - cx, my * next - cy);
    }, { passive: false });
    for (const end of ['touchend', 'touchcancel']) mapEl.addEventListener(end, () => { if (pinch) { pinch = null; paintBasemap(); } });


    // The map is in sight: a third of it on screen.
    function mapSeen() {
        const r = mapEl.getBoundingClientRect();
        const shown = Math.min(r.bottom, window.innerHeight) - Math.max(r.top, 0);
        return r.height > 0 && shown >= r.height * 0.3;
    }

    // A waiting entrance also checks for itself. The observer below only
    // reports a change: a map already in view when the season was sent
    // (pinned while planning) and back in view after the re-layout never
    // crossed its threshold, and the motion waited for good.
    let mapWait = 0;
    function awaitMap() {
        window.clearTimeout(mapWait);
        mapWait = window.setTimeout(() => {
            if (ui.motion.at !== null || !ui.s || $('cwCampaign').hidden) return;
            if (!mapSeen()) return awaitMap();
            ui.motion.at = performance.now();
            renderMap();
        }, 200);
    }

    // An entrance waiting off screen starts when the map scrolls into view.
    if ('IntersectionObserver' in window) {
        new IntersectionObserver(entries => {
            if (!entries.some(e => e.isIntersecting) || !ui.motion.key || ui.motion.at !== null) return;
            if (!ui.s || !['plan', 'review'].includes(ui.s.phase) && !(ui.s.phase === 'battle' && !ui.reviewSeen)) return;
            ui.motion.at = performance.now();
            renderMap();
        }, { threshold: 0.3 }).observe(mapEl);
    }

    // The attackers on the map: flags and names beside the first city they
    // hold, or beyond the outermost city when they hold none yet, with an
    // arrow at the city they are taking; the strength / pressure row below.
    // A fighting front's name in a poster's big letters under its chain:
    // laid along the line from its first city to its last when that runs
    // flat enough to read, else level beside it, away from Moscow.
    // (The first place tried is that one; settleWords tries the others when it lies on other words.)
    function frontTitle(id, pts) {
        const a = pts.length > 1 ? pts[0] : points.hub, b = pts[pts.length - 1];
        const name = D.fronts[id].name;
        let deg = Math.atan2(b.y - a.y, b.x - a.x) * 180 / Math.PI;
        if (deg > 90) deg -= 180;
        if (deg <= -90) deg += 180;
        const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
        const spots = [];
        if (Math.abs(deg) <= 40) {
            const r = deg * Math.PI / 180, cos = Math.cos(r), sin = Math.sin(r);
            // Along the line and across it: above it first, then under it, then further off.
            for (const d of [20, -30, 38, -48]) for (const t of [0, 45, -45, 90, -90]) spots.push({ x: mx + cos * t + sin * d, y: my + sin * t - cos * d, deg });
        } else {
            const side = mx < points.hub.x ? -1 : 1, off = textWidth(name, 21) / 2 + 26;
            for (const k of [side, -side]) for (const dy of [0, 30, -30, 60, -60]) spots.push({ x: mx + k * off, y: my + 7 + dy, deg: 0 });
        }
        // The title's letters as boxes, one a letter along its baseline.
        const letters = [...name];
        const boxes = s => {
            const r = s.deg * Math.PI / 180, cos = Math.cos(r), sin = Math.sin(r), step = 21 * 1.14;
            return letters.map((ch, i) => {
                if (ch === ' ') return null;
                const t = (i - (letters.length - 1) / 2) * step, cx = s.x + cos * t + sin * 8, cy = s.y + sin * t - cos * 8;
                return { x0: cx - 12, x1: cx + 12, y0: cy - 12, y1: cy + 12 };
            }).filter(Boolean);
        };
        const draw = s => svg('text', Object.assign({ x: s.x.toFixed(1), y: s.y.toFixed(1), 'text-anchor': 'middle', class: 'cw-front-title', 'aria-hidden': 'true' },
            s.deg ? { transform: `rotate(${s.deg.toFixed(1)} ${s.x.toFixed(1)} ${s.y.toFixed(1)})` } : {}), name);
        return { spots, boxes, draw };
    }

    // The map's words kept off one another (2026-12-20): cities of the fronts not fought on and the
    // towns try the other sides of their dot; each fighting front's title takes the place that lies
    // on the fewest words; then a railway's, a region's or a river's name that still lies on a city,
    // a name or a title shifts a little or, failing that, is not drawn. Boxes are changed in place
    // (they are the ones in avoid). Returns the soft words left, for the markers to clear after.
    const hit = (a, b) => a.x0 < b.x1 && a.x1 > b.x0 && a.y0 < b.y1 && a.y1 > b.y0;
    function settleWords(words, titles, avoid) {
        const [, , W, H] = mapEl.querySelector('svg').getAttribute('viewBox').split(' ').map(Number);
        const taken = words.filter(w => w.kind === 'fixed').map(w => w.box);
        for (const w of words.filter(x => x.kind === 'point')) {
            const boxAt = ([dx, dy, anchor]) => {
                const x = w.pt.x + dx, x0 = anchor === 'end' ? x - w.w : anchor === 'start' ? x : x - w.w / 2;
                return { x0, x1: x0 + w.w, y0: w.pt.y + dy - 10, y1: w.pt.y + dy + 3 };
            };
            const clear = b => b.x0 > 2 && b.x1 < W - 2 && b.y0 > 2 && b.y1 < H - 2 && !taken.some(o => hit(b, o));
            if (!clear(w.box)) {
                const at = w.at.find(a => clear(boxAt(a)));
                if (at) {
                    w.el.setAttribute('x', w.pt.x + at[0]);
                    w.el.setAttribute('y', w.pt.y + at[1]);
                    w.el.setAttribute('text-anchor', at[2]);
                    Object.assign(w.box, boxAt(at));
                }
            }
            taken.push(w.box);
        }
        const softs = words.filter(w => w.kind === 'soft');
        for (const t of titles) {
            const title = frontTitle(t.id, t.pts);
            let best = null;
            title.spots.forEach((s, i) => {
                const bs = title.boxes(s);
                const cost = bs.reduce((c, b) => c + (b.x0 < 4 || b.x1 > W - 4 || b.y0 < 4 || b.y1 > H - 4 ? 5 : 0)
                    + taken.filter(o => hit(b, o)).length * 2 + softs.filter(o => hit(b, o.box)).length * .5, 0) + i * .05;
                if (!best || cost < best.cost) best = { cost, s, bs };
            });
            t.front.insertBefore(title.draw(best.s), t.front.firstChild);
            taken.push(...best.bs);
            avoid.push(...best.bs);
        }
        const kept = [];
        for (const w of softs) {
            const moved = (dx, dy) => ({ x0: w.box.x0 + dx, x1: w.box.x1 + dx, y0: w.box.y0 + dy, y1: w.box.y1 + dy });
            const shift = [[0, 0], [0, 13], [0, -13], [18, 0], [-18, 0], [0, 24], [0, -24]].find(([dx, dy]) => !taken.some(o => hit(moved(dx, dy), o)));
            if (!shift) {
                w.el.remove();
                Object.assign(w.box, { x0: -1e6, x1: -1e6, y0: -1e6, y1: -1e6 });
                continue;
            }
            if (shift[0] || shift[1]) {
                w.el.setAttribute('x', Number(w.el.getAttribute('x')) + shift[0]);
                w.el.setAttribute('y', Number(w.el.getAttribute('y')) + shift[1]);
                Object.assign(w.box, moved(shift[0], shift[1]));
            }
            taken.push(w.box);
            kept.push(w);
        }
        return kept;
    }

    function foeMarker(id, pts, line, forecast, result, avoid) {
        const root = mapEl.querySelector('svg');
        const [, , W, H] = root.getAttribute('viewBox').split(' ').map(Number);
        const n = pts.length;
        const anchor = line < n ? pts[line] : pts[n - 1];
        const prev = line < n ? (line > 0 ? pts[line - 1] : points.hub) : (n > 1 ? pts[n - 2] : points.hub);
        let dx = anchor.x - prev.x, dy = anchor.y - prev.y;
        const len = Math.hypot(dx, dy) || 1;
        dx /= len; dy /= len;
        const foes = (G.threatsOf(ui.s)[id] || {}).foes || [];
        const kind = foes.length ? D.factions[foes[0]].kind : 'white';
        const name = foes.map(f => foeAs(f, id).short).join('·');
        // After the season, the result against history: ▼ behind, ▲ ahead
        // (red stays the Red Army's alone). While planning the marker shows
        // no such mark: the fronts' row and the front's card carry it.
        const d = !forecast && result ? result.after - result.history : 0;
        const trend = d < 0 ? '▼' : d > 0 ? '▲' : '';
        // While planning the row under the name counts the pressure in the
        // attacker's marks, one per point; after the season it says how the
        // front did against history.
        const numbers = forecast ? null : [trend, D.fronts[id].short, d ? signed(d) : ''].filter(Boolean).join(' ');
        const marks = forecast ? forecast.pressure : 0;
        const MARK = 6.5, PER_ROW = 10;
        const markRows = Math.max(1, Math.ceil(marks / PER_ROW));
        const rowH = forecast ? markRows * MARK + 4 : 16;
        const flags = foes.filter(f => D.factions[f].flag);
        // While planning the pressure in figures on a tab at the left, as the
        // Red strength's box has its own.
        const TAB = forecast ? 26 : 0;
        const w = TAB + Math.max(textWidth(name, 11) + flags.length * 16 + 12, forecast ? Math.min(marks, PER_ROW) * MARK + 8 : textWidth(numbers, 10.5) + 10);
        // Candidate spots round the anchor, outward first; the one covering
        // the least of the city dots, labels and earlier markers wins.
        const overlap = (a, b) => Math.max(0, Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0)) * Math.max(0, Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0));
        let best = null;
        for (const turn of [0, 35, -35, 70, -70, 110, -110, 180]) {
            const a = turn * Math.PI / 180;
            const ux = dx * Math.cos(a) - dy * Math.sin(a), uy = dx * Math.sin(a) + dy * Math.cos(a);
            for (const dist of [36, 52, 72]) {
                const x = Math.min(W - w / 2 - 2, Math.max(w / 2 + 2, anchor.x + ux * dist));
                const y = Math.min(H - 10 - rowH, Math.max(12, anchor.y + uy * dist));
                const box = { x0: x - w / 2 - 3, x1: x + w / 2 + 3, y0: y - 12, y1: y + 10 + rowH };
                const cost = avoid.reduce((c, o) => c + overlap(box, o), 0) * 4 + Math.abs(turn) * 1.5 + dist;
                if (!best || cost < best.cost) best = { x, y, box, cost };
            }
        }
        const { x, y } = best;
        avoid.push(best.box);
        const fate = result && fateOf(result) ? ' is-' + fateOf(result) : '';
        // The lead attacker's trait on this front sets how its marker comes in.
        const lead = foes.length && G.traitOf(ui.s, foes[0], G.threatsOf(ui.s)[id]);
        const g = svg('g', { class: `cw-foe-marker k-${kind}${fate} m-${(lead && lead.motion) || 'march'}`, tabindex: '0', role: 'button', 'aria-label': txt('g.1', D.fronts[id].name, foes.map(f => foeAs(f, id).name).join(', ')) });
        // The arrow at the city under attack: the last one held, or Moscow.
        const target = line > 0 ? pts[Math.min(line, n) - 1] : points.hub;
        const tx = target.x - x, ty = target.y - y;
        const tl = Math.hypot(tx, ty);
        // They march in from beyond, away from that city; a surge lunges at it.
        g.style.setProperty('--ox', `${(-tx / (tl || 1) * 48).toFixed(1)}px`);
        g.style.setProperty('--oy', `${(-ty / (tl || 1) * 48).toFixed(1)}px`);
        g.style.setProperty('--lx', `${(tx / (tl || 1) * 9).toFixed(1)}px`);
        g.style.setProperty('--ly', `${(ty / (tl || 1) * 9).toFixed(1)}px`);
        const body = svg('g', { class: 'cw-foe-body' });
        g.append(body);
        if (tl > 30) {
            // Leave the marker's box (a ray from its centre to its edge), stop short of the city.
            const sx = Math.abs(tx / tl) > 1e-6 ? (w / 2 + 2) / Math.abs(tx / tl) : Infinity;
            const sy = (ty > 0 ? 8 + rowH : 12) / Math.max(1e-6, Math.abs(ty / tl));
            const from = Math.min(sx, sy);
            // The wedge is the attacker's, in its colour. After the season
            // its shape tells the result: a surge reaches on, broader, toward the city,
            // the beaten stop short against a bar.
            const beaten = fate === ' is-beaten', surging = fate === ' is-surging';
            const to = beaten ? Math.max(from + 12, Math.min(from + 24, tl - 14)) : surging ? Math.max(from + 6, Math.min(tl - 8, from + 64)) : Math.max(from + 6, Math.min(tl - 9, from + 40));
            const ux = tx / tl, uy = ty / tl;
            const ex = x + ux * to, ey = y + uy * to;
            const p = (px, py) => `${px.toFixed(1)} ${py.toFixed(1)}`;
            // A wedge, broad where it leaves the marker: a surge's broader
            // and longer, the beaten's blunt against a bar.
            const half = surging ? 12 : 9, tip = beaten ? 3 : 0;
            const bx = x + ux * from, by = y + uy * from, px = ex + ux * (beaten ? 0 : 6), py = ey + uy * (beaten ? 0 : 6);
            body.append(svg('path', { d: `M${p(bx - uy * half, by + ux * half)}L${p(px - uy * tip, py + ux * tip)}L${p(px + uy * tip, py - ux * tip)}L${p(bx + uy * half, by - ux * half)}Z`, class: 'cw-foe-wedge' }));
            if (beaten) body.append(svg('path', { d: `M${p(ex - uy * 10, ey + ux * 10)}L${p(ex + uy * 10, ey - ux * 10)}`, class: 'cw-foe-stop' }));
        }
        // A poster's hard shadow under the name and its row.
        body.append(svg('rect', { x: x - w / 2 + 2.5, y: y - 7.5, width: w, height: 18 + rowH, class: 'cw-foe-shadow' }));
        body.append(svg('rect', { x: x - w / 2 + TAB, y: y - 10, width: w - TAB, height: 18, class: 'cw-foe-name' }));
        if (TAB) {
            body.append(svg('rect', { x: x - w / 2, y: y - 10, width: TAB, height: 18 + rowH, class: 'cw-foe-tab' }));
            body.append(svg('text', { x: x - w / 2 + TAB / 2, y: y - 1 + rowH / 2 + 4, 'text-anchor': 'middle', class: 'cw-foe-tab-num' }, String(marks)));
        }
        let fx = x - w / 2 + TAB + 6;
        for (const f of flags) {
            const shield = picture(A.shield(f, D.factions[f]));
            for (const [k, v] of Object.entries({ x: fx - 1, y: y - 9, width: 15, height: 15 })) shield.setAttribute(k, v);
            body.append(shield);
            fx += 16;
        }
        body.append(svg('text', { x: fx, y: y + 3.5, class: 'cw-foe-text' }, name));
        body.append(svg('rect', { x: x - w / 2 + TAB, y: y + 8, width: w - TAB, height: rowH, class: forecast ? 'cw-foe-marks' : 'cw-foe-numbers' }));
        if (numbers) body.append(svg('text', { x, y: y + 20, 'text-anchor': 'middle', class: 'cw-foe-numbers-text' }, numbers));
        const across = Math.min(marks, PER_ROW) * MARK;
        for (let i = 0; i < marks; i++) {
            const mx = x + TAB / 2 - across / 2 + (i % PER_ROW) * MARK + 0.75, my = y + 10 + Math.floor(i / PER_ROW) * MARK;
            body.append(svg('rect', { x: mx, y: my, width: MARK - 1.5, height: MARK - 1.5, class: 'cw-foe-mark k-' + kind, style: `--m:${i}` }));
        }
        if (forecast) g.setAttribute('aria-label', g.getAttribute('aria-label').replace(txt('foeMarker.anchor'), txt('foeMarker.1', W.pressure, marks, W.strength, forecast.strength)));
        // The enemy broke here: what he left behind, tagged under his marker.
        const spoil = result && !forecast && ui.s.records.length && (ui.s.records[ui.s.records.length - 1].spoils || []).some(x => x.front === id);
        if (spoil) {
            const tag = svg('g', { class: 'cw-spoils-tag' });
            tag.append(svg('rect', { x: x - 20, y: y + 10 + rowH, width: 40, height: 15 }));
            tag.append(svg('text', { x, y: y + 21.5 + rowH, 'text-anchor': 'middle' }, txt('foeMarker.2')));
            g.append(tag);
            g.setAttribute('aria-label', g.getAttribute('aria-label').replace(txt('foeMarker.anchor'), txt('foeMarker.3')));
            best.box.y1 += 18;
        }
        const go = () => {
            if (ui.s.phase === 'plan' && ui.picked !== id) { ui.picked = id; render(); }
            const card = document.getElementById('cwFront-' + id);
            if (card) { revealCard(card); card.focus({ preventScroll: true }); }
        };
        g.addEventListener('click', go);
        g.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(); } });
        return { g, x, y, box: best.box };
    }

    // The strength sent to a front, by its last held city facing the
    // attackers' marker, in a box like theirs: the strength in figures on
    // a red tab, then what makes it: the divisions as red units (the last
    // filled to its fraction), the commissar's star, each card sent here as
    // an ink chip with its bonus (the train's as well as the one it draws
    // on the railway). Shown whenever the front has strength.
    function troopPips(id, marker, avoid) {
        const pts = points.fronts[id];
        const line = ui.s.lines[id];
        const at = line > 0 ? pts[line - 1] : points.hub;
        const f = G.forecast(ui.s).fronts[id];
        const units = ui.s.plan.alloc[id] * f.perDivision;
        const n = Math.ceil(units - 1e-9);
        const commissar = ui.s.plan.commissar[id];
        const cards = ui.s.plan.cards.filter(c => c.target === id && D.cards[c.id].bonus).map(c => `+${D.cards[c.id].bonus}`);
        const g = svg('g', { class: 'cw-pips', 'aria-hidden': 'true' });
        if (!(f.strength > 0)) return g;
        const size = 9, gap = 2, pad = 4, TAB = 28, ROW = 8 * (size + gap) - gap;
        // The items in reading order, laid in rows of at most ROW.
        const items = [
            ...Array.from({ length: n }, (_, i) => ({ kind: 'pip', w: size, i })),
            ...(commissar ? [{ kind: 'star', w: size + 2 }] : []),
            ...cards.map((text, k) => ({ kind: 'card', w: textWidth(text, 9.5) + 6, text, k })),
        ];
        let x = 0, row = 0, widest = 0;
        for (const it of items) {
            if (x && x + it.w > ROW) { row++; x = 0; }
            it.x = x; it.row = row;
            x += it.w + gap;
            widest = Math.max(widest, x - gap);
        }
        const rows = items.length ? row + 1 : 0;
        const w = TAB + (items.length ? pad * 2 + widest : 0), h = Math.max(19, pad * 2 + rows * (size + gap) - gap);
        let dx = at.x - marker.x, dy = at.y - marker.y;
        const len = Math.hypot(dx, dy) || 1;
        dx /= len; dy /= len;
        const overlap = (a, b) => Math.max(0, Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0)) * Math.max(0, Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0));
        let best = null;
        for (const turn of [0, 40, -40, 80, -80]) {
            const a = turn * Math.PI / 180;
            const ux = dx * Math.cos(a) - dy * Math.sin(a), uy = dx * Math.sin(a) + dy * Math.cos(a);
            for (const dist of [14, 22, 32]) {
                const cx = at.x + ux * (dist + w / 2), cy = at.y + uy * (dist + h / 2);
                const box = { x0: cx - w / 2, x1: cx + w / 2, y0: cy - h / 2, y1: cy + h / 2 };
                const cost = avoid.reduce((c, o) => c + overlap(box, o), 0) * 4 + Math.abs(turn) + dist;
                if (!best || cost < best.cost) best = { box, cost };
            }
        }
        avoid.push(best.box);
        const { x0, y0 } = best.box;
        g.append(svg('rect', { x: x0 + 2.5, y: y0 + 2.5, width: w, height: h, class: 'cw-pips-shadow' }));
        g.append(svg('rect', { x: x0, y: y0, width: w, height: h, class: 'cw-pips-box' }));
        g.append(svg('rect', { x: x0, y: y0, width: TAB, height: h, class: 'cw-pips-tab' }));
        g.append(svg('text', { x: x0 + TAB / 2, y: y0 + h / 2 + 4, 'text-anchor': 'middle', class: 'cw-pips-num' }, String(+f.strength.toFixed(1))));
        // The rows sit in the middle of the box's height.
        const top = y0 + (h - (rows * (size + gap) - gap)) / 2;
        // Each unit in its own group, named for its glide (renderMap).
        const unit = (name, ux, uy) => g.appendChild(svg('g', { 'data-unit': name, 'data-x': ux.toFixed(1), 'data-y': uy.toFixed(1) }));
        for (const it of items) {
            const ix = x0 + TAB + pad + it.x, iy = top + it.row * (size + gap);
            if (it.kind === 'pip') {
                const part = Math.min(1, units - it.i);
                const u = unit(`pip${it.i}`, ix, iy);
                if (part < 1) u.append(svg('rect', { x: ix, y: iy, width: size, height: size, class: 'cw-pip is-empty' }));
                u.append(svg('rect', { x: ix, y: iy, width: size * part, height: size, class: 'cw-pip' }));
            } else if (it.kind === 'star') {
                // A star a unit high: its points from the top of the row to its foot.
                const R = size / 1.81;
                unit('star', ix, iy).append(svg('path', { d: star(ix + it.w / 2, iy + R, R, R * .42), class: 'cw-pip-star' }));
            } else {
                const u = unit(`card${it.k}`, ix, iy);
                u.append(svg('rect', { x: ix, y: iy - 1, width: it.w, height: size + 2, class: 'cw-pip-card' }));
                u.append(svg('text', { x: ix + it.w / 2, y: iy + size - 1, 'text-anchor': 'middle', class: 'cw-pip-card-text' }, it.text));
            }
        }
        return g;
    }

    // A card's map mark (glyphs.js MAP_MARKS) on the railway that leads to
    // the front's last held city, back along it from the city so the
    // city's dot stays clear.
    function markOnRail(id, back, glyph) {
        const line = ui.s.lines[id];
        const route = routeOf([points.hub, ...points.fronts[id].slice(0, line)]);
        let i = route.length - 1, p = route[i];
        while (i > 0 && back > 0) {
            const q = route[i - 1];
            const len = Math.hypot(p.x - q.x, p.y - q.y);
            if (len >= back) { p = { x: p.x + (q.x - p.x) * back / len, y: p.y + (q.y - p.y) * back / len }; back = 0; }
            else { back -= len; p = q; i--; }
        }
        const g = svg('g', { class: 'cw-train-on-rail', 'aria-hidden': 'true' });
        g.append(MAP_MARKS[glyph].draw(p));
        return { g, glyph, route: route.slice(0, i).concat([p]), box: { x0: p.x - 15, x1: p.x + 15, y0: p.y - 20, y1: p.y + 5 } };
    }


    // A front card under the mouse or keyboard focus makes its front blink on
    // the map (chain, cities, attackers, divisions) and dims the rest. Taps
    // do not: a touch leaves no pointerleave on the card render() replaces,
    // and a blink left running over the history layer stalled phones.
    function spotlight(id) {
        lit = id;
        mapEl.classList.toggle('is-spotlight', Boolean(id));
        mapEl.querySelectorAll('[data-front]').forEach(g => g.classList.toggle('is-lit', g.dataset.front === id));
    }

    // On a narrow screen the map pins to the top and the card scrolls under
    // it: bring the row of fronts above the card to just below the map.
    function revealCard(card) {
        if (getComputedStyle(mapEl).position !== 'sticky') return card.scrollIntoView({ block: 'nearest' });
        // Where the map's foot will be once pinned (it may not be yet).
        const below = parseFloat(getComputedStyle(mapEl).top) + mapEl.offsetHeight + 8;
        const top = (card.previousElementSibling || card).getBoundingClientRect().top;
        if (Math.abs(top - below) > 4) window.scrollBy({ top: top - below });
    }

    // The front whose card is open stays marked on the map, without a
    // blink: the rest only fade a little.
    function markPicked() {
        const id = ui.s.phase === 'plan' ? ui.picked : null;
        mapEl.classList.toggle('has-pick', Boolean(id));
        mapEl.querySelectorAll('[data-front]').forEach(g => g.classList.toggle('is-picked', g.dataset.front === id));
    }

    function withSpotlight(id, card) {
        bindSpotlight(card, id);
        return card;
    }

    function bindSpotlight(card, id) {
        card.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') spotlight(id); });
        card.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') spotlight(null); });
        card.addEventListener('focusin', e => { if (e.target.matches(':focus-visible')) spotlight(id); });
        card.addEventListener('focusout', e => { if (!card.contains(e.relatedTarget)) spotlight(null); });
    }


    // History's control areas: during planning the phase in force when the
    // season opens, in the review the one it ends on.
    function renderControlPhase() {
        const t = G.turnData(ui.s);
        const before = G.prevOf(ui.s.turn);
        const index = ui.s.phase === 'plan' ? (before < 0 ? 0 : D.turns[before].phase) : t.phase;
        mapEl.classList.toggle('is-history', ui.historyMap);
        paintBasemap();
        mapEl.querySelectorAll('.emap-phase').forEach(g => g.classList.toggle('is-current', Number(g.dataset.phase) === index));
        const phase = phases[index];
        $('cwHistoryToggle').setAttribute('aria-pressed', String(ui.historyMap));
        $('cwMapCaption').textContent = ui.historyMap && phase ? `${phase.date} ${phase.label}` : '';
        const key = ([cls, label]) => el('span', {}, el('i', { class: cls }), label);
        const railCards = Object.values(D.cards).filter(c => c.onRail);
        $('cwMapLegend').replaceChildren(...(ui.historyMap ? D.map.historyLegend.map(key) : [
            ...D.map.legend.map(key),
            key(['cw-key-badge', txt('renderControlPhase.1', W.pressure)]),
            key(['cw-key-frontline', txt('renderControlPhase.2')]),
            key(['cw-key-ring', txt('renderControlPhase.3')]),
            el('span', {}, el('b', { class: 'cw-key-num' }, '3.5'), `${W.strength} · `, el('i', { class: 'cw-key-pip' }), `${W.strength} 1 · `, starIcon(), ` ${U.leader} ${D.leaders.strength} · `, el('b', { class: 'cw-key-card' }, `+${railCards[0] ? railCards[0].bonus : 3}`), txt('renderControlPhase.4')),
            // What the map draws without a word of its own: the cards'
            // marks while planning, the wedges and tags of a season's result.
            ...(ui.s.phase === 'plan' ? [
                el('span', {}, txt('renderControlPhase.5')),
            ] : [
                el('span', {}, el('b', { class: 'cw-key-word' }, txt('renderControlPhase.6')), txt('renderControlPhase.7'), el('b', { class: 'cw-key-word' }, txt('renderControlPhase.8')), txt('renderControlPhase.9')),
                el('span', {}, el('b', { class: 'cw-key-word' }, '▲▼n'), txt('renderControlPhase.10')),
            ]),
        ]));
    }
})(window.WarScreen);
