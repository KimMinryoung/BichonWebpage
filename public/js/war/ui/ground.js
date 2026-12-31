/* The battle board's ground (war/ui/game.js), drawn as a map rather than
   tile by tile: water as one band with its banks, woods as a mass of
   crowns, built-up ground as blocks of roofs, heights as contours, a
   trench as one line through the tiles it runs over. The board's tiles
   stay on top of it as the (transparent) squares that are pressed.

   WarGround.paint(rows, cols, at) → an svg group. at(r, c) gives the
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
    const ART = { v: 5, town: 4, city: 4, ruins: 5, works: 2, kremlin: 1, docks: 2, forest: 3, bank: 2 };

    // A steady pseudo-random number in [0, 1) for a tile and a counter.
    const rnd = (r, c, i) => { const v = Math.sin(r * 127.1 + c * 311.7 + i * 74.7) * 43758.5453; return v - Math.floor(v); };
    const f1 = v => Math.round(v * 10) / 10;

    function paint(rows, cols, at) {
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
        const outlineOf = (set, inset, rad) => outline((r, c) => set.has(cls(r, c)), inSet(set), inset, rad);
        const regionOf = (set, inset, rad) => region((r, c) => set.has(cls(r, c)), inSet(set), inset, rad);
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

        // ── Washes: the ground's colour under everything ──
        add(regionOf(new Set(['snow']), 0, 0), 'cw-g-snow');
        add(regionOf(new Set(['mud']), 2, 14), 'cw-g-mud');
        add(regionOf(new Set(['marsh']), 3, 16), 'cw-g-marsh');
        add(regionOf(new Set(['forest']), 3, 18), 'cw-g-wood');
        add(regionOf(new Set(['heights']), 2, 20), 'cw-g-hill');

        // ── Water: one band, its banks, then what differs on it ──
        const wet = inSet(WET);
        add(region((r, c) => WET.has(cls(r, c)), wet, 7, 16), 'cw-g-water');
        // Shallows: a paler band along the banks, inside the shore line.
        add(outline((r, c) => WET.has(cls(r, c)), wet, 10, 13), 'cw-g-shallow');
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

        // ── Heights: contours following the hill's edge ──
        const hill = new Set(['heights']);
        add(regionOf(hill, 19, 4), 'cw-g-crest');
        for (const inset of [2, 5, 12, 19]) add(outlineOf(hill, inset, Math.max(4, 20 - inset)), 'cw-g-contour');

        let hach = '', hachDark = '';
        each((r, c, k) => {
            if (k !== 'heights') return;
            const x = c * CELL, y = r * CELL;
            const open = DIRS.map(([dr, dc]) => cls(r + dr, c + dc) !== 'heights' && cls(r + dr, c + dc) !== null);
            for (let o = 5; o < CELL - 3; o += 5) {
                const j = rnd(r, c, o) * 2;
                if (open[0]) hach += `M${f1(x + o)} ${f1(y + 3 + j)}v5`;
                if (open[3]) hach += `M${f1(x + 3 + j)} ${f1(y + o)}h5`;
                if (open[2]) hachDark += `M${f1(x + o)} ${f1(y + CELL - 3 - j)}v-7`;
                if (open[1]) hachDark += `M${f1(x + CELL - 3 - j)} ${f1(y + o)}h-7`;
            }
        });
        add(hach, 'cw-g-hach'); add(hachDark, 'cw-g-hach is-shade');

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
        let gully = '', bank = '', brook = '', reed = '';
        // A gully (балка): a cut in the steppe, widest in the middle and
        // pinched at its ends, dark on the shaded bank, its sides hatched.
        // Through neighbouring gully tiles it runs on; alone, it lies
        // slantwise across its tile.
        let gullyLit = '';
        each((r, c, k) => {
            if (k !== 'ravine') return;
            const x = c * CELL, y = r * CELL, cx = x + CELL / 2, cy = y + CELL / 2;
            const to = DIRS.map(([dr, dc], i) => (cls(r + dr, c + dc) === 'ravine' ? i : -1)).filter(i => i >= 0);
            const tilt = rnd(r, c, 1) < .5 ? 1 : -1;
            const ends = to.length >= 2 ? to.slice(0, 2).map(i => [cx + DIRS[i][1] * CELL / 2, cy + DIRS[i][0] * CELL / 2, 1])
                : to.length === 1 ? [[cx + DIRS[to[0]][1] * CELL / 2, cy + DIRS[to[0]][0] * CELL / 2, 1], [cx - DIRS[to[0]][1] * 16 + 6 * tilt, cy - DIRS[to[0]][0] * 16 + 6, 0]]
                    : [[x + 2, cy - 11 * tilt, 0], [x + CELL - 2, cy + 11 * tilt, 0]];
            const [[ax, ay, aw], [zx, zy, zw]] = ends;
            const len = Math.hypot(zx - ax, zy - ay), nx = -(zy - ay) / len, ny = (zx - ax) / len;
            const n = 8, up = [], down = [];
            for (let i = 0; i <= n; i++) {
                const t = i / n;
                // The bed wanders; the cut is 5 wide in the middle, a point at a free end.
                const sway = Math.sin(t * Math.PI * 2 + rnd(r, c, 2) * 6) * 3.2;
                const px = ax + (zx - ax) * t + nx * sway, py = ay + (zy - ay) * t + ny * sway;
                const half = .6 + 5.6 * Math.sin(Math.PI * Math.min(1, Math.max(0, t * (1 - aw * .5) + aw * .25 + (zw ? (1 - t) * 0 : 0))));
                const w = Math.max(aw && t < .5 ? 4 : 0, zw && t > .5 ? 4 : 0, half);
                up.push([px + nx * w, py + ny * w]); down.push([px - nx * w, py - ny * w]);
                // Hachures down each bank, toward the bed.
                if (i > 0 && i < n && w > 2) bank += `M${f1(px + nx * w)} ${f1(py + ny * w)}l${f1(-nx * w * .6)} ${f1(-ny * w * .6)}M${f1(px - nx * w)} ${f1(py - ny * w)}l${f1(nx * w * .6)} ${f1(ny * w * .6)}`;
            }
            const line = pts => pts.map(([px, py]) => `${f1(px)} ${f1(py)}`).join('L');
            gully += `M${line(up)}L${line(down.slice().reverse())}Z`;
            gullyLit += `M${line(up.map(([px, py], i) => [(px + down[i][0] * 2) / 3, (py + down[i][1] * 2) / 3]))}`;
        });
        add(gully, 'cw-g-gully'); add(gullyLit, 'cw-g-gully-bed');
        const brookSet = new Set(['stream']);
        for (const [x1, y1, x2, y2, r, c] of runs(brookSet, [0, 2])) brook += wiggle(x1, y1, x2, y2, 3.5, 9, r * 17 + c);
        each((r, c, k) => {
            const x = c * CELL, y = r * CELL;
            if (k === 'stream') for (let i = 0; i < 3; i++) { const rx = x + 6 + rnd(r, c, i) * 36, ry = y + 10 + rnd(r, c, i + 4) * 32; reed += `M${f1(rx)} ${f1(ry)}v-6M${f1(rx + 2.5)} ${f1(ry)}l1.5 -5M${f1(rx - 2.5)} ${f1(ry)}l-1.5 -5`; }
        });
        // A canal: a straight cut between stone banks.
        let canal = '';
        for (const [x1, y1, x2, y2] of runs(new Set(['canal']), [1, 3])) canal += `M${x1} ${y1}L${x2} ${y2}`;
        add(canal, 'cw-g-quay'); add(canal, 'cw-g-canal');
        add(bank, 'cw-g-bank'); add(brook, 'cw-g-brook'); add(reed, 'cw-g-reed');

        // ── Scattered marks: ruts, marsh (open ground and snow carry only their texture) ──
        let rut = '', bog = '', bogTuft = '';
        each((r, c, k) => {
            const x = c * CELL, y = r * CELL;
            if (k === 'mud') {
                const o = rnd(r, c, 1) * 6;
                rut += `M${x} ${f1(y + 18 + o)}q12 5 24 0t24 0M${x} ${f1(y + 28 + o)}q12 5 24 0t24 0`;
            } else if (k === 'marsh') {
                for (let i = 0; i < 4; i++) {
                    const bx = x + 5 + rnd(r, c, i) * 26, by = y + 9 + i * 10 + rnd(r, c, i + 4) * 4;
                    bog += `M${f1(bx)} ${f1(by)}h${f1(8 + rnd(r, c, i + 8) * 6)}`;
                    if (i % 2) bogTuft += `M${f1(bx + 4)} ${f1(by - 1)}v-4M${f1(bx + 6.5)} ${f1(by - 1)}l1.5 -3.5M${f1(bx + 1.5)} ${f1(by - 1)}l-1.5 -3.5`;
                }
            }
        });
        add(rut, 'cw-g-rut'); add(bog, 'cw-g-bog'); add(bogTuft, 'cw-g-reed');

        // ── Painted things (2026-12-31: pictures from an image model, scripts/war-art/sprites.py): a village,
        // a city block, ruins, a works, a stronghold, a wharf and a clump of firs stand one to a square, seen
        // from the front (the owner: pictures at a three-quarter angle did not belong on the board); a trench
        // or a rampart is one length a square in plan, lying the way its line runs, so the lengths meet.
        // Which of a look's pictures a square gets is seeded by its place. ──
        const things = [];
        each((r, c, k) => {
            const x = c * CELL, y = r * CELL;
            if (DUG.has(k) || k === 'wall') {
                const same = (dr, dc) => { const n = cls(r + dr, c + dc); return k === 'wall' ? n === 'wall' : DUG.has(n); };
                const upright = (same(-1, 0) || same(1, 0)) && !(same(0, -1) || same(0, 1));
                things.push({ y: y - 1000, href: k === 'wall' ? 'wall-1' : 'trench-1', x, top: y, size: CELL, turn: upright ? `rotate(90 ${x + CELL / 2} ${y + CELL / 2})` : null });
                return;
            }
            const count = ART[k];
            if (!count) return;
            // Standing, seen from the front as a counter's own figure is: on its square's lower edge, the nearer over the further (woods a little over the square, so a wood closes up).
            const size = CELL * (k === 'forest' ? 1.25 : 1.04);
            // A place with a picture of its own (the scenario's terrain: pic) shows that one, or one of that name's set.
            const own = look(r, c).pic && (ART[look(r, c).pic] ? `${look(r, c).pic}-${1 + (r + c) % ART[look(r, c).pic]}` : look(r, c).pic);
            things.push({ y, href: own || `${k}-${1 + (Math.floor(rnd(r, c, 7) * count) + r * 2 + c) % count}`, dir: 'terrain-front', x: x + CELL / 2 - size / 2 + (k === 'forest' ? (rnd(r, c, 5) - .5) * 8 : 0), top: y + CELL - size + 2, size });
        });
        things.sort((a, b) => a.y - b.y);
        for (const t of things) {
            g.append(svg('image', Object.assign({ href: `/images/war/${t.dir || 'terrain'}/${t.href}.webp?v=${ART.v}`, x: f1(t.x), y: f1(t.top), width: f1(t.size), height: f1(t.size), class: 'cw-g-thing' }, t.turn ? { transform: t.turn } : {})));
        }

        // ── Crossings over the water ──
        let deck = '', plank = '', boat = '', boards = '';
        each((r, c, k) => {
            if (!['bridge', 'strait', 'pontoon', 'blown', 'crossing'].includes(k)) return;
            const x = c * CELL, y = r * CELL;
            // The river runs north–south when its neighbours above or below are water; the way over lies across it.
            const ns = WET.has(cls(r - 1, c)) || WET.has(cls(r + 1, c));
            const across = (a, b) => (ns ? `M${x + a} ${y + b}` : `M${x + b} ${y + a}`);
            const line = (len) => (ns ? `h${len}` : `v${len}`);
            const tick = (len) => (ns ? `v${len}` : `h${len}`);
            if (k === 'crossing') {
                deck += across(2, 24) + line(44);
                boat += ns ? `M${x + 16} ${y + 19}h14l-3 6h-8z` : `M${x + 19} ${y + 16}v14l6 -3v-8z`;
            } else if (k === 'blown') {
                deck += across(0, 19) + line(15) + across(33, 19) + line(15) + across(0, 29) + line(15) + across(33, 29) + line(15);
                plank += across(15, 19) + (ns ? 'l5 8' : 'l8 5') + across(33, 29) + (ns ? 'l-5 -8' : 'l-8 -5');
            } else {
                boards += ns ? `M${x} ${y + 18}h${CELL}v12h${-CELL}z` : `M${x + 18} ${y}v${CELL}h12v${-CELL}z`;
                deck += across(0, 18) + line(CELL) + across(0, 30) + line(CELL);
                for (let o = 3; o < CELL; o += 6) plank += across(o, 18) + tick(12);
                if (k === 'pontoon') for (const o of [10, 24, 38]) boat += ns ? `M${x + o - 4} ${y + 13}h8v22h-8z` : `M${x + 13} ${y + o - 4}h22v8h-22z`;
            }
        });
        add(boat, 'cw-g-boat'); add(boards, 'cw-g-boards'); add(plank, 'cw-g-plank'); add(deck, 'cw-g-deck');

        // ── The grid: a small cross where four squares meet, no lines ──
        let grid = '';
        for (let r = 1; r < rows; r++) for (let c = 1; c < cols; c++) grid += `M${c * CELL - 3} ${r * CELL}h6M${c * CELL} ${r * CELL - 3}v6`;
        add(grid, 'cw-g-grid');
        return g;
    }

    root.WarGround = { paint, WET };
})(window);
