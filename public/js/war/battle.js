/* global module */
/* The tactical battle of the war games (public/js/war/): a square grid,
   the player's side moving first each turn, the enemy answering by fixed
   rules. Deterministic and DOM-free like the campaign engine; the campaign
   logs each order as 'b:<name>' and restore replays them. The board, its
   units and its moments are data (a scenario's battles; schema in
   dev_docs/war-engine.md).

   Orders (the player's side): move(unit, row, col), attack(unit, target),
   wait(unit), feat(unit, target?), end(). (An order is taken back by the
   war's log replayed without it: engine.js takeBack.)

   Sides: def.sides names them ({ player: 'red', enemy: 'white' }); every
   unit's side is one of the two, and a unit that surrenders changes side.

   The ground: terrain by map letter (cost, def, and the flags water, span,
   ford, fort). A river (water) is closed to the armies and open to boats
   (units with naval), which also pass under a bridge (span). An armoured
   train (rail) keeps to the board's railway (def.rails), fast along it
   (railMv). A ford is the
   player's road only and closes once the wind turns (def.windTurns), its
   water hurting whoever is still on it. Guns (a unit kind that wears, by
   default 'art') wear a fortification down and draw no counter.

   More than one way in: a player unit standing in a line's rear (lines[id]
   .rear, a rectangle of dry ground) turns it and its holders lose the
   ground; the one enemy reserve (role strike) rides to the sector pressed
   hardest (sectors[id].alarm, a row or column and the way the player comes)
   and stays there while the danger lasts. A board may name a post the
   player must hold (protect): an enemy unit standing on it ends the battle
   lost, and an enemy raider (role raid) makes for it, riding past the
   player's units; a strike group (role push) makes for it on foot,
   halted by every player unit it meets. A board to be held (outlast)
   is won by keeping the post through its last turn, and sooner by
   taking its goal. A unit with wake
   stays put until that turn, and a board's air raids (air: one raid or a
   list) strike chosen units at the end of the enemy turns they name. A
   board's weather (weather) turns its ground into other ground for a span
   of turns: a river freezes, a road sinks in mud; whoever stands where
   they could not go when it turns takes the water's hurt. A hunter (role hunt) goes
   for the player's unit standing most alone, and a flanker (flank: n)
   strikes a unit with no friend beside it n harder.

   The arms meet unequally: a kind's vs ({ kind: n }) adds n to its blows
   on units of that kind (less when negative), counters included: the
   anti-tank gun against armour, the rifle against it. A kind that breaks
   (armour) is not halted by the enemy beside it as it moves.

   A board may give the armies their supply (supply: each side's source
   tiles): a unit that cannot trace open ground back to one of its side's
   sources — ground no enemy stands on, nor beside unless a friend
   stands on it or beside it too — is cut off: it strikes at a share of its power, defends worse,
   wastes away each turn, and an enemy unit cut off since before the turn
   and broken below half lays down its arms with no ring about it. A board that takes prisoners
   (prisoners) sends those who surrender off the board instead of over to
   the player. Units may come late (arrive: the turn they enter on), a
   garrison may sally (role guard: it strikes what comes within reach of
   its post and goes back, role field: it moves each turn to where it
   strikes best, breaks out of a pocket, falls back when broken and
   closes with a threat to the goals), a board may have several posts to hold
   (protect as a list, lost when breach of them are entered) and may ask
   for all its goals at once (goalsAll).

   A battle has its decisive moments: a player unit
   may carry a feat, used once a battle (FEATS: strike, assault, muster,
   ride, ferry, order, brace, and those that are one commander's own:
   drive, again, hug, ambush, regroup, twin, rally, raid, charge, close,
   rout, trail, parley, and the guns' prep, creep, spoil, direct);
   a skirmisher may still move after it strikes; and an enemy
   unit beaten below half its men, with three player units beside it, lays
   down its arms and joins the player (surrender). */
