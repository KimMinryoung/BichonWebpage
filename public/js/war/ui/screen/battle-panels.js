/* Part of the war games' screen (war/ui/game.js): around the board: the help, the tabs, bars and cards, verdict, sky, units' and feats' cards.
   The parts are one screen cut by subject; they share the object ui
   (window.WarScreen), which holds the state more than one part touches and
   the functions and values one part gives the others. */
(function (ui) {
    'use strict';

    const { txt, D, G, B, A, U, S, W, el, svg, picture, signed, josa, NEW_TAB, CELL, $, PHONE, fallAt, canBack, stillMotion, crumb, person, figure,
        witness, announce, markTab, toTop, practice, act, sideOf, exitButton, meritsOf, meritStars, foeName, roleNote, center, fortOf,
        renderBattle, cellPx, frameCells } = ui;
    Object.assign(ui, { battleScene, openHelp, battleTabs, battleBrief, terrainKey, fieldBar, forecastLine, pickedStrip, tileCard, verdictBanner,
        gainOf, victoryBursts, placeVerdict, skyBar, wingInfo, foeWingInfo, momentBanner, placeMoment, nextUnit, trackOf, fortText, unitInfo, weatherText,
        hideFeatPeek, showFeatPeek, focusSelected });

    // A battle with a scene opens on it once, before its first order: the
    // picture, how the battle is won (def.start: no play guide, no board detail; those are the
    // board's 「임무」, the owner 2026-12-20), where things stand (brief[0]), the two sides'
    // forces as counters by kind, a voice of it and the way to the board.
    function forceRow(b, mine) {
        const groups = new Map();
        for (const u of b.units.filter(x => x.hp > 0 && B.isPlayer(b, x) === mine)) {
            const key = u.rail ? 'rail' : u.pic || u.kind;
            if (!groups.has(key)) groups.set(key, { u, n: 0 });
            groups.get(key).n++;
        }
        const side = mine ? 'red' : 'white';
        return el('div', { class: 'cw-force is-' + side }, el('strong', {}, mine ? U.player : foeName()),
            ...[...groups.values()].sort((x, y) => y.n - x.n).map(({ u, n }) => {
                const pic = svg('svg', { viewBox: '0 0 32 24', class: 'cw-force-pic', 'aria-hidden': 'true' });
                const g = svg('g', { class: `cw-unit is-${side}` });
                g.append(svg('rect', { x: 1, y: 1, width: 30, height: 22 }), ui.unitPicture(u, 5, 7.5, side, U.caps));
                pic.append(g);
                return el('span', { class: 'cw-force-kind' }, pic, `×${n}`);
            }));
    }
    const scenesShown = new Set();
    function battleScene(b, box) {
        const def = b.def;
        const key = `${ui.s.turn}:${def.id}`;
        if (!def.scene || scenesShown.has(key) || ui.battleEnded || canBack() || b.turn > 1) return false;
        box.replaceChildren(el('div', { class: 'cw-scene cw-battle-scene' },
            el('header', { class: 'cw-battle-head' }, el('p', { class: 'games-kicker' }, def.date), el('h2', { id: 'cwBattleTitle' }, def.title)),
            el('div', { class: 'cw-scene-pictures' }, figure(def.scene.picture, 'cw-scene-photo')),
            el('div', { class: 'cw-scene-text' },
                el('p', { class: 'cw-scene-lead' }, def.start || def.summary),
                el('div', { class: 'cw-scene-story' }, el('p', {}, def.brief[0])),
                el('div', { class: 'cw-forces' }, forceRow(b, true), forceRow(b, false)),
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
    ui.help = help;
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
            openHelp(named || (ui.s && ui.s.phase === 'battle' && !$('cwBattle').hidden ? 'battle' : null));
        }));
    }

    // The battle's tabs on a phone, over its pinned actions. 「전장」 fills
    // the screen with the board fixed in it; 「현황」 carries the season's
    // HUD with the battle's state (war.css).
    function battleTabs() {
        return el('div', { class: 'cw-tabs', role: 'group', 'aria-label': txt('battleTabs.1') }, ...[['field', txt('battleTabs.2')], ['status', txt('battleTabs.3')]].map(([id, label]) =>
            el('button', { type: 'button', 'data-tab': id, 'aria-pressed': String(id === ui.battleTab), onclick: () => { if (id === ui.battleTab) return; ui.battleTab = id; renderBattle(); toTop(id === 'status' ? $('cwPlay') : $('cwBattle')); } }, label)));
    }

    // The battle's orders: folded over the board on a wide screen, open in
    // a phone's second tab under the status rows (the tabs 현황 and 임무 said the same
    // things twice and are one: 2026-12-05, the owner); kept as the player left them.
    let briefOpen = { b: null, open: false };
    function battleBrief(b) {
        if (briefOpen.b !== b) briefOpen = { b, open: PHONE.matches };
        // What this board alone asks, by subject (def.mission: what winning and losing bring, who
        // arrives, the board's own rules, a way to fight it), a labelled line each ([label, text or
        // steps]); the rules every board shares are the help popup's. The story was the scene's: a
        // battle without a scene tells it here. A board with no mission keeps its paragraphs.
        const def = b.def;
        const line = ([label, text]) => el('div', { class: label ? null : 'is-bare' }, label ? el('dt', {}, label) : null,
            el('dd', {}, Array.isArray(text) ? el('ol', {}, ...text.map(step => el('li', {}, step))) : text));
        const heads = { result: txt('battleBrief.1'), arrive: txt('battleBrief.2'), board: txt('battleBrief.3'), plan: txt('battleBrief.4') };
        const body = !def.mission ? def.brief.map(p => el('p', {}, p)) : [
            def.scene ? null : el('p', {}, def.brief[0]),
            ...Object.keys(heads).filter(g => def.mission[g]).map(g => el('section', { class: 'cw-mission' }, el('h4', {}, heads[g]), el('dl', { class: 'cw-orders' }, ...def.mission[g].map(line)))),
        ];
        const fold = el('details', { class: 'cw-battle-brief', 'data-pane': 'status', open: briefOpen.open }, el('summary', {}, txt('fold.5'), el('span', {}, ` · ${def.summary}`)), ...body);
        fold.addEventListener('toggle', () => { briefOpen.open = fold.open; });
        return fold;
    }

    // The terrain key, folded but for the war's first battle; kept as the
    // player left it while the battle lasts.
    let keyOpen = { b: null, open: false };
    function terrainKey(b, ...items) {
        if (keyOpen.b !== b) keyOpen = { b, open: !Object.keys(ui.s.battles).length && !PHONE.matches };
        const fold = el('details', { class: 'cw-terrain-fold', 'data-pane': 'status', open: keyOpen.open }, el('summary', {}, txt('fold.6')), el('p', { class: 'cw-terrain-key' }, ...items));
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
            posts.length ? el('span', { class: 'cw-field-posts' }, txt('fieldBar.5'), ...posts.flatMap((x, i) => [i ? '·' : null, el('span', { class: empty.includes(x) ? 'is-alarm' : null }, x.name + (empty.includes(x) ? (window.WarDom.ENGLISH ? ' ' : '') + txt('fieldBar.6') : ''))])) : null,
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
    ui.unitInfoOpen = false; // a phone's unit card, kept as the player left it
    function pickedStrip(b, u) {
        const foeUnit = B.isEnemy(b, u);
        // Only what the board does not show: the bright tiles, the marked
        // targets say the rest.
        // An enemy's strip says only whether it moves next turn: how it moves is a sentence, and the card (「정보」) holds it.
        const state = foeUnit ? (u.role && B.marching(b, u) ? txt('state.1') : null)
            // An armed feat's buttons (and an aimed one's 「판에서 칠 적을 고른다」) stand by its star.
            : ui.featArmed === u.id ? null
            : u.acted ? (B.canMove(b, u) ? txt('state.2') : null)
            // A feat that waits says why, where its button is.
            : ui.featWhy === u.id && featLeft(b, u) && B.featBlock(b, u) ? `★ ${featWait(b, u)}` : null;
        return el('div', { class: 'cw-act-unit' },
            el('p', {}, el('strong', {}, u.name),
                // One row that scrolls sideways (war.css): the feat's button and what it waits for come first.
                foeUnit ? null : featPill(b, u, 'feat-bar'),
                !foeUnit && featLeft(b, u) && !ui.battleEnded ? el('span', { class: 'cw-feat-brief' }, featBrief(u.feat)) : null,
                state ? el('span', { class: 'cw-act-state' }, state) : null,
                // The counter carries its attack and defence; the strip adds what it cannot. (Said here too they took
                // a second row for a hundred units of a phone 360 wide: the card behind 「정보」 has them, 2026-12-05.)
                el('span', {}, txt('pickedStrip.1', u.hp, u.maxHp, u.mv, u.range > 1 ? txt('pickedStrip.2', B.rangeNow ? B.rangeNow(b, u) : u.range) : ''))),
            // The unit's card (its leader, feat text, notes) folded over the board until asked for.
            el('button', { type: 'button', class: 'cw-toggle cw-info-toggle', 'aria-pressed': String(ui.unitInfoOpen), onclick: () => { ui.unitInfoOpen = !ui.unitInfoOpen; renderBattle(); } }, txt('pickedStrip.3')));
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
                cls.includes('cw-tile-info') ? el('button', { type: 'button', class: 'cw-tile-close', 'aria-label': txt('tileCard.14'), onclick: () => { ui.tilePicked = null; renderBattle(); } }, '×') : null),
            ...marks.map(m => el('p', { class: 'cw-act-state' }, m)));
    }

    // The ended battle's verdict stamped across its board once the last
    // falls have played: won in red and gold, lost in the enemy's blue.
    // It stays until the press that moves on.
    function verdictBanner(b) {
        if (!ui.battleEnded || ui.closeLeft(b) > 0) return null;
        if (ui.verdictAt === null) ui.verdictAt = performance.now();
        const won = b.result === 'won';
        return el('div', { class: 'cw-verdict-row', 'aria-hidden': 'true' },
            el('div', { class: 'cw-verdict ' + (won ? 'is-won' : 'is-lost'), style: `--since:${Math.round(performance.now() - ui.verdictAt)}ms` },
                el('span', { class: 'cw-verdict-title' }, b.def.title),
                el('strong', {}, won ? txt('verdictBanner.1') : txt('verdictBanner.2')),
                // How it went is said once, in the closing row under the board.
                won && ui.s.battles[b.def.id] ? el('span', { class: 'cw-verdict-merits' }, meritStars(meritsOf(b.def, b, ui.s.battles[b.def.id]))) : null),
            // What the win carries into the war (def.gain), a card of its own right under the verdict.
            gainOf(b) ? el('div', { class: 'cw-verdict-gain', style: `--since:${Math.round(performance.now() - ui.verdictAt)}ms` },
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
        if (!practice && b.def.final && ui.s.phase === 'done' && ui.s.outcome && ui.s.outcome.kind === 'won') return { title: D.title, lines: [txt('gainOf.1')] };
        if (practice || ui.s.phase === 'battle' || !b.def.reward || (G.battleOf(ui.s) || {}).id !== b.def.id) return null;
        const v = G.battleResult(ui.s, b.def.front);
        if (!v || v.v <= 0) return null;
        // (A quick win's carry into the next season, as the merit says it.)
        const carry = b.def.reward.quick && b.def.reward.carry ? [txt('carry.1', W.pressure, signed(b.def.reward.carry.pressure))] : [];
        return { title: txt('gainOf.2'), lines: [`${D.fronts[b.def.front].name} ${W.strength} ${signed(v.v)}`, ...carry] };
    }

    // A won battle's objective (or the post held) bursts in red and gold.
    function victoryBursts(b) {
        const g = svg('g', { class: 'cw-bursts', 'aria-hidden': 'true', style: `--since:${Math.round(performance.now() - ui.verdictAt)}ms` });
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
    // A wing's kind by name, the player's or the enemy's: the planes that strike the ground
    // (공격기) and the fighters (전투기). No wing has a label of its own (the owner, 2026-12-05).
    const wingKind = w => (w.kind === 'strike' ? txt('wingInfo.1') : txt('wingInfo.2'));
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
            ui.selected = null; ui.inspected = null; ui.endArmed = false; ui.foeWingSeen = null;
            // Every wing opens its card, and a fighter goes up by the card's red button, with
            // an ace or without (the owner, 2026-12-05: one kind, one way; the ace is only what
            // the card adds). Pressed again, the sky button shuts the card.
            ui.wingArmed = ui.wingArmed === w.id ? null : w.id;
            renderBattle();
            // The card's order takes the keyboard's Enter.
            const go = ui.wingArmed && document.querySelector('#cwBattle .cw-wing-info [data-key="cover"]');
            if (go) go.focus({ preventScroll: true });
        };
        const foes = b.foeWings || [];
        const seeFoe = w => { ui.selected = null; ui.inspected = null; ui.wingArmed = null; ui.endArmed = false; ui.foeWingSeen = ui.foeWingSeen === w.id ? null : w.id; renderBattle(); };
        // A phone shows the enemy's planes on a second short row (the owner
        // kept them in view, 2026-12-03).
        const armed = wings.some(w => w.id === ui.wingArmed);
        return el('div', { class: 'cw-sky' + (b.cover ? ' is-covered' : '') + (wings.length && B.grounded(b) ? ' is-fog' : '') + (armed ? ' has-armed' : ''), style: `background-image:url(/images/war/${wings.length && B.grounded(b) ? 'sky-fog' : 'sky'}-v1.webp)`, 'data-pane': 'field', role: 'group', 'aria-label': txt('skyBar.1') },
            el('strong', { class: 'cw-sky-label' }, txt('skyBar.2')),
            ...wings.map(w => el('button', {
                type: 'button', class: 'cw-sky-wing' + (B.wingBlock(b, w) ? ' is-done' : w.ace ? ' is-ace' : '') + (w.flown ? ' is-up' : '') + (B.wingBlock(b, w) === 'grounded' ? ' is-fogged' : ''), 'data-key': `wing-${w.id}`, 'aria-pressed': String(w.id === ui.wingArmed),
                'aria-label': txt('skyBar.3', w.name, w.ace ? `, ${w.ace.who[0]}: ${w.ace.text}` : '', w.hp, w.maxHp, wingState(b, w), w.kind === 'fighter' && !B.wingBlock(b, w) ? txt('skyBar.4') : ''), onclick: () => press(w),
            }, el('span', { 'aria-hidden': 'true' }, '✈'), w.ace ? [wingKind(w), el('span', { class: 'cw-sky-ace' }, ` ◆${w.ace.who[0].split(' ').pop()}`)] : wingKind(w),
            el('span', { class: 'cw-sky-pips', 'aria-hidden': 'true' }, ...Array.from({ length: w.maxHp }, (_, i) => el('i', { class: i < w.hp ? 'is-on' : null }))),
            el('b', { class: 'cw-sky-n', 'aria-hidden': 'true' }, (w.ace ? '◆' : '') + w.hp),
            w.flown ? el('small', {}, w.kind === 'fighter' ? txt('skyBar.7') : txt('skyBar.8')) : null,
            // What pressing it now would waste (the owner's lost Kuban games,
            // 2026-12-04: both fighters up in one turn, an attack wing before
            // its cover): a second cover in a covered turn, a flight under
            // the enemy's fighters. A phone keeps these two tags.
            !B.wingBlock(b, w) && w.kind === 'fighter' && b.cover ? el('small', { class: 'cw-sky-warn' }, txt('skyBar.9')) : null,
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
                        role: 'button', tabindex: '0', 'aria-pressed': String(ui.foeWingSeen === w.id), onclick: () => seeFoe(w),
                        onkeydown: e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); seeFoe(w); } },
                        'aria-label': txt('skyBar.15', w.name, w.hp, w.maxHp) + (raid ? txt('skyBar.16', B.raidTurns(raid).join('·')) : ''),
                    }, el('span', { 'aria-hidden': 'true' }, '✈'), wingKind(w),
                    el('span', { class: 'cw-sky-pips', 'aria-hidden': 'true' }, ...Array.from({ length: w.maxHp }, (_, i) => el('i', { class: i < w.hp ? 'is-on' : null }))),
                    el('b', { class: 'cw-sky-n', 'aria-hidden': 'true' }, String(Math.max(0, w.hp))),
                    held ? el('small', {}, txt('skyBar.17')) : null,
                    raid ? el('span', { class: 'cw-sky-raids' }, ...B.raidTurns(raid).map(t => el('i', { class: t < b.turn ? 'is-past' : t === b.turn ? (b.cover ? 'is-off' : 'is-now') : null }, t === b.turn ? (b.cover ? txt('skyBar.18', t) : txt('skyBar.19', t)) : txt('skyBar.20', t)))) : null);
                })) : null);
    }
    // The head of a wing's card, the player's or the enemy's: its name, its kind (an attack
    // wing or a fighter) and type, its planes, and its ace. What follows is the side's own:
    // the player's wing has its order (wingInfo), the enemy's what it does (foeWingInfo).
    const wingLines = (label, lines) => el('div', { class: 'cw-wing-base' }, el('strong', {}, label), el('ul', {}, ...lines.filter(Boolean).map(t => el('li', {}, t))));
    const wingHead = (w, base, ace, aceNote) => [
        el('h3', {}, w.name || txt('skyBar.14', foeName()), ' ', el('small', {}, [wingKind(w), w.sub].filter(Boolean).join(' · '))),
        el('p', { class: 'cw-info-hp' }, el('strong', {}, txt('wingInfo.3', Math.max(0, w.hp), w.maxHp)), el('span', { class: 'cw-info-bar is-red', style: `--hp:${(100 * Math.max(0, w.hp) / w.maxHp).toFixed(0)}%`, 'aria-hidden': 'true' })),
        // What its kind does, with or without an ace (기본), then what the ace adds (스킬): the
        // two were told apart nowhere (the owner, 2026-12-05).
        wingLines(txt('wingInfo.20'), base),
        ace ? giftInfo(ace, aceNote, true, txt('wingInfo.21')) : null,
    ];
    // An enemy wing's card, under the sky where it was pressed like the player's own
    // (the owner, 2026-12-05): a raid's turns, whom it falls on and how hard, from the
    // board's data as this battle has it, and what the player's fighters do about it;
    // the fighters' toll on an attack wing. A labelled line each.
    function foeWingInfo(b, w) {
        const raid = w.kind === 'strike' ? B.raidsOf(b.def)[w.raid] : null;
        const fighters = (b.wings || []).some(x => x.kind === 'fighter');
        // The card reads as the player's wing's does (wingInfo: name, planes, the ace, a line
        // each for what it does), without an order (the owner, 2026-12-05).
        // What it does (기본), its ace, and apart from both what the player's fighters do
        // about it (막는 법): told in one list, the fighters read as the enemy's own (the owner).
        const lines = raid ? [
            txt('foeWingInfo.3', raid.units.map(id => B.byId(b, id)).filter(Boolean).map(u => B.tagOf(u)).join(' · ')),
            txt('wingInfo.16', Math.max(0, raid.atk - (b.raidCut && b.turn <= b.raidCut.until ? b.raidCut.by : 0) - (b.raidDown || 0))),
        ] : [txt('foeWingInfo.9', b.def.sky)];
        return el('div', { class: 'cw-wing-info cw-foe-wing-info' }, ...wingHead(w, lines, raid && raid.ace, null),
            fighters ? wingLines(txt('wingInfo.22'), [raid ? txt('foeWingInfo.7') : txt('foeWingInfo.10')]) : null);
    }
    // The picked wing's card: what it is, what flying costs, and its order.
    function wingInfo(b, w) {
        const why = B.wingBlock(b, w);
        const strike = w.kind === 'strike';
        const escort = (b.wings || []).find(x => x.kind === 'fighter' && !B.wingBlock(b, x));
        return el('div', { class: 'cw-wing-info' },
            ...wingHead(w, strike ? [txt('wingInfo.23'), txt('wingInfo.16', w.atk)] : [b.def.sky && b.def.skyWing ? txt('wingInfo.18') : txt('wingInfo.17')], w.ace, b.gifts && w.ace && b.gifts[w.ace.id] && w.ace.kind !== 'escort' ? txt('wingInfo.4') : null),
            // (A phone's card says each in a few words, so it takes two or three short rows: war.css.)
            wingBare(b, w) ? el('p', { class: 'cw-note cw-note-cut' }, el('span', { class: 'cw-wide-only' }, txt('wingInfo.5', foeName(), b.def.sky, b.def.sky)), el('span', { class: 'cw-narrow-only' }, txt('wingInfo.6', b.def.sky, b.def.sky))) : null,
            wingBare(b, w) && escort ? el('div', { class: 'cw-coach-actions' }, el('button', { type: 'button', class: 'cw-primary', 'data-key': 'escort', onclick: () => { if (act('b:cover', escort.id)) ui.afterBattleAct(txt('onclick.14', escort.name)); } }, txt('wingInfo.14'))) : null,
            !strike && !why && b.cover ? el('p', { class: 'cw-note cw-note-cut' }, el('span', { class: 'cw-wide-only' }, txt('wingInfo.11')), el('span', { class: 'cw-narrow-only' }, txt('wingInfo.12'))) : null,
            // The card's last row: the order (or why there is none, or how an attack wing is aimed) and,
            // beside it, the ace's story folded: neither takes a row of its own (the owner, 2026-12-05).
            el('div', { class: 'cw-coach-actions cw-wing-foot' },
                why ? el('p', { class: 'cw-note' }, josa(wingState(b, w), '', '') + '.')
                    : strike ? el('p', { class: 'cw-note' }, el('span', { class: 'cw-wide-only' }, txt('wingInfo.9')), el('span', { class: 'cw-narrow-only' }, txt('wingInfo.10')))
                    : el('button', { type: 'button', class: 'cw-primary', 'data-key': 'cover', onclick: () => { const id = w.id; ui.wingArmed = null; if (act('b:cover', id)) ui.afterBattleAct(txt('onclick.14', w.name)); } }, txt('wingInfo.14')),
                w.ace && w.ace.history ? el('details', { class: 'cw-info-fold' }, el('summary', {}, txt('wingInfo.15')), el('p', { class: 'cw-note' }, w.ace.history)) : null));
    }

    // A named enemy's gift, or an ace's (battle.js 「Gifts and aces」): its
    // name, whose it is with his face, what it does, and where it comes from.
    const GIFT_SOON = { twice: txt('GIFT_SOON.1'), snipe: txt('GIFT_SOON.2'), march: txt('GIFT_SOON.3') };
    ui.GIFT_SOON = GIFT_SOON;
    function giftInfo(g, note, brief, lead) {
        return el('div', { class: 'cw-gift' },
            el('p', { class: 'cw-gift-head' }, el('strong', {}, lead ? `◆ ${lead} · ${g.name}` : `◆ ${g.name}`), ' ', g.who ? person(g.who) : null),
            el('p', {}, g.text, note ? ` ${note}` : null),
            // Where it comes from: in full, or folded under 「유래」 on a unit's card (brief 'fold'), or left to the card's foot (a wing's).
            g.history && !brief ? el('p', { class: 'cw-note' }, g.history) : null,
            g.history && brief === 'fold' ? el('details', { class: 'cw-info-fold' }, el('summary', {}, txt('wingInfo.15')), el('p', { class: 'cw-note' }, g.history)) : null);
    }
    // The gifts that bear on a unit: its own, and a corps' that names it.
    const giftsOf = (b, u) => (u.gift ? [u.gift] : []).concat(b.units.filter(o => o !== u && o.hp > 0 && o.side === u.side && o.gift && o.gift.kind === 'mutual' && o.gift.units.includes(u.id)).map(o => o.gift));

    // Whether a unit still carries a feat unused this battle.
    const featLeft = (b, u) => Boolean(u.feat && !b.feats[u.feat.id]);
    ui.featLeft = featLeft;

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
        const scale = board.getBoundingClientRect().width / (ui.s.battle.def.map[0].length * CELL);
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
        const reds = ui.s.battle.units.filter(u => B.isPlayer(ui.s.battle, u) && u.hp > 0 && !u.acted);
        if (!reds.length) return false;
        const all = ui.s.battle.units.filter(u => B.isPlayer(ui.s.battle, u) && u.hp > 0);
        const from = all.findIndex(u => u.id === ui.selected);
        const next = all.slice(from + 1).concat(all.slice(0, from + 1)).find(u => !u.acted && u.id !== ui.selected) || reds[0];
        ui.selected = next.id;
        ui.inspected = null;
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
        const kind = u.rail ? 'rail' : u.type || u.kind;
        const href = (U.kindLinks || {})[kind];
        const name = UNIT_KIND[kind] || '';
        return href && name ? el('a', Object.assign({ href }, NEW_TAB), name) : name;
    }
    // A named enemy's gift on its unit's card: a row as 기본 is, 「고유 이름: 효과」, its story behind a
    // button at the row's end (not a row of its own for what is read only when asked for: the owner).
    function giftRow(g, note) {
        const open = ui.giftSeen === g.id;
        return el('div', { class: 'cw-wing-base' }, el('strong', {}, txt('unitInfo.20')), el('ul', {},
            el('li', {}, `${g.name}: ${g.text}`, note ? ` ${note}` : null,
                g.history ? el('button', { type: 'button', class: 'cw-feat-more', 'aria-expanded': String(open), onclick: () => { ui.giftSeen = open ? null : g.id; renderBattle(); } }, txt('wingInfo.15')) : null),
            open && g.history ? el('li', { class: 'cw-note' }, g.history) : null));
    }
    function unitInfo(u) {
        const b = ui.s.battle;
        const t = B.terrain(b, u.r, u.c);
        // The defence spelled out: the unit's own, the ground's, and what
        // shelling or a turned line took from a fortification.
        const ground = B.groundOf(b, u.r, u.c);
        const worn = t.fort ? b.wear[u.r * 100 + u.c] || 0 : 0;
        const why = [worn ? txt('why.9', worn) : null, t.fort && b.turned[t.fort] ? txt('why.10') : null].filter(Boolean);
        // The leader's +1 is in u.def (Battle.start): named apart from the base.
        const lead = u.commissar ? 1 : 0;
        const parts = [txt('parts.4', u.def - lead), lead ? `${U.leader} +${lead}` : null, t.fort && ground !== t.def ? `${t.name} ${fortText(b, u.r, u.c)}(${why.join(', ')})` : ground ? `${t.name} ${signed(ground)}` : null].filter(Boolean);
        // The card top to bottom (2026-12-05, the owner): the arm, the unit and its leader on one line; its
        // numbers on the next; then 기본 (what its arm does) and what is the unit's alone (its feat, a
        // named enemy's 고유), a labelled row each. A phone and a wide screen read the same lines; the
        // strength bar is the wide screen's (a phone's strip has it).
        const numbers = txt('unitInfo.2', u.atk, B.defenseOf(b, u), parts.length > 1 ? ` (${parts.join(', ')})` : '', u.mv, u.rail ? txt('unitInfo.3') : '', u.range > 1 ? (B.fogged(b) ? txt('unitInfo.4', u.range) : txt('unitInfo.5', u.range)) : '');
        return el('div', {},
            // The arm's name opens its glossary entry when the scenario has
            // one (ui.kindLinks): nobody reads the rules for what a tank is.
            el('h3', {}, el('small', {}, kindName(u)), ' · ', u.name, u.sub ? el('small', { class: 'cw-wide-only' }, ` · ${u.sub}`) : null,
                u.person ? el('span', { class: 'cw-info-lead' }, txt('unitInfo.6'), person(u.person)) : null),
            el('p', { class: 'cw-info-hp cw-info-dup' }, el('strong', {}, txt('unitInfo.1', u.hp, u.maxHp)), el('span', { class: 'cw-info-bar is-' + sideOf(b, u), style: `--hp:${(100 * u.hp / u.maxHp).toFixed(0)}%`, 'aria-hidden': 'true' })),
            el('p', { class: 'cw-info-stats' }, numbers),
            // What its arm does first (기본), then what is this unit's alone: its feat, a named enemy's gift
            // (고유 특성), as a wing's card has its kind and then its ace (2026-12-05, the owner).
            armsNote(u),
            // What the commander is like (scenario ui.characters), the trait his feat comes from: over the feat.
            u.person && u.feat && (U.characters || {})[u.person[1]] ? el('p', { class: 'cw-note cw-character' }, U.characters[u.person[1]]) : null,
            featInfo(b, u),
            ...giftsOf(b, u).map(g => giftRow(g, g.kind === 'snipe' && b.gifts && b.gifts[g.id] ? txt('unitInfo.7') : null)),
            u.yielded ? el('p', { class: 'cw-note' }, txt('unitInfo.11', josa(U.player, '으로', '로'))) : null,
            B.cutOff(b, u) ? el('p', { class: 'cw-note cw-note-cut' }, txt('unitInfo.12', B.isEnemy(b, u) ? txt('unitInfo.13') : '')) : null,
            B.isPlayer(b, u) ? el('p', { class: 'cw-note cw-info-dup' }, u.acted ? (B.canMove(b, u) ? txt('unitInfo.15') : txt('unitInfo.16')) : u.moved ? txt('unitInfo.17') : txt('unitInfo.18')) : null,
            B.isEnemy(b, u) && u.role ? el('p', { class: 'cw-note' }, roleNote(b, u) + (B.marching(b, u) ? txt('unitInfo.19') : '')) : null);
    }

    // What a unit does beyond its numbers, apart from its feat (기본, as a wing's card has it:
    // the owner, 2026-12-05): the arms it meets unequally (battle.js KINDS vs), its
    // breakthrough, a gun's silence when struck in melee and its wear on a fortification,
    // and the two a unit carries itself (skirmish: the civil war's cavalry fights from its
    // machine-gun carts, a scenario names its own otherwise, ui.skirmish; flank).
    function armsNote(u) {
        // The arms it meets unequally, those of one bonus named together (「보병·기병 대상 피해 +1」; the two
        // games' horse, named alike, once), all on one line: a tank's three would crowd a phone's card.
        // Only the arms the other side brings to this board: 「붉은 전선」 has no tank to be weak against (2026-12-05, the owner).
        const def = ui.s.battle.def;
        const met = new Set(def.units.filter(o => o.side !== u.side).map(o => B.kindOf(def, o.kind).as || o.kind));
        const by = new Map();
        for (const [k, n] of Object.entries(u.vs || {})) if (n && met.has(k)) by.set(n, (by.get(n) || new Set()).add(UNIT_KIND[k] || k));
        const lines = by.size ? [[...by].map(([n, names]) => txt('parts.5', [...names].join('·'), signed(n))).join(' · ')] : [];
        if (u.naval) lines.push(txt('armsNote.6'));
        // (A raider rides past the units beside it as armour does: battle.js, role raid.)
        if (u.breaks || u.role === 'raid') lines.push(txt('armsNote.1'));
        if (u.counter === false) lines.push(txt('armsNote.3'));
        if (u.wears) lines.push(txt('armsNote.4'));
        // Its arm's own way (a dragoon) needs no name before it; a unit's own has one.
        if (u.skirmish) lines.push(B.kindOf(ui.s.battle.def, u.type || u.kind).skirmish ? txt('armsNote.5') : txt('unitInfo.8', U.skirmish || txt('unitInfo.9')));
        if (u.flank) lines.push(txt('unitInfo.10', u.flank));
        return lines.length ? wingLines(txt('wingInfo.20'), lines) : null;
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
    ui.featMarches = featMarches;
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
        sortie: f => txt('sortie.1', f.atk),
        assault: f => txt('assault.1', f.plus),
        muster: f => txt('muster.1', f.unit.name),
        // 「돌파」 where the scenario has the word (its glossary), the plain words where it has not.
        ride: f => txt('ride.1', f.mv, (D.glossary || []).some(g => g.term === txt('ride.2')) ? txt('ride.2') : txt('ride.3')),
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
        raid: f => txt('raid.1', f.mv, (D.glossary || []).some(g => g.term === txt('raid.2')) ? txt('raid.2') : txt('raid.3'), f.flank),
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
        if (!featLeft(b, u) || ui.battleEnded) return null;
        const f = u.feat;
        // One that waits: pressed, it says why (and pressed again, hides it). Not said until asked (2026-12-02, the owner).
        if (B.featBlock(b, u)) {
            return el('button', {
                type: 'button', class: 'cw-feat-pill is-blocked', 'data-key': key, 'aria-disabled': 'true', 'aria-expanded': String(ui.featWhy === u.id),
                onclick: () => { ui.featWhy = ui.featWhy === u.id ? null : u.id; renderBattle(); if (ui.featWhy) announce(`${f.name}: ${featWait(b, u)}`); },
            }, `★ ${f.name}`);
        }
        const on = ui.featArmed === u.id;
        const letGo = () => { ui.featArmed = null; renderBattle(); focusSelected(); announce(txt('letGo.1', f.name)); };
        const pill = el('button', {
            type: 'button', class: 'cw-feat-pill is-ready' + (on ? ' is-on' : ''), 'data-key': key, 'aria-pressed': String(on),
            'aria-label': on ? txt('pill.1', f.name) : `${f.name}: ${featBrief(f)}`,
            onclick: () => {
                if (on) { letGo(); return; }
                ui.featArmed = u.id; S.play('aim'); renderBattle();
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
    ui.featPeek = null;
    function hideFeatPeek() {
        ui.featPeek = null;
        for (const n of document.querySelectorAll('#cwBattle .cw-feat-peek')) n.remove();
    }
    function showFeatPeek(b, u, stay) {
        const wrap = document.querySelector('#cwBattle .cw-grid-scroll');
        const board = wrap && wrap.querySelector('.cw-grid');
        if (!board) return;
        hideFeatPeek();
        if (stay) ui.featPeek = u.id;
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
    ui.featSeen = { b: null, now: null, open: new Set() };
    function featInfo(b, u) {
        if (!u.feat) return null;
        if (ui.featSeen.b !== b) ui.featSeen = { b, now: null, open: new Set() };
        if (ui.featSeen.now !== u.id) { ui.featSeen.now = u.id; ui.featSeen.open.delete(u.id); }
        const full = ui.featSeen.open.has(u.id);
        const f = u.feat;
        const why = B.featBlock(b, u);
        const wait = featWait(b, u);
        // The name is the button, inline; a strike names its targets after
        // the sentence, each a chip with the blow it would strike.
        const ready = !why && !ui.battleEnded;
        const aimed = B.featAimed(u);
        // An aimed feat (a blow) is switched on and off; while on, its
        // targets are picked on the board. Any other is used at a press.
        const on = ui.featArmed === u.id;
        // A feat already used keeps its name as a button that says so when pressed, like any that waits.
        const name = featPill(b, u, 'feat') || (ui.battleEnded ? el('span', { class: 'cw-feat-pill' }, `★ ${f.name}`) : el('button', {
            type: 'button', class: 'cw-feat-pill is-blocked', 'aria-disabled': 'true', 'aria-expanded': String(ui.featWhy === u.id),
            onclick: () => { ui.featWhy = ui.featWhy === u.id ? null : u.id; renderBattle(); if (ui.featWhy) announce(`${f.name}: ${wait}`); },
        }, `★ ${f.name}`));
        const brief = el('span', { class: 'cw-feat-brief' }, featBrief(f));
        const aims = !ready || on ? [] : [txt('aims.1', aimed ? txt('aims.2') : txt('aims.3'), aimWord(u))];
        // Why it waits shows without opening the text.
        const waits = !ready && wait && !ui.battleEnded && ui.featWhy === u.id ? el('p', { class: 'cw-note cw-feat-wait' }, wait) : null;
        // The whole block opens and folds at a press (its use button and
        // 「역사에서는」 do their own); 「설명」 and 「접기」 show the way.
        const toggle = e => {
            if (e.target.closest('button:not(.cw-feat-more), summary, details > p, a')) return;
            if (full) ui.featSeen.open.delete(u.id); else ui.featSeen.open.add(u.id);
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
        const u = ui.selected && B.byId(ui.s.battle, ui.selected);
        if (!wrap || !u) return;
        const [x, y] = cellPx(wrap, u.r, u.c);
        const pad = CELL / 2;
        if (x < wrap.scrollLeft + pad || x > wrap.scrollLeft + wrap.clientWidth - pad || y < wrap.scrollTop + pad || y > wrap.scrollTop + wrap.clientHeight - pad) frameCells([[u.r, u.c]], true);
    }
})(window.WarScreen);
