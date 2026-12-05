// Checks a war game's scenario (public/js/war/scenarios/*.js; schema in
// dev_docs/war-engine.md) before it is played: every id it names exists,
// every condition speaks the condition language, every season fits the
// fronts and every battle board can be fought on. Returns the problems as
// strings, none when the scenario is sound.
const Cond = require('../../public/js/war/cond.js');
const Battle = require('../../public/js/war/battle.js');
const Art = require('../../public/js/war/art.js');
const fs = require('fs');
const path = require('path');

// What the screen can draw, read from its sources (war/ui/glyphs.js needs
// a browser to load): the map marks (MAP_MARKS keys), the battle units'
// looks (LOOKS), own pictures (PICS) and headgear (CAPS keys), and the palettes war.css has
// (.cw-theme-*).
const read = file => require('node:fs').readFileSync(require('node:path').join(__dirname, '../../public', file), 'utf8');
const GLYPHS = read('js/war/ui/glyphs.js');
const keysOf = name => {
    const at = GLYPHS.indexOf(`const ${name} = {`);
    return [...GLYPHS.slice(at, GLYPHS.indexOf('};', at)).matchAll(/^\s{8}(\w+): [{[]/gm)].map(m => m[1]);
};
const MAP_MARKS = keysOf('MAP_MARKS');
const CAPS = keysOf('CAPS');
const LOOKS = JSON.parse(GLYPHS.match(/const LOOKS = (\[[^\]]*\]);/)[1].replace(/'/g, '"'));
const PICS = JSON.parse(GLYPHS.match(/const PICS = (\[[^\]]*\]);/)[1].replace(/'/g, '"'));
const THEMES = [...read('css/war.css').matchAll(/\.cw-theme-([\w-]+)/g)].map(m => m[1]);
// The faction kinds war.css colours (k-*, is-*).
const FACTION_KINDS = ['white', 'interv', 'central', 'national', 'axis'];
const VOICE_WHEN = /^(start|goal|flood|reserve|surrender|air|weather|cut|arrive|turn:\d+|turned:[\w-]+|feat:[\w-]+)$/;
const SOURCE = /^https:\/\//;

// The data's old version overlays, gone from the engine: the running code
// plays one version, and an older one is kept whole by scripts/war-freeze.js
// (engine.js). Any of these keys left in a scenario would be read by nothing.
// Anywhere: an overlay by edition or generation, a unit or a commander from
// or until an edition, the named leaders' switch; `rules` (a threat's or a
// unit's overlay, the condition key) and `edition` (the condition key, a
// carry's) everywhere but the scenario's own stamp.
const GONE = ['editions', 'generations', 'fromEdition', 'untilEdition', 'commandersFrom', 'peopleWhen', 'rules'];
function overlaysIn(v, at, out) {
    if (Array.isArray(v)) { v.forEach((x, i) => overlaysIn(x, `${at}[${i}]`, out)); return out; }
    if (!v || typeof v !== 'object') return out;
    for (const [k, x] of Object.entries(v)) {
        if (GONE.includes(k) || (k === 'edition' && at !== '')) out.push(`${at ? at + '.' : ''}${k}: a removed version overlay (an older version is kept by scripts/war-freeze.js)`);
        overlaysIn(x, at ? `${at}.${k}` : k, out);
    }
    return out;
}

function checkScenario(D) {
    const problems = [];
    const need = (ok, what) => { if (!ok) problems.push(what); };
    const turnIds = new Set((D.turns || []).map(t => t.id));
    const fronts = D.fronts || {};
    const factions = D.factions || {};
    const cards = D.cards || {};
    const stats = Object.keys((D.economy && D.economy.stats) || {});
    // The removed overlays (GONE), and those that live in a key of another
    // use: a unit's or a wing's first generation (from), the fog's, the
    // per-front frontMoves beside the net, a verdict for being ahead, a
    // season played only under a condition (the calendar was a version's).
    overlaysIn(D, '', problems);
    for (const [id, def] of Object.entries(D.battles || {})) {
        for (const u of (def.units || []).concat(def.wings || [])) need(u.from === undefined, `battle ${id}: ${u.id}.from: a removed version overlay`);
        need(!def.fog || def.fog.from === undefined, `battle ${id}: fog.from: a removed version overlay`);
    }
    need(!D.frontMoves || D.frontMoves.net === undefined, 'frontMoves.net: removed (frontMoves itself moves the stats once a season, by the net)');
    need(!D.verdict || D.verdict.ahead === undefined, 'verdict.ahead: removed (being ahead of history moves no stat)');
    for (const t of D.turns || []) need(t.when === undefined, `season ${t.id}: when: removed (every season is played)`);

    // A condition: known keys only, and the ids it names exist.
    function cond(c, where) {
        if (!c) return;
        for (const [k, v] of Object.entries(c)) {
            if (!Cond.KEYS[k]) { problems.push(`${where}: unknown condition key ${k}`); continue; }
            if (k === 'not') cond(v, where);
            if (k === 'all' || k === 'any') v.forEach(x => cond(x, where));
            if (k === 'turn') [].concat(v).forEach(t => need(turnIds.has(t), `${where}: no season ${t}`));
            if (k === 'card' || k === 'played') need(cards[v], `${where}: no card ${v}`);
            if (k === 'stat') need(stats.includes(v[0]) && Cond.OPS[v[1]], `${where}: stat condition ${JSON.stringify(v)}`);
            if (k === 'reserve' || k === 'historyDiff') need(Cond.OPS[v[0]], `${where}: comparison ${JSON.stringify(v)}`);
        }
    }

    // ── The rules' parts ──
    for (const key of ['texts', 'economy', 'command', 'leaders', 'quality', 'mobilize', 'unrest', 'outcome', 'spoils', 'frontMoves', 'verdict', 'scoring', 'map', 'ui']) {
        need(D[key], `missing ${key}`);
    }
    if (problems.length) return problems;
    for (const k of ['leader', 'moved', 'momentumPart', 'pursuitPart', 'battleLost', 'battleQuick', 'hunger', 'momentumNote', 'pursuitNote']) need(typeof D.texts[k] === 'string', `texts.${k}`);
    if (D.outcome.standing) for (const k of ['behindPart', 'aheadPart']) need(typeof D.texts[k] === 'string', `texts.${k} (outcome.standing)`);
    need(D.economy.food && D.economy.food.per && stats.includes(D.economy.food.per[0]), 'economy.food.per names a stat');
    for (const p of D.economy.policies || []) for (const k of Object.keys(p.each || {})) need(stats.includes(k), `policy ${p.flag}: stat ${k}`);
    for (const k of D.economy.settleOrder || []) need(k === 'cities' || stats.includes(k), `settleOrder: ${k}`);
    need(stats.includes(D.command.stat), 'command.stat');
    need(D.command.tiers.some(([min]) => min <= 0), 'command.tiers reach 0');
    // The scenario's own part of the version stamp (engine.js), and how the rehearsal plays its cards.
    need(D.edition === undefined || (Number.isInteger(D.edition) && D.edition >= 1), 'edition is a whole number from 1');
    if (D.rehearsal) {
        for (const id of [].concat(D.rehearsal.lead || [], D.rehearsal.skip || [])) need(cards[id], `rehearsal: card ${id}`);
        if (D.rehearsal.guard) need(stats.includes(D.rehearsal.guard.stat) && typeof D.rehearsal.guard.min === 'number', 'rehearsal.guard names a stat and a floor');
    }
    // A card's map mark is one war/ui/glyphs.js draws.
    for (const [id, c] of Object.entries(cards)) if (c.glyph) need(MAP_MARKS.includes(c.glyph), `card ${id}: glyph ${c.glyph}`);
    for (const f of D.leaders.fewer || []) cond(f.when, 'leaders.fewer');
    for (const m of D.quality.mods || []) cond(m.when, 'quality.mods');
    for (const src of D.mobilize.sources) {
        cond(src.when, `mobilize: ${src.label}`);
        if (src.stat) need(stats.includes(src.stat), `mobilize: stat ${src.stat}`);
        else if (src.fallen) need(fronts[src.fallen] && fronts[src.fallen].onLost, `mobilize: ${src.fallen} cannot fall`);
        else if (src.from) need(['deserted', 'unrest', 'captured', 'encircled', 'defected'].includes(src.from), `mobilize: source ${JSON.stringify(src)}`);
        else need(Number.isInteger(src.n) && src.when, `mobilize: source ${JSON.stringify(src)}`);
    }
    for (const l of D.unrest.levels) cond(l.when, 'unrest');
    for (const k of ['gained', 'lost']) for (const s of Object.keys(D.frontMoves[k] || {})) need(s === 'label' || stats.includes(s), `frontMoves.${k}: ${s}`);
    for (const u of D.economy.upkeep || []) for (const k of Object.keys(u.each || {})) need(stats.includes(k), `upkeep: stat ${k}`);
    for (const [id, f] of Object.entries(D.fronts)) {
        if (!f.prize) continue;
        need(Number.isInteger(f.prize.at) && f.prize.at >= 1 && f.prize.at <= f.cities.length, `front ${id}: prize at a city`);
        need(f.prize.what && (f.prize.food || f.prize.divisions), `front ${id}: prize says what it gives`);
        cond(f.prize.when, `front ${id}: prize`);
    }
    for (const m of D.modifiers || []) {
        cond(m.when, `modifier ${m.label}`);
        for (const f of m.fronts || [m.front]) need(fronts[f], `modifier ${m.label}: front ${f}`);
        need(m.strength || m.pressure, `modifier ${m.label}: strength or pressure`);
    }
    for (const x of D.extraThreats || []) {
        cond(x.when, 'extraThreats');
        need(fronts[x.front], `extraThreats: front ${x.front}`);
        for (const t of Object.keys(x.pressure)) need(turnIds.has(t), `extraThreats: season ${t}`);
        for (const f of x.foes) need(factions[f], `extraThreats: foe ${f}`);
    }
    for (const st of D.scoring.stars) cond(st.when, `star ${st.id}`);
    for (const x of D.epilogue.texts) cond(x.when, 'epilogue');
    need(!D.epilogue.texts[D.epilogue.texts.length - 1].when, 'epilogue: the last text has no condition');

    // ── Fronts ──
    for (const id of D.frontOrder) need(fronts[id], `frontOrder: ${id}`);
    for (const [id, f] of Object.entries(fronts)) {
        need(D.frontOrder.includes(id), `front ${id} not in frontOrder`);
        need(f.history.length === D.turns.length, `front ${id}: history has ${f.history.length} seasons`);
        need(f.holders.length === D.turns.length, `front ${id}: holders has ${f.holders.length} seasons`);
        for (const line of f.history.concat(D.startLines[id])) need(line >= 0 && line <= f.cities.length, `front ${id}: line ${line}`);
        for (const h of f.holders) need(factions[h], `front ${id}: holder ${h}`);
        if (f.cap) {
            need(f.cap.reach < f.cities.length && f.cap.failed && f.cap.reached, `front ${id}: cap`);
            // A cap opened by a battle: a battle on this front, brought by the cap's choice.
            if (f.cap.battle) {
                const def = (D.battles || {})[f.cap.battle.id];
                need(def && def.front === id && !def.final && !def.reward, `front ${id}: cap battle ${f.cap.battle.id}`);
                cond(f.cap.battle.when, `front ${id}: cap battle`);
            }
            const reward = f.cap.reached && f.cap.reached.reward;
            if (reward) {
                cond(reward.when, `front ${id}: cap reward`);
                need(reward.note, `front ${id}: cap reward note`);
            }
        }
    }

    // ── Factions and cards ──
    const art = Art.create(D);
    for (const [id, f] of Object.entries(factions)) {
        need(f.name && f.short, `faction ${id}: name and short`);
        need(f.cries && f.cries.beaten && f.cries.surging, `faction ${id}: cries`);
        if (f.trait) cond(f.trait.when, `faction ${id} trait`);
        if (f.sign) need(Art.SIGNS[f.sign], `faction ${id}: sign ${f.sign}`);
        need(FACTION_KINDS.includes(f.kind), `faction ${id}: kind ${f.kind}`);
        need(/^<svg class="cw-face"/.test(art.shield(id, f)), `faction ${id}: shield`);
    }
    for (const [id, c] of Object.entries(cards)) {
        for (const f of c.fronts || []) need(fronts[f], `card ${id}: front ${f}`);
        if (c.calm) for (const f of c.calm.fronts) need(fronts[f], `card ${id}: calm front ${f}`);
        if (c.needs) need(c.needs === 'unrest', `card ${id}: needs ${c.needs}`);
        cond(c.when, `card ${id}`);
    }

    // ── Seasons ──
    const drawn = new Set();
    for (const c of Object.values(cards)) if (c.advisor) drawn.add(c.advisor[1]);
    for (const [i, t] of D.turns.entries()) {
        const at = `season ${t.id || i}`;
        // The seasons end in order (engine prevOf: the season before is the one listed before).
        const endOf = x => x.end[0] * 12 + x.end[1];
        need(Array.isArray(t.end) && (!i || endOf(t) > endOf(D.turns[i - 1])), `${at}: ends after the season before it`);
        need(t.choice && t.choice.options.some(o => o.id === t.choice.history), `${at}: the fork's history`);
        // A season's incidents: one or a list, ids and answers unique within it.
        const incidents = [].concat(t.incident || []);
        const answers = incidents.flatMap(inc => inc.options.map(o => o.id));
        need(new Set(answers).size === answers.length, `${at}: incident answers share an id`);
        need(new Set(incidents.map(inc => inc.id)).size === incidents.length, `${at}: incidents share an id`);
        for (const inc of incidents) {
            need(inc.options.some(o => o.id === inc.history), `${at}: the incident ${inc.id}'s history`);
            cond(inc.when, `${at}: incident ${inc.id}`);
        }
        for (const [fid, th] of Object.entries(t.threats)) {
            need(fronts[fid], `${at}: threat on ${fid}`);
            // A threat's own name and trait for one of its attackers (rules 8).
            for (const f of Object.keys(th.as || {})) need((th.foes || []).includes(f), `${at}: ${fid} names ${f}, which does not attack`);
            for (const [f, tr] of Object.entries(th.traits || {})) {
                need((th.foes || []).includes(f), `${at}: ${fid} trait for ${f}, which does not attack`);
                need(tr.name && tr.text && tr.motion, `${at}: ${fid} trait for ${f} needs a name, words and a motion`);
                cond(tr.when, `${at}: ${fid} trait for ${f}`);
            }
            for (const f of th.foes || []) need(factions[f], `${at}: foe ${f}`);
            if (th.who) drawn.add(th.who[1]);
        }
        for (const id of t.cards) need(cards[id], `${at}: card ${id}`);
        if (t.army) {
            for (const [id] of t.army) need(D.troops[id], `${at}: troop ${id}`);
            need(t.army.reduce((a, [, n]) => a + n, 0) === t.mobilize, `${at}: army adds up to mobilize`);
        }
        if (t.battle) need(D.battles[t.battle], `${at}: battle ${t.battle}`);
        for (const x of [t.choice, ...incidents]) if (x && x.who) drawn.add(x.who[1]);
        // A dilemma's debate: each line names a person (drawn) or a group.
        for (const x of [t.choice, ...incidents]) for (const v of (x && x.talk) || []) {
            need(v.text && (v.who || v.as), `${t.id}: a debate line needs a speaker and words`);
            if (v.who) drawn.add(v.who[1]);
        }
        for (const v of t.voices || []) {
            need(v.at === D.map.hubId || t.threats[v.at], `${at}: voice at ${v.at} does not fight`);
            if (v.by) need(t.threats[v.at] && t.threats[v.at].foes.includes(v.by), `${at}: ${v.by} does not attack ${v.at}`);
            else need(v.who, `${at}: a voice of the player's side names who`);
            if (v.src) need(v.src[0] && SOURCE.test(v.src[1]), `${at}: source of ${v.text}`);
            if (v.who) drawn.add(v.who[1]);
        }
    }

    // ── The map: every railway joins the hub's network ──
    {
        const key = ([lat, lng]) => `${lat},${lng}`;
        const { box, hub, railways = [] } = D.map;
        const reached = new Set([key(hub.slice(1))]);
        let grew = true;
        while (grew) {
            grew = false;
            for (const r of railways) {
                if (r.pts.some(p => reached.has(key(p))) && !r.pts.every(p => reached.has(key(p)))) { r.pts.forEach(p => reached.add(key(p))); grew = true; }
            }
        }
        for (const r of railways) {
            need(r.pts.length >= 2 && r.pts.every(([lat, lng]) => lat >= box.south && lat <= box.north && lng >= box.west && lng <= box.east), `railway ${r.id}: inside the map`);
            need(r.pts.every(p => reached.has(key(p))), `railway ${r.id}: joins the hub's network`);
        }
        // Operations: a season and phase that exist, a choice's flag or a
        // card that can set them off, a speaker with a portrait, and
        // every point inside the map.
        const inside = ([lat, lng]) => lat >= box.south && lat <= box.north && lng >= box.west && lng <= box.east;
        for (const [id, op] of Object.entries(D.map.operations || {})) {
            const at = `operation ${id}`;
            const turn = D.turns.find(t => t.id === op.turn);
            need(turn, `${at}: no season ${op.turn}`);
            need(['plan', 'review'].includes(op.phase), `${at}: phase ${op.phase}`);
            if (op.card) need(cards[op.card] && turn && turn.cards.includes(op.card), `${at}: card ${op.card} not in its season`);
            if (op.flag) need(D.turns.some(t => [t.choice].concat(t.incident || []).some(c => c.options.some(o => o.flag === op.flag))), `${at}: no choice sets ${op.flag}`);
            need(D.portraits[op.who[1]], `${at}: no portrait for ${op.who[1]}`);
            need(op.steps.length > 0, `${at}: no steps`);
            for (const [i, step] of op.steps.entries()) {
                need(step.date && step.text && step.draw.length, `${at} step ${i}: date, text and drawing`);
                for (const d of step.draw) {
                    const pts = d.path || [d.gather || d.clash].filter(Boolean);
                    need(pts.length && pts.every(inside), `${at} step ${i}: a mark outside the map`);
                    if (d.path) need(d.path.length >= 2 && ['strike', 'beaten', 'next'].includes(d.style) && (d.side === 'red' || ['white', 'interv', 'axis'].includes(d.side)), `${at} step ${i}: arrow ${JSON.stringify(d.style)}`);
                }
            }
        }
        for (const [id, f] of Object.entries(fronts)) {
            for (const [name, lat, lng] of f.cities) need(lat >= box.south && lat <= box.north && lng >= box.west && lng <= box.east, `front ${id}: ${name} inside the map`);
        }
    }

    // ── Battles ──
    for (const [id, def] of Object.entries(D.battles || {})) {
        const at = `battle ${id}`;
        need(def.id === id, `${at}: id`);
        need(def.sides && def.sides.player && def.sides.enemy, `${at}: sides`);
        need(def.front === undefined || fronts[def.front], `${at}: front ${def.front}`);
        // A season's battle moves its front's strength (reward), or opens
        // its front's last cities (a cap's battle) and says what it decides.
        const opens = Object.values(fronts).some(f => f.cap && f.cap.battle && f.cap.battle.id === id);
        // (A prelude pays by the flag its win sets, `wins`.)
        need(def.final || def.reward || def.wins || (opens && def.stakes && def.outcome), `${at}: a season's battle has a reward`);
        // A battle history lost pays only a win, and says so (stakes).
        if (def.reward && def.reward.wonBy) need(typeof D.texts.battleWon === 'string' && def.stakes, `${at}: a won battle's words (texts.battleWon, stakes)`);
        cond(def.when, at);
        const rows = def.map.length, cols = def.map[0].length;
        need(def.map.every(r => r.length === cols), `${at}: map rows of one length`);
        for (const row of def.map) for (const ch of row) need(def.terrain[ch], `${at}: terrain ${ch}`);
        const inside = ([r, c]) => r >= 0 && c >= 0 && r < rows && c < cols;
        for (const g of def.goals) need(inside(g.at), `${at}: goal ${g.name}`);
        for (const post of Battle.postsOf(def)) need(post.name && inside(post.at), `${at}: post ${post.name}`);
        if (def.breach !== undefined) need(Number.isInteger(def.breach) && def.breach >= 1 && def.breach <= Battle.postsOf(def).length, `${at}: breach`);
        // A board is won by a goal, or held (outlast) by its posts.
        need(def.goals.length || (def.outlast && Battle.postsOf(def).length), `${at}: a goal, or a post to outlast with`);
        // The open ground's season (war.css .cw-ground-base.is-*; a board with snow is winter).
        need(def.ground === undefined || ['summer', 'spring', 'autumn', 'steppe'].includes(def.ground), `${at}: ground ${def.ground}`);
        // Named ground: tiles of the board, a name.
        for (const w of def.wings || []) need(w.id && w.name && ['strike', 'fighter'].includes(w.kind) && w.hp > 0 && (w.kind === 'fighter' || w.atk > 0), `${at}: wing ${w.id}`);
        need(new Set((def.wings || []).map(w => w.id)).size === (def.wings || []).length, `${at}: wings share an id`);
        if (def.sky) need((def.wings || []).some(w => w.kind === 'strike'), `${at}: an enemy sky over no attack wing`);
        if (def.skyWing) need(def.sky && def.skyWing.name && def.skyWing.hp > 0, `${at}: the enemy's fighter wing`);
        if (def.fog) need(Array.isArray(def.fog.turns) && def.fog.turns.every(t => t >= 1 && t <= def.turnLimit), `${at}: fog turns`);
        for (const t of def.grounded || []) need(t >= 1 && t <= def.turnLimit, `${at}: grounded turn ${t}`);
        if (def.lesson && !def.lesson.air) need(def.supply && def.supply.enemy && ['supply', 'close', 'closed'].every(k => typeof def.lesson[k] === 'string' && def.lesson[k]), `${at}: lesson needs the enemy's supply and its three steps`);
        if (def.lesson && def.lesson.air) need((def.wings || []).length && ['sky', 'cover', 'strike', 'flown'].every(k => typeof def.lesson.air[k] === 'string' && def.lesson.air[k]), `${at}: the air lesson needs wings and its four steps`);
        for (const area of def.areas || []) need(area.name && area.tiles.length && area.tiles.every(inside), `${at}: area ${area.name}`);
        // Supply: each side's sources are tiles of the board.
        for (const side of ['player', 'enemy']) for (const src of (def.supply && def.supply[side]) || []) need(inside(src), `${at}: supply source ${src}`);
        for (const [lid, l] of Object.entries(def.lines || {})) {
            need(l.rear && inside([l.rear.rows[0], l.rear.cols[0]]) && inside([l.rear.rows[1], l.rear.cols[1]]), `${at}: line ${lid} rear`);
            need(inside(l.fallback), `${at}: line ${lid} fallback`);
        }
        for (const [sid, s] of Object.entries(def.sectors || {})) need(s.alarm && ['r', 'c'].includes(s.alarm.axis), `${at}: sector ${sid} alarm`);
        const allFlags = Object.fromEntries(def.units.filter(u => u.flag).map(u => [u.flag, true]));
        const b = Battle.start(def, allFlags, null);
        const ids = new Set();
        for (const u of def.units) {
            need(!ids.has(u.id), `${at}: unit ${u.id} twice`);
            ids.add(u.id);
            need(u.side === def.sides.player || u.side === def.sides.enemy, `${at}: ${u.id} side ${u.side}`);
            need(inside(u.at), `${at}: ${u.id} on the board`);
            // A unit of the other road (noFlag) is looked for on the board without that flag.
            const flags = u.noFlag ? Object.assign({}, allFlags, { [u.noFlag]: false }) : allFlags;
            const on = u.noFlag ? Battle.start(def, flags, null) : b;
            const placed = on.units.concat(on.pending).find(x => x.id === u.id);
            need(placed && Battle.enterCost(b, placed, u.at[0], u.at[1]) < Infinity, `${at}: ${u.id} starts on ground it cannot enter`);
            if (u.rail && placed) need(Battle.reachable(b, placed).length > 0, `${at}: ${u.id}'s railway runs somewhere`);
            if (u.role) need(Battle.ROLES[u.role], `${at}: ${u.id} role ${u.role}`);
            // The pictures war/ui/glyphs.js draws for a unit's look.
            if (u.look) need(LOOKS.includes(u.look), `${at}: ${u.id} look ${u.look}`);
            if (u.pic) need(PICS.includes(u.pic), `${at}: ${u.id} pic ${u.pic}`);
            if (u.line) need(def.lines[u.line], `${at}: ${u.id} line ${u.line}`);
            if (u.feat) need(Battle.FEATS[u.feat.kind], `${at}: ${u.id} feat kind ${u.feat.kind}`);
            if (u.card) need(cards[u.card], `${at}: ${u.id} card ${u.card}`);
            // A unit that comes late enters within the battle's turns; a
            // marching unit's aim is a tile of the board.
            if (u.arrive !== undefined) need(Number.isInteger(u.arrive) && u.arrive >= 2 && u.arrive <= def.turnLimit, `${at}: ${u.id} arrives on turn ${u.arrive}`);
            if (u.aim) need(inside(u.aim), `${at}: ${u.id} aim`);
            if (u.person) drawn.add(u.person[1]);
        }
        for (const raid of Battle.raidsOf(def)) {
            for (const uid of raid.units) need(ids.has(uid), `${at}: air raid on ${uid}`);
            need(Battle.raidTurns(raid).every(t => Number.isInteger(t) && t >= 1 && t <= def.turnLimit), `${at}: air raid turns`);
            need(Number.isInteger(raid.atk) && raid.atk > 0 && raid.dmg === undefined, `${at}: air raid atk (the attack of its planes: battle.js strikeWeight)`);
            need(raid.against === undefined || raid.against === 'enemy', `${at}: air raid against ${raid.against}`);
        }
        // Weather: spans in order that do not overlap, each turning known
        // ground into known ground, and a name to tell the change by.
        let lastTo = 0;
        for (const w of def.weather || []) {
            need(Number.isInteger(w.from) && w.from > lastTo && (w.to === undefined || w.to >= w.from), `${at}: weather spans in order (${w.name})`);
            lastTo = w.to === undefined ? Infinity : w.to;
            need(typeof w.name === 'string' && w.name, `${at}: weather name`);
            for (const [from, to] of Object.entries(w.tiles || {})) need(def.terrain[from] && def.terrain[to], `${at}: weather ${w.name} turns ${from} into ${to}`);
        }
        // The arms: a vs is a number for each kind it names.
        for (const u of def.units) for (const [k, n] of Object.entries(Object.assign({}, Battle.kindOf(def, u.kind).vs, u.vs))) need(Number.isInteger(n), `${at}: ${u.id} vs ${k}`);
        const speakers = new Set([...ids].concat(def.units.filter(u => u.feat && u.feat.unit).map(u => u.feat.unit.id)));
        const feats = new Set(def.units.filter(u => u.feat).map(u => u.feat.id));
        for (const v of def.voices || []) {
            need([].concat(v.unit).every(u => speakers.has(u)), `${at}: speaker of ${v.text}`);
            need(VOICE_WHEN.test(v.when), `${at}: voice when ${v.when}`);
            if (v.when.startsWith('feat:')) need(feats.has(v.when.slice(5)), `${at}: voice feat ${v.when}`);
            if (v.when.startsWith('turned:')) need(def.lines[v.when.slice(7)], `${at}: voice line ${v.when}`);
            need(v.who || v.by || v.face, `${at}: a picture for ${v.text}`);
            if (v.by) need(factions[v.by], `${at}: voice faction ${v.by}`);
            if (v.src) need(SOURCE.test(v.src[1]), `${at}: source of ${v.text}`);
            if (v.who) drawn.add(v.who[1]);
            if (v.face) drawn.add(v.face);
        }
    }

    // ── Portraits and the screen's words ──
    for (const id of drawn) need(art.people[id], `portrait for ${id}`);
    // Every portrait is drawn with known features, and no two alike even
    // without their side's colour.
    const looks = new Map();
    for (const [id, p] of Object.entries(art.people)) {
        for (const [k, v] of Object.entries(p)) if (k !== 'side' && k !== 'photo') need((Art.FEATURES[k] || []).includes(v), `portrait ${id}: ${k} ${v}`);
        // A photograph in the drawing's place names the Commons file it came from and its licence.
        if (p.photo) need(typeof p.photo.file === 'string' && p.photo.file && typeof p.photo.licence === 'string' && p.photo.licence, `portrait ${id}: photo needs its file and licence`);
        need(Art.SIDE[p.side], `portrait ${id}: side ${p.side}`);
        const look = JSON.stringify(Object.keys(Art.FEATURES).map(k => p[k] || null));
        need(!looks.has(look), `portrait ${id} drawn like ${looks.get(look)}`);
        looks.set(look, id);
    }
    // Speakers' titles (roles): every person who speaks in a season has
    // one, a plain title or [season id, title] pairs in season order.
    if (D.roles) {
        const order = D.turns.map(t => t.id);
        for (const [id, r] of Object.entries(D.roles)) {
            const ok = typeof r === 'string' ? r.length > 0 : Array.isArray(r) && r.length > 0 && r.every(([turn, title], i) => order.includes(turn) && title && (!i || order.indexOf(turn) > order.indexOf(r[i - 1][0])));
            need(ok, `roles: ${id}`);
        }
        const speakers = new Set();
        for (const t of D.turns) {
            for (const v of t.voices || []) if (v.who && !v.op) speakers.add(v.who[1]);
            for (const c of [t.choice].concat(t.incident || [])) for (const v of (c && c.talk) || []) if (v.who) speakers.add(v.who[1]);
        }
        for (const id of speakers) need(D.roles[id], `roles: no title for speaker ${id}`);
    }
    // Scenes: every picture a scene, a fork or a battle names has its
    // caption, its credit and its file (and the small copy it promises), and
    // every witness names who spoke and where it is written.
    const pictures = D.pictures || {};
    const picture = (id, at) => {
        const p = pictures[id];
        need(p, `${at}: picture ${id}`);
        if (p) {
            need(p.w > 0 && p.h > 0 && p.caption && p.credit && SOURCE.test(p.credit[1]), `${at}: picture ${id} caption and credit`);
            const file = n => fs.existsSync(path.join(__dirname, '../../public', D.pictureDir || '', n));
            need(file(`${id}-v1.webp`), `${at}: picture ${id} file`);
            if (p.sm) need(file(`${id}-v1-sm.webp`), `${at}: picture ${id} small file`);
        }
    };
    const witness = (v, at) => v && need((v.who || v.as) && v.text && v.src && /^(https:\/\/|\/commulingo\/)/.test(v.src[1]), `${at}: witness ${v.text}`);
    const scene = (sc, at) => {
        if (!sc) return;
        if (sc.picture) picture(sc.picture, at);
        if (sc.poster) picture(sc.poster, at);
        witness(sc.witness, at);
    };
    for (const t of D.turns || []) {
        scene(t.scene, `season ${t.id} scene`);
        for (const c of [t.choice].concat(t.incident || [])) if (c && c.picture) picture(c.picture, `season ${t.id} ${c.title}`);
    }
    for (const [id, def] of Object.entries(D.battles || {})) scene(def.scene, `battle ${id} scene`);
    if (D.epilogue) scene(D.epilogue.scene, 'epilogue scene');
    for (const [id, c] of Object.entries(cards)) witness(c.witness, `card ${id}`);
    // The glossary: a term, a line on it, and a link inside the site or none.
    for (const g of D.glossary || []) need(g.term && g.gloss && (g.href === null || g.href === undefined || /^\/commulingo\//.test(g.href)), `glossary: ${g.term}`);
    need(new Set((D.glossary || []).map(g => g.term)).size === (D.glossary || []).length, 'glossary: a term twice');
    for (const h of D.ui.hud) need(stats.includes(h.stat), `ui.hud: stat ${h.stat}`);
    need(D.ui.hud.filter(h => h.command).length === 1, 'ui.hud: one stat sets command');
    for (const k of Object.keys(D.ui.cardStats)) need(stats.includes(k), `ui.cardStats: ${k}`);
    for (const k of ['player', 'playerUnits', 'enemy', 'unit', 'leader', 'food', 'unrest', 'save']) need(D.ui[k], `ui.${k}`);
    if (D.ui.theme) need(THEMES.includes(D.ui.theme), `ui.theme ${D.ui.theme}`);
    for (const [side, cap] of Object.entries(D.ui.caps || {})) need(['red', 'white'].includes(side) && CAPS.includes(cap), `ui.caps ${side}: ${cap}`);
    need(D.ui.aria && D.ui.aria.calendar && D.ui.aria.stats && D.ui.aria.army, 'ui.aria');
    // Sounds (war/ui/sound.js): known cue names, each with a file.
    if (D.ui.sounds) {
        const { CUES } = require('../../public/js/war/ui/sound.js');
        for (const [name, src] of Object.entries(D.ui.sounds.cues || {})) {
            need(CUES[name.split('.')[0]], `ui.sounds: cue ${name}`);
            need([].concat(src).length && [].concat(src).every(f => typeof f === 'string' ? f : f && f.src), `ui.sounds: ${name} has a file`);
        }
    }
    need(D.map.legend && D.map.historyLegend, 'map legends');
    return problems;
}

module.exports = { checkScenario };
