/* Part of the war games' screen (war/ui/game.js): the command bar (outlook, medal, what is left to do) and the season's review.
   The parts are one screen cut by subject; they share the object ui
   (window.WarScreen), which holds the state more than one part touches and
   the functions and values one part gives the others. */
(function (ui) {
    'use strict';

    const { txt, D, G, B, A, U, S, W, el, svg, link, picture, signed, josa, objectThen, $, stillMotion, glossed, announce, notice, act, trendMark, holdMotion,
        render, foeAs, withSpotlight, meter, tabOf, go } = ui;
    Object.assign(ui, { outlook, doomNote, medalOf, medalIcon, renderCommand, reviewFronts, foughtText, meritsOf, meritList, battleFeats,
        renderReview });

    let reviewGlossed = new Set();   // the review's terms already glossed


    // The season's plan taken whole (2026-11-02): each front against
    // history, the medal it earns (no front behind history, one ahead:
    // ui.medal), the front whose fall ends the war (its defeat line) lost
    // under the plan (doom) or should the season's battle on it be lost
    // (risk), and a front whose city costs dear when it falls (onLost).
    function outlook() {
        const fc = G.forecast(ui.s);
        const def = G.battleOf(ui.s);
        const fronts = Object.entries(fc.fronts).map(([id, f]) => ({ id, d: ui.s.lines[id] + f.change - D.fronts[id].history[ui.s.turn] }));
        const out = { fronts, sum: fronts.reduce((a, x) => a + x.d, 0), doom: null, risk: null, falls: [] };
        out.medal = Boolean(U.medal) && fronts.length > 0 && fronts.every(x => x.d >= 0) && fronts.some(x => x.d > 0);
        for (const [id, f] of Object.entries(fc.fronts)) {
            const front = D.fronts[id];
            const after = ui.s.lines[id] + f.change;
            if (front.defeat && after <= front.defeat.at) out.doom = id;
            else if (front.defeat && def && !def.final && def.front === id && def.reward && def.reward.lostBy && !ui.s.battles[def.id]
                && ui.s.lines[id] + G.outcomeOf(ui.s, id, f.margin + def.reward.lostBy, f.pressure).change <= front.defeat.at) out.risk = id;
            if (front.onLost && after <= front.onLost.at && !ui.s.fallen[id]) out.falls.push(id);
        }
        return out;
    }
    // The city whose fall ends the war, or costs dear, on a front.
    const lastCity = (id, at) => D.fronts[id].cities[at][0];
    // The plan as it stood when the send was pressed with a warning (sendWarning):
    // { key, why, front, text }; a second press sends it, any change to the
    // plan asks again.
    ui.armed = null;
    const planKey = () => JSON.stringify(ui.s.plan);
    ui.planKey = planKey;

    // What the send button warns of before the season goes, the gravest
    // first (2026-12-06, the owner, after a visitor's war lost four times
    // the same way and once with the season's battle won): the war lost
    // under the plan, even should the season's battle be won (doom); the war
    // lost should the battle be lost (risk); divisions kept back while a
    // front would do better with them (idle: a reserve kept on purpose,
    // with no front to gain from it, is not asked about). Null when none.
    // Before any of them, a plan that sends nothing at all (2026-12-31, the
    // owner, after a visitor sent the first season with every division
    // unsent and lost the war four times at its battle): the line says so
    // and how they are sent, on the front that stands worst.
    function sendWarning(look = outlook()) {
        const battle = G.battleOf(ui.s);
        const city = id => josa(lastCity(id, D.fronts[id].defeat.at), '이', '가');
        if (G.free(ui.s) && G.free(ui.s) === ui.s.plan.divisions && G.activeFronts(ui.s).length) {
            return { why: 'unsent', front: look.doom || look.risk || G.activeFronts(ui.s)[0], text: txt('sendWarning.9', josa(U.unit, '을', '를')) };
        }
        if (look.doom) {
            const elsewhere = battle && !battle.final && battle.front !== look.doom;
            return { why: 'doom', front: look.doom, text: elsewhere ? txt('sendWarning.1', josa(battle.title, '을', '를'), city(look.doom)) : txt('renderCommand.12', city(look.doom)) };
        }
        if (look.risk) return { why: 'risk', front: look.risk, text: txt('sendWarning.2', josa(battle.title, '을', '를'), city(look.risk)) };
        const free = G.free(ui.s);
        if (!free) return null;
        const gains = G.activeFronts(ui.s).map(id => ({ id, more: G.stepOf(ui.s, id).more })).filter(x => x.more && x.more <= free);
        // A battle unit those divisions would bring (the front card's 「+k → 합류」).
        const m = G.musterOf(ui.s);
        const join = m && m.def.front in ui.s.plan.alloc ? ui.musterNeed(m.def.front, m) : null;
        const joins = join && join.more <= free ? txt('sendWarning.8', D.fronts[m.def.front].short, U.unit, join.more, join.wait.name) : null;
        if (!gains.length && !joins) return null;
        const parts = [txt('sendWarning.4', U.unit, free)];
        if (gains.length) parts.push(txt('sendWarning.6', gains.map(x => `${D.fronts[x.id].short} +${x.more}`).join(' · ')));
        if (joins) parts.push(joins);
        return { why: 'idle', front: joins ? m.def.front : gains[0].id, text: parts.join(' · ') + txt('sendWarning.7') };
    }
    ui.sendWarning = sendWarning;

    // The doomed front's card, and the battle's that could doom it, say so,
    // in one line (2026-12-04, the owner: no wrap, the city named once):
    // 「이대로면 레닌그라드 함락 · 생산 −10 · 지휘 −10」.
    function doomNote(id, look) {
        const front = D.fronts[id];
        if (look.doom === id) return el('p', { class: 'cw-doom', role: 'note' }, el('strong', {}, txt('doomNote.1', lastCity(id, front.defeat.at))), txt('doomNote.2'));
        if (look.risk === id) return el('p', { class: 'cw-doom is-risk', role: 'note' }, el('strong', {}, txt('doomNote.3', josa(G.battleOf(ui.s).title, '을', '를'), lastCity(id, front.defeat.at))), txt('doomNote.4'));
        if (look.falls.includes(id)) return el('p', { class: 'cw-doom is-fall', role: 'note' }, el('strong', {}, txt('doomNote.5', lastCity(id, front.onLost.at))), (fx => fx.length ? ` · ${fx.map(([k, v]) => `${U.cardStats[k] || k} ${signed(v)}`).join(' · ')}` : null)(Object.entries(front.onLost.effects || {})));
        return null;
    }

    // The season's outlook on the order bar: the doom first, else the
    // fronts against history and the medal the plan would earn.
    function outlookChip(look) {
        const battle = G.battleOf(ui.s);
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
    const missingSteps = () =>[G.incidentsOf(ui.s).some(inc => !G.responseOf(ui.s, inc)) ? [txt('missingSteps.1'), 'cwIncident'] : null, !ui.s.plan.choice ? [txt('missingSteps.2'), 'cwChoice'] : null].filter(Boolean);
    ui.missingSteps = missingSteps;

    function renderCommand() {
        const kept = G.free(ui.s);
        const saved = kept - Math.ceil(kept * D.economy.food.reserveEats);
        const old = $('cwCommand').querySelector('.cw-settle-alert');
        if (old) old.remove();
        // The incident and the fork first (they change what the fronts
        // need), then the fronts. The first left undone is marked as the
        // next. The fronts are done once any division is sent: those kept
        // back are a reserve that eats half.
        const steps = [
            G.incidentsOf(ui.s).length ? { done: G.incidentsOf(ui.s).every(inc => G.responseOf(ui.s, inc)), label: txt('steps.1'), target: 'cwIncident', guide: txt('steps.2') } : null,
            { done: Boolean(ui.s.plan.choice), label: txt('steps.3'), target: 'cwChoice', guide: txt('steps.4') },
            { done: G.allocated(ui.s) > 0, label: `${U.unit} ${G.allocated(ui.s)}/${ui.s.plan.divisions}`, target: 'cwFronts', guide: txt('steps.5', josa(U.unit, '을', '를')) },
        ].filter(Boolean);
        const next = steps.find(x => !x.done);
        // On a phone the tabs stand in for the chips: one with a step left is marked.
        // No card played while one could be: marked too, though the season can go without.
        const left = new Set(steps.filter(x => !x.done).map(x => tabOf($(x.target).closest('[data-pane]').dataset.pane)));
        if (!ui.s.plan.cards.length && G.turnData(ui.s).cards.some(id => G.cardOffered(ui.s, id) && ui.s.plan.command >= D.cards[id].cost)) left.add(tabOf('cards'));
        // Divisions not yet sent keep the operations tab marked (they may stay back as a reserve).
        const unsent = G.free(ui.s);
        if (unsent > 0) left.add(tabOf($('cwFronts').closest('[data-pane]').dataset.pane));
        $('cwTabs').querySelectorAll('button').forEach(b => {
            b.classList.toggle('is-undone', left.has(b.dataset.tab));
            if (left.has(b.dataset.tab)) b.setAttribute('aria-label', txt('renderCommand.1', b.textContent)); else b.removeAttribute('aria-label');
        });
        $('cwTodo').replaceChildren(...steps.map(x => el('button', {
            type: 'button', class: 'cw-todo-item' + (x.done ? ' is-done' : x === next ? ' is-next' : ''), onclick: () => go(x.target),
        }, x.done ? '✓ ' : '', x.label)));
        // The first season says the next step in words, and where it is done.
        const first = G.calendar(ui.s).indexOf(ui.s.turn) === 0;
        let guide = $('cwCommand').querySelector('.cw-guide');
        if (first && !guide) $('cwCommand').prepend(guide = el('button', { type: 'button', class: 'cw-guide' }));
        if (!first && guide) guide.remove();
        $('cwCommand').classList.toggle('has-guide', first);
        if (first) {
            const opsName = ($('cwTabs').querySelector(`[data-tab="${tabOf($('cwFronts').closest('[data-pane]').dataset.pane)}"]`) || { textContent: txt('opsName.1') }).textContent;
            guide.replaceChildren(el('span', {}, txt('renderCommand.2')), next ? next.guide
                : unsent > 0 ? txt('renderCommand.3', U.unit, unsent, opsName)
                    : txt('renderCommand.4', (G.nextBattleOf(ui.s) ? G.nextBattleOf(ui.s).settle : txt('renderCommand.5')).replace(/\s*→$/, '')));
            guide.onclick = () => next ? go(next.target) : unsent > 0 ? go('cwFronts') : $('cwSettle').focus();
        }
        const missing = missingSteps().map(([label]) => label);
        $('cwCommandNote').textContent = missing.length ? txt('renderCommand.6', window.WarDom.joined(missing, txt('renderCommand.7')))
            : txt('renderCommand.8', U.food, G.forecast(ui.s).supply.need) + (saved > 0 ? txt('renderCommand.9', saved) : '');
        // The plan's outlook beside it: the war lost, or the fronts against history.
        const look = outlook();
        const old2 = $('cwOutlook');
        if (old2) old2.remove();
        const chip = outlookChip(look);
        chip.id = 'cwOutlook';
        $('cwCommandNote').before(chip);
        if (ui.armed && ui.armed.key !== planKey()) ui.armed = null;
        // Pressed before the season is ready, it says what is missing and goes there.
        $('cwSettle').classList.toggle('is-waiting', !G.canSettle(ui.s));
        $('cwSettle').classList.toggle('is-armed', ui.armed !== null);
        $('cwSettle').textContent = ui.armed ? txt('renderCommand.10') : G.nextBattleOf(ui.s) ? G.nextBattleOf(ui.s).settle : txt('renderCommand.11');
        if (ui.armed) $('cwCommand').prepend(el('p', { class: 'cw-settle-alert', role: 'alert' }, ui.armed.text));
    }

    function reviewFronts() {
        const r = ui.s.records[ui.s.records.length - 1];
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
        const def = G.battleOf(ui.s);
        const r = def && !def.final && ui.s.battles[def.id];
        if (!r) return null;
        const v = G.battleResult(ui.s, def.front);
        const result = foughtText(r);
        // A battle with a reward moves its front's strength; one that opens
        // a front's last cities says what it decided.
        const effect = def.reward ? [` · ${D.fronts[def.front].name} ${W.strength} `, v ? signed(v.v) : r.result === 'won' && def.reward.quick ? txt('effect.1', def.reward.quick, def.reward.quickBy) : txt('effect.2')] : [` · ${def.outcome[r.result === 'won' ? 'won' : 'lost']}`];
        return el('div', { class: 'cw-history' },
            el('p', { class: 'games-kicker' }, def.title),
            el('p', {}, el('strong', {}, result), ...effect, battleFeats(def, r)),
            meritList(meritsOf(def, ui.s.battle, r), 'is-review'),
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
    ui.meritStars = meritStars;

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
            ui.s.captured ? el('p', {}, el('strong', {}, txt('spoilsOf.2', U.unit, ui.s.captured))) : null);
    }

    // The season told as the fronts' dispatches (2026-11-02): on each front
    // fought, what changed hands and who took it, then where history stood;
    // a headline of the cities taken and lost. The map and the meters show
    // the same in dots; this says it in words, with the enemy by name.
    function dispatchOf(r) {
        const threats = G.threatsOf(ui.s);
        const taken = [], fell = [];
        const rows = Object.entries(r.fronts).map(([id, f]) => {
            const front = D.fronts[id];
            const names = (a, b) => front.cities.slice(a, b).map(c => c[0]).join('·');
            const fid = ((threats[id] || {}).foes || [])[0];
            const foe = fid ? foeAs(fid, id).short : U.enemy;
            let what;
            // A city the Reds held when the war began is retaken; one past it, taken.
            const back = f.after <= D.startLines[id];
            if (f.after > f.before) { what = objectThen(names(f.before, f.after), back ? txt('rows.9') : txt('rows.10')); taken.push([names(f.before, f.after), back]); }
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
        const t = G.turnData(ui.s);
        const r = ui.s.records[ui.s.records.length - 1];
        const c = t.choice;
        const mine = c.options.find(o => o.id === r.choice);
        const theirs = c.options.find(o => o.id === c.history);
        const same = r.choice === c.history;
        const next = ui.s.phase === 'battle'
            ? el('button', { type: 'button', class: 'cw-primary', onclick: () => { ui.reviewSeen = true; ui.historyMap = false; S.play('battle'); render(); $('cwBattle').scrollIntoView({ block: 'start' }); } }, ui.s.battle.def.open)
            : el('button', { type: 'button', class: 'cw-primary', onclick: () => { act('next'); ui.historyMap = false; render(); $('cwPlay').scrollIntoView({ block: 'start' }); holdMotion(); announce(`${G.turnData(ui.s).date} ${G.turnData(ui.s).title}`); } }, txt('next.2'));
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
                    medalIcon('is-big'), el('span', {}, el('strong', {}, U.medal.name), el('small', {}, txt('reviewItems.6', U.medal.rule, ui.s.records.filter(medalOf).length)))) : null),
            medalOf(r) && ui.s.records.filter(medalOf).length === 1 && U.medal.note ? el('p', { class: 'cw-note' }, U.medal.note) : null,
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
            ...G.mobilizeSources(ui.s).map(x => chip(`${x.label} · ${U.unit} ${signed(x.n)}`, x.n)),
            ...(D.leaders.fewer || []).filter(f => G.when(ui.s, f.when)).map(f => chip(`${U.leader} −${f.n}`, -f.n)),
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
    ui.answeredIn = answeredIn;
})(window.WarScreen);
