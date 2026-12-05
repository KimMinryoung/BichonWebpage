/* Screen of the war games (first: 「붉은 전선 1918–1920」): campaign HUD, the
   strategic map's own layer over the server-rendered basemap, front orders,
   advisor cards, the season's dilemma, the review against history, the
   battle grid and the outcome. The page names its scenario
   (#cwPlay[data-scenario], registered in window.WarScenarios); the rules are
   war/engine.js and war/battle.js, the scenario's words for its things are
   its ui section. */
(function () {
    'use strict';

    // The screen's words are data (data/war/text.json through /games/war-text.js,
    // services/war-text.js): txt(key, …values) is the text of key with {0}, {1}…
    // filled in. No Korean is written here but josa's particles and the few
    // names looked up in a scenario (tests/unit/war-text.js).
    const WORDS = window.WarText || {};
    const txt = (key, ...values) => (WORDS[key] === undefined ? key : WORDS[key].replace(/\{\{|\}\}|\{(\d+)(?::[^}]*)?\}/g, (m, i) => (m === '{{' ? '{' : m === '}}' ? '}' : String(values[i]))));
    const D = window.WarScenarios[document.getElementById('cwPlay').dataset.scenario];
    const G = window.WarEngine.create(D);
    const B = window.WarBattle;
    const A = window.WarArt.create(D);
    const U = D.ui;
    // The scenario's sounds (ui.sounds, war/ui/sound.js); silent without them.
    const S = window.WarSound.create(U.sounds);
    // The scenario's palette (ui.theme, war.css .cw-theme-*): the enemy's
    // colours on the board and on the history map.
    if (U.theme) document.querySelector('.cw-shell').classList.add('cw-theme-' + U.theme);
    // The plain words for the bar's two numbers and a division's share (ui.words).
    const W = Object.assign({ strength: txt('W.1'), pressure: txt('W.2'), perDivision: txt('W.3', U.unit) }, U.words);
    const KEY = U.save;
    const { el, svg, link, picture, signed, josa, textWidth, NEW_TAB } = window.WarDom;
    const { CELL, star, starIcon, planeGlyph, unitPicture, MAP_MARKS, markOf } = window.WarGlyphs;
    const FED = D.economy.food.fed;      // a starving division's share of its strength
    const $ = id => document.getElementById(id);

    let s = null;
    let reviewSeen = false;         // the review before the battle was read
    let historyMap = false;         // the map shows history's control layer
    let selected = null;            // battle: the selected Red unit id
    let inspected = null;           // battle: the White unit whose reach is shown
    let tilePicked = null;          // battle: the tile whose ground is shown ({ r, c }), with no unit picked
    let supplyShown = false;
    let lessonFor = null;           // battle: the board whose lesson (def.lesson) is being shown
    let lessonParts = { own: false, basics: false }; // battle: which lessons that board shows (its own, the basics)
    const lessonAck = new Set();    // battle: the lesson's steps the player has answered        // battle: the supply roads drawn bold with the tiles that shut them (screen state)
    let wingArmed = null;           // battle: the air wing picked (def.wings; screen state)
    let featWhy = null;             // battle: the unit whose waiting feat was pressed, so the reason shows (screen state)
    let featArmed = null;           // battle: the unit whose feat is armed (screen state; an aimed one waits for its target, any other for a second press)
    let menaceAll = false;          // battle: every White unit's reach shown at once
    let endArmed = false;           // battle: 「턴 종료」 pressed once with units still to act
    let lit = null;                 // the front whose card the pointer or focus is on
    let picked = null;              // plan: the front whose card is open
    let pickedTurn = null;          // the season it was picked in
    let frontBoxes = {};            // map: each active front's extent, in map units
    let fitKey = null;              // the season and width the map was last fitted for
    const NARROW = window.matchMedia('(max-width: 900px)');
    // A phone reads a season and a battle in tabs: the screen's parts are
    // marked data-pane, the box carries the open one as data-tab (war.css
    // hides the rest there); a wider screen shows them all.
    const PHONE = window.matchMedia('(max-width: 720px)');
    // A season is read in steps at every width: its scene, its decisions,
    // its operations (a phone splits the cards off them).
    let peek = false;               // the dev preview's ?at= (peekAt): nothing saved
    let campTab = 'scene';          // plan: 장면 · 결정 · 작전 · 카드
    let tabTurn = null;             // the season the tab was set in (a new one opens on 상황)
    let battleTab = 'field';        // battle: 전장 · 현황 · 지시
    let tabBattle = null;           // the battle it was set in
    // The map's entrance: the attackers march in when a season opens, and
    // in its review the beaten are trampled and the winners surge on. It
    // plays once per season and phase, from when the map is first seen;
    // a re-render inside it carries on where it was (--since).
    const MOTION_MS = 3200;
    let motion = { key: null, at: null };
    // A season just sent opens on the map alone, its result playing; the
    // review comes after a press once it has played (unveilTimer polls).
    let unveiling = false;
    let unveilTimer = null;
    // Battle: when each fall or attack event was first drawn, so a unit's
    // breaking or lunge plays once however often the board is redrawn.
    const fallAt = new WeakMap();
    // A battle just ended stays on its board, its last blows and falls
    // playing, until a press moves on (battleOver, leaveBattle).
    let battleEnded = false;
    // When the ended battle's verdict first showed on its board, so the
    // stamp plays once however often the board is redrawn.
    let verdictAt = null;
    // A season's prelude just ended (Kuban before Kursk): the engine has
    // already opened the season's own battle, kept here while the ended
    // board stays as s.battle for its verdict (act, leaveBattle).
    let upNext = null;
    // The log's length when that battle opened: the prelude's last order
    // is not the new board's to take back.
    let backFloor = 0;
    const canBack = () => G.canTakeBack(s) && s.log.length > backFloor;
    const FALL_MS = 1300;
    const LUNGE_MS = 600;
    // The player's own blow stays drawn this long, then the board is drawn
    // again without it; the White turn's blows stay until the next order.
    const BLOW_MS = 1500;
    let blowTimer = null;
    const stillMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    // The air war flown over the board (war/ui/air.js); airTimer draws the
    // board again once its planes have gone.
    const AIR = window.WarAir.create({ fallAt, still: stillMotion, badge });
    let airTimer = null;
    // A raid's sound has its bang when the bombs burst on the board.
    const airPeaks = () => (stillMotion() ? null : { air: window.WarAir.HIT });
    const mapEl = $('cwMap');
    const points = JSON.parse(mapEl.dataset.points);
    const phases = JSON.parse(mapEl.dataset.phases || '[]');
    // The resources left this season ride in the page's crumb bar, which
    // pins to the top while a season is being planned.
    const crumb = document.querySelector('.games-crumb');
    // On a phone the country's gauges ride in it too, as its second row
    // (the HUD box below then gives way).
    const crumbStatus = document.createElement('div');
    crumbStatus.className = 'cw-crumb-status';
    crumb.appendChild(crumbStatus);

    // ── Helpers ──



    function person(who) {
        const side = who && (D.portraits[who[1]] || {}).side;
        return who ? el('a', Object.assign({ href: '/commulingo/people/' + who[1], class: 'cw-person' + (side ? ' is-' + side : '') }, NEW_TAB), picture(A.portrait(who[1])), who[0]) : null;
    }

    // A faction as a chip like a person's: its shield (the map's) and its
    // name, in its side's colour, so an enemy is known at a glance.
    function factionChip(fid, name) {
        const f = D.factions[fid];
        return el('span', { class: 'cw-person cw-faction is-' + f.kind }, picture(A.shield(fid, f)), name || f.short);
    }


    // What a speaker was at this season (scenario roles: a title, or
    // [turn id, title] pairs from the season it holds).
    function roleOf(id) {
        const r = (D.roles || {})[id];
        if (!r || typeof r === 'string') return r || null;
        const at = s ? s.turn : 0;
        let out = null;
        for (const [turn, title] of r) if (D.turns.findIndex(t => t.id === turn) <= at) out = title;
        return out;
    }

    // A picture of the time (scenario pictures): the photo, poster or
    // painting with its caption and where it was found; an 800px copy for
    // phones when the scenario has one.
    function figure(id, cls) {
        const p = D.pictures && D.pictures[id];
        if (!p) return null;
        const src = `${D.pictureDir}${id}-v1.webp`;
        const small = p.sm ? Math.round(p.poster ? p.w * 600 / p.h : Math.min(800, p.w)) : 0;
        return el('figure', { class: 'cw-figure' + (p.poster ? ' is-poster' : '') + (cls ? ' ' + cls : '') },
            el('img', {
                src, width: p.w, height: p.h, alt: p.caption, decoding: 'async',
                srcset: small ? `${D.pictureDir}${id}-v1-sm.webp ${small}w, ${src} ${p.w}w` : null,
                sizes: small ? (p.poster ? '(max-width: 720px) 45vw, 260px' : '(max-width: 720px) 100vw, 760px') : null,
            }),
            el('figcaption', {}, p.caption, ' · ', el('a', Object.assign({ href: p.credit[1] }, NEW_TAB), p.caption.includes(p.credit[0]) ? txt('figure.1') : p.credit[0])));
    }

    // One voice of the time in its own words, with where it was written.
    function witness(v, seen) {
        const name = v.who ? el('a', Object.assign({ href: '/commulingo/people/' + v.who[1] }, NEW_TAB), v.who[0]) : v.as;
        return el('blockquote', { class: 'cw-witness' },
            el('p', {}, ...glossed(v.text, seen || new Set())),
            el('footer', {}, el('strong', {}, name), ' · ', link(v.src)));
    }

    function speaker(who) {
        const role = roleOf(who[1]);
        return el('span', { class: 'cw-speaker' }, person(who), role ? el('small', {}, role) : null);
    }

    // The scenario's glossary on a story's words: the first time a term
    // shows in one block it is a button that unfolds a line on it (a
    // title alone never shows on a phone). Longest terms match first.
    // A rule's word (rule: true) stays out of the stories: there the word is only a word.
    const glossary = (D.glossary || []).filter(g => !g.rule).sort((a, b) => b.term.length - a.term.length);
    const glossRe = glossary.length ? new RegExp(glossary.map(g => g.term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|'), 'g') : null;
    const glossOpen = new Set();
    let reviewGlossed = new Set();   // the review's terms already glossed
    function glossed(text, seen) {
        if (!glossRe || typeof text !== 'string') return [text];
        const out = [];
        let last = 0;
        for (const m of text.matchAll(glossRe)) {
            const g = glossary.find(x => x.term === m[0]);
            if (seen.has(g.term)) continue;
            seen.add(g.term);
            out.push(text.slice(last, m.index));
            const open = glossOpen.has(g.term);
            const note = el('span', { class: 'cw-gloss', hidden: !open }, g.gloss, g.href ? ' ' : null, g.href ? el('a', Object.assign({ href: g.href }, NEW_TAB), txt('note.1')) : null);
            out.push(el('button', {
                type: 'button', class: 'cw-term', 'aria-expanded': String(open),
                onclick: e => {
                    const on = note.hidden;
                    note.hidden = !on;
                    e.currentTarget.setAttribute('aria-expanded', String(on));
                    if (on) glossOpen.add(g.term); else glossOpen.delete(g.term);
                },
            }, m[0]), note);
            last = m.index + m[0].length;
        }
        out.push(text.slice(last));
        return out;
    }

    function announce(text) {
        $('cwAnnouncement').textContent = '';
        window.setTimeout(() => { $('cwAnnouncement').textContent = text; }, 30);
    }

    // A notice the player must see as well as hear: why an order was
    // refused, a warning, a thing done off the screen. It is announced and
    // shown for a few seconds in a bar pinned over the foot of the screen
    // (pressing it puts it away).
    let noticeTimer = null;
    function notice(text) {
        announce(text);
        let bar = $('cwNotice');
        if (!bar) {
            bar = el('button', { type: 'button', id: 'cwNotice', class: 'cw-notice', 'aria-hidden': 'true', tabindex: '-1', onclick: () => { bar.hidden = true; } });
            document.body.append(bar);
        }
        bar.textContent = text;
        bar.hidden = false;
        window.clearTimeout(noticeTimer);
        noticeTimer = window.setTimeout(() => { bar.hidden = true; }, 3200);
    }

    function markTab(box, tab) {
        if (tab) box.dataset.tab = tab; else delete box.dataset.tab;
        box.querySelectorAll('.cw-tabs button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.tab === tab)));
    }

    // A tab opened with the screen scrolled past its top starts from the
    // top, under the crumb bar when that is pinned.
    function toTop(box) {
        const pin = crumb.classList.contains('has-status') ? crumb.getBoundingClientRect().bottom : 0;
        const top = box.getBoundingClientRect().top;
        if (top < pin) window.scrollBy({ top: top - pin });
    }

    // One battle alone (engine rehearse): the war before it played as
    // history chose, nothing saved or reported. A battle's own page
    // (/games/<id>/battle/<battle>/, #cwPlay data-battle) is a visitor's way
    // in; ?battle=<id> the developer's, ?battle alone listing them all.
    const battleOnly = $('cwPlay').dataset.battle || null;
    const practice = Boolean(battleOnly) || new URLSearchParams(location.search).has('battle');

    // The play log goes to the server as the war moves on (war/ui/report.js).
    const report = practice ? { begin() {}, track() {}, leave() {}, retried() {} } : window.WarReport.create(D.id, KEY);
    if (!practice) try { report.resume(localStorage.getItem(KEY)); } catch (_) { /* nothing kept */ }
    // A battle on its own page is reported on its own (war_battle_plays);
    // the developer's ?battle= is not.
    const battleReport = battleOnly ? window.WarReport.createBattle(D.id, battleOnly, G.serialize) : null;
    window.addEventListener('pagehide', () => {
        if (!s) return;
        if (battleReport) battleReport.leave(s);
        else report.leave(s, G.serialize(s));
    });

    function save() {
        if (battleReport) battleReport.track(s);
        if (practice || peek) return;
        const text = G.serialize(s);
        try { localStorage.setItem(KEY, text); } catch (_) { /* play continues unsaved */ }
        report.track(s, text);
    }

    function act(name, ...args) {
        const was = s.battle;
        const ok = G.act(s, name, ...args);
        if (ok) save();
        if (ok && was && was.result && s.phase === 'battle' && s.battle !== was) { upNext = s.battle; s.battle = was; backFloor = s.log.length; }
        if (ok) heard(name, args);
        if (ok && name.startsWith('b:') && name !== 'b:end' && s.battle) for (const e of s.battle.events) if (e.type === 'turned') notice(turnedLine(s.battle, e.line));
        if (ok && PLAN_ORDERS.includes(name)) brief.read = true;
        return ok;
    }
    // Orders on the fronts: the first of a season folds its brief on a phone.
    const PLAN_ORDERS = ['alloc', 'commissar', 'play', 'unplay'];

    // The sound of an order the rules took. A card sent to a front (or
    // moved to another: unplay, then play) sounds play.<card>. A player's
    // battle order sounds its
    // events at once; the enemy's turn (b:end) opens with its own cue and
    // its events sound with the playback (startReplay), or at once when
    // nothing is played back. soundUntil: when the last of them sounds, so
    // the verdict's cue (battleOver) comes after.
    // The planning table: a unit sent or pulled (alloc), a commissar sent,
    // a fork decided (choose), an incident answered (respond), the next
    // season opened (next). A card or a commissar taken back sounds unplay,
    // unless it is put down again in the same press (moved: only that sounds).
    let soundUntil = 0;
    let backTimer = null;
    function heard(name, args) {
        if (!S.has) return;
        if (name === 'settle') { S.play('settle'); return; }
        if (name === 'unplay' || (name === 'commissar' && !args[1])) {
            window.clearTimeout(backTimer);
            backTimer = window.setTimeout(() => S.play('unplay'), 0);
            return;
        }
        if (name === 'play' || name === 'commissar') window.clearTimeout(backTimer);
        if (name === 'play') { S.play([`play.${args[0]}`, 'play']); return; }
        if (['alloc', 'commissar', 'choose', 'respond', 'next'].includes(name)) { S.play(name); return; }
        const b = s.battle;
        if (!b || !name.startsWith('b:') || name === 'b:undo' || name === 'b:wait') return;
        if (name === 'b:end') { S.play('turn'); soundUntil = performance.now(); return; }
        soundUntil = performance.now() + S.battle(b, name === 'b:move' ? [{ type: 'move', id: args[0] }, ...b.events] : b.events, { peaks: airPeaks() });
    }
    function soundAll(b) {
        if (S.has) soundUntil = performance.now() + S.battle(b, b.events, { at: 250, peaks: airPeaks() });
    }



    // Labels moved off a crowded neighbour (the cities round Petrograd).
    const LABEL_AT = D.map.labelAt || {};
    const { routeOf } = window.WarRail.create(points.lines);
    const paintBasemap = window.WarBasemap.create(mapEl);

    // The battle CSS paints the player's side with its red classes and the
    // enemy with its white ones (.cw-unit.is-red, .cw-blow.is-white…).
    const sideOf = (b, u) => (B.isPlayer(b, u) ? 'red' : 'white');
    // A front against history: ▼ behind, ▲ ahead, nothing when even. Red
    // stays the Red Army's colour alone.
    const trendMark = d => d ? el('span', { class: 'cw-trend', title: txt('trendMark.1', Math.abs(d), d < 0 ? txt('trendMark.2') : txt('trendMark.3')) }, (d < 0 ? '▼' : '▲') + Math.abs(d)) : null;


    // ── Setup ──

    // Back while playing is the game's cancel (the owner's call, 2026-12-03:
    // on a phone the back key is the hand's undo): it closes the help, lets
    // an armed wing or feat or a picked unit go, takes the last order back,
    // and never leaves the game. Leaving is the crumb bar's 「나가기」.
    // Back must never leave, even pressed fast many times. A browser skips
    // a history entry the page pushed without a press on it, so an entry
    // pushed from popstate would be skipped and the next back would leave.
    // Instead every press in the game adds one entry (up to GUARD_MAX) and
    // a back only spends one: the stack refills as the player plays.
    const GUARD_MAX = 40;
    const guardDepth = () => (history.state && Number(history.state.cwGuard)) || 0;
    function guardBack() {
        const d = guardDepth();
        if (d >= GUARD_MAX) return;
        try { history.pushState({ cwGuard: d + 1 }, ''); } catch (_) { /* no guard */ }
    }
    window.addEventListener('popstate', () => {
        const playing = s && !(s.phase === 'done' || (practice && battleEnded));
        // Off the game (the setup or a finished game) the guards are spent at once: back leaves.
        if (!playing) { const d = guardDepth(); if (d > 0) history.go(-d - 1); return; }
        backCancel();
    });
    function backCancel() {
        if (help && help.open) { help.close(); return; }
        if (skipReplay()) return;
        if (s.phase === 'battle' && !battleEnded && !$('cwBattle').hidden) {
            if (wingArmed) { wingArmed = null; renderBattle(); return; }
            if (featArmed || selected || inspected || canBack()) { cancel(); return; }
        }
        notice(txt('backCancel.1'));
    }
    // The way out: the crumb bar's button. A war is saved, so it leaves at
    // once; a battle on its own page is not, so the first press only arms it.
    let exitArmed = false;
    const exitButton = el('button', { type: 'button', class: 'cw-exit', hidden: true, onclick: () => {
        const unsaved = practice && !battleEnded;
        if (unsaved && !exitArmed) {
            exitArmed = true;
            exitButton.textContent = txt('onclick.1');
            setTimeout(() => { exitArmed = false; exitButton.textContent = txt('onclick.2'); document.querySelectorAll('.cw-field-exit').forEach(b => { b.textContent = txt('onclick.3'); }); }, 3500);
            return;
        }
        location.href = '/games/';
    } }, txt('exitButton.1'));
    crumb.append(exitButton);

    // Pushed on a press in the game: a browser skips an entry pushed without one.
    // On click, not pointerdown: a touch gives the page its activation only when the finger lifts.
    $('cwPlay').addEventListener('click', () => { if (s) guardBack(); }, true);
    $('cwPlay').addEventListener('keydown', () => { if (s) guardBack(); }, true);

    function startGame(state, seen) {
        s = state;
        reviewSeen = Boolean(seen);
        battleEnded = false;
        upNext = null;
        backFloor = 0;
        selected = null;
        inspected = null;
        $('cwSetup').hidden = true;
        $('cwPlay').hidden = false;
        exitButton.hidden = false;
        document.querySelector('.cw-shell').classList.add('is-playing');
        // On a phone the map's key starts folded.
        if (window.matchMedia('(max-width: 720px)').matches) $('cwMapKey').open = false;
        render();
        $('cwPlay').scrollIntoView({ block: 'start' });
        holdMotion();
    }

    // The season's motion started with the map in view before the page
    // scrolled to the season's top; scrolled out of view, it waits for
    // the map (the attackers' entrance, then the voices).
    function holdMotion() {
        if (motion.at === null || performance.now() - motion.at > 500 || mapSeen()) return;
        motion.at = null;
        renderMap();
        awaitMap();
    }

    function initSetup() {
        if (practice) return initPractice();
        let saved = null;
        try { saved = G.restore(localStorage.getItem(KEY)); } catch (_) { saved = null; }
        if (saved && saved.phase !== 'done') {
            $('cwContinue').hidden = false;
            $('cwContinue').textContent = txt('initSetup.1', D.turns[saved.turn].date, D.turns[saved.turn].title);
            // A battle already under way skips the review that opened it.
            $('cwContinue').onclick = () => startGame(saved, saved.phase === 'battle' && saved.log.some(e => e[0].startsWith('b:')));
        } else if (saved && G.canRetryBattle(saved)) {
            // A war lost in a battle: that battle again.
            $('cwContinue').hidden = false;
            $('cwContinue').textContent = txt('initSetup.2', saved.battle.def.title);
            $('cwContinue').onclick = retryBattle.bind(null, saved);
        } else if (saved && G.canRetrySeason(saved)) {
            // A war lost by a season's plan: that plan again.
            $('cwContinue').hidden = false;
            $('cwContinue').textContent = txt('initSetup.3', D.turns[saved.turn].date);
            $('cwContinue').onclick = retrySeason.bind(null, saved);
        }
        // With a save to go back to, continuing is the main action.
        if (!$('cwContinue').hidden) $('cwStart').classList.remove('cw-primary');
        $('cwStart').onclick = () => {
            if (saved && saved.phase !== 'done' && !window.confirm(txt('initSetup.4'))) return;
            startGame(G.start());
            report.begin();
            save();
        };
        if (new URLSearchParams(location.search).get('resume') === '1' && saved && saved.phase !== 'done') $('cwContinue').click();
        peekAt();
    }

    // The dev preview only (the server marks #cwPlay data-dev): ?at=<season
    // id> opens that season's plan, played there by history's road, and
    // ?tab= its tab, so a link shows a change at once (2026-12-04, the
    // owner: a bare link opened their own save's battle). Nothing is saved.
    function peekAt() {
        const q = new URLSearchParams(location.search), at = q.get('at');
        if (!$('cwPlay').dataset.dev || !at || !D.turns.some(t => t.id === at)) return;
        const state = G.start();
        for (let i = 0; i < 200 && state.phase !== 'done'; i++) {
            if (state.phase === 'battle') { G.act(state, 'assume'); continue; }
            if (state.phase === 'review') { G.act(state, 'next'); continue; }
            const t = G.turnData(state);
            G.act(state, 'choose', t.choice.history);
            for (const inc of G.incidentsOf(state)) G.act(state, 'respond', inc.history);
            if (t.id === at) break;
            G.rehearsalPlan(state);
            G.act(state, 'settle');
        }
        peek = true;
        if (q.get('tab')) { campTab = q.get('tab'); tabTurn = state.turn; }
        startGame(state, true);
    }

    // ?battle=<id> opens that battle at once; ?battle alone lists them.
    function initPractice() {
        const id = battleOnly || new URLSearchParams(location.search).get('battle');
        const state = D.battles[id] ? G.rehearse(id) : null;
        if (state) {
            if (battleReport) battleReport.begin(state);
            return startGame(state, true);
        }
        $('cwSetup').querySelector('.cw-setup-actions').replaceChildren(...Object.values(D.battles).map(b =>
            el('button', { type: 'button', onclick: () => { location.search = '?battle=' + b.id; } }, txt('initPractice.1', b.title))));
    }

    // ── Render ──

    // Every control carries a data-key; render() rebuilds the controls, so
    // the one in focus gets it back (or its card, when it went disabled).
    function render() {
        const active = document.activeElement;
        const key = active && active.dataset ? active.dataset.key : null;
        draw();
        if (!key) return;
        const again = document.querySelector(`[data-key="${key}"]`);
        if (again && !again.disabled) again.focus({ preventScroll: true });
        else if (again) (again.closest('[tabindex]') || again.closest('article') || document.body).focus({ preventScroll: true });
    }

    function draw() {
        renderHud();
        // The final battle opens after the season's review; one fought
        // before the settlement opens straight away.
        const inBattle = battleEnded || s.phase === 'battle' && (reviewSeen || !s.battle.def.final);
        $('cwCampaign').hidden = inBattle || s.phase === 'done';
        if (inBattle || s.phase === 'done') document.documentElement.classList.remove('cw-deck-lock');
        $('cwBattle').hidden = !inBattle;
        $('cwOutcome').hidden = s.phase !== 'done' || inBattle;
        if (inBattle) return renderBattle();
        if (s.phase === 'done') return renderOutcome();
        const planning = s.phase === 'plan';
        if (planning) unveiling = false;
        $('cwCampaign').classList.toggle('is-unveiling', unveiling);
        // (A newcomer's first season opens on its first decision, not on
        // the scene: three of five visitors who started a war left that
        // first screen without a choice, 2026-12-04. The scene is a tab away.)
        const firstSeason = coach.on && planning && s.turn === G.calendar(s)[0];
        if (planning && tabTurn !== s.turn) { campTab = G.turnData(s).scene && !firstSeason ? 'scene' : 'state'; tabTurn = s.turn; }
        $('cwPlay').classList.toggle('is-first-season', firstSeason);
        campTab = tabOf(campTab);
        markTab($('cwCampaign'), planning ? campTab : null);
        $('cwTabs').querySelector('[data-tab="scene"]').hidden = !G.turnData(s).scene;
        renderScene(planning);
        renderBrief();
        renderMap();
        renderFronts(planning);
        for (const id of ['cwCards', 'cwChoice', 'cwCommand']) $(id).hidden = !planning;
        $('cwIncident').hidden = !planning || !G.incidentsOf(s).length;
        $('cwReview').hidden = planning || unveiling;
        renderUnveil();
        if (planning) { renderCards(); renderIncident(); renderChoice(); renderCommand(); } else renderReview();
        renderCoach(planning);
        fitDeck();
    }

    // ── The first game's guide ──
    // A newcomer's first season is walked through one step at a time, each
    // a note over the part of the screen it is about, moving on as the
    // player does what it says (the to-do chips' own tests) or presses
    // 「알겠다」. It shows until the first season is sent, starts only for a
    // browser with no save of this war, and 「처음 안내」 on the map brings
    // it back. Kept in the browser, not the save: replays never see it.
    const COACH_KEY = KEY + '-coach';
    const coach = { on: false, ack: new Set(), open: null };
    try { coach.on = !practice && !localStorage.getItem(COACH_KEY) && !localStorage.getItem(KEY); } catch (_) { coach.on = false; }
    function coachDone() {
        coach.on = false;
        try { localStorage.setItem(COACH_KEY, 'done'); } catch (_) { /* shown again next time */ }
    }
    const coachToggle = el('button', { type: 'button', class: 'cw-history-toggle', hidden: true, onclick: () => {
        coach.on = true;
        coach.ack.clear();
        render();
        const box = $('cwCoach');
        if (box) box.scrollIntoView({ block: 'center', behavior: stillMotion() ? 'auto' : 'smooth' });
    } }, txt('coachToggle.1'));
    $('cwHistoryToggle').before(coachToggle);

    function coachSteps() {
        const battle = G.battleOf(s);
        const settle = (G.nextBattleOf(s) ? G.nextBattleOf(s).settle : txt('settle.1')).replace(/\s*→$/, '');
        const decided = G.incidentsOf(s).every(inc => G.responseOf(s, inc)) && Boolean(s.plan.choice);
        const front = $('cwFronts').querySelector('article.cw-front');
        return [
            { id: 'stats', ack: true, done: campTab !== 'scene', at: G.turnData(s).scene ? $('cwScene') : $('cwBrief'), text: txt('coachSteps.1', (U.coach && U.coach.stats) || txt('coachSteps.2', U.hud.map(h => h.label).join('·'), josa(U.hud[U.hud.length - 1].label, '이', '가')), U.unit, U.food) },
            { id: 'decide', done: decided, at: G.incidentsOf(s).length && !G.incidentsOf(s).every(inc => G.responseOf(s, inc)) ? $('cwIncident') : $('cwChoice'), text: txt('coachSteps.3') },
            { id: 'fronts', done: G.allocated(s) > 0, at: front, inside: true, text: txt('coachSteps.4', josa(U.unit, '을', '를'), W.strength, W.pressure, josa(W.strength, '이', '가'), W.pressure) },
            { id: 'cards', ack: true, done: s.plan.cards.length > 0, at: $('cwCards'), text: txt('coachSteps.5') },
            { id: 'send', at: $('cwCommand'), text: (battle ? txt('coachSteps.6', settle, josa(battle.title, '을', '를')) : txt('coachSteps.7', settle))
                + (U.medal ? txt('coachSteps.8', U.medal.rule, josa(U.medal.name, '을', '를')) : '') },
        ];
    }

    function renderCoach(planning) {
        const old = $('cwCoach');
        if (old) old.remove();
        coachToggle.hidden = !planning || coach.on;
        if (!coach.on) return;
        if (!planning) return coachDone();
        const steps = coachSteps();
        const open = steps.filter(x => !(x.done || x.ack && coach.ack.has(x.id)));
        // The player gone ahead to a tab a later step is about: that step
        // (the one left behind keeps its tab's red dot and waits there).
        const here = x => { const pane = x.at && x.at.closest('[data-pane]'); return !pane || tabOf(pane.dataset.pane) === campTab; };
        const step = open.find(here) || open[0];
        const i = steps.indexOf(step);
        if (!step || !step.at) return;
        // A step in another tab waits atop this one, with the way there.
        const pane = step.at.closest('[data-pane]');
        const away = pane && tabOf(pane.dataset.pane) !== campTab ? tabOf(pane.dataset.pane) : null;
        // A phone keeps it to one line, opened by a press (the text then in full).
        const strip = PHONE.matches && coach.open !== step.id;
        const box = el('aside', { id: 'cwCoach', class: 'cw-coach' + (strip ? ' is-strip' : ''), 'aria-label': txt('box.1') },
            el('p', { class: 'cw-coach-step' }, txt('box.2', strip ? '' : txt('box.3'), i + 1, steps.length)),
            strip ? el('button', { type: 'button', class: 'cw-coach-line', 'aria-expanded': 'false', onclick: () => { coach.open = step.id; render(); } }, step.text)
                : el('p', {}, step.text),
            el('div', { class: 'cw-coach-actions' },
                away ? el('button', { type: 'button', class: 'cw-primary', onclick: () => showPane(step.at.id, true) }, txt('box.4', $('cwTabs').querySelector(`[data-tab="${away}"]`).textContent))
                    : step.ack && !step.done ? el('button', { type: 'button', class: 'cw-primary', onclick: () => { coach.ack.add(step.id); render(); } }, txt('box.5')) : null,
                el('button', { type: 'button', class: 'cw-coach-off', 'aria-label': txt('box.6'), onclick: () => { coachDone(); render(); } }, strip ? '×' : txt('box.7'))));
        if (away) $('cwCampaign').querySelector(`[data-pane="${campTab}"]`).before(box);
        else if (step.inside) step.at.querySelector('header').after(box);
        else step.at.before(box);
    }

    // The season's result on the map alone: the attackers trampled or
    // surging, the cities changing hands. Its button to the review shows
    // once that has played.
    function renderUnveil() {
        const bar = $('cwUnveil');
        window.clearTimeout(unveilTimer);
        bar.hidden = !unveiling;
        if (!unveiling) return;
        const fronts = Object.keys(s.records[s.records.length - 1].fronts).length;
        const wait = stillMotion() ? 0 : (fronts - 1) * 300 + 1900;
        const ready = motion.at !== null && performance.now() - motion.at >= wait;
        const t = D.turns[s.records[s.records.length - 1].turn];
        // Once the fronts have moved, the stats' changes as chips before the review.
        const r = s.records[s.records.length - 1];
        const moved = ready && r.ledger ? U.hud.map(h => [U.cardStats[h.stat], r.stats[h.stat] - r.ledger.from[h.stat]]) : [];
        if (ready && medalOf(r) && medalHeard !== r) { medalHeard = r; S.play('medal'); }
        bar.replaceChildren(
            el('p', {}, el('strong', {}, txt('renderUnveil.1', t.date)), ready ? null : el('span', {}, txt('renderUnveil.2'))),
            // replaceChildren writes a null as the text "null".
            ...(moved.length ? [el('ul', { class: 'cw-ledger-causes cw-unveil-stats', 'aria-label': txt('renderUnveil.3') },
                ...moved.map(([label, n]) => el('li', { class: n > 0 ? 'is-plus' : n < 0 ? 'is-minus' : '' }, label, el('b', {}, signed(n)))))] : []),
            ...(ready && medalOf(r) ? [el('span', { class: 'cw-medal-chip is-got' }, medalIcon(), U.medal.name)] : []),
            ...(ready ? [el('button', { type: 'button', class: 'cw-primary', 'data-key': 'unveil', onclick: openReview }, txt('renderUnveil.4'))] : []));
        if (!ready) unveilTimer = window.setTimeout(renderUnveil, motion.at === null ? 250 : wait - (performance.now() - motion.at) + 30);
        else if (document.activeElement === document.body || !document.activeElement) bar.querySelector('button').focus({ preventScroll: true });
    }

    let medalHeard = null;   // the season whose medal has sounded
    function openReview() {
        unveiling = false;
        historyMap = true;
        render();
        $('cwReview').scrollIntoView({ block: 'start' });
        announce(txt('openReview.1', D.turns[s.records[s.records.length - 1].turn].date));
    }

    // After a season is settled: the map alone first, scrolled into view.
    function unveil() {
        unveiling = true;
        historyMap = false;
        S.play('fronts', 350);
        render();
        $('cwUnveil').scrollIntoView({ block: 'end' });
    }

    // A season's start, [year, month], read from its date (1918년 9–12월).
    function seasonStart(date) {
        const m = date.match(/(\d{4})년 (\d{1,2})/);
        return m ? [m[1], m[2]] : [date.replace(/년 .*/, ''), ''];
    }

    function renderHud() {
        const t = G.turnData(s);
        // The war's own calendar (a newer one splits a season of an older save).
        const days = G.calendar(s);
        $('cwDate').textContent = txt('renderHud.1', days.indexOf(s.turn) + 1, days.length, t.date);
        $('cwTitle').textContent = t.title;
        const cal = $('cwCalendar');
        cal.style.setProperty('--cw-seasons', days.length);
        // The year above the bar of its first season, the month below every bar.
        cal.replaceChildren(...days.map(i => [D.turns[i], i]).map(([turn, i], k, all) => {
            const [year, month] = seasonStart(turn.date);
            const newYear = !k || seasonStart(all[k - 1][0].date)[0] !== year;
            return el('li', {
                class: i < s.turn ? 'is-past' : i === s.turn ? 'is-current' : '',
                'aria-current': i === s.turn ? 'step' : null, title: `${turn.date} ${turn.title}`,
                // A phone has no hover: pressed, the season's date and name are said.
                onclick: () => notice(`${turn.date} · ${turn.title}`),
            }, el('b', { class: 'cw-cal-year', 'aria-hidden': newYear ? null : 'true' }, newYear ? year : '\u00a0'), el('i', { class: 'cw-cal-bar' }),
            el('span', {}, month ? txt('renderHud.2', month) : ''), el('small', {}, turn.title));
        }));
        const plan = s.plan;
        const supply = s.phase === 'plan' ? G.forecast(s).supply : null;
        // While planning, what the pinned crumb bar also carries is marked
        // is-crumb: a phone shows it there only.
        const stat = (label, value, note, warn, crumbed) => [el('div', { class: [warn ? 'is-warn' : '', crumbed ? 'is-crumb' : ''].join(' ').trim() }, el('dt', {}, label), el('dd', {}, el('strong', {}, value), note ? el('small', {}, note) : null))];
        const items = [];
        if (s.phase === 'plan') {
            items.push(...stat(U.unit, `${G.free(s)} / ${plan.divisions}`, txt('renderHud.3', U.unit), false, true));
            items.push(...stat(txt('renderHud.4'), `${plan.command} / ${commandTotal()}`, txt('renderHud.5', U.cardStats[D.command.stat], s.stats[D.command.stat]), plan.command < 3, true));
            items.push(...stat(U.leader, `${plan.commissars - G.commissarsUsed(s)} / ${plan.commissars}`, txt('renderHud.6'), false, true));
            items.push(...stat(U.food, String(s.food), txt('renderHud.7', supply.income, supply.need), supply.ratio < 1, true));
        } else {
            items.push(...stat(U.food, String(s.food), txt('renderHud.8')));
        }
        // The republic's standing as gauges out of 100, each marked where it
        // starts to hurt.
        for (const h of U.hud) {
            const v = s.stats[h.stat];
            const warn = h.warnBelow !== undefined && v < h.warnBelow;
            const [box] = stat(h.label, String(v), h.command ? commandNote(v) : warn && h.warnNote ? h.warnNote : h.note || '', warn);
            const gauge = el('i', { class: 'cw-gauge', 'aria-hidden': 'true' }, h.warnBelow !== undefined ? el('b') : null);
            gauge.style.setProperty('--v', `${Math.max(0, Math.min(100, v))}%`);
            if (h.warnBelow !== undefined) gauge.style.setProperty('--at', `${h.warnBelow}%`);
            box.classList.add('has-gauge');
            box.querySelector('dd').append(gauge);
            items.push(box);
        }
        $('cwStats').replaceChildren(...items);
        const planning = s.phase === 'plan';
        crumb.classList.toggle('has-status', planning);
        // 「남은 자원」 heads the row: what is left of the season's divisions
        // (of all), its command and leaders (the leader as his star), the
        // grain over what the sent divisions eat.
        const cell = ([label, value, warn, icon]) => el('div', { class: warn ? 'is-warn' : '' },
            el('dt', icon ? { title: label } : {}, icon || label, icon ? el('span', { class: 'visually-hidden' }, label) : null), el('dd', {}, value));
        crumbStatus.replaceChildren(...(planning ? [
            el('dl', { class: 'cw-crumb-left', 'aria-label': txt('renderHud.9') },
                el('span', { class: 'cw-crumb-kicker', 'aria-hidden': 'true' }, txt('renderHud.10')),
                ...[
                    [U.unit, `${G.free(s)}/${plan.divisions}`, false],
                    [txt('renderHud.11'), String(plan.command), false],
                    [U.leader, String(plan.commissars - G.commissarsUsed(s)), false, starIcon()],
                    // The Stavka's reserve, its stacked marks, while it is offered (2026-12-04, the owner).
                    ...G.turnData(s).cards.filter(cid => markOf(D.cards[cid]) === 'reserve' && G.cardOffered(s, cid))
                        .map(cid => [D.cards[cid].title, s.plan.cards.some(c => c.id === cid) ? '0' : '1', false, MAP_MARKS.reserve.icon()]),
                    [U.food, supply.have >= supply.need ? String(supply.have - supply.need) : `−${supply.need - supply.have}`, supply.ratio < 1],
                ].map(cell)),
            el('dl', { class: 'cw-crumb-hud', 'aria-label': txt('renderHud.12') },
                ...U.hud.map(h => cell([h.label, String(s.stats[h.stat]), h.warnBelow !== undefined && s.stats[h.stat] < h.warnBelow]))),
        ] : []));
        $('cwArmy').hidden = s.phase !== 'plan';
        if (s.phase === 'plan') renderArmy();
    }

    // Where this season's divisions came from: the troops of the period,
    // then what the war, the cards and the fork added or took.
    function renderArmy() {
        const t = G.turnData(s);
        const changes = s.plan.sources.slice();
        for (const c of s.plan.cards) {
            const n = G.cardDivisions(s, D.cards[c.id]);
            if (n) changes.push({ label: D.cards[c.id].title, n });
        }
        const opt = s.plan.choice && t.choice.options.find(o => o.id === s.plan.choice);
        if (opt && opt.divisions) changes.push({ label: opt.label, n: opt.divisions });
        const open = $('cwArmy').querySelector('details');
        $('cwArmy').replaceChildren(el('details', { open: open && open.open },
            el('summary', {}, el('strong', {}, txt('renderArmy.1', U.player, U.unit, s.plan.divisions)),
                el('span', { class: 'cw-army-line' }, t.army.map(([id, n]) => `${D.troops[id].name} ${n}`).join(' · ')),
                ...changes.map(c => el('span', { class: 'cw-army-change ' + (c.n < 0 ? 'is-minus' : 'is-plus') }, `${c.label}: ${U.unit} ${signed(c.n)}`))),
            el('ul', { class: 'cw-troops' }, ...t.army.map(([id, n]) => {
                const troop = D.troops[id];
                return el('li', {},
                    el('span', { class: 'cw-troop-pips', 'aria-hidden': 'true' }, ...Array.from({ length: n }, () => el('i'))),
                    el('strong', {}, troop.link ? el('a', Object.assign({ href: troop.link }, NEW_TAB), troop.name) : troop.name),
                    el('span', { class: 'cw-sr' }, txt('renderArmy.2', n)),
                    el('small', {}, troop.note));
            }))));
    }

    // A season opens on its scene: a picture of the time (with a poster of
    // it), a few lines on what happened, one witness of the time, and the
    // way on to its decisions. The season's voices are not here: the map
    // speaks them on the operations step, and twice was once too many.
    function renderScene(planning) {
        const box = $('cwScene');
        const t = G.turnData(s);
        box.hidden = !planning || !t.scene;
        if (box.hidden) return box.replaceChildren();
        const sc = t.scene;
        const seen = new Set();
        // A scene without a picture (none fit, or none free to use) is its words alone.
        box.classList.toggle('is-bare', !(D.pictures && D.pictures[sc.picture]));
        // The picture beside the words (2026-10-29: the season's story and
        // its voices stand open beside it, no longer folded below).
        box.replaceChildren(
            el('div', { class: 'cw-scene-pictures' + (sc.poster ? ' has-poster' : '') }, figure(sc.picture, 'cw-scene-photo'), sc.poster ? figure(sc.poster, 'cw-scene-poster') : null),
            el('div', { class: 'cw-scene-text' },
                el('p', { class: 'cw-scene-lead' }, ...glossed(sc.lead, seen)),
                el('div', { class: 'cw-scene-story' }, ...t.brief.map(p => el('p', {}, ...glossed(p, seen)))),
                sc.witness ? witness(sc.witness, seen) : null,
                el('button', { type: 'button', class: 'cw-primary cw-step-next', 'data-key': 'scene-next', onclick: () => stepTo('state') }, txt('renderScene.1'))));
    }

    // On to a step of the season, from its top.
    function stepTo(tab) {
        campTab = tab;
        render();
        toTop($('cwCampaign'));
    }

    // On a phone the season's story stands open until the player first acts
    // on a front, then folds (the board kept where it was on the screen);
    // opened again, it stays open for the season.
    let brief = { turn: null, read: false, open: null };
    function renderBrief() {
        const t = G.turnData(s);
        const voices = s.phase === 'plan' ? operationsNow().concat(t.voices || []) : [];
        const open = $('cwBrief').querySelector('.cw-voice-log');
        if (brief.turn !== s.turn) brief = { turn: s.turn, read: false, open: null };
        // A season with a scene tells its story there.
        $('cwBrief').hidden = s.phase === 'plan' && Boolean(t.scene);
        voiceReplay.hidden = !voices.length;
        if ($('cwBrief').hidden) return $('cwBrief').replaceChildren();
        const seen = new Set();
        const story = t.brief.map(p => el('p', {}, ...glossed(p, seen)));
        let body = story;
        if (s.phase === 'plan') {
            const fold = el('details', { class: 'cw-brief-fold', open: brief.open === null ? !t.scene : brief.open }, el('summary', {}, txt('fold.1')), ...story);
            fold.addEventListener('toggle', () => { brief.open = fold.open; });
            body = [fold];
        }
        const anchor = $('cwFronts').getBoundingClientRect().top;
        const above = $('cwBrief').getBoundingClientRect().top < 0;
        // replaceChildren writes a null as the text "null".
        $('cwBrief').replaceChildren(...body, ...(voices.length ? [el('details', { class: 'cw-voice-log', open: open && open.open },
            el('summary', {}, txt('renderBrief.1')),
            el('ul', {}, ...voices.map(v => el('li', {}, el('strong', {}, speakerName(v)), v.who && !v.op && roleOf(v.who[1]) ? el('small', {}, ` ${roleOf(v.who[1])}`) : null, ' 「', v.text, '」 ', sourceOf(v)))))] : []));
        voiceReplay.hidden = !voices.length;
        const moved = $('cwFronts').getBoundingClientRect().top - anchor;
        if (moved && above) window.scrollBy({ top: moved, behavior: 'instant' });
    }

    // ── Voices ──
    // A season opens with its people and factions speaking on the map, one
    // bubble at a time over the speaker (an attacker's marker, a Red at
    // Moscow or at the front's last city); its result, with each beaten or
    // surging attacker's cry. They play once per season and phase after the
    // map's entrance has begun; a tap moves on, ✕ ends them, 「대사 다시」 plays
    // them again. Words without a source are marked 각색. Not saved: only
    // decisions go in the log. The bubbles are html over the map, not svg,
    // so Korean wraps and the svg animation rule is untouched.
    let voice = { key: null, list: [], i: 0, until: null, timer: 0 };
    let markers = {};               // map: this render's attacker markers by front
    const voiceReplay = el('button', { type: 'button', class: 'cw-history-toggle cw-voice-replay', hidden: true, onclick: () => {
        voice.i = 0;
        voice.until = null;
        voice.list = voicesOf();
        renderVoice();
    } }, txt('voiceReplay.1'));
    $('cwHistoryToggle').before(voiceReplay);

    function speakerName(v) {
        if (v.op) return D.map.operations[v.op].title;
        return v.who ? v.who[0] : v.by ? foeAs(v.by, v.at).short : '';
    }

    // A faction as it is named on one front this season. A threat's `as`
    // adds who led it there, or which of its armies (Denikin's fought on two
    // fronts at once): 「데니킨군(쿠테포프)」 on the map, 「남러시아군(데니킨) ·
    // 쿠테포프」 in full. `side` is what a speaker of it belongs to.
    function foeAs(fid, front) {
        const f = D.factions[fid];
        const threat = front && (G.threatsOf(s) || {})[front];
        const tag = threat && threat.as && threat.as[fid];
        const side = f.army || f.short;
        return tag ? { name: `${f.name} · ${tag}`, short: `${side}(${tag})`, side } : { name: f.name, short: f.short, side };
    }

    function sourceOf(v) {
        if (v.op) return el('small', { class: 'cw-voice-src' }, v.date);
        return v.src ? el('small', { class: 'cw-voice-src' }, link(v.src)) : el('small', { class: 'cw-voice-src is-made' }, txt('sourceOf.1'));
    }

    function voicesOf() {
        if (s.phase === 'plan') return operationsNow().concat(G.turnData(s).voices || []);
        const rec = s.records[s.records.length - 1];
        const threats = G.threatsOf(s);
        return operationsNow().concat(Object.entries(rec.fronts).map(([id, r]) => {
            const fate = fateOf(r);
            const by = ((threats[id] || {}).foes || [])[0];
            return fate && by && D.factions[by].cries ? { by, at: id, text: D.factions[by].cries[fate] } : null;
        }).filter(Boolean));
    }

    // ── Operations ──
    // A turning point of the war told on the map before the season's
    // other voices: step by step, each bubble drawing its arrows (the
    // scenario's map.operations, projected by the server). It plays in
    // its season and phase when the choice that made it was taken (flag)
    // or its card was sent; the arrows go when the next voice is not
    // the operation's.
    function operationsNow() {
        const plan = s.phase === 'plan';
        const rec = s.records[s.records.length - 1];
        const turn = D.turns[plan ? s.turn : rec.turn].id;
        return Object.entries(D.map.operations || {}).filter(([, op]) =>
            op.turn === turn && op.phase === (plan ? 'plan' : 'review')
            && (!op.flag || s.flags[op.flag])
            && (!op.card || (plan ? s.plan.cards.some(c => c.id === op.card) : rec.cards.includes(op.card))))
            .flatMap(([id, op]) => op.steps.map((step, i) => ({ op: id, step: i, who: op.who, date: step.date, text: step.text })));
    }

    // px: one screen pixel in map units at the operation's zoom.
    function arrowHead(a, b, cls, px) {
        const len = Math.hypot(b.x - a.x, b.y - a.y) || 1;
        const ux = (b.x - a.x) / len, uy = (b.y - a.y) / len;
        const p = (x, y) => `${x.toFixed(2)},${y.toFixed(2)}`;
        const h = 15 * px, w = 12 * px;
        const bx = b.x - ux * h, by = b.y - uy * h;
        return svg('path', { d: `M${p(b.x + ux * 5 * px, b.y + uy * 5 * px)}L${p(bx - uy * w, by + ux * w)}L${p(bx + ux * 3 * px, by + uy * 3 * px)}L${p(bx + uy * w, by - ux * w)}Z`, class: cls });
    }

    // The operation's drawing up to step i; the new step's parts draw in
    // (fresh), the earlier ones stay, fainter.
    function renderOperation(v, fresh) {
        const root = overlayRoot();
        const old = root.querySelector('#cwOp');
        const key = v && v.op ? `${v.op}:${v.step}` : null;
        zoomOperation(key ? v.op : null);
        if (old && (old.dataset.key !== key || fresh)) old.remove();
        if (!key || (old && old.isConnected)) return;
        const g = svg('g', { id: 'cwOp', 'data-key': key, 'aria-hidden': 'true' });
        const steps = points.operations[v.op];
        const animate = fresh && !stillMotion();
        const px = 1 / (Number(mapEl.style.getPropertyValue('--opk')) || root.getBoundingClientRect().width / Number(root.getAttribute('viewBox').split(' ')[2]) || 1);
        steps.slice(0, v.step + 1).forEach((step, i) => {
            const now = i === v.step;
            const part = svg('g', { class: `cw-op-step${now ? ' is-now' : ' is-past'}${now && animate ? ' is-drawing' : ''}` });
            // A later step that beats an arrow of an earlier one redraws it broken.
            const beaten = steps.slice(i + 1, v.step + 1).some(n => n.draw.some(d => d.style === 'beaten'));
            step.draw.forEach((d, k) => {
                if (!now && d.path && d.style !== 'beaten' && d.side !== 'red' && beaten) return;
                const item = svg('g', { class: 'cw-op-item', style: `--k:${k}` });
                if (d.path) {
                    const pts = d.path.map(q => `${q.x},${q.y}`).join(' ');
                    let len = 0;
                    for (let j = 1; j < d.path.length; j++) len += Math.hypot(d.path[j].x - d.path[j - 1].x, d.path[j].y - d.path[j - 1].y);
                    const kind = d.side === 'red' ? 'is-red' : 'k-' + d.side;
                    item.setAttribute('class', `cw-op-item cw-op-arrow ${kind} is-${d.style}`);
                    item.style.setProperty('--len', len.toFixed(1));
                    item.append(svg('polyline', { points: pts, class: 'cw-op-under' }), svg('polyline', { points: pts, class: 'cw-op-line' }));
                    const [a, b] = d.path.slice(-2);
                    if (d.style === 'beaten') {
                        const m = d.path[d.path.length - 1];
                        const c = 8 * px;
                        item.append(svg('path', { d: `M${m.x - c},${m.y - c}L${m.x + c},${m.y + c}M${m.x + c},${m.y - c}L${m.x - c},${m.y + c}`, class: 'cw-op-cross' }));
                    } else item.append(arrowHead(a, b, 'cw-op-head', px));
                    if (d.name && now) {
                        const left = b.x < a.x;
                        item.append(svg('text', { x: b.x + (left ? -14 : 14) * px, y: b.y + (b.y < a.y ? -10 : 18) * px, 'text-anchor': left ? 'end' : 'start', class: 'cw-op-name' }, d.name));
                    }
                } else if (d.gather) {
                    item.setAttribute('class', 'cw-op-item cw-op-gather');
                    item.append(svg('circle', { cx: d.gather.x, cy: d.gather.y, r: 16 * px, class: 'cw-op-ring' }), svg('circle', { cx: d.gather.x, cy: d.gather.y, r: 6 * px, class: 'cw-op-dot' }));
                    if (now) item.append(svg('text', { x: d.gather.x + 22 * px, y: d.gather.y + 6 * px, class: 'cw-op-name' }, d.name));
                } else if (d.clash) {
                    const { x, y } = d.clash;
                    item.setAttribute('class', 'cw-op-item cw-op-clash');
                    item.append(svg('path', { d: star(x, y, 20 * px, 9 * px), class: 'cw-op-burst' }));
                    if (now && d.name) item.append(svg('text', { x: x - 24 * px, y: y + 6 * px, 'text-anchor': 'end', class: 'cw-op-name' }, d.name));
                }
                part.append(item);
            });
            g.append(part);
        });
        root.append(g);
    }

    // Where a voice speaks from, in map units.
    function voiceSpot(v) {
        if (v.op) { const b = points.operations[v.op][v.step].box; return { x: (b.x0 + b.x1) / 2, y: b.y1, box: b }; }
        const m = v.by && markers[v.at];
        if (m) return { x: m.x, y: m.box.y0 };
        const pts = points.fronts[v.at];
        if (!pts) return { x: points.hub.x, y: points.hub.y - 8 };
        const line = s.lines[v.at];
        const p = line > 0 ? pts[line - 1] : points.hub;
        return { x: p.x, y: p.y - 7 };
    }

    // How long a line stays up: long enough to read.
    const holdOf = v => Math.min(7500, Math.max(3000, 1600 + v.text.length * 75));

    function renderVoice() {
        window.clearTimeout(voice.timer);
        let layer = mapEl.querySelector('.cw-voices');
        if (!layer) {
            layer = el('div', { class: 'cw-voices' });
            mapEl.append(layer);
        }
        if (voice.key !== motion.key) voice = { key: motion.key, list: voicesOf(), i: 0, until: null, timer: 0 };
        const review = s.phase !== 'plan';
        if (!voice.list.length || motion.at === null || review && !unveiling) { renderOperation(null); return layer.replaceChildren(); }
        // After the attackers have come in; a result after its fronts moved.
        const lead = review ? (voice.list.length - 1) * 300 + 1400 : 1500;
        const now = performance.now();
        if (voice.until === null && now - motion.at < lead) {
            layer.replaceChildren();
            renderOperation(null);
            voice.timer = window.setTimeout(renderVoice, lead - (now - motion.at) + 20);
            return;
        }
        while (voice.until !== null && now >= voice.until && voice.i < voice.list.length) { voice.i++; voice.until = null; }
        if (voice.i >= voice.list.length) { renderOperation(null); return layer.replaceChildren(); }
        const v = voice.list[voice.i];
        const fresh = voice.until === null;
        const spot = voiceSpot(v);
        renderOperation(v, fresh);
        const scale = overlayRoot().getBoundingClientRect().width / Number(overlayRoot().getAttribute('viewBox').split(' ')[2]);
        if (fresh) {
            voice.until = now + holdOf(v);
            announce(`${speakerName(v)}: ${v.text}`);
        }
        let bubble = voiceBubble(v, spot, scale, fresh);
        layer.replaceChildren(bubble);
        if (!spot.box && NARROW.matches) {
            // On a phone, measured: a new line slides the map so the speaker
            // and the whole bubble show; it hangs above the speaker where it
            // fits in view, else below (drawn again at the new scroll).
            const need = bubble.offsetHeight + 18;
            const moved = fresh && showSpot(spot.x * scale, spot.y * scale, need);
            const below = spot.y * scale - need < mapEl.scrollTop;
            if (moved || below !== bubble.classList.contains('is-below')) {
                bubble = voiceBubble(v, spot, scale, fresh, below);
                layer.replaceChildren(bubble);
            }
        } else if (!spot.box && !bubble.classList.contains('is-below') && spot.y * scale - bubble.offsetHeight - 16 < 0) bubble.classList.add('is-below');
        voice.timer = window.setTimeout(renderVoice, voice.until - now + 20);
    }

    function voiceBubble(v, spot, scale, fresh, below) {
        const f = v.by && D.factions[v.by];
        // On a phone wider, so the line takes fewer rows of the short frame.
        const width = NARROW.matches ? Math.min(360, mapEl.clientWidth - 16) : Math.min(310, mapEl.clientWidth - 24);
        return bubble({
            v, fresh, width, name: speakerName(v),
            sub: v.op ? v.who[0] : v.who ? [f ? foeAs(v.by, v.at).side : null, roleOf(v.who[1])].filter(Boolean).join(' · ') || null : null,
            face: v.who ? A.portrait(v.who[1]) : A.shield(v.by, f), side: f ? 'k-' + f.kind : v.op ? 'is-red is-op' : 'is-red',
            ax: spot.x * scale, ay: spot.y * scale, view: mapEl,
            below: Boolean(spot.box) || (below ?? spot.y * scale < (NARROW.matches ? mapEl.scrollTop : 0) + 150),
            count: `${voice.i + 1}/${voice.list.length}`,
            next: () => { voice.i++; voice.until = null; renderVoice(); },
            skip: () => { voice.i = voice.list.length; renderVoice(); },
        });
    }

    // A speech bubble, its tail at (ax, ay), kept inside what its scroll
    // box shows (view: the box, scrolled sideways on a narrow screen).
    function bubble({ v, name, sub, face, side, ax, ay, view, width, below, fresh, count, next, skip }) {
        const lo = view.scrollLeft + width / 2 + 6, hi = view.scrollLeft + view.clientWidth - width / 2 - 6;
        const left = Math.min(Math.max(ax, lo), Math.max(lo, hi));
        const tail = Math.min(Math.max(ax - left + width / 2, 14), width - 14);
        return el('div', {
            class: `cw-voice ${side}${below ? ' is-below' : ''}${fresh ? ' is-new' : ''}`,
            style: `left:${left.toFixed(1)}px;top:${ay.toFixed(1)}px;width:${width}px;--tail:${tail.toFixed(1)}px`,
            role: 'button', tabindex: '0', 'aria-label': txt('bubble.1', name, v.text),
            onclick: e => { if (!e.target.closest('a, button')) next(); },
            onkeydown: e => { if ((e.key === 'Enter' || e.key === ' ') && e.target === e.currentTarget) { e.preventDefault(); next(); } },
        },
        picture(face),
        el('div', { class: 'cw-voice-body' },
            el('p', { class: 'cw-voice-who' }, el('strong', {}, name), sub ? el('span', {}, sub) : null),
            el('p', { class: 'cw-voice-text' }, v.text),
            // The source, then the way on without waiting for the line's time.
            el('div', { class: 'cw-voice-foot' }, el('p', { title: v.src ? v.src[0] : null }, sourceOf(v)),
                el('button', { type: 'button', class: 'cw-voice-next', 'aria-label': txt('bubble.2', count), onclick: next },
                    el('span', { 'aria-hidden': 'true' }, count), count.split('/')[0] === count.split('/')[1] ? txt('bubble.3') : txt('bubble.4')))),
        el('button', { type: 'button', class: 'cw-voice-close', 'aria-label': txt('bubble.5'), onclick: skip }, '×'));
    }

    // ── Battle voices ──
    // On the board the units speak: when the battle opens and when its
    // moments come (a line turned, the objective emptied, the wind turned,
    // the reserve sent in, a late turn). Each line plays once a battle,
    // over its speaker (the first of v.unit still standing; a line whose
    // speakers have all fallen or never came is dropped).
    let bVoice = { b: null, played: new Set(), queue: [], i: 0, until: null, timer: 0 };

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
        voiceFrame = window.requestAnimationFrame(() => { voiceFrame = 0; if (s && s.battle) { renderBattleVoice(); edgeMarks(); } });
    }

    function renderBattleVoice() {
        const b = s.battle;
        window.clearTimeout(bVoice.timer);
        if (bVoice.b !== b) bVoice = { b, played: new Set(), queue: [], i: 0, until: null, timer: 0 };
        let urgent = bVoice.i;
        (b.def.voices || []).forEach((v, k) => {
            if (bVoice.played.has(k) || !battleMoment(b, v.when)) return;
            bVoice.played.add(k);
            if (!speakerOf(b, v)) return;
            // A line about units that a choice may keep off the board (v.with: ids that must have taken the field, v.without: that must not).
            const fielded = id => b.units.some(u => u.id === id) || (b.pending || []).some(u => u.id === id);
            if (![].concat(v.with || []).every(fielded) || [].concat(v.without || []).some(fielded)) return;
            // A feat, a surrender or the planes speak at once, ahead of lines still waiting.
            if (v.when === 'surrender' || v.when === 'air' || v.when === 'cut' || v.when === 'arrive' || v.when.startsWith('feat:')) { bVoice.queue.splice(urgent++, 0, v); bVoice.until = null; } else bVoice.queue.push(v);
        });
        const wrap = document.querySelector('#cwBattle .cw-grid-scroll');
        if (!wrap) return;
        let layer = wrap.querySelector('.cw-voices');
        if (!layer) { layer = el('div', { class: 'cw-voices' }); wrap.append(layer); }
        // The battle over, the verdict has the board to itself.
        if (battleEnded) { bVoice.i = bVoice.queue.length; return layer.replaceChildren(); }
        const now = performance.now();
        while (bVoice.until !== null && now >= bVoice.until && bVoice.i < bVoice.queue.length) { bVoice.i++; bVoice.until = null; }
        // Drop a queued line whose speaker fell before it was said.
        while (bVoice.i < bVoice.queue.length && !speakerOf(b, bVoice.queue[bVoice.i])) bVoice.i++;
        if (bVoice.i >= bVoice.queue.length) {
            // The lines over, a board the speakers slid away goes back to the units with work.
            if (gridScroll.pulled) { gridScroll.pulled = false; if (!selected && !replay) frameReds(b); }
            return layer.replaceChildren();
        }
        const v = bVoice.queue[bVoice.i];
        const u = speakerOf(b, v);
        // A new line on a phone opens the board's tab and brings the whole
        // board into sight over the pinned actions, once the screen has
        // settled where the caller sends it.
        if (bVoice.until === null && PHONE.matches) {
            if (battleTab !== 'field' && !battleEnded) { battleTab = 'field'; markTab($('cwBattle'), 'field'); }
            window.requestAnimationFrame(boardInView);
        }
        const board = wrap.querySelector('.cw-grid');
        const scale = board.getBoundingClientRect().width / (b.def.map[0].length * CELL);
        const ax = (u.c * CELL + CELL / 2) * scale, ay = (u.r * CELL + 3) * scale;
        const fresh = bVoice.until === null;
        const { name, sub } = battleVoiceName(b, v);
        const f = v.by && D.factions[v.by];
        if (fresh) {
            bVoice.until = now + holdOf(v);
            announce(`${name}: ${v.text}`);
            // A board wider (or, on a phone, taller) than its frame slides its speaker into view.
            const across = ax < wrap.scrollLeft + 40 || ax > wrap.scrollLeft + wrap.clientWidth - 40;
            const down = ay < wrap.scrollTop + 40 || ay > wrap.scrollTop + wrap.clientHeight - 40;
            if (across || down) { wrap.scrollTo({ left: across ? ax - wrap.clientWidth / 2 : wrap.scrollLeft, top: down ? ay - wrap.clientHeight / 2 : wrap.scrollTop }); gridScroll.pulled = true; }
        }
        const width = Math.min(300, wrap.clientWidth - 24);
        const node = bubble({
            v, fresh, width, name, sub,
            face: v.who ? A.portrait(v.who[1]) : v.face ? A.portrait(v.face) : A.shield(v.by, f),
            side: f ? 'k-' + f.kind : 'is-red', ax, ay, view: wrap, below: false,
            count: `${bVoice.i + 1}/${bVoice.queue.length}`,
            next: () => { bVoice.i++; bVoice.until = null; renderBattleVoice(); },
            skip: () => { bVoice.i = bVoice.queue.length; renderBattleVoice(); },
        });
        layer.replaceChildren(node);
        // No room above the speaker: hang below it instead.
        if (ay - node.offsetHeight - 16 < 0) {
            node.classList.add('is-below');
            node.style.top = `${((u.r + 1) * CELL - 3) * scale}px`;
        }
        bVoice.timer = window.setTimeout(renderBattleVoice, bVoice.until - now + 20);
    }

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
        const fc = s.phase === 'plan' ? G.forecast(s).fronts : null;
        const results = s.phase === 'plan' ? null : s.records[s.records.length - 1].fronts;
        const active = fc ? G.activeFronts(s) : Object.keys(results);
        const turn = fc ? s.turn : s.records[s.records.length - 1].turn;
        const key = `${turn}:${fc ? 'plan' : 'review'}`;
        if (motion.key !== key) motion = { key, at: mapSeen() || !('IntersectionObserver' in window) ? performance.now() : null };
        if (motion.at === null) awaitMap();
        layer.classList.add(fc ? 'is-plan' : 'is-review');
        const since = motion.at === null ? 0 : performance.now() - motion.at;
        if (motion.at === null || since < MOTION_MS) {
            layer.classList.add(motion.at === null ? 'is-waiting' : 'is-entering');
            layer.style.setProperty('--since', `${Math.round(since)}ms`);
        }
        const avoid = [];   // boxes the attackers' markers keep clear of
        frontBoxes = {};
        markers = {};
        // The main lines' names (the lines themselves are in the basemap).
        for (const r of points.railways || []) {
            const [x, y] = r.at;
            layer.append(svg('text', { x, y, 'text-anchor': 'middle', class: 'cw-railway-label' }, r.name));
            const w = textWidth(r.name, 9.5);
            avoid.push({ x0: x - w / 2, x1: x + w / 2, y0: y - 9, y1: y + 2 });
        }
        // Places the words name that no front runs through: regions and
        // rivers in faint italics, towns with a small dot, and places off
        // the map at its edge with an arrow their way.
        for (const p of points.places || []) {
            if (p.kind === 'town') layer.append(svg('circle', { cx: p.x, cy: p.y, r: 2, class: 'cw-place-dot' }));
            const side = p.kind === 'town' && !p.pos;
            const x = side ? p.x + 4 : p.x, y = p.pos === 'below' ? p.y + 11 : p.pos === 'above' ? p.y - 5 : side ? p.y + 3 : p.y;
            layer.append(svg('text', { x, y, 'text-anchor': side ? 'start' : 'middle', class: `cw-map-place is-${p.kind}` }, p.name));
            // The markers keep clear of a region's name too (the Donbas under the Southern Front's).
            const w = textWidth(p.name, 12);
            avoid.push({ x0: side ? x : x - w / 2, x1: side ? x + w : x + w / 2, y0: y - 11, y1: y + 3 });
        }
        const ARROW = { east: '→', west: '←', north: '↑', south: '↓' };
        for (const p of points.beyond || []) {
            const anchor = p.side === 'east' ? 'end' : p.side === 'west' ? 'start' : 'middle';
            const x = p.x + (p.side === 'east' ? -4 : p.side === 'west' ? 4 : 0);
            const y = p.y + (p.side === 'south' ? -5 : p.side === 'north' ? 12 : 3);
            layer.append(svg('text', { x, y, 'text-anchor': anchor, class: 'cw-map-place is-beyond' }, p.side === 'west' || p.side === 'north' ? `${ARROW[p.side]} ${p.name}` : `${p.name} ${ARROW[p.side]}`));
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
            const before = G.prevOf(s.turn);
            const histAt = id => (s.phase === 'plan' ? (before < 0 ? D.startLines[id] : D.fronts[id].history[before]) : D.fronts[id].history[s.turn]);
            if (order.some(id => histAt(id) !== s.lines[id])) layer.append(svg('path', { d: curve(order.map(id => edge(id, histAt(id)))), class: 'cw-frontline is-history' }));
            layer.append(svg('path', { d: curve(order.map(id => edge(id, s.lines[id]))), class: 'cw-frontline' }));
        }
        for (const id of D.frontOrder) {
            const pts = points.fronts[id];
            const line = s.lines[id];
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
            if (isActive) front.append(frontTitle(id, pts));
            front.append(svg('polyline', { points: pathOf(chain), class: 'cw-chain' }));
            if (isActive) {
                // The held stretch along the railway it was held by.
                if (steady > 0) front.append(svg('polyline', { points: pathOf(chain.slice(0, steady + 1)), class: 'cw-rail' }));
                front.append(svg('polyline', { points: pathOf(chain.slice(0, steady + 1)), class: 'cw-chain is-active' }));
                if (moving > steady) front.append(svg('polyline', { points: pathOf(chain.slice(steady, moving + 1)), class: 'cw-chain is-active is-moving' }));
            }
            const foeKind = isActive ? holderOf(id, turn).kind : null;
            pts.forEach((p, i) => {
                const held = i < line;
                const r = isActive ? 5.5 : 4.5;
                // In the review a city that changed hands pops in its new colour.
                const flipped = results && results[id] && (i < results[id].before) !== held;
                front.append(svg('circle', { cx: p.x, cy: p.y, r, class: 'cw-city ' + (held ? 'is-held' : 'is-lost k-' + holderOf(id, turn).kind) + (flipped ? ' is-flipped' : '') }));
                if (held !== (i < after)) {
                    front.append(svg('circle', { cx: p.x, cy: p.y, r: r + 4, class: 'cw-ring-under' }));
                    front.append(svg('circle', { cx: p.x, cy: p.y, r: r + 4, class: 'cw-ring ' + (held ? 'k-' + foeKind : 'is-red') }));
                }
                const [dx, dy, anchor] = LABEL_AT[p.name] || [8, 4, 'start'];
                const label = svg('text', { x: p.x + dx, y: p.y + dy, 'text-anchor': anchor, class: 'cw-city-label' + (isActive ? ' is-active' : '') }, p.name);
                front.append(label);
                const w = textWidth(p.name, 11);
                const x0 = anchor === 'end' ? p.x + dx - w : p.x + dx;
                avoid.push({ x0: p.x - 10, x1: p.x + 10, y0: p.y - 10, y1: p.y + 10 }, { x0, x1: x0 + w, y0: p.y + dy - 10, y1: p.y + dy + 3 });
            });
        }
        const m = points.hub;
        layer.append(svg('circle', { cx: m.x, cy: m.y, r: 13, class: 'cw-moscow-ring' }));
        layer.append(svg('path', { d: star(m.x, m.y, 10, 4.2), class: 'cw-moscow' }));
        layer.append(svg('text', { x: m.x + 11, y: m.y + 4, class: 'cw-city-label is-capital' }, m.name));
        avoid.push({ x0: m.x - 10, x1: m.x + 11 + textWidth(m.name, 13), y0: m.y - 10, y1: m.y + 6 });
        // A card with a map mark (glyph: Trotsky's train, a cavalry army)
        // sits on the railway where it must: the markers and the strength
        // icons keep clear of it. A second mark on the front stands behind
        // the first on the same line (glyphs.js MAP_MARKS order).
        const marks = {};
        const sent = (id, test) => s.plan && s.plan.alloc[id] !== undefined && s.plan.cards.some(c => c.target === id && test(D.cards[c.id]));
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
            const marker = foeMarker(id, points.fronts[id], s.lines[id], fc && fc[id], results && results[id], avoid);
            frontBoxes[id] = [marker.box, ...points.fronts[id].map(p => ({ x0: p.x - 12, x1: p.x + 60, y0: p.y - 12, y1: p.y + 12 }))].reduce(unite);
            markers[id] = marker;
            marker.g.setAttribute('data-front', id);
            marker.g.style.setProperty('--order', i);
            layer.append(marker.g);
            // The legion and Wrangel come down their railway from beyond.
            if (fc && marker.g.classList.contains('m-rail')) glide(`foe:${id}`, marker.g.querySelector('.cw-foe-body'), foeRoute(id), i * 220, gliding);
            if (s.plan && s.plan.alloc[id] !== undefined) {
                const pips = troopPips(id, marker, avoid);
                pips.setAttribute('data-front', id);
                layer.append(pips);
                const line = s.lines[id];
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
        if (glides.key !== motion.key) Object.assign(glides, { key: motion.key, start: {}, pos: {}, shift: {} });
        if (stillMotion() || route.length < 2) return false;
        const end = route[route.length - 1];
        const at = [0];
        for (let i = 1; i < route.length; i++) at.push(at[i - 1] + Math.hypot(route[i].x - route[i - 1].x, route[i].y - route[i - 1].y));
        const total = at[at.length - 1];
        if (total < 4) return false;
        const duration = Math.min(1100, 450 + total * 0.9);
        const now = performance.now();
        const entering = motion.at === null || now - motion.at < MOTION_MS;
        if (glides.start[name] === undefined && motion.at !== null) glides.start[name] = entering ? Math.max(now, motion.at + delay) : now;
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
        const line = s.lines[id];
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
        const key = `${motion.key}:${fw}`;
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
        const focus = s.phase === 'plan' ? picked : movedMost();
        const box = scale > fit && frontBoxes[focus] ? frontBoxes[focus] : all;
        frameBox(box, box === all ? null : markers[focus] && markers[focus].box, scale);
    }
    function movedMost() {
        const r = s.records[s.records.length - 1];
        if (!r) return picked;
        const shift = f => Math.abs(f.after - f.before) * 100 + Math.abs(f.margin || 0);
        return Object.keys(r.fronts).reduce((a, z) => !a || shift(r.fronts[z]) > shift(r.fronts[a]) ? z : a, null) || picked;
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
        const keep = markers[id] && markers[id].box;
        const inside = x => x.x0 * scale >= l && x.x1 * scale <= l + w && x.y0 * scale >= t && x.y1 * scale <= t + h;
        if (inside(box) || (keep && inside(keep) && (box.x1 - box.x0) * scale > w)) return;
        frameBox(box, keep, scale, stillMotion() ? 'auto' : 'smooth');
    }
    window.addEventListener('resize', () => { if (s && !$('cwCampaign').hidden) { fitMap(); paintBasemap(); } });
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
            if (motion.at !== null || !s || $('cwCampaign').hidden) return;
            if (!mapSeen()) return awaitMap();
            motion.at = performance.now();
            renderMap();
        }, 200);
    }

    // An entrance waiting off screen starts when the map scrolls into view.
    if ('IntersectionObserver' in window) {
        new IntersectionObserver(entries => {
            if (!entries.some(e => e.isIntersecting) || !motion.key || motion.at !== null) return;
            if (!s || !['plan', 'review'].includes(s.phase) && !(s.phase === 'battle' && !reviewSeen)) return;
            motion.at = performance.now();
            renderMap();
        }, { threshold: 0.3 }).observe(mapEl);
    }

    // The attackers on the map: flags and names beside the first city they
    // hold, or beyond the outermost city when they hold none yet, with an
    // arrow at the city they are taking; the strength / pressure row below.
    // A fighting front's name in a poster's big letters under its chain:
    // laid along the line from its first city to its last when that runs
    // flat enough to read, else level beside it, away from Moscow.
    function frontTitle(id, pts) {
        const a = pts.length > 1 ? pts[0] : points.hub, b = pts[pts.length - 1];
        const name = D.fronts[id].name;
        let deg = Math.atan2(b.y - a.y, b.x - a.x) * 180 / Math.PI;
        if (deg > 90) deg -= 180;
        if (deg <= -90) deg += 180;
        const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
        let x, y, turn = '';
        if (Math.abs(deg) <= 40) {
            const r = deg * Math.PI / 180;
            x = mx + Math.sin(r) * 20;
            y = my - Math.cos(r) * 20;
            turn = `rotate(${deg.toFixed(1)} ${x.toFixed(1)} ${y.toFixed(1)})`;
        } else {
            x = mx + (mx < points.hub.x ? -1 : 1) * (textWidth(name, 21) / 2 + 26);
            y = my + 7;
        }
        return svg('text', Object.assign({ x: x.toFixed(1), y: y.toFixed(1), 'text-anchor': 'middle', class: 'cw-front-title', 'aria-hidden': 'true' }, turn ? { transform: turn } : {}), name);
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
        const foes = (G.threatsOf(s)[id] || {}).foes || [];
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
        const lead = foes.length && G.traitOf(s, foes[0], G.threatsOf(s)[id]);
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
        const spoil = result && !forecast && s.records.length && (s.records[s.records.length - 1].spoils || []).some(x => x.front === id);
        if (spoil) {
            const tag = svg('g', { class: 'cw-spoils-tag' });
            tag.append(svg('rect', { x: x - 20, y: y + 10 + rowH, width: 40, height: 15 }));
            tag.append(svg('text', { x, y: y + 21.5 + rowH, 'text-anchor': 'middle' }, txt('foeMarker.2')));
            g.append(tag);
            g.setAttribute('aria-label', g.getAttribute('aria-label').replace(txt('foeMarker.anchor'), txt('foeMarker.3')));
            best.box.y1 += 18;
        }
        const go = () => {
            if (s.phase === 'plan' && picked !== id) { picked = id; render(); }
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
        const line = s.lines[id];
        const at = line > 0 ? pts[line - 1] : points.hub;
        const f = G.forecast(s).fronts[id];
        const units = s.plan.alloc[id] * f.perDivision;
        const n = Math.ceil(units - 1e-9);
        const commissar = s.plan.commissar[id];
        const cards = s.plan.cards.filter(c => c.target === id && D.cards[c.id].bonus).map(c => `+${D.cards[c.id].bonus}`);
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
        const line = s.lines[id];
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
        const id = s.phase === 'plan' ? picked : null;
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
        const t = G.turnData(s);
        const before = G.prevOf(s.turn);
        const index = s.phase === 'plan' ? (before < 0 ? 0 : D.turns[before].phase) : t.phase;
        mapEl.classList.toggle('is-history', historyMap);
        paintBasemap();
        mapEl.querySelectorAll('.emap-phase').forEach(g => g.classList.toggle('is-current', Number(g.dataset.phase) === index));
        const phase = phases[index];
        $('cwHistoryToggle').setAttribute('aria-pressed', String(historyMap));
        $('cwMapCaption').textContent = historyMap && phase ? `${phase.date} ${phase.label}` : '';
        const key = ([cls, label]) => el('span', {}, el('i', { class: cls }), label);
        const railCards = Object.values(D.cards).filter(c => c.onRail);
        $('cwMapLegend').replaceChildren(...(historyMap ? D.map.historyLegend.map(key) : [
            ...D.map.legend.map(key),
            key(['cw-key-badge', txt('renderControlPhase.1', W.pressure)]),
            key(['cw-key-frontline', txt('renderControlPhase.2')]),
            key(['cw-key-ring', txt('renderControlPhase.3')]),
            el('span', {}, el('b', { class: 'cw-key-num' }, '3.5'), `${W.strength} · `, el('i', { class: 'cw-key-pip' }), `${W.strength} 1 · `, starIcon(), ` ${U.leader} ${D.leaders.strength} · `, el('b', { class: 'cw-key-card' }, `+${railCards[0] ? railCards[0].bonus : 3}`), txt('renderControlPhase.4')),
            // What the map draws without a word of its own: the cards'
            // marks while planning, the wedges and tags of a season's result.
            ...(s.phase === 'plan' ? [
                el('span', {}, txt('renderControlPhase.5')),
            ] : [
                el('span', {}, el('b', { class: 'cw-key-word' }, txt('renderControlPhase.6')), txt('renderControlPhase.7'), el('b', { class: 'cw-key-word' }, txt('renderControlPhase.8')), txt('renderControlPhase.9')),
                el('span', {}, el('b', { class: 'cw-key-word' }, '▲▼n'), txt('renderControlPhase.10')),
            ]),
        ]));
    }

    function renderFronts(planning) {
        const box = $('cwFronts');
        // While planning the row of fronts says it all; the heading stays for screen readers.
        const items = [el('h3', { id: 'cwFrontsTitle', class: planning ? 'visually-hidden' : null }, planning ? txt('items.1') : txt('items.2'))];
        if (!planning) { box.replaceChildren(...items, ...reviewFronts()); return; }
        const fc = G.forecast(s);
        const threats = G.threatsOf(s);
        const active = G.activeFronts(s);
        const look = outlook();
        // One card at a time, picked on the map or in the row of fronts
        // under it; a season opens on its heaviest pressure.
        if (pickedTurn !== s.turn || !active.includes(picked)) picked = active.reduce((a, b) => fc.fronts[b].pressure > fc.fronts[a].pressure ? b : a, active[0]);
        pickedTurn = s.turn;
        // ←/→ in the row step through the fronts.
        const step = e => {
            const by = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
            if (!by) return;
            e.preventDefault();
            picked = active[(active.indexOf(picked) + by + active.length) % active.length];
            render();
            showFront(picked);
            const tab = document.querySelector(`[data-key="pick-${picked}"]`);
            if (tab) tab.focus();
        };
        items.push(el('div', { class: 'cw-front-tabs', role: 'group', 'aria-label': txt('renderFronts.1'), onkeydown: step }, ...active.map(id => {
            const d = s.lines[id] + fc.fronts[id].change - D.fronts[id].history[s.turn];
            const doomed = look.doom === id;
            return el('button', {
                type: 'button', class: 'cw-front-tab' + (doomed ? ' is-doom' : ''), 'data-key': `pick-${id}`, 'aria-pressed': String(id === picked), 'aria-controls': 'cwFront-' + id, tabindex: id === picked ? '0' : '-1',
                onclick: () => { picked = id; render(); showFront(id); },
                'aria-label': `${D.fronts[id].name} ${s.plan.alloc[id]}${U.unit}` + (d ? txt('renderFronts.2', Math.abs(d), d < 0 ? txt('renderFronts.3') : txt('renderFronts.4')) : '') + (doomed ? txt('renderFronts.5') : ''),
            }, (fid => fid ? picture(A.shield(fid, D.factions[fid])) : null)(((threats[id] || {}).foes || [])[0]), el('strong', {}, D.fronts[id].short), el('span', {}, `${s.plan.alloc[id]}${U.unit}`), trendMark(d));
        })));
        for (const id of active) {
            if (id !== picked) continue;
            const f = fc.fronts[id];
            const threat = threats[id];
            const line = s.lines[id];
            const after = line + f.change;
            const hist = D.fronts[id].history[s.turn];
            const n = s.plan.alloc[id];
            const step = nextStep(id);
            const hint = el('span', { class: 'cw-front-hint', 'aria-hidden': 'true' });
            const stepper = el('div', { class: 'cw-stepper', role: 'group', 'aria-label': `${D.fronts[id].name} ${U.unit}` },
                el('button', { type: 'button', 'data-key': `less-${id}`, 'aria-label': txt('stepper.1', D.fronts[id].short, U.unit), disabled: n === 0, onclick: () => { act('alloc', id, n - 1); render(); } }, '−'),
                el('output', { 'aria-live': 'polite', 'aria-label': txt('stepper.2', n, U.unit) }, `${n}${U.unit}`),
                el('button', { type: 'button', 'data-key': `more-${id}`, 'aria-label': txt('stepper.3', D.fronts[id].short, U.unit), disabled: G.free(s) === 0, onclick: () => { act('alloc', id, n + 1); render(); } }, '+'));
            // What the player does here first, then what it gives, then the
            // enemy (folded on a phone, its pressure summed on the fold).
            const card = el('article', { class: 'cw-front', id: 'cwFront-' + id, tabindex: '-1' },
                el('header', {}, el('h4', {}, D.fronts[id].name, trendMark(after - hist)), hint),
                doomNote(id, look),
                el('div', { class: 'cw-front-controls' }, stepper, ...stepButtons(id, step), ...frontCards(id), commissarToggle(id)),
                seatPanel(id),
                railRow(f),
                meter(id, f, line, s.turn, s.plan.choice, txt('card.1'), shortNote(step)),
                musterRow(id),
                foeFold(id, f, threat));
            bindSpotlight(card, id);
            bindHints(card, hint);
            items.push(card);
        }
        if (fc.supply.ratio < 1) items.push(el('p', { class: 'cw-warn' }, txt('renderFronts.6', josa(U.food, '이', '가'), fc.supply.need, fc.supply.have, josa(W.strength, '이', '가'), Math.round((1 - (FED + (1 - FED) * fc.supply.ratio)) * 100))));
        box.replaceChildren(...items);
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
        const n = s.plan.alloc[id];
        const out = [];
        if (step.more && step.more <= G.free(s)) out.push(el('button', {
            type: 'button', class: 'cw-step is-more', 'data-key': `step-${id}`,
            'aria-label': txt('stepButtons.1', U.unit, step.more), title: txt('stepButtons.2', U.unit, step.more), 'data-hint': txt('stepButtons.3', U.unit, step.more),
            onclick: () => { act('alloc', id, n + step.more); render(); },
        }, `+${step.more} ▲`));
        if (step.spare) out.push(el('button', {
            type: 'button', class: 'cw-step is-spare', 'data-key': `spare-${id}`,
            'aria-label': txt('stepButtons.4', U.unit, step.spare), title: txt('stepButtons.5', U.unit, step.spare), 'data-hint': txt('stepButtons.6', U.unit, step.spare),
            onclick: () => { act('alloc', id, n - step.spare); render(); },
        }, `−${step.spare} =`));
        return out;
    }

    function shortNote(step) {
        return step.more && step.more > G.free(s)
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
            const lead = G.leadOf(s, threat);
            const his = lead && G.traitOf(s, fid, threat) === lead.trait;
            return tr ? el('div', { class: 'cw-foe-rule' + (his ? ' is-lead' : '') }, his ? person(lead.who) : factionChip(fid, foeAs(fid, id).short || foeAs(fid, id).name),
                his ? el('strong', { class: 'cw-foe-rule-name' }, tr.name) : null, traitRule(tr)) : null;
        }).filter(Boolean);
        // A commander whose rule a named leader took off this season (unlead): struck, with who did it.
        if (threat.unled && D.commanders[threat.unled]) {
            const c = D.commanders[threat.unled], by = G.personOf(threat.unledBy);
            rules.unshift(el('div', { class: 'cw-foe-rule is-lead is-unled' }, person(c.who), el('strong', { class: 'cw-foe-rule-name' }, el('s', {}, c.trait.name)),
                el('span', { class: 'cw-foe-rule-text' }, txt('foeFold.1', by ? by.who[0].split(' ').pop() : U.leader))));
        }
        const fold = el('details', { class: 'cw-foe-fold', open },
            el('summary', {}, el('strong', {}, txt('fold.2')), ...(rules.length ? [] : foes), by && !rules.length ? el('b', { class: by > 0 ? 'is-bites' : 'is-works' }, txt('fold.3', W.pressure, signed(by))) : null),
            foeList(threat.foes, rules.length ? [] : f.traits, id),
            el('p', { class: 'cw-threat' }, ...glossed(threat.text, new Set()), ' ', person(threat.who)),
            f.pressureParts.length ? el('p', { class: 'cw-parts' }, txt('fold.4', W.pressure, f.pressure, threat.pressure, f.pressureParts.join(' + '))) : null,
            strengthSum(f));
        fold.addEventListener('toggle', () => { foeOpen = fold.open; });
        return rules.length ? el('div', { class: 'cw-foe-box' }, el('div', { class: 'cw-foe-rules' }, ...rules), fold) : fold;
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
        return G.stepOf(s, id);
    }

    // The Red units the plan on this front brings to the season's battle:
    // those that join, and for each that waits, the strength it waits for
    // or the card that brings it.
    function musterRow(id) {
        const m = G.musterOf(s);
        if (!m || m.def.front !== id) return null;
        const lead = m.muster.commissar ? m.units.find(u => m.def.units.find(d => d.id === u.id).lead) : null;
        const notes = [];
        if (m.muster.fed < 1) notes.push(txt('musterRow.1', m.muster.fed));
        const aide = G.personOf(s.plan.commissar[id]);
        if (lead) notes.push(txt('musterRow.2', aide ? aide.who[0].split(' ').pop() : U.leader, lead.name, 1 + (m.muster.steady || 0)));
        if (m.muster.arms) for (const [k, v] of Object.entries(m.muster.arms)) notes.push(txt('musterRow.3', aide.who[0].split(' ').pop(), ({ inf: txt('musterRow.4'), cav: txt('musterRow.5'), art: txt('musterRow.6'), tank: txt('musterRow.7') }[k]) || k, v));
        // A battle before the settlement moves this front's strength: the
        // bar above assumes it goes as history did (its own words, stakes,
        // where history lost it or it opens a front's last cities).
        if (!m.def.final) notes.push(m.def.stakes || txt('musterRow.8', m.def.reward.quick ? txt('musterRow.9', m.def.reward.quick, W.strength, m.def.reward.quickBy) : '', signed(m.def.reward.lostBy)));
        return el('div', { class: 'cw-muster' },
            el('p', {}, el('strong', {}, txt('musterRow.10', m.def.title)), notes.length ? ` · ${notes.join(' · ')}` : null),
            musterStep(id, m),
            el('ul', {}, ...m.units.map(u => el('li', { class: u.joins ? 'is-in' : 'is-out' },
                el('span', {}, u.name),
                u.joins ? null : el('small', {}, u.card ? txt('musterRow.11', josa(D.cards[u.card].short || D.cards[u.card].title, '을', '를')) : txt('musterRow.12', W.strength, u.at))))));
    }

    // The next unit the battle waits for on strength, and the divisions it
    // takes here (2026-11-02): a button when they are free, else how many
    // short. Tried on the plan itself and put back, as nextStep does; the
    // board's hardest part is often a unit one division away.
    function musterStep(id, m) {
        const wait = m.units.filter(u => !u.joins && !u.card && u.need !== undefined).sort((a, b) => a.need - b.need)[0];
        if (!wait) return null;
        const n = s.plan.alloc[id];
        let more = null;
        for (let k = 1; k <= s.plan.divisions && more === null; k++) {
            s.plan.alloc[id] = n + k;
            const mm = G.musterOf(s);
            s.plan.alloc[id] = n;
            if (mm.units.find(u => u.id === wait.id).joins) more = k;
        }
        if (more === null) return null;
        if (more <= G.free(s)) return el('button', { type: 'button', class: 'cw-step is-muster', 'data-key': `muster-${id}`, onclick: () => { act('alloc', id, n + more); render(); } }, txt('musterStep.1', U.unit, more, wait.name));
        return el('p', { class: 'cw-muster-short' }, txt('musterStep.2', josa(wait.name, '이', '가'), U.unit, more));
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
        if (G.peopleOf(s).length) return seatButton(id);
        const on = s.plan.commissar[id];
        const none = G.commissarsUsed(s) >= s.plan.commissars;
        const empty = !on && !s.plan.alloc[id];
        const from = !on && !empty && none && s.plan.commissars === 1 ? Object.keys(s.plan.commissar).find(f => s.plan.commissar[f]) : null;
        const why = empty ? txt('why.1', josa(U.unit, '을', '를'), josa(U.leader, '을', '를'))
            : !on && none && !from ? txt('why.2', U.leader, s.plan.commissars) : null;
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
        const here = s.plan.commissar[id];
        const p = G.personOf(here);
        const open = seatOpen === id;
        const any = [...G.peopleOf(s), ...(G.namelessSeats(s) ? ['*'] : [])].some(who => who === here || G.canSeat(s, id, who));
        const why = here || any ? null : !s.plan.alloc[id] ? txt('why.3', josa(U.unit, '을', '를'), josa(U.leader, '을', '를'))
            : txt('why.4', U.leader, s.plan.commissars);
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
        if (seatOpen !== id || !G.peopleOf(s).length) return null;
        const here = s.plan.commissar[id];
        const rows = G.peopleOf(s).map(who => {
            const p = G.personOf(who);
            const at = G.seatOf(s, who);
            const on = at === id;
            const fixed = p.pin && (on ? true : G.fixedHere(s, who));
            const can = !on && G.canSeat(s, id, who);
            const state = on ? 'on' : can ? 'open' : 'off';
            const tag = on ? (p.pin ? txt('rows.1') : txt('rows.2')) : fixed ? txt('rows.3', D.fronts[at].short) : can ? (at ? txt('rows.4', D.fronts[at].short) : txt('rows.5'))
                : at ? txt('rows.6', D.fronts[at].short) : !s.plan.alloc[id] ? txt('rows.7', U.unit) : txt('rows.8');
            const v = G.leaderStrength(who, id);
            return el('button', {
                type: 'button', class: 'cw-seat-row is-' + state, 'data-key': `seat-${id}-${who}`, 'aria-pressed': String(on), 'aria-disabled': state === 'off' || (on && p.pin) ? 'true' : null,
                onclick: () => {
                    if (on && p.pin) { notice(p.pinNote || txt('onclick.4')); return; }
                    if (on) { act('commissar', id, false); render(); return; }
                    if (!can) { notice(fixed ? (p.pinNote || txt('onclick.5')) : txt('onclick.6', josa(p.who[0], '은', '는'), tag)); return; }
                    act('commissar', id, who);
                    render();
                },
            }, seatMark(state), el('span', { class: 'cw-seat-face' }, picture(A.portrait(p.who[1]))),
            el('span', { class: 'cw-seat-text' }, el('strong', {}, p.who[0]), el('small', {}, p.brief || `${W.strength} +${v}`)),
            el('em', { class: 'cw-seat-tag' }, tag));
        });
        if (G.namelessSeats(s)) {
            const on = here === true;
            const can = !on && G.canSeat(s, id, '*');
            const state = on ? 'on' : can ? 'open' : 'off';
            rows.push(el('button', {
                type: 'button', class: 'cw-seat-row is-' + state, 'data-key': `seat-${id}-nameless`, 'aria-pressed': String(on), 'aria-disabled': state === 'off' ? 'true' : null,
                onclick: () => {
                    if (on) act('commissar', id, false); else if (can) act('commissar', id, '*'); else { notice(txt('onclick.7')); return; }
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

    // Cards aimed at a front (Trotsky's train) are sent from the front's own
    // card: pressing it on another front moves the card there.
    function frontCards(id) {
        return G.turnData(s).cards.filter(cid => D.cards[cid].target === 'front' && G.cardOffered(s, cid) && (!D.cards[cid].fronts || D.cards[cid].fronts.includes(id))).map(cid => {
            const card = D.cards[cid];
            const played = s.plan.cards.find(c => c.id === cid);
            const here = played && played.target === id;
            const name = card.title.replace(/^.*의 /, '');
            const away = played && !here ? D.fronts[played.target].short : null;
            const blocked = !played && !G.canPlay(s, cid, id);
            const mark = markOf(card);
            return el('button', {
                type: 'button', class: 'cw-seat ' + (here ? 'is-on' : blocked ? 'is-off' : 'is-open') + (away ? ' is-elsewhere' : ''), 'data-key': `${cid}-${id}`, 'aria-pressed': String(Boolean(here)),
                'aria-disabled': blocked ? 'true' : null,
                'data-hint': away ? txt('frontCards.1', away) : blocked && s.plan.command < card.cost ? txt('frontCards.2') : null,
                'aria-label': `${name}, ${W.strength} +${card.bonus}` + (away ? txt('frontCards.3', away) : ''), title: `${card.title}, ${W.strength} +${card.bonus}`,
                onclick: () => {
                    if (blocked) { if (s.plan.command < card.cost) notice(txt('onclick.8')); return; }
                    if (played) act('unplay', cid);
                    if (!here) act('play', cid, id);
                    render();
                },
            }, seatMark(here ? 'on' : blocked ? 'off' : 'open'), mark ? MAP_MARKS[mark].icon() : null, el('span', mark ? { class: 'visually-hidden' } : {}, name), mark ? el('b', { 'aria-hidden': 'true' }, `+${card.bonus}`) : null, away ? el('small', {}, txt('frontCards.4', away)) : null);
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
            const own = G.traitOf(s, fid, G.threatsOf(s)[front] || {});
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
    function traitRule(tr) {
        const state = !tr.counted ? null : tr.on ? (tr.by > 0 ? 'is-bites' : 'is-works') : (tr.by > 0 ? 'is-blunted' : null);
        const mark = state === 'is-blunted'
            ? el('b', { 'aria-label': txt('mark.1', W.pressure, signed(tr.by)) }, el('s', {}, signed(tr.by)))
            : state ? el('b', { 'aria-label': txt('mark.2', W.pressure, signed(tr.by)) }, signed(tr.by)) : null;
        return el('p', { class: 'cw-trait ' + (state || 'is-idle') }, tr.rule, mark);
    }

    // Who holds a front's lost cities: this season's attacker, or the
    // front's holder of record when it is quiet.
    function holderOf(id, turn) {
        const threat = turn === s.turn ? G.threatsOf(s)[id] : D.turns[turn].threats[id];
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
        const bands = G.outcomeBands(id, line, turn, f.pressure, choice, G.capBattle(s, id, turn), f.fx, f.cushion).map(b => {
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
        const foeRow = el('div', { class: 'cw-foe-row', 'aria-hidden': 'true' },
            ...Array.from({ length: f.pressure }, (_, i) => el('i', { class: `cw-unit-mark k-${kind}${i >= f.pressure - momentum ? ' is-momentum' : ''}`, style: span(i, i + 1) })),
            ...Array.from({ length: pursued }, (_, i) => el('i', { class: 'cw-unit-mark is-pursued', style: span(f.pressure + i, f.pressure + i + 1) })),
            // The enemy's pressure, and what this result leaves on the front's
            // next fight: the momentum of an enemy that broke through, or the
            // pursuit of one that broke.
            el('span', { class: 'cw-foe-count', style: `margin-left:calc(${at(f.pressure + pursued)} + 5px)` }, `${W.pressure} ${f.pressure}`,
                current.overflow ? el('span', { class: 'cw-next is-momentum' }, txt('foeRow.1', W.pressure, current.overflow * G.MOMENTUM)) : null,
                current.pursuit ? el('span', { class: 'cw-next is-pursuit' }, txt('foeRow.2', W.pressure, current.pursuit * G.PURSUIT)) : null,
                // What the enemy commander's rule leaves on the next fight here, or takes now.
                current.next ? el('span', { class: 'cw-next ' + (current.next > 0 ? 'is-momentum' : 'is-pursuit') }, txt('foeRow.3', f.fx.name, W.pressure, signed(current.next))) : null,
                current.toll ? el('span', { class: 'cw-next ' + ((current.toll.food || current.toll.by || current.toll.divisions) > 0 ? 'is-pursuit' : 'is-momentum') }, `(${f.fx.name}: ${tollWord(current.toll)})`) : null));
        const bar = el('div', { class: 'cw-meter-bar', 'aria-hidden': 'true' },
            ...bands.map(b => el('span', { class: `cw-meter-band ${b.tone}`, style: span(b.from, b.to === null ? top : b.to) })),
            ...strengthSegments(f, span),
            el('span', { class: 'cw-meter-now', style: `left:${at(Math.max(0, f.strength))}` }));
        // Each band's start, labelled by what it gives against history where
        // that changes (the momentum and pursuit bands between keep their
        // tick without a word): across both bars, the words under them.
        const ticks = bands.slice(1).map((b, i) => el('i', { class: 'cw-meter-tick', style: `left:${at(b.from)}`, title: txt('ticks.1', W.strength, b.from, versus(b.after)) },
            b.after === bands[i].after ? null : el('small', {}, b.after === hist ? txt('ticks.2') : (b.after > hist ? '▲' : '▼') + Math.abs(b.after - hist))));
        return el('div', { class: 'cw-meter' },
            el('div', { class: 'cw-meter-top' },
                el('span', { class: 'cw-meter-strength' }, el('strong', {}, `${W.strength} ${f.strength}`), note || null),
                el('span', { class: 'cw-sr' }, txt('meter.1', W.pressure, f.pressure, U.unit, f.divisions || 0, W.perDivision, f.perDivision || 0, (f.bonuses || []).map(b => `, ${b.label} ${signed(b.v)}`).join('')))),
            // The strength right under its number, the enemy's pressure under
            // it as thick, on one scale: the two to compare.
            // Pressed (a phone has no hover), the ticks are read out: from which strength the result changes.
            el('div', { class: 'cw-meter-scale', onclick: bands.length > 1 ? () => notice(bands.slice(1).map(b => txt('meter.2', W.strength, b.from, versus(b.after))).join(' · ')) : null }, bar, foeRow, ...ticks),
            el('div', { class: 'cw-stake-head' },
                now === txt('card.1') ? null : el('span', { class: 'cw-stake-verdict ' + current.tone }, `${now}: ${versus(current.after)}`),
),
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
            out.push(el('span', { class: 'cw-seg is-div' + (moved ? ' is-moved' : ''), style: span(x, x + w), title: moved ? txt('strengthSegments.1', U.unit) : null }));
            x += w;
        }
        const bonuses = f.bonuses || [];
        for (const b of bonuses.filter(b => b.v > 0)) {
            const mark = markOf(D.cards[b.kind]);
            const icon = b.kind === 'commissar' ? starIcon() : mark ? MAP_MARKS[mark].icon() : el('small', {}, `+${b.v}`);
            out.push(el('span', { class: `cw-seg is-${b.kind === 'commissar' ? 'commissar' : mark ? 'train' : 'other'}`, style: span(x, x + b.v), title: `${b.label} +${b.v}` }, icon));
            x += b.v;
        }
        const minus = bonuses.filter(b => b.v < 0 && b.kind !== 'rail').reduce((a, b) => a - b.v, 0);
        if (minus) out.push(el('span', { class: 'cw-seg is-minus', style: span(Math.max(0, x - minus), x) }, el('small', {}, `−${minus}`)));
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
            const prize = s.phase === 'plan' && i === (G.prizeOf(s, id) || {}).at - 1 ? G.prizeOf(s, id) : null;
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
        return txt('commandNote.1', G.commandOf(c), next) + (split && (D.leaders.fewer || []).some(f => G.when(s, f.when)) ? ` · ${split}` : '');
    }

    const tooMany = () => txt('tooMany.1', josa(U.unit, '이', '가'), josa(U.unit, '을', '를'));

    function effectText(card, id) {
        const out = [];
        if (card.bonus) out.push(txt('effectText.1', W.strength, card.bonus));
        if (card.divisions) out.push(`${U.unit} ${signed(card.divisions)}`);
        if (card.food) out.push(`${U.food} ${signed(card.food)}`);
        for (const [k, label] of Object.entries(U.cardStats)) {
            if (card[k]) out.push(`${label} ${signed(G.cardStat(s, card, id, k))}` + (card.escalates ? txt('effectText.2') : ''));
        }
        if (card.needs === 'unrest') out.push(s.unrest ? txt('effectText.3', U.unrest, U.unit, G.cardDivisions(s, card)) : txt('effectText.4', U.unrest, U.unit));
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
        return s.plan.command + s.plan.cards.reduce((n, c) => n + (D.cards[c.id].cost || 0), 0);
    }
    function cardsHead() {
        const left = s.plan.command, total = commandTotal();
        const pips = el('span', { class: 'cw-cmd-pips', 'aria-hidden': 'true' },
            ...Array.from({ length: total }, (_, i) => el('i', { class: i < left ? 'is-left' : 'is-spent' })));
        return el('h3', { id: 'cwCardsTitle', 'aria-label': txt('cardsHead.1', total, left) },
            txt('cardsHead.2', left), total ? pips : null);
    }
    let cardAt = null;              // phone: the card picked in the list (screen state)
    let cardTurn = null;            // the season it was picked in
    function renderCardDeck(offered) {
        const box = $('cwCards');
        if (cardTurn !== s.turn || !offered.includes(cardAt)) { cardAt = offered[0] || null; cardTurn = s.turn; }
        const head = cardsHead();
        if (!cardAt) return box.replaceChildren(head);
        const stateOf = id => {
            const played = s.plan.cards.find(c => c.id === id);
            if (played) return ['is-played', played.target ? `✓ ${D.fronts[played.target].short}` : txt('stateOf.1')];
            const card = D.cards[id];
            const can = card.target === 'front' ? G.activeFronts(s).some(f => (!card.fronts || card.fronts.includes(f)) && G.canPlay(s, id, f)) : G.canPlay(s, id);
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
        const played = s.plan.cards.find(c => c.id === id);
        const unplay = () => { if (!act('unplay', id)) notice(txt('unplay.1', josa(U.unit, '이', '가'), josa(U.unit, '을', '를'))); render(); };
        let foot;
        if (card.target === 'front') {
            // The fronts it may go to, the one it is on pressed (pressed again, it comes back).
            const fronts = G.activeFronts(s).filter(f => !card.fronts || card.fronts.includes(f));
            foot = el('div', { class: 'cw-card-foot', role: 'group', 'aria-label': txt('renderCardDeck.1', card.title, josa(card.title, '을', '를')) }, el('span', { class: 'cw-card-foot-label', 'aria-hidden': 'true' }, txt('renderCardDeck.2')), ...fronts.map(f => {
                const here = played && played.target === f;
                const blocked = !played && !G.canPlay(s, id, f);
                return el('button', {
                    type: 'button', 'data-key': `send-${id}-${f}`, 'aria-pressed': String(Boolean(here)), 'aria-disabled': blocked ? 'true' : null, class: blocked ? 'is-off' : null,
                    onclick: () => {
                        if (here) return unplay();
                        if (blocked) { notice(s.plan.command < card.cost ? txt('onclick.9', card.cost, s.plan.command) : txt('onclick.10')); return; }
                        if (played) act('unplay', id);
                        act('play', id, f);
                        render();
                    },
                }, here ? `✓ ${D.fronts[f].short}` : D.fronts[f].short);
            }));
        } else if (played) {
            foot = el('div', { class: 'cw-card-foot' }, el('button', { type: 'button', 'data-key': `unplay-${id}`, onclick: unplay }, txt('renderCardDeck.3')));
        } else {
            const idle = card.needs === 'unrest' && !s.unrest;
            const why = G.canPlay(s, id) ? null
                : idle ? card.idle || null
                : s.plan.command < card.cost ? txt('why.5', card.cost, s.plan.command)
                : card.divisions < 0 ? txt('why.6', U.unit, -card.divisions) : null;
            foot = el('div', { class: 'cw-card-foot' + (why ? ' is-blocked' : '') },
                el('button', { type: 'button', class: 'cw-primary', 'data-key': `play-${id}`, disabled: !G.canPlay(s, id), onclick: () => { act('play', id); render(); } }, idle ? txt('renderCardDeck.4', josa(U.unrest, '이', '가')) : txt('renderCardDeck.5', card.cost)),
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
        const t = G.turnData(s);
        $('cwCards').classList.toggle('is-deck', PHONE.matches);
        if (PHONE.matches) return renderCardDeck(t.cards.filter(id => G.cardOffered(s, id)));
        const items = [cardsHead()];
        const grid = el('div', { class: 'cw-card-grid' });
        for (const id of t.cards) {
            if (!G.cardOffered(s, id)) continue;
            const card = D.cards[id];
            const played = s.plan.cards.find(c => c.id === id);
            let control;
            if (played) {
                control = el('button', { type: 'button', 'data-key': `unplay-${id}`, onclick: () => { if (!act('unplay', id)) notice(txt('onclick.11', josa(U.unit, '이', '가'), josa(U.unit, '을', '를'))); render(); } },
                    played.target ? txt('renderCards.1', D.fronts[played.target].short) : txt('renderCards.2'));
            } else if (card.target === 'front') {
                control = el('button', { type: 'button', onclick: () => { showPane('cwFronts'); const box = $('cwFronts'); box.scrollIntoView({ block: 'start' }); const first = box.querySelector(`[data-key^="${id}-"]`); if (first) first.focus({ preventScroll: true }); } },
                    PHONE.matches ? txt('renderCards.3') : txt('renderCards.4'));
            } else {
                const idle = card.needs === 'unrest' && !s.unrest;
                // Why a card cannot be played is written under its button, not left to a hover.
                const why = G.canPlay(s, id) ? null
                    : idle ? card.idle || null
                    : s.plan.command < card.cost ? txt('why.7', card.cost, s.plan.command)
                    : card.divisions < 0 ? txt('why.8', U.unit, -card.divisions) : null;
                const button = el('button', { type: 'button', 'data-key': `play-${id}`, disabled: !G.canPlay(s, id), onclick: () => { act('play', id); render(); } }, idle ? txt('button.1', josa(U.unrest, '이', '가')) : txt('button.2', card.cost));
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
        const line = v => el('li', {}, v.who ? speaker(v.who) : el('strong', { class: 'cw-talk-as' }, v.as), el('q', {}, v.text));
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

    function optionButton(o, key, pressed, onclick) {
        return el('button', { type: 'button', class: 'cw-option', 'data-key': key, 'aria-pressed': String(pressed), onclick },
            el('strong', {}, o.label), optionChips(o), el('span', {}, o.effect));
    }

    // The season's decisions come one at a time: its incidents, then its
    // fork. One decided stays open as it was, its ways and what each does
    // in sight with the one taken pressed (another press changes it); one
    // not reached yet waits hidden.
    function decideNow() {
        const list = G.incidentsOf(s).map(inc => [inc.id, Boolean(G.responseOf(s, inc))]).concat([['choice', Boolean(s.plan.choice)]]);
        const next = list.find(([, done]) => !done);
        return next ? next[0] : null;
    }

    // Chosen: on to the next decision still open, brought under the bar
    // (a phone shows it in place of the one just decided).
    function decidedNow() {
        const now = decideNow();
        if (PHONE.matches) {
            if (now) deckAt = now;
            render();
            const step = now && document.querySelector(`[data-key="deck-${now}"]`);
            if (step) step.focus({ preventScroll: true });
            return;
        }
        render();
        if (!now) return;
        const next = now === 'choice' ? $('cwChoice') : $('cwIncident').querySelector(`[data-decision="${now}"]`);
        if (!next) return;
        const pin = crumb.classList.contains('has-status') ? crumb.getBoundingClientRect().bottom : 0;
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
        const ids = G.incidentsOf(s).map(inc => inc.id).concat('choice');
        if (deckTurn !== s.turn || !ids.includes(deckAt)) { deckAt = decideNow() || ids[0]; deckTurn = s.turn; }
        return deckAt;
    }
    function deckSteps() {
        const incs = G.incidentsOf(s);
        const list = incs.map((inc, i) => [inc.id, incs.length > 1 ? txt('list.2', i + 1) : txt('list.3'), inc.title, Boolean(G.responseOf(s, inc))])
            .concat([['choice', txt('list.4'), G.turnData(s).choice.title, Boolean(s.plan.choice)]]);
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
        const on = s && s.phase === 'plan' && PHONE.matches && !$('cwCampaign').hidden;
        const box = on && campTab === 'state' ? boxes.find(b => !b.hidden && b.classList.contains('is-deck'))
            : on && campTab === 'cards' && $('cwCards').classList.contains('is-deck') ? $('cwCards') : null;
        // The page held still (war.css); a class, not :has(), so it is in force when measured.
        document.documentElement.classList.toggle('cw-deck-lock', Boolean(box));
        if (!box) return;
        const hud = $('cwPlay').querySelector('.cw-hud');
        const pin = crumb.classList.contains('has-status') ? crumb.offsetHeight : 0;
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
        return el('div', { class: 'cw-options', role: 'group', 'aria-label': c.title }, ...c.options.map(o => optionButton(o, `choice-${o.id}`, s.plan.choice === o.id,
            () => { if (!act('choose', o.id)) { notice(tooMany()); return render(); } decidedNow(); })));
    }

    function renderChoice() {
        const c = G.turnData(s).choice;
        const now = decideNow();
        const box = $('cwChoice');
        const deck = PHONE.matches;
        box.classList.toggle('is-deck', deck);
        if (deck && deckShown() !== 'choice') { box.hidden = true; return box.replaceChildren(); }
        const waits = !deck && now !== 'choice' && !s.plan.choice;
        box.classList.toggle('is-folded', waits);
        if (waits) return box.replaceChildren();
        const head = [el('p', { class: 'games-kicker' }, s.plan.choice ? txt('head.1') : txt('head.2')), el('h3', { id: 'cwChoiceTitle' }, c.title)];
        const read = [...(c.picture ? [figure(c.picture, 'cw-choice-picture')] : []), ...setting(c)];
        if (deck) return box.replaceChildren(...deckParts(head, read, choiceOptions(c)));
        // replaceChildren writes a null as the text "null".
        box.replaceChildren(...[...head, ...read, choiceOptions(c),
            now === null ? el('button', { type: 'button', class: 'cw-primary cw-step-next', 'data-key': 'decide-next', onclick: () => stepTo('ops') }, txt('renderChoice.1')) : null].filter(Boolean));
    }

    // The season's incidents: what happened, and the answers to each; a
    // season with two counts them in the kicker.
    function renderIncident() {
        const list = G.incidentsOf(s);
        if (!list.length) return;
        const now = decideNow();
        const box = $('cwIncident');
        const deck = PHONE.matches;
        box.classList.toggle('is-deck', deck);
        const parts = (inc, i) => {
            const kicker = txt('parts.1', list.length > 1 ? ` ${list.indexOf(inc) + 1}/${list.length}` : '');
            return [[el('p', { class: 'games-kicker' }, G.responseOf(s, inc) ? kicker : txt('parts.2', kicker)),
                el('h3', { id: i ? null : 'cwIncidentTitle' }, inc.title)],
            setting(inc),
            el('div', { class: 'cw-options', role: 'group', 'aria-label': inc.title }, ...inc.options.map(o => optionButton(o, `respond-${o.id}`, s.plan.responses[inc.id] === o.id, () => {
                if (!act('respond', o.id)) {
                    const card = (o.bars || []).map(id => D.cards[id]).find(Boolean);
                    notice(card && s.plan.cards.some(c => o.bars.includes(c.id)) ? txt('parts.3', card.title) : tooMany());
                    return render();
                }
                decidedNow();
            })))];
        };
        if (deck) {
            const inc = list.find(x => x.id === deckShown());
            if (!inc) { box.hidden = true; return box.replaceChildren(); }
            return box.replaceChildren(...deckParts(...parts(inc, 0)));
        }
        const shown = list.filter(inc => now === inc.id || G.responseOf(s, inc));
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
        if (!pane || tabOf(pane.dataset.pane) === campTab) return;
        campTab = tabOf(pane.dataset.pane);
        render();
        if (fromTop) toTop($('cwCampaign'));
    }

    $('cwTabs').addEventListener('click', e => {
        const tab = e.target.closest('button');
        if (!tab || tab.dataset.tab === campTab) return;
        campTab = tab.dataset.tab;
        render();
        toTop($('cwCampaign'));
    });
    PHONE.addEventListener('change', () => { if (s) render(); });

    // A jump to where a step of the season is done. The fronts: their row
    // just under the map pinned on a phone, the open card below it.
    function go(target) {
        // A phone's decisions are shown one at a time in place: the first still open there.
        if (PHONE.matches && (target === 'cwIncident' || target === 'cwChoice')) {
            const open = target === 'cwChoice' ? 'choice' : (G.incidentsOf(s).find(inc => !G.responseOf(s, inc)) || {}).id;
            if (open) deckAt = open;
            campTab = 'state';
            return render();
        }
        showPane(target);
        const card = target === 'cwFronts' && $(target).querySelector('article.cw-front');
        if (card) return revealCard(card);
        const box = $(target);
        if (box) box.scrollIntoView({ block: 'start', behavior: stillMotion() ? 'auto' : 'smooth' });
    }

    // The season's plan taken whole (2026-11-02): each front against
    // history, the medal it earns (no front behind history, one ahead:
    // ui.medal), the front whose fall ends the war (its defeat line) lost
    // under the plan (doom) or should the season's battle on it be lost
    // (risk), and a front whose city costs dear when it falls (onLost).
    function outlook() {
        const fc = G.forecast(s);
        const def = G.battleOf(s);
        const fronts = Object.entries(fc.fronts).map(([id, f]) => ({ id, d: s.lines[id] + f.change - D.fronts[id].history[s.turn] }));
        const out = { fronts, sum: fronts.reduce((a, x) => a + x.d, 0), doom: null, risk: null, falls: [] };
        out.medal = Boolean(U.medal) && fronts.length > 0 && fronts.every(x => x.d >= 0) && fronts.some(x => x.d > 0);
        for (const [id, f] of Object.entries(fc.fronts)) {
            const front = D.fronts[id];
            const after = s.lines[id] + f.change;
            if (front.defeat && after <= front.defeat.at) out.doom = id;
            else if (front.defeat && def && !def.final && def.front === id && def.reward && def.reward.lostBy && !s.battles[def.id]
                && s.lines[id] + G.outcomeOf(s, id, f.margin + def.reward.lostBy, f.pressure).change <= front.defeat.at) out.risk = id;
            if (front.onLost && after <= front.onLost.at && !s.fallen[id]) out.falls.push(id);
        }
        return out;
    }
    // The city whose fall ends the war, or costs dear, on a front.
    const lastCity = (id, at) => D.fronts[id].cities[at][0];
    // The plan as it stood when the send was pressed on a doomed front: a
    // second press sends it; any change to the plan asks again.
    let doomArmed = null;
    const planKey = () => JSON.stringify(s.plan);

    // The doomed front's card, and the battle's that could doom it, say so,
    // in one line (2026-12-04, the owner: no wrap, the city named once):
    // 「이대로면 레닌그라드 함락 · 생산 −10 · 지휘 −10」.
    function doomNote(id, look) {
        const front = D.fronts[id];
        if (look.doom === id) return el('p', { class: 'cw-doom', role: 'note' }, el('strong', {}, txt('doomNote.1', lastCity(id, front.defeat.at))), txt('doomNote.2'));
        if (look.risk === id) return el('p', { class: 'cw-doom is-risk', role: 'note' }, el('strong', {}, txt('doomNote.3', josa(G.battleOf(s).title, '을', '를'), lastCity(id, front.defeat.at))), txt('doomNote.4'));
        if (look.falls.includes(id)) return el('p', { class: 'cw-doom is-fall', role: 'note' }, el('strong', {}, txt('doomNote.5', lastCity(id, front.onLost.at))), (fx => fx.length ? ` · ${fx.map(([k, v]) => `${U.cardStats[k] || k} ${signed(v)}`).join(' · ')}` : null)(Object.entries(front.onLost.effects || {})));
        return null;
    }

    // The season's outlook on the order bar: the doom first, else the
    // fronts against history and the medal the plan would earn.
    function outlookChip(look) {
        const battle = G.battleOf(s);
        if (look.doom) return el('p', { class: 'cw-outlook is-doom', role: 'status' }, txt('outlookChip.1', josa(lastCity(look.doom, D.fronts[look.doom].defeat.at), '이', '가')));
        const sum = look.sum;
        const about = [sum ? txt('about.1', Math.abs(sum), sum > 0 ? txt('about.2') : txt('about.3')) : txt('about.4'), battle && !battle.final ? txt('about.5') : null, U.medal ? `${U.medal.name}: ${U.medal.rule}` : null].filter(Boolean).join(' · ');
        return el('p', { class: 'cw-outlook' + (sum > 0 ? ' is-ahead' : sum < 0 ? ' is-behind' : ''), role: 'status', title: battle && !battle.final ? txt('outlookChip.2') : null, onclick: () => notice(about) },
            el('span', {}, txt('outlookChip.3')), el('b', {}, sum ? `${sum > 0 ? '▲' : '▼'}${Math.abs(sum)}` : txt('outlookChip.4')),
            U.medal ? el('span', { class: 'cw-medal-chip' + (look.medal ? ' is-got' : ''), title: `${U.medal.name}: ${U.medal.rule}`, 'aria-label': `${U.medal.name} ${look.medal ? txt('outlookChip.5') : txt('outlookChip.6', U.medal.rule)}` },
                medalIcon(), U.medal.short || U.medal.name) : null);
    }

    // A season's medal, from its record: no front behind history, one ahead.
    function medalOf(r) {
        const fronts = Object.values(r.fronts);
        return Boolean(U.medal) && fronts.length > 0 && fronts.every(f => f.after >= f.history) && fronts.some(f => f.after > f.history);
    }

    // The medal's badge: a salute's burst, eight rays round a dot, one
    // stroke that never overlaps itself (2026-12-04, the owner: the star with
    // a banner over it read as marks piled up; it was that before).
    function medalIcon(cls) {
        const node = svg('svg', { viewBox: '0 0 24 24', class: 'cw-medal' + (cls ? ' ' + cls : ''), 'aria-hidden': 'true' });
        const rays = Array.from({ length: 8 }, (_, i) => {
            const a = i * Math.PI / 4, c = Math.cos(a), sn = Math.sin(a), f = n => n.toFixed(2);
            return `M${f(12 + 5 * c)} ${f(12 + 5 * sn)}L${f(12 + 10.5 * c)} ${f(12 + 10.5 * sn)}`;
        }).join('');
        node.append(svg('path', { d: rays, class: 'cw-medal-rays' }));
        node.append(svg('circle', { cx: 12, cy: 12, r: 2.2, class: 'cw-medal-dot' }));
        return node;
    }

    // What must still be chosen before the season can be sent.
    const missingSteps = () =>[G.incidentsOf(s).some(inc => !G.responseOf(s, inc)) ? [txt('missingSteps.1'), 'cwIncident'] : null, !s.plan.choice ? [txt('missingSteps.2'), 'cwChoice'] : null].filter(Boolean);

    function renderCommand() {
        const kept = G.free(s);
        const saved = kept - Math.ceil(kept * D.economy.food.reserveEats);
        const old = $('cwCommand').querySelector('.cw-settle-alert');
        if (old) old.remove();
        // The incident and the fork first (they change what the fronts
        // need), then the fronts. The first left undone is marked as the
        // next. The fronts are done once any division is sent: those kept
        // back are a reserve that eats half.
        const steps = [
            G.incidentsOf(s).length ? { done: G.incidentsOf(s).every(inc => G.responseOf(s, inc)), label: txt('steps.1'), target: 'cwIncident', guide: txt('steps.2') } : null,
            { done: Boolean(s.plan.choice), label: txt('steps.3'), target: 'cwChoice', guide: txt('steps.4') },
            { done: G.allocated(s) > 0, label: `${U.unit} ${G.allocated(s)}/${s.plan.divisions}`, target: 'cwFronts', guide: txt('steps.5', josa(U.unit, '을', '를')) },
        ].filter(Boolean);
        const next = steps.find(x => !x.done);
        // On a phone the tabs stand in for the chips: one with a step left is marked.
        // No card played while one could be: marked too, though the season can go without.
        const left = new Set(steps.filter(x => !x.done).map(x => tabOf($(x.target).closest('[data-pane]').dataset.pane)));
        if (!s.plan.cards.length && G.turnData(s).cards.some(id => G.cardOffered(s, id) && s.plan.command >= D.cards[id].cost)) left.add(tabOf('cards'));
        // Divisions not yet sent keep the operations tab marked (they may stay back as a reserve).
        const unsent = G.free(s);
        if (unsent > 0) left.add(tabOf($('cwFronts').closest('[data-pane]').dataset.pane));
        $('cwTabs').querySelectorAll('button').forEach(b => {
            b.classList.toggle('is-undone', left.has(b.dataset.tab));
            if (left.has(b.dataset.tab)) b.setAttribute('aria-label', txt('renderCommand.1', b.textContent)); else b.removeAttribute('aria-label');
        });
        $('cwTodo').replaceChildren(...steps.map(x => el('button', {
            type: 'button', class: 'cw-todo-item' + (x.done ? ' is-done' : x === next ? ' is-next' : ''), onclick: () => go(x.target),
        }, x.done ? '✓ ' : '', x.label)));
        // The first season says the next step in words, and where it is done.
        const first = G.calendar(s).indexOf(s.turn) === 0;
        let guide = $('cwCommand').querySelector('.cw-guide');
        if (first && !guide) $('cwCommand').prepend(guide = el('button', { type: 'button', class: 'cw-guide' }));
        if (!first && guide) guide.remove();
        $('cwCommand').classList.toggle('has-guide', first);
        if (first) {
            const opsName = ($('cwTabs').querySelector(`[data-tab="${tabOf($('cwFronts').closest('[data-pane]').dataset.pane)}"]`) || { textContent: txt('opsName.1') }).textContent;
            guide.replaceChildren(el('span', {}, txt('renderCommand.2')), next ? next.guide
                : unsent > 0 ? txt('renderCommand.3', U.unit, unsent, opsName)
                    : txt('renderCommand.4', (G.nextBattleOf(s) ? G.nextBattleOf(s).settle : txt('renderCommand.5')).replace(/\s*→$/, '')));
            guide.onclick = () => next ? go(next.target) : unsent > 0 ? go('cwFronts') : $('cwSettle').focus();
        }
        const missing = missingSteps().map(([label]) => label);
        $('cwCommandNote').textContent = missing.length ? txt('renderCommand.6', missing.join(txt('renderCommand.7')))
            : txt('renderCommand.8', U.food, G.forecast(s).supply.need) + (saved > 0 ? txt('renderCommand.9', saved) : '');
        // The plan's outlook beside it: the war lost, or the fronts against history.
        const look = outlook();
        const old2 = $('cwOutlook');
        if (old2) old2.remove();
        const chip = outlookChip(look);
        chip.id = 'cwOutlook';
        $('cwCommandNote').before(chip);
        if (doomArmed !== null && (doomArmed !== planKey() || !look.doom)) doomArmed = null;
        // Pressed before the season is ready, it says what is missing and goes there.
        $('cwSettle').classList.toggle('is-waiting', !G.canSettle(s));
        $('cwSettle').classList.toggle('is-armed', doomArmed !== null);
        $('cwSettle').textContent = doomArmed !== null ? txt('renderCommand.10') : G.nextBattleOf(s) ? G.nextBattleOf(s).settle : txt('renderCommand.11');
        if (doomArmed !== null) $('cwCommand').prepend(el('p', { class: 'cw-settle-alert', role: 'alert' },
            txt('renderCommand.12', josa(lastCity(look.doom, D.fronts[look.doom].defeat.at), '이', '가'))));
    }

    function reviewFronts() {
        const r = s.records[s.records.length - 1];
        return Object.entries(r.fronts).map(([id, f]) => {
            const d = f.after - f.history;
            return withSpotlight(id, el('article', { class: 'cw-front is-result' },
                el('header', {}, el('h4', {}, D.fronts[id].name, trendMark(d))),
                meter(id, f, f.before, r.turn, r.choice, txt('reviewFronts.1'))));
        });
    }

    // A battle fought before this season's settlement: how it went, what it
    // did to its front, and history's.
    function foughtBattle() {
        const def = G.battleOf(s);
        const r = def && !def.final && s.battles[def.id];
        if (!r) return null;
        const v = G.battleResult(s, def.front);
        const result = foughtText(r);
        // A battle with a reward moves its front's strength; one that opens
        // a front's last cities says what it decided.
        const effect = def.reward ? [` · ${D.fronts[def.front].name} ${W.strength} `, v ? signed(v.v) : r.result === 'won' && def.reward.quick ? txt('effect.1', def.reward.quick, def.reward.quickBy) : txt('effect.2')] : [` · ${def.outcome[r.result === 'won' ? 'won' : 'lost']}`];
        return el('div', { class: 'cw-history' },
            el('p', { class: 'games-kicker' }, def.title),
            el('p', {}, el('strong', {}, result), ...effect, battleFeats(def, r)),
            meritList(meritsOf(def, s.battle, r), 'is-review'),
            el('p', {}, ...glossed(def.history, reviewGlossed)));
    }

    // How a fought battle went: won in n turns, held to the end, lost.
    function foughtText(r) {
        if (r.assumed) return txt('foughtText.1');
        if (r.result !== 'won') return txt('foughtText.2');
        return r.held ? txt('foughtText.3', r.turns) : txt('foughtText.4', r.turns);
    }

    // A battle's merits (ui.merits, 2026-11-02): the win, a quick one (its
    // reward's quick turns, else the board's par, with what the quick win
    // brings its front), and every one of the player's units brought back.
    // While the battle lasts each says whether it can still be had (open);
    // once it is over (r, the fought battle), whether it was (got).
    function meritsOf(def, b, r) {
        if (!U.merits || (r && r.assumed)) return [];
        const par = (def.reward && def.reward.quick) || def.par;
        const won = Boolean(r) && r.result === 'won';
        const turn = r ? r.turns : b.turn;
        const lost = r ? r.lost : B.lost(b);
        const quickBy = def.reward && def.reward.quick ? def.reward.quickBy : 0;
        const carry = def.reward && def.reward.quick && def.reward.carry ? def.reward.carry : null;
        return [
            { id: 'won', label: txt('meritsOf.1'), got: won, open: !r },
            par ? { id: 'quick', label: txt('meritsOf.2', par) + (quickBy ? ` · ${W.strength} +${quickBy}` : '') + (carry ? txt('meritsOf.3', W.pressure, -carry.pressure) : ''), got: won && turn <= par, open: !r && turn <= par } : null,
            lost === undefined ? null : { id: 'whole', label: U.merits.whole, got: won && lost === 0, open: !r && lost === 0, note: lost ? txt('meritsOf.4', lost) : null },
        ].filter(Boolean);
    }

    function meritList(merits, cls) {
        if (!merits.length) return null;
        return el('ul', { class: 'cw-merits' + (cls ? ' ' + cls : ''), 'aria-label': txt('meritList.1', merits.filter(m => m.got).length, merits.length) },
            ...merits.map(m => el('li', { class: m.got ? 'is-got' : m.open ? 'is-open' : 'is-missed' },
                el('span', { class: 'cw-merit-star', 'aria-hidden': 'true' }, m.got ? '★' : '☆'), m.label,
                m.note ? el('small', {}, ` · ${m.note}`) : null,
                el('span', { class: 'cw-sr' }, m.got ? txt('meritList.2') : m.open ? txt('meritList.3') : txt('meritList.4')))));
    }
    const meritStars = merits => merits.map(m => (m.got ? '★' : '☆')).join('');

    // The feats used and the units that surrendered in a fought battle.
    function battleFeats(def, r) {
        const all = def.units.map(u => u.feat).filter(Boolean);
        const names = (r.feats || []).map(id => all.find(f => f.id === id)).filter(Boolean).map(f => `★ ${f.name}`);
        return [names.length ? ` · ${names.join(', ')}` : '', r.captured ? txt('battleFeats.1', r.captured) : ''].join('');
    }

    // What the broken enemy left behind this season, and the prisoners
    // who join the next season's draft.
    function spoilsOf(r) {
        if (!r.spoils || !r.spoils.length) return null;
        const items = r.spoils.map(x => {
            if (x.battle) return el('li', {}, el('strong', {}, D.battles[x.battle].title), txt('items.3', D.battles[x.battle].enemyName || U.enemy, x.captured));
            if (x.prize) {
                const city = D.fronts[x.front].cities[D.fronts[x.front].prize.at - 1][0];
                return el('li', {}, el('strong', {}, txt('items.4', city)), ` · ${x.what}` + (x.food ? ` · ${U.food} +${x.food}` : ''));
            }
            const f = x.foe && D.factions[x.foe];
            return el('li', {}, f ? picture(A.shield(x.foe, f)) : null, el('strong', {}, D.fronts[x.front].name),
                txt('items.5', f ? foeAs(x.foe, x.front).short + txt('items.6') : txt('items.7'), x.what || txt('items.8', U.food), U.food, x.food));
        });
        return el('div', { class: 'cw-history cw-spoils' },
            el('p', { class: 'games-kicker' }, txt('spoilsOf.1')),
            el('ul', {}, ...items),
            s.captured ? el('p', {}, el('strong', {}, txt('spoilsOf.2', U.unit, s.captured))) : null);
    }

    // The season told as the fronts' dispatches (2026-11-02): on each front
    // fought, what changed hands and who took it, then where history stood;
    // a headline of the cities taken and lost. The map and the meters show
    // the same in dots; this says it in words, with the enemy by name.
    function dispatchOf(r) {
        const threats = G.threatsOf(s);
        const taken = [], fell = [];
        const rows = Object.entries(r.fronts).map(([id, f]) => {
            const front = D.fronts[id];
            const names = (a, b) => front.cities.slice(a, b).map(c => c[0]).join('·');
            const fid = ((threats[id] || {}).foes || [])[0];
            const foe = fid ? foeAs(fid, id).short : U.enemy;
            let what;
            // A city the Reds held when the war began is retaken; one past it, taken.
            const back = f.after <= D.startLines[id];
            if (f.after > f.before) { what = `${josa(names(f.before, f.after), '을', '를')} ${back ? txt('rows.9') : txt('rows.10')}`; taken.push([names(f.before, f.after), back]); }
            else if (f.after < f.before) { what = txt('rows.11', josa(foe, '이', '가'), josa(names(f.after, f.before), '을', '를')); fell.push(names(f.after, f.before)); }
            else if (f.after) what = txt('rows.12', front.cities[f.after - 1][0]);
            else what = txt('rows.13', josa(foe, '이', '가'));
            const d = f.after - f.history;
            // Ahead of history: where history's enemy came further than ours did,
            // it is the enemy that moved (it took those cities too); where the
            // front went forward, history's own troops stopped short of them.
            const hist = d > 0 ? (f.history < f.before ? txt('rows.14', josa(foe, '이', '가'), front.cities[f.history][0]) : txt('rows.15', names(f.history, f.after))) : d < 0 ? txt('rows.16', josa(names(f.after, f.history), '을', '를')) : txt('rows.17');
            return el('li', { class: d > 0 ? 'is-ahead' : d < 0 ? 'is-behind' : '' },
                el('strong', {}, front.name), ' ', what, '. ', el('span', { class: 'cw-dispatch-hist' }, (d > 0 ? '▲ ' : d < 0 ? '▼ ' : '') + hist + '.'));
        });
        const head = taken.length || fell.length
            ? [...taken.map(([n, back]) => `${n} ${back ? txt('head.3') : txt('head.4')}`), fell.length ? txt('head.5', fell.join('·')) : null].filter(Boolean).join(' · ')
            : txt('head.6');
        return el('div', { class: 'cw-dispatch' },
            el('p', { class: 'cw-dispatch-kicker' }, txt('dispatchOf.1', D.turns[r.turn].date)),
            el('p', { class: 'cw-dispatch-head' }, head + (taken.length && !fell.length ? '!' : '')),
            el('ul', {}, ...rows));
    }

    function renderReview() {
        const t = G.turnData(s);
        const r = s.records[s.records.length - 1];
        const c = t.choice;
        const mine = c.options.find(o => o.id === r.choice);
        const theirs = c.options.find(o => o.id === c.history);
        const same = r.choice === c.history;
        const next = s.phase === 'battle'
            ? el('button', { type: 'button', class: 'cw-primary', onclick: () => { reviewSeen = true; historyMap = false; S.play('battle'); render(); $('cwBattle').scrollIntoView({ block: 'start' }); } }, s.battle.def.open)
            : el('button', { type: 'button', class: 'cw-primary', onclick: () => { act('next'); historyMap = false; render(); $('cwPlay').scrollIntoView({ block: 'start' }); holdMotion(); announce(`${G.turnData(s).date} ${G.turnData(s).title}`); } }, txt('next.2'));
        reviewGlossed = new Set();
        // The verdict first (2026-10-29): the cities held against history's,
        // then the gauges; the history behind the choices folds below.
        const ahead = Object.values(r.fronts).reduce((sum, f) => sum + f.after - f.history, 0);
        const reviewItems = [
            el('h3', { id: 'cwReviewTitle' }, txt('reviewItems.1', t.date)),
            dispatchOf(r),
            el('div', { class: 'cw-season-head' },
                el('p', { class: 'cw-season-verdict ' + (ahead > 0 ? 'is-ahead' : ahead < 0 ? 'is-behind' : 'is-even') },
                    ahead ? txt('reviewItems.2', Math.abs(ahead), ahead > 0 ? txt('reviewItems.3') : txt('reviewItems.4')) : txt('reviewItems.5')),
                medalOf(r) ? el('p', { class: 'cw-medal-award' + (stillMotion() || medalSeen.has(r) ? '' : ' is-fresh') },
                    medalIcon('is-big'), el('span', {}, el('strong', {}, U.medal.name), el('small', {}, txt('reviewItems.6', U.medal.rule, s.records.filter(medalOf).length)))) : null),
            medalOf(r) && s.records.filter(medalOf).length === 1 && U.medal.note ? el('p', { class: 'cw-note' }, U.medal.note) : null,
            ledgerOf(r),
            ...(notes => notes.length ? [el('ul', { class: 'cw-notes' }, ...notes.map(n => el('li', {}, n)))] : [])(r.ledger ? r.notes.filter(n => !inLedger(r).has(n)) : r.notes),
            spoilsOf(r),
            foughtBattle(),
            el('details', { class: 'cw-history-fold' },
                el('summary', {}, txt('reviewItems.7', same ? txt('reviewItems.8') : txt('reviewItems.9'))),
                ...incidentHistory(t, r),
                el('div', { class: 'cw-history' },
                    el('h4', {}, c.title),
                    el('p', {}, el('strong', {}, txt('reviewItems.10', mine.label)), ' · ', el('strong', {}, txt('reviewItems.11', theirs.label)), same ? txt('reviewItems.12') : ''),
                    el('p', {}, ...glossed(c.after, reviewGlossed)),
                    el('p', { class: 'cw-links' }, ...c.links.map(link)),
                    el('p', {}, ...glossed(t.after, reviewGlossed)),
                    el('p', { class: 'cw-links' }, ...t.links.map(link)))),
            next].filter(Boolean);
        medalSeen.add(r);
        $('cwReview').replaceChildren(...reviewItems);
    }
    const medalSeen = new WeakSet();

    // The season's account: each stat from where it stood to where it is,
    // on a gauge with the lines that matter, what moved it, and what the
    // next season gets of it. Its gauges move the first time it shows.
    function ledgerOf(r) {
        if (!r.ledger) return null;
        const fresh = !ledgerSeen.has(r) && !stillMotion();
        ledgerSeen.add(r);
        const rows = U.hud.map((h, k) => {
            const a = r.ledger.from[h.stat], b = r.stats[h.stat], diff = b - a;
            const [lo, hi] = [D.economy.stats[h.stat].min ?? 0, D.economy.stats[h.stat].max ?? 100];
            const pct = v => `${(100 * (v - lo)) / (hi - lo)}%`;
            const marks = statMarks(h.stat);
            const crossed = marks.filter(([v]) => (a >= v) !== (b >= v));
            const inForce = crossed.length ? null : marks.slice().reverse().find(([v]) => b < v);
            const ahead = marks.find(([v]) => v <= b && !crossed.some(m => m[0] === v));
            // A line's words run from it toward the gauge's wider side, so none leaves the screen.
            const edge = v => (v - lo) / (hi - lo) < 0.5 ? ' is-near-start' : ' is-near-end';
            const mark = ([v, label], cls) => el('i', { class: 'cw-gauge-mark ' + cls + edge(v), style: `left:${pct(v)}` }, el('span', {}, cls === 'is-rose' ? txt('mark.3', v) : cls === 'is-fell' ? txt('mark.4', v, label) : cls === 'is-in-force' ? txt('mark.5', v, label) : txt('mark.6', v, label)));
            const causes = r.ledger.items.filter(x => x.d[h.stat]);
            return el('div', { class: 'cw-ledger-row' + (diff > 0 ? ' is-up' : diff < 0 ? ' is-down' : ''), style: `--k:${k}` },
                el('p', { class: 'cw-ledger-head' }, el('strong', {}, h.label),
                    el('span', { class: 'cw-ledger-value' }, `${a} → `, el('b', {}, String(b))),
                    el('span', { class: 'cw-ledger-delta' }, signed(diff))),
                el('div', { class: 'cw-gauge', role: 'img', 'aria-label': txt('rows.18', h.label, a, b) + crossed.map(([v, l]) => `, ${v} ${b < v ? txt('rows.19') : txt('rows.20')}: ${l}`).join('') },
                    el('i', { class: 'cw-gauge-keep', style: `width:${pct(Math.min(a, b))}` }),
                    diff ? el('i', { class: 'cw-gauge-change', style: `left:${pct(Math.min(a, b))};width:${pct(lo + Math.abs(diff))}` }) : null,
                    ...crossed.map(m => mark(m, b < m[0] ? 'is-fell' : 'is-rose')),
                    inForce ? mark(inForce, 'is-in-force') : null,
                    ahead ? mark(ahead, 'is-ahead') : null,
                    ...marks.filter(m => !crossed.includes(m) && m !== inForce && m !== ahead).map(([v]) => el('i', { class: 'cw-gauge-mark', style: `left:${pct(v)}` }))),
                causes.length ? el('ul', { class: 'cw-ledger-causes' }, ...causes.map(x => el('li', { class: x.d[h.stat] > 0 ? 'is-plus' : 'is-minus' }, x.label, el('b', {}, signed(x.d[h.stat]))))) : null);
        });
        return el('div', { class: 'cw-ledger' + (fresh ? ' is-fresh' : '') }, el('p', { class: 'games-kicker' }, U.aria.stats), ...rows, nextSeason(r));
    }
    const ledgerSeen = new WeakSet();

    // The season's notes the ledger already tells: the upkeeps, the verdict,
    // the command, the risings and the commissars.
    function inLedger(r) {
        const fmt = window.WarEngine.fmt;
        const stat = D.command.stat;
        return new Set([
            ...(D.economy.upkeep || []).map(u => u.note), D.verdict.behind.note,
            fmt(D.command.note, { value: r.stats[stat], n: G.commandOf(r.stats[stat]) }),
            ...D.unrest.levels.map(l => fmt(D.unrest.note, { n: l.n })),
            ...(D.leaders.fewer || []).map(f => f.note),
        ].filter(Boolean));
    }

    // The lines on a stat's gauge below which something gives: the risings,
    // the commissars, an upkeep, the command's tiers. [value, what], highest first.
    function statMarks(stat) {
        const below = w => w && w.stat && w.stat[0] === stat && w.stat[1] === '<' ? w.stat[2] : null;
        const marks = [];
        for (const l of D.unrest.levels) if (below(l.when) !== null) marks.push([below(l.when), txt('statMarks.1', U.unit, l.n)]);
        for (const f of D.leaders.fewer || []) if (below(f.when) !== null) marks.push([below(f.when), `${U.leader} −${f.n}`]);
        for (const u of D.economy.upkeep || []) if (below(u.when) !== null && u.label) marks.push([below(u.when), txt('statMarks.2', Object.entries(u.each || {}).map(([k, v]) => `${U.cardStats[k]} ${signed(v)}`).join(', '))]);
        if (D.command.stat === stat) D.command.tiers.forEach(([v], i, all) => { if (v > 0 && all[i + 1]) marks.push([v, txt('statMarks.3', all[i + 1][1])]); });
        return marks.sort((x, y) => y[0] - x[0]);
    }

    // What the next season's draft and command get of this one.
    function nextSeason(r) {
        const stat = D.command.stat;
        const was = G.commandOf(r.ledger.from[stat]), now = G.commandOf(r.stats[stat]);
        const chip = (text, n) => el('li', { class: n > 0 ? 'is-plus' : n < 0 ? 'is-minus' : '' }, text);
        const items = [
            chip(was === now ? txt('items.9', now) : txt('items.10', was, now), now - was),
            ...G.mobilizeSources(s).map(x => chip(`${x.label} · ${U.unit} ${signed(x.n)}`, x.n)),
            ...(D.leaders.fewer || []).filter(f => G.when(s, f.when)).map(f => chip(`${U.leader} −${f.n}`, -f.n)),
        ];
        return el('div', { class: 'cw-ledger-next' }, el('p', { class: 'games-kicker' }, txt('nextSeason.1')), el('ul', { class: 'cw-ledger-causes' }, ...items));
    }

    // The season's incident in the review: the answer given, history's, and
    // what came of it.
    function incidentHistory(t, r) {
        return answeredIn(t, r).map(([inc, picked]) => {
            const mine = inc.options.find(o => o.id === picked);
            const theirs = inc.options.find(o => o.id === inc.history);
            return el('div', { class: 'cw-history' },
                el('p', { class: 'games-kicker' }, txt('incidentHistory.1')),
                el('h4', {}, inc.title),
                el('p', {}, el('strong', {}, txt('incidentHistory.2', mine.label)), ' · ', el('strong', {}, txt('incidentHistory.3', theirs.label)), mine === theirs ? txt('incidentHistory.4') : ''),
                el('p', {}, ...glossed(inc.after, reviewGlossed)),
                el('p', { class: 'cw-links' }, ...inc.links.map(link)));
        });
    }

    // A season's incidents as answered in its record: [incident, option id].
    const answeredIn = (t, r) => [].concat(t.incident || []).filter(inc => r.responses && r.responses[inc.id]).map(inc => [inc, r.responses[inc.id]]);

    // ── Battle ──

    // The battle's enemy by name (the Polish army at Warsaw), else the war's.
    const foeName = () => (s.battle && s.battle.def.enemyName) || U.enemy;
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
    const center = (r, c) => [c * CELL + CELL / 2, r * CELL + CELL / 2];


    // The outline of the ground that turns a line, while it holds.
    // The defence a line's fortification gives while it stands unturned.
    const fortOf = (def, line) => Math.max(0, ...Object.values(def.terrain).filter(t => t.fort === line).map(t => t.def));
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
    // with 「attack·defence」 beside it (the defence in the cover's colour
    // on ground that shields it, the alarm's where it is exposed); its
    // strength as cells along the foot, a gap after every five, ten to a
    // row. A foretold blow turns the cells it would take red (gold for a
    // feat's); no number on the counter, the strip says it. Returns
    // show(n): the attacker's own cells a counter-blow would take, in
    // orange, while a target is pointed at.
    function unitCounter(g, b, u, x, y, lost) {
        const side = B.isPlayer(b, u) && !u.yielded ? 'red' : 'white';
        const guard = B.defenseOf(b, u), ground = guard - u.def;
        // A long name is squeezed to the counter's width.
        g.append(svg('text', Object.assign({ x: x + CELL / 2, y: y + 14, 'text-anchor': 'middle', class: 'cw-unit-tag' }, u.tag.length > 4 ? { textLength: CELL - 12, lengthAdjust: 'spacingAndGlyphs' } : {}), u.tag));
        g.append(unitPicture(u, x + 5.5, y + 18.5, side, U.caps));
        const stats = svg('text', { x: x + CELL - 6, y: y + 29.5, 'text-anchor': 'end', class: 'cw-unit-stats' }, String(u.atk));
        stats.append(svg('tspan', { class: 'cw-unit-dot' }, '·'), svg('tspan', { class: ground > 0 ? 'is-cover' : ground < 0 ? 'is-exposed' : null }, String(guard)));
        g.append(stats);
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
        const paint = (k, cls) => cells.forEach((r, i) => r.setAttribute('class', 'cw-unit-cell' + (i >= u.hp ? ' is-gone' : i >= u.hp - k ? ' ' + cls : '')));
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

    function badge(x, y, text, cls) {
        // Hangul is about half as wide again as the digits and signs.
        const w = [...text].reduce((a, ch) => a + (/[가-힣]/.test(ch) ? 10.5 : 6.5), 8);
        const g = svg('g', { class: 'cw-badge ' + cls });
        g.append(svg('rect', { x: x - w, y, width: w, height: 15 }), svg('text', { x: x - w / 2, y: y + 11, 'text-anchor': 'middle' }, text));
        return g;
    }

    // The last turn's blows and marches as arrows on the board.
    function eventArrows(b) {
        const g = svg('g', { class: 'cw-arrows', 'aria-hidden': 'true' });
        for (const e of b.events) {
            if (e.type === 'move') {
                const [x1, y1] = center(...e.from), [x2, y2] = center(...e.to);
                g.append(svg('path', { d: `M${x1} ${y1}L${x2} ${y2}`, class: 'cw-trail' }));
            } else if (e.type === 'attack') {
                const a = b.units.find(u => u.id === e.from), d = b.units.find(u => u.id === e.to);
                if (!a || !d) continue;
                if (B.isPlayer(b, a)) {
                    if (!fallAt.has(e)) fallAt.set(e, performance.now());
                    const left = BLOW_MS - (performance.now() - fallAt.get(e));
                    if (left <= 0) continue;
                    clearTimeout(blowTimer);
                    blowTimer = setTimeout(() => { if (s && s.phase === 'battle' && s.battle === b) renderBattle(); }, left + 20);
                }
                const [x1, y1] = center(a.r, a.c), [x2, y2] = center(d.r, d.c);
                const len = Math.hypot(x2 - x1, y2 - y1) || 1;
                const k = 14 / len;
                g.append(svg('path', { d: `M${x1 + (x2 - x1) * k} ${y1 + (y2 - y1) * k}L${x2 - (x2 - x1) * k} ${y2 - (y2 - y1) * k}`, class: `cw-blow is-${sideOf(b, a)}`, 'marker-end': `url(#cwHead-${sideOf(b, a)})` }));
                g.append(badge((x1 + x2) / 2 + 17, (y1 + y2) / 2 - 8, d.hp <= 0 ? txt('eventArrows.1') : `−${e.dmg}`, 'is-' + sideOf(b, a)));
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
    // neither. Left empty with an enemy able to march in next turn, the
    // frame turns to the alarm's blue.
    // The post left empty with an enemy able to march in next turn.
    // (def.protect is one post or a list: battle.js postsOf.) Returns the
    // open post, or null.
    function postOpen(b) {
        if (b.result) return null;
        const foes = b.units.filter(u => B.isEnemy(b, u) && u.hp > 0 && B.marching(b, u)).map(u => B.reachable(b, u));
        return B.postsOf(b.def).find(({ at: [r, c] }) => !B.unitAt(b, r, c) && foes.some(reach => reach.some(t => t.r === r && t.c === c))) || null;
    }

    function postMark(b) {
        const g = svg('g', { class: 'cw-post', 'aria-hidden': 'true' });
        const open = postOpen(b);
        for (const post of B.postsOf(b.def)) {
            const [r, c] = post.at;
            const one = svg('g', { class: open === post ? 'is-open' : null });
            one.append(svg('rect', { x: c * CELL + 1, y: r * CELL + 1, width: CELL - 2, height: CELL - 2, class: 'cw-post-frame' }));
            // Its name hangs below the frame, unless a unit there would wear it.
            if (!B.unitAt(b, r, c) && !B.unitAt(b, r + 1, c)) one.append(svg('text', { x: c * CELL + CELL / 2, y: (r + 1) * CELL + 4, 'text-anchor': 'middle', class: 'cw-post-name' }, post.name));
            g.append(one);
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
            const w = area.name.length * 9.5 + 10;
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
        if (battleEnded) return null;
        if (lessonFor !== b) {
            lessonFor = b; lessonAck.clear();
            // The board's own lesson (def.lesson) once a browser, and before
            // it the basics of any board (a march, where it must end, a
            // blow and its sum, the turn) on the first battle a browser plays.
            let own = Boolean(b.def.lesson), basics = true;
            try { own = own && !localStorage.getItem(lessonKey(b.def)); basics = !localStorage.getItem(KEY + '-basics'); } catch (_) { basics = false; }
            lessonParts = { own, basics };
            if (!own && !basics) lessonAck.add('off'); else if (own && b.def.lesson.supply) supplyShown = true;
        }
        if (lessonAck.has('off')) return null;
        const L = lessonParts.own ? b.def.lesson : {};
        const done = () => {
            lessonAck.add('off');
            try { if (lessonParts.own) localStorage.setItem(lessonKey(b.def), 'done'); if (lessonParts.basics) localStorage.setItem(KEY + '-basics', 'done'); } catch (_) { /* shown again next time */ }
            renderBattle();
        };
        const closed = Boolean(b.pocketed);
        const flew = kind => !(b.wings || []).some(w => w.kind === kind) || (b.wings || []).some(w => w.kind === kind && w.hp < w.maxHp);
        const marched = b.turn > 1 || b.units.some(u => B.isPlayer(b, u) && (u.moved || u.acted));
        const struck = b.turn > 1 || b.units.some(u => B.isEnemy(b, u) && u.hp < u.maxHp);
        const steps = [].concat(
            lessonParts.basics ? [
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
            shut ? el('button', { type: 'button', class: 'cw-lesson-line', 'aria-expanded': 'false', onclick: () => { lessonOpen = step.id; renderBattle(); } }, el('span', { class: 'cw-lesson-step' }, txt('lessonBox.2', i + 1, steps.length)), step.text)
                : el('p', {}, el('span', { class: 'cw-lesson-step' }, txt('lessonBox.3', i + 1, steps.length)), step.text),
            step.ack ? el('button', { type: 'button', class: 'cw-lesson-next', onclick: () => { if (step.last) return done(); lessonAck.add(step.id); renderBattle(); } }, step.last ? txt('lessonBox.4') : txt('lessonBox.5')) : null,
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
            if (d) ribbon(d, cls, supplyShown);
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
                    if (cls === 'is-white' && !supplyShown) continue;
                    if (!sup[side === b.sides.player ? 'player' : 'enemy'] || !B.supplyShut(b, side, r, c)) continue;
                    // Unless 「보급선」 is on, only where that side's supply comes up against it.
                    const reach = B.supplyMap(b)[side];
                    if (!supplyShown && !(reach && reach.has(r * 100 + c))) continue;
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

    function wreck(u, e) {
        const x = u.c * CELL, y = u.r * CELL;
        if (!fallAt.has(e)) fallAt.set(e, performance.now());
        const since = performance.now() - fallAt.get(e);
        const g = svg('g', { class: `cw-wreck is-${sideOf(s.battle, u)}${since < FALL_MS ? ' is-falling' : ''}`, 'aria-hidden': 'true', style: `--since:${Math.round(since)}ms` });
        g.append(svg('path', { d: `M${x + 14} ${y + 14}l20 20M${x + 34} ${y + 14}l-20 20`, class: 'cw-wreck-scar' }));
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
    let replay = null;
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
        replay = { b, snap, events, cuts, i: 0, ms: Math.max(140, Math.min(420, Math.round(4200 / cuts.length))) };
        const tick = () => {
            if (!replay || replay.b !== s.battle || s.phase !== 'battle') { replay = null; return; }
            replay.i++;
            const step = replay.events.slice(replay.i > 1 ? replay.cuts[replay.i - 2] : 0, replay.cuts[replay.i - 1]);
            S.battle(replay.b, step, { step: 110, peaks: airPeaks() });
            if (replay.i >= replay.cuts.length) replay = null;
            renderBattle();
            // Planes take their time over the board before the next march.
            if (replay) replay.timer = window.setTimeout(tick, step.some(e => AIR.TYPES.includes(e.type)) ? Math.max(replay.ms, 1500) : replay.ms);
        };
        replay.timer = window.setTimeout(tick, replay.ms);
    }
    function skipReplay() {
        if (!replay) return false;
        window.clearTimeout(replay.timer);
        AIR.finish(replay.events);
        replay = null;
        renderBattle();
        return true;
    }
    // Puts the board back to where the playback stands; returns what undoes it.
    function replayOn() {
        const b = s.battle;
        if (!replay || replay.b !== b) { replay = null; return null; }
        const upto = replay.i ? replay.cuts[replay.i - 1] : 0;
        const real = b.units.map(u => [u, u.r, u.c, u.hp]);
        const events = b.events;
        const at = id => b.units.find(u => u.id === id);
        for (const u of b.units) {
            const was = replay.snap.get(u.id);
            if (was) { u.r = was.r; u.c = was.c; u.hp = was.hp; } else u.hp = 0;
        }
        for (const e of replay.events.slice(0, upto)) {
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
        b.events = replay.events.slice(0, upto);
        return () => { for (const [u, r, c, hp] of real) { u.r = r; u.c = c; u.hp = hp; } b.events = events; };
    }

    function renderBattle() {
        featPeek = null; // the star's card goes with the board it stood on
        const undo = replayOn();
        try { drawBattle(); } finally { if (undo) undo(); }
        const box = $('cwBattle');
        box.classList.toggle('is-replaying', Boolean(replay));
    }

    function drawBattle() {
        const b = s.battle;
        const def = b.def;
        const box = $('cwBattle');
        if (tabBattle !== b) { battleTab = 'field'; tabBattle = b; }
        const rows = def.map.length, cols = def.map[0].length;
        const lesson = lessonBox(b);
        const board = svg('svg', { viewBox: `0 0 ${cols * CELL} ${rows * CELL}`, class: 'cw-grid' + (battleEnded ? ' is-over' : ''), role: 'group', 'aria-label': def.board });
        const unit = selected && B.byId(b, selected);
        const foe = !unit && inspected && B.byId(b, inspected);
        if (featSeen.now && featSeen.now !== (unit || foe || {}).id) featSeen.now = null;
        // An aimed feat switched on: the board offers its targets and its
        // blow, and no moves; switching it off or picking another unit
        // costs nothing.
        if (featArmed && (!unit || featArmed !== unit.id || B.featBlock(b, unit))) featArmed = null;
        // Why a feat waits is shown for the unit whose waiting button was pressed, while it stays picked and still waits.
        if (featWhy && (!unit || featWhy !== unit.id || !B.featBlock(b, unit))) featWhy = null;
        const armed = Boolean(featArmed);
        // An air wing picked: no unit is, and the board offers the wing's targets.
        if (wingArmed && (selected || inspected || battleEnded || !B.wingOf(b, wingArmed))) wingArmed = null;
        const wing = wingArmed ? B.wingOf(b, wingArmed) : null;
        const wingFlies = wing && !B.wingBlock(b, wing);
        const moves = unit && !armed && B.canMove(b, unit) ? B.reachable(b, unit) : [];
        const unitEls = new Map();
        const giftsNow = new Set(battleEnded ? [] : B.giftsDue(b).map(x => x.unit.id));
        const bombed = new Map(battleEnded ? [] : B.raidDue(b).flatMap(x => x.units.map(u => [u.id, Math.min(u.hp - 1, B.raidDmg(b, x.raid))])));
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
        board.append(defs);
        // A tile pressed with a unit picked lets the unit go; with none, it
        // shows what the ground is (pressed again, it hides).
        if (selected || inspected || battleEnded) tilePicked = null;
        const pickTile = (r, c) => {
            if (selected || inspected || wingArmed) { selected = null; inspected = null; wingArmed = null; tilePicked = null; return renderBattle(); }
            if (battleEnded) return;
            tilePicked = tilePicked && tilePicked.r === r && tilePicked.c === c ? null : { r, c };
            renderBattle();
        };
        // The ground, drawn as one map under the squares (war/ui/ground.js).
        // The open ground: the season's colour (def.ground: summer, spring,
        // autumn, steppe; winter when the board has snow) under a tiling
        // texture of turf or snow.
        const winter = def.map.some((row, r) => [...row].some((_, c) => B.terrain(b, r, c).cls === 'snow'));
        const season = winter ? 'winter' : def.ground || 'summer';
        const turf = svg('pattern', { id: 'cwTurf', width: 384, height: 384, patternUnits: 'userSpaceOnUse' });
        turf.append(svg('image', { href: `/images/war/${winter ? 'snow' : 'turf'}-v1.webp`, width: 384, height: 384 }));
        defs.append(turf);
        board.append(svg('rect', { x: 0, y: 0, width: cols * CELL, height: rows * CELL, class: 'cw-ground-base is-' + season }));
        board.append(svg('rect', { x: 0, y: 0, width: cols * CELL, height: rows * CELL, fill: 'url(#cwTurf)', class: 'cw-ground-turf' }));
        board.append(window.WarGround.paint(rows, cols, (r, c) => {
            const t = B.terrain(b, r, c);
            return { cls: t.cls, flooded: Boolean(t.ford) && !B.fordOpen(b) };
        }));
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
                if (worn && !B.unitAt(b, r, c)) board.append(svg('text', { x: c * CELL + CELL - 3, y: r * CELL + CELL - 5, 'text-anchor': 'end', class: 'cw-wear' }, fortText(b, r, c)));
                if (danger.some(m => m.r === r && m.c === c)) board.append(svg('rect', { x: c * CELL + 2, y: r * CELL + 2, width: CELL - 4, height: CELL - 4, class: 'cw-danger' }));
            }
        }
        board.append(trackOf(def));
        if (tilePicked) board.append(svg('path', { d: corners(tilePicked.c * CELL, tilePicked.r * CELL), class: 'cw-tile-pick' }));
        const open = Object.keys(def.lines).filter(id => !b.turned[id]);
        for (const id of open) board.append(rearOutline(b, id));
        for (const [text, r, c] of def.places.filter(([, r, c]) => !held(r, c))) board.append(svg('text', { x: c * CELL + 4, y: r * CELL + 12, class: 'cw-place' }, text));
        // A line's word on the board: what standing behind it does, then (the
        // line turned, its zone gone) what it did. On the rear tiles no counter covers.
        for (const id of Object.keys(def.lines)) {
            const [r, c] = flankSpot(b, id);
            board.append(svg('text', { x: c * CELL + 4, y: r * CELL + CELL - 6, class: `cw-place is-flank${b.turned[id] ? ' is-turned' : ''}` },
                b.turned[id] ? txt('drawBattle.1', def.lines[id].name, fortOf(def, id)) : txt('drawBattle.2', def.lines[id].name, fortOf(def, id))));
        }
        // A feat armed that strikes no target shows what it would do before
        // the second press: where its march would reach, where its new unit
        // would stand (the blows an order would weigh and the defence a
        // stand would raise are badges on the units below).
        const ghost = armed && !B.featAimed(unit) ? unit.feat : null;
        // An armed feat without a target, used at the unit itself (or a muster's tile).
        const useFeat = () => { featArmed = null; if (act('b:feat', unit.id)) afterBattleAct(txt('useFeat.1', unit.name, unit.feat.name)); };
        if (ghost) {
            // (label null: one tile of a wide field, pressed by pointer only; the keyboard uses the feat at the unit.)
            const press = (r, c, label, go) => {
                const hit = svg('rect', Object.assign({ x: c * CELL + 3, y: r * CELL + 3, width: CELL - 6, height: CELL - 6, class: 'cw-hit is-feat' }, label ? { tabindex: '0', role: 'button', 'aria-label': label } : { 'aria-hidden': 'true' }));
                hit.addEventListener('click', go);
                hit.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(); } });
                board.append(hit);
            };
            const mark = (r, c, text) => {
                board.append(svg('rect', { x: c * CELL + 3, y: r * CELL + 3, width: CELL - 6, height: CELL - 6, class: 'cw-feat-tile', 'aria-hidden': 'true' }));
                if (text) board.append(svg('text', Object.assign({ x: c * CELL + CELL / 2, y: r * CELL + CELL / 2 + 4, 'text-anchor': 'middle', class: 'cw-feat-tile-text', 'aria-hidden': 'true' }, text.length > 4 ? { textLength: CELL - 12, lengthAdjust: 'spacingAndGlyphs' } : {}), text));
            };
            for (const m of B.featReach(b, unit)) {
                mark(m.r, m.c, null);
                // A march's tile: the feat and the move in one press (two orders; a take-back undoes both, takeBackOrder).
                const t = B.terrain(b, m.r, m.c);
                press(m.r, m.c, txt('drawBattle.3', ghost.name, t.name, m.r + 1, m.c + 1), () => {
                    featArmed = null;
                    if (!act('b:feat', unit.id)) return;
                    const moved = act('b:move', unit.id, m.r, m.c);
                    afterBattleAct(txt('drawBattle.4', unit.name, ghost.name) + (moved ? txt('drawBattle.5') + (autoHalt(unit) ? txt('drawBattle.6') : '') : ''));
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
            const go = () => { if (act('b:move', unit.id, m.r, m.c)) afterBattleAct(txt('go.1', unit.name) + (autoHalt(unit) ? txt('go.2') : '')); };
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
            if (box) box.replaceChildren(...(p ? [forecastLine(b, p, wingFlies ? wing : unit, target)] : []));
        };
        const showCounter = p => {
            if (!counterBar) return;
            counterBar.show(p ? Math.min(counterBar.hp, p.counter) : 0);
        };
        board.append(supplyMarks(b, unit || foe || null));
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
        const verdict = verdictBanner(b);
        const cheer = verdict && b.result === 'won' && !stillMotion() ? Math.round(performance.now() - verdictAt) : null;
        let cheered = 0;
        // The pocket's line lies under the counters: the 「포위 −n」 tag at a counter's foot is read over it (2026-12-04, the owner).
        board.append(pocketMarks(b));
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
            const g = svg('g', {
                class: `cw-unit is-${sideOf(b, u)} k-${u.kind}${u.yielded ? ' is-yielded' : ''}${B.cutOff(b, u) ? ' is-cut' : ''}${u.id === selected || u.id === inspected ? ' is-selected' : ''}${isTarget ? ' is-target' : ''}${isTarget && armed ? ' is-feat-target' : ''}${done && !B.canMove(b, u) ? ' is-done' : ''}${lunge ? ' is-lunging' : ''}${leap !== null ? ' is-cheering' : ''}`,
                tabindex: '0', role: 'button',
                style: lunge ? `--lx:${Math.sign(foeHit.c - u.c) * 9}px;--ly:${Math.sign(foeHit.r - u.r) * 9}px;--since:${Math.round(performance.now() - fallAt.get(blow))}ms`
                    : leap !== null ? `--since:${cheer - 300 - leap * 90}ms` : null,
                'aria-label': txt('g.2', B.isPlayer(b, u) ? U.player : foeName(), u.name, u.yielded ? txt('g.3') : '', u.hp, u.maxHp, u.atk, B.defenseOf(b, u), B.cutOff(b, u) ? txt('g.4') : '', bombed.has(u.id) ? (b.cover ? txt('g.5') : txt('g.6', bombed.get(u.id))) : '') + (p ? txt('g.7', p.dmg, p.counter ? txt('g.8', p.counter) : '', p.wears ? txt('g.9') : '', p.surrender ? txt('g.10') : '') : '') + (featLeft(b, u) ? txt('g.11', u.feat.name) : '') + (done ? txt('g.12') : ''),
            });
            // A counter on the board: a flat square of the side's colour,
            // its name, what it is and its strength.
            g.append(svg('rect', { x: x + 4, y: y + 4, width: CELL - 8, height: CELL - 8 }));
            const show = unitCounter(g, b, u, x, y, p ? Math.min(u.hp, p.dmg) : 0);
            if (unit && u.id === unit.id && targets.length) counterBar = { hp: u.hp, show };
            // The unit picked, or one a blow can reach: brackets on the tile's corners.
            if (u.id === selected || u.id === inspected || isTarget) g.append(svg('path', { d: corners(x, y), class: 'cw-unit-pick' }));
            // A feat still to use: a gold star on the corner, bright when it can be used now.
            // Cut off from supply: a tag hung under the counter's foot, its strength cells left in sight.
            if (B.cutOff(b, u)) {
                g.append(svg('rect', { x: x + 4, y: y + CELL - 5.5, width: CELL - 8, height: 9, class: 'cw-cut-band' }));
                g.append(svg('text', { x: x + CELL / 2, y: y + CELL + 1.6, 'text-anchor': 'middle', class: 'cw-cut-text' }, txt('drawBattle.11', B.cutRule(b).hurt)));
            }
            if (B.isEnemy(b, u)) g.append(svg('rect', { x: x + 1.5, y: y + 1.5, width: CELL - 3, height: CELL - 3, class: 'cw-doom-ring' }));
            unitEls.set(u.id, g);
            // Fog: a gun's reach cut to the tiles beside it, said on the gun.
            if (u.range > 1 && B.fogged(b) && !battleEnded) {
                const tag = svg('g', { class: 'cw-fog-tag', 'aria-hidden': 'true' });
                tag.append(svg('rect', { x: x - 4, y: y - 7, width: CELL + 8, height: 13 }), svg('text', { x: x + CELL / 2, y: y + 3, 'text-anchor': 'middle' }, txt('drawBattle.12', u.range)));
                g.append(tag);
            }
            // The enemy's raid at this turn's end comes for this unit (not while the fighters cover the turn).
            if (bombed.has(u.id)) {
                // A small plane kept to the gap above the counter, clear of the one above.
                const px = x + 4, py = y - 5.5, pw = 14;
                const plane = planeGlyph(px, py, pw);
                plane.classList.add('is-white', 'cw-raid-mark');
                // Covered by the fighters: the raid's mark struck out.
                if (b.cover) { plane.classList.add('is-off'); g.append(plane, svg('path', { d: `M${px} ${py}l${pw} ${pw * .8}M${px + pw} ${py}l${-pw} ${pw * .8}`, class: 'cw-raid-off' })); }
                else g.append(plane, svg('text', { x: px + pw + 2.5, y: y + 3, class: 'cw-raid-text' }, `−${bombed.get(u.id)}`));
            }
            if (featLeft(b, u)) {
                g.append(svg('path', { d: star(x + CELL - 4, y + 4, 6, 2.5), class: 'cw-feat-star' + (B.featBlock(b, u) ? ' is-waiting' : '') }));
                // The star answers for itself: pressed (or pointed at), a
                // small card names the feat and what it does, the unit unpicked.
                if (!battleEnded) {
                    const ask = svg('circle', { cx: x + CELL - 5, cy: y + 5, r: 10, class: 'cw-feat-ask', 'aria-hidden': 'true' });
                    ask.addEventListener('click', e => { e.stopPropagation(); if (featPeek === u.id) hideFeatPeek(); else showFeatPeek(b, u, true); });
                    ask.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse' && !featPeek) showFeatPeek(b, u, false); });
                    ask.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse' && !featPeek) hideFeatPeek(); });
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
            // A unit lying in wait, and one the enemy's guns and planes spare this turn.
            if (!ghost && !battleEnded && B.isPlayer(b, u) && (u.ambush || B.hugging(b, u))) g.append(badge(x + CELL + 2, y - 17, u.ambush ? txt('drawBattle.14') : txt('drawBattle.15'), 'is-feat'));
            // What the unit cannot do now, as marks on its corner: move (pinned), strike back (under the curtain of fire).
            if (!battleEnded) statusMarks(g, x, y, [B.stuck(b, u) ? 'move' : null, B.muted(b, u) ? 'strike' : null].filter(Boolean));
            // An enemy's gift that will work in the enemy turn now coming: told on its counter beforehand.
            if (!ghost && !battleEnded && giftsNow.has(u.id)) g.append(badge(x + CELL + 2, y - 17, `◆ ${GIFT_SOON[u.gift.kind] || u.gift.name}`, 'is-foe-gift'));
            if (ghost && ghost.kind === 'brace' && u.id === unit.id) g.append(badge(x + CELL + 2, y - 17, txt('drawBattle.16', B.defenseOf(b, u), B.defenseOf(b, u) + (ghost.def || 0)), 'is-feat'));
            const pick = () => {
                if (battleEnded) return;
                // One press strikes, on a phone too: every target already
                // shows its blow on the board (the owner, 2026-12-03).
                if (isTarget && wingFlies) {
                    wingArmed = null;
                    if (act('b:sortie', wing.id, u.id)) afterBattleAct(txt('pick.1', wing.name, u.name, p.dmg, p.loss));
                } else if (isTarget && armed) {
                    featArmed = null;
                    if (act('b:feat', unit.id, u.id)) afterBattleAct(p.own ? txt('pick.2', unit.name, unit.feat.name, josa(u.name, '이', '가'), p.dmg) : txt('pick.3', unit.name, unit.feat.name, u.name, p.dmg));
                } else if (isTarget) {
                    if (act('b:attack', unit.id, u.id)) afterBattleAct(txt('pick.4', josa(unit.name, '이', '가'), josa(u.name, '을', '를'), p.dmg) + (p.counter ? txt('pick.5', p.counter) : ''));
                } else if (ghost && !featMarches(unit) && (u.id === unit.id || touched)) {
                    useFeat();
                } else if (B.isPlayer(b, u)) {
                    wingArmed = null;
                    selected = selected === u.id ? null : u.id;
                    inspected = null;
                    endArmed = false;
                    renderBattle();
                    focusSelected();
                } else {
                    selected = null; wingArmed = null;
                    inspected = inspected === u.id ? null : u.id;
                    renderBattle();
                    focusSelected();
                }
            };
            g.addEventListener('click', pick);
            g.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pick(); } });
            if (p) {
                for (const on of ['pointerenter', 'pointerdown', 'focus']) g.addEventListener(on, () => { showCounter(p); showForecast(p, u); });
                for (const off of ['pointerleave', 'pointercancel', 'blur']) g.addEventListener(off, () => { showCounter(null); showForecast(null); });
            }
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
                const w = Math.max(26, goal.name.length * 10 + 8), cy = foot ? y + CELL + 1 : y - 1;
                const tag = svg('g', { class: 'cw-goal-name', 'aria-hidden': 'true' });
                tag.append(svg('rect', { x: x + CELL / 2 - w / 2, y: cy - 7, width: w, height: 13 }), svg('text', { x: x + CELL / 2, y: cy + 3.5, 'text-anchor': 'middle' }, goal.name));
                board.append(tag);
            }
        }
        board.append(postMark(b));
        board.append(areaMarks(b));
        // Fog (def.grounded): banks of mist drifting over the board; nothing flies.
        if (B.grounded(b) && !battleEnded) {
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
        }
        // The fighters covering the turn: a pair of planes patrolling over the board.
        if (b.cover && !battleEnded) {
            const patrol = svg('g', { class: 'cw-patrol', 'aria-hidden': 'true', style: `--cw-patrol:${cols * CELL - 70}px` });
            for (const [dx, dy] of [[0, 0], [-26, 12]]) { const pl = planeGlyph(34 + dx, 6 + dy, 26); pl.classList.add('is-red'); patrol.append(pl); }
            board.append(patrol);
        }
        board.append(eventArrows(b));
        const air = AIR.layer(b, id => unitEls.get(id));
        if (air) {
            board.append(air.node);
            window.clearTimeout(airTimer);
            airTimer = window.setTimeout(() => { if (s && s.battle === b && !$('cwBattle').hidden) renderBattle(); }, air.left + 30);
        }
        if (verdict && b.result === 'won') board.append(victoryBursts(b));
        const moment = momentBanner(b);
        // A Red order leaves only its blow, falls and the flank in the
        // events; anything else came from the White turn.
        const whiteMoved = b.events.some(e => e.type === 'attack' ? B.isEnemy(b, b.units.find(u => u.id === e.from)) : e.type === 'air' ? !e.wing : !['fall', 'turned', 'wear', 'feat', 'surrender', 'raised', 'cut', 'relieved', 'splash', 'cover', 'dogfight', 'driven', 'rally'].includes(e.type));
        const reds = b.units.filter(u => B.isPlayer(b, u) && u.hp > 0);
        const ready = reds.filter(u => hasWork(b, u)).length;
        // (A fighter wing in a turn already covered is not work left: 「항공 1
        // 남음」 on the end button sent the owner's second fighter up, 2026-12-04.)
        const airReady = battleEnded ? 0 : (b.wings || []).filter(w => !B.wingBlock(b, w) && !(w.kind === 'fighter' && b.cover)).length;
        // The units that could shut the enemy's supply this turn and have not moved.
        const closers = battleEnded || !(def.supply && def.supply.enemy) ? [] : reds.filter(u => !u.moved && !u.acted && B.canMove(b, u) && B.reachable(b, u).some(m => B.wouldCut(b, u, m.r, m.c).length));
        // What winning takes, and what stands in the way now: a checklist of
        // short rows (label, state), the goals marked, an empty post alarmed.
        const row = (label, text, tone) => ({ label, text, tone });
        const posts = B.postsOf(def);
        const empty = battleEnded ? [] : posts.filter(x => !B.unitAt(b, ...x.at));
        // Supply: who is cut off now; arrivals: who comes on which turn.
        const cutNow = side => b.units.filter(u => u.hp > 0 && side(b, u) && B.cutOff(b, u)).length;
        const due = side => [...new Set(b.pending.filter(u => side(b, u)).map(u => u.arrive))].sort((a, z) => a - z);
        const dueText = [
            due(B.isPlayer).map(t => txt('dueText.1', t, b.pending.filter(u => B.isPlayer(b, u) && u.arrive === t).map(u => u.tag).join('·'))).join(', '),
            due(B.isEnemy).length ? `${foeName()} ${due(B.isEnemy).map(t => txt('dueText.2', t)).join('·')}` : '',
        ].filter(Boolean).join(' · ');
        const merits = meritsOf(def, b, battleEnded ? s.battles[def.id] : null);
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
            dueText ? row(txt('status.18'), dueText) : null,
            merits.length ? row(txt('status.19'), meritList(merits)) : null,
            def.weather ? row(txt('status.20'), weatherText(b)) : null,
            (b.fog || []).length && b.turn <= Math.max(...b.fog) ? row(txt('status.21'), B.fogged(b) ? txt('status.22', Math.max(...b.fog)) : txt('status.23', b.fog.filter(t => t > b.turn).join('·'))) : null,
            def.windTurns ? row(txt('status.24'), B.fordOpen(b) ? txt('status.25', def.ford, def.windTurns - b.turn + 1) : txt('status.26', def.ford)) : null,
            ...Object.values(def.lines).map((l, i) => row(txt('status.27'), b.turned[Object.keys(def.lines)[i]] ? txt('status.28', l.name, fortOf(def, Object.keys(def.lines)[i])) : txt('status.29', l.name, fortOf(def, Object.keys(def.lines)[i])))),
            !Object.keys(def.sectors).length ? null : row(txt('status.30'), b.reserve ? txt('status.31', foeName(), def.sectors[b.reserve].name) : txt('status.32', foeName())),
        ].filter(Boolean);
        // How to play a turn, in the order it is done.
        const howto = foe || battleEnded ? null : el('ol', { class: 'cw-battle-howto' },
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
            help ? el('p', { class: 'cw-howto-more' }, el('button', { type: 'button', 'data-key': 'rules', onclick: () => openHelp('battle') }, txt('hint.2'))) : null) : null;
        if (hint) hint.addEventListener('toggle', () => { try { localStorage.setItem(KEY + '-howto', hint.open ? 'open' : 'shut'); } catch (_) { /* opens again next time */ } });
        // The board is built anew on each press; a board scrolled sideways
        // stays where the player left it while the battle lasts.
        if (battleScene(b, box)) return;
        const was = box.querySelector('.cw-grid-scroll');
        const scrolled = was && gridScroll.b === b ? [was.scrollLeft, was.scrollTop] : null;
        gridScroll.b = b;
        box.replaceChildren(
            el('header', { class: 'cw-battle-head', 'data-pane': 'status' }, el('p', { class: 'games-kicker' }, def.date), el('h2', { id: 'cwBattleTitle' }, def.title)),
            ...(battleEnded ? [] : [battleBrief(b)]),
            ...(lesson ? [lesson] : []),
            el('div', { class: 'cw-battle-layout' },
                el('div', { class: 'cw-grid-wrap' }, battleEnded ? null : fieldBar(b, posts, empty), battleEnded ? null : skyBar(b),
                    // The picked wing's card right under the sky it was pressed in (the owner, 2026-12-04: its order sat at the screen's bottom).
                    wing && !battleEnded ? el('div', { id: 'cwUnitInfo', class: 'cw-unit-info cw-wing-under', 'data-pane': 'field' }, wingInfo(b, wing)) : null,
                    battleEnded ? null : el('p', { class: 'visually-hidden' }, txt('drawBattle.17', U.playerUnits, reds.filter(u => !u.acted).length, reds.length)), el('div', { class: 'cw-grid-scroll', 'data-pane': 'field', onscroll: keepVoiceInView, style: `--cw-board-ar:${(cols / rows).toFixed(3)};--cw-cols:${cols}` }, board, moment, verdict, tilePicked ? tileCard(b, tilePicked.r, tilePicked.c, 'cw-tile-info' + (tilePicked.c >= cols / 2 ? ' is-left' : '') + (tilePicked.r < rows / 2 ? ' is-bottom' : '')) : null), battleEnded ? null : el('div', { class: 'cw-edges', 'data-pane': 'field' }), battleEnded ? null : terrainKey(b, ...def.legend.concat([def.rails ? ['track', txt('drawBattle.18', josa((def.units.find(u => u.rail) || { name: txt('drawBattle.19') }).name, '은', '는'))] : null, ['counter', txt('drawBattle.20')], ['move', txt('drawBattle.21')], ['halt', txt('drawBattle.22', foeName())], B.postsOf(def).length ? ['post', txt('drawBattle.23', B.postsOf(def).map(x => x.name).join('·'), josa(foeName(), '이', '가'))] : null, def.supply ? ['supply', txt('drawBattle.24', U.player, foeName())] : null, def.supply && def.supply.enemy ? ['pocket', txt('drawBattle.25')] : null, B.raidsOf(def).some(r => r.against !== 'enemy') ? ['raid', txt('drawBattle.26', foeName())] : null, Object.keys(def.lines).length ? ['flank', txt('drawBattle.27')] : null, ['danger', txt('drawBattle.28', josa(foeName(), '이', '가'))], def.units.some(u => u.feat && u.feat.kind === 'spoil') ? ['stuck', txt('drawBattle.29')] : null, def.units.some(u => u.feat && u.feat.kind === 'creep') ? ['mute', txt('drawBattle.30')] : null].filter(Boolean))
                        .map(([k, label]) => el('span', {}, el('i', { class: 'k-' + k }), label)))),
                el('aside', { class: 'cw-battle-side' },
                    el('dl', { class: 'cw-battle-status', 'data-pane': 'status' }, ...status.map(x => el('div', { class: x.tone || null }, el('dt', {}, x.label), el('dd', {}, x.text)))),
                    targets.length && !battleEnded ? el('div', { id: 'cwForecast', class: 'cw-forecast-box cw-wide-only', 'aria-hidden': 'true' }) : null,
                    !wing && (unit || foe || hint) ? el('div', { id: 'cwUnitInfo', class: 'cw-unit-info' + ((unit || foe) && !unitInfoOpen ? ' is-shut' : ''), 'data-pane': unit || foe ? 'field' : 'guide' }, unit ? unitInfo(unit) : foe ? unitInfo(foe) : hint) : null,
                    battleEnded ? battleClose(b) : el('div', { class: 'cw-battle-actions' },
                        unit || foe ? pickedStrip(b, unit || foe) : tilePicked ? tileCard(b, tilePicked.r, tilePicked.c, 'cw-act-unit cw-act-tile') : null,
                        closers.length ? el('p', { class: 'cw-pocket-hint' }, txt('drawBattle.31', closers.map(u => u.tag).join('·'))) : null,
                        postOpen(b) ? el('p', { class: 'cw-post-alarm' },
                            el('span', { class: 'cw-wide-only' }, txt('drawBattle.32', josa(postOpen(b).name, '이', '가'), josa(foeName(), '이', '가'))),
                            el('span', { class: 'cw-narrow-only' }, txt('drawBattle.33', postOpen(b).name, josa(foeName(), '이', '가')))) : null,
                        // A phone keeps two rows that never wrap (war.css): the tabs with the toggles, then the orders.
                        el('div', { class: 'cw-act-views' },
                            battleTabs(),
                            el('button', { type: 'button', 'data-key': 'menace', class: 'cw-toggle', 'aria-pressed': String(menaceAll), 'aria-label': txt('drawBattle.34', foeName()), onclick: () => { menaceAll = !menaceAll; renderBattle(); } }, el('span', { class: 'cw-wide-only' }, `${foeName()} `), txt('drawBattle.35')),
                            // The battle's lines so far, said again from the first (the map's 「대사 다시」).
                            (def.voices || []).length ? el('button', { type: 'button', 'data-key': 'voices-again', class: 'cw-toggle', 'aria-label': txt('drawBattle.36'), onclick: () => { bVoice.i = 0; bVoice.until = null; renderBattleVoice(); } }, txt('drawBattle.37'), el('span', { class: 'cw-wide-only' }, txt('drawBattle.38'))) : null,
                            S.has ? el('button', { type: 'button', 'data-key': 'sound', class: 'cw-toggle', 'aria-pressed': String(S.isOn()), onclick: () => { S.toggle(); renderBattle(); } }, txt('drawBattle.39')) : null,
                            def.supply ? el('button', { type: 'button', 'data-key': 'supply', class: 'cw-toggle', 'aria-pressed': String(supplyShown), onclick: () => { supplyShown = !supplyShown; renderBattle(); } }, txt('drawBattle.40')) : null),
                        el('div', { class: 'cw-act-orders' },
                        canBack() ? el('button', { type: 'button', 'data-key': 'undo', title: txt('drawBattle.41'), onclick: takeBackOrder }, txt('drawBattle.42', (ORDER_WORDS[lastOrder()[0]] || txt('drawBattle.43')).replace(txt('undo.strip'), ''))) : null,
                        unit && !unit.acted ? el('button', { type: 'button', 'data-key': 'wait', onclick: () => { if (act('b:wait', unit.id)) afterBattleAct(txt('onclick.12', unit.name)); } }, el('span', { class: 'cw-wide-only' }, txt('drawBattle.44')), txt('drawBattle.45')) : null,
                        ready && !(unit && !unit.acted && ready === 1) ? el('button', { type: 'button', class: 'cw-wide-only', 'data-key': 'next-unit', title: 'N', onclick: nextUnit }, txt('drawBattle.46')) : null,
                        el('button', { type: 'button', class: 'cw-primary' + (endArmed ? ' is-armed' : ''), 'data-key': 'end', title: 'E', onclick: endTurn },
                            replay ? txt('drawBattle.47', foeName()) : endArmed ? (postOpen(b) ? txt('drawBattle.48', josa(postOpen(b).name, "을", "를")) : txt('drawBattle.49')) : ready || airReady ? [txt('drawBattle.50'), el('span', { class: 'cw-wide-only' }, txt('drawBattle.51', [ready ? txt('drawBattle.52', ready) : null, airReady ? txt('drawBattle.53', airReady) : null].filter(Boolean).join(' · '))), el('span', { class: 'cw-narrow-only' }, `(${[ready ? String(ready) : null, airReady ? `✈${airReady}` : null].filter(Boolean).join(' · ')})`)] : txt('drawBattle.54')))),
                    b.events.length ? el('div', { class: 'cw-battle-events', 'data-pane': 'status' },
                        el('p', { class: 'games-kicker' }, whiteMoved ? txt('drawBattle.55', foeName()) : txt('drawBattle.56')),
                        ...eventLog(b)) : null)));
        if (scrolled) box.querySelector('.cw-grid-scroll').scrollTo(...scrolled);
        markTab(box, battleEnded ? null : battleTab);
        boardRoom(b);
        // Each of the player's turns (the battle's first included) opens
        // with the units that have work in the board's view; a picked unit
        // is kept in view by focusSelected.
        const turnKey = `${s.turn}:${def.id}:${b.turn}`;
        if (!battleEnded && !replay && gridScroll.turn !== turnKey) {
            gridScroll.turn = turnKey;
            frameReds(b);
            // A wide screen opens the battle on its board (the season's HUD and the battle's head above it scrolled away).
            if (!PHONE.matches && b.turn === 1 && !canBack()) window.requestAnimationFrame(() => {
                const at = box.querySelector('.cw-lesson') || box.querySelector('.cw-grid-wrap');
                if (at && !box.hidden) at.scrollIntoView({ block: 'start', behavior: stillMotion() ? 'auto' : 'smooth' });
            });
        }
        renderBattleVoice();
        placeMoment();
        placeVerdict();
        edgeMarks();
    }
    const gridScroll = { b: null, turn: null, room: null };

    // A phone's board is as large as the room the 「전장」 screen leaves it
    // (war.css --cw-board-room), measured once a turn and on a resize, with
    // a picked unit's strip allowed for; the frame no longer runs on empty
    // under a board sized by a guess.
    function boardRoom(b) {
        const box = $('cwBattle');
        const wrap = box.querySelector('.cw-grid-scroll');
        if (!wrap || !PHONE.matches || battleTab !== 'field' || battleEnded || replay) return;
        const key = `${b.def.id}:${b.turn}:${window.innerWidth}x${window.innerHeight}`;
        if (gridScroll.room === key) return;
        gridScroll.room = key;
        const strip = box.querySelector('.cw-act-unit') ? 0 : 36;
        box.style.setProperty('--cw-board-room', `${Math.max(120, wrap.clientHeight - strip)}px`);
    }
    window.addEventListener('resize', () => { if (s && s.battle && s.phase === 'battle' && !$('cwBattle').hidden) { gridScroll.room = null; boardRoom(s.battle); edgeMarks(); } });

    // A board cell's centre in the frame's scrolled pixels.
    function cellPx(wrap, r, c) {
        const b = s.battle;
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
        const busy = reds.filter(u => hasWork(b, u));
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
        if (!edges || !wrap || !s || !s.battle) return;
        const b = s.battle;
        const L = wrap.scrollLeft, R = L + wrap.clientWidth;
        if (replay || battleEnded) return edges.replaceChildren();
        // 「다음 부대」 (N) in the strip's middle: picks the next unit yet to act and slides the board to it.
        const ready = b.units.filter(u => B.isPlayer(b, u) && u.hp > 0 && !u.acted);
        const next = ready.length && !(ready.length === 1 && ready[0].id === selected)
            ? el('button', { type: 'button', class: 'cw-edge cw-edge-next', 'data-key': 'edge-next', onclick: nextUnit }, txt('next.3')) : null;
        if (wrap.scrollWidth <= wrap.clientWidth + 2) return edges.replaceChildren(...[next].filter(Boolean));
        const things = [
            ...b.def.goals.map(g => ({ name: g.name, cells: [g.at] })),
            ...B.postsOf(b.def).map(x => ({ name: x.name, cells: [x.at] })),
        ];
        const foes = b.units.filter(u => B.isEnemy(b, u) && u.hp > 0);
        // (Our units with work left come before the enemy: there is no roster to pick them from.)
        const ours = b.units.filter(u => B.isPlayer(b, u) && u.hp > 0 && hasWork(b, u));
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

    // A battle with a scene opens on it once, before its first order: the
    // picture, the battle's summary, a voice of it and the way to the board.
    const scenesShown = new Set();
    function battleScene(b, box) {
        const def = b.def;
        const key = `${s.turn}:${def.id}`;
        if (!def.scene || scenesShown.has(key) || battleEnded || canBack() || b.turn > 1) return false;
        box.replaceChildren(el('div', { class: 'cw-scene cw-battle-scene' },
            el('header', { class: 'cw-battle-head' }, el('p', { class: 'games-kicker' }, def.date), el('h2', { id: 'cwBattleTitle' }, def.title)),
            el('div', { class: 'cw-scene-pictures' }, figure(def.scene.picture, 'cw-scene-photo')),
            el('div', { class: 'cw-scene-text' },
                el('p', { class: 'cw-scene-lead' }, def.summary),
                // The story and how it is won; the rest stays in the board's 「작전 지시」.
                el('div', { class: 'cw-scene-story' }, ...def.brief.slice(0, 2).map(p => el('p', {}, p))),
                def.scene.witness ? witness(def.scene.witness) : null,
                el('button', { type: 'button', class: 'cw-primary cw-step-next', 'data-key': 'battle-scene-next', onclick: () => { scenesShown.add(key); renderBattle(); toTop($('cwBattle')); } }, txt('battleScene.1')))));
        markTab(box, null);
        return true;
    }

    // The help popup (the page's <dialog id="cwHelp">): the rules by topic,
    // written in the view, and the scenario's glossary as its last topic.
    // A menu picks the one topic shown; the popup opens on the one last
    // read, or on the topic its opener names (data-help-open="battle").
    const help = $('cwHelp');
    let helpTopic = null;
    function helpShow(id) {
        const topics = [...help.querySelectorAll('section[data-help]')];
        helpTopic = topics.some(t => t.dataset.help === id) ? id : topics[0].dataset.help;
        topics.forEach(t => { t.hidden = t.dataset.help !== helpTopic; });
        help.querySelectorAll('.cw-help-menu button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.topic === helpTopic)));
        help.querySelector('.cw-help-body').scrollTop = 0;
    }
    function openHelp(topic) {
        if (!help) return;
        helpShow(topic || helpTopic);
        if (!help.open) help.showModal();
    }
    if (help) {
        const words = D.glossary || [];
        if (words.length) {
            const rows = words.map(g => el('div', {}, el('dt', {}, g.term), el('dd', {}, g.gloss, g.href ? el('a', Object.assign({ href: g.href }, NEW_TAB), txt('rows.21')) : null)));
            const none = el('p', { class: 'cw-rule-note', hidden: true }, txt('none.1'));
            const find = el('input', { type: 'search', class: 'cw-help-find', placeholder: txt('find.1'), 'aria-label': txt('find.2'), oninput: e => {
                const q = e.target.value.trim();
                rows.forEach((row, i) => { row.hidden = Boolean(q) && !(words[i].term.includes(q) || words[i].gloss.includes(q)); });
                none.hidden = rows.some(row => !row.hidden);
            } });
            help.append(el('section', { class: 'cw-rule', 'data-help': 'words' }, el('h3', {}, txt('top.1')), find, el('dl', { class: 'cw-help-words' }, ...rows), none));
        }
        const topics = [...help.querySelectorAll('section[data-help]')];
        help.replaceChildren(
            el('header', { class: 'cw-help-head' }, el('h2', { id: 'cwHelpTitle' }, txt('top.2')), el('button', { type: 'button', onclick: () => help.close() }, txt('top.3'))),
            el('div', { class: 'cw-help-menu', role: 'group', 'aria-label': txt('top.4') }, ...topics.map(t => el('button', { type: 'button', 'data-topic': t.dataset.help, onclick: () => helpShow(t.dataset.help) }, t.querySelector('h3').textContent))),
            el('div', { class: 'cw-help-body' }, ...topics));
        // A press outside the box (the backdrop is the dialog itself) closes it.
        help.addEventListener('click', e => { if (e.target === help) help.close(); });
        // Its way in from any screen: the end of the page's crumb bar (a phone has room for a mark only).
        crumb.append(el('button', { type: 'button', class: 'cw-help-open', 'aria-label': txt('top.5'), 'data-help-open': true }, el('span', {}, txt('top.6')), el('b', { 'aria-hidden': 'true' }, '?')));
        // A bare opener (the crumb's, the page's row) opens on the battle's topic while a battle is on.
        document.querySelectorAll('[data-help-open]').forEach(b => b.addEventListener('click', () => {
            const named = b.dataset.helpOpen && b.dataset.helpOpen !== 'true' ? b.dataset.helpOpen : null;
            openHelp(named || (s && s.phase === 'battle' && !$('cwBattle').hidden ? 'battle' : null));
        }));
    }

    // The battle's tabs on a phone, over its pinned actions. 「전장」 fills
    // the screen with the board fixed in it; 「현황」 carries the season's
    // HUD with the battle's state (war.css).
    function battleTabs() {
        return el('div', { class: 'cw-tabs', role: 'group', 'aria-label': txt('battleTabs.1') }, ...[['field', txt('battleTabs.2')], ['status', txt('battleTabs.3')], ['guide', txt('battleTabs.4')]].map(([id, label]) =>
            el('button', { type: 'button', 'data-tab': id, 'aria-pressed': String(id === battleTab), onclick: () => { if (id === battleTab) return; battleTab = id; renderBattle(); toTop(id === 'status' ? $('cwPlay') : $('cwBattle')); } }, label)));
    }

    // The battle's orders: folded over the board on a wide screen, open in
    // the 「지시」 tab on a phone; kept as the player left them.
    let briefOpen = { b: null, open: false };
    function battleBrief(b) {
        if (briefOpen.b !== b) briefOpen = { b, open: PHONE.matches };
        // What this board alone asks, a labelled line each (def.orders: [label, text or steps]);
        // the rules every board shares are the help popup's. The story was the scene's: a
        // battle without a scene tells it here. A board with no orders keeps its paragraphs.
        const def = b.def;
        const body = !def.orders ? def.brief.map(p => el('p', {}, p)) : [
            def.scene ? null : el('p', {}, def.brief[0]),
            el('dl', { class: 'cw-orders' }, ...def.orders.map(([label, text]) => el('div', {}, el('dt', {}, label),
                el('dd', {}, Array.isArray(text) ? el('ol', {}, ...text.map(step => el('li', {}, step))) : text)))),
        ];
        const fold = el('details', { class: 'cw-battle-brief', 'data-pane': 'guide', open: briefOpen.open }, el('summary', {}, txt('fold.5'), el('span', {}, ` · ${def.summary}`)), ...body);
        fold.addEventListener('toggle', () => { briefOpen.open = fold.open; });
        return fold;
    }

    // The terrain key, folded but for the war's first battle; kept as the
    // player left it while the battle lasts.
    let keyOpen = { b: null, open: false };
    function terrainKey(b, ...items) {
        if (keyOpen.b !== b) keyOpen = { b, open: !Object.keys(s.battles).length || PHONE.matches };
        const fold = el('details', { class: 'cw-terrain-fold', 'data-pane': 'guide', open: keyOpen.open }, el('summary', {}, txt('fold.6')), el('p', { class: 'cw-terrain-key' }, ...items));
        fold.addEventListener('toggle', () => { keyOpen.open = fold.open; });
        return fold;
    }

    // The battle's state in one line over the board on a phone, where the
    // status rows are on another tab: the turn, what wins, what must be held.
    function fieldBar(b, posts, empty) {
        const def = b.def;
        const left = def.turnLimit - b.turn;
        const goals = def.goals.map(g => {
            const holder = B.unitAt(b, ...g.at);
            return el('span', { class: 'cw-field-goal' + (holder && B.isPlayer(b, holder) ? ' is-held' : '') }, g.name);
        });
        return el('p', { class: 'cw-field-bar', 'data-pane': 'field' },
            el('strong', { class: left <= 1 ? 'is-last' : null }, txt('fieldBar.1', Math.min(b.turn, def.turnLimit), def.turnLimit)),
            goals.length ? el('span', {}, def.goalsAll ? txt('fieldBar.2') : txt('fieldBar.3'), ...goals.flatMap((g, i) => (i ? [def.goalsAll ? ' + ' : txt('fieldBar.4'), g] : [g]))) : null,
            // An empty post says 「(빔)」 in the alarm's colour (the line never wraps: war.css).
            posts.length ? el('span', { class: 'cw-field-posts' }, txt('fieldBar.5'), ...posts.flatMap((x, i) => [i ? '·' : null, el('span', { class: empty.includes(x) ? 'is-alarm' : null }, x.name + (empty.includes(x) ? txt('fieldBar.6') : ''))])) : null,
            // A phone's 「전장」 covers the crumb bar and its 「?」: the help popup opens from here.
            help ? el('button', { type: 'button', class: 'cw-field-help', 'aria-label': txt('fieldBar.7'), onclick: () => openHelp('battle') }, '?') : null,
            // …and so does the crumb bar's 「나가기」: back on a phone only takes orders back.
            el('button', { type: 'button', class: 'cw-field-help cw-field-exit', onclick: e => { exitButton.click(); e.currentTarget.textContent = exitButton.textContent; } }, txt('fieldBar.8')));
    }

    // A blow in its parts (battle.js hitParts), as a row of chips that add
    // up to the damage, then what comes back and what the blow brings
    // about. a: the attacker (a unit or an air wing), d: the target.
    function forecastLine(b, p, a, d) {
        const chip = (text, cls) => el('span', { class: 'cw-sum-chip' + (cls ? ' ' + cls : '') }, text);
        const k = p.parts;
        const r1 = v => String(Math.round(v * 10) / 10);
        const chips = [];
        if (k) {
            const thinned = k.share < 1 || k.weak < 1;
            chips.push(chip(thinned ? txt('forecastLine.1', k.atk, r1(k.power + (k.numb || 0))) : txt('forecastLine.2', k.atk)));
            if (k.share < 1) chips.push(chip(txt('forecastLine.3', a.hp, a.maxHp), 'is-note'));
            if (k.weak < 1) chips.push(chip(txt('forecastLine.4'), 'is-note'));
            if (k.numb) chips.push(chip(`${(B.weatherOf(b) || {}).name || txt('forecastLine.5')} −${k.numb}`, 'is-minus'));
            if (k.ring) chips.push(chip(txt('forecastLine.6', k.ring), 'is-plus'));
            if (k.flank) chips.push(chip(txt('forecastLine.7', k.flank), 'is-plus'));
            if (k.order) chips.push(chip(txt('forecastLine.8', k.order), 'is-plus'));
            if (k.arms) chips.push(chip(txt('forecastLine.9', UNIT_KIND[d.kind] || txt('forecastLine.10'), signed(k.arms)), k.arms > 0 ? 'is-plus' : 'is-minus'));
            if (k.plus) chips.push(chip(`${a.feat ? a.feat.name : txt('forecastLine.11')} +${k.plus}`, 'is-plus'));
            if (k.twin) chips.push(chip(txt('forecastLine.12', k.twin), 'is-plus'));
            if (k.pierce) chips.push(chip(txt('forecastLine.13', k.pierce), 'is-plus'));
            chips.push(chip(txt('forecastLine.14', k.def), 'is-minus'));
            if (k.ground) chips.push(chip(`${B.terrain(b, d.r, d.c).name} ${signed(-k.ground)}`, k.ground > 0 ? 'is-minus' : 'is-plus'));
            if (k.bare) chips.push(chip(txt('forecastLine.15', k.bare), 'is-plus'));
        }
        const ends = [p.dmg >= d.hp ? txt('ends.1') : null, p.surrender ? txt('ends.2') : null, p.wears ? txt('ends.3') : null].filter(Boolean);
        return el('p', { class: 'cw-forecast' },
            el('strong', {}, txt('forecastLine.16', d.tag || d.name, p.dmg)),
            p.loss ? el('span', { class: 'cw-forecast-back' }, txt('forecastLine.17', p.loss)) : p.counter ? el('span', { class: 'cw-forecast-back' }, txt('forecastLine.18', p.counter)) : el('span', { class: 'cw-forecast-safe' }, txt('forecastLine.19')),
            ...ends.map(t => el('span', { class: 'cw-forecast-end' }, t)),
            k ? el('span', { class: 'cw-sum' }, ...chips) : null);
    }

    // On a phone the picked unit rides over the pinned actions, so what it
    // is and what it can do show with the board: its strength, its numbers,
    // what it can do now, and its feat (hidden on a wide screen, where the
    // unit's card beside the board says all of it).
    let unitInfoOpen = false; // a phone's unit card, kept as the player left it
    function pickedStrip(b, u) {
        const foeUnit = B.isEnemy(b, u);
        // Only what the board does not show: the bright tiles, the marked
        // targets say the rest.
        // An enemy's strip says only whether it moves next turn: how it moves is a sentence, and the card (「정보」) holds it.
        const state = foeUnit ? (u.role && B.marching(b, u) ? txt('state.1') : null)
            // An armed feat's buttons (and an aimed one's 「판에서 칠 적을 고른다」) stand by its star.
            : featArmed === u.id ? null
            : u.acted ? (B.canMove(b, u) ? txt('state.2') : null)
            // A feat that waits says why, where its button is.
            : featWhy === u.id && featLeft(b, u) && B.featBlock(b, u) ? `★ ${featWait(b, u)}` : null;
        return el('div', { class: 'cw-act-unit' },
            el('p', {}, el('strong', {}, u.name),
                // One row that scrolls sideways (war.css): the feat's button and what it waits for come first.
                foeUnit ? null : featPill(b, u, 'feat-bar'),
                !foeUnit && featLeft(b, u) && !battleEnded ? el('span', { class: 'cw-feat-brief' }, featBrief(u.feat)) : null,
                state ? el('span', { class: 'cw-act-state' }, state) : null,
                // The counter carries its attack and defence; the strip adds what it cannot.
                el('span', {}, txt('pickedStrip.1', u.hp, u.maxHp, u.mv, u.range > 1 ? txt('pickedStrip.2', B.rangeNow ? B.rangeNow(b, u) : u.range) : ''))),
            // The unit's card (its leader, feat text, notes) folded over the board until asked for.
            el('button', { type: 'button', class: 'cw-toggle cw-info-toggle', 'aria-pressed': String(unitInfoOpen), onclick: () => { unitInfoOpen = !unitInfoOpen; renderBattle(); } }, txt('pickedStrip.3')));
    }

    // A tile's ground: its swatch as in the key, its name, what it does to
    // defence and movement, and what the battle makes of it (a goal, the
    // post, a flank's rear, the railway). On a wide screen a card on the
    // board's corner; on a phone the strip over the pinned actions.
    function tileCard(b, r, c, cls) {
        const def = b.def;
        const t = B.terrain(b, r, c);
        const ground = B.groundOf(b, r, c);
        const place = (def.places || []).find(([, pr, pc]) => pr === r && pc === c);
        const facts = [];
        if (t.water && !t.span) facts.push(txt('tileCard.1'));
        else if (t.cost >= 99) facts.push(txt('tileCard.2'));
        else if (t.ford && !B.fordOpen(b)) facts.push(txt('tileCard.3'));
        else {
            facts.push(t.fort && ground !== t.def ? txt('tileCard.4', fortText(b, r, c)) : txt('tileCard.5', signed(ground)));
            facts.push(txt('tileCard.6', t.cost));
        }
        if (t.fort && t.def) facts.push(txt('tileCard.7'));
        if (B.onRail(b, r, c)) facts.push(txt('tileCard.8'));
        const marks = [];
        const goal = def.goals.find(g => g.at[0] === r && g.at[1] === c);
        if (goal) marks.push(txt('tileCard.9', josa(U.playerUnits, '이', '가')));
        if (B.postsOf(def).some(x => x.at[0] === r && x.at[1] === c)) marks.push(txt('tileCard.10', josa(foeName(), '이', '가')));
        if (def.supply) for (const [side, name] of [['player', U.player], ['enemy', foeName()]]) if ((def.supply[side] || []).some(x => x[0] === r && x[1] === c)) marks.push(txt('tileCard.11', name));
        if (t.supply) marks.push(txt('tileCard.12'));
        for (const [id, l] of Object.entries(def.lines)) if (!b.turned[id] && B.behind(b, id, r, c)) marks.push(txt('tileCard.13', l.name, fortOf(def, id)));
        return el('div', { class: cls },
            el('p', {}, el('span', { class: 'cw-terrain-key cw-swatch', 'aria-hidden': 'true' }, el('i', { class: 'k-' + (t.ford && !B.fordOpen(b) ? 'river' : t.cls) })),
                el('strong', {}, place && place[0] !== t.name ? `${place[0]} · ${t.name}` : t.name), el('span', {}, facts.join(' · ')),
                cls.includes('cw-tile-info') ? el('button', { type: 'button', class: 'cw-tile-close', 'aria-label': txt('tileCard.14'), onclick: () => { tilePicked = null; renderBattle(); } }, '×') : null),
            ...marks.map(m => el('p', { class: 'cw-act-state' }, m)));
    }

    // The ended battle's verdict stamped across its board once the last
    // falls have played: won in red and gold, lost in the enemy's blue.
    // It stays until the press that moves on.
    function verdictBanner(b) {
        if (!battleEnded || closeLeft(b) > 0) return null;
        if (verdictAt === null) verdictAt = performance.now();
        const won = b.result === 'won';
        return el('div', { class: 'cw-verdict-row', 'aria-hidden': 'true' },
            el('div', { class: 'cw-verdict ' + (won ? 'is-won' : 'is-lost'), style: `--since:${Math.round(performance.now() - verdictAt)}ms` },
                el('span', { class: 'cw-verdict-title' }, b.def.title),
                el('strong', {}, won ? txt('verdictBanner.1') : txt('verdictBanner.2')),
                // How it went is said once, in the closing row under the board.
                won && s.battles[b.def.id] ? el('span', { class: 'cw-verdict-merits' }, meritStars(meritsOf(b.def, b, s.battles[b.def.id]))) : null),
            // What the win carries into the war (def.gain), a card of its own right under the verdict.
            gainOf(b) ? el('div', { class: 'cw-verdict-gain', style: `--since:${Math.round(performance.now() - verdictAt)}ms` },
                // (A line breaks by meaning: what it is, then after 「:」 its numbers on a row of their own; never inside a word.)
                el('b', {}, gainOf(b).title), ...gainOf(b).lines.map(line => el('span', {}, ...line.split(': ').map(part => el('i', {}, part))))) : null);
    }
    // What a won battle brings: its own words (def.gain, a prelude's gift to
    // the season's battle), or in a war the strength its reward gives its
    // front this season (engine battleResult). Nothing for a win that earned
    // none (not within its quick turns) or a battle played alone.
    function gainOf(b) {
        if (b.result !== 'won') return null;
        if (b.def.gain) return b.def.gain;
        // The war's last battle won: the war is. (Not a battle played alone.)
        if (!practice && b.def.final && s.phase === 'done' && s.outcome && s.outcome.kind === 'won') return { title: D.title, lines: [txt('gainOf.1')] };
        if (practice || s.phase === 'battle' || !b.def.reward || (G.battleOf(s) || {}).id !== b.def.id) return null;
        const v = G.battleResult(s, b.def.front);
        if (!v || v.v <= 0) return null;
        // (A quick win's carry into the next season, as the merit says it.)
        const carry = b.def.reward.quick && b.def.reward.carry ? [txt('carry.1', W.pressure, signed(b.def.reward.carry.pressure))] : [];
        return { title: txt('gainOf.2'), lines: [`${D.fronts[b.def.front].name} ${W.strength} ${signed(v.v)}`, ...carry] };
    }

    // A won battle's objective (or the post held) bursts in red and gold.
    function victoryBursts(b) {
        const g = svg('g', { class: 'cw-bursts', 'aria-hidden': 'true', style: `--since:${Math.round(performance.now() - verdictAt)}ms` });
        const at = b.def.goals.length ? b.def.goals.map(x => x.at) : B.postsOf(b.def).map(x => x.at);
        for (const [r, c] of at) {
            const [cx, cy] = center(r, c);
            const burst = svg('g', { class: 'cw-burst' });
            const rays = Array.from({ length: 12 }, (_, i) => {
                const a = i * Math.PI / 6, r1 = i % 2 ? 30 : 26, r2 = i % 2 ? 40 : 48;
                return `M${cx + Math.cos(a) * r1} ${cy + Math.sin(a) * r1}L${cx + Math.cos(a) * r2} ${cy + Math.sin(a) * r2}`;
            }).join('');
            burst.append(svg('path', { d: rays, class: 'cw-burst-rays' }));
            burst.append(svg('rect', { x: cx - CELL / 2 + 1, y: cy - CELL / 2 + 1, width: CELL - 2, height: CELL - 2, class: 'cw-burst-ring' }));
            g.append(burst);
        }
        return g;
    }

    // The verdict keeps to the middle of what shows of the board.
    function placeVerdict() {
        const wrap = document.querySelector('#cwBattle .cw-grid-scroll');
        const row = wrap && wrap.querySelector('.cw-verdict-row');
        if (!row) return;
        row.style.left = `${wrap.scrollLeft}px`;
        row.style.width = `${wrap.clientWidth}px`;
        const h = wrap.querySelector('.cw-grid').getBoundingClientRect().height;
        row.style.top = `${Math.max(4, (h - row.offsetHeight) / 2)}px`;
    }

    // An air wing in words: whether it can fly now, and what the sky is.
    function wingState(b, w) {
        const why = B.wingBlock(b, w);
        return why === 'spent' ? txt('wingState.1') : why === 'grounded' ? txt('wingState.2', b.def.groundedName || txt('wingState.3')) : why === 'flown' ? (w.kind === 'fighter' ? txt('wingState.4') : txt('wingState.5')) : why === 'no-target' ? txt('wingState.6') : why ? txt('wingState.7') : txt('wingState.8');
    }
    // An attack wing that would fly now under the enemy's fighters (battle.js
    // wingPreview's `bare`: weaker, and more planes lost).
    const wingBare = (b, w) => w.kind === 'strike' && !B.wingBlock(b, w) && B.skyOf(b) > 0 && !b.cover && !(w.ace && w.ace.kind === 'night');
    // The sky over the board, in one strip: the player's wings (pressed to
    // fly: a fighter goes up at once, an attack wing picks its target on
    // the board), the enemy's fighters, fog, and the enemy's raids by turn.
    function skyBar(b) {
        // The fighters side by side, before the attack wings: apart, two
        // fighter wings read as two different things (the owner, 2026-12-04).
        const wings = (b.wings || []).filter(w => w.kind === 'fighter').concat((b.wings || []).filter(w => w.kind !== 'fighter'));
        const raids = B.raidsOf(b.def).filter(r => r.against !== 'enemy' && B.raidOn(b, r));
        if (!wings.length && !raids.length) return null;
        const press = w => {
            selected = null; inspected = null; endArmed = false;
            // A fighter goes up at one press; one with an ace opens its card
            // (what the ace does, before it is spent) and goes up only by the
            // card's red button: pressed again, the sky button shuts the card
            // (2026-12-03, the owner: the same button twice was not seen).
            if (w.kind === 'fighter' && !B.wingBlock(b, w) && !w.ace) {
                wingArmed = null;
                if (act('b:cover', w.id)) afterBattleAct(txt('press.1', w.name));
                return;
            }
            wingArmed = wingArmed === w.id ? null : w.id;
            renderBattle();
            // The card's order takes the keyboard's Enter.
            const go = wingArmed && document.querySelector('#cwBattle .cw-wing-info [data-key="cover"]');
            if (go) go.focus({ preventScroll: true });
        };
        const foes = b.foeWings || [];
        // A phone shows the enemy's planes on a second short row (the owner
        // kept them in view, 2026-12-03).
        const armed = wings.some(w => w.id === wingArmed);
        return el('div', { class: 'cw-sky' + (b.cover ? ' is-covered' : '') + (wings.length && B.grounded(b) ? ' is-fog' : '') + (armed ? ' has-armed' : ''), 'data-pane': 'field', role: 'group', 'aria-label': txt('skyBar.1') },
            el('strong', { class: 'cw-sky-label' }, txt('skyBar.2')),
            ...wings.map(w => el('button', {
                type: 'button', class: 'cw-sky-wing' + (B.wingBlock(b, w) ? ' is-done' : w.ace ? ' is-ace' : '') + (w.flown ? ' is-up' : '') + (B.wingBlock(b, w) === 'grounded' ? ' is-fogged' : ''), 'data-key': `wing-${w.id}`, 'aria-pressed': String(w.id === wingArmed),
                'aria-label': txt('skyBar.3', w.name, w.ace ? `, ${w.ace.who[0]}: ${w.ace.text}` : '', w.hp, w.maxHp, wingState(b, w), w.ace && w.kind === 'fighter' && !B.wingBlock(b, w) ? txt('skyBar.4') : ''), onclick: () => press(w),
            }, el('span', { 'aria-hidden': 'true' }, '✈'), w.ace ? [w.tag || (w.kind === 'fighter' ? txt('skyBar.5') : txt('skyBar.6')), el('span', { class: 'cw-sky-ace' }, ` ◆${w.ace.who[0].split(' ').pop()}`)] : w.tag,
            el('span', { class: 'cw-sky-pips', 'aria-hidden': 'true' }, ...Array.from({ length: w.maxHp }, (_, i) => el('i', { class: i < w.hp ? 'is-on' : null }))),
            el('b', { class: 'cw-sky-n', 'aria-hidden': 'true' }, (w.ace ? '◆' : '') + w.hp),
            w.flown ? el('small', {}, w.kind === 'fighter' ? txt('skyBar.7') : txt('skyBar.8')) : null,
            // What pressing it now would waste (the owner's lost Kuban games,
            // 2026-12-04: both fighters up in one turn, an attack wing before
            // its cover): a second cover in a covered turn, a flight under
            // the enemy's fighters. A phone keeps these two tags.
            !B.wingBlock(b, w) && w.kind === 'fighter' && b.cover ? el('small', { class: 'cw-sky-warn' }, txt('skyBar.9')) : null,
            wingBare(b, w) ? el('small', { class: 'cw-sky-warn is-bare' }, txt('skyBar.10')) : null,
            B.wingBlock(b, w) === 'grounded' ? el('span', { class: 'cw-sky-off', 'aria-hidden': 'true' }, '⊘') : null)),
            wings.length && B.grounded(b) ? el('span', { class: 'cw-sky-fog', title: txt('skyBar.11', b.def.groundedName || txt('skyBar.12')) }, el('span', { 'aria-hidden': 'true' }, '☁☁☁'), b.def.groundedName || txt('skyBar.13')) : null,
            // The enemy's planes on the right, drawn as the player's are: its
            // fighters (checked while the player's cover the turn) and its
            // bombers with the turns they come on.
            foes.length ? el('span', { class: 'cw-sky-foes', role: 'group', 'aria-label': txt('skyBar.14', foeName()) },
                ...foes.map(w => {
                    const raid = w.kind === 'strike' ? B.raidsOf(b.def)[w.raid] : null;
                    const held = w.kind === 'fighter' && b.cover && w.hp >= 0;
                    return el('span', {
                        class: 'cw-sky-foe' + (w.hp <= 0 ? ' is-done' : '') + (held ? ' is-held' : ''), title: [w.name, w.sub, raid && raid.ace ? `${raid.ace.who[0]}: ${raid.ace.text}` : null].filter(Boolean).join(' · '),
                        onclick: raid && raid.ace ? () => notice(`◆ ${raid.ace.name} (${raid.ace.who[0]}): ${raid.ace.text}`) : null,
                        'aria-label': txt('skyBar.15', w.name, w.hp, w.maxHp) + (raid ? txt('skyBar.16', B.raidTurns(raid).join('·')) : ''),
                    }, el('span', { 'aria-hidden': 'true' }, '✈'), w.tag,
                    el('span', { class: 'cw-sky-pips', 'aria-hidden': 'true' }, ...Array.from({ length: w.maxHp }, (_, i) => el('i', { class: i < w.hp ? 'is-on' : null }))),
                    el('b', { class: 'cw-sky-n', 'aria-hidden': 'true' }, String(Math.max(0, w.hp))),
                    held ? el('small', {}, txt('skyBar.17')) : null,
                    raid ? el('span', { class: 'cw-sky-raids' }, ...B.raidTurns(raid).map(t => el('i', { class: t < b.turn ? 'is-past' : t === b.turn ? (b.cover ? 'is-off' : 'is-now') : null }, t === b.turn ? (b.cover ? txt('skyBar.18', t) : txt('skyBar.19', t)) : txt('skyBar.20', t)))) : null);
                })) : null);
    }
    // The picked wing's card: what it is, what flying costs, and its order.
    function wingInfo(b, w) {
        const why = B.wingBlock(b, w);
        const strike = w.kind === 'strike';
        const escort = (b.wings || []).find(x => x.kind === 'fighter' && !B.wingBlock(b, x));
        return el('div', { class: 'cw-wing-info' },
            el('h3', {}, w.name, ' ', el('small', {}, [strike ? txt('wingInfo.1') : txt('wingInfo.2'), w.sub].filter(Boolean).join(' · '))),
            el('p', { class: 'cw-info-hp' }, el('strong', {}, txt('wingInfo.3', w.hp, w.maxHp)), el('span', { class: 'cw-info-bar is-red', style: `--hp:${(100 * w.hp / w.maxHp).toFixed(0)}%`, 'aria-hidden': 'true' })),
            w.ace ? giftInfo(w.ace, b.gifts && b.gifts[w.ace.id] && w.ace.kind !== 'escort' ? txt('wingInfo.4') : null, true) : null,
            // (A phone's card says each in a few words, so it takes two or three short rows: war.css.)
            wingBare(b, w) ? el('p', { class: 'cw-note cw-note-cut' }, el('span', { class: 'cw-wide-only' }, txt('wingInfo.5', foeName(), b.def.sky, b.def.sky)), el('span', { class: 'cw-narrow-only' }, txt('wingInfo.6', b.def.sky, b.def.sky))) : null,
            wingBare(b, w) && escort ? el('div', { class: 'cw-coach-actions' }, el('button', { type: 'button', class: 'cw-primary', 'data-key': 'escort', onclick: () => { if (act('b:cover', escort.id)) afterBattleAct(txt('onclick.13', escort.name)); } }, el('span', { class: 'cw-wide-only' }, txt('wingInfo.7')), el('span', { class: 'cw-narrow-only' }, txt('wingInfo.8')))) : null,
            why ? el('p', { class: 'cw-note' }, josa(wingState(b, w), '', '') + '.') : strike ? el('p', { class: 'cw-note' }, el('span', { class: 'cw-wide-only' }, txt('wingInfo.9')), el('span', { class: 'cw-narrow-only' }, txt('wingInfo.10'))) : null,
            !strike && !why && b.cover ? el('p', { class: 'cw-note cw-note-cut' }, el('span', { class: 'cw-wide-only' }, txt('wingInfo.11')), el('span', { class: 'cw-narrow-only' }, txt('wingInfo.12'))) : null,
            !strike && !why ? el('div', { class: 'cw-coach-actions' }, el('button', { type: 'button', class: 'cw-primary', 'data-key': 'cover', onclick: () => { const id = w.id; wingArmed = null; if (act('b:cover', id)) afterBattleAct(txt('onclick.14', w.name)); } }, el('span', { class: 'cw-wide-only' }, txt('wingInfo.13')), el('span', { class: 'cw-narrow-only' }, txt('wingInfo.14')))) : null,
            // What the wing does and the ace's story, folded: the card keeps its numbers and its buttons.
            el('details', { class: 'cw-info-fold' }, el('summary', {}, txt('wingInfo.15')),
                el('p', {}, strike
                    ? txt('wingInfo.16', w.atk)
                    : txt('wingInfo.17') + (b.def.sky ? txt('wingInfo.18', b.def.sky, b.def.sky) : '') + (b.def.sky && b.def.skyWing ? txt('wingInfo.19') : '')),
                w.ace && w.ace.history ? el('p', { class: 'cw-note' }, w.ace.history) : null));
    }

    // A named enemy's gift, or an ace's (battle.js 「Gifts and aces」): its
    // name, whose it is with his face, what it does, and where it comes from.
    const GIFT_SOON = { twice: txt('GIFT_SOON.1'), snipe: txt('GIFT_SOON.2'), outflank: txt('GIFT_SOON.3') };
    function giftInfo(g, note, brief) {
        return el('div', { class: 'cw-gift' },
            el('p', { class: 'cw-gift-head' }, el('strong', {}, `◆ ${g.name}`), ' ', g.who ? person(g.who) : null),
            el('p', {}, g.text, note ? ` ${note}` : null),
            g.history && !brief ? el('p', { class: 'cw-note' }, g.history) : null);
    }
    // The gifts that bear on a unit: its own, and a corps' that names it.
    const giftsOf = (b, u) => (u.gift ? [u.gift] : []).concat(b.units.filter(o => o !== u && o.hp > 0 && o.side === u.side && o.gift && o.gift.kind === 'mutual' && o.gift.units.includes(u.id)).map(o => o.gift));

    // Whether a unit still carries a feat unused this battle.
    const featLeft = (b, u) => Boolean(u.feat && !b.feats[u.feat.id]);

    // A feat or a surrender just now: a banner across the board's top,
    // once (fallAt keeps when its event was first drawn).
    const MOMENT_MS = 2400;
    function momentBanner(b) {
        const e = b.events.find(x => x.type === 'feat' || x.type === 'surrender' || x.type === 'ambush' || x.type === 'gift');
        if (!e || stillMotion()) return null;
        if (!fallAt.has(e)) fallAt.set(e, performance.now());
        const since = performance.now() - fallAt.get(e);
        if (since >= MOMENT_MS) return null;
        const u = b.units.find(x => x.id === e.id);
        // (An enemy's gift: its name, and the man it is named for.)
        const who = e.type === 'gift' ? u.gift.who : u.person;
        const [title, sub] = e.type === 'gift' ? [`◆ ${u.gift.name}`, `${who[0]} · ${u.name}`] : e.type !== 'surrender'
            ? [`★ ${u.feat.name}`, u.person ? `${u.person[0]} · ${u.name}` : u.name]
            : [txt('momentBanner.1'), txt('momentBanner.2', josa(u.name, '이', '가'))];
        // A named commander's feat is his: his face beside its name.
        const face = e.type !== 'surrender' && who && D.portraits[who[1]] ? el('span', { class: 'cw-moment-face' }, picture(A.portrait(who[1]))) : null;
        // A row over the board's visible part, beside the unit (placeMoment), the banner at its middle.
        return el('div', { class: 'cw-moment-row', 'aria-hidden': 'true', 'data-r': String(u.r), 'data-fresh': since < 200 ? '1' : null },
            el('div', { class: 'cw-moment' + (e.type === 'surrender' ? ' is-surrender' : '') + (e.type === 'gift' ? ' is-foe' : '') + (face ? ' has-face' : ''), style: `--since:${Math.round(since)}ms` },
                face, el('strong', {}, title), el('span', {}, sub)));
    }

    // A board wider than the screen scrolls: the banner keeps to what shows.
    function placeMoment() {
        const wrap = document.querySelector('#cwBattle .cw-grid-scroll');
        const row = wrap && wrap.querySelector('.cw-moment-row');
        if (!row) return;
        row.style.left = `${wrap.scrollLeft}px`;
        row.style.width = `${wrap.clientWidth}px`;
        const board = wrap.querySelector('.cw-grid');
        const scale = board.getBoundingClientRect().width / (s.battle.def.map[0].length * CELL);
        const r = Number(row.dataset.r);
        // Below the unit, as the speaker's bubble goes above it; above it on the bottom rows.
        const below = (r + 1) * CELL * scale + 6;
        row.style.top = `${below + row.offsetHeight <= board.getBoundingClientRect().height ? below : Math.max(4, r * CELL * scale - row.offsetHeight - 6)}px`;
        // The order came from below the board on a phone: bring the banner into view.
        const box = row.getBoundingClientRect();
        if (row.dataset.fresh && (box.top < 60 || box.bottom > window.innerHeight)) row.scrollIntoView({ block: 'center' });
    }

    // Picks the next Red unit that has yet to act, after the selected one.
    function nextUnit() {
        const reds = s.battle.units.filter(u => B.isPlayer(s.battle, u) && u.hp > 0 && !u.acted);
        if (!reds.length) return false;
        const all = s.battle.units.filter(u => B.isPlayer(s.battle, u) && u.hp > 0);
        const from = all.findIndex(u => u.id === selected);
        const next = all.slice(from + 1).concat(all.slice(0, from + 1)).find(u => !u.acted && u.id !== selected) || reds[0];
        selected = next.id;
        inspected = null;
        renderBattle();
        focusSelected();
        return true;
    }

    // The board's railway: from each rail tile's centre to each rail
    // neighbour, and off the board from a line's end on its edge; a bed
    // line under sleepers.
    function trackOf(def) {
        const g = svg('g', { class: 'cw-track', 'aria-hidden': 'true' });
        const rails = def.rails || [];
        const on = (r, c) => rails.some(([rr, cc]) => rr === r && cc === c);
        const rows = def.map.length, cols = def.map[0].length;
        const d = [];
        for (const [r, c] of rails) {
            const x = c * CELL + CELL / 2, y = r * CELL + CELL / 2;
            const near = [[-1, 0], [1, 0], [0, -1], [0, 1]].filter(([dr, dc]) => on(r + dr, c + dc));
            for (const [dr, dc] of near) d.push(`M${x} ${y}l${dc * CELL / 2} ${dr * CELL / 2}`);
            if (near.length === 1) {
                const [dr, dc] = [-near[0][0], -near[0][1]];
                const out = r + dr < 0 || r + dr >= rows || c + dc < 0 || c + dc >= cols;
                if (out) d.push(`M${x} ${y}l${dc * CELL / 2} ${dr * CELL / 2}`);
            }
        }
        const path = d.join('');
        g.append(svg('path', { d: path, class: 'cw-track-ties' }), svg('path', { d: path, class: 'cw-track-rail' }));
        return g;
    }

    // A fortification's defence as it was and as it is: 「진지 +2→0」.
    // more: shells still to land (an attack's preview).
    function fortText(b, r, c, more = 0) {
        const t = B.terrain(b, r, c);
        const now = B.groundOf(b, r, c);
        return txt('fortText.1', t.def, Math.max(0, now - more));
    }

    // A unit's kind as its card names it: the common arms, and the
    // scenario's own words (ui.kinds) over them.
    const UNIT_KIND = Object.assign({ inf: txt('UNIT_KIND.1'), cav: txt('UNIT_KIND.2'), art: txt('UNIT_KIND.3'), tank: txt('UNIT_KIND.4'), at: txt('UNIT_KIND.5'), rail: txt('UNIT_KIND.6') }, U.kinds);
    function kindName(u) {
        const kind = u.rail ? 'rail' : u.kind;
        const href = (U.kindLinks || {})[kind];
        const name = UNIT_KIND[kind] || '';
        return href && name ? el('a', Object.assign({ href }, NEW_TAB), name) : name;
    }
    function unitInfo(u) {
        const b = s.battle;
        const t = B.terrain(b, u.r, u.c);
        // The defence spelled out: the unit's own, the ground's, and what
        // shelling or a turned line took from a fortification.
        const ground = B.groundOf(b, u.r, u.c);
        const worn = t.fort ? b.wear[u.r * 100 + u.c] || 0 : 0;
        const why = [worn ? txt('why.9', worn) : null, t.fort && b.turned[t.fort] ? txt('why.10') : null].filter(Boolean);
        // The leader's +1 is in u.def (Battle.start): named apart from the base.
        const lead = u.commissar ? 1 : 0;
        const parts = [txt('parts.4', u.def - lead), lead ? `${U.leader} +${lead}` : null, t.fort && ground !== t.def ? `${t.name} ${fortText(b, u.r, u.c)}(${why.join(', ')})` : ground ? `${t.name} ${signed(ground)}` : null].filter(Boolean);
        // A Red unit ready to strike lists who it can hit and what it would do.
        // On a phone the strip over the actions already gives the name,
        // strength, plain numbers and what the unit does now: the card keeps
        // only what the strip leaves out (marked 'cw-info-dup' there).
        const more = [parts.length > 1 ? txt('more.1', B.defenseOf(b, u), parts.join(', ')) : null, u.rail ? txt('more.2') : null, u.range > 1 ? (B.fogged(b) ? txt('more.3', u.range) : txt('more.4', u.range)) : null].filter(Boolean);
        return el('div', {},
            // The arm's name opens its glossary entry when the scenario has
            // one (ui.kindLinks): nobody reads the rules for what a tank is.
            el('h3', {}, el('span', { class: 'cw-info-dup' }, u.name), el('small', {}, kindName(u), u.sub ? ` · ${u.sub}` : null)),
            el('p', { class: 'cw-info-hp cw-info-dup' }, el('strong', {}, txt('unitInfo.1', u.hp, u.maxHp)), el('span', { class: 'cw-info-bar is-' + sideOf(b, u), style: `--hp:${(100 * u.hp / u.maxHp).toFixed(0)}%`, 'aria-hidden': 'true' })),
            el('p', { class: 'cw-info-dup' }, txt('unitInfo.2', u.atk, B.defenseOf(b, u), parts.length > 1 ? ` (${parts.join(', ')})` : '', u.mv, u.rail ? txt('unitInfo.3') : '', u.range > 1 ? (B.fogged(b) ? txt('unitInfo.4', u.range) : txt('unitInfo.5', u.range)) : '')),
            more.length ? el('p', { class: 'cw-info-more' }, more.join(' · ')) : null,
            u.person ? el('p', {}, txt('unitInfo.6'), person(u.person)) : null,
            // What the commander is like (scenario ui.characters), the trait his feat comes from.
            u.person && (U.characters || {})[u.person[1]] ? el('p', { class: 'cw-note cw-character' }, U.characters[u.person[1]]) : null,
            featInfo(b, u),
            ...giftsOf(b, u).map(g => giftInfo(g, g.kind === 'snipe' && b.gifts && b.gifts[g.id] ? txt('unitInfo.7') : null)),
            // The civil war's cavalry fights from its machine-gun carts; a scenario
            // names its own skirmishers otherwise (ui.skirmish).
            u.skirmish ? el('p', { class: 'cw-note' }, txt('unitInfo.8', U.skirmish || txt('unitInfo.9'))) : null,
            u.flank ? el('p', { class: 'cw-note' }, txt('unitInfo.10', u.flank)) : null,
            armsNote(u),
            u.yielded ? el('p', { class: 'cw-note' }, txt('unitInfo.11', josa(U.player, '으로', '로'))) : null,
            B.cutOff(b, u) ? el('p', { class: 'cw-note cw-note-cut' }, txt('unitInfo.12', B.isEnemy(b, u) ? txt('unitInfo.13') : '')) : null,
            B.isEnemy(b, u) && !B.cutOff(b, u) && b.def.supply && b.def.supply.enemy ? el('p', { class: 'cw-note cw-note-cut' }, txt('unitInfo.14', B.defenseOf(b, u) - B.cutRule(b).bare, B.cutRule(b).hurt, Math.ceil(u.maxHp / 2))) : null,
            B.isPlayer(b, u) ? el('p', { class: 'cw-note cw-info-dup' }, u.acted ? (B.canMove(b, u) ? txt('unitInfo.15') : txt('unitInfo.16')) : u.moved ? txt('unitInfo.17') : txt('unitInfo.18')) : null,
            B.isEnemy(b, u) && u.role ? el('p', { class: 'cw-note' }, roleNote(b, u) + (B.marching(b, u) ? txt('unitInfo.19') : '')) : null);
    }

    // The arms a unit meets unequally (battle.js KINDS vs) and its
    // breakthrough, a trait of the arm and not a choice of the unit: 「전차에 피해 +3」, 「돌파(적 곁에서도 발이 묶이지 않음)」.
    function armsNote(u) {
        const vs = Object.entries(u.vs || {}).filter(([, n]) => n);
        const parts = vs.map(([k, n]) => txt('parts.5', UNIT_KIND[k] || k, signed(n)));
        if (u.breaks) parts.push(txt('armsNote.1'));
        return parts.length ? el('p', { class: 'cw-note' }, txt('armsNote.2', parts.join(' · '))) : null;
    }

    // The board's weather now and its next change (battle.js weather).
    function weatherText(b) {
        const def = b.def;
        const now = B.weatherOf(b);
        let next = null;
        for (let t = b.turn + 1; t <= def.turnLimit; t++) if (B.weatherOf(b, t) !== now) { next = t; break; }
        const then = next ? B.weatherOf(b, next) : null;
        return [now ? now.name : (def.weatherCalm || txt('weatherText.1')), now && now.note, next ? txt('weatherText.2', next, then ? then.name : def.weatherCalm || txt('weatherText.3')) : null].filter(Boolean).join(' · ');
    }

    // A unit's feat: what it does, and its button (or whom it can strike),
    // or why it waits.
    const FEAT_WAIT = {
        used: txt('FEAT_WAIT.1'), acted: txt('FEAT_WAIT.2'), moved: txt('FEAT_WAIT.3'),
        crowded: txt('FEAT_WAIT.4'), 'no-target': txt('FEAT_WAIT.5'),
        still: txt('FEAT_WAIT.6'), fresh: txt('FEAT_WAIT.7'), 'no-wounded': txt('FEAT_WAIT.8'),
    };
    // Whom an aimed feat is aimed at, said where it waits for its target.
    // An armed feat is used on the board, by the press the player would make
    // anyway (2026-12-03, the owner): a blow at its target, a march at a
    // tile of its wider reach, any other at the unit itself. What to press,
    // in a few words.
    const MARCH_FEATS = new Set(['ride', 'ferry', 'raid']);
    // Feats aimed at no one target: those that cover ground (any tile of it uses them, B.featField), those that
    // touch units across the board (any unit carrying their badge does), and the rest, used at the unit itself.
    const FIELD_FEATS = new Set(['prep', 'spoil', 'creep', 'rally', 'ambush']);
    const SIDE_FEATS = new Set(['order', 'hug', 'regroup', 'trail', 'parley']);
    const featMarches = u => Boolean(u.feat && MARCH_FEATS.has(u.feat.kind));
    const aimWord = u => (B.featAimed(u) ? (u.feat.kind === 'drive' ? txt('aimWord.1') : txt('aimWord.2'))
        : featMarches(u) ? txt('aimWord.3')
        : FIELD_FEATS.has(u.feat.kind) ? txt('aimWord.4')
        : SIDE_FEATS.has(u.feat.kind) ? txt('aimWord.5') : txt('aimWord.6'));
    const featWait = (b, u) => {
        const why = B.featBlock(b, u);
        if (why === 'no-target' && u.feat.kind === 'drive') return txt('featWait.1');
        return why === 'early' ? txt('featWait.2', josa(U.playerUnits, '이', '가'), b.fortBlows, u.feat.after) : FEAT_WAIT[why];
    };
    // What a feat does in a line, from its kind and its numbers: beside
    // its name wherever the name shows.
    const FEAT_BRIEF = {
        strike: f => txt('strike.1', f.plus),
        barrage: f => txt('barrage.1', f.plus),
        sortie: f => txt('sortie.1', f.dmg),
        assault: f => txt('assault.1', f.plus),
        muster: f => txt('muster.1', f.unit.name),
        // 「돌파」 where the scenario has the word (its glossary), the plain words where it has not.
        ride: f => txt('ride.1', f.mv, (D.glossary || []).some(g => g.term === '돌파') ? txt('ride.2') : txt('ride.3')),
        ferry: f => txt('ferry.1', f.mv),
        order: f => txt('order.1', f.plus),
        brace: f => txt('brace.1', f.def),
        drive: f => txt('drive.1', f.cost || 1),
        again: () => txt('again.1'),
        hug: () => txt('hug.1'),
        ambush: f => txt('ambush.1', f.plus),
        regroup: f => txt('regroup.1', f.mv),
        twin: f => txt('twin.1', f.blows || 2, f.plus),
        rally: f => txt('rally.1', f.reach || 2, f.heal),
        raid: f => txt('raid.1', f.mv, (D.glossary || []).some(g => g.term === '돌파') ? txt('raid.2') : txt('raid.3'), f.flank),
        charge: f => txt('charge.1', f.plus),
        close: f => txt('close.1', f.plus),
        prep: f => txt('prep.1', f.dmg),
        creep: f => txt('creep.1', f.reach || 2),
        spoil: f => txt('spoil.1', f.reach, f.dmg),
        direct: f => txt('direct.1', f.plus),
        rout: f => txt('rout.1', f.plus),
        trail: () => txt('trail.1'),
        parley: f => txt('parley.1', f.ring),
    };
    const featBrief = f => (FEAT_BRIEF[f.kind] ? FEAT_BRIEF[f.kind](f) : '');
    // A feat still to use, as its button. The first press arms it and the
    // board shows what it would do; it is used on the board (aimWord), never
    // by a button of its own (2026-12-03, the owner: neither pressing the
    // star twice nor a separate 「쓴다」 read as the way). Armed, the star
    // sits pressed in (pressed again, it lets go) with what to press and a
    // plain 「취소」. One that waits is a dashed button that says why.
    function featPill(b, u, key) {
        if (!featLeft(b, u) || battleEnded) return null;
        const f = u.feat;
        // One that waits: pressed, it says why (and pressed again, hides it). Not said until asked (2026-12-02, the owner).
        if (B.featBlock(b, u)) {
            return el('button', {
                type: 'button', class: 'cw-feat-pill is-blocked', 'data-key': key, 'aria-disabled': 'true', 'aria-expanded': String(featWhy === u.id),
                onclick: () => { featWhy = featWhy === u.id ? null : u.id; renderBattle(); if (featWhy) announce(`${f.name}: ${featWait(b, u)}`); },
            }, `★ ${f.name}`);
        }
        const on = featArmed === u.id;
        const letGo = () => { featArmed = null; renderBattle(); focusSelected(); announce(txt('letGo.1', f.name)); };
        const pill = el('button', {
            type: 'button', class: 'cw-feat-pill is-ready' + (on ? ' is-on' : ''), 'data-key': key, 'aria-pressed': String(on),
            'aria-label': on ? txt('pill.1', f.name) : `${f.name}: ${featBrief(f)}`,
            onclick: () => {
                if (on) { letGo(); return; }
                featArmed = u.id; S.play('aim'); renderBattle();
                // The keyboard goes to the unit on the board (Enter there uses a feat that takes no target; Tab reaches the tiles and targets).
                focusSelected();
                announce(txt('onclick.15', f.name, featBrief(f), aimWord(u)));
            },
        }, `★ ${f.name}`);
        if (!on) return pill;
        return [pill, el('span', { class: 'cw-feat-aim' }, aimWord(u)),
            el('button', { type: 'button', class: 'cw-feat-cancel', 'data-key': `feat-cancel-${key}`, title: 'Esc', onclick: letGo }, txt('featPill.1'))];
    }

    // The star's card on the board: the feat's name, what it does, whether
    // it can be used now. Pressed, it stays until the board is drawn again
    // or it is pressed; pointed at with a mouse, while the pointer rests.
    let featPeek = null;
    function hideFeatPeek() {
        featPeek = null;
        for (const n of document.querySelectorAll('#cwBattle .cw-feat-peek')) n.remove();
    }
    function showFeatPeek(b, u, stay) {
        const wrap = document.querySelector('#cwBattle .cw-grid-scroll');
        const board = wrap && wrap.querySelector('.cw-grid');
        if (!board) return;
        hideFeatPeek();
        if (stay) featPeek = u.id;
        const why = B.featBlock(b, u);
        const card = el('div', { class: 'cw-feat-peek' + (why ? ' is-waiting' : ''), role: 'status', onclick: hideFeatPeek },
            el('strong', {}, `★ ${u.feat.name}`), el('span', {}, featBrief(u.feat)), el('small', {}, why ? featWait(b, u) : txt('card.2')));
        wrap.append(card);
        // The board's place in the scrolled frame (an svg has no offsetLeft).
        const box = board.getBoundingClientRect(), frame = wrap.getBoundingClientRect();
        const scale = box.width / (b.def.map[0].length * CELL);
        const bx = box.left - frame.left + wrap.scrollLeft, by = box.top - frame.top + wrap.scrollTop;
        const left = bx + (u.c + 0.5) * CELL * scale - card.offsetWidth / 2;
        card.style.left = `${Math.max(wrap.scrollLeft + 4, Math.min(left, wrap.scrollLeft + wrap.clientWidth - card.offsetWidth - 4))}px`;
        const below = by + (u.r + 1) * CELL * scale + 4;
        card.style.top = `${below + card.offsetHeight <= by + box.height ? below : Math.max(4, by + u.r * CELL * scale - card.offsetHeight - 4)}px`;
    }

    // The feat is its button and 「설명」, which opens the text until
    // another unit is picked.
    let featSeen = { b: null, now: null, open: new Set() };
    function featInfo(b, u) {
        if (!u.feat) return null;
        if (featSeen.b !== b) featSeen = { b, now: null, open: new Set() };
        if (featSeen.now !== u.id) { featSeen.now = u.id; featSeen.open.delete(u.id); }
        const full = featSeen.open.has(u.id);
        const f = u.feat;
        const why = B.featBlock(b, u);
        const wait = featWait(b, u);
        // The name is the button, inline; a strike names its targets after
        // the sentence, each a chip with the blow it would strike.
        const ready = !why && !battleEnded;
        const aimed = B.featAimed(u);
        // An aimed feat (a blow) is switched on and off; while on, its
        // targets are picked on the board. Any other is used at a press.
        const on = featArmed === u.id;
        // A feat already used keeps its name as a button that says so when pressed, like any that waits.
        const name = featPill(b, u, 'feat') || (battleEnded ? el('span', { class: 'cw-feat-pill' }, `★ ${f.name}`) : el('button', {
            type: 'button', class: 'cw-feat-pill is-blocked', 'aria-disabled': 'true', 'aria-expanded': String(featWhy === u.id),
            onclick: () => { featWhy = featWhy === u.id ? null : u.id; renderBattle(); if (featWhy) announce(`${f.name}: ${wait}`); },
        }, `★ ${f.name}`));
        const brief = el('span', { class: 'cw-feat-brief' }, featBrief(f));
        const aims = !ready || on ? [] : [txt('aims.1', aimed ? txt('aims.2') : txt('aims.3'), aimWord(u))];
        // Why it waits shows without opening the text.
        const waits = !ready && wait && !battleEnded && featWhy === u.id ? el('p', { class: 'cw-note cw-feat-wait' }, wait) : null;
        // The whole block opens and folds at a press (its use button and
        // 「역사에서는」 do their own); 「설명」 and 「접기」 show the way.
        const toggle = e => {
            if (e.target.closest('button:not(.cw-feat-more), summary, details > p, a')) return;
            if (full) featSeen.open.delete(u.id); else featSeen.open.add(u.id);
            renderBattle();
        };
        const fold = el('button', { type: 'button', class: 'cw-feat-more', 'aria-expanded': String(full) }, full ? txt('fold.7') : txt('fold.8'));
        const cls = 'cw-feat' + (full ? '' : ' is-brief') + (b.feats[f.id] ? ' is-used' : '');
        if (!full) return el('div', { class: cls, onclick: toggle }, el('p', { class: 'cw-feat-head' }, el('strong', {}, txt('featInfo.1')), name, brief, fold), waits);
        return el('div', { class: cls, onclick: toggle },
            el('p', { class: 'cw-feat-head' }, el('strong', {}, txt('featInfo.2')), name, brief, fold),
            waits,
            el('p', {}, f.text, ...aims),
            f.history ? el('details', {}, el('summary', {}, txt('featInfo.3')), el('p', {}, f.history)) : null);
    }

    function focusSelected() {
        const node = $('cwBattle').querySelector('.cw-unit.is-selected');
        if (!node) return;
        node.focus(PHONE.matches ? { preventScroll: true } : undefined);
        // Picked off the board's view (「다음 부대」, a take-back): the board slides to it.
        const wrap = $('cwBattle').querySelector('.cw-grid-scroll');
        const u = selected && B.byId(s.battle, selected);
        if (!wrap || !u) return;
        const [x, y] = cellPx(wrap, u.r, u.c);
        const pad = CELL / 2;
        if (x < wrap.scrollLeft + pad || x > wrap.scrollLeft + wrap.clientWidth - pad || y < wrap.scrollTop + pad || y > wrap.scrollTop + wrap.clientHeight - pad) frameCells([[u.r, u.c]], true);
    }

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
        const b = s.battle;
        const u = selected && B.byId(b, selected);
        endArmed = false;
        if (!u || (u.acted && !B.canMove(b, u)) || u.hp <= 0) selected = null;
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
        const r = s.battles[b.def.id];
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
        if (s.phase === 'battle' && !upNext) return false;
        selected = null;
        inspected = null;
        battleEnded = true;
        verdictAt = null;
        if (S.has) S.play(s.battle.result === 'won' ? 'won' : 'lost', Math.max(0, soundUntil - performance.now()) + 300);
        keepBest(s.battle);
        render();
        // The verdict shows on the board: bring it into view (a phone was scrolled to the actions).
        window.requestAnimationFrame(() => { const w = document.querySelector('#cwBattle .cw-grid-scroll'); if (w && !$('cwBattle').hidden) w.scrollIntoView({ block: PHONE.matches ? 'center' : 'nearest' }); });
        announce(`${s.battle.def.title}: ${s.battle.result === 'won' ? txt('battleOver.1') : txt('battleOver.2')}. ` + (gainOf(s.battle) ? `${gainOf(s.battle).title}: ${gainOf(s.battle).lines.join(', ')}. ` : '') + eventLines(s.battle).join(' '));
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
        if (left > 0) window.setTimeout(() => { if (battleEnded) renderBattle(); }, left + 30);
        const final = s.phase === 'done';
        const said = el('p', {}, el('strong', {}, foughtText({ result: b.result, turns: b.turn, held: b.held })), b.result === 'won' ? null : ` · ${lostWhy(b)}`);
        if (left > 0) return el('div', { class: 'cw-battle-actions cw-battle-close' }, said);
        const share = el('button', { type: 'button', 'data-key': 'share', onclick: () => shareBattle(b) }, txt('share.1'));
        // A battle played alone ends here: again, another, the whole war.
        // (A prelude won goes on to the season's battle it leads to, as in the war: the two are one fight. 「다시 하기」 there starts from the prelude.)
        const on = battleOnly && upNext && b.result === 'won';
        if (battleOnly) return el('div', { class: 'cw-battle-actions cw-battle-close' }, said,
            on ? el('button', { type: 'button', class: 'cw-primary', 'data-key': 'leave', onclick: leaveBattle }, `${upNext.def.title} →`) : null,
            el('button', { type: 'button', class: b.result === 'won' ? '' : 'cw-primary', 'data-key': 'again', onclick: () => { const again = G.rehearse(battleOnly); battleReport.begin(again); startGame(again, true); announce(txt('onclick.16', b.def.title)); } }, txt('battleClose.1')),
            el('a', { class: 'cw-close-link', href: `/games/${D.id}/#cwBattlePick` }, txt('battleClose.2')),
            el('a', { class: b.result === 'won' && !on ? 'cw-close-link cw-primary' : 'cw-close-link', href: `/games/${D.id}/` }, txt('battleClose.3')),
            share);
        return el('div', { class: 'cw-battle-actions cw-battle-close' }, said,
            el('button', { type: 'button', class: 'cw-primary', 'data-key': 'leave', onclick: leaveBattle }, upNext ? `${upNext.def.title} →` : final ? txt('battleClose.4') : txt('battleClose.5')),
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
        battleEnded = false;
        // A prelude's verdict read: the season's own battle, already opened.
        if (upNext) {
            s.battle = upNext;
            upNext = null;
            S.play('battle');
            render();
            $('cwBattle').scrollIntoView({ block: 'start' });
            announce(s.battle.def.title);
            return;
        }
        if (s.phase === 'done') {
            if (s.outcome.kind === 'won') S.play('end.won');
            render();
            $('cwOutcome').scrollIntoView({ block: 'start' });
            announce(s.outcome.title);
            return;
        }
        unveil();
        announce(txt('leaveBattle.1', G.turnData(s).date));
    }

    // A unit that has moved with no one in reach and no feat to use halts
    // at once; taking back its move takes the halt back with it.
    function autoHalt(u) {
        const b = s.battle;
        if (s.phase !== 'battle' || b.result || !u || u.hp <= 0 || u.acted || !u.moved || B.targets(b, u).length) return false;
        if (featLeft(b, u) && !B.featBlock(b, u)) return false;
        return act('b:wait', u.id, 'auto');
    }

    // The order cancelled: the last one this turn, back to the turn's start.
    // The state is the log replayed, so the events left on it are old: they
    // show without playing again. The unit whose order it was is picked.
    function takeBackOrder() {
        let back = canBack() ? G.takeBack(s) : null;
        if (!back) return false;
        // A march's feat and its move went in one press: they come back together.
        if (marchPair(back.state.log, back.order)) back = G.takeBack(back.state) || back;
        const prior = bVoice;
        s = back.state;
        save();
        for (const e of s.battle.events) fallAt.set(e, -1e9);
        if (prior.b) bVoice = Object.assign({}, prior, { b: s.battle });
        const u = B.byId(s.battle, back.order[1]);
        selected = u && B.isPlayer(s.battle, u) && u.hp > 0 && (!u.acted || B.canMove(s.battle, u)) ? u.id : null;
        inspected = null;
        endArmed = false;
        renderBattle();
        focusSelected();
        announce(txt('takeBackOrder.1', u ? u.name + txt('takeBackOrder.2') : '', ORDER_WORDS[back.order[0]] || txt('takeBackOrder.3')));
        return true;
    }
    const ORDER_WORDS = { 'b:move': txt('ORDER_WORDS.1'), 'b:attack': txt('ORDER_WORDS.2'), 'b:wait': txt('ORDER_WORDS.3'), 'b:feat': txt('ORDER_WORDS.4'), 'b:undo': txt('ORDER_WORDS.5'), 'b:cover': txt('ORDER_WORDS.6'), 'b:sortie': txt('ORDER_WORDS.7') };
    // The order a take-back would undo (a halt the screen gave on its own goes with its move).
    function lastOrder() {
        const log = s.log;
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
        const u = s.battle && B.byId(s.battle, order[1]);
        return Boolean(u && featMarches(u));
    }

    // Right click or Esc: a unit the player picked that has not just acted
    // is let go; otherwise (none picked) the last order is taken back.
    function cancel() {
        // An armed feat is let go first: nothing was spent.
        if (featArmed) { featArmed = null; renderBattle(); focusSelected(); return; }
        if (wingArmed) { wingArmed = null; renderBattle(); return; }
        const last = s.log[s.log.length - 1];
        const own = selected && last && last[1] === selected;
        if ((selected || inspected) && !own) { selected = null; inspected = null; endArmed = false; renderBattle(); return; }
        takeBackOrder();
    }

    // With units still to act, or the post left open, the first press only
    // arms the button.
    // A unit with something left to do this turn: it can still move, or an
    // enemy stands in its reach. A unit that moved and has no one to strike
    // is done; a feat unused is not a thing left undone (it waits its turn).
    const hasWork = (b, u) => B.isPlayer(b, u) && u.hp > 0 && !u.acted && (B.canMove(b, u) || B.targets(b, u).length > 0);

    function endTurn() {
        if (skipReplay()) return;
        const ready = s.battle.units.some(u => hasWork(s.battle, u));
        const open = postOpen(s.battle);
        if ((ready || open) && !endArmed) {
            endArmed = true;
            renderBattle();
            notice(open ? txt('endTurn.1', josa(open.name, '이', '가'), josa(foeName(), '이', '가')) : txt('endTurn.2'));
            return;
        }
        endArmed = false;
        // The warning that armed the press is answered: off the screen.
        window.clearTimeout(noticeTimer);
        if ($('cwNotice')) $('cwNotice').hidden = true;
        const fought = s.battle;
        const snap = new Map(fought.units.map(u => [u.id, { r: u.r, c: u.c, hp: u.hp }]));
        if (!act('b:end')) return;
        selected = null;
        inspected = null;
        if (s.phase !== 'battle' || upNext) soundAll(fought);
        if (battleOver()) return;
        if (s.battle === fought) startReplay(fought, snap);
        if (!replay) soundAll(fought);
        renderBattle();
        announce(txt('endTurn.3', s.battle.turn) + eventLines(s.battle).join(' '));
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
        campTab = 'ops';
        tabTurn = state.turn;
        report.retried();
        save();
        render();
        announce(txt('retrySeason.1', G.turnData(state).date));
    }

    function renderOutcome() {
        const o = s.outcome;
        const endGlossed = new Set();
        const items = [el('p', { class: 'games-kicker' }, (D.scoring[o.kind] && D.scoring[o.kind].kicker) || (o.kind === 'won' ? txt('items.11') : o.stars ? txt('items.12') : txt('items.13'))), el('h2', { id: 'cwOutcomeTitle' }, o.title), el('p', {}, o.text)];
        if (o.stars) {
            items.push(el('ul', { class: 'cw-stars' }, ...o.stars.map(st => el('li', { class: st.got ? 'is-got' : '' }, (st.got ? '★ ' : '☆ ') + st.label))));
            items.push(el('p', {}, txt('renderOutcome.1', signed(o.diff))));
            if (U.medal) items.push(el('p', { class: 'cw-medal-tally' }, medalIcon(), txt('renderOutcome.2', U.medal.name, s.records.filter(medalOf).length), el('small', {}, txt('renderOutcome.3', s.records.length, U.medal.rule))));
            if (o.kind === 'won' || o.kind === 'stalled') items.push(el('div', { class: 'cw-history' }, el('p', { class: 'games-kicker' }, txt('renderOutcome.4')), el('p', {}, ...glossed(s.battle.def.history, endGlossed))));
            if (D.epilogue.scene) items.push(el('div', { class: 'cw-scene cw-epilogue-scene' }, figure(D.epilogue.scene.picture, 'cw-scene-photo'), D.epilogue.scene.witness ? witness(D.epilogue.scene.witness, endGlossed) : null));
            items.push(el('div', { class: 'cw-history' }, el('p', { class: 'games-kicker' }, D.epilogue.title),
                el('p', {}, ...glossed(D.epilogue.texts.find(x => G.when(s, x.when)).text, endGlossed)),
                el('p', { class: 'cw-links' }, ...D.epilogue.links.map(link))));
        }
        // A war lost on the way offers its battle or its season again,
        // right under the verdict; a new war is begun from the game's
        // opening screen, where the ending leads back to.
        const actions = [];
        if (G.canRetryBattle(s)) actions.push(el('button', { type: 'button', class: 'cw-primary', 'data-key': 'retry', onclick: () => retryBattle(s) }, txt('renderOutcome.5', s.battle.def.title)));
        const replan = G.canRetrySeason(s);
        if (replan) actions.push(el('button', { type: 'button', class: G.canRetryBattle(s) ? '' : 'cw-primary', 'data-key': 'replan', onclick: () => retrySeason(s) }, txt('renderOutcome.6', D.turns[s.turn].date)));
        actions.push(el('button', { type: 'button', class: G.canRetryBattle(s) || replan ? '' : 'cw-primary', 'data-key': 'menu', onclick: () => { location.href = `/games/${D.id}/`; } }, txt('renderOutcome.7')));
        if (replan) items.push(el('p', { class: 'cw-note' }, txt('renderOutcome.8', U.unit)));
        if (!o.stars) items.push(el('div', { class: 'cw-outcome-actions' }, ...actions));
        items.push(...retrospect());
        if (o.stars) items.push(...actions);
        $('cwOutcome').replaceChildren(...items);
    }

    // The war looked back on: each season's lines against history (opening
    // on its fronts), the forks taken and left, the battles, and how the
    // countryside, the workers and the party held up.
    function retrospect() {
        if (!s.records.length) return [];
        const vs = r => Object.values(r.fronts).reduce((a, f) => a + f.after - f.history, 0);
        const most = Math.max(1, ...s.records.map(r => Math.abs(vs(r))));
        const seasons = el('ol', { class: 'cw-seasons' }, ...s.records.map(r => {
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
            el('tbody', {}, ...s.records.flatMap(r => {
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
        const battles = Object.values(D.battles).filter(def => s.battles[def.id]).map(def => {
            const r = s.battles[def.id];
            const turned = r.turned.map(id => def.lines[id].name);
            const merits = meritsOf(def, null, r);
            return el('li', {}, merits.length ? el('span', { class: 'cw-merit-stars', title: merits.map(m => `${m.got ? '★' : '☆'} ${m.label}`).join(' · ') }, meritStars(merits), ' ') : null,
                el('strong', {}, def.title), ' · ', foughtText(r),
                turned.length ? txt('battles.1', turned.join(', ')) : '', battleFeats(def, r));
        });
        const support = U.hud
            .map(h => supportChart(h.label, [D.economy.stats[h.stat].start].concat(s.records.map(r => r.stats[h.stat])), h.chart, h.chartNote));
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
            dot.append(svg('title', {}, `${i ? D.turns[s.records[i - 1].turn].date + txt('supportChart.1') : txt('supportChart.2')}: ${v}`));
            node.append(dot);
        });
        node.append(svg('text', { x: L, y: H - 4, class: 'cw-spark-axis' }, '1918'));
        node.append(svg('text', { x: W - R, y: H - 4, 'text-anchor': 'end', class: 'cw-spark-axis' }, D.turns[s.records[values.length - 2].turn].date.slice(0, 5)));
        const last = values[values.length - 1];
        return el('figure', {}, el('figcaption', {}, label, ' ', el('strong', {}, String(last)), mark !== null ? el('small', {}, ` · ${note || txt('supportChart.3', mark)}`) : null), node);
    }

    // Battle keys: N picks the next unit to act, E ends the turn, Esc lets
    // the picked unit go or takes the last order back.
    document.addEventListener('keydown', e => {
        if (!s || s.phase !== 'battle' || battleEnded || $('cwBattle').hidden || e.altKey || e.ctrlKey || e.metaKey || (help && help.open)) return;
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
    $('cwBattle').addEventListener('click', e => { if (replay) { e.stopPropagation(); e.preventDefault(); skipReplay(); } }, true);
    // A press on the board (through a bubble too, which lets it pass) ends the lines being said: the player has moved on.
    $('cwBattle').addEventListener('click', e => {
        if (replay || !s || !s.battle || !e.target.closest('.cw-grid') || bVoice.b !== s.battle || bVoice.i >= bVoice.queue.length) return;
        bVoice.i = bVoice.queue.length; bVoice.until = null;
        const layer = document.querySelector('#cwBattle .cw-voices');
        if (layer) layer.replaceChildren();
    }, true);
    document.addEventListener('keydown', e => { if (replay && !(help && help.open) && !e.metaKey && !e.ctrlKey && e.key !== 'Tab') { e.stopPropagation(); e.preventDefault(); skipReplay(); } }, true);
    $('cwBattle').addEventListener('contextmenu', e => {
        if (!s || s.phase !== 'battle' || battleEnded || !e.target.closest('.cw-grid-scroll')) return;
        e.preventDefault();
        if (lastPointer !== 'touch') cancel();
    });

    $('cwSettle').addEventListener('click', () => {
        const missing = missingSteps();
        if (missing.length) {
            const text = txt('text.14', missing.map(([label]) => label).join(txt('text.15')));
            go(missing[0][1]);
            $('cwCommand').prepend(el('p', { class: 'cw-settle-alert', role: 'alert' }, text));
            // The red line says it: the grey note by the button would say it again.
            $('cwCommandNote').textContent = '';
            return;
        }
        // A plan that loses the war asks once more (the battle's turn end does the same).
        if (outlook().doom && doomArmed !== planKey()) {
            doomArmed = planKey();
            picked = outlook().doom;
            render();
            go('cwFronts');
            return;
        }
        doomArmed = null;
        const t = G.turnData(s);
        if (!act('settle')) return;
        if (s.phase === 'battle' && !s.battle.def.final) {
            S.play('battle', 350);
            render();
            $('cwBattle').scrollIntoView({ block: 'start' });
            announce(s.battle.def.title);
            return;
        }
        if (s.phase === 'done') {
            // The war ended at the table, with no battle's verdict before it.
            S.play(s.outcome.kind === 'won' ? 'end.won' : 'end.lost', 350);
            render();
            $('cwOutcome').scrollIntoView({ block: 'start' });
            announce(s.outcome.title);
            return;
        }
        unveil();
        announce(txt('top.7', t.date));
    });
    $('cwHistoryToggle').addEventListener('click', () => { historyMap = !historyMap; renderControlPhase(); });

    initSetup();
    // The page came with a loading placeholder in place of the intro (the
    // war's .ejs): now the save is read, the intro shows only when no game
    // opened (a save's 이어하기 already on it), never before.
    if ($('cwLoading')) $('cwLoading').remove();
    if (!s) $('cwSetup').hidden = false;
    showBest();
})();
