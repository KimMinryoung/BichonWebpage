/* Part of the war games' screen (war/ui/game.js): the battle board itself and its frame.
   The parts are one screen cut by subject; they share the object ui
   (window.WarScreen), which holds the state more than one part touches and
   the functions and values one part gives the others. */
(function (ui) {
    'use strict';

    const { txt, B, U, KEY, el, svg, josa, CELL, star, planeGlyph, $, PHONE, fallAt, canBack, LUNGE_MS, stillMotion, AIR, markTab, act, sideOf,
        notice, keepVoiceInView, renderBattleVoice, meritsOf, meritList, foeName, fortOf, flankSpot, rearOutline, unitCounter, statusMarks, badge,
        eventArrows, postOpen, postNear, postMark, areaMarks, pocketMarks, lessonBox, supplyMarks, corners, wreck, replayOn } = ui;
    Object.assign(ui, { renderBattle, cellPx, frameCells, frameReds, edgeMarks });

    let menaceAll = false;          // battle: every White unit's reach shown at once
    let tabBattle = null;           // the battle it was set in
    let airTimer = null;


    // A unit marched off the post it stood on, leaving it empty: said at
    // once, while the order can still be taken back (the owner, 2027-01-01:
    // visitors' lost boards began with the garrison sent forward on turn 1,
    // turns before any enemy could reach the post).
    const postUnder = u => B.postsOf(ui.s.battle.def).find(p => p.at[0] === u.r && p.at[1] === u.c) || null;
    function leftPost(post) {
        const b = ui.s.battle;
        if (!post || !b || b.result || B.unitAt(b, post.at[0], post.at[1])) return;
        notice(txt('leftPost.1', josa(post.name, '을', '를'), josa(foeName(), '이', '가')));
    }

    function renderBattle() {
        ui.featPeek = null; // the star's card goes with the board it stood on
        const undo = replayOn();
        try { drawBattle(); } finally { if (undo) undo(); }
        const box = $('cwBattle');
        box.classList.toggle('is-replaying', Boolean(ui.replay));
    }

    function drawBattle() {
        const b = ui.s.battle;
        const def = b.def;
        const box = $('cwBattle');
        if (tabBattle !== b) { ui.battleTab = 'field'; tabBattle = b; }
        const rows = def.map.length, cols = def.map[0].length;
        const lesson = lessonBox(b);
        const board = svg('svg', { viewBox: `0 0 ${cols * CELL} ${rows * CELL}`, class: 'cw-grid' + (ui.battleEnded ? ' is-over' : ''), role: 'group', 'aria-label': def.board });
        const unit = ui.selected && B.byId(b, ui.selected);
        const foe = !unit && ui.inspected && B.byId(b, ui.inspected);
        if (ui.featSeen.now && ui.featSeen.now !== (unit || foe || {}).id) ui.featSeen.now = null;
        // An aimed feat switched on: the board offers its targets and its
        // blow, and no moves; switching it off or picking another unit
        // costs nothing.
        if (ui.featArmed && (!unit || ui.featArmed !== unit.id || B.featBlock(b, unit))) ui.featArmed = null;
        // Why a feat waits is shown for the unit whose waiting button was pressed, while it stays picked and still waits.
        if (ui.featWhy && (!unit || ui.featWhy !== unit.id || !B.featBlock(b, unit))) ui.featWhy = null;
        const armed = Boolean(ui.featArmed);
        // An air wing picked: no unit is, and the board offers the wing's targets.
        if (ui.wingArmed && (ui.selected || ui.inspected || ui.battleEnded || !B.wingOf(b, ui.wingArmed))) ui.wingArmed = null;
        const wing = ui.wingArmed ? B.wingOf(b, ui.wingArmed) : null;
        // An enemy wing's card, open until something else is picked.
        if (ui.foeWingSeen && (ui.selected || ui.inspected || ui.wingArmed || ui.battleEnded)) ui.foeWingSeen = null;
        const foeWing = ui.foeWingSeen ? (b.foeWings || []).find(w => w.id === ui.foeWingSeen) : null;
        const wingFlies = wing && !B.wingBlock(b, wing);
        const moves = unit && !armed && B.canMove(b, unit) ? B.reachable(b, unit) : [];
        const unitEls = new Map();
        const giftsNow = new Set(ui.battleEnded ? [] : B.giftsDue(b).map(x => x.unit.id));
        const bombed = new Map(ui.battleEnded ? [] : B.raidDue(b).flatMap(x => x.units.map(u => [u.id, Math.min(u.hp - 1, B.raidDmg(b, x.raid, u))])));
        const targets = wingFlies ? B.wingTargets(b, wing) : armed ? B.featTargets(b, unit) : unit && !unit.acted ? B.targets(b, unit) : [];
        // A blow foretold on a phone (the first press on a target) is
        // forgotten once its target is no longer one.
        // One White unit's reach when it is picked; every one's with 「백군 위협」.
        const danger = foe ? B.menace(b, foe) : menaceAll ? b.units.filter(u => B.isEnemy(b, u) && u.hp > 0).flatMap(u => B.menace(b, u)) : [];
        const defs = svg('defs');
        for (const side of ['red', 'white']) {
            const m = svg('marker', { id: 'cwHead-' + side, viewBox: '0 0 10 10', refX: '8', refY: '5', markerWidth: '5', markerHeight: '5', orient: 'auto-start-reverse' });
            m.append(svg('path', { d: 'M0 0L10 5L0 10z', class: 'cw-head is-' + side }));
            defs.append(m);
        }
        // The gold of a decisive move: a band of light that runs across the board (still when motion is reduced).
        const gold = svg('linearGradient', { id: 'cwGoldSweep', gradientUnits: 'userSpaceOnUse', x1: 0, y1: 0, x2: CELL, y2: CELL, spreadMethod: 'repeat' });
        for (const [offset, cls] of [[0, 'cw-gold-a'], [0.5, 'cw-gold-b'], [1, 'cw-gold-a']]) gold.append(svg('stop', { offset, class: cls }));
        if (!ui.stillMotion()) gold.append(svg('animateTransform', { attributeName: 'gradientTransform', type: 'translate', from: '0 0', to: `${CELL} ${CELL}`, dur: '1.1s', repeatCount: 'indefinite' }));
        defs.append(gold);
        board.append(defs);
        // A tile pressed with a unit picked lets the unit go; with none, it
        // shows what the ground is (pressed again, it hides).
        if (ui.selected || ui.inspected || ui.battleEnded) ui.tilePicked = null;
        const pickTile = (r, c) => {
            if (ui.selected || ui.inspected || ui.wingArmed || ui.foeWingSeen) { ui.selected = null; ui.inspected = null; ui.wingArmed = null; ui.foeWingSeen = null; ui.tilePicked = null; return renderBattle(); }
            if (ui.battleEnded) return;
            ui.tilePicked = ui.tilePicked && ui.tilePicked.r === r && ui.tilePicked.c === c ? null : { r, c };
            renderBattle();
        };
        // The ground, drawn as one map under the squares (war/ui/ground.js).
        // The open ground: the season's colour (def.ground: summer, spring,
        // autumn, steppe; winter when the board has snow) under a tiling
        // texture of turf or snow.
        const winter = def.map.some((row, r) => [...row].some((_, c) => B.terrain(b, r, c).cls === 'snow'));
        const season = winter ? 'winter' : def.ground || 'summer';
        // Painted tiles (2026-12-31: pictures from an image model, their light and dark kept as neutral
        // ink so the season's colour shows through): one covers ten squares, so the repeat is far apart.
        const size = 480;
        const turf = svg('pattern', { id: 'cwTurf', width: size, height: size, patternUnits: 'userSpaceOnUse' });
        turf.append(svg('image', { href: `/images/war/${winter ? 'snow-v2' : 'turf-v3'}.webp`, width: size, height: size }));
        const water = svg('pattern', { id: 'cwWaterTex', width: 384, height: 384, patternUnits: 'userSpaceOnUse' });
        water.append(svg('image', { href: '/images/war/water-v1.webp', width: 384, height: 384 }));
        const cliff = svg('pattern', { id: 'cwCliffTex', width: 30, height: 30, patternUnits: 'userSpaceOnUse' });
        cliff.append(svg('image', { href: '/images/war/cliff-v1.webp', width: 30, height: 30 }));
        defs.append(turf, water, cliff);
        let pickedArt = null;
        board.append(svg('rect', { x: 0, y: 0, width: cols * CELL, height: rows * CELL, class: 'cw-ground-base is-' + season }));
        board.append(svg('rect', { x: 0, y: 0, width: cols * CELL, height: rows * CELL, fill: 'url(#cwTurf)', class: 'cw-ground-turf' }));
        board.append(window.WarGround.paint(rows, cols, (r, c) => {
            const t = B.terrain(b, r, c);
            return { cls: t.cls, pic: t.pic, flooded: Boolean(t.ford) && !B.fordOpen(b) };
        }, season));
        // A tile's name gives way to a unit standing there.
        const held = (r, c) => Boolean(B.unitAt(b, r, c));
        for (let r = 0; r < rows; r++) {
            for (let c = 0; c < cols; c++) {
                const ground = B.terrain(b, r, c);
                const flooded = Boolean(ground.ford) && !B.fordOpen(b);
                const cls = ['cw-tile', 't-' + ground.cls];
                if (flooded) cls.push('is-flooded');
                const goal = def.goals.find(g => g.at[0] === r && g.at[1] === c);
                if (goal) cls.push('is-goal');
                const tile = svg('rect', { x: c * CELL, y: r * CELL, width: CELL, height: CELL, class: cls.join(' ') });
                tile.addEventListener('click', () => pickTile(r, c));
                board.append(tile);
                // A town's name on top; the objective's at the foot, clear of its flag.
                const post = B.postsOf(def).some(x => x.at[0] === r && x.at[1] === c);
                const town = goal ? goal.name : post ? null : (def.towns.find(t => t[1] === r && t[2] === c) || [])[0];
                if (town && !held(r, c)) board.append(svg('text', { x: c * CELL + CELL / 2, y: r * CELL + (goal ? CELL - 5 : 14), 'text-anchor': 'middle', class: 'cw-tile-label' + (goal ? ' is-goal' : '') }, town));
                // Shelling wears a fortification's defence. A unit standing
                // there shows what is left on its chip; an empty one says it.
                const worn = B.terrain(b, r, c).fort && b.wear[r * 100 + c];
                if (worn && !B.unitAt(b, r, c)) board.append(svg('text', { x: c * CELL + CELL - 3, y: r * CELL + CELL - 5, 'text-anchor': 'end', class: 'cw-wear' }, ui.fortText(b, r, c)));
                if (danger.some(m => m.r === r && m.c === c)) board.append(svg('rect', { x: c * CELL + 2, y: r * CELL + 2, width: CELL - 4, height: CELL - 4, class: 'cw-danger' }));
            }
        }
        board.append(ui.trackOf(def));
        if (ui.tilePicked) board.append(svg('path', { d: corners(ui.tilePicked.c * CELL, ui.tilePicked.r * CELL), class: 'cw-tile-pick' }));
        const open = Object.keys(def.lines).filter(id => !b.turned[id]);
        for (const id of open) board.append(rearOutline(b, id));
        // The board's names lie over the supply lines (a dashed line struck through them: 2026-12-31),
        // under the counters. A name that would run under a counter to its right is written leftward
        // from its tile when that side is clear.
        const names = svg('g', { class: 'cw-names', 'aria-hidden': 'true' });
        for (const [text, r, c] of def.places.filter(([, r, c]) => !held(r, c))) {
            // A long name is written on two rows (a line break in the words: English names are longer).
            const rows = String(text).split('\n');
            const wide = Math.max(...rows.map(row => window.WarDom.textWidth(row, 10)));
            const over = n => Array.from({ length: Math.max(0, Math.ceil((wide + 4) / CELL) - 1) }, (_, i) => c + (i + 1) * n).some(cc => cc >= 0 && cc < cols && held(r, cc));
            const left = over(1) && !over(-1) && c * CELL + CELL - 4 - wide >= 0;
            const x = left ? c * CELL + CELL - 4 : c * CELL + 4;
            const at = svg('text', Object.assign({ x, y: r * CELL + 12, class: 'cw-place' }, left ? { 'text-anchor': 'end' } : {}));
            if (rows.length === 1) at.textContent = text;
            else rows.forEach((row, i) => at.append(svg('tspan', { x, dy: i ? 11 : 0 }, row)));
            names.append(at);
        }
        // A line's word on the board: what standing behind it does, then (the
        // line turned, its zone gone) what it did. On the rear tiles no counter covers.
        for (const id of Object.keys(def.lines)) {
            const [r, c] = flankSpot(b, id);
            names.append(svg('text', { x: c * CELL + 4, y: r * CELL + CELL - 6, class: `cw-place is-flank${b.turned[id] ? ' is-turned' : ''}` },
                b.turned[id] ? txt('drawBattle.1', def.lines[id].name, fortOf(def, id)) : txt('drawBattle.2', def.lines[id].name, fortOf(def, id))));
        }
        // A feat armed that strikes no target shows what it would do before
        // the second press: where its march would reach, where its new unit
        // would stand (the blows an order would weigh and the defence a
        // stand would raise are badges on the units below).
        const ghost = armed && !B.featAimed(unit) ? unit.feat : null;
        // An armed feat without a target, used at the unit itself (or a muster's tile).
        const useFeat = () => { ui.featArmed = null; if (act('b:feat', unit.id)) ui.afterBattleAct(txt('useFeat.1', unit.name, unit.feat.name)); };
        if (ghost) {
            // (label null: one tile of a wide field, pressed by pointer only; the keyboard uses the feat at the unit.)
            const press = (r, c, label, go) => {
                const hit = svg('rect', Object.assign({ x: c * CELL + 3, y: r * CELL + 3, width: CELL - 6, height: CELL - 6, class: 'cw-hit is-feat' }, label ? { tabindex: '0', role: 'button', 'aria-label': label } : { 'aria-hidden': 'true' }));
                hit.addEventListener('click', go);
                hit.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(); } });
                board.append(hit);
            };
            const mark = (r, c, text) => {
                board.append(svg('rect', { x: c * CELL + 3, y: r * CELL + 3, width: CELL - 6, height: CELL - 6, class: 'cw-feat-tile', fill: 'url(#cwGoldSweep)', stroke: 'url(#cwGoldSweep)', 'aria-hidden': 'true' }));
                if (text) board.append(svg('text', Object.assign({ x: c * CELL + CELL / 2, y: r * CELL + CELL / 2 + 4, 'text-anchor': 'middle', class: 'cw-feat-tile-text', 'aria-hidden': 'true' }, window.WarDom.textWidth(text, 11) > CELL - 12 ? { textLength: CELL - 12, lengthAdjust: 'spacingAndGlyphs' } : {}), text));
            };
            for (const m of B.featReach(b, unit)) {
                mark(m.r, m.c, null);
                // A march's tile: the feat and the move in one press (two orders; a take-back undoes both, takeBackOrder).
                const t = B.terrain(b, m.r, m.c);
                press(m.r, m.c, txt('drawBattle.3', ghost.name, t.name, m.r + 1, m.c + 1), () => {
                    ui.featArmed = null;
                    if (!act('b:feat', unit.id)) return;
                    const post = postUnder(unit);
                    const moved = act('b:move', unit.id, m.r, m.c);
                    ui.afterBattleAct(txt('drawBattle.4', unit.name, ghost.name) + (moved ? txt('drawBattle.5') + (ui.autoHalt(unit) ? txt('drawBattle.6') : '') : ''));
                    if (moved) leftPost(post);
                });
            }
            // A feat that covers ground (a bombardment's reach, a rally's, an ambush's): any tile of it uses the feat (2026-12-04, the owner).
            for (const m of B.featField(b, unit)) { mark(m.r, m.c, null); press(m.r, m.c, null, useFeat); }
            const spot = ghost.kind === 'muster' && B.musterSpot(b, unit);
            if (spot) { mark(spot.r, spot.c, ghost.unit.tag || ghost.unit.name); press(spot.r, spot.c, txt('drawBattle.7', ghost.name, ghost.unit.name), useFeat); }
        }
        const beside = (u, o) => Math.abs(u.r - o.r) + Math.abs(u.c - o.c) === 1;
        for (const m of moves) {
            const t = B.terrain(b, m.r, m.c);
            const hit = svg('rect', { x: m.c * CELL + 3, y: m.r * CELL + 3, width: CELL - 6, height: CELL - 6, class: 'cw-hit', tabindex: '0', role: 'button', 'aria-label': txt('hit.1', t.name, m.r + 1, m.c + 1) });
            const go = () => { const post = postUnder(unit); if (act('b:move', unit.id, m.r, m.c)) { ui.afterBattleAct(txt('go.1', unit.name) + (ui.autoHalt(unit) ? txt('go.2') : '')); leftPost(post); } };
            hit.addEventListener('click', go);
            hit.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(); } });
            board.append(hit);
            // What the march costs of the unit's movement, in the tile's
            // corner; a tile beside an enemy, where the march must end
            // (the zone of control), carries a stop bar at its foot.
            board.append(svg('text', { x: m.c * CELL + CELL - 6, y: m.r * CELL + 13, 'text-anchor': 'end', class: 'cw-move-cost', 'aria-hidden': 'true' }, String(m.cost)));
            if (B.halts(b, unit, m.r, m.c)) {
                hit.classList.add('is-halt');
                hit.setAttribute('aria-label', hit.getAttribute('aria-label') + txt('drawBattle.8', foeName()));
                board.append(svg('rect', { x: m.c * CELL + 8, y: m.r * CELL + CELL - 10, width: CELL - 16, height: 4, class: 'cw-halt-bar', 'aria-hidden': 'true' }));
            }
            // A tile that would shut the enemy's supply says so before the
            // move: a tag on the tile, and while it is pointed at, a ring
            // on every unit it would cut off.
            const doomed = def.supply && def.supply.enemy ? B.wouldCut(b, unit, m.r, m.c) : [];
            if (doomed.length) {
                hit.classList.add('is-cutting');
                hit.setAttribute('aria-label', hit.getAttribute('aria-label') + txt('drawBattle.9', foeName(), doomed.length));
                const tag = svg('g', { class: 'cw-cut-tag', 'aria-hidden': 'true' });
                tag.append(svg('rect', { x: m.c * CELL + 4, y: m.r * CELL + CELL / 2 - 7, width: CELL - 8, height: 14 }), svg('text', { x: m.c * CELL + CELL / 2, y: m.r * CELL + CELL / 2 + 3.5, 'text-anchor': 'middle' }, txt('drawBattle.10', doomed.length)));
                board.append(tag);
                const show = on => () => { for (const d of doomed) { const g = unitEls.get(d.id); if (g) g.classList.toggle('is-doomed', on); } };
                for (const on of ['pointerenter', 'pointerdown', 'focus']) hit.addEventListener(on, show(true));
                for (const off of ['pointerleave', 'pointercancel', 'blur']) hit.addEventListener(off, show(false));
            }
        }
        // The blow foretold on the strength cells: what a target would lose
        // turns red on its own cells; what the attacker would lose to the
        // counter on the attacker's while a target is pointed at.
        // The counter shows on the attacker the same way, in orange, while a
        // target is pointed at; on a phone while the finger rests on it (the
        // blow goes when it lifts there, and sliding off cancels).
        let counterBar = null;
        // The blow a phone's first press foretold: it stays on the cells and
        // in the strip until it is struck or let go.
        // The blow's sum beside the board (a wide screen: while a target is pointed at).
        const showForecast = (p, target) => {
            const box = $('cwForecast');
            if (box) box.replaceChildren(...(p ? [ui.forecastLine(b, p, wingFlies ? wing : unit, target)] : []));
        };
        const showCounter = p => {
            if (!counterBar) return;
            counterBar.show(p ? Math.min(counterBar.hp, p.counter) : 0);
        };
        board.append(supplyMarks(b, unit || foe || null));
        board.append(names);
        // Fog: the tiles a picked gun would reach on a clear day, misted over (it strikes only beside it now).
        const gun = unit || foe;
        if (gun && gun.range > 1 && B.fogged(b)) {
            for (let r = gun.r - gun.range; r <= gun.r + gun.range; r++) {
                for (let c = gun.c - gun.range; c <= gun.c + gun.range; c++) {
                    const d = Math.abs(r - gun.r) + Math.abs(c - gun.c);
                    if (d < 2 || d > gun.range || r < 0 || c < 0 || r >= rows || c >= cols) continue;
                    const x = c * CELL, y = r * CELL;
                    board.append(svg('rect', { x: x + 2, y: y + 2, width: CELL - 4, height: CELL - 4, class: 'cw-fog-lost' }));
                }
            }
            for (const [dr, dc] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
                const r = gun.r + dr, c = gun.c + dc;
                if (r >= 0 && c >= 0 && r < rows && c < cols) board.append(svg('rect', { x: c * CELL + 2, y: r * CELL + 2, width: CELL - 4, height: CELL - 4, class: 'cw-fog-near' }));
            }
        }
        // The verdict in: a won battle's Red units leap, one after another.
        const verdict = ui.verdictBanner(b);
        const cheer = verdict && b.result === 'won' && !stillMotion() ? Math.round(performance.now() - ui.verdictAt) : null;
        let cheered = 0;
        // The pocket's line lies under the counters: the 「포위 −n」 tag at a counter's foot is read over it (2026-12-04, the owner).
        board.append(pocketMarks(b));
        const raidMarks = [];
        for (const u of b.units.filter(x => x.hp > 0)) {
            const x = u.c * CELL, y = u.r * CELL;
            const leap = cheer !== null && B.isPlayer(b, u) ? cheered++ : null;
            const isTarget = targets.includes(u);
            const p = isTarget ? (wingFlies ? B.wingPreview(b, wing, u) : armed ? B.featPreview(b, unit, u) : B.preview(b, unit, u)) : null;
            const done = B.isPlayer(b, u) && u.acted;
            // A unit that has just struck lunges once at its target.
            const blow = b.events.find(e => e.type === 'attack' && e.from === u.id);
            const foeHit = blow && b.units.find(x => x.id === blow.to);
            if (blow && !fallAt.has(blow)) fallAt.set(blow, performance.now());
            const lunge = foeHit && performance.now() - fallAt.get(blow) < LUNGE_MS;
            // One that has just been struck flinches and flashes as the blow lands.
            const hurt = stillMotion() ? null : b.events.find(e => e.type === 'attack' && e.to === u.id && fallAt.has(e) && performance.now() - fallAt.get(e) < ui.HIT_MS)
                || b.events.find(e => e.type === 'attack' && e.to === u.id && !fallAt.has(e));
            if (hurt && !fallAt.has(hurt)) fallAt.set(hurt, performance.now());
            const hurtSince = hurt ? Math.round(performance.now() - fallAt.get(hurt)) - ui.HIT_AT : 0;
            const g = svg('g', {
                class: `cw-unit is-${sideOf(b, u)} k-${u.kind}${u.yielded ? ' is-yielded' : ''}${B.cutOff(b, u) ? ' is-cut' : ''}${u.id === ui.selected || u.id === ui.inspected ? ' is-selected' : ''}${isTarget ? ' is-target' : ''}${isTarget && armed ? ' is-feat-target' : ''}${done && !B.canMove(b, u) ? ' is-done' : ''}${lunge ? ' is-lunging' : ''}${hurt ? ' is-struck' : ''}${leap !== null ? ' is-cheering' : ''}`,
                tabindex: '0', role: 'button',
                style: lunge ? `--lx:${Math.sign(foeHit.c - u.c) * 9}px;--ly:${Math.sign(foeHit.r - u.r) * 9}px;--since:${Math.round(performance.now() - fallAt.get(blow))}ms`
                    : leap !== null ? `--since:${cheer - 300 - leap * 90}ms` : hurt ? `--hit:${hurtSince}ms` : null,
                'aria-label': txt('g.2', B.isPlayer(b, u) ? U.player : foeName(), u.name, u.yielded ? txt('g.3') : '', u.hp, u.maxHp, u.atk, B.defenseOf(b, u), B.cutOff(b, u) ? txt('g.4') : '', bombed.has(u.id) ? (b.cover ? txt('g.5') : txt('g.6', bombed.get(u.id))) : '') + (p ? txt('g.7', p.dmg, p.counter ? txt('g.8', p.counter) : '', p.wears ? txt('g.9') : '', p.surrender ? txt('g.10') : '') : '') + (ui.featLeft(b, u) ? txt('g.11', u.feat.name) : '') + (done ? txt('g.12') : ''),
            });
            // A counter on the board: a flat square of the side's colour,
            // its name, what it is and its strength.
            g.append(svg('rect', { x: x + 4, y: y + 4, width: CELL - 8, height: CELL - 8 }));
            const show = unitCounter(g, b, u, x, y, p ? Math.min(u.hp, p.dmg) : 0);
            // The picked unit's counter, drawn again large in its card beside the board (a wide screen).
            if ((u.id === ui.selected || u.id === ui.inspected) && !PHONE.matches) {
                const big = svg('svg', { viewBox: `${x + 2} ${y + 2} ${CELL - 4} ${CELL - 4}`, class: 'cw-info-counter', 'aria-hidden': 'true' });
                const copy = g.cloneNode(true);
                copy.setAttribute('class', `cw-unit is-${sideOf(b, u)} k-${u.kind}`);
                for (const name of ['tabindex', 'role', 'style', 'aria-label']) copy.removeAttribute(name);
                big.append(copy);
                pickedArt = big;
            }
            if (unit && u.id === unit.id && targets.length) counterBar = { hp: u.hp, show };
            // The unit picked, or one a blow can reach: brackets on the tile's corners.
            if (u.id === ui.selected || u.id === ui.inspected || isTarget) g.append(svg('path', { d: corners(x, y), class: 'cw-unit-pick' }));
            // An armed feat's gold frame: on each unit it would strike, and on the unit itself when pressing it uses the feat.
            const goldFrame = () => g.append(svg('rect', { x: x + 2.5, y: y + 2.5, width: CELL - 5, height: CELL - 5, class: 'cw-feat-frame', stroke: 'url(#cwGoldSweep)', 'aria-hidden': 'true' }));
            const own = ghost && u.id === unit.id && !ui.featMarches(unit);
            if ((isTarget && armed) || own) goldFrame();
            // A feat still to use: a gold star on the corner, bright when it can be used now.
            // Cut off from supply: a tag hung under the counter's foot, its strength cells left in sight.
            if (B.cutOff(b, u)) {
                g.append(svg('rect', { x: x + 4, y: y + CELL - 5.5, width: CELL - 8, height: 9, class: 'cw-cut-band' }));
                g.append(svg('text', { x: x + CELL / 2, y: y + CELL + 1.6, 'text-anchor': 'middle', class: 'cw-cut-text' }, txt('drawBattle.11', B.cutRule(b).hurt)));
            }
            if (B.isEnemy(b, u)) g.append(svg('rect', { x: x + 1.5, y: y + 1.5, width: CELL - 3, height: CELL - 3, class: 'cw-doom-ring' }));
            unitEls.set(u.id, g);
            // Fog: a gun's reach cut to the tiles beside it, said on the gun.
            if (u.range > 1 && B.fogged(b) && !ui.battleEnded) {
                const tag = svg('g', { class: 'cw-fog-tag', 'aria-hidden': 'true' });
                tag.append(svg('rect', { x: x - 4, y: y - 7, width: CELL + 8, height: 13 }), svg('text', { x: x + CELL / 2, y: y + 3, 'text-anchor': 'middle' }, txt('drawBattle.12', u.range)));
                g.append(tag);
            }
            // The enemy's raid at this turn's end comes for this unit. While the fighters cover the
            // turn the mark is not drawn (the owner, 2026-12-05: a struck-out plane was in the way).
            if (bombed.has(u.id) && !b.cover) {
                // A small plane in the gap above the counter, drawn after every unit so the one above does not cover it.
                const px = x + 4, py = y - 5.5, pw = 14;
                const plane = planeGlyph(px, py, pw);
                plane.classList.add('is-white', 'cw-raid-mark');
                raidMarks.push(plane, svg('text', { x: px + pw + 2.5, y: y + 3, class: 'cw-raid-text' }, `−${bombed.get(u.id)}`));
            }
            if (ui.featLeft(b, u)) {
                g.append(svg('path', { d: star(x + CELL - 4, y + 4, 6, 2.5), class: 'cw-feat-star' + (B.featBlock(b, u) ? ' is-waiting' : '') }));
                // The star answers for itself: pressed (or pointed at), a
                // small card names the feat and what it does, the unit unpicked.
                if (!ui.battleEnded) {
                    const ask = svg('circle', { cx: x + CELL - 5, cy: y + 5, r: 10, class: 'cw-feat-ask', 'aria-hidden': 'true' });
                    ask.addEventListener('click', e => { e.stopPropagation(); if (ui.featPeek === u.id) ui.hideFeatPeek(); else ui.showFeatPeek(b, u, true); });
                    ask.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse' && !ui.featPeek) ui.showFeatPeek(b, u, false); });
                    ask.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse' && !ui.featPeek) ui.hideFeatPeek(); });
                    g.append(ask);
                }
            }
            // What the number cannot say: a surrender, a fortification worn.
            // An armed feat aimed at no one target touches this unit (it carries the feat's gold badge): pressing it uses the feat.
            let touched = false;
            const note = p && [p.surrender ? txt('note.2') : null, p.wears ? txt('note.3') : null].filter(Boolean).join(' ');
            // (An armed feat's blow shows where any blow does, on the strength cells, in gold: .is-feat-target.)
            if (note) g.append(badge(x + CELL + 2, y - 17, note, isTarget && armed ? 'is-feat' : 'is-preview'));
            // An order's weight on the enemies a flanking blow can reach; a stand's on the unit itself.
            if (ghost && ghost.kind === 'order' && B.isEnemy(b, u) && b.units.some(o => o.hp > 0 && B.isPlayer(b, o) && beside(u, o))) { touched = true; g.append(badge(x + CELL + 2, y - 17, txt('drawBattle.13', ghost.plus), 'is-feat')); }
            if (ghost && B.isEnemy(b, u) && u.hp > 0) {
                const far = Math.abs(u.r - unit.r) + Math.abs(u.c - unit.c);
                const text = ghost.kind === 'prep' ? (B.targets(b, unit).includes(u) ? `−${Math.min(u.hp - 1, ghost.dmg)}` : null)
                    : ghost.kind === 'spoil' ? (far <= ghost.reach ? txt('text.1', Math.min(u.hp - 1, ghost.dmg)) : null)
                    : ghost.kind === 'creep' ? (far <= (ghost.reach || 2) ? txt('text.2') : null)
                    // A summons: on every broken enemy that can give up, the units beside it of the ring it would take.
                    : ghost.kind === 'parley' ? (u.hp * 2 < u.maxHp && !(u.gift && ['fanatic', 'stand', 'airlift'].includes(u.gift.kind)) ? txt('text.3', b.units.filter(o => o.hp > 0 && B.isPlayer(b, o) && beside(u, o)).length, ghost.ring || 2) : null) : null;
                if (text) { touched = true; g.append(badge(x + CELL + 2, y - 17, text, 'is-feat')); }
            }
            if (ghost && B.isPlayer(b, u)) {
                const near = b.units.some(o => o.hp > 0 && B.isEnemy(b, o) && beside(u, o));
                const text = ghost.kind === 'hug' ? (near ? txt('text.4') : null)
                    : ghost.kind === 'regroup' ? (u.id !== unit.id && !u.moved ? txt('text.5', u.mv, u.mv + (ghost.mv || 0)) : null)
                    : ghost.kind === 'trail' ? (u.id !== unit.id && !u.moved ? txt('text.6') : null)
                    : ghost.kind === 'rally' ? (u.id !== unit.id && u.hp < u.maxHp && Math.abs(u.r - unit.r) + Math.abs(u.c - unit.c) <= (ghost.reach || 2) ? txt('text.7', Math.min(ghost.heal || 0, u.maxHp - u.hp)) : null)
                    : u.id !== unit.id ? null
                    : ghost.kind === 'ambush' ? txt('text.8', ghost.plus)
                    : ghost.kind === 'twin' ? txt('text.9', ghost.blows || 2, ghost.plus)
                    : ghost.kind === 'again' ? txt('text.10') : null;
                if (text) { touched = true; g.append(badge(x + CELL + 2, y - 17, text, 'is-feat')); }
            }
            // (Every unit a press uses the feat at wears the frame, not the feat's own unit alone: the owner, 2026-12-05.)
            if (touched && !own && !ui.featMarches(unit)) goldFrame();
            // A unit lying in wait, and one the enemy's guns and planes spare this turn.
            if (!ghost && !ui.battleEnded && B.isPlayer(b, u) && (u.ambush || B.hugging(b, u))) g.append(badge(x + CELL + 2, y - 17, u.ambush ? txt('drawBattle.14') : txt('drawBattle.15'), 'is-feat'));
            // What the unit cannot do now, as marks on its corner: move (pinned), strike back (under the curtain of fire).
            if (!ui.battleEnded) statusMarks(g, x, y, [B.stuck(b, u) ? 'move' : null, B.muted(b, u) ? 'strike' : null].filter(Boolean));
            // An enemy's gift that will work in the enemy turn now coming: told on its counter beforehand.
            if (!ghost && !ui.battleEnded && giftsNow.has(u.id)) g.append(badge(x + CELL + 2, y - 17, `◆ ${ui.GIFT_SOON[u.gift.kind] || u.gift.name}`, 'is-foe-gift'));
            if (ghost && ghost.kind === 'brace' && u.id === unit.id) g.append(badge(x + CELL + 2, y - 17, txt('drawBattle.16', B.defenseOf(b, u), B.defenseOf(b, u) + (ghost.def || 0)), 'is-feat'));
            const pick = () => {
                if (ui.battleEnded) return;
                // One press strikes, on a phone too: every target already
                // shows its blow on the board (the owner, 2026-12-03).
                if (isTarget && wingFlies) {
                    ui.wingArmed = null;
                    if (act('b:sortie', wing.id, u.id)) ui.afterBattleAct(txt('pick.1', wing.name, u.name, p.dmg, p.loss));
                } else if (isTarget && armed) {
                    ui.featArmed = null;
                    if (act('b:feat', unit.id, u.id)) ui.afterBattleAct(p.own ? txt('pick.2', unit.name, unit.feat.name, josa(u.name, '이', '가'), p.dmg) : txt('pick.3', unit.name, unit.feat.name, u.name, p.dmg));
                } else if (isTarget) {
                    if (act('b:attack', unit.id, u.id)) ui.afterBattleAct(txt('pick.4', josa(unit.name, '이', '가'), josa(u.name, '을', '를'), p.dmg) + (p.counter ? txt('pick.5', p.counter) : ''));
                } else if (ghost && !ui.featMarches(unit) && (u.id === unit.id || touched)) {
                    useFeat();
                } else if (B.isPlayer(b, u)) {
                    ui.wingArmed = null;
                    ui.selected = ui.selected === u.id ? null : u.id;
                    ui.inspected = null;
                    ui.endArmed = false;
                    renderBattle();
                    ui.focusSelected();
                } else {
                    ui.selected = null; ui.wingArmed = null;
                    ui.inspected = ui.inspected === u.id ? null : u.id;
                    renderBattle();
                    ui.focusSelected();
                }
            };
            g.addEventListener('click', pick);
            g.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pick(); } });
            if (p) {
                for (const on of ['pointerenter', 'pointerdown', 'focus']) g.addEventListener(on, () => { showCounter(p); showForecast(p, u); });
                for (const off of ['pointerleave', 'pointercancel', 'blur']) g.addEventListener(off, () => { showCounter(null); showForecast(null); });
            }
            if (hurt) g.append(svg('rect', { x: x + 4, y: y + 4, width: CELL - 8, height: CELL - 8, class: 'cw-struck-flash', style: `--hit:${hurtSince}ms` }));
            board.append(g);
        }
        for (const e of b.events.filter(x => x.type === 'fall')) {
            const u = b.units.find(x => x.id === e.id);
            if (u) board.append(wreck(u, e));
        }
        // The objective: a red flag on its corner, above any unit holding it.
        for (const goal of def.goals) {
            const x = goal.at[1] * CELL, y = goal.at[0] * CELL;
            // With a unit on it, a small flag in the gutter, clear of its name.
            const d = held(goal.at[0], goal.at[1]) ? `M${x + 46} ${y + 14}V${y - 3}h9l-2.5 3.5 2.5 3.5h-9` : `M${x + 34} ${y + 24}v-22M${x + 34} ${y + 2}h12l-3.5 4.5 3.5 4.5h-12`;
            board.append(svg('path', { d, class: 'cw-goal-flag', 'aria-hidden': 'true' }));
            // A unit standing on the goal hides the tile's own name: the name
            // then hangs at the tile's foot (or over its head when a unit
            // stands below), so the objective can always be found on the board.
            if (held(goal.at[0], goal.at[1])) {
                // On a red banner over the tile's edge: the foot when the
                // tile below is free, else the head.
                const foot = !B.unitAt(b, goal.at[0] + 1, goal.at[1]);
                const w = Math.max(26, window.WarDom.textWidth(goal.name, 10.5) + 8), cy = foot ? y + CELL + 1 : y - 1;
                const tag = svg('g', { class: 'cw-goal-name', 'aria-hidden': 'true' });
                tag.append(svg('rect', { x: x + CELL / 2 - w / 2, y: cy - 7, width: w, height: 13 }), svg('text', { x: x + CELL / 2, y: cy + 3.5, 'text-anchor': 'middle' }, goal.name));
                board.append(tag);
            }
        }
        board.append(postMark(b));
        board.append(areaMarks(b));
        // Fog (def.grounded): banks of mist drifting over the board; nothing flies.
        if (B.grounded(b) && !ui.battleEnded) {
            const blur = svg('filter', { id: 'cwFogBlur', x: '-20%', y: '-50%', width: '140%', height: '200%' });
            blur.append(svg('feGaussianBlur', { stdDeviation: '14' }));
            defs.append(blur);
            const fog = svg('g', { class: 'cw-fog', 'aria-hidden': 'true', filter: 'url(#cwFogBlur)' });
            const W = cols * CELL, H = rows * CELL;
            for (let i = 0; i < 6; i++) {
                const bank = svg('ellipse', { cx: (i * 0.37 % 1) * W, cy: (i + 0.5) / 6 * H, rx: W * (0.3 + (i % 3) * 0.08), ry: H / 9, class: 'cw-fog-bank', style: `animation-delay:${-i * 2.3}s;animation-duration:${14 + i * 3}s` });
                fog.append(bank);
            }
            // Under the units (they stay legible), over the ground, kept inside the board.
            const clip = svg('clipPath', { id: 'cwFogClip' });
            clip.append(svg('rect', { x: 0, y: 0, width: W, height: H }));
            defs.append(clip);
            const veil = svg('g', { 'clip-path': 'url(#cwFogClip)', class: 'cw-fog-veil' });
            veil.append(svg('rect', { x: 0, y: 0, width: W, height: H, class: 'cw-fog-haze' }), fog);
            const first = unitEls.values().next().value;
            if (first) board.insertBefore(veil, first); else board.append(veil);
            // The board's words and the lines' zones are read through no mist: they go over the veil, still under the units.
            for (const mark of board.querySelectorAll(':scope > .cw-tile-label, :scope > .cw-wear, :scope > .cw-flank-zone, :scope > .cw-place')) board.insertBefore(mark, first || null);
        }
        // The fighters covering the turn: a pair of planes patrolling over the board.
        if (b.cover && !ui.battleEnded) {
            const patrol = svg('g', { class: 'cw-patrol', 'aria-hidden': 'true', style: `--cw-patrol:${cols * CELL - 70}px` });
            for (const [dx, dy] of [[0, 0], [-26, 12]]) { const pl = planeGlyph(34 + dx, 6 + dy, 26); pl.classList.add('is-red'); patrol.append(pl); }
            board.append(patrol);
        }
        board.append(eventArrows(b));
        // The raid marks go over all else on the board: neither the counter above nor an objective's outline covers them.
        if (raidMarks.length) { const over = svg('g', { class: 'cw-raid-marks', 'aria-hidden': 'true' }); over.append(...raidMarks); board.append(over); }
        const air = AIR.layer(b, id => unitEls.get(id));
        if (air) {
            board.append(air.node);
            window.clearTimeout(airTimer);
            airTimer = window.setTimeout(() => { if (ui.s && ui.s.battle === b && !$('cwBattle').hidden) renderBattle(); }, air.left + 30);
        }
        if (verdict && b.result === 'won') board.append(ui.victoryBursts(b));
        const moment = ui.momentBanner(b);
        // A Red order leaves only its blow, falls and the flank in the
        // events; anything else came from the White turn.
        const whiteMoved = b.events.some(e => e.type === 'attack' ? B.isEnemy(b, b.units.find(u => u.id === e.from)) : e.type === 'air' ? !e.wing : !['fall', 'turned', 'wear', 'feat', 'surrender', 'raised', 'cut', 'relieved', 'splash', 'cover', 'dogfight', 'driven', 'rally'].includes(e.type));
        const reds = b.units.filter(u => B.isPlayer(b, u) && u.hp > 0);
        const ready = reds.filter(u => ui.hasWork(b, u)).length;
        // (A fighter wing in a turn already covered is not work left: 「항공 1
        // 남음」 on the end button sent the owner's second fighter up, 2026-12-04.)
        const airReady = ui.battleEnded ? 0 : (b.wings || []).filter(w => !B.wingBlock(b, w) && !(w.kind === 'fighter' && b.cover)).length;
        // The units that could shut the enemy's supply this turn and have not moved.
        const closers = ui.battleEnded || !(def.supply && def.supply.enemy) ? [] : reds.filter(u => !u.moved && !u.acted && B.canMove(b, u) && B.reachable(b, u).some(m => B.wouldCut(b, u, m.r, m.c).length));
        // What winning takes, and what stands in the way now: a checklist of
        // short rows (label, state), the goals marked, an empty post alarmed.
        const row = (label, text, tone) => ({ label, text, tone });
        const posts = B.postsOf(def);
        const empty = ui.battleEnded ? [] : posts.filter(x => !B.unitAt(b, ...x.at));
        // Supply: who is cut off now; arrivals: who comes on which turn.
        const cutNow = side => b.units.filter(u => u.hp > 0 && side(b, u) && B.cutOff(b, u)).length;
        const due = side => [...new Set(b.pending.filter(u => side(b, u)).map(u => u.arrive))].sort((a, z) => a - z);
        const dueText = [
            due(B.isPlayer).map(t => txt('dueText.1', t, b.pending.filter(u => B.isPlayer(b, u) && u.arrive === t).map(u => u.tag).join('·'))).join(', '),
            due(B.isEnemy).length ? `${foeName()} ${due(B.isEnemy).map(t => txt('dueText.2', t)).join('·')}` : '',
        ].filter(Boolean).join(' · ');
        const merits = meritsOf(def, b, ui.battleEnded ? ui.s.battles[def.id] : null);
        const status = [
            row(txt('status.1'), `${Math.min(b.turn, def.turnLimit)} / ${def.turnLimit}`),

            ...def.goals.map(g => {
                const holder = B.unitAt(b, ...g.at);
                const win = def.goalsAll ? txt('status.2', g.name) : txt('status.3', g.name);
                return row(txt('status.4'), holder && B.isEnemy(b, holder)
                    ? txt('status.5', win, josa(holder.name, '이', '가'), holder.hp, holder.maxHp)
                    : holder && B.isPlayer(b, holder) ? txt('status.6', win, josa(holder.name, '이', '가')) : txt('status.7', win, josa(foeName(), '이', '가')), 'is-goal');
            }),
            posts.length ? row(txt('status.8'), txt('status.9', posts.map(x => x.name).join('·'), def.outlast ? txt('status.10', def.turnLimit) : '', josa(foeName(), '이', '가'), posts.length > 1 ? ((def.breach || 1) > 1 ? txt('status.11', def.breach) : txt('status.12')) : '', empty.length ? txt('status.13', posts.length > 1 ? empty.map(x => x.name).join('·') + ' ' : '') : ''), empty.length ? 'is-alarm' : null) : null,
            def.supply ? row(txt('status.14'), cutNow(B.isPlayer) || cutNow(B.isEnemy) ? [cutNow(B.isEnemy) ? txt('status.15', foeName(), cutNow(B.isEnemy)) : null, cutNow(B.isPlayer) ? txt('status.16', U.playerUnits, cutNow(B.isPlayer)) : null].filter(Boolean).join(' · ') : txt('status.17'), cutNow(B.isPlayer) ? 'is-alarm' : null) : null,
            // (A phone's tab has the orders' 증원 right under these rows, which says where they land too.)
            dueText && !(PHONE.matches && def.mission && def.mission.arrive && !ui.battleEnded) ? row(txt('status.18'), dueText) : null,
            merits.length ? row(txt('status.19'), meritList(merits)) : null,
            def.weather ? row(txt('status.20'), ui.weatherText(b)) : null,
            (b.fog || []).length && b.turn <= Math.max(...b.fog) ? row(txt('status.21'), B.fogged(b) ? txt('status.22', Math.max(...b.fog)) : txt('status.23', b.fog.filter(t => t > b.turn).join('·'))) : null,
            def.windTurns ? row(txt('status.24'), B.fordOpen(b) ? txt('status.25', def.ford, def.windTurns - b.turn + 1) : txt('status.26', def.ford)) : null,
            ...Object.values(def.lines).map((l, i) => row(txt('status.27'), b.turned[Object.keys(def.lines)[i]] ? txt('status.28', l.name, fortOf(def, Object.keys(def.lines)[i])) : txt('status.29', l.name, fortOf(def, Object.keys(def.lines)[i])))),
            !Object.keys(def.sectors).length ? null : row(txt('status.30'), b.reserve ? txt('status.31', foeName(), def.sectors[b.reserve].name) : txt('status.32', foeName())),
        ].filter(Boolean);
        // How to play a turn, in the order it is done.
        const howto = foe || ui.battleEnded ? null : el('ol', { class: 'cw-battle-howto' },
            el('li', {}, txt('howto.1', josa(U.playerUnits, '을', '를'))),
            el('li', {}, txt('howto.2')),
            el('li', {}, txt('howto.3')),
            el('li', {}, txt('howto.4', foeName())),
            el('li', {}, txt('howto.5')),
            el('li', {}, txt('howto.6', U.playerUnits)),
            el('li', {}, txt('howto.7', foeName())),
            def.supply && def.supply.enemy ? el('li', {}, txt('howto.8', foeName())) : null,
            (b.wings || []).length ? el('li', {}, txt('howto.9')) : null);
        // Folded (the first battle's lesson teaches the board); open for a player who left it open (kept in the browser).
        let howtoShut = true;
        try { howtoShut = localStorage.getItem(KEY + '-howto') !== 'open'; } catch (_) { howtoShut = true; }
        const hint = howto ? el('details', { class: 'cw-howto-fold', open: !howtoShut }, el('summary', {}, txt('hint.1')), howto,
            ui.help ? el('p', { class: 'cw-howto-more' }, el('button', { type: 'button', 'data-key': 'rules', onclick: () => ui.openHelp('battle') }, txt('hint.2'))) : null) : null;
        if (hint) hint.addEventListener('toggle', () => { try { localStorage.setItem(KEY + '-howto', hint.open ? 'open' : 'shut'); } catch (_) { /* opens again next time */ } });
        // The board is built anew on each press; a board scrolled sideways
        // stays where the player left it while the battle lasts.
        if (ui.battleScene(b, box)) return;
        const was = box.querySelector('.cw-grid-scroll');
        const scrolled = was && gridScroll.b === b ? [was.scrollLeft, was.scrollTop] : null;
        gridScroll.b = b;
        box.replaceChildren(
            el('header', { class: 'cw-battle-head', 'data-pane': 'status' }, el('p', { class: 'games-kicker' }, def.date), el('h2', { id: 'cwBattleTitle' }, def.title)),
            // (A phone has the orders under the status rows, in the side column: one tab holds both.)
            ...(ui.battleEnded || PHONE.matches ? [] : [ui.battleBrief(b)]),
            ...(lesson ? [lesson] : []),
            el('div', { class: 'cw-battle-layout', style: `--cw-board-ar:${(cols / rows).toFixed(3)}` },
                el('div', { class: 'cw-grid-wrap' }, ui.battleEnded ? null : ui.fieldBar(b, posts, empty), ui.battleEnded ? null : ui.skyBar(b),
                    // The picked wing's card right under the sky it was pressed in (the owner, 2026-12-04: its order sat at the screen's bottom).
                    wing && !ui.battleEnded ? el('div', { id: 'cwUnitInfo', class: 'cw-unit-info cw-wing-under', 'data-pane': 'field' }, ui.wingInfo(b, wing)) : null,
                    foeWing ? el('div', { id: 'cwUnitInfo', class: 'cw-unit-info cw-wing-under', 'data-pane': 'field' }, ui.foeWingInfo(b, foeWing)) : null,
                    ui.battleEnded ? null : el('p', { class: 'visually-hidden' }, txt('drawBattle.17', U.playerUnits, reds.filter(u => !u.acted).length, reds.length)), el('div', { class: 'cw-grid-scroll', 'data-pane': 'field', onscroll: keepVoiceInView, style: `--cw-board-ar:${(cols / rows).toFixed(3)};--cw-cols:${cols}` }, board, moment, verdict, ui.tilePicked ? ui.tileCard(b, ui.tilePicked.r, ui.tilePicked.c, 'cw-tile-info' + (ui.tilePicked.c >= cols / 2 ? ' is-left' : '') + (ui.tilePicked.r < rows / 2 ? ' is-bottom' : '')) : null), ui.battleEnded ? null : el('div', { class: 'cw-edges', 'data-pane': 'field' }), ui.battleEnded ? null : ui.terrainKey(b, ...def.legend.concat([def.rails ? ['track', txt('drawBattle.18', josa((def.units.find(u => u.rail) || { name: txt('drawBattle.19') }).name, '은', '는'))] : null, ['counter', txt('drawBattle.20')], ['move', txt('drawBattle.21')], ['halt', txt('drawBattle.22', foeName())], B.postsOf(def).length ? ['post', txt('drawBattle.23', B.postsOf(def).map(x => x.name).join('·'), josa(foeName(), '이', '가'))] : null, def.supply ? ['supply', txt('drawBattle.24', U.player, foeName())] : null, def.supply && def.supply.enemy ? ['pocket', txt('drawBattle.25')] : null, B.raidsOf(def).some(r => r.against !== 'enemy') ? ['raid', txt('drawBattle.26', foeName())] : null, Object.keys(def.lines).length ? ['flank', txt('drawBattle.27')] : null, ['danger', txt('drawBattle.28', josa(foeName(), '이', '가'))], def.units.some(u => u.feat && u.feat.kind === 'spoil') ? ['stuck', txt('drawBattle.29')] : null, def.units.some(u => u.feat && u.feat.kind === 'creep') ? ['mute', txt('drawBattle.30')] : null].filter(Boolean))
                        .map(([k, label]) => el('span', {}, el('i', { class: 'k-' + k }), label)))),
                el('aside', { class: 'cw-battle-side' },
                    el('dl', { class: 'cw-battle-status', 'data-pane': 'status' }, ...status.map(x => el('div', { class: x.tone || null }, el('dt', {}, x.label), el('dd', {}, x.text)))),
                    PHONE.matches && !ui.battleEnded ? ui.battleBrief(b) : null,
                    targets.length && !ui.battleEnded ? el('div', { id: 'cwForecast', class: 'cw-forecast-box cw-wide-only', 'aria-hidden': 'true', 'data-empty': txt('drawBattle.empty') }) : null,
                    !wing && (unit || foe || hint) ? el('div', { id: 'cwUnitInfo', class: 'cw-unit-info' + ((unit || foe) && !ui.unitInfoOpen ? ' is-shut' : ''), 'data-pane': unit || foe ? 'field' : 'status' }, (unit || foe) && pickedArt ? el('div', { class: 'cw-info-with-art' }, pickedArt, ui.unitInfo(unit || foe)) : unit ? ui.unitInfo(unit) : foe ? ui.unitInfo(foe) : hint) : null,
                    ui.battleEnded ? ui.battleClose(b) : el('div', { class: 'cw-battle-actions' },
                        unit || foe ? ui.pickedStrip(b, unit || foe) : ui.tilePicked ? ui.tileCard(b, ui.tilePicked.r, ui.tilePicked.c, 'cw-act-unit cw-act-tile') : null,
                        closers.length ? el('p', { class: 'cw-pocket-hint' }, txt('drawBattle.31', closers.map(u => u.tag).join('·'))) : null,
                        postOpen(b) ? el('p', { class: 'cw-post-alarm' },
                            el('span', { class: 'cw-wide-only' }, txt('drawBattle.32', josa(postOpen(b).name, '이', '가'), josa(foeName(), '이', '가'))),
                            el('span', { class: 'cw-narrow-only' }, txt('drawBattle.33', postOpen(b).name, josa(foeName(), '이', '가')))) : null,
                        // An empty post an enemy reaches the turn after next: a turn is left to send a unit there.
                        postNear(b) ? el('p', { class: 'cw-post-alarm is-near' },
                            el('span', { class: 'cw-wide-only' }, txt('drawBattle.57', josa(postNear(b).post.name, '이', '가'), josa(postNear(b).by.name, '이', '가'))),
                            el('span', { class: 'cw-narrow-only' }, txt('drawBattle.58', postNear(b).post.name, josa(postNear(b).by.name, '이', '가')))) : null,
                        // A phone keeps two rows that never wrap (war.css): the tabs with the toggles, then the orders.
                        el('div', { class: 'cw-act-views' },
                            ui.battleTabs(),
                            el('button', { type: 'button', 'data-key': 'menace', class: 'cw-toggle', 'aria-pressed': String(menaceAll), 'aria-label': txt('drawBattle.34', foeName()), onclick: () => { menaceAll = !menaceAll; renderBattle(); } }, el('span', { class: 'cw-wide-only' }, `${foeName()} `), txt('drawBattle.35')),
                            // The battle's lines so far, said again from the first (the map's 「대사 다시」).
                            (def.voices || []).length ? el('button', { type: 'button', 'data-key': 'voices-again', class: 'cw-toggle', 'aria-label': txt('drawBattle.36'), onclick: () => { ui.bVoice.i = 0; ui.bVoice.until = null; renderBattleVoice(); } }, txt('drawBattle.37'), el('span', { class: 'cw-wide-only' }, txt('drawBattle.38'))) : null,
                            def.supply ? el('button', { type: 'button', 'data-key': 'supply', class: 'cw-toggle', 'aria-pressed': String(ui.supplyShown), onclick: () => { ui.supplyShown = !ui.supplyShown; renderBattle(); } }, txt('drawBattle.40')) : null),
                        el('div', { class: 'cw-act-orders' },
                        canBack() ? el('button', { type: 'button', 'data-key': 'undo', title: txt('drawBattle.41'), onclick: ui.takeBackOrder }, txt('drawBattle.42', (ui.ORDER_WORDS[ui.lastOrder()[0]] || txt('drawBattle.43')).replace(txt('undo.strip'), ''))) : null,
                        unit && !unit.acted ? el('button', { type: 'button', 'data-key': 'wait', onclick: () => { if (act('b:wait', unit.id)) ui.afterBattleAct(txt('onclick.12', unit.name)); } }, el('span', { class: 'cw-wide-only' }, txt('drawBattle.44')), txt('drawBattle.45')) : null,
                        ready && !(unit && !unit.acted && ready === 1) ? el('button', { type: 'button', class: 'cw-wide-only', 'data-key': 'next-unit', title: 'N', onclick: ui.nextUnit }, txt('drawBattle.46')) : null,
                        el('button', { type: 'button', class: 'cw-primary' + (ui.endArmed ? ' is-armed' : ''), 'data-key': 'end', title: 'E', onclick: ui.endTurn },
                            ui.replay ? txt('drawBattle.47', foeName()) : ui.endArmed ? (postOpen(b) ? txt('drawBattle.48', josa(postOpen(b).name, "을", "를")) : txt('drawBattle.49')) : ready || airReady ? [txt('drawBattle.50'), el('span', { class: 'cw-wide-only' }, txt('drawBattle.51', [ready ? txt('drawBattle.52', ready) : null, airReady ? txt('drawBattle.53', airReady) : null].filter(Boolean).join(' · '))), el('span', { class: 'cw-narrow-only' }, `(${[ready ? String(ready) : null, airReady ? `✈${airReady}` : null].filter(Boolean).join(' · ')})`)] : txt('drawBattle.54')))),
                    b.events.length ? el('div', { class: 'cw-battle-events', 'data-pane': 'status' },
                        el('p', { class: 'games-kicker' }, whiteMoved ? txt('drawBattle.55', foeName()) : txt('drawBattle.56')),
                        ...ui.eventLog(b)) : null)));
        if (scrolled) box.querySelector('.cw-grid-scroll').scrollTo(...scrolled);
        markTab(box, ui.battleEnded ? null : ui.battleTab);
        boardRoom(b);
        // Each of the player's turns (the battle's first included) opens
        // with the units that have work in the board's view; a picked unit
        // is kept in view by focusSelected.
        const turnKey = `${ui.s.turn}:${def.id}:${b.turn}`;
        if (!ui.battleEnded && !ui.replay && gridScroll.turn !== turnKey) {
            gridScroll.turn = turnKey;
            frameReds(b);
            // A wide screen opens the battle on its board (the season's HUD and the battle's head above it scrolled away).
            if (!PHONE.matches && b.turn === 1 && !canBack()) window.requestAnimationFrame(() => {
                const at = box.querySelector('.cw-lesson') || box.querySelector('.cw-grid-wrap');
                if (at && !box.hidden) at.scrollIntoView({ block: 'start', behavior: stillMotion() ? 'auto' : 'smooth' });
            });
        }
        renderBattleVoice();
        ui.placeMoment();
        ui.placeVerdict();
        edgeMarks();
    }
    const gridScroll = { b: null, turn: null, room: null };
    ui.gridScroll = gridScroll;

    // A phone's board is as large as the room the 「전장」 screen leaves it
    // (war.css --cw-board-room), measured once a turn and on a resize, with
    // a picked unit's strip allowed for; the frame no longer runs on empty
    // under a board sized by a guess.
    function boardRoom(b) {
        const box = $('cwBattle');
        const wrap = box.querySelector('.cw-grid-scroll');
        if (!wrap || !PHONE.matches || ui.battleTab !== 'field' || ui.battleEnded || ui.replay) return;
        const key = `${b.def.id}:${b.turn}:${window.innerWidth}x${window.innerHeight}`;
        if (gridScroll.room === key) return;
        gridScroll.room = key;
        const strip = box.querySelector('.cw-act-unit') ? 0 : 36;
        box.style.setProperty('--cw-board-room', `${Math.max(120, wrap.clientHeight - strip)}px`);
    }
    window.addEventListener('resize', () => { if (ui.s && ui.s.battle && ui.s.phase === 'battle' && !$('cwBattle').hidden) { gridScroll.room = null; boardRoom(ui.s.battle); edgeMarks(); } });

    // A board cell's centre in the frame's scrolled pixels.
    function cellPx(wrap, r, c) {
        const b = ui.s.battle;
        const scale = wrap.querySelector('.cw-grid').getBoundingClientRect().width / (b.def.map[0].length * CELL);
        return [(c + 0.5) * CELL * scale, (r + 0.5) * CELL * scale];
    }
    // Slides the frame so the most of these cells show, centred on them.
    function frameCells(cells, smooth) {
        const wrap = document.querySelector('#cwBattle .cw-grid-scroll');
        if (!wrap || !cells.length) return;
        const w = wrap.clientWidth, h = wrap.clientHeight;
        const pts = cells.map(([r, c]) => cellPx(wrap, r, c)).sort((a, z) => a[0] - z[0]);
        let best = [];
        for (const p of pts) {
            const run = pts.filter(q => q[0] >= p[0] && q[0] <= p[0] + w - 60);
            if (run.length > best.length) best = run;
        }
        const xs = best.map(q => q[0]), ys = best.map(q => q[1]);
        const left = (Math.min(...xs) + Math.max(...xs)) / 2 - w / 2;
        const top = wrap.scrollHeight > h + 2 ? (Math.min(...ys) + Math.max(...ys)) / 2 - h / 2 : wrap.scrollTop;
        wrap.scrollTo({ left, top, behavior: smooth && !stillMotion() ? 'smooth' : 'auto' });
    }
    function frameReds(b) {
        const reds = b.units.filter(u => B.isPlayer(b, u) && u.hp > 0);
        const busy = reds.filter(u => ui.hasWork(b, u));
        frameCells((busy.length ? busy : reds).map(u => [u.r, u.c]));
    }

    // A phone's board scrolls sideways: what matters beyond either edge of
    // its view (the goal, the post to hold, our units with work, the enemy)
    // is named on a button at that end of a thin strip over the board
    // (never on it), and pressing it slides the board there. The strip's
    // middle holds 「다음 부대」 (the roster over the board is gone).
    function edgeMarks() {
        const box = $('cwBattle');
        const edges = box.querySelector('.cw-edges');
        const wrap = box.querySelector('.cw-grid-scroll');
        if (!edges || !wrap || !ui.s || !ui.s.battle) return;
        const b = ui.s.battle;
        const L = wrap.scrollLeft, R = L + wrap.clientWidth;
        if (ui.replay || ui.battleEnded) return edges.replaceChildren();
        // 「다음 부대」 (N) in the strip's middle: picks the next unit yet to act and slides the board to it.
        const ready = b.units.filter(u => B.isPlayer(b, u) && u.hp > 0 && !u.acted);
        const next = ready.length && !(ready.length === 1 && ready[0].id === ui.selected)
            ? el('button', { type: 'button', class: 'cw-edge cw-edge-next', 'data-key': 'edge-next', onclick: ui.nextUnit }, txt('next.3')) : null;
        if (wrap.scrollWidth <= wrap.clientWidth + 2) return edges.replaceChildren(...[next].filter(Boolean));
        const things = [
            ...b.def.goals.map(g => ({ name: g.name, cells: [g.at] })),
            ...B.postsOf(b.def).map(x => ({ name: x.name, cells: [x.at] })),
        ];
        const foes = b.units.filter(u => B.isEnemy(b, u) && u.hp > 0);
        // (Our units with work left come before the enemy: there is no roster to pick them from.)
        const ours = b.units.filter(u => B.isPlayer(b, u) && u.hp > 0 && ui.hasWork(b, u));
        const side = (cells, dir) => cells.filter(([r, c]) => { const x = cellPx(wrap, r, c)[0]; return dir < 0 ? x < L + 6 : x > R - 6; });
        const mark = dir => {
            const t = things.find(x => side(x.cells, dir).length);
            const mine = side(ours.map(u => [u.r, u.c]), dir);
            const far = side(foes.map(u => [u.r, u.c]), dir);
            const name = t ? t.name : mine.length ? txt('mark.7', mine.length) : far.length ? `${foeName()} ${far.length}` : null;
            if (!name) return null;
            const cells = t ? t.cells : mine.length ? mine : far;
            return el('button', {
                type: 'button', class: 'cw-edge ' + (dir < 0 ? 'is-left' : 'is-right'), 'aria-label': txt('mark.8', name),
                onclick: () => frameCells(cells, true),
            }, dir < 0 ? `◀ ${name}` : `${name} ▶`);
        };
        edges.replaceChildren(...[mark(-1), next, mark(1)].filter(Boolean));
    }
})(window.WarScreen);
