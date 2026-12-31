/* Screen of the war games (first: 「붉은 전선 1918–1920」): campaign HUD, the
   strategic map's own layer over the server-rendered basemap, front orders,
   advisor cards, the season's dilemma, the review against history, the
   battle grid and the outcome. The page names its scenario
   (#cwPlay[data-scenario], registered in window.WarScenarios); the rules are
   war/engine.js and war/battle.js, the scenario's words for its things are
   its ui section. */
(function () {
    'use strict';
    // What the screen's parts share (war/ui/screen/*.js, loaded after this file in the order of
    // views/public/war/scripts.ejs): the state that more than one part reads or writes is kept on it
    // (ui.s the game, ui.selected the unit in hand…); each part takes from it what earlier parts made
    // and puts on it what the others use. A part calls a later part's function as ui.name(…).
    const ui = {};
    window.WarScreen = ui;
    Object.assign(ui, { person, factionChip, figure, witness, speaker, glossed, announce, notice, markTab, toTop, save, act, soundAll, startGame,
        holdMotion, initSetup, render, unveil, stepTo, foeAs, renderVoice, bubble });

    // The screen's words are data (data/war/text.json through /games/war-text.js,
    // services/war-text.js): txt(key, …values) is the text of key with {0}, {1}…
    // filled in. No Korean is written here but josa's particles and the few
    // names looked up in a scenario (tests/unit/war-text.js).
    // (An English text's "1 divisions" is read in the singular: dom.js counted.)
    const txt = (say => (...asked) => window.WarDom.counted(say(...asked)))(window.WarWords.of(window.WarText || {}));
    ui.txt = txt;
    const D = window.WarScenarios[document.getElementById('cwPlay').dataset.scenario];
    ui.D = D;
    const G = window.WarEngine.create(D);
    ui.G = G;
    const B = window.WarBattle;
    ui.B = B;
    const A = window.WarArt.create(D);
    ui.A = A;
    const U = D.ui;
    ui.U = U;
    // The scenario's sounds (ui.sounds, war/ui/sound.js); silent without them.
    const S = window.WarSound.create(U.sounds);
    ui.S = S;
    // The scenario's palette (ui.theme, war.css .cw-theme-*): the enemy's
    // colours on the board and on the history map.
    if (U.theme) document.querySelector('.cw-shell').classList.add('cw-theme-' + U.theme);
    // The plain words for the bar's two numbers and a division's share (ui.words).
    const W = Object.assign({ strength: txt('W.1'), pressure: txt('W.2'), perDivision: txt('W.3', U.unit) }, U.words);
    ui.W = W;
    const KEY = U.save;
    ui.KEY = KEY;
    const { el, svg, link, picture, signed, josa, listLead, objectThen, ownerless, counted, tally, textWidth, sentences, NEW_TAB } = window.WarDom;
    Object.assign(ui, { el, svg, link, picture, signed, josa, listLead, objectThen, ownerless, counted, tally, textWidth, sentences, NEW_TAB });
    const { CELL, star, starIcon, planeGlyph, unitPicture, MAP_MARKS, markOf } = window.WarGlyphs;
    Object.assign(ui, { CELL, star, starIcon, planeGlyph, unitPicture, MAP_MARKS, markOf });
    const FED = D.economy.food.fed;      // a starving division's share of its strength
    ui.FED = FED;
    const $ = id => document.getElementById(id);
    ui.$ = $;

    ui.s = null;
    ui.reviewSeen = false;         // the review before the battle was read
    ui.historyMap = false;         // the map shows history's control layer
    ui.selected = null;            // battle: the selected Red unit id
    ui.inspected = null;           // battle: the White unit whose reach is shown
    ui.tilePicked = null;          // battle: the tile whose ground is shown ({ r, c }), with no unit picked
    ui.supplyShown = false;
    ui.lessonParts = { own: false, basics: false }; // battle: which lessons that board shows (its own, the basics)
    const lessonAck = new Set();    // battle: the lesson's steps the player has answered        // battle: the supply roads drawn bold with the tiles that shut them (screen state)
    ui.lessonAck = lessonAck;
    ui.wingArmed = null;           // battle: the air wing picked (def.wings; screen state)
    ui.foeWingSeen = null;         // battle: the enemy's wing whose card is open (b.foeWings; screen state)
    ui.featWhy = null;             // battle: the unit whose waiting feat was pressed, so the reason shows (screen state)
    ui.featArmed = null;           // battle: the unit whose feat is armed (screen state; an aimed one waits for its target, any other for a second press)
    ui.endArmed = false;           // battle: 「턴 종료」 pressed once with units still to act
    ui.picked = null;              // plan: the front whose card is open
    const NARROW = window.matchMedia('(max-width: 900px)');
    ui.NARROW = NARROW;
    // A phone reads a season and a battle in tabs: the screen's parts are
    // marked data-pane, the box carries the open one as data-tab (war.css
    // hides the rest there); a wider screen shows them all.
    const PHONE = window.matchMedia('(max-width: 720px)');
    ui.PHONE = PHONE;
    // A season is read in steps at every width: its scene, its decisions,
    // its operations (a phone splits the cards off them).
    let peek = false;               // the dev preview's ?at= (peekAt): nothing saved
    ui.campTab = 'scene';          // plan: 장면 · 결정 · 작전 · 카드
    ui.tabTurn = null;             // the season the tab was set in (a new one opens on 상황)
    ui.battleTab = 'field';        // battle: 전장 · 상황 (status)
    // The map's entrance: the attackers march in when a season opens, and
    // in its review the beaten are trampled and the winners surge on. It
    // plays once per season and phase, from when the map is first seen;
    // a re-render inside it carries on where it was (--since).
    const MOTION_MS = 3200;
    ui.MOTION_MS = MOTION_MS;
    ui.motion = { key: null, at: null };
    // A season just sent opens on the map alone, its result playing; the
    // review comes after a press once it has played (unveilTimer polls).
    let unveiling = false;
    let unveilTimer = null;
    // Battle: when each fall or attack event was first drawn, so a unit's
    // breaking or lunge plays once however often the board is redrawn.
    const fallAt = new WeakMap();
    ui.fallAt = fallAt;
    // A battle just ended stays on its board, its last blows and falls
    // playing, until a press moves on (battleOver, leaveBattle).
    ui.battleEnded = false;
    // When the ended battle's verdict first showed on its board, so the
    // stamp plays once however often the board is redrawn.
    ui.verdictAt = null;
    // A season's prelude just ended (Kuban before Kursk): the engine has
    // already opened the season's own battle, kept here while the ended
    // board stays as s.battle for its verdict (act, leaveBattle).
    ui.upNext = null;
    // The log's length when that battle opened: the prelude's last order
    // is not the new board's to take back.
    let backFloor = 0;
    const canBack = () => G.canTakeBack(ui.s) && ui.s.log.length > backFloor;
    ui.canBack = canBack;
    const FALL_MS = 1300;
    ui.FALL_MS = FALL_MS;
    const LUNGE_MS = 600;
    ui.LUNGE_MS = LUNGE_MS;
    // The player's own blow stays drawn this long, then the board is drawn
    // again without it; the White turn's blows stay until the next order.
    const BLOW_MS = 1500;
    ui.BLOW_MS = BLOW_MS;
    // A blow lands when the lunge is furthest out (HIT_AT into it): the struck unit flinches and
    // flashes and a burst opens where it landed, all over by HIT_MS.
    const HIT_AT = 200, HIT_MS = 760;
    Object.assign(ui, { HIT_AT, HIT_MS });
    const stillMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    ui.stillMotion = stillMotion;
    // The air war flown over the board (war/ui/air.js); airTimer draws the
    // board again once its planes have gone.
    const AIR = window.WarAir.create({ fallAt, still: stillMotion, badge: (...args) => ui.badge(...args) });
    ui.AIR = AIR;
    // A raid's sound has its bang when the bombs burst on the board.
    const airPeaks = () => (stillMotion() ? null : { air: window.WarAir.HIT });
    ui.airPeaks = airPeaks;
    const mapEl = $('cwMap');
    ui.mapEl = mapEl;
    const points = JSON.parse(mapEl.dataset.points);
    ui.points = points;
    const phases = JSON.parse(mapEl.dataset.phases || '[]');
    ui.phases = phases;
    // The resources left this season ride in the page's crumb bar, which
    // pins to the top while a season is being planned.
    const crumb = document.querySelector('.games-crumb');
    ui.crumb = crumb;
    // On a phone the country's gauges ride in it too, as its second row
    // (the HUD box below then gives way).
    const crumbStatus = document.createElement('div');
    crumbStatus.className = 'cw-crumb-status';
    crumb.appendChild(crumbStatus);
    // Whether the bar is pinned now: while a season is planned and through a battle (war.css).
    const crumbPinned = () => getComputedStyle(crumb).position === 'sticky';
    ui.crumbPinned = crumbPinned;

    // ── Helpers ──



    const NO_CARD = new Set((document.getElementById('cwPlay').dataset.noCard || '').split(' ').filter(Boolean));
    function person(who) {
        const side = who && (D.portraits[who[1]] || {}).side;
        if (!who) return null;
        // No card on the site (the page's data-no-card, services/war-people.js): the name without a link.
        if (NO_CARD.has(who[1])) return el('span', { class: 'cw-person is-cardless' + (side ? ' is-' + side : '') }, picture(A.portrait(who[1])), who[0]);
        return el('a', Object.assign({ href: '/commulingo/people/' + who[1], class: 'cw-person' + (side ? ' is-' + side : '') }, NEW_TAB), picture(A.portrait(who[1])), who[0]);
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
        const at = ui.s ? ui.s.turn : 0;
        let out = null;
        for (const [turn, title] of r) if (D.turns.findIndex(t => t.id === turn) <= at) out = title;
        return out;
    }

    // A picture of the time (scenario pictures): the photo, poster or
    // painting with its caption and where it was found; an 800px copy for
    // phones when the scenario has one.
    // What the browser is told about a picture: the file, and the 800px
    // copy for phones when the scenario has one.
    function pictureSource(id, p) {
        const src = `${D.pictureDir}${id}-v1.webp`;
        const small = p.sm ? Math.round(p.poster ? p.w * 600 / p.h : Math.min(800, p.w)) : 0;
        return {
            src,
            srcset: small ? `${D.pictureDir}${id}-v1-sm.webp ${small}w, ${src} ${p.w}w` : null,
            sizes: small ? (p.poster ? '(max-width: 720px) 45vw, 260px' : '(max-width: 720px) 100vw, 760px') : null,
        };
    }
    function figure(id, cls) {
        const p = D.pictures && D.pictures[id];
        if (!p) return null;
        return el('figure', { class: 'cw-figure' + (p.poster ? ' is-poster' : '') + (cls ? ' ' + cls : '') },
            el('img', Object.assign({ width: p.w, height: p.h, alt: p.caption, decoding: 'async' }, pictureSource(id, p))),
            el('figcaption', {}, p.caption, ' · ', el('a', Object.assign({ href: p.credit[1] }, NEW_TAB), p.caption.includes(p.credit[0]) ? txt('figure.1') : p.credit[0])));
    }

    // The pictures of the screens that come next (this season's battle, the
    // next season's scene, the epilogue after the last) are fetched while
    // this one is read, so a reader who moves on quickly still sees them.
    // The same srcset and sizes as the figure, so the same file is fetched.
    const warmed = new Map();
    function warm(id) {
        const p = D.pictures && D.pictures[id];
        if (!p || warmed.has(id)) return;
        const source = pictureSource(id, p);
        const img = document.createElement('img');
        if (source.sizes) img.sizes = source.sizes;
        if (source.srcset) img.srcset = source.srcset;
        img.src = source.src;
        warmed.set(id, img);
    }
    function warmAhead() {
        if (!ui.s || !D.turns) return;
        const turn = D.turns[ui.s.turn];
        if (!turn) return;
        const next = D.turns[ui.s.turn + 1];
        const battle = turn.battle && D.battles ? D.battles[turn.battle] : null;
        [turn.scene, battle && battle.scene, next ? next.scene : D.epilogue && D.epilogue.scene].forEach(scene => {
            if (!scene) return;
            warm(scene.picture);
            if (scene.poster) warm(scene.poster);
        });
    }

    // One voice of the time in its own words, with where it was written.
    function witness(v, seen) {
        const name = v.who ? el('a', Object.assign({ href: '/commulingo/people/' + v.who[1] }, NEW_TAB), v.who[0]) : v.as;
        return el('blockquote', { class: 'cw-witness' },
            el('p', {}, ...sentences(v.text, s => glossed(s, seen || (seen = new Set())))),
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
    ui.noticeTimer = null;
    function notice(text) {
        announce(text);
        let bar = $('cwNotice');
        if (!bar) {
            bar = el('button', { type: 'button', id: 'cwNotice', class: 'cw-notice', 'aria-hidden': 'true', tabindex: '-1', onclick: () => { bar.hidden = true; } });
            document.body.append(bar);
        }
        bar.textContent = text;
        bar.hidden = false;
        window.clearTimeout(ui.noticeTimer);
        ui.noticeTimer = window.setTimeout(() => { bar.hidden = true; }, 3200);
    }

    function markTab(box, tab) {
        if (tab) box.dataset.tab = tab; else delete box.dataset.tab;
        box.querySelectorAll('.cw-tabs button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.tab === tab)));
    }

    // A tab opened with the screen scrolled past its top starts from the
    // top, under the crumb bar when that is pinned.
    function toTop(box) {
        const pin = crumbPinned() ? crumb.getBoundingClientRect().bottom : 0;
        const top = box.getBoundingClientRect().top;
        if (top < pin) window.scrollBy({ top: top - pin });
    }

    // One battle alone (engine rehearse): the war before it played as
    // history chose, nothing saved or reported. A battle's own page
    // (/games/<id>/battle/<battle>/, #cwPlay data-battle) is a visitor's way
    // in; ?battle=<id> the developer's, ?battle alone listing them all.
    const battleOnly = $('cwPlay').dataset.battle || null;
    ui.battleOnly = battleOnly;
    const practice = Boolean(battleOnly) || new URLSearchParams(location.search).has('battle');
    ui.practice = practice;

    // The play log goes to the server as the war moves on (war/ui/report.js).
    const report = practice ? { begin() {}, track() {}, leave() {}, retried() {} } : window.WarReport.create(D.id, KEY);
    ui.report = report;
    if (!practice) try { report.resume(localStorage.getItem(KEY)); } catch (_) { /* nothing kept */ }
    // A battle on its own page is reported on its own (war_battle_plays);
    // the developer's ?battle= is not.
    const battleReport = battleOnly ? window.WarReport.createBattle(D.id, battleOnly, G.serialize) : null;
    ui.battleReport = battleReport;
    window.addEventListener('pagehide', () => {
        if (!ui.s) return;
        if (battleReport) battleReport.leave(ui.s);
        else report.leave(ui.s, G.serialize(ui.s));
    });

    function save() {
        if (battleReport) battleReport.track(ui.s);
        if (practice || peek) return;
        const text = G.serialize(ui.s);
        try { localStorage.setItem(KEY, text); } catch (_) { /* play continues unsaved */ }
        report.track(ui.s, text);
    }

    function act(name, ...args) {
        const was = ui.s.battle;
        // (The rules keep a season's ended battle as s.battle through the next
        // season's plan: only a battle this very order ended is a prelude's board to stay on.)
        const live = Boolean(was) && !was.result;
        const ok = G.act(ui.s, name, ...args);
        if (ok) save();
        if (ok && live && was.result && ui.s.phase === 'battle' && ui.s.battle !== was) { ui.upNext = ui.s.battle; ui.s.battle = was; backFloor = ui.s.log.length; }
        if (ok) heard(name, args);
        if (ok && name.startsWith('b:') && name !== 'b:end' && ui.s.battle) for (const e of ui.s.battle.events) if (e.type === 'turned') notice(ui.turnedLine(ui.s.battle, e.line));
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
    ui.soundUntil = 0;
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
        const b = ui.s.battle;
        if (!b || !name.startsWith('b:') || name === 'b:undo' || name === 'b:wait') return;
        if (name === 'b:end') { S.play('turn'); ui.soundUntil = performance.now(); return; }
        ui.soundUntil = performance.now() + S.battle(b, name === 'b:move' ? [{ type: 'move', id: args[0] }, ...b.events] : b.events, { peaks: airPeaks() });
    }
    function soundAll(b) {
        if (S.has) ui.soundUntil = performance.now() + S.battle(b, b.events, { at: 250, peaks: airPeaks() });
    }



    // Labels moved off a crowded neighbour (the cities round Petrograd).
    const LABEL_AT = D.map.labelAt || {};
    ui.LABEL_AT = LABEL_AT;
    const { routeOf } = window.WarRail.create(points.lines);
    ui.routeOf = routeOf;
    const paintBasemap = window.WarBasemap.create(mapEl);
    ui.paintBasemap = paintBasemap;

    // The battle CSS paints the player's side with its red classes and the
    // enemy with its white ones (.cw-unit.is-red, .cw-blow.is-white…).
    const sideOf = (b, u) => (B.isPlayer(b, u) ? 'red' : 'white');
    ui.sideOf = sideOf;
    // A front against history: ▼ behind, ▲ ahead, nothing when even. Red
    // stays the Red Army's colour alone.
    const trendMark = d => d ? el('span', { class: 'cw-trend', title: txt('trendMark.1', Math.abs(d), d < 0 ? txt('trendMark.2') : txt('trendMark.3')) }, (d < 0 ? '▼' : '▲') + Math.abs(d)) : null;
    ui.trendMark = trendMark;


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
        const playing = ui.s && !(ui.s.phase === 'done' || (practice && ui.battleEnded));
        // Off the game (the setup or a finished game) the guards are spent at once: back leaves.
        if (!playing) { const d = guardDepth(); if (d > 0) history.go(-d - 1); return; }
        backCancel();
    });
    function backCancel() {
        if (ui.help && ui.help.open) { ui.help.close(); return; }
        if (ui.skipReplay()) return;
        if (ui.s.phase === 'battle' && !ui.battleEnded && !$('cwBattle').hidden) {
            if (ui.wingArmed || ui.foeWingSeen) { ui.wingArmed = null; ui.foeWingSeen = null; ui.renderBattle(); return; }
            if (ui.featArmed || ui.selected || ui.inspected || canBack()) { ui.cancel(); return; }
        }
        notice(txt('backCancel.1'));
    }
    // The way out: the crumb bar's button. A war is saved, so it leaves at
    // once; a battle on its own page is not, so the first press only arms it.
    let exitArmed = false;
    const exitButton = el('button', { type: 'button', class: 'cw-exit', hidden: true, onclick: () => {
        const unsaved = practice && !ui.battleEnded;
        if (unsaved && !exitArmed) {
            exitArmed = true;
            exitButton.textContent = txt('onclick.1');
            setTimeout(() => { exitArmed = false; exitButton.textContent = txt('onclick.2'); document.querySelectorAll('.cw-field-exit').forEach(b => { b.textContent = txt('onclick.3'); }); }, 3500);
            return;
        }
        location.href = '/games/';
    } }, txt('exitButton.1'));
    ui.exitButton = exitButton;
    // Sound on/off in the crumb bar, in every phase (2026-12-06, the owner:
    // the battle board's 「소리」 alone left the strategy screens without one).
    const soundIcon = on => {
        const node = svg('svg', { viewBox: '0 0 24 24', class: 'cw-sound-icon', 'aria-hidden': 'true' });
        const line = d => svg('path', { d, fill: 'none', stroke: 'currentColor', 'stroke-width': 2, 'stroke-linecap': 'round' });
        node.append(svg('path', { d: 'M3 9h4l5-4v14l-5-4H3z', fill: 'currentColor' }), line(on ? 'M15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11' : 'M15.5 9.5l5 5M20.5 9.5l-5 5'));
        return node;
    };
    const soundButton = el('button', { type: 'button', class: 'cw-sound', hidden: true, 'data-key': 'sound-bar', onclick: () => {
        S.toggle();
        paintSound();
    } });
    function paintSound() {
        const on = S.isOn();
        soundButton.setAttribute('aria-pressed', String(on));
        soundButton.setAttribute('aria-label', on ? txt('soundButton.1') : txt('soundButton.2'));
        soundButton.replaceChildren(soundIcon(on));
    }
    ui.paintSound = paintSound;
    paintSound();
    crumb.append(soundButton, exitButton);

    // Pushed on a press in the game: a browser skips an entry pushed without one.
    // On click, not pointerdown: a touch gives the page its activation only when the finger lifts.
    $('cwPlay').addEventListener('click', () => { if (ui.s) guardBack(); }, true);
    $('cwPlay').addEventListener('keydown', () => { if (ui.s) guardBack(); }, true);

    function startGame(state, seen) {
        ui.s = state;
        ui.reviewSeen = Boolean(seen);
        ui.battleEnded = false;
        ui.upNext = null;
        backFloor = 0;
        ui.selected = null;
        ui.inspected = null;
        $('cwSetup').hidden = true;
        $('cwPlay').hidden = false;
        exitButton.hidden = false;
        soundButton.hidden = !S.has;
        document.querySelector('.cw-shell').classList.add('is-playing');
        // The map's key starts folded (the 「범례」 button opens it).
        $('cwMapKey').open = false;
        render();
        $('cwPlay').scrollIntoView({ block: 'start' });
        holdMotion();
    }

    // The season's motion started with the map in view before the page
    // scrolled to the season's top; scrolled out of view, it waits for
    // the map (the attackers' entrance, then the voices).
    function holdMotion() {
        if (ui.motion.at === null || performance.now() - ui.motion.at > 500 || ui.mapSeen()) return;
        ui.motion.at = null;
        ui.renderMap();
        ui.awaitMap();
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
        } else if (saved && G.canRetryBattle(saved) && !ui.keptBack(saved)) {
            // A war lost in a battle: that battle again (the plan again when it had kept divisions back).
            $('cwContinue').hidden = false;
            $('cwContinue').textContent = txt('initSetup.2', saved.battle.def.title);
            $('cwContinue').onclick = ui.retryBattle.bind(null, saved);
        } else if (saved && G.canRetrySeason(saved)) {
            // A war lost by a season's plan: that plan again.
            $('cwContinue').hidden = false;
            $('cwContinue').textContent = txt('initSetup.3', D.turns[saved.turn].date);
            $('cwContinue').onclick = ui.retrySeason.bind(null, saved);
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
        if (q.get('tab')) { ui.campTab = q.get('tab'); ui.tabTurn = state.turn; }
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
        warmAhead();
        if (!key) return;
        const again = document.querySelector(`[data-key="${key}"]`);
        if (again && !again.disabled) again.focus({ preventScroll: true });
        else if (again) (again.closest('[tabindex]') || again.closest('article') || document.body).focus({ preventScroll: true });
    }

    function draw() {
        renderHud();
        // The final battle opens after the season's review; one fought
        // before the settlement opens straight away.
        const inBattle = ui.battleEnded || ui.s.phase === 'battle' && (ui.reviewSeen || !ui.s.battle.def.final);
        $('cwCampaign').hidden = inBattle || ui.s.phase === 'done';
        if (inBattle || ui.s.phase === 'done') document.documentElement.classList.remove('cw-deck-lock');
        $('cwBattle').hidden = !inBattle;
        $('cwOutcome').hidden = ui.s.phase !== 'done' || inBattle;
        if (inBattle) return ui.renderBattle();
        if (ui.s.phase === 'done') return ui.renderOutcome();
        const planning = ui.s.phase === 'plan';
        if (planning) unveiling = false;
        $('cwCampaign').classList.toggle('is-unveiling', unveiling);
        // (A newcomer's first season opens on its first decision, not on
        // the scene: three of five visitors who started a war left that
        // first screen without a choice, 2026-12-04. The scene is a tab away.)
        const firstSeason = coach.on && planning && ui.s.turn === G.calendar(ui.s)[0];
        if (planning && ui.tabTurn !== ui.s.turn) { ui.campTab = G.turnData(ui.s).scene && !firstSeason ? 'scene' : 'state'; ui.tabTurn = ui.s.turn; }
        $('cwPlay').classList.toggle('is-first-season', firstSeason);
        ui.campTab = ui.tabOf(ui.campTab);
        const turnedFrom = planning && shown.turn === ui.s.turn && shown.tab && shown.tab !== ui.campTab ? shown.tab : null;
        shown = { turn: ui.s.turn, tab: planning ? ui.campTab : null };
        markTab($('cwCampaign'), planning ? ui.campTab : null);
        if (turnedFrom) turned(turnedFrom, ui.campTab);
        $('cwTabs').querySelector('[data-tab="scene"]').hidden = !G.turnData(ui.s).scene;
        renderScene(planning);
        renderBrief();
        ui.renderMap();
        ui.renderFronts(planning);
        for (const id of ['cwCards', 'cwChoice', 'cwCommand']) $(id).hidden = !planning;
        $('cwIncident').hidden = !planning || !G.incidentsOf(ui.s).length;
        $('cwReview').hidden = planning || unveiling;
        renderUnveil();
        if (planning) { ui.renderCards(); ui.renderIncident(); ui.renderChoice(); ui.renderCommand(); } else ui.renderReview();
        renderCoach(planning);
        ui.fitDeck();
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
    // The legend opens from the map's heading (2026-12-06, the owner), its summary hidden.
    $('cwMapKeyToggle').addEventListener('click', () => { $('cwMapKey').open = !$('cwMapKey').open; });
    $('cwMapKey').addEventListener('toggle', () => $('cwMapKeyToggle').setAttribute('aria-expanded', String($('cwMapKey').open)));

    function coachSteps() {
        const battle = G.battleOf(ui.s);
        const settle = (G.nextBattleOf(ui.s) ? G.nextBattleOf(ui.s).settle : txt('settle.1')).replace(/\s*→$/, '');
        const decided = G.incidentsOf(ui.s).every(inc => G.responseOf(ui.s, inc)) && Boolean(ui.s.plan.choice);
        const front = $('cwFronts').querySelector('article.cw-front');
        return [
            { id: 'stats', ack: true, done: ui.campTab !== 'scene', at: G.turnData(ui.s).scene ? $('cwScene') : $('cwBrief'), text: txt('coachSteps.1', (U.coach && U.coach.stats) || txt('coachSteps.2', U.hud.map(h => h.label).join('·'), josa(U.hud[U.hud.length - 1].label, '이', '가')), U.unit, U.food) },
            { id: 'decide', done: decided, at: G.incidentsOf(ui.s).length && !G.incidentsOf(ui.s).every(inc => G.responseOf(ui.s, inc)) ? $('cwIncident') : $('cwChoice'), text: txt('coachSteps.3') },
            { id: 'fronts', done: G.allocated(ui.s) > 0, at: front, inside: true, text: txt('coachSteps.4', josa(U.unit, '을', '를'), W.strength, W.pressure, josa(W.strength, '이', '가'), W.pressure) },
            { id: 'cards', ack: true, done: ui.s.plan.cards.length > 0, at: $('cwCards'), text: txt('coachSteps.5') },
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
        const here = x => { const pane = x.at && x.at.closest('[data-pane]'); return !pane || ui.tabOf(pane.dataset.pane) === ui.campTab; };
        const step = open.find(here) || open[0];
        const i = steps.indexOf(step);
        if (!step || !step.at) return;
        // A step in another tab waits atop this one, with the way there.
        const pane = step.at.closest('[data-pane]');
        const away = pane && ui.tabOf(pane.dataset.pane) !== ui.campTab ? ui.tabOf(pane.dataset.pane) : null;
        // A phone keeps it to one line, opened by a press (the text then in full).
        const strip = PHONE.matches && coach.open !== step.id;
        const box = el('aside', { id: 'cwCoach', class: 'cw-coach' + (strip ? ' is-strip' : ''), 'aria-label': txt('box.1') },
            el('p', { class: 'cw-coach-step' }, txt('box.2', strip ? '' : txt('box.3'), i + 1, steps.length)),
            strip ? el('button', { type: 'button', class: 'cw-coach-line', 'aria-expanded': 'false', onclick: () => { coach.open = step.id; render(); } }, step.text)
                : el('p', {}, step.text),
            el('div', { class: 'cw-coach-actions' },
                away ? el('button', { type: 'button', class: 'cw-primary', onclick: () => ui.showPane(step.at.id, true) }, txt('box.4', $('cwTabs').querySelector(`[data-tab="${away}"]`).textContent))
                    : step.ack && !step.done ? el('button', { type: 'button', class: 'cw-primary', onclick: () => { coach.ack.add(step.id); render(); } }, txt('box.5')) : null,
                el('button', { type: 'button', class: 'cw-coach-off', 'aria-label': txt('box.6'), onclick: () => { coachDone(); render(); } }, strip ? '×' : txt('box.7'))));
        if (away) $('cwCampaign').querySelector(`[data-pane="${ui.campTab}"]`).before(box);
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
        const fronts = Object.keys(ui.s.records[ui.s.records.length - 1].fronts).length;
        const wait = stillMotion() ? 0 : (fronts - 1) * 300 + 1900;
        const ready = ui.motion.at !== null && performance.now() - ui.motion.at >= wait;
        const t = D.turns[ui.s.records[ui.s.records.length - 1].turn];
        // Once the fronts have moved, the stats' changes as chips before the review.
        const r = ui.s.records[ui.s.records.length - 1];
        const moved = ready && r.ledger ? U.hud.map(h => [U.cardStats[h.stat], r.stats[h.stat] - r.ledger.from[h.stat]]) : [];
        if (ready && ui.medalOf(r) && medalHeard !== r) { medalHeard = r; S.play('medal'); }
        bar.replaceChildren(
            el('p', {}, el('strong', {}, txt('renderUnveil.1', t.date)), ready ? null : el('span', {}, txt('renderUnveil.2'))),
            // replaceChildren writes a null as the text "null".
            ...(moved.length ? [el('ul', { class: 'cw-ledger-causes cw-unveil-stats', 'aria-label': txt('renderUnveil.3') },
                ...moved.map(([label, n]) => el('li', { class: n > 0 ? 'is-plus' : n < 0 ? 'is-minus' : '' }, label, el('b', {}, signed(n)))))] : []),
            ...(ready && ui.medalOf(r) ? [el('span', { class: 'cw-medal-chip is-got' }, ui.medalIcon(), U.medal.name)] : []),
            ...(ready ? [el('button', { type: 'button', class: 'cw-primary', 'data-key': 'unveil', onclick: openReview }, txt('renderUnveil.4'))] : []));
        if (!ready) unveilTimer = window.setTimeout(renderUnveil, ui.motion.at === null ? 250 : wait - (performance.now() - ui.motion.at) + 30);
        else if (document.activeElement === document.body || !document.activeElement) bar.querySelector('button').focus({ preventScroll: true });
    }

    let medalHeard = null;   // the season whose medal has sounded
    function openReview() {
        unveiling = false;
        ui.historyMap = true;
        render();
        $('cwReview').scrollIntoView({ block: 'start' });
        announce(txt('openReview.1', D.turns[ui.s.records[ui.s.records.length - 1].turn].date));
    }

    // After a season is settled: the map alone first, scrolled into view.
    function unveil() {
        unveiling = true;
        ui.historyMap = false;
        S.play('fronts', 350);
        render();
        $('cwUnveil').scrollIntoView({ block: 'end' });
    }

    // A season's start, [year, month], read from its date (1918년 9–12월;
    // "September–December 1918", whose month is its short name: war/words.js dateOf).
    function seasonStart(date) {
        const at = window.WarWords.dateOf(date);
        return at ? [String(at.y), at.mon || String(at.m)] : [(/\d{4}/.exec(date) || [''])[0], ''];
    }

    function renderHud() {
        const t = G.turnData(ui.s);
        // The war's own calendar (a newer one splits a season of an older save).
        const days = G.calendar(ui.s);
        $('cwDate').textContent = txt('renderHud.1', days.indexOf(ui.s.turn) + 1, days.length, t.date);
        $('cwTitle').textContent = t.title;
        const cal = $('cwCalendar');
        cal.style.setProperty('--cw-seasons', days.length);
        // The year above the bar of its first season, the month below every bar.
        cal.replaceChildren(...days.map(i => [D.turns[i], i]).map(([turn, i], k, all) => {
            const [year, month] = seasonStart(turn.date);
            const newYear = !k || seasonStart(all[k - 1][0].date)[0] !== year;
            return el('li', {
                class: i < ui.s.turn ? 'is-past' : i === ui.s.turn ? 'is-current' : '',
                'aria-current': i === ui.s.turn ? 'step' : null, title: `${turn.date} ${turn.title}`,
                // A phone has no hover: pressed, the season's date and name are said.
                onclick: () => notice(`${turn.date} · ${turn.title}`),
            }, el('b', { class: 'cw-cal-year', 'aria-hidden': newYear ? null : 'true' }, newYear ? year : '\u00a0'), el('i', { class: 'cw-cal-bar' }),
            el('span', {}, month ? txt('renderHud.2', month) : ''), el('small', {}, turn.title));
        }));
        const plan = ui.s.plan;
        const supply = ui.s.phase === 'plan' ? G.forecast(ui.s).supply : null;
        // While planning, what the pinned crumb bar also carries is marked
        // is-crumb: a phone shows it there only.
        const stat = (label, value, note, warn, crumbed) => [el('div', { class: [warn ? 'is-warn' : '', crumbed ? 'is-crumb' : ''].join(' ').trim() }, el('dt', {}, label), el('dd', {}, el('strong', {}, value), note ? el('small', {}, note) : null))];
        const items = [];
        if (ui.s.phase === 'plan') {
            items.push(...stat(U.unit, `${G.free(ui.s)} / ${plan.divisions}`, txt('renderHud.3', U.unit), false, true));
            items.push(...stat(txt('renderHud.4'), `${plan.command} / ${ui.commandTotal()}`, txt('renderHud.5', U.cardStats[D.command.stat], ui.s.stats[D.command.stat]), plan.command < 3, true));
            items.push(...stat(U.leader, `${plan.commissars - G.commissarsUsed(ui.s)} / ${plan.commissars}`, txt('renderHud.6'), false, true));
            items.push(...stat(U.food, String(ui.s.food), txt('renderHud.7', supply.income, supply.need), supply.ratio < 1, true));
        } else {
            items.push(...stat(U.food, String(ui.s.food), txt('renderHud.8')));
        }
        // The republic's standing as gauges out of 100, each marked where it
        // starts to hurt.
        for (const h of U.hud) {
            const v = ui.s.stats[h.stat];
            const warn = h.warnBelow !== undefined && v < h.warnBelow;
            const [box] = stat(h.label, String(v), h.command ? ui.commandNote(v) : warn && h.warnNote ? h.warnNote : h.note || '', warn);
            const gauge = el('i', { class: 'cw-gauge', 'aria-hidden': 'true' }, h.warnBelow !== undefined ? el('b') : null);
            gauge.style.setProperty('--v', `${Math.max(0, Math.min(100, v))}%`);
            if (h.warnBelow !== undefined) gauge.style.setProperty('--at', `${h.warnBelow}%`);
            box.classList.add('has-gauge');
            box.querySelector('dd').append(gauge);
            items.push(box);
        }
        $('cwStats').replaceChildren(...items);
        const planning = ui.s.phase === 'plan';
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
                    [U.unit, `${G.free(ui.s)}/${plan.divisions}`, false],
                    [txt('renderHud.11'), String(plan.command), false],
                    [U.leader, String(plan.commissars - G.commissarsUsed(ui.s)), false, starIcon()],
                    // The Stavka's reserve, its stacked marks, while it is offered (2026-12-04, the owner).
                    ...G.turnData(ui.s).cards.filter(cid => markOf(D.cards[cid]) === 'reserve' && G.cardOffered(ui.s, cid))
                        .map(cid => [D.cards[cid].title, ui.s.plan.cards.some(c => c.id === cid) ? '0' : '1', false, MAP_MARKS.reserve.icon()]),
                    [U.food, supply.have >= supply.need ? String(supply.have - supply.need) : `−${supply.need - supply.have}`, supply.ratio < 1],
                ].map(cell)),
            el('dl', { class: 'cw-crumb-hud', 'aria-label': txt('renderHud.12') },
                ...U.hud.map(h => cell([h.label, String(ui.s.stats[h.stat]), h.warnBelow !== undefined && ui.s.stats[h.stat] < h.warnBelow]))),
        ] : []));
        $('cwArmy').hidden = ui.s.phase !== 'plan';
        if (ui.s.phase === 'plan') renderArmy();
    }

    // Where this season's divisions came from: the troops of the period,
    // then what the war, the cards and the fork added or took.
    function renderArmy() {
        const t = G.turnData(ui.s);
        const changes = ui.s.plan.sources.slice();
        for (const c of ui.s.plan.cards) {
            const n = G.cardDivisions(ui.s, D.cards[c.id]);
            if (n) changes.push({ label: D.cards[c.id].title, n });
        }
        const opt = ui.s.plan.choice && t.choice.options.find(o => o.id === ui.s.plan.choice);
        if (opt && opt.divisions) changes.push({ label: opt.label, n: opt.divisions });
        const open = $('cwArmy').querySelector('details');
        $('cwArmy').replaceChildren(el('details', { open: open && open.open },
            el('summary', {}, el('strong', {}, txt('renderArmy.1', U.player, U.unit, ui.s.plan.divisions)),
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
        const t = G.turnData(ui.s);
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

    // A step of the season turned to another (2026-12-30, the owner: the
    // change of tab is shown and heard as a page turned): a sheet of the
    // paper is drawn off the screen toward the side the old step lies on
    // (a later step: to the left), the open tab flashes red, a page sounds
    // (cue step). The season's first screen and a new season (its own cue,
    // next) turn nothing.
    const STEPS = ['scene', 'state', 'ops', 'cards'];
    let shown = { turn: null, tab: null };
    let turnTimer = null;
    function turned(from, to) {
        S.play('step');
        const box = $('cwCampaign');
        box.classList.remove('is-turning', 'is-turn-fwd', 'is-turn-back');
        if (stillMotion()) return;
        void box.offsetWidth;
        box.classList.add('is-turning', STEPS.indexOf(to) > STEPS.indexOf(from) ? 'is-turn-fwd' : 'is-turn-back');
        window.clearTimeout(turnTimer);
        turnTimer = window.setTimeout(() => box.classList.remove('is-turning', 'is-turn-fwd', 'is-turn-back'), 560);
    }

    // On to a step of the season, from its top.
    function stepTo(tab) {
        ui.campTab = tab;
        render();
        toTop($('cwCampaign'));
    }

    // On a phone the season's story stands open until the player first acts
    // on a front, then folds (the board kept where it was on the screen);
    // opened again, it stays open for the season.
    let brief = { turn: null, read: false, open: null };
    function renderBrief() {
        const t = G.turnData(ui.s);
        const voices = ui.s.phase === 'plan' ? operationsNow().concat(t.voices || []) : [];
        const open = $('cwBrief').querySelector('.cw-voice-log');
        if (brief.turn !== ui.s.turn) brief = { turn: ui.s.turn, read: false, open: null };
        // A season with a scene tells its story there.
        $('cwBrief').hidden = ui.s.phase === 'plan' && Boolean(t.scene);
        voiceReplay.hidden = !voices.length;
        if ($('cwBrief').hidden) return $('cwBrief').replaceChildren();
        const seen = new Set();
        const story = t.brief.map(p => el('p', {}, ...glossed(p, seen)));
        let body = story;
        if (ui.s.phase === 'plan') {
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
    ui.markers = {};               // map: this render's attacker markers by front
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
        const threat = front && (G.threatsOf(ui.s) || {})[front];
        const tag = threat && threat.as && threat.as[fid];
        const side = f.army || f.short;
        return tag ? { name: `${f.name} · ${tag}`, short: `${side}(${tag})`, side } : { name: f.name, short: f.short, side };
    }

    function sourceOf(v) {
        if (v.op) return el('small', { class: 'cw-voice-src' }, v.date);
        return v.src ? el('small', { class: 'cw-voice-src' }, link(v.src)) : el('small', { class: 'cw-voice-src is-made' }, txt('sourceOf.1'));
    }

    function voicesOf() {
        if (ui.s.phase === 'plan') return operationsNow().concat(G.turnData(ui.s).voices || []);
        const rec = ui.s.records[ui.s.records.length - 1];
        const threats = G.threatsOf(ui.s);
        return operationsNow().concat(Object.entries(rec.fronts).map(([id, r]) => {
            const fate = ui.fateOf(r);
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
        const plan = ui.s.phase === 'plan';
        const rec = ui.s.records[ui.s.records.length - 1];
        const turn = D.turns[plan ? ui.s.turn : rec.turn].id;
        return Object.entries(D.map.operations || {}).filter(([, op]) =>
            op.turn === turn && op.phase === (plan ? 'plan' : 'review')
            && (!op.flag || ui.s.flags[op.flag])
            && (!op.card || (plan ? ui.s.plan.cards.some(c => c.id === op.card) : rec.cards.includes(op.card))))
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
        const root = ui.overlayRoot();
        const old = root.querySelector('#cwOp');
        const key = v && v.op ? `${v.op}:${v.step}` : null;
        ui.zoomOperation(key ? v.op : null);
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
        const m = v.by && ui.markers[v.at];
        if (m) return { x: m.x, y: m.box.y0 };
        const pts = points.fronts[v.at];
        if (!pts) return { x: points.hub.x, y: points.hub.y - 8 };
        const line = ui.s.lines[v.at];
        const p = line > 0 ? pts[line - 1] : points.hub;
        return { x: p.x, y: p.y - 7 };
    }

    // How long a line stays up: long enough to read.
    const holdOf = v => Math.min(7500, Math.max(3000, 1600 + v.text.length * 75));
    ui.holdOf = holdOf;

    function renderVoice() {
        window.clearTimeout(voice.timer);
        let layer = mapEl.querySelector('.cw-voices');
        if (!layer) {
            layer = el('div', { class: 'cw-voices' });
            mapEl.append(layer);
        }
        if (voice.key !== ui.motion.key) voice = { key: ui.motion.key, list: voicesOf(), i: 0, until: null, timer: 0 };
        const review = ui.s.phase !== 'plan';
        if (!voice.list.length || ui.motion.at === null || review && !unveiling) { renderOperation(null); return layer.replaceChildren(); }
        // After the attackers have come in; a result after its fronts moved.
        const lead = review ? (voice.list.length - 1) * 300 + 1400 : 1500;
        const now = performance.now();
        if (voice.until === null && now - ui.motion.at < lead) {
            layer.replaceChildren();
            renderOperation(null);
            voice.timer = window.setTimeout(renderVoice, lead - (now - ui.motion.at) + 20);
            return;
        }
        while (voice.until !== null && now >= voice.until && voice.i < voice.list.length) { voice.i++; voice.until = null; }
        if (voice.i >= voice.list.length) { renderOperation(null); return layer.replaceChildren(); }
        const v = voice.list[voice.i];
        const fresh = voice.until === null;
        const spot = voiceSpot(v);
        renderOperation(v, fresh);
        const scale = ui.overlayRoot().getBoundingClientRect().width / Number(ui.overlayRoot().getAttribute('viewBox').split(' ')[2]);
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
            const moved = fresh && ui.showSpot(spot.x * scale, spot.y * scale, need);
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
            el('p', { class: 'cw-voice-text' }, ...sentences(v.text)),
            // The source, then the way on without waiting for the line's time.
            el('div', { class: 'cw-voice-foot' }, el('p', { title: v.src ? v.src[0] : null }, sourceOf(v)),
                el('button', { type: 'button', class: 'cw-voice-next', 'aria-label': txt('bubble.2', count), onclick: next },
                    el('span', { 'aria-hidden': 'true' }, count), count.split('/')[0] === count.split('/')[1] ? txt('bubble.3') : txt('bubble.4')))),
        el('button', { type: 'button', class: 'cw-voice-close', 'aria-label': txt('bubble.5'), onclick: skip }, '×'));
    }
})();
