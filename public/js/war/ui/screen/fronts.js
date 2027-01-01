/* Part of the war games' screen (war/ui/game.js): the fronts of a season being planned: strength, musters, commissars and seats.
   The parts are one screen cut by subject; they share the object ui
   (window.WarScreen), which holds the state more than one part touches and
   the functions and values one part gives the others. */
(function (ui) {
    'use strict';

    const { txt, D, G, A, U, W, el, svg, picture, signed, josa, ownerless, NEW_TAB, starIcon, MAP_MARKS, markOf, FED, $, person, factionChip, glossed, notice,
        act, trendMark, render, foeAs, showFront, bindSpotlight } = ui;
    Object.assign(ui, { renderFronts, holderOf, meter, commandNote, effectText, commandTotal, musterNeed });

    let pickedTurn = null;          // the season it was picked in


    function renderFronts(planning) {
        const box = $('cwFronts');
        // While planning the row of fronts says it all; the heading stays for screen readers.
        const items = [el('h3', { id: 'cwFrontsTitle', class: planning ? 'visually-hidden' : null }, planning ? txt('items.1') : txt('items.2'))];
        if (!planning) { box.replaceChildren(...items, ...ui.reviewFronts()); return; }
        const fc = G.forecast(ui.s);
        const threats = G.threatsOf(ui.s);
        const active = G.activeFronts(ui.s);
        const look = ui.outlook();
        // One card at a time, picked on the map or in the row of fronts
        // under it; a season opens on its heaviest pressure.
        if (pickedTurn !== ui.s.turn || !active.includes(ui.picked)) ui.picked = active.reduce((a, b) => fc.fronts[b].pressure > fc.fronts[a].pressure ? b : a, active[0]);
        pickedTurn = ui.s.turn;
        // The front whose divisions make up the season's battle leads the row
        // and is marked (2026-12-06, the owner: one front of several decides
        // the battle, a rule of this game's own, so it shows on the row).
        const battle = G.battleOf(ui.s);
        const fought = battle && active.includes(battle.front) ? battle.front : null;
        const row = fought ? [fought, ...active.filter(id => id !== fought)] : active;
        // ←/→ in the row step through the fronts.
        const step = e => {
            const by = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
            if (!by) return;
            e.preventDefault();
            ui.picked = row[(row.indexOf(ui.picked) + by + row.length) % row.length];
            render();
            showFront(ui.picked);
            const tab = document.querySelector(`[data-key="pick-${ui.picked}"]`);
            if (tab) tab.focus();
        };
        items.push(el('div', { class: 'cw-front-tabs', 'data-n': String(row.length), role: 'group', 'aria-label': txt('renderFronts.1'), onkeydown: step }, ...row.map(id => {
            const d = ui.s.lines[id] + fc.fronts[id].change - D.fronts[id].history[ui.s.turn];
            const doomed = look.doom === id;
            return el('button', {
                type: 'button', class: 'cw-front-tab' + (doomed ? ' is-doom' : '') + (id === fought ? ' is-battle' : ''), 'data-key': `pick-${id}`, 'aria-pressed': String(id === ui.picked), 'aria-controls': 'cwFront-' + id, tabindex: id === ui.picked ? '0' : '-1',
                onclick: () => { ui.picked = id; render(); showFront(id); },
                'aria-label': `${D.fronts[id].name} ${window.WarDom.ENGLISH ? ui.tally(U.unit, ui.s.plan.alloc[id]) : ui.s.plan.alloc[id] + U.unit}` + (d ? txt('renderFronts.2', Math.abs(d), d < 0 ? txt('renderFronts.3') : txt('renderFronts.4')) : '') + (doomed ? txt('renderFronts.5') : '') + (id === fought ? txt('renderFronts.7') : ''),
            }, id === fought ? swords() : null, (fid => fid ? picture(A.shield(fid, D.factions[fid])) : null)(((threats[id] || {}).foes || [])[0]), el('strong', {}, D.fronts[id].short), el('span', {}, ui.tally(U.unit, ui.s.plan.alloc[id])), trendMark(d));
        })));
        for (const id of active) {
            if (id !== ui.picked) continue;
            const f = fc.fronts[id];
            const threat = threats[id];
            const line = ui.s.lines[id];
            const after = line + f.change;
            const hist = D.fronts[id].history[ui.s.turn];
            const n = ui.s.plan.alloc[id];
            const step = nextStep(id);
            const hint = el('span', { class: 'cw-front-hint', 'aria-hidden': 'true' });
            const stepper = el('div', { class: 'cw-stepper', role: 'group', 'aria-label': `${D.fronts[id].name} ${U.unit}` },
                el('button', { type: 'button', 'data-key': `less-${id}`, 'aria-label': txt('stepper.1', D.fronts[id].short, U.unit), disabled: n === 0, onclick: () => { act('alloc', id, n - 1); render(); } }, '−'),
                el('output', { 'aria-live': 'polite', 'aria-label': txt('stepper.2', n, U.unit) }, `${U.unit} ${n}`),
                el('button', { type: 'button', 'data-key': `more-${id}`, 'aria-label': txt('stepper.3', D.fronts[id].short, U.unit), disabled: G.free(ui.s) === 0, onclick: () => { act('alloc', id, n + 1); render(); } }, '+'));
            // What the player does here first, then what it gives, then the
            // enemy (folded on a phone, its pressure summed on the fold).
            const card = el('article', { class: 'cw-front', id: 'cwFront-' + id, tabindex: '-1' },
                el('header', {}, el('h4', {}, D.fronts[id].name, trendMark(after - hist)), hint),
                id === fought ? musterRow(id) : null,
                ui.doomNote(id, look),
                el('div', { class: 'cw-front-controls' }, stepperWith(stepper, stepButtons(id, step)), ...frontCards(id), commissarToggle(id)),
                seatPanel(id),
                railRow(f),
                meter(id, f, line, ui.s.turn, ui.s.plan.choice, txt('card.1'), shortNote(step)),
                foeFold(id, f, threat));
            bindSpotlight(card, id);
            bindHints(card, hint);
            bindTips(card.querySelector('.cw-front-controls'));
            items.push(card);
        }
        if (fc.supply.ratio < 1) items.push(el('p', { class: 'cw-warn' }, txt('renderFronts.6', josa(U.food, '이', '가'), fc.supply.need, fc.supply.have, josa(W.strength, '이', '가'), Math.round((1 - (FED + (1 - FED) * fc.supply.ratio)) * 100))));
        box.replaceChildren(...items);
    }

    // Crossed swords: the season's battle (its front's button and band).
    function swords() {
        const node = svg('svg', { viewBox: '0 0 24 24', class: 'cw-swords', 'aria-hidden': 'true' });
        node.append(svg('path', { d: 'M4 4L20 20M20 4L4 20M14 20.5L20.5 14M3.5 14L10 20.5' }));
        return node;
    }

    // Under the battle front's name, one line: its divisions are the battle's
    // units, how many of them join now, and the divisions that bring the next.
    function battleBand(id, m) {
        return el('div', { class: 'cw-battle-band' }, el('p', {}, swords(), txt('battleBand.1', W.strength, m.units.concat(m.wings || []).filter(u => u.joins).length, m.units.length + (m.wings || []).length)), musterStep(id, m) || musterNext(id, m));
    }

    // The steps to the next result and back, right after the stepper and
    // as short as it (2026-12-04, the owner: the long 「군 +3 → 더 나은 결과」
    // sat between the leader's seat and its chooser): 「+3 ▲」, 「−1 =」, the
    // words in the hint and title. Formerly after the front's own buttons
    // (on a phone they wrap to a row of their own and the buttons keep
    // theirs): as many divisions as the next better result takes, and as
    // many as can go without a worse one. When the next result needs more
    // than are free, the meter says so beside the strength (shortNote).
    function stepButtons(id, step) {
        const n = ui.s.plan.alloc[id];
        const out = [];
        if (step.more && step.more <= G.free(ui.s)) out.push(el('button', {
            type: 'button', class: 'cw-step is-more', 'data-key': `step-${id}`,
            'aria-label': txt('stepButtons.1', U.unit, step.more), 'aria-description': txt('stepButtons.2', U.unit, step.more), 'data-tip': txt('stepButtons.3', U.unit, step.more),
            onclick: () => { act('alloc', id, n + step.more); render(); },
        }, `+${step.more} ▲`));
        if (step.spare) out.push(el('button', {
            type: 'button', class: 'cw-step is-spare', 'data-key': `spare-${id}`,
            'aria-label': txt('stepButtons.4', U.unit, step.spare), 'aria-description': txt('stepButtons.5', U.unit, step.spare), 'data-tip': txt('stepButtons.6', U.unit, step.spare),
            onclick: () => { act('alloc', id, n - step.spare); render(); },
        }, `−${step.spare} =`));
        return out;
    }

    // The steps sit thin over the stepper (2026-12-06, the owner: beside it
    // they read as two more puzzles): 「−k =」 over its −, 「+k ▲」 over its +.
    function stepperWith(stepper, steps) {
        if (!steps.length) return stepper;
        const more = steps.find(b => b.classList.contains('is-more')) || el('span');
        const spare = steps.find(b => b.classList.contains('is-spare')) || el('span');
        return el('div', { class: 'cw-stepper-wrap' }, el('div', { class: 'cw-stepper-steps' }, spare, more), stepper);
    }

    function shortNote(step) {
        return step.more && step.more > G.free(ui.s)
            ? el('span', { class: 'cw-step-short', 'aria-label': txt('shortNote.1', U.unit, step.more) }, txt('shortNote.2', U.unit, step.more)) : null;
    }

    // The enemy on a front: who comes, what they want, their traits and
    // where the numbers come from. Folded to start (2026-10-29: the card
    // leads with the bar), the factions and what their traits add to the
    // pressure stay on the fold. Kept as the player left it from one render
    // to the next.
    let foeOpen = false;
    function foeFold(id, f, threat) {
        const open = foeOpen;
        const by = (f.traits || []).filter(tr => tr.rule && tr.counted && tr.on).reduce((a, tr) => a + tr.by, 0);
        // Who attacks shows on the fold's line, shield and name, folded or not.
        const foes = (threat.foes || []).map(fid => factionChip(fid, foeAs(fid, id).short || foeAs(fid, id).name));
        // What each attacker's trait asks of this front stands open above the
        // fold (2026-11-15: the plan is decided on it): the faction, its
        // rule, and whether it bites now.
        const rules = (threat.foes || []).map(fid => {
            const tr = (f.traits || []).find(t => t.foe === fid && t.rule);
            // The commander whose rule it is (a threat's lead) shows his face in the faction's place.
            const lead = G.leadOf(ui.s, threat);
            const his = lead && G.traitOf(ui.s, fid, threat) === lead.trait;
            if (!tr) return null;
            // A commander's rule takes two lines (2027-01-01, the owner: name, rule's name and its text ran on and
            // broke under the face): he, the rule's name as a tag and what it adds; under them the rule, the row's width.
            if (his) return el('div', { class: 'cw-foe-rule is-lead' }, el('div', { class: 'cw-foe-rule-head' }, person(lead.who), el('strong', { class: 'cw-foe-rule-name' }, tr.name), traitMark(tr)), traitRule(tr, true));
            return el('div', { class: 'cw-foe-rule' }, factionChip(fid, foeAs(fid, id).short || foeAs(fid, id).name), traitRule(tr));
        }).filter(Boolean);
        // A commander whose rule a named leader took off this season (unlead): struck, with who did it.
        if (threat.unled && D.commanders[threat.unled]) {
            const c = D.commanders[threat.unled], by = G.personOf(threat.unledBy);
            rules.unshift(el('div', { class: 'cw-foe-rule is-lead is-unled' }, el('div', { class: 'cw-foe-rule-head' }, person(c.who), el('strong', { class: 'cw-foe-rule-name' }, el('s', {}, c.trait.name))),
                el('span', { class: 'cw-foe-rule-text' }, txt('foeFold.1', by ? by.who[0].split(' ').pop() : U.leader))));
        }
        // With rules, they are the fold's own line (2026-12-06, the owner: 「적 정보」
        // alone took a row): a press on them opens it; once open, the
        // commander's name opens his card.
        const fold = el('details', { class: 'cw-foe-fold' + (rules.length ? ' has-rules' : ''), open },
            rules.length ? el('summary', {}, el('div', { class: 'cw-foe-rules' }, ...rules))
                : el('summary', {}, el('strong', {}, txt('fold.2')), ...foes, by ? el('b', { class: by > 0 ? 'is-bites' : 'is-works' }, txt('fold.3', W.pressure, signed(by))) : null),
            foeList(threat.foes, rules.length ? [] : f.traits, id),
            el('p', { class: 'cw-threat' }, ...glossed(threat.text, new Set()), ' ', person(threat.who)),
            f.pressureParts.length ? el('p', { class: 'cw-parts' }, txt('fold.4', W.pressure, f.pressure, threat.pressure, f.pressureParts.join(' + '))) : null,
            strengthSum(f));
        fold.addEventListener('toggle', () => { foeOpen = fold.open; });
        if (rules.length) {
            fold.firstChild.addEventListener('click', e => {
                if (fold.open) return;
                e.preventDefault();
                fold.open = true;
            }, true);
        }
        return fold;
    }

    // The strength as a sum, like the pressure: the divisions at their
    // share, then each bonus (or loss) in the order the forecast adds them.
    function strengthSum(f) {
        const terms = [];
        if (f.divisions) terms.push(txt('strengthSum.1', U.unit, f.divisions, W.perDivision, +f.perDivision.toFixed(2)));
        for (const b of f.bonuses || []) terms.push(`${b.label} ${signed(b.v)}`);
        return terms.length ? el('p', { class: 'cw-parts' }, `${W.strength} ${f.strength} = ${terms.join(' + ')}`) : null;
    }

    // Divisions moved by rail from another front bring half their strength:
    // said only when there are some (kept or fresh ones count whole).
    function railRow(f) {
        if (!f.moved) return null;
        return el('p', { class: 'cw-rail-row is-moved' }, el('strong', {}, txt('railRow.1', f.moved, josa(U.unit, '은', '는'))));
    }

    // The fewest more divisions that give this front a better result, and
    // how many it could spare without a worse one (engine stepOf: tried on
    // the plan as the orders would leave it, the leader recalled with the
    // last division, so 「결과 그대로」 always holds).
    function nextStep(id) {
        return G.stepOf(ui.s, id);
    }

    // The Red units the plan on this front brings to the season's battle:
    // those that join, and for each that waits, the strength it waits for
    // or the card that brings it.
    let musterOpen = false;
    function musterRow(id) {
        const m = G.musterOf(ui.s);
        if (!m || m.def.front !== id) return null;
        const lead = m.muster.commissar ? m.units.find(u => m.def.units.find(d => d.id === u.id).lead) : null;
        const notes = [];
        if (m.muster.fed < 1) notes.push(txt('musterRow.1', m.muster.fed));
        const aide = G.personOf(ui.s.plan.commissar[id]);
        if (lead) notes.push(txt('musterRow.2', aide ? aide.who[0].split(' ').pop() : U.leader, lead.name, 1 + (m.muster.steady || 0)));
        if (m.muster.arms) for (const [k, v] of Object.entries(m.muster.arms)) notes.push(txt('musterRow.3', aide.who[0].split(' ').pop(), ({ inf: txt('musterRow.4'), cav: txt('musterRow.5'), art: txt('musterRow.6'), tank: txt('musterRow.7') }[k]) || k, v));
        // A battle before the settlement moves this front's strength: the
        // bar above assumes it goes as history did (its own words, stakes,
        // where history lost it or it opens a front's last cities).
        if (!m.def.final) notes.push(m.def.stakes || txt('musterRow.8', m.def.reward.quick ? txt('musterRow.9', m.def.reward.quick, W.strength, m.def.reward.quickBy) : '', signed(m.def.reward.lostBy)));
        // Right under the front's name (2026-12-06, the owner): the band, the
        // units, then the battle's name and what rides on it.
        // The units fold under the band (2027-01-01, the owner: nine names took four rows over the stepper).
        const fold = el('details', { class: 'cw-muster-fold', open: musterOpen }, el('summary', {}, battleBand(id, m)),
            el('ul', {}, ...musterOrder(id, m).map(({ u, more }) => el('li', { class: (u.joins ? 'is-in' : 'is-out') + (u.wing ? ' is-wing' : '') },
                u.wing ? window.WarGlyphs.planeIcon() : null,
                el('span', {}, u.name),
                u.joins ? null : el('small', {}, u.card ? txt('musterRow.11', josa(D.cards[u.card].short || D.cards[u.card].title, '을', '를'))
                    : more !== undefined ? `${U.unit} +${more}` : txt('musterRow.12', W.strength, u.at))))));
        fold.addEventListener('toggle', () => { musterOpen = fold.open; });
        return el('div', { class: 'cw-muster' },
            fold,
            el('p', {}, el('strong', {}, txt('musterRow.10', m.def.title)), notes.length ? ` · ${notes.join(' · ')}` : null));
    }

    // The battle's units in order (2026-12-06, the owner): those that join,
    // then those that wait, the fewest divisions away first, then those a
    // card brings; each that waits on strength with the divisions it takes.
    function musterOrder(id, m) {
        const more = musterMore(id);
        const rank = x => (x.u.joins ? 0 : x.u.card ? 2 : 1);
        return m.units.concat((m.wings || []).map(w => Object.assign({ wing: true }, w))).map((u, i) => ({ u, i, more: more[u.id] }))
            .sort((a, b) => rank(a) - rank(b) || (rank(a) === 1 ? (a.more ?? Infinity) - (b.more ?? Infinity) || a.u.at - b.u.at : 0) || a.i - b.i);
    }

    // The next unit the battle waits for on strength, and the divisions it
    // takes here (2026-11-02): a button when they are free, else how many
    // short. Tried on the plan itself and put back, as nextStep does; the
    // board's hardest part is often a unit one division away.
    // { wait, more }: the unit and the divisions it takes here, or null
    // (also the send's warning of divisions kept back: ui.sendWarning).
    function musterNeed(id, m) {
        const wait = m.units.filter(u => !u.joins && !u.card && u.need !== undefined).sort((a, b) => a.need - b.need)[0];
        if (!wait) return null;
        const more = musterMore(id)[wait.id];
        return more === undefined ? null : { wait, more };
    }

    // For each unit that waits on strength, the divisions more on this
    // front that bring it ({ unitId: k }; none for one no plan brings).
    // Tried on the plan itself and put back.
    function musterMore(id) {
        const n = ui.s.plan.alloc[id];
        const out = {};
        for (let k = 1; k <= ui.s.plan.divisions; k++) {
            ui.s.plan.alloc[id] = n + k;
            const mm = G.musterOf(ui.s);
            ui.s.plan.alloc[id] = n;
            for (const u of mm.units) if (u.joins && !u.card && !(u.id in out)) out[u.id] = k;
        }
        return out;
    }
    // On the band, when no button brings it: the unit that joins next and what it waits for.
    function musterNext(id, m) {
        const x = musterOrder(id, m).find(o => !o.u.joins);
        if (!x) return null;
        const { u, more } = x;
        const wait = u.card ? txt('musterRow.11', josa(D.cards[u.card].short || D.cards[u.card].title, '을', '를')) : more !== undefined ? `${U.unit} +${more}` : txt('musterRow.12', W.strength, u.at);
        return el('small', { class: 'cw-muster-next' }, txt('battleBand.2', u.name, wait));
    }
    function musterStep(id, m) {
        const need = musterNeed(id, m);
        if (!need) return null;
        const { wait, more } = need;
        const n = ui.s.plan.alloc[id];
        // (More than are free: the unit's own 「군 +k」 in the list says it.)
        if (more > G.free(ui.s)) return null;
        return el('button', { type: 'button', class: 'cw-step is-muster', 'data-key': `muster-${id}`, onclick: () => { act('alloc', id, n + more); render(); } }, txt('musterStep.1', U.unit, more, wait.name));
    }

    // The commissar on this front. With a single commissar already sent
    // elsewhere, the button moves him here instead of going dead.
    // A leader goes with divisions, and only while one is left or,
    // with a single leader, moves here from where he is. A button that cannot
    // be pressed says why in the front's name row (hint), not in a tooltip
    // under the pointer.
    // Three looks (2026-12-03, the owner: 「선택된 것·안 된 것·불가한 것이 눈으로
    // 확 구분 안 감」): sent (is-on: pressed in, filled red, his face or the
    // star), can be sent (is-open: a raised button, ink rim and shadow, 「+」),
    // cannot (is-off: flat, dashed, struck, 「—」). Named leaders (the
    // scenario's leaders.people) open a chooser under the controls instead.
    function commissarToggle(id) {
        if (G.peopleOf(ui.s).length) return seatButton(id);
        const on = ui.s.plan.commissar[id];
        const none = G.commissarsUsed(ui.s) >= ui.s.plan.commissars;
        const empty = !on && !ui.s.plan.alloc[id];
        const from = !on && !empty && none && ui.s.plan.commissars === 1 ? Object.keys(ui.s.plan.commissar).find(f => ui.s.plan.commissar[f]) : null;
        const why = empty ? txt('why.1', josa(U.unit, '을', '를'), josa(U.leader, '을', '를'))
            : !on && none && !from ? txt('why.2', U.leader, ui.s.plan.commissars) : null;
        return el('button', {
            type: 'button', class: 'cw-seat ' + (on ? 'is-on' : why ? 'is-off' : 'is-open') + (from ? ' is-elsewhere' : ''), 'data-key': `commissar-${id}`, 'aria-pressed': String(Boolean(on)),
            'aria-disabled': why ? 'true' : null,
            'data-hint': why || (from ? txt('commissarToggle.1', D.fronts[from].short) : null),
            'aria-label': from ? txt('commissarToggle.2', U.leader, D.fronts[from].short) : why ? `${U.leader}: ${why}` : null,
            onclick: () => {
                if (why) { notice(why); return; }
                if (from) act('commissar', from, false);
                act('commissar', id, !on);
                render();
            },
        }, seatMark(on ? 'on' : why ? 'off' : 'open'), starIcon(), el('span', {}, U.leader), from ? el('small', {}, txt('commissarToggle.3', D.fronts[from].short)) : null);
    }
    const seatMark = state => el('b', { class: 'cw-seat-mark', 'aria-hidden': 'true' }, state === 'on' ? '✓' : state === 'off' ? '—' : '+');

    // Named leaders: the seat shows who sits here (his face and name) and
    // opens the chooser (seatPanel) under the front's controls.
    let seatOpen = null;
    function seatButton(id) {
        const here = ui.s.plan.commissar[id];
        const p = G.personOf(here);
        const open = seatOpen === id;
        const any = [...G.peopleOf(ui.s), ...(G.namelessSeats(ui.s) ? ['*'] : [])].some(who => who === here || G.canSeat(ui.s, id, who));
        const why = here || any ? null : !ui.s.plan.alloc[id] ? txt('why.3', josa(U.unit, '을', '를'), josa(U.leader, '을', '를'))
            : txt('why.4', U.leader, ui.s.plan.commissars);
        return el('button', {
            type: 'button', class: 'cw-seat ' + (here ? 'is-on' : why ? 'is-off' : 'is-open') + (p ? ' has-face' : ''), 'data-key': `commissar-${id}`,
            'aria-pressed': String(Boolean(here)), 'aria-expanded': why ? null : String(open), 'aria-controls': why ? null : `cwSeats-${id}`,
            'aria-disabled': why ? 'true' : null, 'data-hint': why,
            'aria-label': why ? `${U.leader}: ${why}` : null,
            onclick: () => {
                if (why) { notice(why); return; }
                seatOpen = open ? null : id;
                render();
            },
        }, p ? el('span', { class: 'cw-seat-face' }, picture(A.portrait(p.who[1]))) : seatMark(here ? 'on' : why ? 'off' : 'open'),
        p ? null : starIcon(), el('span', {}, p ? p.who[0].split(' ').pop() : U.leader), p && p.pin ? el('small', {}, txt('seatButton.1')) : null,
        why ? null : el('b', { class: 'cw-seat-caret', 'aria-hidden': 'true' }, open ? '▴' : '▾'));
    }

    // The season's leaders for this front, a row each (the row is the
    // button): face, name, what he does in one line, and where he is.
    function seatPanel(id) {
        if (seatOpen !== id || !G.peopleOf(ui.s).length) return null;
        const here = ui.s.plan.commissar[id];
        const rows = G.peopleOf(ui.s).map(who => {
            const p = G.personOf(who);
            const at = G.seatOf(ui.s, who);
            const on = at === id;
            const fixed = p.pin && (on ? true : G.fixedHere(ui.s, who));
            const can = !on && G.canSeat(ui.s, id, who);
            const state = on ? 'on' : can ? 'open' : 'off';
            const tag = on ? (p.pin ? txt('rows.1') : txt('rows.2')) : fixed ? txt('rows.3', D.fronts[at].short) : can ? (at ? txt('rows.4', D.fronts[at].short) : txt('rows.5'))
                : at ? txt('rows.6', D.fronts[at].short) : !ui.s.plan.alloc[id] ? txt('rows.7', U.unit) : txt('rows.8');
            const v = G.leaderStrength(who, id);
            return el('button', {
                type: 'button', class: 'cw-seat-row is-' + state, 'data-key': `seat-${id}-${who}`, 'aria-pressed': String(on), 'aria-disabled': state === 'off' || (on && p.pin) ? 'true' : null,
                onclick: () => {
                    if (on && p.pin) { notice(p.pinNote || txt('onclick.4')); return; }
                    if (on) { act('commissar', id, false); render(); return; }
                    if (!can) { notice(fixed ? (p.pinNote || txt('onclick.5')) : txt('onclick.6', josa(p.who[0], '은', '는'), tag)); return; }
                    act('commissar', id, who);
                    // Chosen: the chooser folds (2026-12-06, the owner).
                    seatOpen = null;
                    render();
                },
            }, seatMark(state), el('span', { class: 'cw-seat-face' }, picture(A.portrait(p.who[1]))),
            el('span', { class: 'cw-seat-text' }, el('strong', {}, p.who[0]), el('small', {}, p.brief || `${W.strength} +${v}`)),
            el('em', { class: 'cw-seat-tag' }, tag));
        });
        if (G.namelessSeats(ui.s)) {
            const on = here === true;
            const can = !on && G.canSeat(ui.s, id, '*');
            const state = on ? 'on' : can ? 'open' : 'off';
            rows.push(el('button', {
                type: 'button', class: 'cw-seat-row is-' + state, 'data-key': `seat-${id}-nameless`, 'aria-pressed': String(on), 'aria-disabled': state === 'off' ? 'true' : null,
                onclick: () => {
                    if (on) act('commissar', id, false); else if (can) { act('commissar', id, '*'); seatOpen = null; } else { notice(txt('onclick.7')); return; }
                    render();
                },
            }, seatMark(state), el('span', { class: 'cw-seat-face is-star' }, starIcon()),
            el('span', { class: 'cw-seat-text' }, el('strong', {}, U.leader), el('small', {}, `${W.strength} +${D.leaders.strength}`)),
            el('em', { class: 'cw-seat-tag' }, on ? txt('seatPanel.1') : can ? txt('seatPanel.2') : txt('seatPanel.3'))));
        }
        return el('div', { class: 'cw-seats', id: `cwSeats-${id}`, role: 'group', 'aria-label': txt('seatPanel.4', D.fronts[id].short, U.leader) }, ...rows);
    }

    // The front's name row shows the hint of the button under the pointer
    // or in focus.
    function bindHints(card, hint) {
        const show = e => { const b = e.target.closest && e.target.closest('[data-hint]'); hint.textContent = b ? b.dataset.hint : ''; };
        card.addEventListener('pointerover', show);
        card.addEventListener('focusin', show);
        card.addEventListener('pointerleave', () => { hint.textContent = ''; });
        card.addEventListener('focusout', e => { if (!card.contains(e.relatedTarget)) hint.textContent = ''; });
    }

    // What a mark is, said beside it while the pointer is on it or the finger holds it
    // (2027-01-01, the owner: 「−1 =」 over the stepper and the bar's blocks said nothing).
    // One box for the page; a finger's tip stays a moment after it lifts, and a hold
    // longer than a tap is a question only: its press is not taken.
    let tipBox = null, tipOff = 0;
    function showTip(node) {
        clearTimeout(tipOff);
        if (!tipBox) tipBox = el('div', { class: 'cw-tip', role: 'tooltip' });
        (document.querySelector('.games-shell') || document.body).append(tipBox);
        tipBox.textContent = node.dataset.tip;
        tipBox.hidden = false;
        const r = node.getBoundingClientRect(), w = tipBox.offsetWidth, h = tipBox.offsetHeight;
        const x = Math.min(window.innerWidth - w - 6, Math.max(6, r.left + r.width / 2 - w / 2));
        const y = r.top - h - 8 >= 6 ? r.top - h - 8 : r.bottom + 8;
        tipBox.style.left = `${x}px`;
        tipBox.style.top = `${y}px`;
    }
    function hideTip(after) {
        clearTimeout(tipOff);
        tipOff = setTimeout(() => { if (tipBox) tipBox.hidden = true; }, after || 0);
    }
    function bindTips(card) {
        const of = e => e.target.closest && e.target.closest('[data-tip]');
        let held = 0;
        card.addEventListener('pointerover', e => { if (e.pointerType === 'mouse') { const n = of(e); if (n) showTip(n); else hideTip(); } });
        card.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') hideTip(); });
        card.addEventListener('pointerdown', e => { if (e.pointerType === 'mouse') return; const n = of(e); held = n ? Date.now() : 0; if (n) showTip(n); else hideTip(); });
        const up = e => { if (e.pointerType !== 'mouse') hideTip(1500); };
        card.addEventListener('pointerup', up);
        card.addEventListener('pointercancel', up);
        card.addEventListener('focusin', e => { const n = of(e); if (n && n.matches(':focus-visible')) showTip(n); });
        card.addEventListener('focusout', () => hideTip());
        card.addEventListener('click', e => { if (held && Date.now() - held > 450 && of(e)) { e.preventDefault(); e.stopPropagation(); } held = 0; }, true);
        card.addEventListener('contextmenu', e => { if (held && of(e)) e.preventDefault(); });
    }

    // Cards aimed at a front (Trotsky's train) are sent from the front's own
    // card: pressing it on another front moves the card there.
    function frontCards(id) {
        return G.turnData(ui.s).cards.filter(cid => D.cards[cid].target === 'front' && G.cardOffered(ui.s, cid) && (!D.cards[cid].fronts || D.cards[cid].fronts.includes(id))).map(cid => {
            const card = D.cards[cid];
            const played = ui.s.plan.cards.find(c => c.id === cid);
            const here = played && played.target === id;
            const name = ownerless(card.title);
            const away = played && !here ? D.fronts[played.target].short : null;
            const blocked = !played && !G.canPlay(ui.s, cid, id);
            const mark = markOf(card);
            return el('button', {
                type: 'button', class: 'cw-seat ' + (here ? 'is-on' : blocked ? 'is-off' : 'is-open') + (away ? ' is-elsewhere' : ''), 'data-key': `${cid}-${id}`, 'aria-pressed': String(Boolean(here)),
                'aria-disabled': blocked ? 'true' : null,
                'data-hint': away ? txt('frontCards.1', away) : blocked && ui.s.plan.command < card.cost ? txt('frontCards.2') : null,
                'aria-label': `${name}, ${W.strength} +${card.bonus}` + (away ? txt('frontCards.3', away) : ''), title: `${card.title}, ${W.strength} +${card.bonus}`,
                onclick: () => {
                    if (blocked) { if (ui.s.plan.command < card.cost) notice(txt('onclick.8')); return; }
                    if (played) act('unplay', cid);
                    if (!here) act('play', cid, id);
                    render();
                },
            }, seatMark(here ? 'on' : blocked ? 'off' : 'open'), mark ? MAP_MARKS[mark].icon() : null, el('span', { class: 'cw-seat-name' }, mark ? card.short || name : name), mark ? el('b', { 'aria-hidden': 'true' }, `+${card.bonus}`) : null, away ? el('small', {}, txt('frontCards.4', away)) : null);
        });
    }

    function flag(stripes) {
        const h = 12 / stripes.length;
        const node = svg('svg', { viewBox: '0 0 18 12', class: 'cw-flag', 'aria-hidden': 'true' });
        stripes.forEach((color, i) => node.append(svg('rect', { x: 0, y: i * h, width: 18, height: h, fill: color })));
        return node;
    }

    // Factions start folded, each with the name of its trait; opened, who
    // they were and what the trait was. Under each, what its trait does to
    // this front under the plan: the rule, and what it does to the pressure:
    // added (red), blunted (struck out) or, for one that helps the Reds,
    // taken off (green).
    function foeList(ids, traits, front) {
        return el('div', { class: 'cw-foes' }, ...(ids || []).map(fid => {
            const f = D.factions[fid];
            const tr = (traits || []).find(t => t.foe === fid && t.rule);
            // The trait it fights with on this front (the threat may give it its own there).
            const own = G.traitOf(ui.s, fid, G.threatsOf(ui.s)[front] || {});
            return el('div', { class: 'cw-foe-entry' },
                el('details', { class: 'cw-foe is-' + f.kind },
                    el('summary', {}, f.flag ? flag(f.flag) : el('i', { class: 'cw-foe-dot' }), foeAs(fid, front).name, own ? el('small', {}, own.name) : null),
                    el('p', {}, f.note, f.link ? ' ' : null, f.link ? el('a', Object.assign({ href: f.link }, NEW_TAB), txt('foeList.1')) : null),
                    own ? el('p', { class: 'cw-foe-trait' }, el('strong', {}, own.name), ' ', own.text) : null),
                tr ? traitRule(tr) : null);
        }));
    }

    // The mark is the number alone: the rule beside it already names the
    // pressure, and a phone's row has no width for it twice.
    const traitState = tr => (!tr.counted ? null : tr.on ? (tr.by > 0 ? 'is-bites' : 'is-works') : (tr.by > 0 ? 'is-blunted' : null));
    function traitMark(tr) {
        const state = traitState(tr);
        return state === 'is-blunted'
            ? el('b', { class: 'cw-trait-mark ' + state, 'aria-label': txt('mark.1', W.pressure, signed(tr.by)) }, el('s', {}, signed(tr.by)))
            : state ? el('b', { class: 'cw-trait-mark ' + state, 'aria-label': txt('mark.2', W.pressure, signed(tr.by)) }, signed(tr.by)) : null;
    }
    // bare: the rule alone (its mark stands elsewhere: a commander's row has it on the line above).
    function traitRule(tr, bare) {
        return el('p', { class: 'cw-trait ' + (traitState(tr) || 'is-idle') }, tr.rule, bare ? null : traitMark(tr));
    }

    // Who holds a front's lost cities: this season's attacker, or the
    // front's holder of record when it is quiet.
    function holderOf(id, turn) {
        const threat = turn === ui.s.turn ? G.threatsOf(ui.s)[id] : D.turns[turn].threats[id];
        const fid = threat && threat.foes ? threat.foes[0] : D.fronts[id].holders[turn];
        return D.factions[fid];
    }

    // The strength bar split at every strength where the result changes
    // (G.outcomeBands, the settlement's own rule), with one row per band
    // below it. A band's colour says only how it compares with history:
    // red behind, green ahead, plain as history went. The band the strength
    // falls in is the forecast (or, in the review, the result).
    function meter(id, f, line, turn, choice, now, note) {
        const hist = D.fronts[id].history[turn];
        const bands = G.outcomeBands(id, line, turn, f.pressure, choice, G.capBattle(ui.s, id, turn), f.fx, f.cushion).map(b => {
            const after = line + b.change;
            return Object.assign(b, { after, tone: after < hist ? 'is-behind' : after > hist ? 'is-ahead' : 'is-even' });
        });
        // A strength below nothing (a loss on a front sent no division) falls in the first band.
        const current = bands.find(b => f.strength >= b.from && (b.to === null || f.strength < b.to)) || bands[0];
        const last = bands[bands.length - 1];
        // Room after the pressure's marks for its count.
        const top = Math.max(Math.max(last.from + 3, f.strength, f.pressure + (f.pursuitIn || 0) + 1) * 1.1, (f.pressure + (f.pursuitIn || 0)) / 0.8);
        const pct = v => Math.min(100, Math.max(0, v / top * 100));
        const at = v => `${pct(v).toFixed(2)}%`;
        const span = (from, to) => `left:${at(from)};width:${(pct(to) - pct(from)).toFixed(2)}%`;
        const versus = after => after === hist ? txt('versus.1') : after > hist ? txt('versus.2', after - hist) : txt('versus.3', hist - after);
        const kind = holderOf(id, turn).kind;
        // The pressure in the attacker's marks, one unit each on the bar's
        // scale; the enemy's momentum hatched, and the pressure the pursuit
        // took off left as empty marks after it.
        const momentum = Math.min(f.pressure, f.momentumIn || 0);
        const pursued = f.pursuitIn || 0;
        const foeRow = el('div', { class: 'cw-foe-row', 'aria-hidden': 'true', 'data-tip': txt('meter.4', W.pressure, f.pressure) + (momentum ? txt('meter.5', momentum) : '') + (pursued ? txt('meter.6', pursued) : '') },
            ...Array.from({ length: f.pressure }, (_, i) => el('i', { class: `cw-unit-mark k-${kind}${i >= f.pressure - momentum ? ' is-momentum' : ''}${i + 1 <= f.strength ? ' is-met' : ''}`, style: span(i, i + 1) })),
            ...Array.from({ length: pursued }, (_, i) => el('i', { class: 'cw-unit-mark is-pursued', style: span(f.pressure + i, f.pressure + i + 1) })),
            // The enemy's pressure, and what this result leaves on the front's
            // next fight: the momentum of an enemy that broke through, or the
            // pursuit of one that broke.
            el('span', { class: 'cw-foe-count', style: `margin-left:calc(${at(f.pressure + pursued)} + 5px)` }, `${W.pressure} ${f.pressure}`));
        // What this result leaves on the front's next fight (the momentum of an enemy that
        // broke through, the pursuit of one that broke, the enemy commander's rule), or takes
        // now: on a line of its own under the bars.
        const nexts = [
            current.overflow ? el('span', { class: 'cw-next is-momentum' }, txt('foeRow.1', W.pressure, current.overflow * G.MOMENTUM)) : null,
            current.pursuit ? el('span', { class: 'cw-next is-pursuit' }, txt('foeRow.2', W.pressure, current.pursuit * G.PURSUIT)) : null,
            current.next ? el('span', { class: 'cw-next ' + (current.next > 0 ? 'is-momentum' : 'is-pursuit') }, txt('foeRow.3', f.fx.name, W.pressure, signed(current.next))) : null,
            current.toll ? el('span', { class: 'cw-next ' + ((current.toll.food || current.toll.by || current.toll.divisions) > 0 ? 'is-pursuit' : 'is-momentum') }, `(${f.fx.name}: ${ui.tollWord(current.toll)})`) : null,
        ].filter(Boolean);
        const bar = el('div', { class: 'cw-meter-bar', 'aria-hidden': 'true' },
            ...bands.map(b => el('span', { class: `cw-meter-band ${b.tone}`, style: span(b.from, b.to === null ? top : b.to), 'data-tip': txt('meter.2', W.strength, b.from, versus(b.after)) })),
            ...strengthSegments(f, span),
            el('span', { class: 'cw-meter-now', style: `left:${at(Math.max(0, f.strength))}` }));
        // Each band's start, labelled by what it gives against history where
        // that changes (the momentum and pursuit bands between keep their
        // tick without a word): across both bars, the words under them.
        const ticks = bands.slice(1).map((b, i) => el('i', { class: 'cw-meter-tick', style: `left:${at(b.from)}`, 'data-tip': txt('ticks.1', W.strength, b.from, versus(b.after)) },
            b.after === bands[i].after ? null : el('small', {}, b.after === hist ? txt('ticks.2') : (b.after > hist ? '▲' : '▼') + Math.abs(b.after - hist))));
        const scale = el('div', { class: 'cw-meter-scale' }, bar, foeRow, ...ticks);
        bindTips(scale);
        return el('div', { class: 'cw-meter' },
            el('div', { class: 'cw-meter-top' },
                el('span', { class: 'cw-meter-strength' }, el('strong', {}, `${W.strength} ${f.strength}`), note || null),
                el('span', { class: 'cw-sr' }, txt('meter.1', W.pressure, f.pressure, U.unit, f.divisions || 0, W.perDivision, f.perDivision || 0, (f.bonuses || []).map(b => `, ${b.label} ${signed(b.v)}`).join('')))),
            // The strength right under its number, the enemy's pressure under
            // it as thick, on one scale: the two to compare.
            // Each part says what it is under the pointer or the finger (bindTips).
            scale,
            el('div', { class: 'cw-stake-head' },
                now === txt('card.1') ? null : el('span', { class: 'cw-stake-verdict ' + current.tone }, `${now}: ${versus(current.after)}`),
                ...nexts),
            stakeRow(id, line, current.after, hist, turn, now));
    }

    // The strength as blocks on the bar's scale, so its length is the
    // strength: a block per division as wide as its share (quality, less
    // hunger), the commissar's 1.5 with his star, the train's 3 with the
    // locomotive, other help with its number. What takes strength away
    // greys out the end of the row.
    function strengthSegments(f, span) {
        const out = [];
        const per = f.perDivision || 0;
        let x = 0;
        for (let i = 0; i < (f.divisions || 0); i++) {
            // A division moved by rail brings TRANSFER of its share.
            const moved = i >= f.divisions - (f.moved || 0);
            const w = moved ? per * G.TRANSFER : per;
            out.push(el('span', { class: 'cw-seg is-div' + (moved ? ' is-moved' : ''), style: span(x, x + w), 'data-tip': moved ? txt('strengthSegments.1', U.unit) : txt('strengthSegments.2', U.unit, W.strength, Math.round(w * 100) / 100) }));
            x += w;
        }
        const bonuses = f.bonuses || [];
        for (const b of bonuses.filter(b => b.v > 0)) {
            const mark = markOf(D.cards[b.kind]);
            const icon = b.kind === 'commissar' ? starIcon() : mark ? MAP_MARKS[mark].icon() : el('small', {}, `+${b.v}`);
            out.push(el('span', { class: `cw-seg is-${b.kind === 'commissar' ? 'commissar' : mark ? 'train' : 'other'}`, style: span(x, x + b.v), 'data-tip': `${b.label}: ${W.strength} +${b.v}` }, icon));
            x += b.v;
        }
        const minus = bonuses.filter(b => b.v < 0 && b.kind !== 'rail').reduce((a, b) => a - b.v, 0);
        if (minus) out.push(el('span', { class: 'cw-seg is-minus', style: span(Math.max(0, x - minus), x), 'data-tip': bonuses.filter(b => b.v < 0 && b.kind !== 'rail').map(b => `${b.label}: ${W.strength} ${signed(b.v)}`).join(' · ') }, el('small', {}, `−${minus}`)));
        return out;
    }

    // Every city of the front, inner to outer, drawn as on the map:
    // held red, lost in the holder's colour, and a dashed ring in the
    // colour of whoever the plan (or the result) hands each changing city.
    // A tick marks where history's line fell.
    function stakeRow(id, line, after, hist, turn, now) {
        const cities = D.fronts[id].cities;
        const foe = holderOf(id, turn).kind;
        const items = [];
        for (let i = 0; i < cities.length; i++) {
            if (i === hist) items.push(el('li', { class: 'cw-stake-hist', 'aria-hidden': 'true' }, el('span', {}, txt('stakeRow.1'))));
            const held = i < line, will = i < after;
            const dot = svg('svg', { viewBox: '0 0 24 24', class: 'cw-stake-dot', 'aria-hidden': 'true' });
            dot.append(svg('circle', { cx: 12, cy: 12, r: 5.5, class: 'cw-city ' + (held ? 'is-held' : 'is-lost k-' + foe) }));
            if (held !== will) {
                dot.append(svg('circle', { cx: 12, cy: 12, r: 9.5, class: 'cw-ring-under' }));
                dot.append(svg('circle', { cx: 12, cy: 12, r: 9.5, class: 'cw-ring ' + (will ? 'is-red' : 'k-' + foe) }));
            }
            const fate = held === will ? (held ? txt('fate.1', josa(U.player, '이', '가')) : txt('fate.2')) : (will ? txt('fate.3', josa(U.player, '이', '가')) : txt('fate.4'));
            // A city whose taking pays this season: what it gives, filled
            // once the plan takes it.
            const prize = ui.s.phase === 'plan' && i === (G.prizeOf(ui.s, id) || {}).at - 1 ? G.prizeOf(ui.s, id) : null;
            const gift = prize && [prize.food ? `${U.food} +${prize.food}` : null, prize.divisions ? `${U.unit} +${prize.divisions}` : null].filter(Boolean);
            items.push(el('li', { class: held !== will ? 'is-changing' : '' }, dot, el('span', {}, cities[i][0]), el('span', { class: 'cw-sr' }, ` ${now}: ${fate}`),
                gift ? el('span', { class: 'cw-stake-prize' + (will ? ' is-won' : ''), title: prize.what }, ...gift.map(g => el('span', {}, g))) : null));
        }
        if (hist === cities.length) items.push(el('li', { class: 'cw-stake-hist', 'aria-hidden': 'true' }, el('span', {}, txt('stakeRow.2'))));
        return el('ol', { class: 'cw-stake', 'aria-label': txt('stakeRow.3', D.fronts[id].short) }, ...items);
    }

    // The command a stat value gives, the next tier up, and a split that
    // costs a leader.
    function commandNote(c) {
        const up = D.command.tiers.slice().reverse().find(([min]) => min > c);
        const next = up ? txt('next.1', up[0], up[1]) : '';
        const split = U.hud.find(h => h.command).split;
        return txt('commandNote.1', G.commandOf(c), next) + (split && (D.leaders.fewer || []).some(f => G.when(ui.s, f.when)) ? ` · ${split}` : '');
    }

    const tooMany = () => txt('tooMany.1', josa(U.unit, '이', '가'), josa(U.unit, '을', '를'));
    ui.tooMany = tooMany;

    function effectText(card, id) {
        const out = [];
        if (card.bonus) out.push(txt('effectText.1', W.strength, card.bonus));
        if (card.divisions) out.push(`${U.unit} ${signed(card.divisions)}`);
        if (card.food) out.push(`${U.food} ${signed(card.food)}`);
        for (const [k, label] of Object.entries(U.cardStats)) {
            if (card[k]) out.push(`${label} ${signed(G.cardStat(ui.s, card, id, k))}` + (card.escalates ? txt('effectText.2') : ''));
        }
        if (card.needs === 'unrest') out.push(ui.s.unrest ? txt('effectText.3', U.unrest, U.unit, G.cardDivisions(ui.s, card)) : txt('effectText.4', U.unrest, U.unit));
        if (card.calm) out.push(txt('effectText.5', card.calm.fronts.map(id => D.fronts[id].short).join('·'), W.pressure, card.calm.by));
        if (card.effect) out.push(card.effect);
        return out.join(' · ');
    }

    // A phone's 「카드」 holds still in one screen as 「결정」 does (the
    // owner's call, 2026-12-04): the cards as a list of rows (the row is the
    // button: its name, what it does cut to the row, its cost or state), the
    // one picked read whole under it in a box that scrolls alone, and what
    // it can do at the foot: play it, take it back, or the fronts to send it
    // to; why it cannot be played shows once it is picked (fitDeck sizes it).
    // The season's command: what is left of it, and a box for each point,
    // the spent ones hollow.
    function commandTotal() {
        return ui.s.plan.command + ui.s.plan.cards.reduce((n, c) => n + (D.cards[c.id].cost || 0), 0);
    }
})(window.WarScreen);
