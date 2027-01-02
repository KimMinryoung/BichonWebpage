/* Part of the war games' screen (war/ui/game.js): a battle's voices and what is drawn on its board: counters, marks, supply, the replay.
   The parts are one screen cut by subject; they share the object ui
   (window.WarScreen), which holds the state more than one part touches and
   the functions and values one part gives the others. */
(function (ui) {
    'use strict';

    const { txt, D, B, A, U, S, KEY, el, svg, signed, josa, CELL, planeGlyph, unitPicture, $, lessonAck, PHONE, fallAt, FALL_MS, BLOW_MS,
        stillMotion, AIR, airPeaks, announce, markTab, sideOf, holdOf, bubble } = ui;
    Object.assign(ui, { keepVoiceInView, renderBattleVoice, flankSpot, rearOutline, unitCounter, statusMarks, badge, eventArrows, postOpen, postNear, postMark,
        areaMarks, pocketMarks, lessonBox, supplyMarks, wreck, startReplay, skipReplay, replayOn });

    let lessonFor = null;           // battle: the board whose lesson (def.lesson) is being shown
    let blowTimer = null;


    // ── Battle voices ──
    // On the board the units speak: when the battle opens and when its
    // moments come (a line turned, the objective emptied, the wind turned,
    // the reserve sent in, a late turn). Each line plays once a battle,
    // over its speaker (the first of v.unit still standing; a line whose
    // speakers have all fallen or never came is dropped).
    ui.bVoice = { b: null, played: new Set(), queue: [], i: 0, until: null, timer: 0 };

    function battleMoment(b, when) {
        const def = b.def;
        if (when === 'start') return true;
        if (when === 'goal') return def.goals.some(g => { const u = B.unitAt(b, ...g.at); return !u || !B.isEnemy(b, u); });
        if (when === 'flood') return Boolean(def.windTurns) && !B.fordOpen(b);
        if (when === 'reserve') return Boolean(b.reserve);
        if (when.startsWith('turned:')) return Boolean(b.turned[when.slice(7)]);
        if (when.startsWith('turn:')) return b.turn >= Number(when.slice(5));
        if (when.startsWith('feat:')) return Boolean(b.feats && b.feats[when.slice(5)]);
        if (when === 'surrender') return b.captured > 0;
        if (when === 'air') return B.raidsOf(def).some(raid => B.raidOn(b, raid) && B.raidTurns(raid).some(t => b.turn > t)) || (b.wings || []).some(w => w.kind === 'strike' && w.hp < w.maxHp);
        if (when === 'weather') return Boolean(B.weatherOf(b));
        if (when === 'cut') return Boolean(b.pocketed);
        if (when === 'arrive') return Boolean(b.arrived);
        return false;
    }

    const speakerOf = (b, v) => [].concat(v.unit).map(id => B.byId(b, id)).find(u => u && u.hp > 0);

    function battleVoiceName(b, v) {
        const u = speakerOf(b, v);
        // A voice from elsewhere (`via`: a radio from the front's staff) speaks over a unit it is not with.
        return { name: v.who ? v.who[0] : u.name, sub: v.via || (v.who ? u.name : null) };
    }

    function boardInView() {
        const wrap = document.querySelector('#cwBattle .cw-grid-scroll');
        if (!wrap || $('cwBattle').hidden) return;
        const bar = document.querySelector('#cwBattle .cw-battle-actions, #cwBattle .cw-battle-close');
        const r = wrap.getBoundingClientRect();
        const foot = bar ? Math.min(bar.getBoundingClientRect().top, window.innerHeight) : window.innerHeight;
        if (r.top < 0 || r.bottom > foot) window.scrollBy({ top: r.top - 8 });
    }

    // The board scrolled sideways: the bubble is placed again inside the view.
    let voiceFrame = 0;
    function keepVoiceInView() {
        if (voiceFrame) return;
        voiceFrame = window.requestAnimationFrame(() => { voiceFrame = 0; if (ui.s && ui.s.battle) { renderBattleVoice(); ui.edgeMarks(); } });
    }

    function renderBattleVoice() {
        const b = ui.s.battle;
        window.clearTimeout(ui.bVoice.timer);
        if (ui.bVoice.b !== b) ui.bVoice = { b, played: new Set(), queue: [], i: 0, until: null, timer: 0 };
        let urgent = ui.bVoice.i;
        (b.def.voices || []).forEach((v, k) => {
            if (ui.bVoice.played.has(k) || !battleMoment(b, v.when)) return;
            ui.bVoice.played.add(k);
            if (!speakerOf(b, v)) return;
            // A line about units that a choice may keep off the board (v.with: ids that must have taken the field, v.without: that must not).
            const fielded = id => b.units.some(u => u.id === id) || (b.pending || []).some(u => u.id === id);
            if (![].concat(v.with || []).every(fielded) || [].concat(v.without || []).some(fielded)) return;
            // A feat, a surrender or the planes speak at once, ahead of lines still waiting.
            if (v.when === 'surrender' || v.when === 'air' || v.when === 'cut' || v.when === 'arrive' || v.when.startsWith('feat:')) { ui.bVoice.queue.splice(urgent++, 0, v); ui.bVoice.until = null; } else ui.bVoice.queue.push(v);
        });
        const wrap = document.querySelector('#cwBattle .cw-grid-scroll');
        if (!wrap) return;
        let layer = wrap.querySelector('.cw-voices');
        if (!layer) { layer = el('div', { class: 'cw-voices' }); wrap.append(layer); }
        // The battle over, the verdict has the board to itself.
        if (ui.battleEnded) { ui.bVoice.i = ui.bVoice.queue.length; return layer.replaceChildren(); }
        const now = performance.now();
        while (ui.bVoice.until !== null && now >= ui.bVoice.until && ui.bVoice.i < ui.bVoice.queue.length) { ui.bVoice.i++; ui.bVoice.until = null; }
        // Drop a queued line whose speaker fell before it was said.
        while (ui.bVoice.i < ui.bVoice.queue.length && !speakerOf(b, ui.bVoice.queue[ui.bVoice.i])) ui.bVoice.i++;
        if (ui.bVoice.i >= ui.bVoice.queue.length) {
            // The lines over, a board the speakers slid away goes back to the units with work.
            if (ui.gridScroll.pulled) { ui.gridScroll.pulled = false; if (!ui.selected && !ui.replay) ui.frameReds(b); }
            return layer.replaceChildren();
        }
        const v = ui.bVoice.queue[ui.bVoice.i];
        const u = speakerOf(b, v);
        // A new line on a phone opens the board's tab and brings the whole
        // board into sight over the pinned actions, once the screen has
        // settled where the caller sends it.
        if (ui.bVoice.until === null && PHONE.matches) {
            if (ui.battleTab !== 'field' && !ui.battleEnded) { ui.battleTab = 'field'; markTab($('cwBattle'), 'field'); }
            window.requestAnimationFrame(boardInView);
        }
        const board = wrap.querySelector('.cw-grid');
        const scale = board.getBoundingClientRect().width / (b.def.map[0].length * CELL);
        const ax = (u.c * CELL + CELL / 2) * scale, ay = (u.r * CELL + 3) * scale;
        const fresh = ui.bVoice.until === null;
        const { name, sub } = battleVoiceName(b, v);
        const f = v.by && D.factions[v.by];
        if (fresh) {
            ui.bVoice.until = now + holdOf(v);
            announce(`${name}: ${v.text}`);
            // A board wider (or, on a phone, taller) than its frame slides its speaker into view.
            const across = ax < wrap.scrollLeft + 40 || ax > wrap.scrollLeft + wrap.clientWidth - 40;
            const down = ay < wrap.scrollTop + 40 || ay > wrap.scrollTop + wrap.clientHeight - 40;
            if (across || down) { wrap.scrollTo({ left: across ? ax - wrap.clientWidth / 2 : wrap.scrollLeft, top: down ? ay - wrap.clientHeight / 2 : wrap.scrollTop }); ui.gridScroll.pulled = true; }
        }
        const width = Math.min(300, wrap.clientWidth - 24);
        const node = bubble({
            v, fresh, width, name, sub,
            face: v.who ? A.portrait(v.who[1]) : v.face ? A.portrait(v.face) : A.shield(v.by, f),
            side: f ? 'k-' + f.kind : 'is-red', ax, ay, view: wrap, below: false,
            count: `${ui.bVoice.i + 1}/${ui.bVoice.queue.length}`,
            next: () => { ui.bVoice.i++; ui.bVoice.until = null; renderBattleVoice(); },
            skip: () => { ui.bVoice.i = ui.bVoice.queue.length; renderBattleVoice(); },
        });
        layer.replaceChildren(node);
        // No room above the speaker: hang below it instead.
        if (ay - node.offsetHeight - 16 < 0) {
            node.classList.add('is-below');
            node.style.top = `${((u.r + 1) * CELL - 3) * scale}px`;
        }
        ui.bVoice.timer = window.setTimeout(renderBattleVoice, ui.bVoice.until - now + 20);
    }

    // ── Battle ──

    // The battle's enemy by name (the Polish army at Warsaw), else the war's.
    const foeName = () => (ui.s.battle && ui.s.battle.def.enemyName) || U.enemy;
    ui.foeName = foeName;
    const roleNote = (b, u) => ({
        wall: () => txt('wall.1', b.def.lines[u.line].name),
        hold: () => txt('hold.1', josa(U.playerUnits, '을', '를')),
        strike: () => b.def.strikeNote,
        raid: () => b.def.raidNote,
        push: () => b.def.pushNote,
        hunt: () => b.def.huntNote,
        guard: () => txt('guard.1', josa(U.playerUnits, '을', '를')),
        // A field unit (battle.js fieldPlan): what it will do is told by what it is about.
        field: () => (b.def.goals.some(g => g.at[0] === u.r && g.at[1] === u.c) ? txt('field.1')
            : B.cutOff(b, u) ? txt('field.2')
                : u.hp * 2 < u.maxHp ? txt('field.3')
                    : (u.reach || 3) >= 9 ? txt('field.4')
                        : txt('field.5', u.reach === 0 ? 0 : u.reach || 3)),
    }[u.role] || (() => ''))();
    ui.roleNote = roleNote;
    const center = (r, c) => [c * CELL + CELL / 2, r * CELL + CELL / 2];
    ui.center = center;


    // The outline of the ground that turns a line, while it holds.
    // The defence a line's fortification gives while it stands unturned.
    const fortOf = (def, line) => Math.max(0, ...Object.values(def.terrain).filter(t => t.fort === line).map(t => t.def));
    ui.fortOf = fortOf;
    // Where a line's label is written: the rear tile nearest its own place
    // (def.lines[id].label) with no counter on it or on the two to its right.
    function flankSpot(b, line) {
        const [lr, lc] = b.def.lines[line].label;
        const cols = b.def.map[0].length;
        const free = (r, c) => [0, 1, 2].every(k => c + k >= cols || !B.unitAt(b, r, c + k));
        let best = null;
        for (let r = 0; r < b.def.map.length; r++) {
            for (let c = 0; c < cols; c++) {
                if (!B.behind(b, line, r, c) || !free(r, c)) continue;
                const d = Math.abs(r - lr) * 2 + Math.abs(c - Math.floor(lc));
                if (!best || d < best.d) best = { d, at: [r, c + (lc - Math.floor(lc))] };
            }
        }
        return best ? best.at : [lr, lc];
    }
    function rearOutline(b, line) {
        const rows = b.def.map.length, cols = b.def.map[0].length;
        const isRear = (r, c) => r >= 0 && c >= 0 && r < rows && c < cols && B.behind(b, line, r, c);
        let d = '';
        for (let r = 0; r < rows; r++) {
            for (let c = 0; c < cols; c++) {
                if (!isRear(r, c)) continue;
                const x = c * CELL, y = r * CELL;
                if (!isRear(r - 1, c)) d += `M${x} ${y}h${CELL}`;
                if (!isRear(r + 1, c)) d += `M${x} ${y + CELL}h${CELL}`;
                if (!isRear(r, c - 1)) d += `M${x} ${y}v${CELL}`;
                if (!isRear(r, c + 1)) d += `M${x + CELL} ${y}v${CELL}`;
            }
        }
        return svg('path', { d, class: 'cw-flank-zone' });
    }

    // A counter's face, its square already on g: the name; the picture
    // with the attack over the defence in its shield beside it (the defence in the cover's colour
    // on ground that shields it, the alarm's where it is exposed); its
    // strength as cells along the foot, a gap after every five, ten to a
    // row. A foretold blow turns the cells it would take red (gold for a
    // feat's); no number on the counter, the strip says it. Returns
    // show(n): the attacker's own cells a counter-blow would take, in
    // orange, while a target is pointed at.
    // What the events now on the board took from a unit: blows, the blows it drew back, raids, a barrage's fringe, hunger, water.
    const woundOf = (b, u) => b.events.reduce((sum, e) => sum
        + (e.type === 'attack' ? (e.to === u.id ? e.dmg : 0) + (e.from === u.id ? e.counter || 0 : 0)
            : ['air', 'splash', 'starve', 'water'].includes(e.type) && (e.id || e.to) === u.id ? e.dmg || 0 : 0), 0);
    function unitCounter(g, b, u, x, y, lost) {
        const side = B.isPlayer(b, u) && !u.yielded ? 'red' : 'white';
        const guard = B.defenseOf(b, u), ground = guard - u.def;
        // A long name is squeezed to the counter's width.
        g.append(svg('text', Object.assign({ x: x + CELL / 2, y: y + 14, 'text-anchor': 'middle', class: 'cw-unit-tag' }, window.WarDom.textWidth(u.tag, 11) > CELL - 12 ? { textLength: CELL - 12, lengthAdjust: 'spacingAndGlyphs' } : {}), u.tag));
        // The picture a quarter larger than its 22×13 box, scaled about its corner.
        const px = x + 4.5, py = y + 18;
        const pic = unitPicture(u, px, py, side, U.caps);
        pic.setAttribute('transform', `translate(${px} ${py}) scale(1.25) translate(${-px} ${-py})`);
        g.append(pic);
        // Attack bare above; defence below inside a shield, which says which is which (the owner, 2026-12-20).
        const sx = x + CELL - 16.5, sy = y + 25.2;
        g.append(svg('text', { x: sx + 5.5, y: y + 23.6, 'text-anchor': 'middle', class: 'cw-unit-stats' }, String(u.atk)));
        g.append(svg('path', { d: `M${sx} ${sy}h11v5.2q0 3.6-5.5 5.4q-5.5-1.8-5.5-5.4z`, class: 'cw-unit-shield' }));
        const def = svg('text', Object.assign({ x: sx + 5.5, y: sy + 8, 'text-anchor': 'middle', class: 'cw-unit-stats is-guard' }, guard > 9 ? { textLength: 8.5, lengthAdjust: 'spacingAndGlyphs' } : {}));
        def.append(svg('tspan', { class: ground > 0 ? 'is-cover' : ground < 0 ? 'is-exposed' : null }, String(guard)));
        g.append(def);
        const n = Math.max(u.maxHp, u.hp), rows = Math.ceil(n / 10);
        const gap = .9, extra = 1.6, width = CELL - 12, foot = 7;
        const ph = rows === 1 ? 5.5 : (foot - (rows - 1) * .9) / rows;
        const pw = (width - 9 * gap - extra) / 10;
        // Up to ten cells a row stretch to the row's width; a second row keeps the first row's cells.
        const one = rows === 1 ? (width - (n - 1) * gap - (Math.ceil(n / 5) - 1) * extra) / n : pw;
        const cells = [];
        for (let i = 0; i < n; i++) {
            const k = i % 10, row = Math.floor(i / 10);
            const cx = x + 6 + k * (one + gap) + Math.floor(k / 5) * extra;
            const cy = rows === 1 ? y + 36 : y + 35.5 + row * (ph + .9);
            cells.push(svg('rect', { x: cx, y: cy, width: one, height: ph }));
        }
        g.append(...cells);
        // The cells it has just lost (the blows of the turn before this, till the next order) stay marked: the board carries no other trace of them.
        const wound = Math.min(n - u.hp, woundOf(b, u));
        const paint = (k, cls) => cells.forEach((r, i) => r.setAttribute('class', 'cw-unit-cell' + (i >= u.hp + wound ? ' is-gone' : i >= u.hp ? ' is-wound' : i >= u.hp - k ? ' ' + cls : '')));
        paint(lost, 'is-loss');
        return k => paint(k, 'is-counter');
    }

    // A unit's bans as marks on its top left corner, one beside another: a
    // dark square with what is barred in white (an arrow: moving; the
    // attack's triangle: striking) under a red bar.
    const STATUS = {
        move: { name: txt('STATUS.1'), d: 'M3 7.5h8M8 4.5l3 3-3 3' },
        strike: { name: txt('STATUS.2'), d: 'M7.5 3.2l4.3 7.8h-8.6z', solid: true },
    };
    function statusMarks(g, x, y, kinds) {
        kinds.forEach((kind, i) => {
            const k = STATUS[kind], mx = x - 9 + i * 16, my = y - 9;
            const m = svg('g', { class: 'cw-status is-' + kind, transform: `translate(${mx} ${my})` });
            m.append(svg('title', {}, k.name), svg('rect', { width: 15, height: 15 }), svg('path', { d: k.d, class: k.solid ? 'is-solid' : null }), svg('path', { d: 'M2 13L13 2', class: 'cw-status-bar' }));
            g.append(m);
        });
    }

    // What an enemy commander's rule takes or gives at the season's end, in a few words.
    const tollWord = t => (t.food ? `${U.foodWord || txt('tollWord.1')} ${signed(t.food)}` : t.stat ? `${(D.ui.cardStats || {})[t.stat] || t.stat} ${signed(t.by)}` : txt('tollWord.2', U.unit, signed(t.divisions)));
    ui.tollWord = tollWord;

    function badge(x, y, text, cls) {
        // Hangul is about half as wide again as the digits and signs.
        const w = [...text].reduce((a, ch) => a + (/[가-힣]/.test(ch) ? 10.5 : 6.5), 8);
        const g = svg('g', { class: 'cw-badge ' + cls });
        g.append(svg('rect', { x: x - w, y, width: w, height: 15 }), svg('text', { x: x - w / 2, y: y + 11, 'text-anchor': 'middle' }, text));
        return g;
    }

    // Where a blow lands, a burst opens and is gone (ui.HIT_AT into the
    // lunge, over by ui.HIT_MS): on the struck unit's near edge, or over it
    // when the blow came from further off (guns: a wider burst and its smoke).
    function impact(e, x1, y1, x2, y2, len) {
        if (stillMotion() || !fallAt.has(e)) return null;
        const since = performance.now() - fallAt.get(e);
        if (since >= ui.HIT_MS) return null;
        const far = len > CELL * 1.5;
        const back = far ? 0 : (CELL / 2 - 6) / len;
        const cx = x2 - (x2 - x1) * back, cy = y2 - (y2 - y1) * back;
        const R = far ? 19 : 13, spikes = far ? 10 : 8;
        const star = Array.from({ length: spikes * 2 }, (_, i) => {
            const a = Math.PI * i / spikes + (e.dmg || 0), r = i % 2 ? R * 0.45 : R * (0.82 + ((i * 7) % 5) * 0.045);
            return `${(cx + Math.cos(a) * r).toFixed(1)},${(cy + Math.sin(a) * r).toFixed(1)}`;
        }).join(' ');
        const g = svg('g', { class: `cw-impact${far ? ' is-shell' : ''}`, style: `--hit:${Math.round(since) - ui.HIT_AT}ms;transform-origin:${cx}px ${cy}px` });
        if (far) g.append(svg('circle', { cx, cy, r: R + 3, class: 'cw-impact-smoke' }));
        g.append(svg('polygon', { points: star, class: 'cw-impact-flare' }), svg('circle', { cx, cy, r: R * 0.32, class: 'cw-impact-core' }));
        return g;
    }

    // The last turn's blows and marches as arrows on the board.
    function eventArrows(b) {
        const g = svg('g', { class: 'cw-arrows', 'aria-hidden': 'true' });
        // The enemy's turn played back shows each step's arrows, numbers and planes while it is told
        // and takes them away after: what it cost stays on the counters' cells (unitCounter), not as
        // marks piled on the board (the owner, 2026-12-20). Reduced motion plays nothing back, so there they stay.
        const told = (ui.replay && ui.replay.b === b) || ui.replayed === b.events;
        const shown = e => !told || (ui.replayStep && ui.replayStep.has(e));
        for (const e of b.events) {
            if (!shown(e) && e.type !== 'move') continue;
            if (e.type === 'move') {
                const [x1, y1] = center(...e.from), [x2, y2] = center(...e.to);
                g.append(svg('path', { d: `M${x1} ${y1}L${x2} ${y2}`, class: 'cw-trail' + (shown(e) ? '' : ' is-past') }));
            } else if (e.type === 'attack') {
                const a = b.units.find(u => u.id === e.from), d = b.units.find(u => u.id === e.to);
                if (!a || !d) continue;
                if (B.isPlayer(b, a)) {
                    if (!fallAt.has(e)) fallAt.set(e, performance.now());
                    const left = BLOW_MS - (performance.now() - fallAt.get(e));
                    if (left <= 0) continue;
                    clearTimeout(blowTimer);
                    blowTimer = setTimeout(() => { if (ui.s && ui.s.phase === 'battle' && ui.s.battle === b) ui.renderBattle(); }, left + 20);
                }
                const [x1, y1] = center(a.r, a.c), [x2, y2] = center(d.r, d.c);
                const len = Math.hypot(x2 - x1, y2 - y1) || 1;
                const k = 14 / len;
                g.append(svg('path', { d: `M${x1 + (x2 - x1) * k} ${y1 + (y2 - y1) * k}L${x2 - (x2 - x1) * k} ${y2 - (y2 - y1) * k}`, class: `cw-blow is-${sideOf(b, a)}`, 'marker-end': `url(#cwHead-${sideOf(b, a)})` }));
                g.append(badge((x1 + x2) / 2 + 17, (y1 + y2) / 2 - 8, d.hp <= 0 ? txt('eventArrows.1') : `−${e.dmg}`, 'is-' + sideOf(b, a)));
                // The burst where it landed, over the arrow and its number for the moment it lasts.
                const landed = impact(e, x1, y1, x2, y2, len);
                if (landed) g.append(landed);
            } else if (e.type === 'splash' || e.type === 'starve') {
                // A barrage's fringe, a pocket's hunger: what it took, on the unit.
                const d = b.units.find(u => u.id === (e.to || e.id));
                if (d) g.append(badge(d.c * CELL + 40, d.r * CELL - 2, d.hp <= 0 ? txt('eventArrows.2') : `−${e.dmg}`, e.type === 'starve' ? 'is-preview' : 'is-red'));
            } else if (e.type === 'air') {
                // A raid: the plane over the unit it struck, in its side's
                // colours, once the planes flown over the board (air.js) have gone.
                const d = b.units.find(u => u.id === e.id);
                if (!d || AIR.busy(e)) continue;
                const side = e.mine ? 'red' : 'white';
                const plane = planeGlyph(d.c * CELL + 2, d.r * CELL - 14, 30);
                plane.classList.add('is-' + side);
                g.append(plane, badge(d.c * CELL + 40, d.r * CELL - 2, `−${e.dmg}`, 'is-' + side));
            }
        }
        return g;
    }

    // The post the player must hold (def.protect): a dashed frame over
    // whatever stands there and its name at its foot, so a unit on it hides
    // neither. Left empty with an enemy that marches in at the end of this
    // turn, the frame turns to the alarm's blue; with one that gets there
    // the turn after, it is framed in the same blue, still dashed. The road
    // that enemy takes is drawn to the post, with the turn it arrives on.

    // The empty posts the enemy reaches within two of its turns if no more
    // orders are given (battle.js postsAhead plays them on a copy): asked
    // again only after an order. Not during the enemy's turn played back
    // (the units stand where the telling has them).
    const aheadOf = new WeakMap();
    function postsAhead(b) {
        if (b.result || ui.battleEnded || ui.replay) return [];
        const stamp = `${ui.s.log.length}:${b.turn}`;
        const kept = aheadOf.get(b);
        if (kept && kept.stamp === stamp) return kept.list;
        const list = B.postsAhead(b, 2);
        aheadOf.set(b, { stamp, list });
        return list;
    }

    // The post left empty with an enemy able to march in next turn.
    // (def.protect is one post or a list: battle.js postsOf.) Returns the
    // open post, or null.
    function postOpen(b) {
        if (b.result) return null;
        const soon = postsAhead(b).find(a => a.turns === 1);
        if (soon) return soon.post;
        const foes = b.units.filter(u => B.isEnemy(b, u) && u.hp > 0 && B.marching(b, u)).map(u => B.reachable(b, u));
        return B.postsOf(b.def).find(({ at: [r, c] }) => !B.unitAt(b, r, c) && foes.some(reach => reach.some(t => t.r === r && t.c === c))) || null;
    }

    // The empty post an enemy reaches the turn after next, and that enemy:
    // there is still a turn to send a unit there. Null when a post is
    // already open (postOpen's alarm stands alone).
    function postNear(b) {
        if (b.result || postOpen(b)) return null;
        const a = postsAhead(b).find(x => x.turns === 2);
        return a ? { post: a.post, by: B.byId(b, a.by) } : null;
    }

    function postMark(b) {
        const g = svg('g', { class: 'cw-post', 'aria-hidden': 'true' });
        const open = postOpen(b);
        const ahead = postsAhead(b);
        for (const post of B.postsOf(b.def)) {
            const [r, c] = post.at;
            const near = open !== post && ahead.some(a => a.post === post);
            const one = svg('g', { class: open === post ? 'is-open' : near ? 'is-near' : null });
            one.append(svg('rect', { x: c * CELL + 1, y: r * CELL + 1, width: CELL - 2, height: CELL - 2, class: 'cw-post-frame' }));
            // Its name hangs below the frame, unless a unit there would wear it.
            if (!B.unitAt(b, r, c) && !B.unitAt(b, r + 1, c)) one.append(svg('text', { x: c * CELL + CELL / 2, y: (r + 1) * CELL + 4, 'text-anchor': 'middle', class: 'cw-post-name' }, post.name));
            g.append(one);
        }
        // The road of the enemy that gets there: from where it stands, by where its next turn leaves it.
        for (const a of ahead) {
            const pts = a.path.map(([r, c]) => center(r, c));
            if (pts.length < 2) continue;
            // (The head stops at the post's frame, not under the name.)
            const [x1, y1] = pts[pts.length - 2], [x2, y2] = pts[pts.length - 1];
            const len = Math.hypot(x2 - x1, y2 - y1) || 1, k = Math.min(1, (CELL / 2 - 4) / len);
            pts[pts.length - 1] = [x2 - (x2 - x1) * k, y2 - (y2 - y1) * k];
            g.append(svg('path', { d: 'M' + pts.map(p => `${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join('L'), class: 'cw-post-road' + (a.turns === 1 ? ' is-soon' : ''), 'marker-end': 'url(#cwHead-white)' }));
            const [pr, pc] = a.post.at;
            g.append(badge((pc + 1) * CELL - 1, pr * CELL + 1, a.turns === 1 ? txt('postMark.1') : txt('postMark.2'), 'is-white'));
        }
        return g;
    }

    // Supply (battle.js): each side's sources as an arrowhead on the board's
    // edge pointing in, so a pocket's missing road can be read off the board.
    // A board's named ground (def.areas: [{ name, tiles: [[r, c]…], side? }]):
    // a dashed outline round the tiles and the name on its upper edge, so a
    // salient, a pocket or a bridgehead the briefing speaks of can be seen.
    function areaMarks(b) {
        const g = svg('g', { class: 'cw-areas', 'aria-hidden': 'true' });
        for (const area of b.def.areas || []) {
            const has = new Set(area.tiles.map(t => t.join()));
            let d = '';
            for (const [r, c] of area.tiles) {
                const x = c * CELL, y = r * CELL, o = 4;
                if (!has.has([r - 1, c].join())) d += `M${x - o} ${y - o}h${CELL + 2 * o}`;
                if (!has.has([r + 1, c].join())) d += `M${x - o} ${y + CELL + o}h${CELL + 2 * o}`;
                if (!has.has([r, c - 1].join())) d += `M${x - o} ${y - o}v${CELL + 2 * o}`;
                if (!has.has([r, c + 1].join())) d += `M${x + CELL + o} ${y - o}v${CELL + 2 * o}`;
            }
            const top = Math.min(...area.tiles.map(t => t[0]));
            const row = area.tiles.filter(t => t[0] === top).map(t => t[1]);
            const cx = (Math.min(...row) + Math.max(...row) + 1) / 2 * CELL, cy = top * CELL - 4;
            const w = window.WarDom.textWidth(area.name, 10) + 10;
            const one = svg('g', { class: 'cw-area is-' + (area.side === 'player' ? 'red' : 'white') });
            one.append(svg('path', { d, class: 'cw-area-line' }), svg('rect', { x: cx - w / 2, y: cy - 7, width: w, height: 13, class: 'cw-area-tag' }), svg('text', { x: cx, y: cy + 3.5, 'text-anchor': 'middle', class: 'cw-area-name' }, area.name));
            g.append(one);
        }
        return g;
    }

    // A pocket: one line round the enemy units cut off from supply
    // (those standing side by side share it).
    function pocketMarks(b) {
        const g = svg('g', { class: 'cw-pockets', 'aria-hidden': 'true' });
        if (!b.def.supply) return g;
        const has = new Set(b.units.filter(u => u.hp > 0 && B.isEnemy(b, u) && B.cutOff(b, u)).map(u => u.r + ',' + u.c));
        let d = '';
        const o = 1.5;
        for (const k of has) {
            const [r, c] = k.split(',').map(Number);
            const x = c * CELL, y = r * CELL;
            if (!has.has((r - 1) + ',' + c)) d += `M${x} ${y + o}h${CELL}`;
            if (!has.has((r + 1) + ',' + c)) d += `M${x} ${y + CELL - o}h${CELL}`;
            if (!has.has(r + ',' + (c - 1))) d += `M${x + o} ${y}v${CELL}`;
            if (!has.has(r + ',' + (c + 1))) d += `M${x + CELL - o} ${y}v${CELL}`;
        }
        if (d) g.append(svg('path', { d, class: 'cw-pocket-line' }));
        return g;
    }

    // A board's lesson (def.lesson: { supply, close, closed }): three
    // steps over the board, each moving on with what the player does. Shown
    // once to a browser (kept there, not in the save).
    const lessonKey = def => `${KEY}-lesson-${def.id}`;
    let lessonOpen = null;      // the battle guide's step a phone has opened in full
    function lessonBox(b) {
        if (ui.battleEnded) return null;
        if (lessonFor !== b) {
            lessonFor = b; lessonAck.clear();
            // The board's own lesson (def.lesson) once a browser, and before
            // it the basics of any board (a march, where it must end, a
            // blow and its sum, the turn) on the first battle a browser plays.
            let own = Boolean(b.def.lesson), basics = true;
            try { own = own && !localStorage.getItem(lessonKey(b.def)); basics = !localStorage.getItem(KEY + '-basics'); } catch (_) { basics = false; }
            ui.lessonParts = { own, basics };
            if (!own && !basics) lessonAck.add('off'); else if (own && b.def.lesson.supply) ui.supplyShown = true;
        }
        if (lessonAck.has('off')) return null;
        const L = ui.lessonParts.own ? b.def.lesson : {};
        const done = () => {
            lessonAck.add('off');
            try { if (ui.lessonParts.own) localStorage.setItem(lessonKey(b.def), 'done'); if (ui.lessonParts.basics) localStorage.setItem(KEY + '-basics', 'done'); } catch (_) { /* shown again next time */ }
            ui.renderBattle();
        };
        const closed = Boolean(b.pocketed);
        const flew = kind => !(b.wings || []).some(w => w.kind === kind) || (b.wings || []).some(w => w.kind === kind && w.hp < w.maxHp);
        const marched = b.turn > 1 || b.units.some(u => B.isPlayer(b, u) && (u.moved || u.acted));
        const struck = b.turn > 1 || b.units.some(u => B.isEnemy(b, u) && u.hp < u.maxHp);
        const steps = [].concat(
            ui.lessonParts.basics ? [
                { id: 'b-march', text: txt('steps.6', josa(U.playerUnits, '을', '를')), ack: true, done: marched },
                { id: 'b-halt', text: txt('steps.7', foeName()), ack: true, done: struck },
                { id: 'b-strike', text: (PHONE.matches ? txt('steps.8') : txt('steps.9')) + txt('steps.10'), ack: true, done: struck },
                { id: 'b-turn', text: txt('steps.11'), ack: true, done: b.turn > 1 },
            ] : [],
            L.supply ? [
                { id: 'supply', text: L.supply, ack: true, done: closed },
                { id: 'close', text: L.close, done: closed },
                { id: 'closed', text: L.closed, ack: true },
            ] : [],
            L.air ? [
                { id: 'sky', text: L.air.sky, ack: true, done: (b.wings || []).some(w => w.hp < w.maxHp) },
                { id: 'cover', text: L.air.cover, done: flew('fighter') },
                { id: 'strike', text: L.air.strike, done: flew('strike') },
                { id: 'flown', text: L.air.flown, ack: true },
            ] : []);
        steps[steps.length - 1].last = true;
        const i = steps.findIndex(x => !(x.done || x.ack && lessonAck.has(x.id)));
        if (i < 0) { done(); return null; }
        const step = steps[i];
        // One slim row over the board: the step, its line, 「다음」 and ×.
        // A phone cuts the line to one row; pressed, it shows in full.
        const shut = PHONE.matches && lessonOpen !== step.id;
        return el('aside', { class: 'cw-lesson' + (shut ? ' is-shut' : ''), 'aria-label': txt('lessonBox.1'), 'data-pane': 'field' },
            shut ? el('button', { type: 'button', class: 'cw-lesson-line', 'aria-expanded': 'false', onclick: () => { lessonOpen = step.id; ui.renderBattle(); } }, el('span', { class: 'cw-lesson-step' }, txt('lessonBox.2', i + 1, steps.length)), step.text)
                : el('p', {}, el('span', { class: 'cw-lesson-step' }, txt('lessonBox.3', i + 1, steps.length)), step.text),
            step.ack ? el('button', { type: 'button', class: 'cw-lesson-next', onclick: () => { if (step.last) return done(); lessonAck.add(step.id); ui.renderBattle(); } }, step.last ? txt('lessonBox.4') : txt('lessonBox.5')) : null,
            el('button', { type: 'button', class: 'cw-lesson-close', 'aria-label': txt('lessonBox.6'), title: txt('lessonBox.7'), onclick: done }, '×'));
    }

    // Faint by default; the roads stand out, with the tiles that shut them,
    // while 「보급선」 is on (supplyShown), and a picked unit's own road always.
    function supplyMarks(b, picked) {
        const g = svg('g', { class: 'cw-supply', 'aria-hidden': 'true' });
        const sup = b.def.supply;
        if (!sup) return g;
        const rows = b.def.map.length, cols = b.def.map[0].length;
        // The roads themselves: every unit's way back to its source, the
        // shared stretches drawn once, the enemy's under the player's.
        // Each road as a soft ribbon with short strokes travelling along it
        // from the base to the unit (the path runs unit → base, the strokes
        // the other way).
        const ribbon = (d, cls, bold) => {
            // (A pale rim under the travelling strokes: a dark road reads on forest and grey ground too. 2026-12-04, the owner.)
            g.append(svg('path', { d, class: `cw-supply-road cw-supply-bed ${cls}${bold ? ' is-bold' : ''}` }), svg('path', { d, class: `cw-supply-road cw-supply-flow cw-supply-rim${bold ? ' is-bold' : ''}` }), svg('path', { d, class: `cw-supply-road cw-supply-flow ${cls}${bold ? ' is-bold' : ''}` }));
        };
        for (const [is, cls] of [[B.isEnemy, 'is-white'], [B.isPlayer, 'is-red']]) {
            const seen = new Set();
            let d = '';
            for (const u of b.units.filter(x => x.hp > 0 && is(b, x))) {
                const road = B.supplyRoad(b, u);
                let open = false;
                for (let i = 0; road && i + 1 < road.length; i++) {
                    const k = road[i].join() + '>' + road[i + 1].join();
                    if (seen.has(k)) break;
                    seen.add(k);
                    const [x1, y1] = center(...road[i]), [x2, y2] = center(...road[i + 1]);
                    d += open ? `L${x2} ${y2}` : `M${x1} ${y1}L${x2} ${y2}`;
                    open = true;
                }
            }
            if (d) ribbon(d, cls, ui.supplyShown);
        }
        const own = picked && B.supplyRoad(b, picked);
        if (own && own.length > 1) ribbon('M' + own.map(t => center(...t).join(' ')).join('L'), B.isPlayer(b, picked) ? 'is-red' : 'is-white', true);
        // Ground shut to supply: a unit shuts its own tile and the four
        // beside it. What the player's units shut to the enemy shows always
        // (the wall being built), what the enemy shuts while 「보급선」 is on.
        for (let r = 0; r < rows; r++) {
            for (let c = 0; c < cols; c++) {
                if (B.terrain(b, r, c).cost >= 99) continue;
                for (const [side, cls] of [[b.sides.enemy, 'is-red'], [b.sides.player, 'is-white']]) {
                    if (cls === 'is-white' && !ui.supplyShown) continue;
                    if (!sup[side === b.sides.player ? 'player' : 'enemy'] || !B.supplyShut(b, side, r, c)) continue;
                    // Unless 「보급선」 is on, only where that side's supply comes up against it.
                    const reach = B.supplyMap(b)[side];
                    if (!ui.supplyShown && !(reach && reach.has(r * 100 + c))) continue;
                    const x = c * CELL, y = r * CELL;
                    g.append(svg('path', { d: `M${x + 4} ${y + 16}L${x + 16} ${y + 4}M${x + 4} ${y + 30}L${x + 30} ${y + 4}M${x + 4} ${y + 44}L${x + 44} ${y + 4}M${x + 18} ${y + 44}L${x + 44} ${y + 18}M${x + 32} ${y + 44}L${x + 44} ${y + 32}`, class: 'cw-supply-shut ' + cls }));
                }
            }
        }
        // The bases: a tag 「보급」 in the side's colour on the board's edge.
        for (const [side, cls] of [['player', 'is-red'], ['enemy', 'is-white']]) {
            for (const [r, c] of sup[side] || []) {
                const [cx, cy] = center(r, c);
                const edge = [[c, -1, 0], [cols - 1 - c, 1, 0], [r, 0, -1], [rows - 1 - r, 0, 1]].sort((a, z) => a[0] - z[0])[0];
                const [, dx, dy] = edge;
                const tx = cx + dx * (CELL / 2 - 14), ty = cy + dy * (CELL / 2 - 8);
                const tag = svg('g', { class: 'cw-supply-base ' + cls });
                tag.append(svg('rect', { x: tx - 13, y: ty - 6.5, width: 26, height: 13 }), svg('text', { x: tx, y: ty + 3.5, 'text-anchor': 'middle' }, txt('supplyMarks.1')));
                g.append(tag);
            }
        }
        return g;
    }

    // A unit destroyed by the last order or the last White turn: its box
    // flashes, is slashed across, buckles and falls apart, leaving a burnt
    // cross on its tile until the next order. The breaking plays once.
    // Four corner brackets just inside a tile.
    const corners = (x, y, k = 9) => [[1, 1, 1, 1], [CELL - 1, 1, -1, 1], [1, CELL - 1, 1, -1], [CELL - 1, CELL - 1, -1, -1]]
        .map(([cx, cy, dx, dy]) => `M${x + cx} ${y + cy + dy * k}V${y + cy}H${x + cx + dx * k}`).join('');
    ui.corners = corners;

    function wreck(u, e) {
        const x = u.c * CELL, y = u.r * CELL;
        if (!fallAt.has(e)) fallAt.set(e, performance.now());
        const since = performance.now() - fallAt.get(e);
        const g = svg('g', { class: `cw-wreck is-${sideOf(ui.s.battle, u)}${since < FALL_MS ? ' is-falling' : ''}`, 'aria-hidden': 'true', style: `--since:${Math.round(since)}ms` });
        // What stays where it fell: a small cross in its side's colour.
        g.append(svg('path', { d: `M${x + 19} ${y + 19}l10 10M${x + 29} ${y + 19}l-10 10`, class: 'cw-wreck-scar' }));
        const body = svg('g', { class: 'cw-wreck-body' });
        body.append(svg('rect', { x: x + 4, y: y + 4, width: CELL - 8, height: CELL - 8 }));
        body.append(svg('text', { x: x + CELL / 2, y: y + 15, 'text-anchor': 'middle', class: 'cw-unit-tag' }, u.tag));
        g.append(body);
        g.append(svg('path', { d: `M${x + 6} ${y + 40}L${x + 42} ${y + 8}`, class: 'cw-wreck-slash' }));
        g.append(svg('path', { d: `M${x + 6} ${y + 26}L${x + 30} ${y + 4}`, class: 'cw-wreck-slash is-second' }));
        g.append(svg('text', { x: x + CELL / 2, y: y + 4, 'text-anchor': 'middle', class: 'cw-wreck-word' }, txt('wreck.1')));
        return g;
    }

    // The enemy's turn played back (screen only; the rules have already
    // moved): the board is drawn as it stood when the turn was sent, then
    // one enemy unit's march and blow at a time, with what the turn's end
    // brings (raids, hunger, arrivals), until it stands as it truly does.
    // A press anywhere on the battle skips to the end; reduced motion
    // plays nothing.
    ui.replay = null;
    function startReplay(b, snap) {
        const events = b.events.slice();
        const cuts = [];
        events.forEach((e, i) => {
            const next = events[i + 1];
            if (!next) { cuts.push(i + 1); return; }
            // A march and the blow it ends in are one step, with what the blow fells.
            if (e.type === 'move' && next.type === 'attack' && next.from === e.id) return;
            if (['fall', 'splash', 'wear'].includes(next.type)) return;
            // One raid's planes over all the units it strikes are one step.
            if (e.type === 'air' && next.type === 'air' && !e.wing && !next.wing && Boolean(e.mine) === Boolean(next.mine)) return;
            if (['move', 'attack', 'air', 'air-off', 'arrive', 'fall', 'splash', 'wear', 'starve', 'water'].includes(e.type)) cuts.push(i + 1);
        });
        if (cuts.length < 2 || stillMotion()) return;
        // (ui.replayed: the turn that was played back; ui.replayStep: the step being told, kept a moment after the last.)
        ui.replayed = b.events;
        ui.replayStep = new Set();
        ui.replay = { b, snap, events, cuts, i: 0, ms: Math.max(140, Math.min(420, Math.round(4200 / cuts.length))) };
        const tick = () => {
            if (!ui.replay || ui.replay.b !== ui.s.battle || ui.s.phase !== 'battle') { ui.replay = null; return; }
            ui.replay.i++;
            const step = ui.replay.events.slice(ui.replay.i > 1 ? ui.replay.cuts[ui.replay.i - 2] : 0, ui.replay.cuts[ui.replay.i - 1]);
            S.battle(ui.replay.b, step, { step: 110, peaks: airPeaks() });
            ui.replayStep = new Set(step);
            if (ui.replay.i >= ui.replay.cuts.length) {
                ui.replay = null;
                // The last step's marks stand a moment, then go like the others.
                const last = ui.replayStep;
                window.setTimeout(() => { if (ui.replayStep === last) { ui.replayStep = null; if (ui.s && ui.s.phase === 'battle') ui.renderBattle(); } }, step.some(e => AIR.TYPES.includes(e.type)) ? 1700 : 1100);
            }
            ui.renderBattle();
            // Planes take their time over the board before the next march.
            if (ui.replay) ui.replay.timer = window.setTimeout(tick, step.some(e => AIR.TYPES.includes(e.type)) ? Math.max(ui.replay.ms, 1500) : ui.replay.ms);
        };
        ui.replay.timer = window.setTimeout(tick, ui.replay.ms);
    }
    function skipReplay() {
        if (!ui.replay) return false;
        window.clearTimeout(ui.replay.timer);
        AIR.finish(ui.replay.events);
        ui.replay = null;
        ui.replayStep = null;
        ui.renderBattle();
        return true;
    }
    // Puts the board back to where the playback stands; returns what undoes it.
    function replayOn() {
        const b = ui.s.battle;
        if (!ui.replay || ui.replay.b !== b) { ui.replay = null; return null; }
        const upto = ui.replay.i ? ui.replay.cuts[ui.replay.i - 1] : 0;
        const real = b.units.map(u => [u, u.r, u.c, u.hp]);
        const events = b.events;
        const at = id => b.units.find(u => u.id === id);
        for (const u of b.units) {
            const was = ui.replay.snap.get(u.id);
            if (was) { u.r = was.r; u.c = was.c; u.hp = was.hp; } else u.hp = 0;
        }
        for (const e of ui.replay.events.slice(0, upto)) {
            const u = at(e.id || e.to);
            if (e.type === 'move' && u) { u.r = e.to[0]; u.c = e.to[1]; }
            else if (e.type === 'attack') {
                const a = at(e.from);
                if (u) u.hp = Math.max(0, u.hp - e.dmg);
                if (a && e.counter) a.hp = Math.max(0, a.hp - e.counter);
            } else if (['air', 'starve', 'water', 'splash'].includes(e.type) && u) u.hp = Math.max(0, u.hp - e.dmg);
            else if (e.type === 'fall' && u) u.hp = 0;
            else if (e.type === 'arrive' && u) { const now = real.find(x => x[0] === u); u.r = now[1]; u.c = now[2]; u.hp = now[3]; }
        }
        b.events = ui.replay.events.slice(0, upto);
        return () => { for (const [u, r, c, hp] of real) { u.r = r; u.c = c; u.hp = hp; } b.events = events; };
    }
})(window.WarScreen);
