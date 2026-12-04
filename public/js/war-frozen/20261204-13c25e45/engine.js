/* global module, require */
/* The campaign engine of the war games: seasons on a strategic map, fronts
   as chains of cities, divisions, leaders and cards sent against each
   front's pressure, a fork and incidents each season, the war compared
   with history's. Deterministic, no DOM: the same decisions always give
   the same war, so a save is the decision log and restore() replays it.

   WarEngine.create(scenario) gives a game for one scenario (its data and
   rules; schema in dev_docs/war-engine.md, the first one is
   public/js/war/scenarios/civil-war.js). Works in the browser (window.WarEngine)
   and in Node (scripts/test-*.js).

   Rules generations (s.rules, kept in the save so an old save replays as
   it was played): 1 the base; 2 divisions moved by rail between fronts
   bring half their share and the plan opens with last season's placements;
   3 the battles' feats and surrenders, and the spoils of a broken enemy;
   4 a leader goes only to a front with divisions, and is recalled when
   its last division leaves; 5 the season's upkeep (the cities' hunger,
   the party's quarrels), a front's gains move the stats once a season
   by the net, and the data's other `rules` conditions (cond.js); 6 a
   front's last cities (cap) open only to the battle its choice brings,
   and taking them pays the cap's reward; 7 the data's content marked
   rules 7 (a season's second incident, a battle in the first season); 8 a
   threat's own trait for one of its attackers (`traits`: the same army
   under another commander), and its `as` in the trait's name; 9 a front
   follows history's advance in full only on a fight not lost, a lost one
   in the share its strength makes of the pressure (no free advance), and its distance from history's line
   moves the next fight's pressure once it is STANDING_FROM cities or more
   (STANDING per city, ±STANDING_MAX); 10 the 1st Cavalry Army is one
   army, sent with its card to one front a season, not +4 on three; 11 the
   data's content marked rules 11 (a battle in the opening season, one
   history lost: its reward pays a win, wonBy); 12 a battle unit's own
   `rules` (what a generation changed in it: battle.js start) — the civil
   war's defenders take the field (role field) instead of standing to be
   struck. 13 and 14 are the civil war's boards marked so (Perekop's fog and
   battery, Tsaritsyn's strengths); 15 an incident's answer may add to our
   own strength on a front (`strength: { front: n }`, as `pressure` adds to
   the enemy's); 16 the civil war's boards marked so (Warsaw: the Wkra and
   Sikorski's army to the north-west), a board's own `generations`.

   A generation is the engine's: it changes what the code does for every
   scenario. A change to one scenario's own data that would replay an old
   save differently is that scenario's edition instead (D.edition, s.edition,
   kept in the save beside rules; the condition key `edition`), so one war's
   balance never moves another's generation. A new optional field that no
   old save could have met needs neither. */
