'use strict';

// The strategic map's terrain (services/war-map.js puts it into the basemap, over the land and
// under the waters, history's areas and the railways): the forest belt as a faint green with
// sparse trees, the great ranges as rows of small peaks, the Pripet marshes as tufts. Drawn by
// hand at the map's scale from the plain geography of eastern Europe ([lat, lng]); nothing in
// the rules reads it. Every shape carries its paint as attributes, so a kept older version of
// the game (services/war-frozen.js), whose stylesheet knows none of this, draws it the same.

// The forest belt's southern edge, west to east: south of it lie the forest-steppe and the steppe.
const FOREST_EDGE = [[50.5, 5], [50.5, 12], [50.8, 18], [50.3, 22.5], [50.2, 26], [50.6, 30.5], [52.2, 33.5], [53.5, 36], [54.2, 38.5], [54.7, 41],
    [55.4, 43.5], [55.6, 47], [55.2, 50], [54.9, 53.5], [54.6, 56.5], [55.2, 60], [56, 66], [56, 80]];
const FOREST = [...FOREST_EDGE, [74, 80], [74, 5]];

const RANGES = [
    [[67.5, 65.5], [65, 60], [62, 59.3], [59, 59.2], [56.5, 59.5], [54, 58.3], [52, 58]],                       // the Urals
    [[44.7, 37.6], [43.9, 40.2], [43.3, 42.5], [42.8, 44.3], [42.2, 46], [41.2, 48]],                          // the Greater Caucasus
    [[49.4, 19.2], [49.3, 21.5], [48.7, 23.3], [47.9, 24.6], [46.8, 25.6], [45.7, 26.3], [45.4, 25.2], [45.4, 23.5], [45.2, 22.4]],   // the Carpathians
    [[44.45, 33.7], [44.7, 34.4], [44.95, 35.2]],                                                              // the Crimean mountains
    [[47.2, 10.5], [47.2, 13], [47.5, 15.3]],                                                                  // the eastern Alps
    [[43.2, 22.7], [42.75, 24.5], [42.8, 26.8]],                                                               // the Balkan range
    [[45.5, 14.8], [44.2, 16.6], [43, 18.5]],                                                                  // the Dinaric Alps
    [[68, 18], [65, 14], [62, 12.5]],                                                                          // the Scandinavian mountains
];

const MARSHES = [
    [[52.6, 24.3], [52.9, 27], [52.7, 29.8], [51.9, 30.3], [51.4, 28.5], [51.3, 25.5], [51.8, 24.2]],          // the Pripet marshes
];

// A fixed scatter: the same map every time.
const noise = (i, j, k) => {
    let h = (i * 374761393 + j * 668265263 + k * 2147483647) | 0;
    h = (h ^ (h >>> 13)) * 1274126177 | 0;
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};
const inside = (x, y, poly) => {
    let hit = false;
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
        const [xi, yi] = poly[i], [xj, yj] = poly[j];
        if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) hit = !hit;
    }
    return hit;
};
const f = v => v.toFixed(1);

// project(lat, lng) → [x, y]; clipId, if given, is the land's clip path.
function terrainSvg(project, width, height, clipId) {
    const xy = pts => pts.map(([lat, lng]) => project(lat, lng));
    const forest = xy(FOREST), marshes = MARSHES.map(xy), ranges = RANGES.map(xy);
    const onMap = (x, y) => x > -8 && x < width + 8 && y > -8 && y < height + 8;
    const parts = [];
    parts.push(`<polygon points="${forest.map(p => `${f(p[0])},${f(p[1])}`).join(' ')}" fill="#4f7a3a" fill-opacity=".1" stroke="none"/>`);
    // Peaks along each range, two staggered rows, each with its shaded side.
    const peaks = [];
    for (const [r, line] of ranges.entries()) {
        for (let i = 1; i < line.length; i++) {
            const [x0, y0] = line[i - 1], [x1, y1] = line[i];
            const len = Math.hypot(x1 - x0, y1 - y0), n = Math.max(1, Math.round(len / 11));
            const nx = -(y1 - y0) / (len || 1), ny = (x1 - x0) / (len || 1);
            for (let k = 0; k < n; k++) {
                const t = (k + .5) / n, off = (k % 2 ? 4 : -3) + (noise(r, i, k) - .5) * 3;
                peaks.push([x0 + (x1 - x0) * t + nx * off, y0 + (y1 - y0) * t + ny * off, 4.2 + noise(k, r, i) * 2.2]);
            }
        }
    }
    const near = (x, y, d) => peaks.some(p => Math.hypot(p[0] - x, p[1] - y) < d);
    // Sparse trees over the forest belt, off the marshes and the ranges.
    const trees = [];
    const STEP = 27;
    for (let i = 0; i * STEP < width + STEP; i++) {
        for (let j = 0; j * STEP < height + STEP; j++) {
            const x = i * STEP + noise(i, j, 1) * STEP * .8, y = j * STEP + noise(i, j, 2) * STEP * .8;
            if (!inside(x, y, forest) || marshes.some(m => inside(x, y, m)) || near(x, y, 12)) continue;
            const s = 2.6 + noise(i, j, 3) * 1.2;
            trees.push(`M${f(x)} ${f(y - s * 1.6)}l${f(s)} ${f(s * 1.9)}h${f(-s * 2)}z`);
        }
    }
    if (trees.length) parts.push(`<path d="${trees.join('')}" fill="#3f6a34" fill-opacity=".3" stroke="none"/>`);
    // Marsh tufts.
    const tufts = [];
    for (const [m, poly] of marshes.entries()) {
        const xs = poly.map(p => p[0]), ys = poly.map(p => p[1]);
        for (let x = Math.min(...xs); x < Math.max(...xs); x += 11) {
            for (let y = Math.min(...ys); y < Math.max(...ys); y += 8) {
                const px = x + noise(Math.round(x), Math.round(y), m + 5) * 7, py = y + noise(Math.round(y), Math.round(x), m + 9) * 5;
                if (inside(px, py, poly) && onMap(px, py)) tufts.push(`M${f(px - 3.5)} ${f(py)}h7M${f(px - 1.8)} ${f(py - 2.4)}h3.6`);
            }
        }
    }
    if (tufts.length) parts.push(`<path d="${tufts.join('')}" fill="none" stroke="#3d6f78" stroke-opacity=".55" stroke-width=".9" stroke-linecap="round"/>`);
    const shade = [], ridge = [];
    for (const [x, y, s] of peaks.filter(p => onMap(p[0], p[1]))) {
        shade.push(`M${f(x)} ${f(y - s)}l${f(s * .95)} ${f(s * 1.5)}h${f(-s * .95)}z`);
        ridge.push(`M${f(x - s * .95)} ${f(y + s * .5)}l${f(s * .95)} ${f(-s * 1.5)}l${f(s * .95)} ${f(s * 1.5)}`);
    }
    if (ridge.length) {
        parts.push(`<path d="${shade.join('')}" fill="#6b5536" fill-opacity=".32" stroke="none"/>`);
        parts.push(`<path d="${ridge.join('')}" fill="none" stroke="#5c4930" stroke-opacity=".6" stroke-width=".9" stroke-linejoin="round" stroke-linecap="round"/>`);
    }
    return `<g class="cw-terrain" aria-hidden="true"${clipId ? ` clip-path="url(#${clipId})"` : ''}>${parts.join('')}</g>`;
}

module.exports = { terrainSvg };