(function (root) {
    'use strict';

    const SURROUND_CAP = 2;
    const YIELD_RING = 3;           // player units beside a broken enemy unit that make it surrender
    const WATER_DAMAGE = 3;
    // A unit cut off from supply: its attack's share, the defence it loses,
    // the men it loses each turn (a board's supply may say otherwise).
    const CUT = { weak: 0.5, bare: 1, hurt: 2 };
    const TURNED_BONUS = 1;
    const DIRS = [[-1, 0], [1, 0], [0, -1], [0, 1]];
    // What a unit kind does beyond its numbers: counter, whether it strikes
    // back when struck in melee; wears, whether its blows wear a
    // fortification down; vs, its blows' bonus on each other kind; breaks,
    // whether it moves on past the enemy beside it. A board may add kinds
    // or change these (def.kinds; vs merges entry by entry) and a unit may
    // say so itself. tank and at are the armour and the anti-tank gun.
    // A board's kind may be a sort of one of these arms (as: 'inf'): it is
    // that arm in every rule here (vs, the planes' weight, a leader's arms)
    // and adds its own to it: mv and range, which its units need not then
    // say; skirmish, flank and naval, every unit of it having them (2026-12-05, the
    // owner: a unit's name on the screen tells its numbers. 「조국 전선」's
    // motorised foot, garrisons, heavy armour, rockets, and its horse, which
    // the screen calls 기병 as the civil war's but is an arm of its own).
    // The unit keeps the arm as kind and the sort as type.
    const KINDS = {
        art: { counter: false, wears: true },
        inf: { vs: { tank: -2 } },
        cav: { vs: { tank: -2 } },
        tank: { breaks: true, vs: { inf: 1, cav: 1, at: -1 } },
        at: { vs: { tank: 3 } },
    };
    const PLAIN = { counter: true, wears: false, breaks: false, skirmish: false, flank: 0, naval: false };

    const sidesOf = def => def.sides || { player: 'player', enemy: 'enemy' };
    const kindOf = (def, kind) => {
        const own = def.kinds && def.kinds[kind];
        const arm = own && own.as;
        const base = arm ? kindOf(def, arm) : Object.assign({}, PLAIN, KINDS[kind], { vs: KINDS[kind] && KINDS[kind].vs });
        return Object.assign({}, base, own, { vs: Object.assign({}, base.vs, own && own.vs) });
    };

    // Whether a unit takes the field. A flag comes from a choice made in
    // the campaign; need and card from the season's plan on the battle's
    // front (muster): a unit with need joins when the front's strength
    // beats the pressure by that much, one with card when that card was
    // sent there. Without a muster (tests of the board alone) every unit
    // whose flag holds takes the field. noFlag: a unit that takes the field
    // only on the other road (that flag not set). A choice of the season the
    // battle is fought in also passes as the flag `choice:<option id>`
    // (engine choiceFlags), for a board that answers this season's fork.
    function joins(u, flags, muster, def) {
        if (u.flag && !(flags && flags[u.flag])) return false;
        if (u.noFlag && flags && flags[u.noFlag]) return false;
        const player = def ? sidesOf(def).player : u.side;
        if (!muster || u.side !== player) return true;
        if (u.card) return muster.cards.includes(u.card);
        return !(u.need > muster.margin);
    }

    // A unit's short name on its counter. A bare number (「106」 for the
    // 106th Infantry Division) reads like the strength beside it, so it
    // takes its arm from the full name: 106보병, 100소총, 29차량, 51사단.
    function tagOf(u) {
        const tag = u.tag || u.name;
        if (!/^[0-9]+$/.test(tag)) return tag;
        const m = /^제[0-9]+(.*?)(사단|여단|연대|군단|군)$/.exec(u.name || '');
        if (m) return tag + (m[1] ? m[1].slice(0, 2) : m[2]);
        // The same of an English name: "106th Infantry Division" → 106 Inf, "51st Division" → 51 Div.
        const e = /^[0-9]+(?:st|nd|rd|th) (?:(.*?) )?(Division|Brigade|Regiment|Corps|Army)$/.exec(u.name || '');
        return e ? `${tag} ${(e[1] || e[2]).slice(0, 3)}` : tag;
    }

    // muster: { margin, fed, commissar, cards } from the campaign's plan;
    // fed is the share of strength hunger leaves a division, and it is
    // the share of their men the player's units bring; a leader (the
    // commissar) steadies the units marked lead (defence +1); arms: { kind:
    // n }, a named leader's (engine personOf), the player's units of that
    // kind attack n more (only there when he is); steady: n, the lead units
    // defend n more besides.
    function start(def, flags, muster) {
        const sides = sidesOf(def);
        const all = def.units
            .filter(u => joins(u, flags, muster, def))
            .map(u => {
                const own = u.side === sides.player && muster;
                const hp = own ? Math.max(1, Math.round(u.hp * muster.fed)) : u.hp;
                const lead = own && muster.commissar && u.lead;
                const kind = kindOf(def, u.kind);
                // A named enemy's gift (u.gift, GIFTS) comes with the feats; the key only where there is one.
                return Object.assign(u.gift ? { gift: u.gift } : {}, {
                    id: u.id, tag: tagOf(u), side: u.side, name: u.name, sub: u.sub || '', kind: kind.as || u.kind, type: u.kind,
                    role: u.role || null, line: u.line || null, wake: u.wake || 0,
                    person: u.person || null, look: u.look || null, pic: u.pic || null, r: u.at[0], c: u.at[1], hp, maxHp: u.hp,
                    atk: u.atk + ((own && muster.arms && muster.arms[kind.as || u.kind]) || 0), def: u.def + (lead ? 1 + (muster.steady || 0) : 0), mv: u.railMv || (u.mv === undefined ? kind.mv : u.mv), range: u.range || kind.range || 1, commissar: Boolean(lead), naval: u.naval === undefined ? kind.naval : Boolean(u.naval), rail: Boolean(u.rail), flank: u.flank === undefined ? kind.flank : u.flank,
                    counter: u.counter === undefined ? kind.counter : u.counter, wears: u.wears === undefined ? kind.wears : u.wears,
                    vs: Object.assign({}, kind.vs, u.vs), breaks: u.breaks === undefined ? kind.breaks : u.breaks,
                    // A feat may hang on a choice of the campaign (feat.flag): without it the unit has none.
                    feat: u.feat && (!u.feat.flag || (flags && flags[u.feat.flag])) ? u.feat : null, skirmish: u.skirmish === undefined ? kind.skirmish : Boolean(u.skirmish),
                    moved: false, acted: false, prev: null,
                    // Where a garrison belongs (role guard) and how far it sallies;
                    // the tile a marching unit makes for instead of the post (aim).
                    post: [u.at[0], u.at[1]], reach: u.reach || 0, aim: u.aim || null, arrive: u.arrive || 0,
                });
            });
        // Units that come late wait off the board (pending) for their turn.
        const units = all.filter(u => !(u.arrive > 1));
        const pending = all.filter(u => u.arrive > 1);
        const turned = {};
        for (const id of Object.keys(def.lines || {})) turned[id] = false;
        // The player's air wings (def.wings): off the board, flown once a turn.
        const wings = (def.wings || []).filter(w => joins(Object.assign({ side: sides.player }, w), flags, muster, def))
            .map(w => Object.assign(w.ace ? { ace: w.ace } : {}, { id: w.id, name: w.name, sub: w.sub || '', kind: w.kind, hp: w.hp, maxHp: w.hp, atk: w.atk || 0, person: w.person || null, flown: false, escorted: false }));
        // The enemy's planes, shown beside the player's: a wing for each of
        // its raids (def.air; a plane for each turn it comes) and one for
        // its fighters (def.sky with def.skyWing: { name, tag, sub, hp }).
        // The fighters lose a plane each turn the player's cover; with
        // none left the sky is open. Without skyWing the sky does not wear.
        // A raid may hang on the campaign's flags like a unit (raid.flag,
        // raid.noFlag): one that does not come is kept by its index.
        const raidsOff = raidsOf(def).map((raid, i) => ((raid.flag && !(flags && flags[raid.flag])) || (raid.noFlag && flags && flags[raid.noFlag]) ? i : -1)).filter(i => i >= 0);
        const foeWings = raidsOf(def).map((raid, i) => ({ raid, i })).filter(x => x.raid.against !== 'enemy' && !raidsOff.includes(x.i))
            .map(({ raid, i }) => ({ id: 'raid' + i, kind: 'strike', name: raid.name || '', sub: raid.sub || '', raid: i, hp: raidTurns(raid).length, maxHp: raidTurns(raid).length }));
        if (def.sky && def.skyWing) foeWings.push({ id: 'sky', kind: 'fighter', name: def.skyWing.name, sub: def.skyWing.sub || '', hp: def.skyWing.hp, maxHp: def.skyWing.hp });
        return {
            def, sides, turn: 1, units, pending, wings, foeWings, raidsOff, cover: false,
            // Fog (def.fog: { turns }): on its turns a gun strikes only what stands beside it and nothing flies.
            fog: def.fog ? def.fog.turns : [], result: null, turned, wear: {}, reserve: null,
            feats: {}, fortBlows: 0, captured: 0, order: null,
            events: [], report: [],
        };
    }

    const key = (r, c) => r * 100 + c;
    // The board's ground letter, under the weather of the turn.
    const tileAt = (b, r, c) => {
        const ch = (b.def.map[r] || '')[c];
        const w = weatherOf(b);
        return (w && w.tiles && w.tiles[ch]) || ch;
    };
    // The weather of turn n (b's own turn by default): the first span that holds it.
    const weatherOf = (b, n = b.turn) => {
        const spans = b.def.weather;
        if (spans) for (const w of spans) if (n >= w.from && n <= (w.to ?? Infinity)) return w;
        return null;
    };
    // The air raids of a board: one or a list; a raid comes on its turn
    // or on each of its turns.
    const raidsOf = def => [].concat(def.air || []);
    const raidTurns = raid => [].concat(raid.turns || raid.turn);
    // A raid of the board that comes in this battle (start: raidsOff).
    const raidOn = (b, raid) => !(b.raidsOff || []).includes(raidsOf(b.def).indexOf(raid));
    const inside = (b, r, c) => r >= 0 && c >= 0 && r < b.def.map.length && c < b.def.map[0].length;
    const alive = b => b.units.filter(u => u.hp > 0);
    const unitAt = (b, r, c) => b.units.find(u => u.hp > 0 && u.r === r && u.c === c) || null;
    const byId = (b, id) => b.units.find(u => u.id === id && u.hp > 0) || null;
    const dist = (a, b) => Math.abs(a.r - b.r) + Math.abs(a.c - b.c);
    const fordOpen = b => Boolean(b.def.windTurns) && b.turn <= b.def.windTurns;
    const within = ([lo, hi], v) => v >= lo && v <= hi;
    const isPlayer = (b, u) => u.side === b.sides.player;
    const isEnemy = (b, u) => u.side === b.sides.enemy;

    const onRail = (b, r, c) => (b.def.rails || []).some(([rr, cc]) => rr === r && cc === c);

    // The posts a board asks the player to hold: one or a list.
    const postsOf = def => [].concat(def.protect || []);

    // ── Supply ──

    // The tiles each side can trace supply to: a flood from its sources
    // over open ground. Ground is open to a side where no enemy unit
    // stands, and, to pass on through it, where no enemy unit stands
    // beside it unless a friend holds it or stands beside it too: a unit
    // shuts its own tile and the four beside it, but not those the other
    // side's units stand beside as well. A river is closed unless bridged
    // (span) or a crossing (terrain supply: true, a ferry). Kept until
    // the board changes.
    // (The measuring bots ask after every move they weigh, so the flood is
    // worked on whole rows at once, each row a number with a bit for each
    // of its tiles: supplyRows. What the roads' drawing needs is worked out
    // tile by tile, and only when a road is asked for: supplyFlood, which
    // is also the flood of a board too wide for a row's bits. The two
    // follow the same rule and tests/unit/war-supply.js holds them to the
    // same tiles.)
    class Reach {
        constructor(bits) { this.bits = bits; }
        has(k) { return this.bits[k] === 1; }
    }
    class ReachRows {
        constructor(rows, cols) { this.rows = rows; this.cols = cols; }
        has(k) {
            const c = k % 100;
            return c >= 0 && c < this.cols && ((this.rows[(k / 100) | 0] >> c) & 1) === 1;
        }
    }
    // The ground supply can cross, a row's bits for each row of the board
    // under a weather. Read off the map once for each board: a board's map
    // and terrain are not changed once it is fought on.
    const supplyGrounds = new WeakMap();
    function supplyGround(b) {
        const def = b.def, weather = weatherOf(b);
        let kept = supplyGrounds.get(def);
        if (!kept || kept.map !== def.map || kept.terrain !== def.terrain) supplyGrounds.set(def, kept = { map: def.map, terrain: def.terrain, by: new Map() });
        let open = kept.by.get(weather);
        if (!open) {
            const rows = def.map.length, cols = def.map[0].length;
            open = new Int32Array(rows);
            for (let r = 0; r < rows; r++) {
                for (let c = 0; c < cols; c++) {
                    const t = terrain(b, r, c);
                    if (!(t.cost >= 99 && !t.span && !t.supply)) open[r] |= 1 << c;
                }
            }
            kept.by.set(weather, open);
        }
        return open;
    }
    const ROW_BITS = 30;
    function supplyRows(b) {
        const sup = b.def.supply;
        const def = b.def, rows = def.map.length, cols = def.map[0].length;
        const open = supplyGround(b);
        // Where each side's units stand ([1] the player's, [2] the enemy's, [0] another's).
        const stand = [new Int32Array(rows), new Int32Array(rows), new Int32Array(rows)];
        for (const u of b.units) {
            if (u.hp <= 0 || u.r < 0 || u.c < 0 || u.r >= rows || u.c >= cols) continue;
            // (Two units asked about on one tile, a move being weighed: the tile is the later one's.)
            const bit = 1 << u.c;
            stand[0][u.r] &= ~bit; stand[1][u.r] &= ~bit; stand[2][u.r] &= ~bit;
            stand[u.side === b.sides.player ? 1 : u.side === b.sides.enemy ? 2 : 0][u.r] |= bit;
        }
        const map = {};
        for (const side of [b.sides.player, b.sides.enemy]) {
            const sources = sup[side === b.sides.player ? 'player' : 'enemy'];
            if (!sources) { map[side] = null; continue; }
            const mine = stand[side === b.sides.player ? 1 : 2], theirs = stand[side === b.sides.player ? 2 : 1], other = stand[0];
            const seen = new Int32Array(rows);
            // The ground supply may come onto, and the ground it passes on through: not where the enemy stands
            // beside it unless a friend stands on it or beside it too; a source gives out until the enemy stands on it.
            const enter = new Int32Array(rows), pass = new Int32Array(rows);
            for (let r = 0; r < rows; r++) {
                const foe = theirs[r] | other[r];
                const foeNear = (foe << 1) | (foe >>> 1) | (r > 0 ? theirs[r - 1] | other[r - 1] : 0) | (r + 1 < rows ? theirs[r + 1] | other[r + 1] : 0);
                const friendNear = (mine[r] << 1) | (mine[r] >>> 1) | (r > 0 ? mine[r - 1] : 0) | (r + 1 < rows ? mine[r + 1] : 0);
                enter[r] = open[r] & ~foe;
                pass[r] = mine[r] | ~(foeNear & ~friendNear);
            }
            for (const [r, c] of sources) {
                if (r < 0 || c < 0 || r >= rows || c >= cols) continue;
                if ((theirs[r] | other[r]) & (1 << c)) continue;
                seen[r] |= 1 << c; pass[r] |= 1 << c;
            }
            // Down and up the board until nothing more is reached.
            for (let grew = true; grew;) {
                grew = false;
                for (let sweep = 0; sweep < 2; sweep++) {
                    for (let i = 0; i < rows; i++) {
                        const r = sweep ? rows - 1 - i : i;
                        const across = (r > 0 ? seen[r - 1] & pass[r - 1] : 0) | (r + 1 < rows ? seen[r + 1] & pass[r + 1] : 0);
                        for (;;) {
                            const on = seen[r] & pass[r];
                            const more = ((on << 1) | (on >>> 1) | across) & enter[r] & ~seen[r];
                            if (!more) break;
                            seen[r] |= more; grew = true;
                        }
                    }
                }
            }
            map[side] = new ReachRows(seen, cols);
        }
        return { map, roads: null };
    }
    // The board a flood was made for: the turn, and every living unit's side and tile.
    function supplyStamp(b) {
        const stamp = [b.turn];
        for (const u of b.units) if (u.hp > 0) stamp.push(u.side, u.r, u.c);
        return stamp;
    }
    function supplyFresh(b, stamp) {
        if (stamp[0] !== b.turn) return false;
        let i = 1;
        for (const u of b.units) {
            if (u.hp <= 0) continue;
            if (stamp[i] !== u.side || stamp[i + 1] !== u.r || stamp[i + 2] !== u.c) return false;
            i += 3;
        }
        return i === stamp.length;
    }
    // The four tiles beside one, as steps of its key (DIRS' order).
    const BESIDE = [-100, 100, -1, 1];
    // Who stands where, and each side's sources: filled and emptied by each flood.
    let floodAt = new Uint8Array(0), floodBase = new Uint8Array(0);
    function supplyFlood(b, withRoads) {
        const sup = b.def.supply;
        const def = b.def, rows = def.map.length, cols = def.map[0].length;
        const size = rows * 100;
        const weather = weatherOf(b), swap = weather && weather.tiles;
        if (floodAt.length < size) { floodAt = new Uint8Array(size); floodBase = new Uint8Array(size); }
        // Who stands where: 1 the player's side, 2 the enemy's, 3 another's.
        const at = floodAt, base = floodBase;
        for (const u of b.units) {
            if (u.hp <= 0 || u.r < 0 || u.c < 0 || u.r >= rows || u.c >= 100) continue;
            at[u.r * 100 + u.c] = u.side === b.sides.player ? 1 : u.side === b.sides.enemy ? 2 : 3;
        }
        const map = {}, roads = {};
        for (const side of [b.sides.player, b.sides.enemy]) {
            const sources = sup[side === b.sides.player ? 'player' : 'enemy'];
            if (!sources) { map[side] = null; continue; }
            const me = side === b.sides.player ? 1 : 2;
            const seen = new Uint8Array(size);
            const queue = [];
            // Each reached tile's distance from a source, and the tiles
            // supply passes on through (for the road drawn on the board).
            const dist = withRoads ? new Map() : null, passes = withRoads ? new Set() : null, order = withRoads ? [] : null;
            for (const [r, c] of sources) {
                const k = key(r, c);
                const o = at[k];
                if (o && o !== me) continue;
                seen[k] = 1; base[k] = 1; queue.push(k);
                if (withRoads) dist.set(k, 0);
            }
            for (let head = 0; head < queue.length; head++) {
                const k = queue[head];
                if (withRoads) order.push(k);
                // Supply does not pass on through ground the enemy stands
                // beside unless a friend stands on it or beside it too (ground
                // both sides reach is open); a source itself gives out until
                // the enemy stands on it.
                if (at[k] !== me && !base[k]) {
                    let foe = false, friend = false;
                    for (let i = 0; i < 4; i++) {
                        const o = at[k + BESIDE[i]];
                        if (o) { if (o === me) friend = true; else foe = true; }
                    }
                    if (foe && !friend) continue;
                }
                if (withRoads) passes.add(k);
                const r = (k / 100) | 0, c = k % 100;
                for (let i = 0; i < 4; i++) {
                    const rr = r + DIRS[i][0], cc = c + DIRS[i][1];
                    if (rr < 0 || cc < 0 || rr >= rows || cc >= cols) continue;
                    const kk = rr * 100 + cc;
                    if (seen[kk]) continue;
                    const ch = def.map[rr][cc];
                    const t = def.terrain[(swap && swap[ch]) || ch] || def.terrain['.'];
                    if (t.cost >= 99 && !t.span && !t.supply) continue;
                    const o = at[kk];
                    if (o && o !== me) continue;
                    seen[kk] = 1; queue.push(kk);
                    if (withRoads) dist.set(kk, dist.get(k) + 1);
                }
            }
            for (const [r, c] of sources) base[key(r, c)] = 0;
            map[side] = new Reach(seen);
            if (withRoads) roads[side] = { order, dist, passes };
        }
        for (const u of b.units) if (u.hp > 0 && u.r >= 0 && u.c >= 0 && u.r < rows && u.c < 100) at[u.r * 100 + u.c] = 0;
        return { map, roads: withRoads ? roads : null };
    }
    function supplyMap(b) {
        if (!b.def.supply) return null;
        const kept = b.supplyCache;
        if (kept && supplyFresh(b, kept.stamp)) return kept.map;
        const flood = b.def.map[0].length <= ROW_BITS ? supplyRows(b) : supplyFlood(b, false);
        b.supplyCache = { stamp: supplyStamp(b), map: flood.map, roads: null };
        return flood.map;
    }

    // The roads drawn on the board: among the shortest ways back to a
    // source, the one with the fewest turns (a plain flood's first-found
    // way zigzags). Drawing only; which tiles have supply is the flood's.
    // A state is a tile and the direction it was entered by; each tile
    // keeps its best state, each state the state it came from.
    function straightRoads(order, dist, passes) {
        const turns = new Map(), from = new Map(), best = new Map();
        for (const k of order) {
            const d = dist.get(k);
            if (d === 0) { turns.set(k * 5 + 4, 0); best.set(k, k * 5 + 4); continue; }
            const r = Math.floor(k / 100), c = k % 100;
            let top = null;
            DIRS.forEach(([dr, dc], i) => {
                const n = key(r - dr, c - dc);
                if (!passes.has(n) || dist.get(n) !== d - 1) return;
                let low = null, lowState = null;
                for (let j = 0; j < 5; j++) {
                    const s = n * 5 + j;
                    if (!turns.has(s)) continue;
                    const t = turns.get(s) + (j === 4 || j === i ? 0 : 1);
                    if (low === null || t < low) { low = t; lowState = s; }
                }
                if (low === null) return;
                turns.set(k * 5 + i, low); from.set(k * 5 + i, lowState);
                if (top === null || low < turns.get(top)) top = k * 5 + i;
            });
            if (top !== null) best.set(k, top);
        }
        return { best, from };
    }

    // Whether a unit is cut off from its side's supply.
    function cutOff(b, u) {
        const map = supplyMap(b);
        const mine = map && map[u.side];
        return Boolean(mine) && !mine.has(key(u.r, u.c));
    }
    // A unit's supply road: the tiles from where it stands back to its
    // source ([[r, c]…]), or null when it has none (cut off, or its side
    // has no sources).
    function supplyRoad(b, u) {
        if (!supplyMap(b) || cutOff(b, u)) return null;
        if (!b.supplyCache.roads) b.supplyCache.roads = supplyFlood(b, true).roads;
        const flood = b.supplyCache.roads[u.side];
        if (!flood) return null;
        // Worked out only when a road is drawn (the players never ask).
        if (!flood.road) flood.road = straightRoads(flood.order, flood.dist, flood.passes);
        const road = flood.road;
        if (!road.best.has(key(u.r, u.c))) return null;
        const out = [[u.r, u.c]];
        for (let s = road.best.get(key(u.r, u.c)), n = 0; road.from.has(s) && n < 400; n++) { s = road.from.get(s); const k = Math.floor(s / 5); out.push([Math.floor(k / 100), k % 100]); }
        return out;
    }
    // Whether an empty tile is shut to a side's supply: the other side
    // stands beside it and none of its own does.
    function supplyShut(b, side, r, c) {
        if (unitAt(b, r, c)) return false;
        const near = mine => DIRS.some(([dr, dc]) => { const o = unitAt(b, r + dr, c + dc); return o && (o.side === side) === mine; });
        return near(false) && !near(true);
    }
    const cutRule = b => Object.assign({}, CUT, b.def.supply);
    // The units of the other side that a unit would newly cut off by
    // standing on a tile (the board shows it before the move is made).
    function wouldCut(b, u, r, c) {
        if (!b.def.supply) return [];
        const others = alive(b).filter(o => o.side !== u.side);
        const was = new Set(others.filter(o => cutOff(b, o)));
        const r0 = u.r, c0 = u.c;
        u.r = r; u.c = c;
        const now = others.filter(o => !was.has(o) && cutOff(b, o));
        u.r = r0; u.c = c0;
        return now;
    }

    // Tells the units newly cut off and those relieved since last asked.
    function tellSupply(b) {
        if (!b.def.supply) return;
        for (const u of alive(b)) {
            const cut = cutOff(b, u);
            if (cut === Boolean(u.cut)) continue;
            u.cut = cut;
            u.cutSince = cut ? b.turn : null;
            // A pocket made once is told of (the voices' moment 'cut').
            if (cut && isEnemy(b, u)) b.pocketed = true;
            b.events.push({ type: cut ? 'cut' : 'relieved', id: u.id });
        }
    }

    function terrain(b, r, c) {
        return b.def.terrain[tileAt(b, r, c)] || b.def.terrain['.'];
    }

    // A tile's cost for a unit to enter, or Infinity: deep water always, a
    // river to all but boats (and land to boats), a ford once the wind
    // has turned.
    function enterCost(b, u, r, c) {
        if (!inside(b, r, c)) return Infinity;
        return costOn(b, u, terrain(b, r, c), r, c);
    }
    // (The same, of a tile on the board whose ground is in hand.)
    function costOn(b, u, t, r, c) {
        if (u && u.naval) return t.water || t.span ? 1 : Infinity;
        if (u && u.rail) return onRail(b, r, c) ? 1 : Infinity;
        if (u && u.ferrying && t.water) return 1;
        if (t.cost >= 99) return Infinity;
        if (t.ford && !fordOpen(b)) return Infinity;
        // A trail laid (b.trail, a feat): this turn that side crosses rough ground as open ground.
        if (b.trail && b.trail.turn === b.turn && u && u.side === b.trail.side) return Math.min(t.cost, 1);
        return t.cost;
    }

    // The ground behind a line: dry land within its rear rectangle.
    function behind(b, id, r, c) {
        const rear = b.def.lines[id].rear;
        const t = terrain(b, r, c);
        return within(rear.rows, r) && within(rear.cols, c) && !t.ford && t.cost < 99 && !t.fort;
    }

    // The ground a tile gives its holder: a fortification less the wear of
    // the guns, and no more than a trench once its line is turned.
    function groundOf(b, r, c) {
        const t = terrain(b, r, c);
        if (!t.fort) return t.def;
        let bonus = Math.max(0, t.def - (b.wear[key(r, c)] || 0));
        if (b.turned[t.fort]) bonus = Math.min(bonus, TURNED_BONUS);
        return bonus;
    }

    function defenseOf(b, u) {
        return u.def + groundOf(b, u.r, u.c) - (cutOff(b, u) ? cutRule(b).bare : 0);
    }

    function enemiesAdjacent(b, u, r, c) {
        return alive(b).some(o => o.side !== u.side && Math.abs(o.r - r) + Math.abs(o.c - c) === 1);
    }

    // Tiles a unit can reach this turn: Dijkstra over entry costs; units
    // block; entering a tile next to an enemy ends the move (zone of control);
    // one tile is always in reach whatever it costs.
    // (Each tile's cheapest cost, who stands where and where another side's unit stands: filled and emptied by each call.)
    let reachBest = new Float64Array(0), reachAt = new Uint8Array(0), reachFoe = new Uint8Array(0);
    function reachable(b, u) {
        const def = b.def, rows = def.map.length, cols = def.map[0].length, size = rows * 100;
        const weather = weatherOf(b), swap = weather && weather.tiles;
        if (reachAt.length < size) { reachBest = new Float64Array(size).fill(Infinity); reachAt = new Uint8Array(size); reachFoe = new Uint8Array(size); }
        // Who stands where (the first living unit on a tile, as unitAt finds it): 1 the unit's own side, 2 another;
        // and where any unit of another side stands.
        const at = reachAt, foe = reachFoe, best = reachBest;
        for (const o of b.units) {
            if (o.hp <= 0 || o.r < 0 || o.c < 0 || o.r >= rows || o.c >= 100) continue;
            const k = o.r * 100 + o.c;
            if (!at[k]) at[k] = o.side === u.side ? 1 : 2;
            if (o.side !== u.side) foe[k] = 1;
        }
        // The tiles in the order they were first reached.
        const start = key(u.r, u.c);
        const found = [start];
        best[start] = 0;
        // The tiles to go on from, cheapest first, and among equals the one found first.
        const queue = [{ r: u.r, c: u.c, cost: 0 }];
        // Raiders ride past the enemy; everyone else halts beside him.
        const halts = u.role !== 'raid' && !u.riding && !u.breaks;
        const out = [];
        for (let head = 0; head < queue.length; head++) {
            const cur = queue[head];
            const k = cur.r * 100 + cur.c;
            if (cur.cost > best[k]) continue;
            if (halts && k !== start && (foe[k - 100] || foe[k + 100] || foe[k - 1] || foe[k + 1])) continue;
            for (let i = 0; i < 4; i++) {
                const r = cur.r + DIRS[i][0], c = cur.c + DIRS[i][1];
                if (r < 0 || c < 0 || r >= rows || c >= cols) continue;
                const ch = def.map[r][c];
                const step = costOn(b, u, def.terrain[(swap && swap[ch]) || ch] || def.terrain['.'], r, c);
                const cost = cur.cost + step;
                // A first step always goes in, however dear the ground: the
                // guns (move 2) cross a wall (cost 3) in a turn of their own.
                if (cost > u.mv && !(cur.cost === 0 && step < Infinity)) continue;
                const kk = r * 100 + c;
                if (at[kk] === 2) continue;
                if (cost < best[kk]) {
                    if (best[kk] === Infinity) found.push(kk);
                    best[kk] = cost;
                    let spot = queue.length;
                    while (spot > head + 1 && queue[spot - 1].cost > cost) spot--;
                    if (spot === queue.length) queue.push({ r, c, cost }); else queue.splice(spot, 0, { r, c, cost });
                }
            }
        }
        for (const k of found) {
            const cost = best[k];
            best[k] = Infinity;
            if (k === start || at[k]) continue;
            const r = (k / 100) | 0, c = k % 100;
            // A ferried unit lands; it does not stop on the river.
            if (u.ferrying && terrain(b, r, c).water) continue;
            out.push({ r, c, cost });
        }
        for (const o of b.units) if (o.hp > 0 && o.r >= 0 && o.c >= 0 && o.r < rows && o.c < 100) { at[o.r * 100 + o.c] = 0; foe[o.r * 100 + o.c] = 0; }
        return out;
    }

    // Fog on this turn; and how far a unit strikes now (in fog, only beside it).
    const fogged = b => (b.fog || []).includes(b.turn);
    const rangeNow = (b, u) => (fogged(b) ? 1 : u.range);
    // Hugging the enemy (a feat, b.hug): until its side's next turn a unit
    // of that side with an enemy beside it is not shelled from afar nor
    // bombed: the guns and the planes would hit their own.
    const hugging = (b, o) => Boolean(b.hug) && b.hug.turn === b.turn && o.side === b.hug.side && enemiesAdjacent(b, o, o.r, o.c);
    function targets(b, u) {
        return alive(b).filter(o => o.side !== u.side && dist(u, o) >= 1 && dist(u, o) <= rangeNow(b, u) && !(dist(u, o) > 1 && hugging(b, o)));
    }

    function surround(b, attacker, target) {
        const n = alive(b).filter(o => o.side === attacker.side && o !== attacker && dist(o, target) === 1).length;
        return Math.min(SURROUND_CAP, n);
    }

    // Whether a unit stands with no friend beside it.
    const alone = (b, u) => !alive(b).some(o => o !== u && o.side === u.side && dist(o, u) === 1);

    // ── Gifts and aces ──
    //
    // A named enemy commander's unit has a gift (u.gift: { id, name, kind,
    // who: [name, portrait], text, … }), the enemy's answer to the player's
    // feats; a raid may have one (raid.ace), and a wing of the player's an
    // ace (w.ace) the same way. Nothing in them is chance: a gift works
    // always (passive) or when its stated condition holds (active, once).
    //   fanatic     no surrender, and thinned ranks strike as whole ones
    //   stand       no surrender
    //   fortress    every blow on it is `cut` lighter
    //   mutual      each of `units` beside another of them defends `def` better
    //   fallback    struck and still standing, it steps back toward `to` (once a turn)
    //   unshaken    thinned ranks strike as whole ones
    //   raider      `plus` harder against the arms of `vs`
    //   pounce      `plus` harder against a unit standing within `rows` and `cols` (the ground beyond a ford)
    //   march       through turn `turn` it moves `mv` further (a forced march: the board shows its reach that turn)
    //   twice       on `turns` it acts twice
    //   snipe       once: a player unit of `vs` (any arm without it) within `range`, and east of
    //               column `from` if given, is struck with no answer, `plus` harder
    //   pick (raid) beside its listed targets the bombs fall on the weakest other unit of the player's
    //   hunter (fighter wing)  its first cover brings bombers down: the raids of the `turns` turns after it are `cut` lighter
    //   nine (fighter wing)    its first cover costs no plane and ends the enemy's raids
    //   stairs (fighter wing)  its cover costs the enemy's fighters two planes, not one
    //   tally (fighter wing)   each cover brings bombers down: the enemy's raids are `cut` lighter for the rest of the battle
    //   night (strike wing)    the enemy's fighters do not touch it (no lighter strike, no plane more lost)
    //   escort (strike wing)   its strikes are `plus` heavier
    //   again (strike wing)    once, it flies a second time in the turn
    const giftOf = (u, kind) => (u && u.gift && u.gift.kind === kind ? u.gift : null);
    const usedGift = (b, id) => Boolean(b.gifts && b.gifts[id]);
    const useGift = (b, id) => { b.gifts = Object.assign({}, b.gifts, { [id]: b.turn }); };
    // What a gift adds to a unit's defence against a blow (mutual, fortress).
    function shieldOf(b, d) {
        let v = giftOf(d, 'fortress') ? d.gift.cut : 0;
        const g = alive(b).find(o => o.side === d.side && giftOf(o, 'mutual') && o.gift.units.includes(d.id));
        if (g && alive(b).some(o => o !== d && o.side === d.side && g.gift.units.includes(o.id) && dist(o, d) === 1)) v += g.gift.def;
        return v;
    }
    // The units a raid falls on at the end of this turn.
    function raidUnits(b, raid) {
        const mine = raid.against === 'enemy';
        const listed = raid.units.map(id => byId(b, id)).filter(u => u && (mine ? isEnemy(b, u) : isPlayer(b, u)));
        const due = listed.filter(u => mine || !hugging(b, u));
        if (mine || !raid.ace || raid.ace.kind !== 'pick') return due;
        const weakest = alive(b).filter(u => isPlayer(b, u) && u.hp > 1 && !hugging(b, u) && !due.includes(u)).sort((x, y) => x.hp - y.hp)[0];
        return weakest ? due.concat(weakest) : due;
    }
    // What planes do to a unit on the ground, the player's wing or the enemy's raid alike
    // (the owner, 2026-12-05: one kind, one rule): their attack less the ground the unit
    // stands on (not its own defence), one more against tanks. low: an ace who comes in
    // low counts the ground one less.
    const strikeWeight = (b, atk, t, low) => atk - Math.max(0, groundOf(b, t.r, t.c) - (low ? 1 : 0)) + (t.kind === 'tank' ? 1 : 0);
    // An enemy raid's damage to this unit: the strike's weight, less what the player's aces
    // have cut from the raids (a hunter for some turns, a tally for the rest of the battle).
    const raidDmg = (b, raid, u) => Math.max(0, strikeWeight(b, raid.atk, u) - (raid.against !== 'enemy' && b.raidCut && b.turn <= b.raidCut.until ? b.raidCut.by : 0) - (raid.against !== 'enemy' ? b.raidDown || 0 : 0));
    // What an attacker's gift adds to its blow on a unit (raider, pounce).
    function giftPlus(a, d) {
        if (giftOf(a, 'raider') && a.gift.vs.includes(d.kind)) return a.gift.plus;
        if (giftOf(a, 'pounce') && within(a.gift.rows, d.r) && within(a.gift.cols, d.c)) return a.gift.plus;
        return 0;
    }
    // A march gift's further reach lasts the whole of its turn, the player's half too: the
    // threatened tiles the board shows are the ones the unit can come to.
    function forcedMarch(b) {
        for (const u of b.units.concat(b.pending || [])) {
            if (!giftOf(u, 'march')) continue;
            const by = u.gift.turn === b.turn ? u.gift.mv : 0;
            u.mv += by - (u.forced || 0);
            u.forced = by;
        }
    }
    // The enemy's gifts that will work in the enemy turn now coming: [{ unit, gift }].
    function giftsDue(b) {
        return alive(b).filter(u => isEnemy(b, u) && u.gift).filter(u => (giftOf(u, 'twice') && u.gift.turns.includes(b.turn))
            || (giftOf(u, 'march') && u.gift.turn === b.turn)
            || (giftOf(u, 'snipe') && !usedGift(b, u.gift.id) && Boolean(snipePrey(b, u)))).map(u => ({ unit: u, gift: u.gift }));
    }
    const snipePrey = (b, u) => alive(b).filter(o => isPlayer(b, o) && (!u.gift.vs || u.gift.vs.includes(o.kind)) && dist(o, u) <= u.gift.range && !(o.c < u.gift.from)).sort((x, y) => dist(x, u) - dist(y, u) || y.hp - x.hp)[0] || null;

    // mod, a feat's blow: plus damage, noGround (the fortification
    // ignored), noCounter. A flanker strikes a unit standing alone harder;
    // the order of the day (b.order, a feat) makes the blows of its side
    // this turn harder where another of its units is beside the target.
    // The blow in its parts, for the screen to show what the number is made
    // of: the attacker's attack (atk), the share of it his thinned ranks
    // leave (share) and a pocket leaves (weak), their product (power); the
    // friends beside the target (ring), the flanker's and the order's and
    // the arms' and a feat's additions; the defender's own defence (def),
    // what his ground adds or takes (ground, 0 when a feat ignores it) and
    // what a pocket takes from him (bare); total is the damage.
    function hitParts(b, a, d, mod) {
        const share = giftOf(a, 'fanatic') || giftOf(a, 'unshaken') ? 1 : 0.6 + 0.4 * a.hp / a.maxHp, weak = cutOff(b, a) ? cutRule(b).weak : 1;
        // Weather that numbs one side (a span's numb: { side, atk }): its blows are that much lighter.
        const w = weatherOf(b);
        const numb = w && w.numb && w.numb.side === a.side ? w.numb.atk : 0;
        const power = a.atk * share * weak - numb;
        const guard = mod && mod.noGround ? d.def - (cutOff(b, d) ? cutRule(b).bare : 0) : defenseOf(b, d);
        const ring = surround(b, a, d);
        const flank = a.flank && alone(b, d) ? a.flank : 0;
        const order = b.order && b.order.turn === b.turn && b.order.side === a.side && ring > 0 ? b.order.plus : 0;
        const arms = (a.vs && a.vs[d.kind]) || 0;
        const plus = (mod && mod.plus) || 0;
        const bare = cutOff(b, d) ? cutRule(b).bare : 0;
        // Two main blows (b.twin, a feat): the side's first plain blows of the turn strike harder.
        const twin = !mod && b.twin && b.twin.turn === b.turn && b.twin.left > 0 && a.side === b.twin.side ? b.twin.plus : 0;
        // A blow struck at arm's length (mod.halfDef) meets half the defender's own defence.
        const pierce = mod && mod.halfDef ? Math.floor(d.def / 2) : 0;
        // A gift of the defender's (shieldOf): the key only where one works.
        const shield = d.gift || b.units.some(o => o.gift && o.gift.kind === 'mutual') ? shieldOf(b, d) : 0;
        const gifted = a.gift ? giftPlus(a, d) : 0;
        return Object.assign(shield ? { shield } : {}, gifted ? { gifted } : {}, {
            atk: a.atk, share, weak, numb, power, ring, flank, order, arms, plus, twin, pierce,
            def: d.def, ground: guard - d.def + bare, bare,
            total: Math.max(1, Math.round(power + ring - guard + flank + order + arms + plus + twin + pierce - shield + gifted)),
        });
    }
    const hit = (b, a, d, mod) => hitParts(b, a, d, mod).total;

    // Whether a unit marching onto (r, c) halts there: the tile is beside
    // an enemy and the unit is none of those that ride on past him.
    function halts(b, u, r, c) {
        return u.role !== 'raid' && !u.riding && !u.breaks && enemiesAdjacent(b, u, r, c);
    }

    // Whether an enemy unit left with hp men would lay down its arms: below
    // half its strength with YIELD_RING player units beside it.
    function yields(b, d, hp) {
        if (!isEnemy(b, d) || hp <= 0 || hp * 2 >= d.maxHp) return false;
        if (giftOf(d, 'fanatic') || giftOf(d, 'stand') || giftOf(d, 'airlift')) return false;
        // Cut off since before this turn (the pocket has held through a
        // turn of the enemy's) and broken, a unit gives up with no ring about it.
        if (cutOff(b, d) && d.cutSince !== null && d.cutSince !== undefined && d.cutSince < b.turn) return true;
        // A summons to surrender (b.parley, a feat): this turn fewer units beside it are enough.
        const ring = b.parley && b.parley.turn === b.turn ? b.parley.ring : YIELD_RING;
        return alive(b).filter(o => isPlayer(b, o) && dist(o, d) === 1).length >= ring;
    }

    // A creeping barrage (b.creep, a feat): this turn an enemy unit within
    // the guns' reach does not answer the blows of the side that follows the fire.
    const curtained = (b, a, d) => Boolean(b.creep) && b.creep.turn === b.turn && a.side === b.creep.side && dist(d, b.creep) <= b.creep.reach;

    // What a unit cannot do now, for the screen's marks: move in the turn
    // of its side now coming (pinned by a spoiling bombardment), answer a
    // blow this turn (under a creeping barrage).
    const stuck = (b, u) => u.pinned === b.turn;
    const muted = (b, u) => Boolean(b.creep) && b.creep.turn === b.turn && u.side !== b.creep.side && dist(u, b.creep) <= b.creep.reach;

    // Damage the attack would deal, the counter it would draw, whether its
    // shells wear the target's fortification, and whether the target
    // surrenders (and so does not strike back).
    function preview(b, a, d, mod) {
        const parts = hitParts(b, a, d, mod);
        const dmg = Math.min(d.hp, parts.total);
        const surrender = isPlayer(b, a) && yields(b, d, d.hp - dmg);
        const counters = d.hp > dmg && dist(a, d) === 1 && d.counter && !surrender && !(mod && mod.noCounter) && !curtained(b, a, d);
        const t = terrain(b, d.r, d.c);
        return {
            dmg, surrender, parts,
            counter: counters ? Math.min(a.hp, Math.floor(hit(b, d, a) / 2)) : 0,
            wears: a.wears && Boolean(t.fort) && groundOf(b, d.r, d.c) > 0,
        };
    }

    function strike(b, a, d, mod) {
        const { dmg, counter, wears, surrender } = preview(b, a, d, mod);
        if (isPlayer(b, a) && terrain(b, d.r, d.c).fort) b.fortBlows += 1;
        d.hp -= dmg;
        if (counter) a.hp -= counter;
        b.events.push({ type: 'attack', from: a.id, to: d.id, dmg, counter, feat: mod ? mod.id : null });
        if (wears) {
            const k = key(d.r, d.c);
            b.wear[k] = (b.wear[k] || 0) + 1;
            b.events.push({ type: 'wear', r: d.r, c: d.c });
        }
        if (d.hp <= 0) b.events.push({ type: 'fall', id: d.id });
        if (a.hp <= 0) b.events.push({ type: 'fall', id: a.id });
        if (surrender) giveUp(b, d);
        // A unit that falls back as it fights (a gift): struck by the player and standing, a step toward its rear.
        const fb = giftOf(d, 'fallback');
        if (fb && d.hp > 0 && isEnemy(b, d) && isPlayer(b, a) && d.fellBack !== b.turn) {
            const far = (r, c) => Math.abs(r - fb.to[0]) + Math.abs(c - fb.to[1]);
            const step = [[-1, 0], [1, 0], [0, -1], [0, 1]].map(([dr, dc]) => ({ r: d.r + dr, c: d.c + dc }))
                .filter(t => inside(b, t.r, t.c) && !unitAt(b, t.r, t.c) && Number.isFinite(enterCost(b, d, t.r, t.c)) && far(t.r, t.c) < far(d.r, d.c))
                .sort((x, y) => (Math.abs(y.r - a.r) + Math.abs(y.c - a.c)) - (Math.abs(x.r - a.r) + Math.abs(x.c - a.c)))[0];
            if (step) {
                d.fellBack = b.turn;
                b.events.push({ type: 'fallback', id: d.id, from: [d.r, d.c], r: step.r, c: step.c, gift: fb.id });
                d.r = step.r; d.c = step.c;
            }
        }
        // A blow that drives its target off (a feat): standing, it is thrown a tile straight back when that tile is free.
        if (mod && mod.push && d.hp > 0 && d.side !== a.side && dist(a, d) === 1) {
            const r = d.r + (d.r - a.r), c = d.c + (d.c - a.c);
            if (inside(b, r, c) && !unitAt(b, r, c) && Number.isFinite(enterCost(b, d, r, c))) {
                b.events.push({ type: 'fallback', id: d.id, from: [d.r, d.c], r, c, pushed: true });
                d.r = r; d.c = c;
            }
        }
        // A barrage falls on the target's neighbours too, at half weight.
        if (mod && mod.splash) {
            for (const o of alive(b).filter(o => o.side === d.side && o !== d && dist(o, d) === 1)) {
                const part = Math.min(o.hp, Math.max(1, Math.floor(dmg / 2)));
                o.hp -= part;
                b.events.push({ type: 'splash', from: a.id, to: o.id, dmg: part });
                if (o.hp <= 0) b.events.push({ type: 'fall', id: o.id });
                else if (isPlayer(b, a) && yields(b, o, o.hp)) giveUp(b, o);
            }
        }
    }

    // The broken unit lays down its arms: it comes over to the player, done
    // for this turn, or on a board that takes prisoners leaves the field.
    function giveUp(b, d) {
        d.yielded = true;
        b.captured += 1;
        if (b.def.prisoners) {
            d.gone = d.hp; d.hp = 0;
            b.events.push({ type: 'surrender', id: d.id, gone: true });
            return;
        }
        d.side = b.sides.player; d.role = null; d.line = null;
        d.moved = true; d.acted = true; d.prev = null;
        b.events.push({ type: 'surrender', id: d.id });
    }

    function updateTurned(b) {
        for (const id of Object.keys(b.def.lines || {})) {
            if (b.turned[id]) continue;
            if (alive(b).some(u => isPlayer(b, u) && behind(b, id, u.r, u.c))) {
                b.turned[id] = true;
                b.events.push({ type: 'turned', line: id });
            }
        }
    }

    function checkResult(b) {
        if (b.result) return;
        const entered = postsOf(b.def).filter(p => { const u = unitAt(b, p.at[0], p.at[1]); return u && isEnemy(b, u); }).length;
        const held = g => { const u = unitAt(b, g.at[0], g.at[1]); return u && isPlayer(b, u); };
        if (entered >= (b.def.breach || 1)) b.result = 'lost';
        else if (b.def.goals.length && (b.def.goalsAll ? b.def.goals.every(held) : b.def.goals.some(held))) b.result = 'won';
        else if (!alive(b).some(u => isPlayer(b, u))) b.result = 'lost';
        else if (!alive(b).some(u => isEnemy(b, u))) b.result = 'won';
    }

    // ── The player's orders ──

    // Whether a player unit may still move: not yet this turn, and not
    // after acting unless it is a skirmisher that has only struck.
    const canMove = (b, u) => isPlayer(b, u) && !u.moved && (!u.acted || (u.skirmish && u.struck));

    function move(b, id, r, c) {
        const u = byId(b, id);
        if (b.result || !u || !canMove(b, u)) return false;
        if (!reachable(b, u).some(t => t.r === r && t.c === c)) return false;
        b.events = [];
        u.prev = { r: u.r, c: u.c };
        u.r = r; u.c = c; u.moved = true;
        updateTurned(b);
        tellSupply(b);
        checkResult(b);
        return true;
    }

    function attack(b, id, targetId) {
        const u = byId(b, id);
        const t = byId(b, targetId);
        if (b.result || !u || !t || !isPlayer(b, u) || u.acted || t.side === u.side) return false;
        if (!targets(b, u).includes(t)) return false;
        b.events = [];
        const twin = b.twin && b.twin.turn === b.turn && b.twin.left > 0 && b.twin.side === u.side;
        strike(b, u, t);
        if (twin) b.twin.left -= 1;
        settleBlow(u);
        tellSupply(b);
        checkResult(b);
        return true;
    }

    // After a blow the unit is done, but a skirmisher that had not moved
    // yet may still ride off.
    function settleBlow(u) {
        u.acted = true; u.prev = null;
        if (u.skirmish && !u.moved) u.struck = true;
        else u.moved = true;
    }

    // ── Feats: a unit's decisive moment, once a battle ──

    // Where a muster's new unit stands: the first free dry tile beside.
    function musterSpot(b, u) {
        const fresh = { side: b.sides.player };
        for (const [dr, dc] of DIRS) {
            const r = u.r + dr, c = u.c + dc;
            const t = inside(b, r, c) && terrain(b, r, c);
            if (t && enterCost(b, fresh, r, c) < Infinity && !t.ford && !unitAt(b, r, c)) return { r, c };
        }
        return null;
    }

    // A move feat: this turn the unit moves further (feat.mv) in a way of
    // its own (flag, read by enterCost and reachable); end() takes it back.
    function boost(flag) {
        return (b, u, f) => { u[flag] = true; u.mv += f.mv || 0; };
    }

    // Whom a rally reaches: the side's thinned units within its reach.
    const rallied = (b, u, f) => alive(b).filter(o => o !== u && o.side === u.side && o.hp < o.maxHp && dist(o, u) <= (f.reach || 2));

    // Whom a spoiling bombardment reaches: the enemy within its reach.
    const spoiled = (b, u, f) => alive(b).filter(o => isEnemy(b, o) && dist(o, u) <= (f.reach || u.range));

    // Feat kinds. blow: the feat is a strike at a target, with these
    // modifiers (plus damage comes from the feat). targets: whom it may
    // strike. beforeMove: only before the unit moves. block: a further
    // reason it cannot be used now. use: what it does (non-blows).
    const FEATS = {
        strike: { blow: { noCounter: true }, targets: (b, u) => targets(b, u) },
        // A barrage (the rocket launchers): the blow draws no counter and
        // falls at half weight on the target's neighbours as well.
        barrage: { blow: { noCounter: true, splash: true }, targets: (b, u) => targets(b, u) },
        // A sortie: the unit calls the planes down on any enemy unit on the
        // board, and does nothing else this turn. The planes strike as every
        // attack wing does (strikeWeight: feat.atk less the target's ground,
        // one more against tanks; they wound, never finish).
        sortie: {
            targets: b => alive(b).filter(o => isEnemy(b, o) && o.hp > 1),
            use(b, u, f, t) {
                const dmg = Math.min(t.hp - 1, Math.max(1, strikeWeight(b, f.atk, t)));
                t.hp -= dmg;
                b.events.push(Object.assign({ type: 'air', id: t.id, dmg, mine: true }, f.by ? { by: f.by } : {}));
                u.acted = true; u.moved = true; u.prev = null;
            },
        },
        assault: {
            blow: { noGround: true },
            targets: (b, u) => targets(b, u).filter(t => terrain(b, t.r, t.c).fort),
            block: (b, u, f) => (b.fortBlows < (f.after || 0) ? 'early' : null),
        },
        muster: {
            block: (b, u) => (musterSpot(b, u) ? null : 'crowded'),
            use(b, u, f) {
                const spot = musterSpot(b, u);
                const n = f.unit;
                const kind = kindOf(b.def, n.kind);
                b.units.push({
                    id: n.id, tag: n.tag, side: b.sides.player, name: n.name, sub: n.sub || '', kind: n.kind, role: null, line: null,
                    person: null, look: n.look || null, r: spot.r, c: spot.c, hp: n.hp, maxHp: n.hp, atk: n.atk, def: n.def, mv: n.mv, range: n.range || 1,
                    commissar: false, naval: false, rail: false,
                    counter: kind.counter, wears: kind.wears,
                    feat: null, skirmish: false, raised: true,
                    moved: true, acted: true, prev: null,
                });
                b.events.push({ type: 'raised', id: n.id });
                u.acted = true; u.moved = true; u.prev = null;
            },
        },
        ride: { beforeMove: true, use: boost('riding') },
        ferry: { beforeMove: true, use: boost('ferrying') },
        // A raid into the rear: a ride, and this turn the rider strikes a
        // unit standing alone feat.flank harder.
        raid: {
            beforeMove: true,
            use(b, u, f) { boost('riding')(b, u, f); u.raiding = f.flank || 0; u.flank += u.raiding; },
        },
        // A charge: the blow is harder by the tiles ridden this turn (up
        // to feat.plus), and is answered like any blow.
        charge: {
            blow: { plus: (u, f) => Math.min(f.plus || 0, u.prev ? dist(u.prev, u) : 0) },
            targets: (b, u) => targets(b, u),
            block: (b, u) => (u.prev ? null : 'still'),
        },
        // Closing to arm's length: the blow meets half the target's own
        // defence, and is answered like any blow.
        close: { blow: { halfDef: true }, targets: (b, u) => targets(b, u) },
        // Driving a unit on: one of the side's units that has acted loses
        // feat.cost men and acts again this turn. The unit giving the
        // order does nothing else.
        drive: {
            targets: (b, u, f) => alive(b).filter(o => o !== u && o.side === u.side && o.acted && o.hp > (f.cost || 1)),
            preview: (b, u, f) => ({ dmg: f.cost || 1, counter: 0, wears: false, surrender: false, own: true }),
            use(b, u, f, t) {
                const cost = f.cost || 1;
                t.hp -= cost;
                t.acted = false; t.moved = false; t.struck = false; t.prev = null;
                b.events.push({ type: 'driven', id: t.id, dmg: cost });
                u.acted = true; u.moved = true; u.prev = null;
            },
        },
        // The unit itself acts again, used once it has acted.
        again: {
            afterAct: true,
            block: (b, u) => (u.acted ? null : 'fresh'),
            use(b, u) { u.acted = false; u.moved = false; u.struck = false; u.prev = null; },
        },
        // Hugging the enemy (targets(), the raids): until the side's next
        // turn its units beside an enemy are neither shelled nor bombed.
        hug: {
            use(b, u) {
                b.hug = { turn: b.turn, side: u.side };
                u.acted = true; u.moved = true; u.prev = null;
            },
        },
        // An ambush: the unit lies in wait; the first enemy unit that comes
        // within its reach in the enemy's turn is struck before it strikes
        // (feat.plus harder, no counter). It waits until sprung.
        ambush: {
            use(b, u, f) {
                u.ambush = { plus: f.plus || 0, id: f.id };
                u.acted = true; u.moved = true; u.prev = null;
            },
        },
        // A regrouping by night: this turn every unit of the side that has
        // not moved yet moves feat.mv further.
        regroup: {
            use(b, u, f) {
                for (const o of alive(b)) {
                    if (o === u || o.side !== u.side || o.moved) continue;
                    o.regroup = f.mv || 0; o.mv += o.regroup;
                }
                u.acted = true; u.moved = true; u.prev = null;
            },
        },
        // Two main blows: the side's first feat.blows (2) plain blows of
        // this turn strike feat.plus harder (hitParts).
        twin: {
            use(b, u, f) {
                b.twin = { turn: b.turn, side: u.side, plus: f.plus || 0, left: f.blows || 2 };
                u.acted = true; u.moved = true; u.prev = null;
            },
        },
        // A rally: the side's units within feat.reach (2) tiles get back up
        // to feat.heal of the men they have lost.
        rally: {
            block: (b, u, f) => (rallied(b, u, f).length ? null : 'no-wounded'),
            use(b, u, f) {
                for (const o of rallied(b, u, f)) {
                    const heal = Math.min(f.heal || 0, o.maxHp - o.hp);
                    o.hp += heal;
                    b.events.push({ type: 'rally', id: o.id, heal });
                }
                u.acted = true; u.moved = true; u.prev = null;
            },
        },
        // The order of the day: this turn every blow of the side at a target
        // another of its units stands beside strikes feat.plus harder. The
        // unit giving it does nothing else this turn.
        order: {
            use(b, u, f) {
                b.order = { turn: b.turn, side: u.side, plus: f.plus || 0 };
                u.acted = true; u.moved = true; u.prev = null;
            },
        },
        // A preparatory bombardment: every enemy unit within the guns' reach
        // loses feat.dmg men (never its last) and the fortification under
        // it is worn; a broken unit may give up. The guns do nothing else.
        prep: {
            block: (b, u) => (targets(b, u).length ? null : 'no-target'),
            use(b, u, f) {
                for (const o of targets(b, u)) {
                    const dmg = Math.min(o.hp - 1, f.dmg || 0);
                    o.hp -= dmg;
                    if (dmg > 0) b.events.push({ type: 'splash', from: u.id, to: o.id, dmg, prep: true });
                    if (terrain(b, o.r, o.c).fort && groundOf(b, o.r, o.c) > 0) {
                        b.wear[key(o.r, o.c)] = (b.wear[key(o.r, o.c)] || 0) + 1;
                        b.events.push({ type: 'wear', r: o.r, c: o.c });
                    }
                    if (yields(b, o, o.hp)) giveUp(b, o);
                }
                u.acted = true; u.moved = true; u.prev = null;
            },
        },
        // A creeping barrage: this turn the enemy within feat.reach of the
        // guns does not answer the side's blows (curtained). The guns do nothing else.
        creep: {
            block: (b, u, f) => (alive(b).some(o => isEnemy(b, o) && dist(o, u) <= (f.reach || 2)) ? null : 'no-target'),
            use(b, u, f) {
                b.creep = { turn: b.turn, side: u.side, r: u.r, c: u.c, reach: f.reach || 2 };
                u.acted = true; u.moved = true; u.prev = null;
            },
        },
        // A spoiling bombardment on the enemy's start lines: every enemy
        // unit within feat.reach loses feat.dmg men (never its last) and
        // does not move in the enemy turn now coming (enemyTurn, u.pinned).
        spoil: {
            block: (b, u, f) => (spoiled(b, u, f).length ? null : 'no-target'),
            use(b, u, f) {
                for (const o of spoiled(b, u, f)) {
                    const dmg = Math.min(o.hp - 1, f.dmg || 0);
                    o.hp -= dmg; o.pinned = b.turn;
                    b.events.push({ type: 'splash', from: u.id, to: o.id, dmg, prep: true });
                }
                u.acted = true; u.moved = true; u.prev = null;
            },
        },
        // Guns laid over open sights: the blow takes no account of the
        // target's ground and is not answered.
        direct: { blow: { noCounter: true, noGround: true }, targets: (b, u) => targets(b, u) },
        // A blow that throws its target a tile back (strike, mod.push), answered like any blow.
        rout: { blow: { push: true }, targets: (b, u) => targets(b, u).filter(t => dist(u, t) === 1) },
        // A trail laid over bad ground: this turn the side's units cross
        // rough ground as open ground (enterCost). The unit that lays it does nothing else.
        trail: {
            use(b, u) {
                b.trail = { turn: b.turn, side: u.side };
                u.acted = true; u.moved = true; u.prev = null;
            },
        },
        // A summons to surrender: this turn a broken enemy unit gives up
        // with feat.ring units beside it (yields). The staff does nothing else.
        parley: {
            use(b, u, f) {
                b.parley = { turn: b.turn, side: u.side, ring: f.ring || 2 };
                u.acted = true; u.moved = true; u.prev = null;
            },
        },
        // The unit stands to: until its side's next turn its defence rises
        // by feat.def and it strikes back when struck in melee (guns too).
        brace: {
            use(b, u, f) {
                u.braced = { def: f.def || 0, counter: u.counter };
                u.def += f.def || 0;
                u.counter = true;
                u.acted = true; u.moved = true; u.prev = null;
            },
        },
    };

    // Where a move feat (ride, ferry) would let the unit go this turn, for
    // the screen's preview before it is used: reachable() as boost() would
    // leave it, the unit put back as it was.
    function featReach(b, u) {
        const f = u.feat;
        const flag = f && (f.kind === 'ride' || f.kind === 'raid') ? 'riding' : f && f.kind === 'ferry' ? 'ferrying' : null;
        if (!flag || featBlock(b, u)) return [];
        u[flag] = true; u.mv += f.mv || 0;
        try { return reachable(b, u); } finally { u[flag] = false; u.mv -= f.mv || 0; }
    }

    // The ground a feat aimed at no one target covers, for the screen (its
    // tiles are pressed to use it): a bombardment's reach, a rally's, the
    // reach an ambush watches. Empty for any other feat.
    function featField(b, u) {
        const f = u.feat;
        const reach = !f || featBlock(b, u) ? 0
            : f.kind === 'prep' || f.kind === 'ambush' ? rangeNow(b, u)
            : f.kind === 'spoil' ? f.reach || u.range
            : f.kind === 'creep' || f.kind === 'rally' ? f.reach || 2 : 0;
        const tiles = [];
        for (let r = u.r - reach; r <= u.r + reach; r++) {
            for (let c = u.c - reach; c <= u.c + reach; c++) {
                const d = Math.abs(r - u.r) + Math.abs(c - u.c);
                if (d >= 1 && d <= reach && inside(b, r, c)) tiles.push({ r, c });
            }
        }
        return tiles;
    }

    // The blow a feat strikes with, for preview and strike.
    function featMod(u) {
        const f = u.feat;
        const kind = f && FEATS[f.kind];
        if (!kind || !kind.blow) return null;
        const plus = typeof kind.blow.plus === 'function' ? kind.blow.plus(u, f) : f.plus || 0;
        return Object.assign({ id: f.id, plus, noCounter: Boolean(kind.blow.noCounter), noGround: Boolean(kind.blow.noGround), splash: Boolean(kind.blow.splash), halfDef: Boolean(kind.blow.halfDef) }, kind.blow.push ? { push: true } : {});
    }

    // Whether a feat is aimed at a target, and what it would do to one: a
    // blow's preview, or a sortie's strike.
    const featAimed = u => Boolean(u.feat && FEATS[u.feat.kind] && FEATS[u.feat.kind].targets);
    function featPreview(b, u, t) {
        const kind = FEATS[u.feat.kind];
        if (kind.blow) return preview(b, u, t, featMod(u));
        if (kind.preview) return kind.preview(b, u, u.feat, t);
        return { dmg: Math.min(t.hp - 1, Math.max(1, strikeWeight(b, u.feat.atk, t))), counter: 0, wears: false, surrender: false };
    }

    // Why a unit's feat cannot be used now, or null when it can.
    function featBlock(b, u) {
        const f = u && u.feat;
        const kind = f && FEATS[f.kind];
        if (!kind) return 'none';
        if (b.feats[f.id]) return 'used';
        if (b.result || !isPlayer(b, u) || (u.acted && !kind.afterAct)) return 'acted';
        if (kind.beforeMove && u.moved) return 'moved';
        const more = kind.block && kind.block(b, u, f);
        if (more) return more;
        if (kind.targets && !featTargets(b, u).length) return 'no-target';
        return null;
    }

    // Whom a blow feat can hit.
    function featTargets(b, u) {
        const kind = u.feat && FEATS[u.feat.kind];
        return kind && kind.targets ? kind.targets(b, u, u.feat) : [];
    }

    function feat(b, id, targetId) {
        const u = byId(b, id);
        if (!u || featBlock(b, u)) return false;
        const f = u.feat;
        const kind = FEATS[f.kind];
        if (kind.blow) {
            const t = byId(b, targetId);
            if (!t || !featTargets(b, u).includes(t)) return false;
            b.events = [];
            b.feats[f.id] = true;
            b.events.push({ type: 'feat', id: u.id, feat: f.id });
            strike(b, u, t, featMod(u));
            settleBlow(u);
        } else {
            // A feat with targets that is no blow (a sortie) names one too.
            const t = kind.targets ? byId(b, targetId) : null;
            if (kind.targets && (!t || !featTargets(b, u).includes(t))) return false;
            b.events = [];
            b.feats[f.id] = true;
            b.events.push({ type: 'feat', id: u.id, feat: f.id });
            // (feat.keeps: a fighting unit's word costs it nothing: it moves and strikes as it could before.)
            const was = f.keeps ? { acted: u.acted, moved: u.moved, prev: u.prev } : null;
            kind.use(b, u, f, t);
            if (was) Object.assign(u, was);
        }
        updateTurned(b);
        tellSupply(b);
        checkResult(b);
        return true;
    }

    // ── The air ──
    //
    // A board's wings (def.wings, the player's) stand off the board and fly
    // once a turn while they have planes (hp; each flight costs one). An
    // attack wing (kind 'strike') falls on any enemy unit: its weight
    // less the ground the unit stands on, one more against armour; planes
    // wound, never finish. A fighter wing (kind 'fighter') covers the
    // turn: the enemy's raid at its end is driven off, and under an enemy
    // sky (def.sky: the enemy's fighters) the attack wings fly whole;
    // uncovered there they strike sky weaker and lose sky more planes.
    // On a grounded turn (def.grounded: fog) nothing flies.
    // The enemy's fighters over the field now: def.sky while their wing has planes.
    function skyOf(b) {
        const w = (b.foeWings || []).find(x => x.kind === 'fighter');
        return w && w.hp <= 0 ? 0 : b.def.sky || 0;
    }
    // The enemy's raids due at the end of this turn, with the player's units they come for.
    const raidDue = b => raidsOf(b.def).filter(r => r.against !== 'enemy' && raidOn(b, r) && raidTurns(r).includes(b.turn))
        .map(raid => ({ raid, units: b.raidOff ? [] : raidUnits(b, raid).filter(u => u.hp > 1 && raidDmg(b, raid, u) > 0) }));
    const wingOf = (b, id) => (b.wings || []).find(w => w.id === id) || null;
    const grounded = b => (b.def.grounded || []).includes(b.turn) || fogged(b);
    function wingBlock(b, w) {
        if (!w) return 'none';
        if (b.result) return 'over';
        if (w.hp <= 0) return 'spent';
        if (grounded(b)) return 'grounded';
        if (w.flown) return 'flown';
        if (w.kind === 'strike' && !wingTargets(b, w).length) return 'no-target';
        return null;
    }
    const wingTargets = (b, w) => (w.kind === 'strike' ? alive(b).filter(o => isEnemy(b, o) && o.hp > 1) : []);
    // What an attack wing would do to a unit now (dmg), and what the flight costs it (loss).
    function wingPreview(b, w, t) {
        const sky = skyOf(b);
        const bare = sky > 0 && !b.cover && !(w.ace && w.ace.kind === 'night');
        const weight = strikeWeight(b, w.atk, t, w.ace && w.ace.kind === 'low') - (bare ? sky : 0) + (w.ace && w.ace.kind === 'escort' ? w.ace.plus : 0);
        return { dmg: Math.min(t.hp - 1, Math.max(1, weight)), counter: 0, wears: false, surrender: false, loss: Math.min(w.hp, 1 + (bare ? sky : 0)), bare };
    }
    function sortie(b, id, targetId) {
        const w = wingOf(b, id);
        const t = byId(b, targetId);
        if (!w || w.kind !== 'strike' || wingBlock(b, w) || !t || !wingTargets(b, w).includes(t)) return false;
        const p = wingPreview(b, w, t);
        b.events = [];
        t.hp -= p.dmg;
        w.hp -= p.loss; w.flown = true;
        b.events.push({ type: 'air', id: t.id, dmg: p.dmg, mine: true, by: w.name, wing: w.id, loss: p.loss });
        // An ace's wing flies once more this turn, once a battle.
        if (w.ace && w.ace.kind === 'again' && !usedGift(b, w.ace.id) && w.hp > 0) {
            useGift(b, w.ace.id); w.flown = false;
            b.events.push({ type: 'ace', wing: w.id, ace: w.ace.id });
        }
        return true;
    }
    function cover(b, id) {
        const w = wingOf(b, id);
        if (!w || w.kind !== 'fighter' || wingBlock(b, w)) return false;
        b.events = [];
        const ace = w.ace && !usedGift(b, w.ace.id) ? w.ace : null;
        w.hp -= ace && ace.kind === 'nine' ? 0 : 1; w.flown = true; b.cover = true;
        b.events.push({ type: 'cover', wing: w.id, by: w.name });
        if (ace && ace.kind === 'nine') { useGift(b, ace.id); b.raidOff = true; b.events.push({ type: 'ace', wing: w.id, ace: ace.id }); }
        if (ace && ace.kind === 'hunter') { useGift(b, ace.id); b.raidCut = { by: ace.cut, until: b.turn + ace.turns }; b.events.push({ type: 'ace', wing: w.id, ace: ace.id }); }
        if (w.ace && w.ace.kind === 'tally') { b.raidDown = (b.raidDown || 0) + w.ace.cut; b.events.push({ type: 'ace', wing: w.id, ace: w.ace.id }); }
        // The fighters meet: the enemy's lose a plane too.
        const foe = (b.foeWings || []).find(x => x.kind === 'fighter' && x.hp > 0);
        if (foe) {
            foe.hp = Math.max(0, foe.hp - (w.ace && w.ace.kind === 'stairs' ? 2 : 1));
            b.events.push({ type: 'dogfight', foe: foe.name, left: foe.hp });
            if (w.ace && w.ace.kind === 'stairs') b.events.push({ type: 'ace', wing: w.id, ace: w.ace.id });
        }
        return true;
    }

    function wait(b, id) {
        const u = byId(b, id);
        if (b.result || !u || !isPlayer(b, u) || u.acted) return false;
        u.acted = true; u.moved = true; u.prev = null;
        return true;
    }

    // ── The enemy turn ──

    // A sector's alarm: { axis: 'r' or 'c', at, dir }. A player unit that
    // has come past it (from the side dir points away from) counts its
    // depth beyond, 1 on the alarm line itself; 0 when short of it.
    function depthIn(s, u) {
        if (s.cols && !within(s.cols, u.c)) return 0;
        if (s.rows && !within(s.rows, u.r)) return 0;
        const a = s.alarm;
        const d = (a.dir || 1) * (u[a.axis] - a.at) + 1;
        return d > 0 ? d : 0;
    }

    // How hard each sector is pressed: the depths of the player's units in it.
    function dangers(b) {
        const out = {};
        for (const [id, s] of Object.entries(b.def.sectors || {})) {
            out[id] = alive(b).filter(u => isPlayer(b, u) && depthIn(s, u) > 0).reduce((sum, u) => sum + depthIn(s, u), 0);
        }
        return out;
    }

    // The reserve keeps to the sector it rode to while that sector is
    // pressed; otherwise it takes the one pressed hardest.
    function reserveSector(b) {
        const d = dangers(b);
        if (b.reserve && d[b.reserve] > 0) return b.reserve;
        let best = null;
        for (const [id, v] of Object.entries(d)) if (v > 0 && (!best || v > d[best])) best = id;
        return best;
    }

    // Enemy roles: marches, whether the unit leaves its post this turn;
    // act, its move before it strikes ('end' ends the enemy turn there).
    // A unit without a role (or role hold) stands and strikes what it can.
    const ROLES = {
        hold: { marches: () => false },
        // A line's garrison: falls back on its line's fallback tile once the
        // line is turned, if nothing is left to hit or it is broken.
        wall: {
            marches: (b, u) => b.turned[u.line],
            act(b, u) {
                if (!b.turned[u.line]) return;
                const [r, c] = b.def.lines[u.line].fallback;
                if (!targets(b, u).length || u.hp < u.maxHp / 2) stepToward(b, u, { r, c });
            },
        },
        // A raider rides for the post; it strikes what stands in its way
        // only when it cannot get closer.
        raid: {
            marches: () => true,
            act(b, u) {
                const to = aimOf(b, u);
                if (!to) return;
                const [r, c] = to;
                stepToward(b, u, { r, c });
                checkResult(b);
                if (b.result) return 'end';
            },
        },
        // A strike group marches on the post like a raider, but on foot:
        // it halts beside the player's units (zone of control) and strikes
        // them, so a screen in its road holds it up.
        push: {
            marches: () => true,
            act(b, u) {
                const to = aimOf(b, u);
                if (!to) return;
                const [r, c] = to;
                stepToward(b, u, { r, c });
                checkResult(b);
                if (b.result) return 'end';
            },
        },
        // A hunter marches on the player's unit standing most alone, halting
        // beside the player's units like a strike group, and strikes it once
        // in reach (enemyTurn).
        hunt: {
            marches: () => true,
            act(b, u) {
                const prey = preyOf(b, u);
                u.prey = prey ? prey.id : null;
                if (prey && !targets(b, u).includes(prey)) stepToward(b, u, prey);
            },
        },
        // A garrison that sallies: it goes for the player's unit come within
        // reach of its post (the weakest, then the nearest), never further
        // than reach from the post, and walks back when none is left.
        guard: {
            marches: (b, u) => Boolean(sallyPrey(b, u)) || u.r !== u.post[0] || u.c !== u.post[1],
            act(b, u) {
                const post = { r: u.post[0], c: u.post[1] };
                const prey = sallyPrey(b, u);
                u.prey = prey ? prey.id : null;
                if (!prey) { stepToward(b, u, post); return; }
                if (targets(b, u).includes(prey)) return;
                const spots = dryReach(b, u)
                    .filter(t => dist(t, post) <= (u.reach || 2) && dist(t, prey) <= rangeNow(b, u))
                    .sort((a, z) => groundOf(b, z.r, z.c) - groundOf(b, a.r, a.c) || dist(a, post) - dist(z, post) || a.cost - z.cost);
                if (spots.length) march(b, u, spots[0]);
            },
        },
        // A unit in the field: each turn it weighs every tile it can reach
        // (never further than reach from its post) for the blow it could
        // strike from there, the ground, and the company it would keep, and
        // takes the best; with nothing to strike it breaks out when cut
        // off, falls back on its post when broken, and otherwise closes
        // with whoever threatens the board's goals. It never leaves a goal
        // it stands on.
        field: {
            marches: () => true,
            act(b, u) {
                const plan = fieldPlan(b, u);
                u.prey = plan.target ? plan.target.id : null;
                if (plan.r !== u.r || plan.c !== u.c) march(b, u, plan);
            },
        },
        // The reserve rides at the weakest player unit pressing its sector.
        strike: {
            marches: b => Boolean(reserveSector(b)),
            act(b, u, turn) {
                const sector = turn.sector;
                if (!sector || targets(b, u).length) return;
                const s = b.def.sectors[sector];
                const prey = alive(b).filter(o => isPlayer(b, o) && depthIn(s, o) > 0)
                    .sort((a, z) => a.hp - z.hp || z.r - a.r || a.c - z.c)[0];
                if (prey) {
                    const spots = dryReach(b, u).filter(t => Math.abs(t.r - prey.r) + Math.abs(t.c - prey.c) === 1);
                    if (spots.length) march(b, u, spots[0]); else stepToward(b, u, prey);
                }
            },
        },
    };

    // Where a marching unit makes for: its own aim, else the nearest post
    // the enemy has not yet entered.
    function aimOf(b, u) {
        if (u.aim) return u.aim;
        // A unit that has entered a post holds it.
        const mine = postsOf(b.def).find(p => p.at[0] === u.r && p.at[1] === u.c);
        if (mine) return mine.at;
        const open = postsOf(b.def).filter(p => { const o = unitAt(b, p.at[0], p.at[1]); return !(o && isEnemy(b, o)); })
            .sort((a, z) => (Math.abs(a.at[0] - u.r) + Math.abs(a.at[1] - u.c)) - (Math.abs(z.at[0] - u.r) + Math.abs(z.at[1] - u.c)));
        return open.length ? open[0].at : null;
    }

    // The player's unit a garrison sallies at: within reach of its post.
    function sallyPrey(b, u) {
        const post = { r: u.post[0], c: u.post[1] };
        return alive(b).filter(o => isPlayer(b, o) && dist(o, post) <= (u.reach || 2) + rangeNow(b, u) - 1)
            .sort((a, z) => a.hp - z.hp || dist(a, post) - dist(z, post) || (a.id < z.id ? -1 : 1))[0] || null;
    }

    // A field unit's turn (role field): where it goes and whom it strikes.
    function fieldPlan(b, u) {
        const here = { r: u.r, c: u.c };
        const post = { r: u.post[0], c: u.post[1] };
        const leash = u.reach === 0 ? 0 : u.reach || 3;
        const isGoal = t => b.def.goals.some(g => g.at[0] === t.r && g.at[1] === t.c);
        const foes = alive(b).filter(o => isPlayer(b, o));
        const beside = t => foes.filter(o => dist(o, t) === 1).length;
        // On a goal it stays; elsewhere, every tile within the leash.
        const tiles = isGoal(here) ? [here] : [here].concat(dryReach(b, u).filter(t => dist(t, post) <= leash));
        let best = null;
        for (const t of tiles) {
            u.r = t.r; u.c = t.c;
            let blow = null;
            for (const o of targets(b, u)) {
                const p = preview(b, u, o);
                const v = p.dmg * 2 - p.counter + (p.dmg >= o.hp ? 6 : 0);
                if (!blow || v > blow.v) blow = { o, v };
            }
            if (blow) {
                const v = blow.v + groundOf(b, t.r, t.c) * 1.5 - (beside(t) - (dist(blow.o, t) === 1 ? 1 : 0)) * 1.2 + (isGoal(t) ? 4 : 0) - dist(t, post) * .3;
                if (!best || v > best.v) best = { r: t.r, c: t.c, target: blow.o, v };
            }
        }
        u.r = here.r; u.c = here.c;
        if (best) return best;
        // Nothing to strike. Where to stand instead:
        const nearest = (t, list) => Math.min(...list.map(x => dist(t, x)));
        let want;
        if (cutOff(b, u) && b.def.supply.enemy) {
            // Out of the pocket, toward the base.
            const bases = b.def.supply.enemy.map(([r, c]) => ({ r, c }));
            want = t => -nearest(t, bases) * 2 + groundOf(b, t.r, t.c);
        } else if (u.hp * 2 < u.maxHp) {
            // Broken: back on its post, in what cover there is.
            want = t => -dist(t, post) * 2 + groundOf(b, t.r, t.c) - beside(t) * 2;
        } else {
            // Close with the player's unit nearest the board's goals (or
            // nearest itself), to within a blow next turn, keeping to cover.
            const goals = b.def.goals.map(g => ({ r: g.at[0], c: g.at[1] }));
            const threat = foes.slice().sort((x, z) => (goals.length ? nearest(x, goals) - nearest(z, goals) : dist(x, u) - dist(z, u)) || dist(x, u) - dist(z, u) || (x.id < z.id ? -1 : 1))[0];
            if (!threat || dist(threat, post) > leash + 3) want = t => -dist(t, post) * 2 + groundOf(b, t.r, t.c);
            else want = t => -Math.abs(dist(t, threat) - 2) * 2 + groundOf(b, t.r, t.c) * 1.5 - beside(t) * 1.5 - dist(t, post) * .2;
        }
        let stand = null;
        for (const t of tiles) {
            const v = want(t) + (isGoal(t) ? 4 : 0);
            if (!stand || v > stand.v + 1e-9) stand = { r: t.r, c: t.c, target: null, v };
        }
        return stand;
    }

    // The player's unit a hunter goes for: the fewest friends beside it,
    // then the nearest, then the weakest.
    function preyOf(b, u) {
        const friends = o => alive(b).filter(x => x !== o && x.side === o.side && dist(x, o) === 1).length;
        return alive(b).filter(o => isPlayer(b, o))
            .map(o => ({ o, f: friends(o), d: dist(u, o) }))
            .sort((x, z) => x.f - z.f || x.d - z.d || x.o.hp - z.o.hp || (x.o.id < z.o.id ? -1 : 1))
            .map(x => x.o)[0] || null;
    }

    // Whether an enemy unit leaves its post this turn, by its role.
    function marching(b, u) {
        if (u.wake && b.turn < u.wake) return false;
        const role = ROLES[u.role];
        return Boolean(role && role.marches(b, u));
    }

    // Tiles an enemy unit could strike in its next turn: from where it
    // stands, or from anywhere it may march to.
    let menaceSeen = new Uint8Array(0);
    function menace(b, u) {
        const from = marching(b, u) ? reachable(b, u) : [];
        const def = b.def, rows = def.map.length, cols = def.map[0].length;
        const reach = rangeNow(b, u);
        const weather = weatherOf(b), swap = weather && weather.tiles;
        if (menaceSeen.length < rows * 100) menaceSeen = new Uint8Array(rows * 100);
        const seen = menaceSeen;
        const out = [];
        // Around each tile it may strike from, its own first: the tiles within its range, row by row.
        for (let i = -1; i < from.length; i++) {
            const p = i < 0 ? u : from[i];
            for (let r = Math.max(0, p.r - reach); r <= p.r + reach && r < rows; r++) {
                const span = reach - Math.abs(r - p.r), row = def.map[r];
                for (let c = Math.max(0, p.c - span); c <= p.c + span && c < cols; c++) {
                    const k = r * 100 + c;
                    if (seen[k] || (r === p.r && c === p.c)) continue;
                    const ch = row[c];
                    if (((def.terrain[(swap && swap[ch]) || ch]) || def.terrain['.']).cost >= 99) continue;
                    seen[k] = 1;
                    out.push({ r, c });
                }
            }
        }
        for (const t of out) seen[t.r * 100 + t.c] = 0;
        return out;
    }

    function bestTarget(b, u) {
        let best = null;
        for (const t of targets(b, u)) {
            const p = preview(b, u, t);
            const score = p.dmg * 2 - p.counter + (p.dmg >= t.hp ? 5 : 0);
            if (!best || score > best.score) best = { t, score };
        }
        return best && best.t;
    }

    function march(b, u, to) {
        b.events.push({ type: 'move', id: u.id, from: [u.r, u.c], to: [to.r, to.c] });
        u.r = to.r; u.c = to.c;
    }

    // Enemy units march on dry ground only: a ford is the player's road.
    const dryReach = (b, u) => reachable(b, u).filter(t => !terrain(b, t.r, t.c).ford);

    function stepToward(b, u, goal) {
        let best = null;
        for (const t of dryReach(b, u)) {
            const d = Math.abs(t.r - goal.r) + Math.abs(t.c - goal.c);
            if (!best || d < best.d || (d === best.d && t.cost < best.cost)) best = { t, d, cost: t.cost };
        }
        const here = Math.abs(u.r - goal.r) + Math.abs(u.c - goal.c);
        if (best && best.d < here) march(b, u, best.t);
    }

    // An ambush sprung on an enemy unit about to strike: the first of the
    // player's units lying in wait with it in reach strikes it first.
    // True when the unit can no longer strike (fallen, or given up).
    function sprung(b, u) {
        const a = alive(b).find(o => isPlayer(b, o) && o.ambush && dist(o, u) >= 1 && dist(o, u) <= rangeNow(b, o));
        if (!a) return false;
        const mod = { id: a.ambush.id, plus: a.ambush.plus, noCounter: true };
        a.ambush = null;
        b.events.push({ type: 'ambush', id: a.id, to: u.id });
        strike(b, a, u, mod);
        return u.hp <= 0 || !isEnemy(b, u);
    }

    function enemyTurn(b) {
        const sector = reserveSector(b);
        if (sector !== b.reserve) {
            b.reserve = sector;
            if (sector) b.events.push({ type: 'reserve', sector });
        }
        const turn = { sector };
        // A garrison fed from the air (a gift): while the enemy holds the strip, it gets men back.
        for (const u of alive(b).filter(o => isEnemy(b, o) && giftOf(o, 'airlift'))) {
            const holder = unitAt(b, u.gift.at[0], u.gift.at[1]);
            const heal = holder && isEnemy(b, holder) ? Math.min(u.gift.heal || 1, u.maxHp - u.hp) : 0;
            if (heal > 0) { u.hp += heal; b.events.push({ type: 'gift', id: u.id, gift: u.gift.id, heal }); }
        }
        for (const u of alive(b).filter(o => isEnemy(b, o))) {
            if (u.hp <= 0 || b.result) continue;
            // Pinned by a spoiling bombardment: it strikes what is in reach and does not move.
            if (u.pinned === b.turn) {
                if (sprung(b, u)) continue;
                const t = bestTarget(b, u);
                if (t) strike(b, u, t);
                continue;
            }
            // Before its hour a counterattack only strikes what comes near.
            if (u.wake && b.turn < u.wake) {
                if (sprung(b, u)) continue;
                const t = bestTarget(b, u);
                if (t) strike(b, u, t);
                continue;
            }
            // A marksman's gift: once, a unit of the arm he hunts within his reach is struck, with no answer.
            if (giftOf(u, 'snipe') && !usedGift(b, u.gift.id) && snipePrey(b, u)) {
                const t = snipePrey(b, u);
                useGift(b, u.gift.id);
                b.events.push({ type: 'gift', id: u.id, gift: u.gift.id, to: t.id });
                strike(b, u, t, { id: u.gift.id, plus: u.gift.plus || 0, noCounter: true });
                continue;
            }
            // A forced march's gift: on its turn the unit goes further (forcedMarch, at the turn's start), then acts.
            if (giftOf(u, 'march') && u.gift.turn === b.turn && !usedGift(b, u.gift.id)) {
                useGift(b, u.gift.id);
                b.events.push({ type: 'gift', id: u.id, gift: u.gift.id });
            }
            // (A battle group's gift: on its turns the unit acts twice.)
            const times = giftOf(u, 'twice') && u.gift.turns.includes(b.turn) ? 2 : 1;
            for (let n = 0; n < times && u.hp > 0 && isEnemy(b, u) && !b.result; n++) {
                if (n) b.events.push({ type: 'gift', id: u.id, gift: u.gift.id });
                const role = ROLES[u.role];
                if (role && role.act && role.act(b, u, turn) === 'end') return;
                if (sprung(b, u)) break;
                // A hunter strikes its prey when it can reach it.
                const prey = u.prey && byId(b, u.prey);
                const t = prey && isPlayer(b, prey) && targets(b, u).includes(prey) ? prey : bestTarget(b, u);
                if (t) strike(b, u, t);
            }
        }
        // The air raids: the planes find their targets at the end of the
        // enemy turns they come on; the enemy's hit the player's units, a
        // raid against: 'enemy' (the player's own planes) the enemy's.
        // Planes wound, never finish a unit.
        for (const [n, raid] of raidsOf(b.def).entries()) {
            if (!raidOn(b, raid) || !raidTurns(raid).includes(b.turn)) continue;
            const mine = raid.against === 'enemy';
            // The raid flown (or driven off): its wing has one flight fewer left.
            const wing = mine ? null : (b.foeWings || []).find(w => w.raid === n);
            if (wing) wing.hp = Math.max(0, wing.hp - 1);
            // The player's fighters over the field: the enemy's raid is driven off.
            if (!mine && (b.cover || b.raidOff)) { b.events.push(Object.assign({ type: 'air-off' }, raid.name ? { by: raid.name } : {})); continue; }
            for (const u of raidUnits(b, raid)) {
                const dmg = Math.min(u.hp - 1, raidDmg(b, raid, u));
                if (dmg <= 0) continue;
                u.hp -= dmg;
                b.events.push(Object.assign({ type: 'air', id: u.id, dmg }, mine ? { mine: true } : {}, raid.name ? { by: raid.name } : {}));
            }
        }
        // Water: once the wind turns, the ford floods back.
        if (b.def.windTurns && b.turn > b.def.windTurns) {
            for (const u of alive(b)) {
                if (terrain(b, u.r, u.c).ford) {
                    u.hp -= Math.min(u.hp, WATER_DAMAGE);
                    b.events.push({ type: 'water', id: u.id, dmg: WATER_DAMAGE });
                    if (u.hp <= 0) b.events.push({ type: 'fall', id: u.id });
                }
            }
        }
    }

    function end(b) {
        if (b.result) return false;
        b.events = [];
        if (b.twin) b.twin.left = 0;
        enemyTurn(b);
        if (!b.result) starve(b);
        checkResult(b);
        if (b.result) return true;
        // A board to be held (outlast): the post kept through the last turn wins.
        if (b.def.outlast && b.turn >= b.def.turnLimit) { b.result = 'won'; b.held = true; return true; }
        b.turn += 1;
        forcedMarch(b);
        if (b.def.windTurns && b.turn === b.def.windTurns + 1) b.events.push({ type: 'tide' });
        turnWeather(b);
        if (b.turn > b.def.turnLimit) { b.result = 'lost'; return true; }
        arrivals(b);
        b.cover = false;
        for (const w of b.wings || []) w.flown = false;
        for (const u of b.units) {
            u.moved = false; u.acted = false; u.prev = null; u.struck = false;
            // A ride lasts the turn it was made; a unit stood to, through
            // the enemy's turn.
            if (u.riding || u.ferrying) { u.riding = false; u.ferrying = false; u.mv -= u.feat.mv || 0; }
            if (u.raiding) { u.flank -= u.raiding; u.raiding = 0; }
            if (u.regroup) { u.mv -= u.regroup; u.regroup = 0; }
            if (u.braced) { u.def -= u.braced.def; u.counter = u.braced.counter; u.braced = null; }
        }
        return true;
    }

    // The turn's end for the units cut off: each loses men (never its
    // last on the player's side: a pocket holds out), and an enemy unit
    // so worn below half gives up.
    function starve(b) {
        if (!b.def.supply) return;
        tellSupply(b);
        const hurt = cutRule(b).hurt;
        for (const u of alive(b)) {
            if (!cutOff(b, u)) continue;
            const dmg = Math.min(isPlayer(b, u) ? u.hp - 1 : u.hp, hurt);
            if (dmg <= 0) continue;
            u.hp -= dmg;
            b.events.push({ type: 'starve', id: u.id, dmg });
            if (u.hp <= 0) b.events.push({ type: 'fall', id: u.id });
            else if (yields(b, u, u.hp)) giveUp(b, u);
        }
    }

    // The units whose turn has come enter the board: at their tile, or the
    // nearest free one they can stand on.
    function arrivals(b) {
        const due = b.pending.filter(u => u.arrive <= b.turn);
        if (!due.length) return;
        b.pending = b.pending.filter(u => u.arrive > b.turn);
        for (const u of due) {
            const spot = freeNear(b, u);
            if (!spot) { u.arrive = b.turn + 1; b.pending.push(u); continue; }
            u.r = spot.r; u.c = spot.c; u.post = [spot.r, spot.c];
            b.units.push(u);
            if (isPlayer(b, u)) b.arrived = true;
            b.events.push({ type: 'arrive', id: u.id });
        }
        tellSupply(b);
    }

    function freeNear(b, u) {
        const seen = new Set([key(u.r, u.c)]);
        const queue = [{ r: u.r, c: u.c }];
        while (queue.length) {
            const cur = queue.shift();
            if (enterCost(b, u, cur.r, cur.c) < Infinity && !unitAt(b, cur.r, cur.c)) return cur;
            for (const [dr, dc] of DIRS) {
                const r = cur.r + dr, c = cur.c + dc;
                if (!inside(b, r, c) || seen.has(key(r, c))) continue;
                seen.add(key(r, c)); queue.push({ r, c });
            }
        }
        return null;
    }

    // A new turn's weather: the change told, and whoever stands where they
    // could no longer go (thin ice, a flooded meadow) hurt as by water.
    function turnWeather(b) {
        if (!b.def.weather) return;
        const was = weatherOf(b, b.turn - 1), now = weatherOf(b);
        if (was === now) return;
        b.events.push({ type: 'weather', name: now ? now.name : null, was: was ? was.name : null });
        for (const u of alive(b)) {
            if (u.naval ? enterCost(b, u, u.r, u.c) < Infinity : terrain(b, u.r, u.c).cost < 99 && !terrain(b, u.r, u.c).water) continue;
            const dmg = Math.min(u.hp, WATER_DAMAGE);
            u.hp -= dmg;
            b.events.push({ type: 'water', id: u.id, dmg });
            if (u.hp <= 0) b.events.push({ type: 'fall', id: u.id });
        }
    }

    // The player's units fallen so far (those raised on the board too; a
    // unit that came over by surrender is not the player's own loss).
    function lost(b) {
        return b.units.filter(u => u.hp <= 0 && isPlayer(b, u) && !u.yielded).length;
    }

    // A board's state copied whole (the definition shared, no supply map
    // kept over), so the enemy's turns can be played ahead on the copy.
    function copyBoard(b) {
        const copy = v => (Array.isArray(v) ? v.map(copy) : v && typeof v === 'object' && Object.getPrototypeOf(v) === Object.prototype ? Object.fromEntries(Object.keys(v).map(k => [k, copy(v[k])])) : v);
        const out = {};
        for (const k of Object.keys(b)) out[k] = k === 'def' ? b.def : k === 'supplyCache' ? null : copy(b[k]);
        return out;
    }

    // The posts standing empty that the enemy would enter within `turns`
    // of its turns if the player gave no more orders: the enemy's turns
    // are played on a copy of the board. For each: the post, the enemy
    // turn it falls on (1 is the turn now ending), the unit that enters
    // and where that unit stood at the start and after each turn.
    function postsAhead(b, turns = 2) {
        if (b.result) return [];
        const open = postsOf(b.def).filter(p => !unitAt(b, p.at[0], p.at[1]));
        if (!open.length) return [];
        const x = copyBoard(b);
        const trail = new Map();
        const mark = () => {
            for (const u of alive(x)) {
                if (!isEnemy(x, u)) continue;
                const t = trail.get(u.id) || [];
                if (!t.length || t[t.length - 1][0] !== u.r || t[t.length - 1][1] !== u.c) t.push([u.r, u.c]);
                trail.set(u.id, t);
            }
        };
        mark();
        const out = [];
        for (let n = 1; n <= turns; n++) {
            if (!end(x)) break;
            mark();
            for (const post of open) {
                if (out.some(o => o.post === post)) continue;
                const u = unitAt(x, post.at[0], post.at[1]);
                if (u && isEnemy(x, u)) out.push({ post, turns: n, by: u.id, path: trail.get(u.id).slice() });
            }
            if (x.result) break;
        }
        return out;
    }

    const ORDERS = { move, attack, wait, end, feat, sortie, cover };
    function act(b, name, ...args) {
        const fn = ORDERS[name];
        return fn ? fn(b, ...args) : false;
    }

    const api = {
        start, tagOf, joins, act, reachable, fogged, rangeNow, skyOf, raidDue, wingOf, wingBlock, wingTargets, wingPreview, grounded, cutOff, wouldCut, cutRule, supplyMap, supplyRows, supplyFlood, supplyRoad, supplyShut, postsOf, postsAhead, aimOf, enterCost, targets, preview, hitParts, halts, menace, marching, dangers, reserveSector, behind,
        terrain, groundOf, tileAt, weatherOf, raidsOf, raidTurns, raidOn, kindOf, unitAt, byId, defenseOf, fordOpen, onRail, isPlayer, isEnemy, alone, preyOf,
        canMove, hugging, stuck, muted, giftsDue, raidUnits, raidDmg, shieldOf, featBlock, featTargets, featMod, featAimed, featPreview, featReach, featField, musterSpot, yields, lost, YIELD_RING, FEATS, ROLES, KINDS,
    };
    if (typeof module === 'object' && module.exports) module.exports = api;
    else root.WarBattle = api;
})(typeof window !== 'undefined' ? window : globalThis);
