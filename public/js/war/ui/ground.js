/* The battle board's ground (war/ui/game.js), drawn as a map rather than
   tile by tile: water as one band with its banks, woods as a mass of
   crowns, built-up ground as blocks of roofs, heights as contours, a
   trench as one line through the tiles it runs over. The board's tiles
   stay on top of it as the (transparent) squares that are pressed.

   WarGround.paint(rows, cols, at, season) → an svg group (season: the board's ground, for the top of high ground). at(r, c) gives the
   tile's look: { cls, pic, flooded } (cls as the scenario's terrain names it,
   one of the looks below; an unknown look is plain ground). Drawing is
   seeded by the tile's place, so a board looks the same every time. */
(function (root) {
    'use strict';

    const { svg } = root.WarDom;
    const { CELL } = root.WarGlyphs;
    const DIRS = [[-1, 0], [0, 1], [1, 0], [0, -1]];    // N, E, S, W

    // Looks that are water to the eye (a river runs on under its bridge).
    const WET = new Set(['river', 'deep', 'ford', 'ice', 'bridge', 'strait', 'pontoon', 'blown', 'crossing']);
    const DUG = new Set(['trench', 'yushun', 'chongar']);
    // How many pictures each look has (public/images/war/terrain/<look>-<n>.webp); v is their edition, for the cache.
    // How many pictures each look has (public/images/war/terrain-front/<look>-<n>.webp); v is their edition, for the cache.
    const ART = { v: 10, town: 4, city: 4, ruins: 5, works: 2, kremlin: 1, docks: 2, forest: 3, bank: 2 };
    // The ways over water, each a picture in plan (terrain/): a bridge, a pontoon bridge, a blown bridge, a ferry.
    const SPANS = { bridge: 'bridge-1', strait: 'bridge-1', pontoon: 'pontoon-1', blown: 'blown-1', crossing: 'ferry-1' };

    // A steady pseudo-random number in [0, 1) for a tile and a counter.
    const rnd = (r, c, i) => { const v = Math.sin(r * 127.1 + c * 311.7 + i * 74.7) * 43758.5453; return v - Math.floor(v); };
    const f1 = v => Math.round(v * 10) / 10;

    function paint(rows, cols, at, season) {
        const g = svg('g', { class: 'cw-ground', 'aria-hidden': 'true' });
        const look = (r, c) => (r < 0 || c < 0 || r >= rows || c >= cols ? null : at(r, c));
        const cls = (r, c) => { const t = look(r, c); return t ? (t.cls === 'ford' && t.flooded ? 'river' : t.cls) : null; };
        // Beyond the board's edge a region simply runs on.
        const inSet = set => (r, c) => { const k = cls(r, c); return k === null || (typeof set === 'function' ? set(k) : set.has(k)); };
        const add = (d, k) => { if (d) g.append(svg('path', { d, class: k })); };
        const each = fn => { for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) fn(r, c, cls(r, c)); };

        // The outline of the tiles `mine` picks, as one path: each tile's
        // square pulled in by `inset` on the sides where `edge` says the
        // region ends, its outer corners rounded by `rad`.
        function region(mine, edge, inset, rad) {
            let d = '';
            each((r, c) => {
                if (!mine(r, c)) return;
                const open = DIRS.map(([dr, dc]) => !edge(r + dr, c + dc));
                const x0 = c * CELL + (open[3] ? inset : 0), x1 = (c + 1) * CELL - (open[1] ? inset : 0);
                const y0 = r * CELL + (open[0] ? inset : 0), y1 = (r + 1) * CELL - (open[2] ? inset : 0);
                const q = (a, b) => (open[a] && open[b] ? rad : 0);
                const nw = q(0, 3), ne = q(0, 1), se = q(2, 1), sw = q(2, 3);
                d += `M${x0 + nw} ${y0}H${x1 - ne}${ne ? `Q${x1} ${y0} ${x1} ${y0 + ne}` : ''}V${y1 - se}${se ? `Q${x1} ${y1} ${x1 - se} ${y1}` : ''}H${x0 + sw}${sw ? `Q${x0} ${y1} ${x0} ${y1 - sw}` : ''}V${y0 + nw}${nw ? `Q${x0} ${y0} ${x0 + nw} ${y0}` : ''}Z`;
            });
            return d;
        }
        // The same region's edge alone: a line along each side where the
        // region ends and round its outer corners, nothing between its own
        // tiles (a filled region stroked tile by tile shows every square).
        function outline(mine, edge, inset, rad) {
            let d = '';
            each((r, c) => {
                if (!mine(r, c)) return;
                const open = DIRS.map(([dr, dc]) => !edge(r + dr, c + dc));
                const x0 = c * CELL + (open[3] ? inset : 0), x1 = (c + 1) * CELL - (open[1] ? inset : 0);
                const y0 = r * CELL + (open[0] ? inset : 0), y1 = (r + 1) * CELL - (open[2] ? inset : 0);
                const q = (a, b) => (open[a] && open[b] ? rad : 0);
                const nw = q(0, 3), ne = q(0, 1), se = q(2, 1), sw = q(2, 3);
                if (open[0]) d += `M${x0 + nw} ${y0}H${x1 - ne}${ne ? `Q${x1} ${y0} ${x1} ${y0 + ne}` : ''}`;
                if (open[1]) d += `M${x1} ${y0 + ne}V${y1 - se}${se ? `Q${x1} ${y1} ${x1 - se} ${y1}` : ''}`;
                if (open[2]) d += `M${x1 - se} ${y1}H${x0 + sw}${sw ? `Q${x0} ${y1} ${x0} ${y1 - sw}` : ''}`;
                if (open[3]) d += `M${x0} ${y1 - sw}V${y0 + nw}${nw ? `Q${x0} ${y0} ${x0 + nw} ${y0}` : ''}`;
            });
            return d;
        }
        // A line through the middles of the tiles of a set: from each
        // tile's middle to the side it shares with a neighbour of the set
        // (to both sides across when it stands alone).
        function runs(set, alone) {
            const out = [];
            each((r, c, k) => {
                if (!set.has(k)) return;
                const cx = c * CELL + CELL / 2, cy = r * CELL + CELL / 2;
                const to = DIRS.map(([dr, dc], i) => (set.has(cls(r + dr, c + dc)) ? i : -1)).filter(i => i >= 0);
                for (const i of to.length ? to : alone) out.push([cx, cy, cx + DIRS[i][1] * CELL / 2, cy + DIRS[i][0] * CELL / 2, r, c]);
            });
            return out;
        }

        // (No washes of colour under snow, mud, marsh, woods or high ground any more: the snow is the board's own
        // painted tile, which a wash hid, and the rest have pictures. 2026-12-31.)

        // ── Water: one band, its banks, then what differs on it ──
        const wet = inSet(WET);
        add(region((r, c) => WET.has(cls(r, c)), wet, 7, 16), 'cw-g-water');
        add(outline((r, c) => WET.has(cls(r, c)), wet, 7, 16), 'cw-g-shore');
        add(region((r, c) => cls(r, c) === 'deep', wet, 7, 16), 'cw-g-deep');
        add(region((r, c) => cls(r, c) === 'ford', wet, 7, 16), 'cw-g-ford');
        // The water's painted wavelets (battle-board.js #cwWaterTex), over every colour of open water and under the ice.
        const waves = region((r, c) => WET.has(cls(r, c)) && cls(r, c) !== 'ice', wet, 7, 16);
        if (waves) g.append(svg('path', { d: waves, class: 'cw-g-waves', style: 'fill:url(#cwWaterTex)' }));
        add(region((r, c) => cls(r, c) === 'ice', wet, 7, 16), 'cw-g-ice');
        let cracks = '', bar = '';
        each((r, c, k) => {
            if (!WET.has(k)) return;
            const x = c * CELL, y = r * CELL;
            if (k === 'ice') { cracks += `M${x + 8} ${y + 16 + rnd(r, c, 1) * 8}l10 4l7 -6l9 7l8 -3M${x + 18} ${y + 22}l-3 11`; return; }
            if (k === 'ford') {
                // Shallows: sandbars showing through, the water rippling over them.
                for (let i = 0; i < 2; i++) {
                    const bx = x + 6 + rnd(r, c, i) * 24, by = y + 9 + i * 20 + rnd(r, c, i + 3) * 8, bw = 10 + rnd(r, c, i + 6) * 12;
                    bar += `M${f1(bx)} ${f1(by)}q${f1(bw / 2)} -4 ${f1(bw)} 0q${f1(-bw / 2)} 3.5 ${f1(-bw)} 0z`;
                }
                return;
            }
        });
        add(bar, 'cw-g-bar'); add(cracks, 'cw-g-crack');

        // ── High ground: one raised table over all its squares (the owner, 2026-12-31: a hill a square did not
        // read as a height that runs on). Its southern scarp shows as a face of earth (battle-board.js
        // #cwCliffTex); the top is the board's own ground again, lifted a little, in the dry straw colour of upland (a cool grey on snow), with a rim. ──
        const high = k => k === 'heights' || k === 'hill';
        const table = region((r, c) => high(cls(r, c)), inSet(high), 2, 13);
        const edge = outline((r, c) => high(cls(r, c)), inSet(high), 2, 13);
        if (table) {
            // The scarp: the table's shape set lower, in earth; then the top over it, with a bank of the same earth along its whole edge (the slope up to it).
            g.append(svg('path', { d: table, class: 'cw-g-scarp', transform: 'translate(0 6)', style: 'fill:url(#cwCliffTex)' }));
            const top = svg('g', { transform: 'translate(0 -5)' });
            top.append(svg('path', { d: table, class: 'cw-g-top is-' + (season || 'summer') }), svg('path', { d: table, class: 'cw-g-top-turf', style: 'fill:url(#cwTurf)' }),
                svg('path', { d: table, class: 'cw-g-top-lit is-' + (season || 'summer') }), svg('path', { d: edge, class: 'cw-g-slope', style: 'stroke:url(#cwCliffTex)' }), svg('path', { d: edge, class: 'cw-g-rim' }));
            g.append(top);
        }

        // ── Lines: gullies, streams, trenches, walls ──
        const wiggle = (x1, y1, x2, y2, amp, step, seed) => {
            const len = Math.hypot(x2 - x1, y2 - y1), n = Math.max(2, Math.round(len / step));
            const nx = -(y2 - y1) / len, ny = (x2 - x1) / len;
            let d = `M${f1(x1)} ${f1(y1)}`;
            for (let i = 1; i <= n; i++) {
                const t = i / n, off = i === n ? 0 : amp * (i % 2 ? 1 : -1) * (seed === undefined ? 1 : .6 + rnd(seed, i, 3) * .8);
                d += `L${f1(x1 + (x2 - x1) * t + nx * off)} ${f1(y1 + (y2 - y1) * t + ny * off)}`;
            }
            return d;
        };
        let brook = '';
        // A stream runs on under the bridge that crosses it (a bridge over the wide water is not its bed).
        const brookSet = new Set(['stream', ...Object.keys(SPANS)]);
        const byStream = (r, c) => DIRS.some(([dr, dc]) => cls(r + dr, c + dc) === 'stream');
        for (const [x1, y1, x2, y2, r, c] of runs(brookSet, [0, 2])) {
            if (cls(r, c) !== 'stream' && !byStream(r, c)) continue;
            brook += wiggle(x1, y1, x2, y2, 2.4, 12, r * 17 + c);
        }
        // A canal: a straight cut between stone banks.
        let canal = '';
        // It runs on under the bridge that crosses it, as a stream does.
        const byCanal = (r, c) => DIRS.some(([dr, dc]) => cls(r + dr, c + dc) === 'canal');
        for (const [x1, y1, x2, y2, r, c] of runs(new Set(['canal', ...Object.keys(SPANS)]), [1, 3])) {
            if (cls(r, c) !== 'canal' && !byCanal(r, c)) continue;
            canal += `M${x1} ${y1}L${x2} ${y2}`;
        }
        add(canal, 'cw-g-quay'); add(canal, 'cw-g-canal');
        // A stream is a narrow river: its banks, its water, and the water's painted wavelets on top.
        add(brook, 'cw-g-brook-bank'); add(brook, 'cw-g-brook');
        if (brook) g.append(svg('path', { d: brook, class: 'cw-g-brook-waves', style: 'stroke:url(#cwWaterTex)' }));
        if (canal) g.append(svg('path', { d: canal, class: 'cw-g-canal-waves', style: 'stroke:url(#cwWaterTex)' }));

        // ── Painted things (2026-12-31: pictures from an image model, scripts/war-art/sprites.py): a village,
        // a city block, ruins, a works, a stronghold, a wharf and a clump of firs stand one to a square, seen
        // from the front (the owner: pictures at a three-quarter angle did not belong on the board); a trench
        // or a rampart is one length a square in plan, lying the way its line runs, so the lengths meet.
        // Which of a look's pictures a square gets is seeded by its place. ──
        const things = [];
        const flat = (r, c, href, turn, size = CELL, mirror = false) => {
            const cx = c * CELL + CELL / 2, cy = r * CELL + CELL / 2;
            const how = [turn ? `rotate(90 ${cx} ${cy})` : '', mirror ? `translate(${2 * cx} 0) scale(-1 1)` : ''].filter(Boolean).join(' ');
            things.push({ y: r * CELL - 1000, href, x: cx - size / 2, top: cy - size / 2, size, turn: how || null });
        };
        each((r, c, k) => {
            const x = c * CELL, y = r * CELL;
            if (DUG.has(k) || k === 'wall' || k === 'ravine') {
                const same = (dr, dc) => { const n = cls(r + dr, c + dc); return n === null || (DUG.has(k) ? DUG.has(n) : n === k); };
                const upright = (same(-1, 0) || same(1, 0)) && !(same(0, -1) || same(0, 1));
                // Where the line stops on the open board its last length is closed off: -end (the picture's right end), turned about for the other, -lone for a length alone.
                const before = upright ? same(-1, 0) : same(0, -1), after = upright ? same(1, 0) : same(0, 1);
                flat(r, c, (DUG.has(k) ? 'trench-1' : `${k}-1`) + (before && after ? '' : before || after ? '-end' : '-lone'), upright, CELL, !before && after);
                return;
            }
            if (SPANS[k]) {
                // The river runs north–south when the squares above or below are water: the way over lies across it.
                const runsOn = n => WET.has(n) || n === 'stream' || n === 'canal';
                const ns = runsOn(cls(r - 1, c)) || runsOn(cls(r + 1, c));
                flat(r, c, SPANS[k], !ns && k !== 'crossing', k === 'crossing' ? CELL * .86 : CELL);
                return;
            }
            if (k === 'mud' || k === 'marsh') { flat(r, c, `${k}-${1 + (r + c) % 2}`, false, CELL * 1.14); return; }
            const art = k;
            const count = ART[art];
            if (!count) return;
            // Standing, seen from the front as a counter's own figure is: on its square's lower edge, the nearer over the further (woods a little over the square, so a wood closes up).
            const wide = art === 'forest';
            const size = CELL * (wide ? 1.25 : 1.04);
            // A place with a picture of its own (the scenario's terrain: pic) shows that one, or one of that name's set.
            const own = look(r, c).pic && (ART[look(r, c).pic] ? `${look(r, c).pic}-${1 + (r + c) % ART[look(r, c).pic]}` : look(r, c).pic);
            things.push({ y, href: own || `${art}-${1 + (Math.floor(rnd(r, c, 7) * count) + r * 2 + c) % count}`, dir: 'terrain-front', x: x + CELL / 2 - size / 2 + (wide ? (rnd(r, c, 5) - .5) * 8 : 0), top: y + CELL - size + 2, size });
        });
        things.sort((a, b) => a.y - b.y);
        for (const t of things) {
            g.append(svg('image', Object.assign({ href: `/images/war/${t.dir || 'terrain'}/${t.href}.webp?v=${ART.v}`, x: f1(t.x), y: f1(t.top), width: f1(t.size), height: f1(t.size), class: 'cw-g-thing' }, t.turn ? { transform: t.turn } : {})));
        }

        // ── The grid: a small cross where four squares meet, no lines ──
        let grid = '';
        for (let r = 1; r < rows; r++) for (let c = 1; c < cols; c++) grid += `M${c * CELL - 3} ${r * CELL}h6M${c * CELL} ${r * CELL - 3}v6`;
        add(grid, 'cw-g-grid');
        return g;
    }

    root.WarGround = { paint, WET };
})(window);
