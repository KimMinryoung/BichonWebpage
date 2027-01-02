/* Part of the war games' screen (war/ui/game.js): the war's outcome, and the screen's keys and start.
   The parts are one screen cut by subject; they share the object ui
   (window.WarScreen), which holds the state more than one part touches and
   the functions and values one part gives the others. */
(function (ui) {
    'use strict';

    const { txt, W, josa, D, G, U, S, el, svg, link, signed, $, figure, witness, glossed, announce, report, save, act, trendMark, startGame, initSetup,
        render, unveil, renderControlPhase, meter, go, planKey, medalOf, medalIcon, missingSteps, foughtText, meritsOf, meritStars,
        battleFeats, answeredIn, skipReplay, help, nextUnit, showBest, cancel, endTurn } = ui;
    Object.assign(ui, { retryBattle, retrySeason, renderOutcome, keptBack });

    // The divisions the plan that lost the war had kept back (0 when it
    // cannot be planned again).
    function keptBack(lost) {
        const plan = G.canRetrySeason(lost) ? G.retrySeason(lost) : null;
        return plan ? G.free(plan) : 0;
    }

    // ── Outcome ──

    // The lost battle fought again from its first turn (the save cut back).
    function retryBattle(from) {
        const state = G.retryBattle(from);
        if (!state) return;
        startGame(state, true);
        report.retried();
        save();
        $('cwBattle').scrollIntoView({ block: 'start' });
        announce(txt('retryBattle.1', state.battle.def.title));
    }

    // The season that lost the war planned again (the save cut back to
    // before its sending), its plan as it was left.
    function retrySeason(from) {
        const state = G.retrySeason(from);
        if (!state) return;
        startGame(state, true);
        ui.campTab = 'ops';
        ui.tabTurn = state.turn;
        report.retried();
        save();
        render();
        announce(txt('retrySeason.1', G.turnData(state).date));
    }

    function renderOutcome() {
        const o = ui.s.outcome;
        const endGlossed = new Set();
        const items = [el('p', { class: 'games-kicker' }, (D.scoring[o.kind] && D.scoring[o.kind].kicker) || (o.kind === 'won' ? txt('items.11') : o.stars ? txt('items.12') : txt('items.13'))), el('h2', { id: 'cwOutcomeTitle' }, o.title), el('p', {}, o.text), defeatCause()];
        if (o.stars) {
            items.push(el('ul', { class: 'cw-stars' }, ...o.stars.map(st => el('li', { class: st.got ? 'is-got' : '' }, (st.got ? '★ ' : '☆ ') + st.label))));
            items.push(el('p', {}, txt('renderOutcome.1', signed(o.diff))));
            if (U.medal) items.push(el('p', { class: 'cw-medal-tally' }, medalIcon(), txt('renderOutcome.2', U.medal.name, ui.s.records.filter(medalOf).length), el('small', {}, txt('renderOutcome.3', ui.s.records.length, U.medal.rule))));
            if (o.kind === 'won' || o.kind === 'stalled') items.push(el('div', { class: 'cw-history' }, el('p', { class: 'games-kicker' }, txt('renderOutcome.4')), el('p', {}, ...glossed(ui.s.battle.def.history, endGlossed))));
            if (D.epilogue.scene) items.push(el('div', { class: 'cw-scene cw-epilogue-scene' }, figure(D.epilogue.scene.picture, 'cw-scene-photo'), D.epilogue.scene.witness ? witness(D.epilogue.scene.witness, endGlossed) : null));
            items.push(el('div', { class: 'cw-history' }, el('p', { class: 'games-kicker' }, D.epilogue.title),
                el('p', {}, ...glossed(D.epilogue.texts.find(x => G.when(ui.s, x.when)).text, endGlossed)),
                D.epilogue.also ? el('p', {}, ...glossed(D.epilogue.also, endGlossed)) : null,
                el('p', { class: 'cw-links' }, ...D.epilogue.links.map(link))));
        }
        // A war lost on the way offers its battle or its season again,
        // right under the verdict; a new war is begun from the game's
        // opening screen, where the ending leads back to.
        // The plan comes first (2026-12-31, the owner: a visitor fought the
        // lost battle four times over with a plan that had sent nothing),
        // and the note says how many divisions that plan kept back.
        const actions = [];
        const replan = G.canRetrySeason(ui.s);
        if (replan) actions.push(el('button', { type: 'button', class: 'cw-primary', 'data-key': 'replan', onclick: () => retrySeason(ui.s) }, txt('renderOutcome.6', D.turns[ui.s.turn].date)));
        if (G.canRetryBattle(ui.s)) actions.push(el('button', { type: 'button', class: replan ? '' : 'cw-primary', 'data-key': 'retry', onclick: () => retryBattle(ui.s) }, txt('renderOutcome.5', ui.s.battle.def.title)));
        actions.push(el('button', { type: 'button', class: G.canRetryBattle(ui.s) || replan ? '' : 'cw-primary', 'data-key': 'menu', onclick: () => { location.href = `/games/${D.id}/`; } }, txt('renderOutcome.7')));
        const kept = replan ? ui.keptBack(ui.s) : 0;
        if (replan) items.push(el('p', { class: 'cw-note' }, kept ? el('strong', {}, txt('renderOutcome.9', josa(U.unit, '이', '가'), kept)) : null, txt('renderOutcome.8', U.unit)));
        if (!o.stars) items.push(el('div', { class: 'cw-outcome-actions' }, ...actions));
        items.push(...retrospect());
        if (o.stars) items.push(...actions);
        $('cwOutcome').replaceChildren(...items);
    }

    // A war lost at a front's last city says which front and why, in the
    // plan's own words (2026-12-06, the owner: the verdict alone left a
    // visitor retrying the battle when the front had no divisions): the
    // front, its divisions, its strength against the pressure, and the
    // season's battle when it was won elsewhere.
    function defeatCause() {
        if (ui.s.outcome.stars) return null;
        const id = D.frontOrder.find(x => D.fronts[x].defeat && ui.s.lines[x] <= D.fronts[x].defeat.at);
        const r = ui.s.records[ui.s.records.length - 1];
        const f = id && r && r.fronts[id];
        if (!f) return null;
        const def = D.turns[r.turn].battle && D.battles[D.turns[r.turn].battle];
        const won = def && def.front !== id && ui.s.battles[def.id] && ui.s.battles[def.id].result === 'won';
        return el('p', { class: 'cw-defeat-cause' },
            el('strong', {}, txt('defeatCause.1', josa(D.fronts[id].name, '이', '가'))),
            txt('defeatCause.2', U.unit, f.divisions, W.strength, f.strength < 0 ? `−${-f.strength}` : f.strength, W.pressure, f.pressure),
            won ? txt('defeatCause.3', josa(def.title, '은', '는')) : null);
    }

    // The war looked back on: each season's lines against history (opening
    // on its fronts), the forks taken and left, the battles, and how the
    // countryside, the workers and the party held up.
    function retrospect() {
        if (!ui.s.records.length) return [];
        const vs = r => Object.values(r.fronts).reduce((a, f) => a + f.after - f.history, 0);
        const most = Math.max(1, ...ui.s.records.map(r => Math.abs(vs(r))));
        const seasons = el('ol', { class: 'cw-seasons' }, ...ui.s.records.map(r => {
            const t = D.turns[r.turn];
            const d = vs(r);
            const tone = d < 0 ? 'is-behind' : d > 0 ? 'is-ahead' : 'is-even';
            const width = `${(Math.abs(d) / most * 50).toFixed(1)}%`;
            return el('li', {}, el('details', {},
                el('summary', {},
                    el('span', { class: 'cw-season-name' }, t.date, el('small', {}, t.title)),
                    el('span', { class: 'cw-season-bar', 'aria-hidden': 'true' },
                        el('i', { class: tone, style: d < 0 ? `right:50%;width:${width}` : `left:50%;width:${d ? width : '2px'}` })),
                    el('span', { class: 'cw-season-value ' + tone }, medalOf(r) ? medalIcon() : null, d ? txt('seasons.1', signed(d)) : txt('seasons.2'))),
                el('div', { class: 'cw-season-fronts' }, ...Object.entries(r.fronts).map(([id, f]) =>
                    el('article', { class: 'cw-front is-result' },
                        el('header', {}, el('h4', {}, D.fronts[id].name, trendMark(f.after - f.history))),
                        meter(id, f, f.before, r.turn, r.choice, txt('seasons.3')))))));
        }));
        const forks = el('table', { class: 'cw-forks' },
            el('thead', {}, el('tr', {}, el('th', { scope: 'col' }, txt('forks.1')), el('th', { scope: 'col' }, txt('forks.2')), el('th', { scope: 'col' }, txt('forks.3')), el('th', { scope: 'col' }, txt('forks.4')))),
            el('tbody', {}, ...ui.s.records.flatMap(r => {
                // The season's fork, then its incident if it had one.
                const incs = answeredIn(D.turns[r.turn], r);
                const forks = [[D.turns[r.turn].choice, r.choice]].concat(incs);
                return forks.map(([c, picked]) => {
                    const mine = c.options.find(o => o.id === picked);
                    const theirs = c.options.find(o => o.id === c.history);
                    const same = mine === theirs;
                    return el('tr', { class: (same ? 'is-same' : '') + (c !== D.turns[r.turn].choice ? ' is-incident' : '') },
                        el('td', { 'data-label': txt('forks.5') }, D.turns[r.turn].date),
                        el('th', { scope: 'row', 'data-label': c !== D.turns[r.turn].choice ? txt('forks.6') : txt('forks.7') }, c !== D.turns[r.turn].choice ? el('small', { class: 'cw-fork-kind' }, txt('forks.8')) : null, c.title, el('span', { class: 'cw-links' }, ...c.links.map(link))),
                        el('td', { 'data-label': txt('forks.9') }, el('strong', {}, mine.label), el('small', {}, mine.effect)),
                        el('td', { 'data-label': txt('forks.10') }, same ? el('span', { class: 'cw-same' }, txt('forks.11')) : el('strong', {}, theirs.label), same ? null : el('small', {}, theirs.effect)));
                });
            })));
        const battles = Object.values(D.battles).filter(def => ui.s.battles[def.id]).map(def => {
            const r = ui.s.battles[def.id];
            const turned = r.turned.map(id => def.lines[id].name);
            const merits = meritsOf(def, null, r);
            return el('li', {}, merits.length ? el('span', { class: 'cw-merit-stars', title: merits.map(m => `${m.got ? '★' : '☆'} ${m.label}`).join(' · ') }, meritStars(merits), ' ') : null,
                el('strong', {}, def.title), ' · ', foughtText(r),
                turned.length ? txt('battles.1', turned.join(', ')) : '', battleFeats(def, r));
        });
        const support = U.hud
            .map(h => supportChart(h.label, [D.economy.stats[h.stat].start].concat(ui.s.records.map(r => r.stats[h.stat])), h.chart, h.chartNote));
        return [
            el('h3', { class: 'cw-retro-title' }, txt('retrospect.1')),
            el('p', { class: 'cw-note' }, txt('retrospect.2')),
            seasons,
            el('h3', { class: 'cw-retro-title' }, txt('retrospect.3')),
            el('div', { class: 'cw-forks-wrap' }, forks),
            battles.length ? el('h3', { class: 'cw-retro-title' }, txt('retrospect.4')) : null,
            battles.length ? el('ul', { class: 'cw-battle-results' }, ...battles) : null,
            el('h3', { class: 'cw-retro-title' }, txt('retrospect.5')),
            el('div', { class: 'cw-support' }, ...support),
        ].filter(Boolean);
    }

    // One value across the seasons (0–100, the start first) as a line, with
    // a dashed mark at the threshold that matters, and every point named for
    // the pointer and the screen reader.
    function supportChart(label, values, mark, note) {
        const W = 240, H = 92, L = 22, R = 8, T = 8, Bm = 18;
        const x = i => L + i * (W - L - R) / (values.length - 1);
        const y = v => T + (100 - v) / 100 * (H - T - Bm);
        const node = svg('svg', { viewBox: `0 0 ${W} ${H}`, class: 'cw-spark', role: 'img', 'aria-label': `${label}: ${values.join(', ')}` });
        for (const v of [0, 50, 100]) {
            node.append(svg('line', { x1: L, x2: W - R, y1: y(v), y2: y(v), class: 'cw-spark-grid' }));
            node.append(svg('text', { x: L - 4, y: y(v) + 3, 'text-anchor': 'end', class: 'cw-spark-axis' }, String(v)));
        }
        if (mark !== null) node.append(svg('line', { x1: L, x2: W - R, y1: y(mark), y2: y(mark), class: 'cw-spark-mark' }));
        node.append(svg('polyline', { points: values.map((v, i) => `${x(i)},${y(v)}`).join(' '), class: 'cw-spark-line' }));
        values.forEach((v, i) => {
            const dot = svg('circle', { cx: x(i), cy: y(v), r: 3.5, class: 'cw-spark-dot' + (mark !== null && v < mark ? ' is-low' : '') });
            dot.append(svg('title', {}, `${i ? D.turns[ui.s.records[i - 1].turn].date + txt('supportChart.1') : txt('supportChart.2')}: ${v}`));
            node.append(dot);
        });
        node.append(svg('text', { x: L, y: H - 4, class: 'cw-spark-axis' }, '1918'));
        node.append(svg('text', { x: W - R, y: H - 4, 'text-anchor': 'end', class: 'cw-spark-axis' }, D.turns[ui.s.records[values.length - 2].turn].date.slice(0, 5)));
        const last = values[values.length - 1];
        return el('figure', {}, el('figcaption', {}, label, ' ', el('strong', {}, String(last)), mark !== null ? el('small', {}, ` · ${note || txt('supportChart.3', mark)}`) : null), node);
    }

    // Battle keys: N picks the next unit to act, E ends the turn, Esc lets
    // the picked unit go or takes the last order back.
    document.addEventListener('keydown', e => {
        if (!ui.s || ui.s.phase !== 'battle' || ui.battleEnded || $('cwBattle').hidden || e.altKey || e.ctrlKey || e.metaKey || (help && help.open)) return;
        if (e.target.closest && e.target.closest('input, textarea, select, summary')) return;
        if (e.key === 'Escape') { e.preventDefault(); cancel(); }
        else if (e.code === 'KeyN') { e.preventDefault(); nextUnit(); }
        else if (e.code === 'KeyE') { e.preventDefault(); endTurn(); }
    });

    // A right click on the board (or a speech bubble over it) cancels as Esc does.
    // A finger held on a target to read the blow is not a right click: a
    // long press on a phone sends one, and it must not take an order back.
    let lastPointer = 'mouse';
    $('cwBattle').addEventListener('pointerdown', e => { lastPointer = e.pointerType; }, true);
    // A press or a key while the enemy's turn plays back skips to its end and does nothing else.
    $('cwBattle').addEventListener('click', e => { if (ui.replay) { e.stopPropagation(); e.preventDefault(); skipReplay(); } }, true);
    // A press on the board (through a bubble too, which lets it pass) ends the lines being said: the player has moved on.
    $('cwBattle').addEventListener('click', e => {
        if (ui.replay || !ui.s || !ui.s.battle || !e.target.closest('.cw-grid') || ui.bVoice.b !== ui.s.battle || ui.bVoice.i >= ui.bVoice.queue.length) return;
        ui.bVoice.i = ui.bVoice.queue.length; ui.bVoice.until = null;
        const layer = document.querySelector('#cwBattle .cw-voices');
        if (layer) layer.replaceChildren();
    }, true);
    document.addEventListener('keydown', e => { if (ui.replay && !(help && help.open) && !e.metaKey && !e.ctrlKey && e.key !== 'Tab') { e.stopPropagation(); e.preventDefault(); skipReplay(); } }, true);
    $('cwBattle').addEventListener('contextmenu', e => {
        if (!ui.s || ui.s.phase !== 'battle' || ui.battleEnded || !e.target.closest('.cw-grid-scroll')) return;
        e.preventDefault();
        if (lastPointer !== 'touch') cancel();
    });

    $('cwSettle').addEventListener('click', () => {
        const missing = missingSteps();
        if (missing.length) {
            const text = txt('text.14', window.WarDom.joined(missing.map(([label]) => label), txt('text.15')));
            go(missing[0][1]);
            $('cwCommand').prepend(el('p', { class: 'cw-settle-alert', role: 'alert' }, text));
            // The red line says it: the grey note by the button would say it again.
            $('cwCommandNote').textContent = '';
            return;
        }
        // A plan that loses the war, or keeps back divisions a front would
        // do better with, asks once more (the battle's turn end does the same for the war).
        const warning = ui.armed && ui.armed.key === planKey() ? null : ui.sendWarning();
        if (warning) {
            ui.armed = Object.assign({ key: planKey() }, warning);
            ui.picked = warning.front;
            render();
            go('cwFronts');
            return;
        }
        ui.armed = null;
        const t = G.turnData(ui.s);
        if (!act('settle')) return;
        if (ui.s.phase === 'battle' && !ui.s.battle.def.final) {
            S.play('battle', 350);
            render();
            $('cwBattle').scrollIntoView({ block: 'start' });
            announce(ui.s.battle.def.title);
            return;
        }
        if (ui.s.phase === 'done') {
            // The war ended at the table, with no battle's verdict before it.
            S.play(ui.s.outcome.kind === 'won' ? 'end.won' : 'end.lost', 350);
            render();
            $('cwOutcome').scrollIntoView({ block: 'start' });
            announce(ui.s.outcome.title);
            return;
        }
        unveil();
        announce(txt('top.7', t.date));
    });
    $('cwHistoryToggle').addEventListener('click', () => { ui.historyMap = !ui.historyMap; renderControlPhase(); });

    initSetup();
    // The page came with a loading placeholder in place of the intro (the
    // war's .ejs): now the save is read, the intro shows only when no game
    // opened (a save's 이어하기 already on it), never before.
    if ($('cwLoading')) $('cwLoading').remove();
    if (!ui.s) $('cwSetup').hidden = false;
    showBest();
})(window.WarScreen);
