/* Part of the war games' screen (war/ui/game.js): a battle's turn: the log of events, orders, the end of a turn and of a battle.
   The parts are one screen cut by subject; they share the object ui
   (window.WarScreen), which holds the state more than one part touches and
   the functions and values one part gives the others. */
(function (ui) {
    'use strict';

    const { txt, D, G, B, U, S, KEY, el, josa, $, PHONE, fallAt, canBack, FALL_MS, stillMotion, announce, notice, battleOnly, battleReport, save,
        act, soundAll, startGame, render, unveil, foughtText, meritsOf, foeName, fortOf, postOpen, startReplay, skipReplay, renderBattle, gainOf,
        featLeft, featMarches, focusSelected } = ui;
    Object.assign(ui, { eventLog, afterBattleAct, showBest, closeLeft, battleClose, autoHalt, takeBackOrder, lastOrder, cancel, endTurn });

    // The log in two parts: what changed the battle (falls, surrenders,
    // pockets, planes, arrivals), then the exchange of blows, folded when
    // the first part has anything. Pockets and their hunger in one line each.
    const MINOR = ['attack', 'move', 'wear', 'splash', 'water', 'starve', 'cut'];
    function eventLog(b) {
        const tags = type => b.events.filter(e => e.type === type).map(e => (b.units.find(u => u.id === e.id) || {}).tag).filter(Boolean);
        const sideOfId = id => { const u = b.units.find(x => x.id === id); return u && B.isPlayer(b, u) ? U.player : foeName(); };
        const major = eventLines(Object.assign({}, b, { events: b.events.filter(e => !MINOR.includes(e.type)) }));
        const cut = b.events.filter(e => e.type === 'cut');
        for (const side of [...new Set(cut.map(e => sideOfId(e.id)))]) {
            const list = cut.filter(e => sideOfId(e.id) === side).map(e => (b.units.find(u => u.id === e.id) || {}).tag);
            major.unshift(txt('eventLog.1', side, list.length, list.join('·')));
        }
        if (tags('starve').length) major.push(txt('eventLog.2', tags('starve').join('·')));
        const minor = eventLines(Object.assign({}, b, { events: b.events.filter(e => ['attack', 'move', 'wear', 'splash', 'water'].includes(e.type)) }));
        const list = lines => el('ol', { class: 'cw-battle-log' }, ...lines.map(t => el('li', {}, t)));
        if (!major.length) return [list(minor)];
        return [list(major), minor.length ? el('details', { class: 'cw-battle-more' }, el('summary', {}, txt('eventLog.3', minor.length)), list(minor)) : null].filter(Boolean);
    }

    // A line turned, in the board's words: what it costs the defenders.
    const turnedLine = (b, id) => txt('turnedLine.1', josa(b.def.lines[id].name, '을', '를'), fortOf(b.def, id));
    ui.turnedLine = turnedLine;
    function eventLines(b) {
        const name = id => (b.units.find(u => u.id === id) || {}).name;
        return b.events.map(e => {
            if (e.type === 'attack') return txt('eventLines.1', name(e.from), name(e.to), e.dmg, e.counter ? txt('eventLines.2', e.counter) : '');
            if (e.type === 'move') return txt('eventLines.3', josa(name(e.id), '이', '가'));
            if (e.type === 'fall') return txt('eventLines.4', josa(name(e.id), '이', '가'));
            if (e.type === 'water') return txt('eventLines.5', name(e.id), e.dmg);
            if (e.type === 'turned') return turnedLine(b, e.line);
            if (e.type === 'wear') return txt('eventLines.6', B.terrain(b, e.r, e.c).name);
            if (e.type === 'reserve') return txt('eventLines.7', b.def.reserveName, b.def.sectors[e.sector].name);
            if (e.type === 'tide') return txt('eventLines.8', b.def.ford);
            if (e.type === 'feat') return txt('eventLines.9', name(e.id), b.units.find(u => u.id === e.id).feat.name);
            if (e.type === 'driven') return txt('eventLines.10', josa(name(e.id), '이', '가'), e.dmg);
            if (e.type === 'rally') return txt('eventLines.11', name(e.id), e.heal);
            if (e.type === 'gift') return txt('eventLines.12', name(e.id), b.units.find(u => u.id === e.id).gift.name, e.heal ? txt('eventLines.13', e.heal) : e.to ? txt('eventLines.14', josa(name(e.to), '을', '를')) : e.from ? txt('eventLines.15') : txt('eventLines.16'));
            if (e.type === 'fallback') return e.pushed ? txt('eventLines.17', josa(name(e.id), '이', '가')) : txt('eventLines.18', josa(name(e.id), '이', '가'));
            if (e.type === 'ace') { const w = (b.wings || []).find(x => x.id === e.wing); return `◆ ${w.ace.who[0]}: 「${w.ace.name}」.`; }
            if (e.type === 'ambush') return txt('eventLines.19', josa(name(e.id), '이', '가'), josa(name(e.to), '을', '를'));
            if (e.type === 'surrender') return e.gone ? txt('eventLines.20', josa(name(e.id), '이', '가')) : txt('eventLines.21', josa(name(e.id), '이', '가'), josa(U.player, '으로', '로'));
            if (e.type === 'cut') return txt('eventLines.22', josa(name(e.id), '이', '가'));
            if (e.type === 'relieved') return txt('eventLines.23', name(e.id));
            if (e.type === 'starve') return txt('eventLines.24', name(e.id), e.dmg);
            if (e.type === 'splash') return e.prep ? txt('eventLines.25', name(e.to), e.dmg) : txt('eventLines.26', name(e.to), e.dmg);
            if (e.type === 'arrive') return txt('eventLines.27', josa(name(e.id), '이', '가'));
            if (e.type === 'cover') return txt('eventLines.28', josa(e.by, '이', '가'));
            if (e.type === 'dogfight') return e.left > 0 ? txt('eventLines.29', foeName(), e.foe) : txt('eventLines.30', foeName(), josa(e.foe, '이', '가'));
            if (e.type === 'air-off') return txt('eventLines.31', foeName(), josa(e.by || txt('eventLines.32'), '이', '가'));
            if (e.type === 'air' && e.wing) return txt('eventLines.33', josa(e.by, '이', '가'), josa(name(e.id), '을', '를'), e.dmg, e.loss);
            if (e.type === 'air') return txt('eventLines.34', josa(e.by || (e.mine ? txt('eventLines.35', U.player) : txt('eventLines.36', foeName())), '이', '가'), josa(name(e.id), '을', '를'), e.dmg);
            if (e.type === 'weather') return e.name ? txt('eventLines.37', e.name) : txt('eventLines.38', josa(e.was, '이', '가'));
            if (e.type === 'raised') return txt('eventLines.39', josa(name(e.id), '이', '가'));
            return '';
        }).filter(Boolean);
    }

    function afterBattleAct(text) {
        const b = ui.s.battle;
        const u = ui.selected && B.byId(b, ui.selected);
        ui.endArmed = false;
        if (!u || (u.acted && !B.canMove(b, u)) || u.hp <= 0) ui.selected = null;
        if (battleOver()) return;
        const said = text + b.events.filter(e => e.type === 'turned').map(e => `. ${turnedLine(b, e.line)}`).join('')
            + b.events.filter(e => e.type === 'surrender').map(e => txt('said.1', josa(b.units.find(x => x.id === e.id).name, '이', '가'))).join('');
        renderBattle();
        focusSelected();
        announce(said);
    }

    // A browser's best at each battle (its merit stars, then the fewest
    // turns), kept beside the save and shown on the list of battles.
    const BEST_KEY = KEY + '-best';
    function bestOf() {
        try { return JSON.parse(localStorage.getItem(BEST_KEY)) || {}; } catch (_) { return {}; }
    }
    function keepBest(b) {
        const r = ui.s.battles[b.def.id];
        if (!r || r.assumed || r.result !== 'won') return;
        const merits = meritsOf(b.def, b, r);
        const stars = merits.filter(m => m.got).length;
        const best = bestOf(), was = best[b.def.id];
        if (was && (was.stars > stars || (was.stars === stars && was.turns <= r.turns))) return;
        best[b.def.id] = { stars, of: merits.length, turns: r.turns };
        try { localStorage.setItem(BEST_KEY, JSON.stringify(best)); } catch (_) { /* not kept */ }
    }
    // The list of battles under the game (「전투 하나만 해 보기」): each card's best.
    function showBest() {
        const best = bestOf();
        document.querySelectorAll('.cw-battle-pick-card').forEach(card => {
            const id = (card.getAttribute('href') || '').split('/').filter(Boolean).pop();
            const r = best[id];
            const small = card.querySelector('small');
            if (!r || !small || small.querySelector('.cw-pick-best')) return;
            small.append(el('b', { class: 'cw-pick-best', 'aria-label': txt('showBest.1', r.stars, r.of, r.turns) }, txt('showBest.2', '★'.repeat(r.stars), '☆'.repeat(Math.max(0, r.of - r.stars)), r.turns)));
        });
    }

    // A battle just ended: the war's outcome, or the season it was fought
    // in, settled.
    function battleOver() {
        if (ui.s.phase === 'battle' && !ui.upNext) return false;
        ui.selected = null;
        ui.inspected = null;
        ui.battleEnded = true;
        ui.verdictAt = null;
        if (S.has) S.play(ui.s.battle.result === 'won' ? 'won' : 'lost', Math.max(0, ui.soundUntil - performance.now()) + 300);
        keepBest(ui.s.battle);
        render();
        // The verdict shows on the board: bring it into view (a phone was scrolled to the actions).
        window.requestAnimationFrame(() => { const w = document.querySelector('#cwBattle .cw-grid-scroll'); if (w && !$('cwBattle').hidden) w.scrollIntoView({ block: PHONE.matches ? 'center' : 'nearest' }); });
        announce(`${ui.s.battle.def.title}: ${ui.s.battle.result === 'won' ? txt('battleOver.1') : txt('battleOver.2')}. ` + (gainOf(ui.s.battle) ? `${gainOf(ui.s.battle).title}: ${gainOf(ui.s.battle).lines.join(', ')}. ` : '') + eventLines(ui.s.battle).join(' '));
        return true;
    }

    // The ended battle's closing row: how it went, and once the last
    // falls have played, the way on.
    // How long the ended battle's last falls have still to play.
    function closeLeft(b) {
        const falls = b.events.filter(e => e.type === 'fall');
        return stillMotion() ? 0 : Math.max(0, ...falls.map(e => FALL_MS - (performance.now() - (fallAt.get(e) || performance.now()))));
    }

    function battleClose(b) {
        const left = closeLeft(b);
        if (left > 0) window.setTimeout(() => { if (ui.battleEnded) renderBattle(); }, left + 30);
        const final = ui.s.phase === 'done';
        const said = el('p', {}, el('strong', {}, foughtText({ result: b.result, turns: b.turn, held: b.held })), b.result === 'won' ? null : ` · ${lostWhy(b)}`);
        if (left > 0) return el('div', { class: 'cw-battle-actions cw-battle-close' }, said);
        const share = el('button', { type: 'button', 'data-key': 'share', onclick: () => shareBattle(b) }, txt('share.1'));
        // A battle played alone ends here: again, another, the whole war.
        // (A prelude won goes on to the season's battle it leads to, as in the war: the two are one fight. 「다시 하기」 there starts from the prelude.)
        const on = battleOnly && ui.upNext && b.result === 'won';
        if (battleOnly) return el('div', { class: 'cw-battle-actions cw-battle-close' }, said,
            on ? el('button', { type: 'button', class: 'cw-primary', 'data-key': 'leave', onclick: leaveBattle }, `${ui.upNext.def.title} →`) : null,
            el('button', { type: 'button', class: b.result === 'won' ? '' : 'cw-primary', 'data-key': 'again', onclick: () => { const again = G.rehearse(battleOnly); battleReport.begin(again); startGame(again, true); announce(txt('onclick.16', b.def.title)); } }, txt('battleClose.1')),
            el('a', { class: 'cw-close-link', href: `/games/${D.id}/#cwBattlePick` }, txt('battleClose.2')),
            el('a', { class: b.result === 'won' && !on ? 'cw-close-link cw-primary' : 'cw-close-link', href: `/games/${D.id}/` }, txt('battleClose.3')),
            share);
        return el('div', { class: 'cw-battle-actions cw-battle-close' }, said,
            el('button', { type: 'button', class: 'cw-primary', 'data-key': 'leave', onclick: leaveBattle }, ui.upNext ? `${ui.upNext.def.title} →` : final ? txt('battleClose.4') : txt('battleClose.5')),
            share);
    }

    // The battle's result to pass on: the phone's share sheet where there
    // is one, the clipboard otherwise. The link is the battle's own page
    // (its picture in the preview), or the war's for a battle without one.
    async function shareBattle(b) {
        const id = b.def.id;
        const path = D.promo && D.promo.battles[id] ? `/games/${D.id}/battle/${id}/` : `/games/${D.id}/`;
        const url = location.origin + path;
        const text = txt('text.11', D.title, b.def.title, b.result === 'won' ? txt('text.12', b.turn) : txt('text.13'));
        if (navigator.share) {
            try { await navigator.share({ title: b.def.title, text, url }); } catch (_) { /* closed */ }
            return;
        }
        try {
            await navigator.clipboard.writeText(`${text} ${url}`);
            notice(txt('shareBattle.1'));
        } catch (_) {
            window.prompt(txt('shareBattle.2'), `${text} ${url}`);
        }
    }

    // Why a battle was lost: its post taken, its units gone, or its time run out.
    function lostWhy(b) {
        const def = b.def;
        const taken = B.postsOf(def).filter(x => { const u = B.unitAt(b, ...x.at); return u && B.isEnemy(b, u); });
        if (taken.length >= (def.breach || 1)) return txt('lostWhy.1', josa(foeName(), '이', '가'), taken.map(x => x.name).join('·'));
        if (!b.units.some(u => u.hp > 0 && B.isPlayer(b, u))) return txt('lostWhy.2', josa(U.playerUnits, '이', '가'));
        const names = def.goals.map(g => g.name);
        if (def.goalsAll) return txt('lostWhy.3', def.turnLimit, names.slice(0, -1).map(n => josa(n, '과', '와') + ' ').join(''), names[names.length - 1]);
        return txt('lostWhy.4', def.turnLimit, names.slice(0, -1).map(n => josa(n, '이나', '나') + ' ').join(''), names[names.length - 1]);
    }

    function leaveBattle() {
        ui.battleEnded = false;
        // A prelude's verdict read: the season's own battle, already opened.
        if (ui.upNext) {
            ui.s.battle = ui.upNext;
            ui.upNext = null;
            S.play('battle');
            render();
            $('cwBattle').scrollIntoView({ block: 'start' });
            announce(ui.s.battle.def.title);
            return;
        }
        if (ui.s.phase === 'done') {
            if (ui.s.outcome.kind === 'won') S.play('end.won');
            render();
            $('cwOutcome').scrollIntoView({ block: 'start' });
            announce(ui.s.outcome.title);
            return;
        }
        unveil();
        announce(txt('leaveBattle.1', G.turnData(ui.s).date));
    }

    // A unit that has moved with no one in reach and no feat to use halts
    // at once; taking back its move takes the halt back with it.
    function autoHalt(u) {
        const b = ui.s.battle;
        if (ui.s.phase !== 'battle' || b.result || !u || u.hp <= 0 || u.acted || !u.moved || B.targets(b, u).length) return false;
        if (featLeft(b, u) && !B.featBlock(b, u)) return false;
        return act('b:wait', u.id, 'auto');
    }

    // The order cancelled: the last one this turn, back to the turn's start.
    // The state is the log replayed, so the events left on it are old: they
    // show without playing again. The unit whose order it was is picked.
    function takeBackOrder() {
        let back = canBack() ? G.takeBack(ui.s) : null;
        if (!back) return false;
        // A march's feat and its move went in one press: they come back together.
        if (marchPair(back.state.log, back.order)) back = G.takeBack(back.state) || back;
        const prior = ui.bVoice;
        ui.s = back.state;
        save();
        for (const e of ui.s.battle.events) fallAt.set(e, -1e9);
        if (prior.b) ui.bVoice = Object.assign({}, prior, { b: ui.s.battle });
        const u = B.byId(ui.s.battle, back.order[1]);
        ui.selected = u && B.isPlayer(ui.s.battle, u) && u.hp > 0 && (!u.acted || B.canMove(ui.s.battle, u)) ? u.id : null;
        ui.inspected = null;
        ui.endArmed = false;
        renderBattle();
        focusSelected();
        announce(txt('takeBackOrder.1', u ? u.name + txt('takeBackOrder.2') : '', ORDER_WORDS[back.order[0]] || txt('takeBackOrder.3')));
        return true;
    }
    const ORDER_WORDS = { 'b:move': txt('ORDER_WORDS.1'), 'b:attack': txt('ORDER_WORDS.2'), 'b:wait': txt('ORDER_WORDS.3'), 'b:feat': txt('ORDER_WORDS.4'), 'b:undo': txt('ORDER_WORDS.5'), 'b:cover': txt('ORDER_WORDS.6'), 'b:sortie': txt('ORDER_WORDS.7') };
    ui.ORDER_WORDS = ORDER_WORDS;
    // The order a take-back would undo (a halt the screen gave on its own goes with its move).
    function lastOrder() {
        const log = ui.s.log;
        const last = log[log.length - 1] || [];
        const auto = last[0] === 'b:wait' && last[2] === 'auto' && log.length > 1 && log[log.length - 2][0] === 'b:move';
        const order = auto ? log[log.length - 2] : last;
        const before = log.slice(0, log.length - (auto ? 2 : 1));
        return marchPair(before, order) ? before[before.length - 1] : order;
    }
    // A move straight after the same unit's march feat (the one press of a
    // march's tile): the feat is the order a take-back undoes with it.
    function marchPair(log, order) {
        const prev = log[log.length - 1];
        if (!order || order[0] !== 'b:move' || !prev || prev[0] !== 'b:feat' || prev[1] !== order[1] || prev.length > 2) return false;
        const u = ui.s.battle && B.byId(ui.s.battle, order[1]);
        return Boolean(u && featMarches(u));
    }

    // Right click or Esc: a unit the player picked that has not just acted
    // is let go; otherwise (none picked) the last order is taken back.
    function cancel() {
        // An armed feat is let go first: nothing was spent.
        if (ui.featArmed) { ui.featArmed = null; renderBattle(); focusSelected(); return; }
        if (ui.wingArmed) { ui.wingArmed = null; renderBattle(); return; }
        const last = ui.s.log[ui.s.log.length - 1];
        const own = ui.selected && last && last[1] === ui.selected;
        if ((ui.selected || ui.inspected) && !own) { ui.selected = null; ui.inspected = null; ui.endArmed = false; renderBattle(); return; }
        takeBackOrder();
    }

    // With units still to act, or the post left open, the first press only
    // arms the button.
    // A unit with something left to do this turn: it can still move, or an
    // enemy stands in its reach. A unit that moved and has no one to strike
    // is done; a feat unused is not a thing left undone (it waits its turn).
    const hasWork = (b, u) => B.isPlayer(b, u) && u.hp > 0 && !u.acted && (B.canMove(b, u) || B.targets(b, u).length > 0);
    ui.hasWork = hasWork;

    function endTurn() {
        if (skipReplay()) return;
        const ready = ui.s.battle.units.some(u => hasWork(ui.s.battle, u));
        const open = postOpen(ui.s.battle);
        if ((ready || open) && !ui.endArmed) {
            ui.endArmed = true;
            renderBattle();
            notice(open ? txt('endTurn.1', josa(open.name, '이', '가'), josa(foeName(), '이', '가')) : txt('endTurn.2'));
            return;
        }
        ui.endArmed = false;
        // The warning that armed the press is answered: off the screen.
        window.clearTimeout(ui.noticeTimer);
        if ($('cwNotice')) $('cwNotice').hidden = true;
        const fought = ui.s.battle;
        const snap = new Map(fought.units.map(u => [u.id, { r: u.r, c: u.c, hp: u.hp }]));
        if (!act('b:end')) return;
        ui.selected = null;
        ui.inspected = null;
        if (ui.s.phase !== 'battle' || ui.upNext) soundAll(fought);
        if (battleOver()) return;
        if (ui.s.battle === fought) startReplay(fought, snap);
        if (!ui.replay) soundAll(fought);
        renderBattle();
        announce(txt('endTurn.3', ui.s.battle.turn) + eventLines(ui.s.battle).join(' '));
    }
})(window.WarScreen);