(function (root) {
    'use strict';

    const node = typeof module === 'object' && module.exports;
    const Battle = node ? require('./battle.js') : root.WarBattle;
    const Cond = node ? require('./cond.js') : root.WarCond;

    const RULES = 16;
    const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
    const round1 = v => Math.round(v * 10) / 10;
    const signed = n => (n < 0 ? '−' : '+') + Math.abs(n);
    // A text with {name} slots filled from vars.
    const fmt = (text, vars) => text.replace(/\{(\w+)\}/g, (_, k) => (k in vars ? vars[k] : `{${k}}`));

    function create(D) {
        const X = D.texts;
        const O = D.outcome;
        const ECON = D.economy;
        const FOOD = ECON.food;
        const STATS = Object.keys(ECON.stats);
        const statRange = id => [ECON.stats[id].min ?? 0, ECON.stats[id].max ?? 100];
        // The order the season's stat changes land in; 'cities' is where a
        // city's fall or recapture applies its effects (onLost).
        const SETTLE_ORDER = ECON.settleOrder || STATS.concat('cities');
        const EDITION = D.edition || 1;

        function commandOf(value) {
            return D.command.tiers.find(([min]) => value >= min)[1];
        }

        // rules: the save's generation (see above), so its logged orders
        // replay as they were.
        // edition: the save's edition of this scenario's data (D.edition, 1
        // when the scenario has none).
        function start(rules = RULES, edition = EDITION) {
            const stats = {};
            for (const id of STATS) stats[id] = ECON.stats[id].start;
            const s = {
                version: D.saveVersion, rules, edition, turn: 0, phase: 'plan', lastAlloc: {},
                stats, food: FOOD.start,
                flags: {}, lines: Object.assign({}, D.startLines),
                fallen: {}, deserted: 0, unrest: 0, captured: 0, momentum: {}, pursuit: {}, used: {},
                records: [], log: [], battle: null, battles: {}, outcome: null,
            };
            s.turn = calendar(s)[0];
            enterTurn(s);
            return s;
        }

        function turnData(s) { return D.turns[s.turn]; }

        // The seasons a war plays: those whose condition (when, the rules
        // generation) holds; a newer calendar may split an older season in
        // two, so s.turn is the season's index in D.turns, not its count.
        const calendars = {};
        function calendar(s) {
            const key = `${s.rules}:${s.edition || 1}`;
            if (!calendars[key]) calendars[key] = D.turns.map((t, i) => i).filter(i => !D.turns[i].when || Cond.holds(s, D.turns[i].when, {}));
            return calendars[key];
        }
        const nextTurn = s => calendar(s).find(i => i > s.turn);
        // The season before, on history's clock: the latest one listed
        // earlier that ended before this one did (a split season's halves
        // and the older whole share their end), -1 for the first.
        const endOf = t => t.end[0] * 12 + t.end[1];
        function prevOf(turn) {
            for (let j = turn - 1; j >= 0; j--) if (endOf(D.turns[j]) < endOf(D.turns[turn])) return j;
            return -1;
        }
        const historyBefore = (id, turn) => (prevOf(turn) < 0 ? D.startLines[id] : D.fronts[id].history[prevOf(turn)]);

        // A condition (war/cond.js) asked of the war now.
        function when(s, cond, ctx) {
            return Cond.holds(s, cond, Object.assign({ turnId: turnData(s).id, free: s.plan ? free(s) : 0 }, ctx));
        }

        // The season's threats, plus those a choice brought on (a beaten
        // enemy regrouping where the pursuit stopped): an extra threat
        // fills a front the season leaves quiet, for the seasons it names.
        function threatsOf(s) {
            const t = turnData(s);
            const threats = Object.assign({}, t.threats);
            // A threat's `rules` holds what a later generation changed in it
            // ({ 10: { pressure: 4 } }); the latest one the save has wins.
            for (const [id, th] of Object.entries(threats)) {
                const gen = Object.keys(th.rules || {}).map(Number).filter(n => (s.rules || 1) >= n).sort((a, b) => b - a)[0];
                if (gen) threats[id] = Object.assign({}, th, th.rules[gen]);
            }
            // The enemy's commanders (from the edition `commandersFrom`): the
            // scenario's `leads` names the one on a front that season
            // ({ season: { front: 'id' | { lead: 'id', pressure… } } }, what
            // else his being there changes beside it).
            const leads = D.leads && (s.edition || 1) >= (D.commandersFrom || Infinity) ? D.leads[t.id] : null;
            for (const [id, v] of Object.entries(leads || {})) {
                if (!threats[id]) continue;
                // (An entry's own `editions: { n: { pressure… } }`: what a later edition changed beside him.)
                const { editions, ...own } = typeof v === 'string' ? { lead: v } : v;
                const later = Object.keys(editions || {}).map(Number).filter(n => (s.edition || 1) >= n).sort((x, y) => x - y).map(n => editions[n]);
                threats[id] = Object.assign({}, threats[id], own, ...later);
            }
            for (const x of D.extraThreats || []) {
                if (x.pressure[t.id] && !threats[x.front] && when(s, x.when)) {
                    threats[x.front] = { pressure: x.pressure[t.id], foes: x.foes, text: x.text, who: x.who };
                }
            }
            // A named leader who takes the enemy commander's rule off his
            // front (unlead): the threat keeps who he is as `unled`, by whom.
            if (s.plan && s.plan.commissar) {
                for (const [id, th] of Object.entries(threats)) {
                    const p = personOf(s.plan.commissar[id]);
                    if (p && p.unlead && th.lead) threats[id] = Object.assign({}, th, { unled: th.lead, unledBy: s.plan.commissar[id] });
                }
            }
            return threats;
        }

        function activeFronts(s) {
            const threats = threatsOf(s);
            return D.frontOrder.filter(id => threats[id]);
        }

        // A division's quality: the base, and what choices made of it.
        function quality(s) {
            let q = D.quality.base;
            for (const m of D.quality.mods || []) q += when(s, m.when) ? m.add : 0;
            return q;
        }

        // Where the season's divisions come from, for the army panel.
        function mobilizeSources(s) {
            const sources = [];
            const add = (label, n) => { if (n) sources.push({ label, n }); };
            for (const src of D.mobilize.sources) {
                if (!when(s, src.when)) continue;
                if (src.stat) {
                    const value = s.stats[src.stat];
                    add(fmt(src.label, { value }), Math.round((value - src.base) / src.per));
                } else if (src.fallen) add(src.label, s.fallen[src.fallen] ? src.n : 0);
                else if (src.from === 'deserted') add(src.label, -s.deserted);
                else if (src.from === 'unrest') add(src.label, -s.unrest);
                else if (src.from === 'captured') add(src.label, s.captured);
                else if (Number.isInteger(src.n)) add(src.label, src.n);
                else throw new Error(`unknown mobilize source ${JSON.stringify(src)}`);
            }
            return sources;
        }

        function leadersOf(s, t) {
            let n = t.commissars;
            for (const f of D.leaders.fewer || []) if (when(s, f.when)) n -= f.n;
            return Math.max(0, n);
        }

        // ── Named leaders (D.leaders.people, while D.leaders.peopleWhen holds) ──
        // Each person serves in the seasons he names (`turns`) and does what
        // his fields say on the front he is sent to:
        //   strength n      his weight there (else D.leaders.strength); at: { front: n } on a front of his own
        //   stats { k: n }  what sending him costs each season (as a card's)
        //   unlead true     the enemy commander's rule on his front is off this season
        //   cushion n       a fight lost there loses n city fewer
        //   arms { kind: n } the season's battle on his front: the player's units of that kind attack +n
        //   steady n        the season's battle on his front: the units marked lead defend n more (beside the leader's +1)
        //   cards { id: n } that card sent to his front weighs n more
        //   lost { k: n }   a fight lost there moves these stats (lostLabel)
        //   pin { front }   he takes a seat whatever the player plans: on that front
        //                   while it fights, else where the player puts him (he cannot be recalled)
        // A seat left over when the season has fewer people than seats is a
        // nameless leader (true in s.plan.commissar), as before.
        const PEOPLE = (D.leaders && D.leaders.people) || {};
        const named = s => Boolean(D.leaders.people) && when(s, D.leaders.peopleWhen);
        const personOf = who => (typeof who === 'string' && PEOPLE[who]) || null;
        const pinnedId = who => Boolean(personOf(who) && personOf(who).pin);
        function peopleOf(s) {
            if (!named(s)) return [];
            const t = turnData(s).id;
            const ids = Object.keys(PEOPLE).filter(id => (PEOPLE[id].turns || []).includes(t));
            return ids.filter(pinnedId).concat(ids.filter(id => !pinnedId(id)));
        }
        // A leader's weight on a front (a person's, or the nameless one's).
        function leaderStrength(who, front) {
            const p = personOf(who);
            if (!p) return D.leaders.strength;
            return p.at && p.at[front] !== undefined ? p.at[front] : (p.strength !== undefined ? p.strength : D.leaders.strength);
        }
        // Where a person sits this season, or null.
        const seatOf = (s, who) => Object.keys(s.plan.commissar).find(f => s.plan.commissar[f] === who) || null;
        // A pinned person on his own front, fighting this season: he cannot move.
        const fixedHere = (s, who) => pinnedId(who) && personOf(who).pin.front && s.plan.commissar[personOf(who).pin.front] === who;
        // The seats left for nameless leaders: those the season's people cannot fill.
        const namelessSeats = s => Math.max(0, s.plan.commissars - peopleOf(s).length);
        // The person (or nameless seat, true) that `true` sends to a front:
        // the free one who weighs most there (with the cards sent there),
        // people before the nameless.
        function pickFor(s, front) {
            const free = peopleOf(s).filter(id => !seatOf(s, id));
            // (His weight there with the cards already sent there.)
            const weight = who => leaderStrength(who, front) + s.plan.cards.filter(c => c.target === front).reduce((n, c) => n + ((personOf(who).cards || {})[c.id] || 0), 0);
            free.sort((a, b) => weight(b) - weight(a));
            if (free.length) return free[0];
            const nameless = Object.values(s.plan.commissar).filter(v => v === true).length;
            return nameless < namelessSeats(s) ? true : null;
        }
        // The season's pinned people take their seats as it opens.
        function seatPinned(s) {
            for (const id of peopleOf(s).filter(pinnedId)) {
                if (commissarsUsed(s) >= s.plan.commissars) break;
                const fronts = activeFronts(s);
                const want = personOf(id).pin.front;
                const threats = threatsOf(s);
                const at = fronts.includes(want) && !s.plan.commissar[want] ? want
                    : fronts.filter(f => !s.plan.commissar[f]).sort((a, b) => threats[b].pressure - threats[a].pressure)[0];
                if (at) s.plan.commissar[at] = id;
            }
        }

        function enterTurn(s) {
            const t = turnData(s);
            const sources = mobilizeSources(s);
            let divisions = t.mobilize + sources.reduce((a, x) => a + x.n, 0);
            if (divisions < D.mobilize.min) { sources.push({ label: D.mobilize.minLabel, n: D.mobilize.min - divisions }); divisions = D.mobilize.min; }
            s.plan = null;
            s.plan = {
                divisions, command: commandOf(s.stats[D.command.stat]), commissars: leadersOf(s, t), sources,
                alloc: {}, commissar: {}, cards: [], choice: null, responses: {},
            };
            for (const id of activeFronts(s)) { s.plan.alloc[id] = 0; s.plan.commissar[id] = false; }
            // The divisions stay where they fought last season unless moved:
            // the plan opens with last season's placements on the fronts still
            // fighting, trimmed from the largest when the army shrank.
            if (s.rules >= 2) {
                for (const id of activeFronts(s)) s.plan.alloc[id] = s.lastAlloc[id] || 0;
                trim(s, divisions);
            }
            if (named(s)) seatPinned(s);
            s.phase = 'plan';
        }

        // Under rules 2 the plan opens full, so a pool that shrinks (a choice,
        // an answer or a card that takes divisions) takes them back from the
        // largest placement first instead of refusing. False when it cannot.
        function trim(s, pool) {
            if (allocated(s) <= pool) return true;
            if (s.rules < 2 || pool < 0) return false;
            while (allocated(s) > pool) {
                const top = Object.keys(s.plan.alloc).sort((a, b) => s.plan.alloc[b] - s.plan.alloc[a])[0];
                s.plan.alloc[top] -= 1;
                recall(s, top);
            }
            return true;
        }

        // Where each front's divisions come from under the plan: kept there
        // from last season (stay), newly raised or out of reserve (fresh), or
        // moved by rail from another front (moved). Fresh divisions go first to
        // the front furthest short (by the margin a moved division would leave),
        // so the player never loses by the order they were placed in.
        function transfersOf(s, margins) {
            const ids = activeFronts(s);
            const out = {};
            for (const id of ids) {
                const d = s.plan.alloc[id];
                const stay = s.rules >= 2 ? Math.min(d, s.lastAlloc[id] || 0) : d;
                out[id] = { stay, fresh: 0, moved: d - stay };
            }
            if (s.rules < 2) return out;
            const held = Object.values(s.lastAlloc).reduce((a, b) => a + b, 0);
            let fresh = Math.max(0, s.plan.divisions - held);
            while (fresh > 0) {
                const open = ids.filter(id => out[id].moved > 0);
                if (!open.length) break;
                open.sort((a, b) => (margins[a] - out[a].moved) - (margins[b] - out[b].moved) || ids.indexOf(a) - ids.indexOf(b));
                out[open[0]].moved -= 1;
                out[open[0]].fresh += 1;
                fresh -= 1;
            }
            return out;
        }

        function allocated(s) {
            return Object.values(s.plan.alloc).reduce((a, b) => a + b, 0);
        }

        function free(s) { return s.plan.divisions - allocated(s); }

        function commissarsUsed(s) {
            return Object.values(s.plan.commissar).filter(Boolean).length;
        }

        // ── Decisions (each is logged; restore replays them) ──

        function setAlloc(s, front, n) {
            if (s.phase !== 'plan' || !(front in s.plan.alloc) || !Number.isInteger(n) || n < 0) return false;
            const others = allocated(s) - s.plan.alloc[front];
            if (others + n > s.plan.divisions) return false;
            s.plan.alloc[front] = n;
            recall(s, front);
            return true;
        }

        // Under rules 4 a leader serves with divisions: a front left with
        // none sends its leader back to the pool.
        // (A pinned person stays.)
        function recall(s, front) {
            if (s.rules >= 4 && !s.plan.alloc[front] && !pinnedId(s.plan.commissar[front])) s.plan.commissar[front] = false;
        }

        // A plan tried with `n` divisions on a front, as sending them would
        // leave it (the leader recalled with the last one), then put back:
        // fn's answer. For the screen's 「결과 그대로」 and the like.
        function tryAlloc(s, front, n, fn) {
            const alloc = s.plan.alloc[front], lead = s.plan.commissar[front];
            s.plan.alloc[front] = n;
            recall(s, front);
            try { return fn(); } finally { s.plan.alloc[front] = alloc; s.plan.commissar[front] = lead; }
        }

        // The fewest more divisions that give a front a better result, and
        // how many it could spare without a worse one: tried on the plan as
        // the alloc order would leave it (the leader goes with the last
        // division, so a spare that would take him is no spare), supply and
        // the railway counted. A result is the cities, then the enemy's
        // momentum and the pursuit it leaves for the next fight. On the
        // season's battle front a spare division must not send a unit home
        // from the board either.
        function stepOf(s, id) {
            const n = s.plan.alloc[id];
            const rank = r => [r.change, -(r.momentum || 0), r.pursuit || 0];
            const cmp = (a, b) => a[0] - b[0] || a[1] - b[1] || a[2] - b[2];
            const at = k => tryAlloc(s, id, k, () => {
                const fc = forecast(s);
                const battle = battleOf(s);
                const m = battle && battle.front === id ? musterOf(s, fc) : null;
                return { rank: rank(fc.fronts[id]), units: m ? m.units.filter(u => u.joins).length : 0 };
            });
            const now = at(n);
            let more = null;
            for (let k = 1; k <= s.plan.divisions; k++) if (cmp(at(n + k).rank, now.rank) > 0) { more = k; break; }
            let spare = 0;
            while (spare < n) {
                const r = at(n - spare - 1);
                if (cmp(r.rank, now.rank) !== 0 || r.units !== now.units) break;
                spare++;
            }
            return { more, spare };
        }

        function setCommissar(s, front, on) {
            if (s.phase !== 'plan' || !(front in s.plan.commissar)) return false;
            if (named(s)) return seatLeader(s, front, on);
            if (on && !s.plan.commissar[front] && commissarsUsed(s) >= s.plan.commissars) return false;
            if (on && s.rules >= 4 && !s.plan.alloc[front]) return false;
            s.plan.commissar[front] = Boolean(on);
            return true;
        }

        // Whether setCommissar would take this order now (tried and put back), for the screen.
        function canSeat(s, front, on) {
            if (s.phase !== 'plan' || !(front in s.plan.commissar)) return false;
            const was = Object.assign({}, s.plan.commissar);
            const ok = setCommissar(s, front, on);
            s.plan.commissar = was;
            return ok;
        }

        // A seat under named leaders. on: false recalls whoever is there (not
        // a pinned one); true sends the free leader who weighs most there
        // (pickFor); a person's id sends him (from where he sat, unless he is
        // fixed there); '*' a nameless leader, while a seat is left for one.
        function seatLeader(s, front, on) {
            const here = s.plan.commissar[front];
            if (on === false) {
                if (pinnedId(here)) return false;
                s.plan.commissar[front] = false;
                return true;
            }
            if (on === true && here) return true;
            const who = on === true ? pickFor(s, front) : on === '*' ? true : on;
            if (who === null || who === undefined) return false;
            if (who === true) {
                const nameless = Object.values(s.plan.commissar).filter(v => v === true).length;
                if (here === true || nameless >= namelessSeats(s)) return here === true;
            } else if (!peopleOf(s).includes(who)) return false;
            if (here === who) return true;
            if (pinnedId(here)) return false;
            const from = who === true ? null : seatOf(s, who);
            if (from && fixedHere(s, who)) return false;
            let used = commissarsUsed(s) - (here ? 1 : 0) - (from ? 1 : 0);
            // A single seat taken elsewhere: the one sent now takes it (the other comes back), unless that one is pinned.
            // (Only for a person named: `true` asks for a free seat.)
            const bump = who !== true && on !== true && used >= s.plan.commissars && s.plan.commissars === 1
                ? Object.keys(s.plan.commissar).find(f => f !== front && s.plan.commissar[f] && !pinnedId(s.plan.commissar[f])) : null;
            if (bump) used -= 1;
            if (used >= s.plan.commissars) return false;
            if (s.rules >= 4 && !s.plan.alloc[front] && !pinnedId(who)) return false;
            if (from) s.plan.commissar[from] = false;
            if (bump) s.plan.commissar[bump] = false;
            s.plan.commissar[front] = who;
            return true;
        }

        function cardOffered(s, id) {
            const card = D.cards[id];
            if (!card || !turnData(s).cards.includes(id)) return false;
            if (card.flag && s.flags[card.flag]) return false;
            if (card.requires && !s.flags[card.requires]) return false;
            if (card.when && !when(s, card.when)) return false;
            if (barred(s, id)) return false;
            return true;
        }

        // A card an incident's answer rules out: for the rest of the war once
        // the season is sent, and already while that answer is chosen.
        function barred(s, id) {
            if (s.flags['bar:' + id]) return true;
            return responsesOf(s).some(r => r.bars && r.bars.includes(id));
        }

        // The season's incidents (one, or a list; one with a condition, when,
        // only while it holds) and the answer chosen to each, if any.
        function incidentsOf(s) {
            return [].concat(turnData(s).incident || []).filter(inc => !inc.when || when(s, inc.when));
        }
        function responseOf(s, inc) {
            const id = s.plan && s.plan.responses[inc.id];
            return id ? inc.options.find(o => o.id === id) : null;
        }
        function responsesOf(s) { return incidentsOf(s).map(inc => responseOf(s, inc)).filter(Boolean); }
        const answered = s => incidentsOf(s).every(inc => Boolean(responseOf(s, inc)));

        // A card's effect on a stat; one that escalates costs more each time
        // it is played (an amnesty, as deserters learn that desertion goes
        // unpunished).
        function cardStat(s, card, id, stat) {
            const base = card[stat] || 0;
            return card.escalates ? base * ((s.used[id] || 0) + 1) : base;
        }

        function canPlay(s, id, target) {
            const card = D.cards[id];
            if (s.phase !== 'plan' || !cardOffered(s, id)) return false;
            if (s.plan.cards.some(c => c.id === id)) return false;
            if (s.plan.command < card.cost) return false;
            if (card.target === 'front' && !(target in s.plan.alloc)) return false;
            if (card.fronts && !card.fronts.includes(target)) return false;
            if (card.divisions < 0 && (s.rules < 2 ? free(s) : s.plan.divisions) < -card.divisions) return false;
            if (card.needs === 'unrest' && !s.unrest) return false;
            return true;
        }

        // Divisions a card adds to this season's pool when played: its own,
        // or for one that needs unrest (the Cheka) half of those the risings
        // tie down.
        function cardDivisions(s, card) {
            return card.needs === 'unrest' ? Math.ceil(s.unrest / 2) : (card.divisions || 0);
        }

        function playCard(s, id, target) {
            if (!canPlay(s, id, target)) return false;
            const card = D.cards[id];
            s.plan.command -= card.cost;
            s.plan.divisions += cardDivisions(s, card);
            trim(s, s.plan.divisions);
            s.plan.cards.push({ id, target: card.target === 'front' ? target : null });
            return true;
        }

        function unplayCard(s, id) {
            if (s.phase !== 'plan') return false;
            const i = s.plan.cards.findIndex(c => c.id === id);
            if (i < 0) return false;
            const card = D.cards[id];
            // Taking back recruits the player has already sent to a front would
            // leave the allocation over the pool.
            const added = cardDivisions(s, card);
            if (added > 0 && !trim(s, s.plan.divisions - added)) return false;
            s.plan.cards.splice(i, 1);
            s.plan.command += card.cost;
            s.plan.divisions -= added;
            return true;
        }

        // A fork's or an incident's option as the save's edition has it:
        // `editions: { n: { … } }` holds what edition n changed in it (its
        // words, when an edition's board answers it differently).
        function optionOf(s, o) {
            if (!o || !o.editions) return o;
            const ed = s.edition || 1;
            return Object.assign({}, o, ...Object.keys(o.editions).map(Number).filter(n => ed >= n).sort((a, z) => a - z).map(n => o.editions[n]));
        }

        function choose(s, optionId) {
            if (s.phase !== 'plan') return false;
            const opt = optionOf(s, turnData(s).choice.options.find(o => o.id === optionId));
            if (!opt) return false;
            const prev = s.plan.choice && optionOf(s, turnData(s).choice.options.find(o => o.id === s.plan.choice));
            const delta = (prev ? -(prev.divisions || 0) : 0) + (opt.divisions || 0);
            if (!trim(s, s.plan.divisions + delta)) return false;
            s.plan.divisions += delta;
            s.plan.choice = optionId;
            return true;
        }

        // An incident of the season is answered like the fork: its divisions
        // join or leave the pool, and an answer that rules out a card in play
        // waits until the card is taken back.
        function respond(s, optionId) {
            if (s.phase !== 'plan') return false;
            const inc = incidentsOf(s).find(x => x.options.some(o => o.id === optionId));
            if (!inc) return false;
            const opt = inc.options.find(o => o.id === optionId);
            if ((opt.bars || []).some(id => s.plan.cards.some(c => c.id === id))) return false;
            const prev = responseOf(s, inc);
            const delta = (prev ? -(prev.divisions || 0) : 0) + (opt.divisions || 0);
            if (!trim(s, s.plan.divisions + delta)) return false;
            s.plan.divisions += delta;
            s.plan.responses[inc.id] = optionId;
            return true;
        }

        // ── Settlement ──

        // The strength each active front would bring, and the pressure against
        // it, under the current plan. Shared by the forecast and the settlement.
        function forecast(s) {
            const supply = supplyOf(s);
            // A division's share: its quality, less what hunger takes.
            const perDivision = quality(s) * (FOOD.fed + (1 - FOOD.fed) * supply.ratio);
            // Fresh divisions go where they matter most, judged on the margin
            // before the railway's cost.
            const before = forecastWith(s, null, perDivision);
            const transfers = transfersOf(s, Object.fromEntries(Object.entries(before).map(([id, f]) => [id, f.margin])));
            return { fronts: forecastWith(s, transfers, perDivision), supply };
        }

        // Cards whose calm (fewer enemies willing to fight on some fronts)
        // holds this season: played now, or played last season.
        function calmCards(s) {
            return Object.keys(D.cards).filter(id => D.cards[id].calm
                && (s.plan.cards.some(c => c.id === id) || s.flags['calm:' + id] === s.turn));
        }

        // transfers: where each front's divisions come from (transfersOf), or
        // null to count every division whole.
        //
        // The order things are added is the order the card lists them:
        // strength — moved divisions, the leader, cards on the front, the
        // scenario's modifiers, the season's battle, the modifiers marked
        // afterBattle; pressure — the threat, the enemy's momentum, the
        // pursuit, the pressure modifiers, the incident's answer, the
        // attackers' traits, a calm.
        function forecastWith(s, transfers, perDivision) {
            const threats = threatsOf(s);
            const out = {};
            const shifts = shiftsOf(s, threats);
            for (const id of activeFronts(s)) {
                const threat = threats[id];
                const d = s.plan.alloc[id];
                const tr0 = transfers ? transfers[id] : { stay: d, fresh: 0, moved: 0 };
                let strength = d * perDivision;
                // What else adds to (or takes from) the strength, as words and
                // as { kind, label, v } for the card's marks.
                const parts = [], bonuses = [];
                const add = (kind, label, v) => {
                    strength += v;
                    bonuses.push({ kind, label, v });
                    parts.push(`${label} ${v < 0 ? '−' : '+'}${Math.abs(v)}`);
                };
                // Divisions moved by rail from another front bring a share.
                if (tr0.moved) add('rail', fmt(X.moved, { n: tr0.moved }), -round1(tr0.moved * perDivision * (1 - O.transfer)));
                if (s.plan.commissar[id]) {
                    // A named leader by his name, with what he adds to the cards sent here.
                    const p = personOf(s.plan.commissar[id]);
                    const extra = p && p.cards ? s.plan.cards.filter(c => c.target === id).reduce((a, c) => a + (p.cards[c.id] || 0), 0) : 0;
                    add('commissar', p ? p.who[0] : X.leader, p ? leaderStrength(s.plan.commissar[id], id) + extra : D.leaders.strength);
                }
                // The enemy commander's rule on this front (leadOf), where it
                // is more than pressure: fx, what it does to the outcome.
                const fx = fxOf(s, id, threat);
                for (const c of s.plan.cards) {
                    const card = D.cards[c.id];
                    // (An emptied first line, fx.hollow: a card's weight falls by half.)
                    if (card.bonus && c.target === id) add(c.id, card.title, fx && fx.hollow ? Math.ceil(card.bonus / 2) : card.bonus + ((fx && fx.brittle) || 0));
                }
                let pressure = threat.pressure;
                const pressureParts = [];
                if (s.momentum[id]) { pressure += s.momentum[id]; pressureParts.push(fmt(X.momentumPart, { n: s.momentum[id] })); }
                const pursuitIn = Math.min(pressure, s.pursuit[id] || 0);
                if (pursuitIn) { pressure -= pursuitIn; pressureParts.push(fmt(X.pursuitPart, { n: pursuitIn })); }
                // A battle won quickly the season before on this front
                // still tells (its reward's carry: { pressure, edition }):
                // the enemy it broke is that much weaker here.
                const carried = carryOf(s, id);
                if (carried && pressure > 0) {
                    const by = Math.min(pressure, carried.by);
                    pressure -= by;
                    pressureParts.push(`${carried.label} −${by}`);
                }
                // Rules 9: an enemy who holds more than he did in history is
                // that much stronger here, one held back that much weaker.
                const standing = standingOf(s, id);
                if (standing) { pressure = Math.max(0, pressure + standing); pressureParts.push(fmt(standing > 0 ? X.behindPart : X.aheadPart, { n: Math.abs(standing) })); }
                const modify = late => {
                    for (const m of D.modifiers || []) {
                        if (Boolean(m.afterBattle) !== late || !(m.fronts || [m.front]).includes(id) || !when(s, m.when, { front: id })) continue;
                        if (m.strength) add('other', m.label, m.strength);
                        if (m.pressure) { pressure += m.pressure; pressureParts.push(`${m.label} ${signed(m.pressure)}`); }
                    }
                };
                modify(false);
                // A battle fought this season on this front.
                const battle = battleResult(s, id);
                if (battle) add('battle', battle.label, battle.v);
                modify(true);
                // The season's incidents, as answered.
                // (Rules 15: an answer may also add to our own strength.)
                for (const inc of incidentsOf(s)) {
                    const answer = responseOf(s, inc);
                    if (!answer) continue;
                    if (s.rules >= 15 && answer.strength && answer.strength[id]) add('other', inc.title, answer.strength[id]);
                    if (!answer.pressure || !answer.pressure[id]) continue;
                    pressure += answer.pressure[id];
                    pressureParts.push(`${inc.title} ${signed(answer.pressure[id])}`);
                }
                // A commander who strikes the thinner of his fronts (shift): his weight comes here from there, or goes.
                for (const sh of shifts.filter(x => x.from === id || x.to === id)) {
                    const by = sh.to === id ? sh.by : -Math.min(pressure, sh.by);
                    pressure += by;
                    pressureParts.push(`${sh.name} ${signed(by)}`);
                }
                // The attackers' traits: what each brings, and what blunts it.
                const traits = traitsOn(s, id, threat);
                for (const tr of traits.filter(x => x.on && !x.kind)) {
                    pressure += tr.by;
                    pressureParts.push(`${tr.short} ${signed(tr.by)}`);
                }
                // A calm on the front: this season and the next.
                for (const cid of calmCards(s)) {
                    const calm = D.cards[cid].calm;
                    if (!calm.fronts.includes(id) || pressure <= 0) continue;
                    const by = Math.min(pressure, calm.by);
                    pressure -= by;
                    pressureParts.push(`${D.cards[cid].title} −${by}`);
                }
                const margin = strength - pressure;
                const aide = personOf(s.plan.commissar[id]);
                const cushion = (aide && aide.cushion) || 0;
                const result = outcomeOf(s, id, margin, pressure, fx, cushion);
                const more = result.more || {};
                // (A front under a commander's rule carries it: fx, and what it takes now.)
                out[id] = Object.assign(fx ? { fx, toll: more.toll || null, nextNote: more.note || null } : {}, cushion ? { cushion } : {}, {
                    divisions: d, stay: tr0.stay, fresh: tr0.fresh, moved: tr0.moved, perDivision: Math.round(perDivision * 1000) / 1000, bonuses, momentumIn: s.momentum[id] || 0, pursuitIn,
                    strength: round1(strength), pressure, margin: round1(margin), parts, pressureParts, traits,
                    change: result.change, momentum: result.overflow * O.momentum + (more.momentum || 0), pursuit: result.pursuit * O.pursuit + (more.pursuit || 0),
                });
            }
            return out;
        }

        // The traits of a front's attackers under the plan: each with whether
        // its condition (when) holds (on) and the pressure it moves. A trait
        // without a condition (an occupier, Poland's Warsaw) is told, not
        // counted. From rules 8 a threat may give one attacker its own trait
        // there (`traits`: the army under that front's commander), named as
        // the threat's `as` names it (「데니킨군(브란겔)」).
        function traitOf(s, f, threat) {
            const lead = leadOf(s, threat);
            if (lead && leadFoe(lead, threat) === f) return lead.trait;
            // (His rule taken off by a named leader: his army has none there either.)
            const off = threat.unled && D.commanders ? D.commanders[threat.unled] : null;
            if (off && leadFoe(off, threat) === f) return null;
            const own = s.rules >= 8 && threat.traits && threat.traits[f];
            return own || D.factions[f].trait;
        }

        // The enemy commander on a front (the threat's `lead`, threatsOf: an
        // id of the scenario's `commanders`): his
        // trait stands in for his army's there (`faction`, else the
        // threat's first attacker). A commander's trait may be more than
        // pressure under a condition; its `kind`:
        //   rout     a fight lost here loses `extra` more cities (`when`: only then)
        //   siege    a fight lost loses one city at most, and costs `food`
        //   stubborn no pursuit of him, however far he is beaten
        //   elastic  a city beyond history's takes twice the margin
        //   wedge    every city lost beyond history's: the next pressure here more `by`
        //   overreach a fight lost: the next pressure here less `by` (his supply stretched)
        //   brittle  a card sent here weighs `by` more
        //   pocket   a city beyond history's won: the next fight's pressure here less `by`
        //   riposte  a city beyond history's won: the next fight's pressure here more `by`
        //   snowball a fight lost: the next pressure more `up`; a city beyond history's won: less `down`
        //   shift    `by` of his pressure falls on whichever of `fronts` was sent fewer divisions than his own
        //   hollow   the cards sent here weigh half
        function leadOf(s, threat) {
            const c = threat && threat.lead && !threat.unled && D.commanders ? D.commanders[threat.lead] : null;
            return c || null;
        }
        const leadFoe = (lead, threat) => (lead.faction && (threat.foes || []).includes(lead.faction) ? lead.faction : (threat.foes || [])[0]);

        // What the commander's rule does to this front's outcome this season, or null.
        function fxOf(s, id, threat) {
            const lead = leadOf(s, threat);
            const tr = lead && lead.trait;
            if (!tr || !tr.kind || tr.kind === 'shift') return null;
            if (tr.when && !when(s, tr.when, { front: id })) return null;
            return Object.assign({ name: tr.name }, tr.kind === 'rout' ? { rout: tr.extra || 1 } : tr.kind === 'siege' ? { siege: true, food: tr.food || 0 }
                : tr.kind === 'stubborn' ? { stubborn: true } : tr.kind === 'elastic' ? { elastic: true } : tr.kind === 'wedge' ? { wedge: tr.by }
                    : tr.kind === 'overreach' ? { overreach: tr.by } : tr.kind === 'brittle' ? { brittle: tr.by } : tr.kind === 'pocket' ? { pocket: tr.by } : tr.kind === 'riposte' ? { riposte: tr.by }
                    : tr.kind === 'snowball' ? { up: tr.up, down: tr.down } : tr.kind === 'hollow' ? { hollow: true } : {});
        }

        // The pressure a commander moves to the thinner of his fronts this season: [{ from, to, by, name }].
        function shiftsOf(s, threats) {
            const out = [];
            for (const id of activeFronts(s)) {
                const lead = leadOf(s, threats[id]);
                const tr = lead && lead.trait;
                if (!tr || tr.kind !== 'shift') continue;
                const thin = (tr.fronts || []).filter(f => f !== id && threats[f] && s.plan.alloc[f] !== undefined && s.plan.alloc[f] < s.plan.alloc[id])
                    .sort((a, b) => s.plan.alloc[a] - s.plan.alloc[b])[0];
                if (thin) out.push({ from: id, to: thin, by: tr.by, name: tr.name });
            }
            return out;
        }

        function foeShort(f, threat) {
            const tag = threat.as && threat.as[f];
            return tag ? `${D.factions[f].army || D.factions[f].short}(${tag})` : D.factions[f].short;
        }

        function traitsOn(s, id, threat) {
            return (threat.foes || []).filter(f => traitOf(s, f, threat)).map(f => {
                const tr = traitOf(s, f, threat);
                const on = Boolean(tr.when) && when(s, tr.when, { front: id });
                // A commander's rule that is more than pressure is told, and counted where it works (fxOf, shiftsOf).
                if (tr.kind === 'shift') {
                    const sh = shiftsOf(s, threatsOf(s)).find(x => x.from === id);
                    return { foe: f, short: foeShort(f, threat), name: tr.name, rule: tr.rule || null, by: -tr.by, counted: true, on: Boolean(sh), kind: tr.kind };
                }
                if (tr.kind) return { foe: f, short: s.rules >= 8 ? foeShort(f, threat) : D.factions[f].short, name: tr.name, rule: tr.rule || null, by: 0, counted: false, on: false, kind: tr.kind };
                return { foe: f, short: s.rules >= 8 ? foeShort(f, threat) : D.factions[f].short, name: tr.name, rule: tr.rule || null, by: tr.by || 0, counted: Boolean(tr.when), on };
            });
        }

        // A front moves as it did in history this season when the strength meets
        // the pressure; every STEP above it gains one more city (one at most),
        // every STEP short (beyond SLACK) loses one more. Cities lost beyond the
        // last are the overflow: the enemy's momentum, carried into the front's
        // next fight as MOMENTUM pressure each. Every STEP beyond the one that
        // gains the city is pursuit (CHASE at most): the beaten enemy chased,
        // PURSUIT pressure off the front's next fight each.
        function outcomeOf(s, id, margin, pressure, fx, cushion) {
            return outcomeAt(id, s.lines[id], s.turn, margin, s.plan.choice, capBattle(s, id), s.rules, pressure, fx, cushion);
        }

        // Rules 9: the pressure a front's distance from history's line adds
        // (behind) or takes off (ahead) this season.
        function standingOf(s, id) {
            if (s.rules < 9 || !O.standing) return 0;
            // Only a front well off history's line (STANDING_FROM cities or more).
            const off = s.lines[id] - historyBefore(id, s.turn);
            if (Math.abs(off) < (O.standingFrom || 1)) return 0;
            return clamp(-off * O.standing, -O.standingMax, O.standingMax);
        }

        // How a front's last cities (cap) open in season turn: undefined while
        // the choice's margin opens them (before rules 6, or a cap without a
        // battle), else whether that season's battle opening them was won.
        function capBattle(s, id, turn = s.turn) {
            const cap = D.fronts[id].cap;
            if (!cap || !cap.battle || !when(s, cap.battle.when)) return undefined;
            const r = D.turns[turn].battle === cap.battle.id && s.battles[cap.battle.id];
            return Boolean(r && r.result === 'won');
        }

        // won: capBattle's answer for the front.
        // rules: the save's generation (the older ways without it). From 9 a
        // fight lost (a margin below −SLACK, short of the band that holds
        // history) in a season of history's advance takes at most the share
        // of it the strength makes of the pressure, and loses as before when
        // that is worse: no free advance, no cliff, and an empty front still
        // falls back. pressure: the fight's.
        // fx: what the enemy commander's rule does here (fxOf); more: what it
        // leaves for the front's next fight ({ momentum, pursuit } in pressure,
        // toll: { food }, note).
        // cushion: a named leader's (Timoshenko's): a fight lost loses that many cities fewer.
        function outcomeAt(id, line, turn, margin, choice, won, rules, pressure, fx, cushion) {
            const front = D.fronts[id];
            const max = front.cities.length;
            const historical = front.history[turn] - historyBefore(id, turn);
            const short = rules >= 9 && historical > 0 && margin < -O.slack && pressure > 0;
            const usual = margin >= 0 ? Math.min(1, Math.floor(margin / O.step)) : -Math.ceil((-margin - O.slack) / O.step);
            let bonus = short ? Math.min(usual, Math.floor(historical * clamp((pressure + margin) / pressure, 0, 1) + 1e-9) - historical) : usual;
            if (cushion && bonus < 0) bonus = Math.min(0, bonus + cushion);
            let more = null;
            if (fx) {
                if (fx.elastic && bonus > 0 && margin < O.step * 2) bonus = 0;
                if (fx.siege && bonus < -1) bonus = -1;
                if (fx.rout && bonus < 0) bonus -= fx.rout;
                more = {};
                if (fx.siege && bonus < 0 && fx.food) { more.toll = { food: fx.food }; more.note = fx.name; }
                if (fx.pocket && bonus > 0) { more.pursuit = fx.pocket; more.note = fx.name; }
                if (fx.riposte && bonus > 0) { more.momentum = fx.riposte; more.note = fx.name; }
                if (fx.up && bonus < 0) { more.momentum = fx.up; more.note = fx.name; }
                if (fx.wedge && bonus < 0) { more.momentum = -bonus * fx.wedge; more.note = fx.name; }
                if (fx.overreach && bonus < 0) { more.pursuit = fx.overreach; more.note = fx.name; }
                if (fx.down && bonus > 0) { more.pursuit = fx.down; more.note = fx.name; }
            }
            const raw = line + historical + bonus;
            const overflow = bonus < 0 ? Math.min(-bonus, Math.max(0, -raw)) : 0;
            const pursuit = fx && fx.stubborn ? 0 : clamp(Math.floor(margin / O.step) - 1, 0, O.chase);
            // A front's last cities may be out of reach (cap.reach): only the
            // choice that unlocks them reaches them, with its margin or, from
            // rules 6, by winning its battle.
            const cap = front.cap;
            if (cap) {
                const open = won === undefined ? choice === cap.unlock.choice && margin >= cap.unlock.margin : won;
                if (open) return Object.assign({ change: max - line, overflow: 0, pursuit }, more ? { more } : {});
                return Object.assign({ change: clamp(raw, 0, cap.reach) - line, overflow, pursuit }, more ? { more } : {});
            }
            return Object.assign({ change: clamp(raw, 0, max) - line, overflow, pursuit }, more ? { more } : {});
        }

        // Every strength at which a front's result changes, from 0 up: bands of
        // { from, to (null for the top), change, overflow, pursuit }, where a
        // strength in [from, to) gives that result. Built from outcomeAt at the
        // margins where its bonus steps (−SLACK − STEP·k, 0, STEP·k, a cap's
        // unlocking margin while a margin opens it), so the card's bar cannot
        // disagree with the settlement. won as for outcomeAt.
        const capMargins = [...new Set(Object.values(D.fronts).filter(f => f.cap).map(f => f.cap.unlock.margin))];
        function outcomeBands(id, line, turn, pressure, choice, won, rules, fx, cushion) {
            const cuts = (won === undefined ? capMargins : []).concat(-O.slack);
            for (let k = 1; k <= O.chase + 1; k++) cuts.push(O.step * k);
            for (let m = -O.slack - O.step; m > -pressure; m -= O.step) cuts.push(m);
            // Rules 9: a lost fight's share of history's advance steps where
            // the strength makes each whole city of it.
            const advance = D.fronts[id].history[turn] - historyBefore(id, turn);
            if (rules >= 9 && advance > 1) for (let k = 1; k < advance; k++) cuts.push(pressure * k / advance - pressure);
            const from = [...new Set(cuts.map(m => pressure + m).filter(v => v > 0))].sort((a, b) => a - b);
            from.unshift(0);
            const bands = [];
            for (let i = 0; i < from.length; i++) {
                const r = outcomeAt(id, line, turn, from[i] - pressure, choice, won, rules, pressure, fx, cushion);
                const last = bands[bands.length - 1];
                const next = r.more ? (r.more.momentum || 0) - (r.more.pursuit || 0) : 0, toll = r.more && r.more.toll ? r.more.toll : null;
                if (last && last.change === r.change && last.overflow === r.overflow && last.pursuit === r.pursuit && (last.next || 0) === next && Boolean(last.toll) === Boolean(toll)) continue;
                if (last) last.to = from[i];
                bands.push(Object.assign({ from: from[i], to: null, change: r.change, overflow: r.overflow, pursuit: r.pursuit }, next ? { next } : {}, toll ? { toll } : {}));
            }
            return bands;
        }

        // Divisions kept back in reserve eat less (FOOD.reserveEats).
        function supplyOf(s) {
            const need = allocated(s) + Math.ceil(free(s) * FOOD.reserveEats);
            const income = foodIncome(s, true);
            const have = s.food + income;
            return { need, have, ratio: need ? clamp(have / need, 0, 1) : 1, income };
        }

        // Food this season: a base, a share that grows with a stat (the
        // peasants' trust), and what the season's policies and cards change.
        // withPlan counts this plan's cards and choice.
        function foodIncome(s, withPlan) {
            const flags = Object.assign({}, s.flags);
            if (withPlan) Object.assign(flags, choiceFlags(s));
            let g = FOOD.base + Math.floor(s.stats[FOOD.per[0]] / FOOD.per[1]);
            for (const p of ECON.policies || []) if (flags[p.flag]) g += p.food || 0;
            if (withPlan) {
                for (const c of s.plan.cards) g += D.cards[c.id].food || 0;
            }
            return Math.max(0, g);
        }

        // The flags the season's answer raises, and `choice:<option id>`,
        // which only this season's battle sees (it is never kept in s.flags).
        function choiceFlags(s) {
            const opt = s.plan.choice && optionOf(s, turnData(s).choice.options.find(o => o.id === s.plan.choice));
            if (!opt) return {};
            return Object.assign({ ['choice:' + opt.id]: true }, opt.flag ? { [opt.flag]: true } : {});
        }

        function canSettle(s) {
            return s.phase === 'plan' && Boolean(s.plan.choice) && answered(s);
        }

        // The result of a battle fought this season, before the settlement, on
        // the front, as a strength: nothing when it went as history did, or
        // for a battle without a reward (one that opens a front's cap). A
        // battle history won pays a quick win (quickBy) and costs a loss
        // (lostBy); one history lost (wonBy) pays a win, and its loss is
        // history's.
        function battleResult(s, id) {
            const def = battleOf(s);
            const r = def && !def.final && def.front === id && def.reward && s.battles[def.id];
            if (!r) return null;
            const { quick, quickBy, lostBy, wonBy } = def.reward;
            if (wonBy) return r.result === 'won' && !r.assumed ? { label: fmt(X.battleWon, { title: def.title }), v: wonBy } : null;
            if (r.result !== 'won') return { label: fmt(X.battleLost, { title: def.title }), v: lostBy };
            return r.turns !== null && r.turns <= quick ? { label: fmt(X.battleQuick, { title: def.title, quick }), v: quickBy } : null;
        }

        // What last season's battle on this front carries into this one:
        // { by, label } when it was fought and won within its quick turns
        // and its reward has a carry (from the carry's edition on).
        function carryOf(s, id) {
            const days = calendar(s);
            const before = days[days.indexOf(s.turn) - 1];
            const def = before === undefined ? null : D.battles[D.turns[before].battle];
            const carry = def && def.front === id && def.reward && def.reward.carry;
            const r = carry && s.battles[def.id];
            if (!r || (s.edition || 1) < (carry.edition || 1)) return null;
            if (r.result !== 'won' || r.assumed || r.turns === null || r.turns > def.reward.quick) return null;
            return { by: -carry.pressure, label: fmt(X.battleQuick, { title: def.title, quick: def.reward.quick }) };
        }

        // A front's prize still to win this season: a city whose taking pays
        // (rules 8, `prize: { at, when, food, divisions, what }`, at the line
        // that holds it).
        function prizeOf(s, id) {
            const prize = D.fronts[id].prize;
            if (!prize || s.flags['prize:' + id] || s.lines[id] >= prize.at || !when(s, prize.when)) return null;
            return prize;
        }

        // Adds an option's or a card's stat effects (its keys named after
        // stats) to the season's changes.
        // With a ledger, the change is also kept there under its label, for
        // the review's account of the season.
        function addStats(delta, obj, of = k => obj[k] || 0, ledger, label) {
            const d = {};
            for (const k of STATS) { delta[k] += of(k); if (of(k)) d[k] = of(k); }
            if (ledger && Object.keys(d).length) ledger.push({ label: label || obj.label || '', d });
        }

        // Sending a season with a battle on one of its fronts fights it first
        // (the plan, frozen, musters it); its end settles the season.
        function settle(s) {
            if (!canSettle(s)) return false;
            const t = turnData(s);
            // A season may open with a battle of its own before the season's
            // (the turn's `prelude`: a board as it stands, no muster from the
            // plan; its win sets the flag it names, `wins`).
            const pre = preludeOf(s);
            if (pre && !s.battles[pre.id]) {
                s.phase = 'battle';
                s.battle = Battle.start(pre, Object.assign({}, s.flags, choiceFlags(s)), null, { rules: s.rules, edition: s.edition || 1 });
                return true;
            }
            const def = battleOf(s);
            if (def && !def.final && !s.battles[def.id]) {
                const m = musterOf(s);
                s.phase = 'battle';
                s.battle = Battle.start(def, Object.assign({}, s.flags, choiceFlags(s)), m ? m.muster : null, { rules: s.rules, edition: s.edition || 1 });
                return true;
            }
            const fc = forecast(s);
            const muster = def && def.final ? musterOf(s, fc).muster : null;
            const opt = optionOf(s, t.choice.options.find(o => o.id === s.plan.choice));
            const before = Object.assign({}, s.lines);
            const commandBefore = s.stats[D.command.stat];
            const statsBefore = Object.assign({}, s.stats);
            const notes = [];

            // Food: the season's income, then the army eats.
            s.food = Math.max(0, fc.supply.have - fc.supply.need);
            if (fc.supply.ratio < FOOD.hunger) notes.push(X.hunger);
            s.deserted = fc.supply.ratio < FOOD.hunger ? Math.ceil((1 - fc.supply.ratio) * FOOD.desert) : 0;

            // Lines move.
            const fronts = {};
            for (const [id, f] of Object.entries(fc.fronts)) {
                s.lines[id] += f.change;
                s.momentum[id] = f.momentum;
                s.pursuit[id] = f.pursuit;
                if (f.momentum) notes.push(fmt(X.momentumNote, { front: D.fronts[id].name, n: f.momentum }));
                if (f.pursuit) notes.push(fmt(X.pursuitNote, { front: D.fronts[id].name, n: f.pursuit }));
                // The enemy commander's rule took its toll (a siege: the front's supply).
                if (f.toll && f.toll.food) {
                    s.food = Math.max(0, s.food + f.toll.food);
                    notes.push(fmt(X.tollNote || '{front}: {name} {n}', { front: D.fronts[id].name, name: f.nextNote, n: signed(f.toll.food) }));
                }
                fronts[id] = Object.assign({}, f, { before: before[id], after: s.lines[id], history: D.fronts[id].history[s.turn] });
            }

            // Fronts not fought this season move as history did.
            for (const id of D.frontOrder) {
                if (fronts[id]) continue;
                const front = D.fronts[id];
                s.lines[id] = clamp(s.lines[id] + front.history[s.turn] - historyBefore(id, s.turn), 0, front.cities.length);
            }

            // A front's cap: the unlocking choice that fell short of the last
            // cities costs divisions; reaching them is told, and where its
            // reward's condition holds (rules 6) pays it: a flag now, stats
            // with the season's.
            const capGains = [];
            for (const id of D.frontOrder) {
                const cap = D.fronts[id].cap;
                if (!cap || !fronts[id]) continue;
                const max = D.fronts[id].cities.length;
                if (s.plan.choice === cap.unlock.choice && fronts[id].after < max) {
                    s.deserted += cap.failed.deserted;
                    notes.push(cap.failed.note);
                } else if (fronts[id].after === max) {
                    notes.push(cap.reached.note);
                    const reward = cap.reached.reward;
                    if (reward && when(s, reward.when)) {
                        if (reward.flag) s.flags[reward.flag] = true;
                        capGains.push(reward);
                        notes.push(reward.note);
                    }
                }
            }

            // Spoils: where the enemy broke, what he left behind; the prisoners
            // of a battle's surrenders. Food now, the men next season.
            const spoils = [];
            if (s.rules >= 3) {
                for (const [id, f] of Object.entries(fronts)) {
                    if (!f.pursuit) continue;
                    const foe = (threatsOf(s)[id].foes || [])[0] || null;
                    spoils.push({ front: id, foe, what: foe ? D.factions[foe].spoils : null, food: D.spoils.food, divisions: 1 });
                }
                const fought = def && !def.final && s.battles[def.id];
                if (fought && fought.captured) spoils.push({ battle: def.id, captured: fought.captured, food: 0, divisions: 1 });
                // A city with a prize (rules 8), taken this season: its stores
                // now, the men who come over next season. Once a war.
                for (const [id, f] of Object.entries(fronts)) {
                    const prize = D.fronts[id].prize;
                    if (!prize || s.flags['prize:' + id] || f.before >= prize.at || f.after < prize.at || !when(s, prize.when)) continue;
                    s.flags['prize:' + id] = true;
                    spoils.push({ front: id, prize: true, what: prize.what, food: prize.food || 0, divisions: prize.divisions || 0 });
                }
            }
            s.captured = Math.min(D.spoils.max, spoils.reduce((a, x) => a + x.divisions, 0));
            s.food += spoils.reduce((a, x) => a + x.food, 0);

            // Stats from cards, the choice, the answer and the season's policies.
            const flagsNow = Object.assign({}, s.flags, choiceFlags(s));
            const delta = Object.fromEntries(STATS.map(k => [k, 0]));
            const ledger = [];
            for (const g of capGains) addStats(delta, g, undefined, ledger);
            for (const c of s.plan.cards) {
                const card = D.cards[c.id];
                addStats(delta, card, k => cardStat(s, card, c.id, k), ledger, card.title);
                s.used[c.id] = (s.used[c.id] || 0) + 1;
                if (card.flag) s.flags[card.flag] = true;
                if (card.calm) s.flags['calm:' + c.id] = nextTurn(s);
            }
            addStats(delta, opt, undefined, ledger, t.choice.title);
            if (opt.flag) s.flags[opt.flag] = true;
            for (const inc of incidentsOf(s)) {
                const answer = responseOf(s, inc);
                if (!answer) continue;
                addStats(delta, answer, undefined, ledger, inc.title);
                if (answer.flag) s.flags[answer.flag] = true;
                for (const id of answer.bars || []) s.flags['bar:' + id] = true;
            }
            // Named leaders: what sending each cost, and what a fight lost on his front costs.
            for (const [id, who] of Object.entries(s.plan.commissar)) {
                const p = personOf(who);
                if (!p) continue;
                if (p.stats) addStats(delta, p.stats, undefined, ledger, p.who[0]);
                const f = fc.fronts[id];
                if (p.lost && f && f.pressure > 0 && f.margin < -O.slack) {
                    addStats(delta, p.lost, undefined, ledger, p.lostLabel || p.who[0]);
                    if (p.lostNote) notes.push(p.lostNote);
                }
            }
            for (const p of ECON.policies || []) {
                if (flagsNow[p.flag] && !(p.unless && flagsNow[p.unless]) && when(s, p.when)) addStats(delta, p.each || {}, undefined, ledger, p.label);
            }
            // What every season costs, as the stats stood when it was sent.
            for (const u of ECON.upkeep || []) {
                if (!when(s, u.when)) continue;
                addStats(delta, u.each, undefined, ledger, u.label);
                if (u.note) notes.push(u.note);
            }
            // Each front that gained or lost cities moves its stats; or, when
            // `net` holds, the season's fronts together move them once.
            const moved = Object.values(fronts).map(f => Math.sign(f.after - f.before));
            const net = D.frontMoves.net && when(s, D.frontMoves.net.when) ? D.frontMoves.net : null;
            const moves = net || D.frontMoves;
            for (const m of net ? [Math.sign(moved.reduce((a, m) => a + m, 0))] : moved) {
                if (m > 0) addStats(delta, moves.gained, undefined, ledger);
                if (m < 0) addStats(delta, moves.lost, undefined, ledger);
            }
            // Behind history, the war is argued over; ahead, it quiets.
            const versus = Object.values(fronts).reduce((a, f) => a + f.after - f.history, 0);
            if (versus < 0) { addStats(delta, D.verdict.behind, undefined, ledger); if (D.verdict.behind.note) notes.push(D.verdict.behind.note); }
            if (versus > 0 && when(s, D.verdict.ahead.when)) addStats(delta, D.verdict.ahead, undefined, ledger);

            // The changes land in SETTLE_ORDER; a city's fall applies its
            // effects to stats already landed directly, and to the rest
            // with the season's changes.
            const landed = new Set();
            const land = k => {
                const [lo, hi] = statRange(k);
                s.stats[k] = clamp(s.stats[k] + delta[k], lo, hi);
                landed.add(k);
            };
            for (const step of SETTLE_ORDER) {
                if (step !== 'cities') { land(step); continue; }
                for (const id of D.frontOrder) {
                    const lost = D.fronts[id].onLost;
                    if (!lost) continue;
                    if (s.lines[id] <= lost.at && !s.fallen[id]) {
                        s.fallen[id] = true;
                        if (lost.effects) ledger.push({ label: lost.label || '', d: Object.assign({}, lost.effects) });
                        for (const [k, v] of Object.entries(lost.effects || {})) {
                            if (landed.has(k)) { const [lo, hi] = statRange(k); s.stats[k] = clamp(s.stats[k] + v, lo, hi); } else delta[k] += v;
                        }
                        notes.push(lost.note);
                    } else if (s.lines[id] > lost.at && s.fallen[id]) {
                        s.fallen[id] = false;
                        notes.push(lost.regained);
                    }
                }
            }
            for (const k of STATS) if (!landed.has(k)) land(k);

            // Unrest: the countryside answers with risings that tie divisions down.
            s.unrest = 0;
            const level = D.unrest.levels.find(l => when(s, l.when));
            if (level) s.unrest = level.n;
            if (s.unrest) notes.push(fmt(D.unrest.note, { n: s.unrest }));
            const nextCommand = commandOf(s.stats[D.command.stat]);
            if (nextCommand !== commandOf(commandBefore)) notes.push(fmt(D.command.note, { value: s.stats[D.command.stat], n: nextCommand }));
            for (const f of D.leaders.fewer || []) if (when(s, f.when)) notes.push(f.note);

            s.lastAlloc = Object.assign({}, s.plan.alloc);
            const record = {
                turn: s.turn, choice: s.plan.choice, history: t.choice.history, responses: Object.assign({}, s.plan.responses), fronts,
                cards: s.plan.cards.map(c => c.id), supply: fc.supply, notes, spoils,
                stats: Object.assign({}, s.stats, { food: s.food }),
                // What moved each stat this season, from where it stood.
                ledger: { from: statsBefore, items: ledger },
            };
            s.records.push(record);

            const defeat = D.frontOrder.find(id => D.fronts[id].defeat && s.lines[id] <= D.fronts[id].defeat.at);
            if (defeat) {
                s.outcome = Object.assign({}, D.fronts[defeat].defeat.outcome);
                s.phase = 'done';
            } else if (def && def.final) {
                s.phase = 'battle';
                s.battle = Battle.start(def, s.flags, muster, { rules: s.rules, edition: s.edition || 1 });
            } else {
                s.phase = 'review';
            }
            return true;
        }

        function next(s) {
            if (s.phase !== 'review' || nextTurn(s) === undefined) return false;
            s.turn = nextTurn(s);
            enterTurn(s);
            return true;
        }

        // The season's battle, if it has one, and the units the plan on its
        // front brings to it: each unit with whether it joins and, for one held
        // back by need, the strength it waits for.
        function musterOf(s, fc) {
            const def = battleOf(s);
            if (!def || !def.front) return null;
            const f = (fc || forecast(s)).fronts[def.front];
            if (!f) return null;
            const supply = (fc || forecast(s)).supply;
            const muster = {
                margin: f.margin, fed: round1(FOOD.fed + (1 - FOOD.fed) * supply.ratio), commissar: Boolean(s.plan.commissar[def.front]),
                cards: s.plan.cards.filter(c => c.target === def.front).map(c => c.id),
            };
            // A named leader who arms the battle's units of a kind (arms).
            const aide = personOf(s.plan.commissar[def.front]);
            if (aide && aide.arms) muster.arms = aide.arms;
            if (aide && aide.steady) muster.steady = aide.steady;
            const flags = Object.assign({}, s.flags, choiceFlags(s));
            const units = Battle.unitsAsOf(def, { rules: s.rules, edition: s.edition || 1 }).filter(u => u.side === def.sides.player && (!u.flag || flags[u.flag]) && !(u.noFlag && flags[u.noFlag])).map(u => ({
                id: u.id, name: u.name, tag: u.tag, kind: u.kind, need: u.need, card: u.card || null,
                joins: Battle.joins(u, flags, muster, def),
                at: u.need === undefined ? null : round1(f.pressure + u.need),
            }));
            return { def, muster, units, strength: f.strength };
        }

        // The season's battle, if it has one: a battle with a condition
        // (when) is fought only while it holds (the choice that brings it).
        function battleOf(s) {
            const id = turnData(s).battle;
            const def = id ? D.battles[id] : null;
            return def && (!def.when || when(s, def.when)) ? def : null;
        }

        function preludeOf(s) {
            const id = turnData(s).prelude;
            const def = id ? D.battles[id] : null;
            return def && (!def.when || when(s, def.when)) ? def : null;
        }
        // The battle the season's sending leads to next: its prelude while unfought, else the season's own.
        function nextBattleOf(s) {
            const pre = preludeOf(s);
            return pre && !s.battles[pre.id] ? pre : battleOf(s);
        }

        function finishBattle(s) {
            if (s.phase !== 'battle' || !s.battle || !s.battle.result) return false;
            const won = s.battle.result === 'won';
            s.battles[s.battle.def.id] = {
                result: s.battle.result, turns: s.battle.turn, turned: Object.keys(s.battle.turned).filter(id => s.battle.turned[id]),
                captured: s.battle.captured || 0, feats: Object.keys(s.battle.feats || {}), lost: Battle.lost(s.battle),
            };
            if (s.battle.held) s.battles[s.battle.def.id].held = true;
            if (won && s.battle.def.wins) s.flags[s.battle.def.wins] = true;
            if (!s.battle.def.final) {
                s.phase = 'plan';
                return settle(s);
            }
            s.phase = 'done';
            s.outcome = score(s, won);
            return true;
        }

        // The war's end after its final battle: the scenario's stars (each a
        // condition, with won and historyDiff known) and its words.
        function score(s, won) {
            let diff = 0;
            for (const r of s.records) {
                for (const f of Object.values(r.fronts)) diff += f.after - f.history;
            }
            const ctx = { won, historyDiff: diff };
            const stars = D.scoring.stars.map(st => ({ id: st.id, label: st.label, got: Cond.holds(s, st.when, Object.assign({ turnId: turnData(s).id }, ctx)) }));
            const words = won ? D.scoring.won : D.scoring.stalled;
            return { kind: won ? 'won' : 'stalled', diff, stars, stats: Object.assign({}, s.stats), title: words.title, text: words.text };
        }

        // ── Save and restore: replay the log on a new game ──

        // A save from before a battle was added goes on from the season after
        // it as though the battle went as history did. The log keeps it as an
        // 'assume', so the save replays the same way afterwards.
        function assumeBattle(s) {
            const b = s.battle;
            if (s.phase !== 'battle' || !b || b.def.final || b.turn !== 1 || b.units.some(u => u.moved || u.acted)) return false;
            s.battles[b.def.id] = { result: 'won', turns: null, turned: [], assumed: true };
            if (b.def.wins) s.flags[b.def.wins] = true;
            s.phase = 'plan';
            return settle(s);
        }

        const ACTIONS = { alloc: setAlloc, commissar: setCommissar, play: playCard, unplay: unplayCard, choose, respond, settle, next, assume: assumeBattle };

        function act(s, name, ...args) {
            const fn = name.startsWith('b:') ? null : ACTIONS[name];
            let ok;
            if (fn) ok = fn(s, ...args);
            else {
                if (s.phase !== 'battle') return false;
                ok = Battle.act(s.battle, name.slice(2), ...args);
                if (ok && s.battle.result) finishBattle(s);
            }
            if (ok) s.log.push([name, ...args]);
            return ok;
        }

        // A save of the war s with the given log. The edition is written only
        // by a scenario that has editions, so older saves stay as they were.
        function saveOf(s, log) {
            const out = { version: D.saveVersion, rules: s.rules };
            if (D.edition) out.edition = s.edition || 1;
            out.log = log;
            return out;
        }

        function serialize(s) {
            return JSON.stringify(saveOf(s, s.log));
        }

        function restore(text) {
            try {
                const saved = typeof text === 'string' ? JSON.parse(text) : text;
                if (!saved || saved.version !== D.saveVersion || !Array.isArray(saved.log)) return null;
                const rules = saved.rules || 1;
                const edition = saved.edition || 1;
                if (!Number.isInteger(edition) || edition < 1 || edition > EDITION) return null;
                const s = start(rules, edition);
                let season = 0;     // log entries up to the latest season begun
                for (const [i, entry] of saved.log.entries()) {
                    if (!Array.isArray(entry)) return null;
                    if (act(s, ...entry)) { if (entry[0] === 'next') season = i + 1; continue; }
                    // A campaign order where a new battle now opens: the save is
                    // older than the battle, which goes as history did.
                    if (s.phase === 'battle' && !s.battle.def.final && typeof entry[0] === 'string' && !entry[0].startsWith('b:')
                        && act(s, 'assume') && act(s, ...entry)) { if (entry[0] === 'next') season = i + 1; continue; }
                    // A season sent before it had its incidents: history's answers.
                    const unanswered = s.phase === 'plan' ? incidentsOf(s).filter(inc => !responseOf(s, inc)) : [];
                    if (entry[0] === 'settle' && unanswered.length
                        && unanswered.every(inc => act(s, 'respond', inc.history)) && act(s, ...entry)) continue;
                    // Battle orders from an older battlefield stop the replay at
                    // the battle's start; the campaign before it stands. Those
                    // of a battle these rules do not have (a newer save replayed
                    // under older rules) are passed over.
                    if (typeof entry[0] === 'string' && entry[0].startsWith('b:') && s.phase === 'battle') break;
                    if (typeof entry[0] === 'string' && entry[0].startsWith('b:')) continue;
                    // A plan the rules no longer allow (a save from before a rule
                    // change) is planned again from the start of its season.
                    return season ? restore({ version: D.saveVersion, rules, edition, log: saved.log.slice(0, season) }) : null;
                }
                return s;
            } catch (_) {
                return null;
            }
        }

        // ── Taking back battle orders: the log without its last order, replayed ──

        // An order of the turn under way: a battle order since the turn began.
        function canTakeBack(s) {
            const last = s.log[s.log.length - 1];
            return s.phase === 'battle' && Boolean(last) && last[0].startsWith('b:') && last[0] !== 'b:end';
        }

        // The state before the last order, back as far as the turn's start; a
        // halt the screen gave on its own (['b:wait', id, 'auto']) goes with
        // the move before it. Returns { state, order } or null.
        function takeBack(s) {
            if (!canTakeBack(s)) return null;
            const log = s.log.slice();
            let order = log.pop();
            if (order[0] === 'b:wait' && order[2] === 'auto' && log.length && log[log.length - 1][0] === 'b:move') order = log.pop();
            const state = restore(saveOf(s, log));
            return state ? { state, order } : null;
        }

        // A war ended by a lost battle can fight that battle again: the log
        // cut back to the order that opened it (its orders are the last ones).
        function canRetryBattle(s) {
            const last = s.log[s.log.length - 1];
            return s.phase === 'done' && Boolean(s.battle) && s.battle.result === 'lost' && Boolean(last) && last[0].startsWith('b:');
        }

        function retryBattle(s) {
            if (!canRetryBattle(s)) return null;
            let j = s.log.length - 1;
            while (j >= 0 && s.log[j][0].startsWith('b:')) j--;
            const state = restore(saveOf(s, s.log.slice(0, j + 1)));
            return state && state.phase === 'battle' ? state : null;
        }

        // A war lost by a season's sending (a front's defeat line, not a
        // battle) can plan that season again: the log cut back to before its
        // settlement, the plan as the player left it. A battle fought on the
        // way is fought again too (its orders come after the settlement).
        function canRetrySeason(s) {
            return s.phase === 'done' && Boolean(s.outcome) && !s.outcome.stars && s.log.some(e => e[0] === 'settle');
        }

        function retrySeason(s) {
            if (!canRetrySeason(s)) return null;
            let j = s.log.length - 1;
            while (j >= 0 && s.log[j][0] !== 'settle') j--;
            const state = restore(saveOf(s, s.log.slice(0, j)));
            return state && state.phase === 'plan' ? state : null;
        }

        // ── Rehearsal: one battle on its own, for trying its board ──

        // A war played as history chose up to the start of the named battle:
        // history's choices and answers, each plan's free divisions to the
        // front furthest short, every battle before it assumed won as
        // history went. Null when the battle is not reached.
        // How the rehearsal plays the cards (D.rehearsal): lead, cards sent
        // to the heaviest front; skip, cards never played; guard: { stat,
        // min }, a stat the cards may not take below min.
        const REHEARSAL = Object.assign({ lead: [], skip: [], guard: null, spread: false }, D.rehearsal);
        // A season planned the rehearsal's way (after its answers).
        function rehearsalPlan(s) {
            // The scenario's lead cards (rehearsal.lead) to the
            // heaviest front, a card history sent somewhere
            // (historyAt) there, the other cards but those it
            // skips and those that would take its guarded stat
            // below the floor, the leaders with a division each to
            // the heaviest fronts, the rest by need.
            const threats = threatsOf(s);
            const fronts = activeFronts(s).sort((a, b) => threats[b].pressure - threats[a].pressure);
            for (const c of turnData(s).cards) {
                if (REHEARSAL.lead.includes(c)) act(s, 'play', c, fronts[0]);
                else if (D.cards[c].historyAt) { if (D.cards[c].historyAt[turnData(s).id]) act(s, 'play', c, D.cards[c].historyAt[turnData(s).id]); }
                // spread: a front card history gives no place goes
                // to the second-heaviest front (the lead's is the first).
                else if (REHEARSAL.spread && D.cards[c].target === 'front') act(s, 'play', c, fronts[1] || fronts[0]);
                else if (!REHEARSAL.skip.includes(c) && (!REHEARSAL.guard || s.stats[REHEARSAL.guard.stat] + cardStat(s, D.cards[c], c, REHEARSAL.guard.stat) >= REHEARSAL.guard.min)) act(s, 'play', c);
            }
            fronts.forEach(f => act(s, 'alloc', f, 0));
            fronts.slice(0, s.plan.commissars).forEach(f => { if (free(s) > 0) act(s, 'alloc', f, 1); act(s, 'commissar', f, true); });
            while (free(s) > 0) {
                const fc = forecast(s).fronts;
                const f = fronts.slice().sort((a, b) => fc[a].margin - fc[b].margin)[0];
                if (!act(s, 'alloc', f, s.plan.alloc[f] + 1)) break;
            }
        }
        function rehearse(id, rules = RULES, edition = EDITION) {
            const s = start(rules, edition);
            for (let guard = 0; guard < 4 * D.turns.length; guard++) {
                if (s.phase === 'battle') {
                    if (s.battle.def.id === id) return s;
                    if (!act(s, 'assume')) return null;
                } else if (s.phase === 'review') {
                    if (!act(s, 'next')) return null;
                } else if (s.phase === 'plan') {
                    act(s, 'choose', turnData(s).choice.history);
                    for (const inc of incidentsOf(s)) if (!responseOf(s, inc)) act(s, 'respond', inc.history);
                    rehearsalPlan(s);
                    if (!act(s, 'settle')) return null;
                } else return null;
            }
            return null;
        }

        return {
            calendar, prevOf, DATA: D, VERSION: D.saveVersion, EDITION, saveOf, canTakeBack, takeBack, canRetryBattle, retryBattle, canRetrySeason, retrySeason, rehearse, rehearsalPlan, RULES, TRANSFER: O.transfer, MOMENTUM: O.momentum, PURSUIT: O.pursuit, SPOILS_FOOD: D.spoils.food, SPOILS_MAX: D.spoils.max,
            start, act, restore, serialize, forecast, optionOf, activeFronts, turnData, when,
            free, allocated, threatsOf, peopleOf, personOf, leaderStrength, seatOf, fixedHere, stepOf, tryAlloc, canSeat, namelessSeats, traitsOn, traitOf, leadOf, fxOf, shiftsOf, preludeOf, nextBattleOf, prizeOf, battleOf, incidentsOf, responseOf, barred, musterOf, battleResult, cardDivisions, cardStat, commandOf, mobilizeSources, outcomeOf, outcomeBands, capBattle, commissarsUsed, canPlay, cardOffered, canSettle, quality, foodIncome,
        };
    }

    const api = { create, RULES, fmt };
    if (node) module.exports = api;
    else root.WarEngine = api;
})(typeof window !== 'undefined' ? window : globalThis);
