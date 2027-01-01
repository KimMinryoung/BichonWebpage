/* Part of the war games' screen (war/ui/game.js): the cards and the decisions (incident, fork), the deck on a phone and the tabs.
   The parts are one screen cut by subject; they share the object ui
   (window.WarScreen), which holds the state more than one part touches and
   the functions and values one part gives the others. */
(function (ui) {
    'use strict';

    const { txt, D, G, U, el, link, signed, josa, MAP_MARKS, markOf, $, PHONE, stillMotion, crumb, crumbPinned, person, figure, witness, speaker,
        glossed, notice, toTop, act, render, stepTo, revealCard, tooMany, effectText, commandTotal } = ui;
    Object.assign(ui, { renderCards, fitDeck, renderChoice, renderIncident, tabOf, showPane, go });

    function cardsHead() {
        const left = ui.s.plan.command, total = commandTotal();
        const pips = el('span', { class: 'cw-cmd-pips', 'aria-hidden': 'true' },
            ...Array.from({ length: total }, (_, i) => el('i', { class: i < left ? 'is-left' : 'is-spent' })));
        return el('h3', { id: 'cwCardsTitle', 'aria-label': txt('cardsHead.1', total, left) },
            txt('cardsHead.2', left), total ? pips : null);
    }
    let cardAt = null;              // phone: the card picked in the list (screen state)
    let cardTurn = null;            // the season it was picked in
    function renderCardDeck(offered) {
        const box = $('cwCards');
        if (cardTurn !== ui.s.turn || !offered.includes(cardAt)) { cardAt = offered[0] || null; cardTurn = ui.s.turn; }
        const head = cardsHead();
        if (!cardAt) return box.replaceChildren(head);
        const stateOf = id => {
            const played = ui.s.plan.cards.find(c => c.id === id);
            if (played) return ['is-played', played.target ? `✓ ${D.fronts[played.target].short}` : txt('stateOf.1')];
            const card = D.cards[id];
            const can = card.target === 'front' ? G.activeFronts(ui.s).some(f => (!card.fronts || card.fronts.includes(f)) && G.canPlay(ui.s, id, f)) : G.canPlay(ui.s, id);
            return can ? ['', txt('stateOf.2', card.cost)] : ['is-off', txt('stateOf.3')];
        };
        const list = el('div', { class: 'cw-card-rows', role: 'group', 'aria-label': txt('list.1') }, ...offered.map(id => {
            const [cls, tag] = stateOf(id);
            return el('button', {
                type: 'button', class: 'cw-card-row' + (cls ? ' ' + cls : ''), 'data-key': `card-${id}`, 'aria-pressed': String(id === cardAt),
                onclick: () => { if (id === cardAt) return; cardAt = id; render(); },
            }, el('strong', {}, cardMark(D.cards[id]), D.cards[id].title), el('span', {}, effectText(D.cards[id], id)), el('em', {}, tag));
        }));
        const id = cardAt;
        const card = D.cards[id];
        const played = ui.s.plan.cards.find(c => c.id === id);
        const unplay = () => { if (!act('unplay', id)) notice(txt('unplay.1', josa(U.unit, '이', '가'), josa(U.unit, '을', '를'))); render(); };
        let foot;
        if (card.target === 'front') {
            // The fronts it may go to, the one it is on pressed (pressed again, it comes back).
            const fronts = G.activeFronts(ui.s).filter(f => !card.fronts || card.fronts.includes(f));
            foot = el('div', { class: 'cw-card-foot', role: 'group', 'aria-label': txt('renderCardDeck.1', card.title, josa(card.title, '을', '를')) }, el('span', { class: 'cw-card-foot-label', 'aria-hidden': 'true' }, txt('renderCardDeck.2')), ...fronts.map(f => {
                const here = played && played.target === f;
                const blocked = !played && !G.canPlay(ui.s, id, f);
                return el('button', {
                    type: 'button', 'data-key': `send-${id}-${f}`, 'aria-pressed': String(Boolean(here)), 'aria-disabled': blocked ? 'true' : null, class: blocked ? 'is-off' : null,
                    onclick: () => {
                        if (here) return unplay();
                        if (blocked) { notice(ui.s.plan.command < card.cost ? txt('onclick.9', card.cost, ui.s.plan.command) : txt('onclick.10')); return; }
                        if (played) act('unplay', id);
                        act('play', id, f);
                        render();
                    },
                }, here ? `✓ ${D.fronts[f].short}` : D.fronts[f].short);
            }));
        } else if (played) {
            foot = el('div', { class: 'cw-card-foot' }, el('button', { type: 'button', 'data-key': `unplay-${id}`, onclick: unplay }, txt('renderCardDeck.3')));
        } else {
            const idle = card.needs === 'unrest' && !ui.s.unrest;
            const why = G.canPlay(ui.s, id) ? null
                : idle ? card.idle || null
                : ui.s.plan.command < card.cost ? txt('why.5', card.cost, ui.s.plan.command)
                : card.divisions < 0 ? txt('why.6', U.unit, -card.divisions) : null;
            foot = el('div', { class: 'cw-card-foot' + (why ? ' is-blocked' : '') },
                el('button', { type: 'button', class: 'cw-primary', 'data-key': `play-${id}`, disabled: !G.canPlay(ui.s, id), onclick: () => { act('play', id); render(); } }, idle ? txt('renderCardDeck.4', josa(U.unrest, '이', '가')) : txt('renderCardDeck.5', card.cost)),
                why ? el('p', { class: 'cw-note' }, why) : null);
        }
        const read = el('div', { class: 'cw-deck-read cw-card-read' + (played ? ' is-played' : ''), tabindex: '0', role: 'region', 'aria-label': card.title },
            el('h4', {}, cardMark(card), card.title, ' ', el('small', { class: 'cw-advisor' }, person(card.advisor))),
            el('p', { class: 'cw-effect' }, effectText(card, id)), markGuide(card),
            el('p', {}, card.text), card.witness ? witness(card.witness) : null, card.note ? el('p', { class: 'cw-note' }, card.note) : null,
            card.link ? el('p', { class: 'cw-note' }, link(card.link)) : null);
        // The order sits right under the rows it acts on (at the bottom it
        // was too far from the picked row: the owner, 2026-12-04); the
        // card's words follow.
        box.replaceChildren(head, list, foot, read);
    }

    // A card that stands on the map (the reserve, an air or tank army, the
    // train, a cavalry army) carries the map's mark beside its name, and its
    // read says so, so the card and the mark on the board read as one
    // (2026-12-04, the owner).
    const cardMark = card => { const m = markOf(card); return m ? MAP_MARKS[m].icon() : null; };
    const markGuide = card => markOf(card) ? el('p', { class: 'cw-card-mark' }, txt('markGuide.1'), cardMark(card), txt('markGuide.2')) : null;

    function renderCards() {
        const t = G.turnData(ui.s);
        $('cwCards').classList.toggle('is-deck', PHONE.matches);
        if (PHONE.matches) return renderCardDeck(t.cards.filter(id => G.cardOffered(ui.s, id)));
        const items = [cardsHead()];
        const grid = el('div', { class: 'cw-card-grid' });
        for (const id of t.cards) {
            if (!G.cardOffered(ui.s, id)) continue;
            const card = D.cards[id];
            const played = ui.s.plan.cards.find(c => c.id === id);
            let control;
            if (played) {
                control = el('button', { type: 'button', 'data-key': `unplay-${id}`, onclick: () => { if (!act('unplay', id)) notice(txt('onclick.11', josa(U.unit, '이', '가'), josa(U.unit, '을', '를'))); render(); } },
                    played.target ? txt('renderCards.1', D.fronts[played.target].short) : txt('renderCards.2'));
            } else if (card.target === 'front') {
                control = el('button', { type: 'button', onclick: () => { showPane('cwFronts'); const box = $('cwFronts'); box.scrollIntoView({ block: 'start' }); const first = box.querySelector(`[data-key^="${id}-"]`); if (first) first.focus({ preventScroll: true }); } },
                    PHONE.matches ? txt('renderCards.3') : txt('renderCards.4'));
            } else {
                const idle = card.needs === 'unrest' && !ui.s.unrest;
                // Why a card cannot be played is written under its button, not left to a hover.
                const why = G.canPlay(ui.s, id) ? null
                    : idle ? card.idle || null
                    : ui.s.plan.command < card.cost ? txt('why.7', card.cost, ui.s.plan.command)
                    : card.divisions < 0 ? txt('why.8', U.unit, -card.divisions) : null;
                const button = el('button', { type: 'button', 'data-key': `play-${id}`, disabled: !G.canPlay(ui.s, id), onclick: () => { act('play', id); render(); } }, idle ? txt('button.1', josa(U.unrest, '이', '가')) : txt('button.2', card.cost));
                control = why ? el('div', { class: 'cw-card-blocked' }, button, el('p', { class: 'cw-note' }, why)) : button;
            }
            grid.append(el('article', { class: 'cw-card' + (played ? ' is-played' : '') },
                el('h4', {}, cardMark(card), card.title, ' ', el('small', { class: 'cw-advisor' }, person(card.advisor))),
                el('p', { class: 'cw-effect' }, effectText(card, id)), markGuide(card),
                el('details', { class: 'cw-card-more' }, el('summary', {}, txt('renderCards.5')),
                    el('p', {}, card.text), card.witness ? witness(card.witness) : null, card.note ? el('p', { class: 'cw-note' }, card.note) : null,
                    card.link ? el('p', { class: 'cw-note' }, link(card.link)) : null),
                control));
        }
        $('cwCards').replaceChildren(...items, grid);
    }

    // How a dilemma came about, then the people who argue over it: the
    // first two face each other, the rest fold under them.
    function setting(c) {
        const text = glossed(c.text, new Set());
        if (!c.talk) return [el('p', {}, ...text, ' ', person(c.who))];
        const line = v => el('li', {}, v.who ? speaker(v.who) : el('strong', { class: 'cw-talk-as' }, v.as), el('q', {}, ...ui.sentences(v.text)));
        const more = c.talk.slice(2);
        return [el('p', {}, ...text), el('ul', { class: 'cw-talk' }, ...c.talk.slice(0, 2).map(line)),
            ...(more.length ? [el('details', { class: 'cw-talk-more' }, el('summary', {}, txt('setting.1', more.length)), el('ul', { class: 'cw-talk' }, ...more.map(line)))] : [])];
    }

    // What a way does at once, as chips: the stats, divisions and grain it
    // moves (its words below say the rest).
    function optionChips(o) {
        const chips = Object.entries(U.cardStats).filter(([k]) => o[k]).map(([k, label]) => [label, o[k]]);
        if (o.divisions) chips.push([U.unit, o.divisions]);
        if (o.food) chips.push([U.food, o.food]);
        return chips.length ? el('span', { class: 'cw-chips' }, ...chips.map(([label, n]) => el('span', { class: 'cw-chip ' + (n < 0 ? 'is-minus' : 'is-plus') }, `${label} ${signed(n)}`))) : null;
    }

    // A fork one of whose ways changes what a division is worth for the
    // rest of the war (D.quality's mods on that way's flag): every way of
    // it drawn as the army's strength this season and from the next, a
    // block a division, on one scale. So a lasting gain is seen against a
    // season's (the owner, 2027-01-01: the military specialists' fork
    // weighs on the whole war and was told in words alone; its chips
    // showed only what it costs).
    const qualityMods = o => ((D.quality && D.quality.mods) || []).filter(m => m.when && m.when.flag && m.when.flag === o.flag);
    function optionForce(o, c) {
        if (!c || !c.options.some(x => qualityMods(x).length)) return null;
        const turn = ui.s.turn;
        const left = D.turns.length - 1 - turn;
        if (left < 1) return null;
        const taken = c.options.find(x => x.id === ui.s.plan.choice);
        const count = ui.s.plan.divisions - ((taken && taken.divisions) || 0);
        // What a division is worth before this fork: the base and the ways already taken.
        const base = D.quality.base + D.quality.mods.filter(m => m.when && m.when.flag && ui.s.flags[m.when.flag]).reduce((a, m) => a + m.add, 0);
        const rowsOf = x => [
            { label: txt('optionForce.1'), n: count + (x.divisions || 0), q: base + qualityMods(x).filter(m => (m.when.turnMin || 0) <= turn).reduce((a, m) => a + m.add, 0) },
            { label: txt('optionForce.2', left), n: count, q: base + qualityMods(x).reduce((a, m) => a + m.add, 0) },
        ];
        const most = Math.max(...c.options.flatMap(x => rowsOf(x).map(r => r.n * r.q)));
        const num = v => String(Math.round(v * 100) / 100);
        return el('span', { class: 'cw-optforce', role: 'img', 'aria-label': rowsOf(o).map(r => `${r.label}: ${txt('optionForce.3', U.unit, r.n, num(r.q), num(r.n * r.q))}`).join(', ') },
            ...rowsOf(o).flatMap(r => [
                el('small', { class: 'cw-optforce-when' }, r.label),
                el('span', { class: 'cw-optforce-bar' }, el('span', { class: 'cw-optforce-fill' + (r.q > base ? ' is-more' : ''), style: `width:${(r.n * r.q / most * 100).toFixed(1)}%` }, ...Array.from({ length: r.n }, () => el('i', {})))),
                el('small', { class: 'cw-optforce-sum' }, txt('optionForce.3', U.unit, r.n, num(r.q), num(r.n * r.q))),
            ]));
    }

    function optionButton(o, key, pressed, onclick, c) {
        return el('button', { type: 'button', class: 'cw-option', 'data-key': key, 'aria-pressed': String(pressed), onclick },
            el('strong', {}, o.label), optionChips(o), el('span', {}, o.effect), optionForce(o, c));
    }

    // The season's decisions come one at a time: its incidents, then its
    // fork. One decided stays open as it was, its ways and what each does
    // in sight with the one taken pressed (another press changes it); one
    // not reached yet waits hidden.
    function decideNow() {
        const list = G.incidentsOf(ui.s).map(inc => [inc.id, Boolean(G.responseOf(ui.s, inc))]).concat([['choice', Boolean(ui.s.plan.choice)]]);
        const next = list.find(([, done]) => !done);
        return next ? next[0] : null;
    }

    // Chosen: on to the decision after it, brought under the bar (a phone
    // shows it in place of the one just decided), whether or not that one
    // is decided already (2026-12-30, the owner: an incident answered again
    // went past a fork chosen before, straight to the operations).
    function decidedNow(from) {
        const order = G.incidentsOf(ui.s).map(inc => inc.id).concat('choice');
        const now = order[order.indexOf(from) + 1];
        // The last of them chosen: the operations open at once, as the
        // next decision does (2026-12-30, the owner: five visitors of
        // sixteen pressed the fork's two ways in turn and left, the step's
        // button out of sight; and no pause on the way taken first).
        if (!now) return decideNow() === null ? stepTo('ops') : render();
        if (PHONE.matches) {
            deckAt = now;
            render();
            const step = document.querySelector(`[data-key="deck-${now}"]`);
            if (step) step.focus({ preventScroll: true });
            return;
        }
        render();
        const next = now === 'choice' ? $('cwChoice') : $('cwIncident').querySelector(`[data-decision="${now}"]`);
        if (!next) return;
        const pin = crumbPinned() ? crumb.getBoundingClientRect().bottom : 0;
        window.scrollBy({ top: next.getBoundingClientRect().top - pin - 8 });
    }

    // A phone shows the season's decisions one at a time in the screen's
    // height, the page held still (the owner's call, 2026-12-04: no
    // scrolling up and down between the story and the answers). A row of
    // steps over it moves between them (✓ on those decided), the story
    // and the voices scroll inside a box of their own, the answers sit at
    // its foot over the order bar; one chosen moves on to the next still
    // open (war.css 「A phone's decisions」, fitDeck).
    let deckAt = null;              // phone: the decision shown, an incident's id or 'choice' (screen state)
    let deckTurn = null;            // the season it was set in
    function deckShown() {
        const ids = G.incidentsOf(ui.s).map(inc => inc.id).concat('choice');
        if (deckTurn !== ui.s.turn || !ids.includes(deckAt)) { deckAt = decideNow() || ids[0]; deckTurn = ui.s.turn; }
        return deckAt;
    }
    function deckSteps() {
        const incs = G.incidentsOf(ui.s);
        const list = incs.map((inc, i) => [inc.id, incs.length > 1 ? txt('list.2', i + 1) : txt('list.3'), inc.title, Boolean(G.responseOf(ui.s, inc))])
            .concat([['choice', txt('list.4'), G.turnData(ui.s).choice.title, Boolean(ui.s.plan.choice)]]);
        const done = decideNow() === null;
        if (list.length < 2 && !done) return null;
        const shown = deckShown();
        return el('div', { class: 'cw-deck-steps', role: 'group', 'aria-label': txt('deckSteps.1') },
            ...(list.length > 1 ? list.map(([id, label, title, chosen]) => el('button', {
                type: 'button', 'data-key': `deck-${id}`, 'aria-pressed': String(id === shown), 'aria-label': `${label}: ${title}${chosen ? txt('deckSteps.2') : ''}`,
                onclick: () => { if (id === deckAt) return; deckAt = id; render(); },
            }, chosen ? `✓ ${label}` : label)) : []),
            done ? el('button', { type: 'button', class: 'cw-primary', 'data-key': 'decide-next', onclick: () => stepTo('ops') }, txt('deckSteps.3')) : null);
    }
    // A decision's parts as a phone lays them out.
    function deckParts(head, read, options) {
        return [deckSteps(), ...head, el('div', { class: 'cw-deck-read', tabindex: '0', role: 'region', 'aria-label': txt('deckParts.1') }, ...read), options].filter(Boolean);
    }

    // The shown decision (or the cards) fills the room between the pinned
    // crumb bar (the season's stats in one line under it) and the order bar.
    function fitDeck(again) {
        const boxes = [$('cwIncident'), $('cwChoice')];
        boxes.forEach(b => { b.style.height = ''; });
        $('cwCards').style.height = '';
        const on = ui.s && ui.s.phase === 'plan' && PHONE.matches && !$('cwCampaign').hidden;
        const box = on && ui.campTab === 'state' ? boxes.find(b => !b.hidden && b.classList.contains('is-deck'))
            : on && ui.campTab === 'cards' && $('cwCards').classList.contains('is-deck') ? $('cwCards') : null;
        // The page held still (war.css); a class, not :has(), so it is in force when measured.
        document.documentElement.classList.toggle('cw-deck-lock', Boolean(box));
        if (!box) return;
        const hud = $('cwPlay').querySelector('.cw-hud');
        const pin = crumbPinned() ? crumb.offsetHeight : 0;
        window.scrollBy({ top: (hud.offsetHeight ? hud : box).getBoundingClientRect().top - pin - 6, behavior: 'instant' });
        const room = window.innerHeight - box.getBoundingClientRect().top - $('cwCommand').offsetHeight;
        box.style.height = `${Math.max(220, Math.floor(room))}px`;
        // A bar still moving to its folded size (the reduced-motion rule gives every change a
        // transition) is measured again once it stops.
        const moving = again ? [] : [hud, $('cwCommand')].flatMap(x => (x.getAnimations ? x.getAnimations() : []));
        if (moving.length) Promise.all(moving.map(a => a.finished.catch(() => null))).then(() => fitDeck(true));
    }
    window.addEventListener('resize', () => window.requestAnimationFrame(() => fitDeck()));
    // The bars around it change height as the plan, a warning or a late font changes them.
    if (window.ResizeObserver) {
        const watch = new ResizeObserver(() => fitDeck());
        [$('cwCommand'), $('cwPlay').querySelector('.cw-hud'), crumb].filter(Boolean).forEach(x => watch.observe(x));
    }

    function choiceOptions(c) {
        return el('div', { class: 'cw-options', role: 'group', 'aria-label': c.title }, ...c.options.map(o => optionButton(o, `choice-${o.id}`, ui.s.plan.choice === o.id,
            () => { if (!act('choose', o.id)) { notice(tooMany()); return render(); } decidedNow('choice'); }, c)));
    }

    function renderChoice() {
        const c = G.turnData(ui.s).choice;
        const now = decideNow();
        const box = $('cwChoice');
        const deck = PHONE.matches;
        box.classList.toggle('is-deck', deck);
        if (deck && deckShown() !== 'choice') { box.hidden = true; return box.replaceChildren(); }
        const waits = !deck && now !== 'choice' && !ui.s.plan.choice;
        box.classList.toggle('is-folded', waits);
        if (waits) return box.replaceChildren();
        const head = [el('p', { class: 'games-kicker' }, ui.s.plan.choice ? txt('head.1') : txt('head.2')), el('h3', { id: 'cwChoiceTitle' }, c.title)];
        const read = [...(c.picture ? [figure(c.picture, 'cw-choice-picture')] : []), ...setting(c)];
        if (deck) return box.replaceChildren(...deckParts(head, read, choiceOptions(c)));
        // replaceChildren writes a null as the text "null".
        box.replaceChildren(...[...head, ...read, choiceOptions(c),
            now === null ? el('button', { type: 'button', class: 'cw-primary cw-step-next', 'data-key': 'decide-next', onclick: () => stepTo('ops') }, txt('renderChoice.1')) : null].filter(Boolean));
    }

    // The season's incidents: what happened, and the answers to each; a
    // season with two counts them in the kicker.
    function renderIncident() {
        const list = G.incidentsOf(ui.s);
        if (!list.length) return;
        const now = decideNow();
        const box = $('cwIncident');
        const deck = PHONE.matches;
        box.classList.toggle('is-deck', deck);
        const parts = (inc, i) => {
            const kicker = txt('parts.1', list.length > 1 ? ` ${list.indexOf(inc) + 1}/${list.length}` : '');
            return [[el('p', { class: 'games-kicker' }, G.responseOf(ui.s, inc) ? kicker : txt('parts.2', kicker)),
                el('h3', { id: i ? null : 'cwIncidentTitle' }, inc.title)],
            setting(inc),
            el('div', { class: 'cw-options', role: 'group', 'aria-label': inc.title }, ...inc.options.map(o => optionButton(o, `respond-${o.id}`, ui.s.plan.responses[inc.id] === o.id, () => {
                if (!act('respond', o.id)) {
                    const card = (o.bars || []).map(id => D.cards[id]).find(Boolean);
                    notice(card && ui.s.plan.cards.some(c => o.bars.includes(c.id)) ? txt('parts.3', card.title) : tooMany());
                    return render();
                }
                decidedNow(inc.id);
            })))];
        };
        if (deck) {
            const inc = list.find(x => x.id === deckShown());
            if (!inc) { box.hidden = true; return box.replaceChildren(); }
            return box.replaceChildren(...deckParts(...parts(inc, 0)));
        }
        const shown = list.filter(inc => now === inc.id || G.responseOf(ui.s, inc));
        box.replaceChildren(...shown.map((inc, i) => {
            const [head, read, options] = parts(inc, i);
            return el('div', { class: i ? 'cw-incident-next' : null, 'data-decision': inc.id }, ...head, ...read, options);
        }));
    }

    // The step a part of the season shows in: a wide screen keeps the
    // cards beside the operations.
    function tabOf(pane) {
        return pane === 'cards' && !PHONE.matches ? 'ops' : pane;
    }

    // The step that holds a part of the season (a node's id); opened from
    // a press, it starts from the top.
    function showPane(id, fromTop) {
        const pane = $(id) && $(id).closest('[data-pane]');
        if (!pane || tabOf(pane.dataset.pane) === ui.campTab) return;
        ui.campTab = tabOf(pane.dataset.pane);
        render();
        if (fromTop) toTop($('cwCampaign'));
    }

    $('cwTabs').addEventListener('click', e => {
        const tab = e.target.closest('button');
        if (!tab || tab.dataset.tab === ui.campTab) return;
        ui.campTab = tab.dataset.tab;
        render();
        toTop($('cwCampaign'));
    });
    PHONE.addEventListener('change', () => { if (ui.s) render(); });

    // A jump to where a step of the season is done. The fronts: their row
    // just under the map pinned on a phone, the open card below it.
    function go(target) {
        // A phone's decisions are shown one at a time in place: the first still open there.
        if (PHONE.matches && (target === 'cwIncident' || target === 'cwChoice')) {
            const open = target === 'cwChoice' ? 'choice' : (G.incidentsOf(ui.s).find(inc => !G.responseOf(ui.s, inc)) || {}).id;
            if (open) deckAt = open;
            ui.campTab = 'state';
            return render();
        }
        showPane(target);
        const card = target === 'cwFronts' && $(target).querySelector('article.cw-front');
        if (card) return revealCard(card);
        const box = $(target);
        if (box) box.scrollIntoView({ block: 'start', behavior: stillMotion() ? 'auto' : 'smooth' });
    }
})(window.WarScreen);
