// Server-side SVG renderer for the historical-event location map.
//
// Deliberately a coastline-only map: modern national borders under a 1917
// event would be an anachronism, so the base layer is Natural Earth land
// (baked by scripts/bake-event-basemap.js) and nothing else. The frame is
// fitted to the event's markers with padding, so a city-scale event shows its
// region and a continent-scale war shows the continent; a small world inset
// locates the frame on the globe. All colors come from CSS classes
// (commulingo.css) so the map follows the site theme.
const { localize } = require('./localize');

const BASEMAP = require('./event-basemap.json');
// Named rivers: drawn in water colour and labelled, because a campaign is
// told by its rivers. They are the data document `event-rivers`
// (scripts/bake-event-rivers.js bakes it), so a river added for an article
// shows without a deploy.
const { getDataDocument } = require('./data-documents');

const WIDTH = 720;
const MIN_HEIGHT = 300;
const MAX_HEIGHT = 460;
const PAD_FACTOR = 1.6;     // frame span = marker span × this (≥30% air each side)
const MIN_LAT_SPAN = 7;     // one city marker still gets a regional frame
const MIN_LON_SPAN = 10;
const LOW_RES_LON_SPAN = 100;  // wider frames use the 110m rings
// Zooming out widens the view past the fitted frame, for readers who need
// the surrounding geography: the map is drawn over a surround this many
// times the frame's span, and at least this many degrees of longitude.
const SURROUND_FACTOR = 3;
const SURROUND_MIN_LON_SPAN = 90;
const INSET_W = 126;
const INSET_LAT_TOP = 84;   // world inset crops the empty polar bands
const INSET_LAT_BOTTOM = -60;
// A badge farther than this from its marker (the resting offset is ~16px)
// gets a leader line back to it.
const LEADER_MIN_PX = 22;

function esc(value) {
    return String(value == null ? '' : value)
        .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');
}

// Rings as point arrays with precomputed bboxes, unpacked once per process.
let unpacked = null;
function rings(level) {
    if (!unpacked) {
        const unpack = flats => flats.map(flat => {
            const pts = [];
            let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
            for (let i = 0; i < flat.length; i += 2) {
                const x = flat[i];
                const y = flat[i + 1];
                pts.push([x, y]);
                if (x < minX) minX = x;
                if (x > maxX) maxX = x;
                if (y < minY) minY = y;
                if (y > maxY) maxY = y;
            }
            return { pts, minX, maxX, minY, maxY };
        });
        unpacked = {
            low: unpack(BASEMAP.low), high: unpack(BASEMAP.high),
            rivers: unpack(BASEMAP.rivers || []), lakes: unpack(BASEMAP.lakes || []),
        };
    }
    return unpacked[level];
}

// Sutherland–Hodgman against an axis-aligned rect (convex, so the clipped
// output is the exact intersection). Points are [lng, lat].
function clipRing(pts, x0, x1, y0, y1) {
    const edges = [
        p => p[0] >= x0, p => p[0] <= x1,
        p => p[1] >= y0, p => p[1] <= y1,
    ];
    const cross = [
        (a, b) => [x0, a[1] + (b[1] - a[1]) * (x0 - a[0]) / (b[0] - a[0])],
        (a, b) => [x1, a[1] + (b[1] - a[1]) * (x1 - a[0]) / (b[0] - a[0])],
        (a, b) => [a[0] + (b[0] - a[0]) * (y0 - a[1]) / (b[1] - a[1]), y0],
        (a, b) => [a[0] + (b[0] - a[0]) * (y1 - a[1]) / (b[1] - a[1]), y1],
    ];
    let output = pts;
    for (let e = 0; e < 4 && output.length; e++) {
        const input = output;
        output = [];
        let prev = input[input.length - 1];
        let prevIn = edges[e](prev);
        for (const point of input) {
            const curIn = edges[e](point);
            if (curIn !== prevIn) output.push(cross[e](prev, point));
            if (curIn) output.push(point);
            prev = point;
            prevIn = curIn;
        }
    }
    return output;
}

// Land inside the frame as one evenodd path (lake rings punch their holes).
// Frames can extend past 180° for dateline-spanning events (the Pacific War),
// so every ring is also tried shifted a world-width to either side.
function landPath(level, frame, project) {
    const parts = [];
    for (const ring of rings(level)) {
        for (const shift of [-360, 0, 360]) {
            if (ring.minX + shift > frame.x1 || ring.maxX + shift < frame.x0) continue;
            if (ring.minY > frame.y1 || ring.maxY < frame.y0) continue;
            const pts = shift === 0 ? ring.pts : ring.pts.map(p => [p[0] + shift, p[1]]);
            const clipped = clipRing(pts, frame.x0, frame.x1, frame.y0, frame.y1);
            if (clipped.length < 3) continue;
            const coords = clipped.map(p => {
                const [x, y] = project(p[0], p[1]);
                return `${x.toFixed(1)} ${y.toFixed(1)}`;
            });
            parts.push(`M${coords.join('L')}Z`);
        }
    }
    return parts.join('');
}

// Liang–Barsky: the part of segment a→b inside the rect, or null.
function clipSegment(a, b, x0, x1, y0, y1) {
    let t0 = 0;
    let t1 = 1;
    const dx = b[0] - a[0];
    const dy = b[1] - a[1];
    const p = [-dx, dx, -dy, dy];
    const q = [a[0] - x0, x1 - a[0], a[1] - y0, y1 - a[1]];
    for (let i = 0; i < 4; i++) {
        if (p[i] === 0) {
            if (q[i] < 0) return null;
            continue;
        }
        const r = q[i] / p[i];
        if (p[i] < 0) {
            if (r > t1) return null;
            if (r > t0) t0 = r;
        } else {
            if (r < t0) return null;
            if (r < t1) t1 = r;
        }
    }
    return [[a[0] + t0 * dx, a[1] + t0 * dy], [a[0] + t1 * dx, a[1] + t1 * dy]];
}

// Rivers and lakes, drawn only on regional frames — a campaign's geography
// (the Volga at Stalingrad, Ladoga at Leningrad) is often the point of the
// map, but at world scale they are noise. Returns '' at low res.
function waterLayers(level, frame, project) {
    if (level !== 'high') return '';
    const parts = [];
    const lakeCoords = [];
    for (const ring of rings('lakes')) {
        if (ring.minX > frame.x1 || ring.maxX < frame.x0) continue;
        if (ring.minY > frame.y1 || ring.maxY < frame.y0) continue;
        const clipped = clipRing(ring.pts, frame.x0, frame.x1, frame.y0, frame.y1);
        if (clipped.length < 3) continue;
        lakeCoords.push('M' + clipped.map(p => {
            const [x, y] = project(p[0], p[1]);
            return `${x.toFixed(1)} ${y.toFixed(1)}`;
        }).join('L') + 'Z');
    }
    if (lakeCoords.length) parts.push(`<path class="emap-lake" d="${lakeCoords.join('')}"/>`);
    const riverCoords = [];
    for (const river of rings('rivers')) {
        if (river.minX > frame.x1 || river.maxX < frame.x0) continue;
        if (river.minY > frame.y1 || river.maxY < frame.y0) continue;
        let pen = null;
        let d = '';
        for (let i = 0; i < river.pts.length - 1; i++) {
            const seg = clipSegment(river.pts[i], river.pts[i + 1], frame.x0, frame.x1, frame.y0, frame.y1);
            if (!seg) { pen = null; continue; }
            const [ax, ay] = project(seg[0][0], seg[0][1]);
            const [bx, by] = project(seg[1][0], seg[1][1]);
            if (!pen || Math.abs(pen[0] - ax) > 0.2 || Math.abs(pen[1] - ay) > 0.2) {
                d += `M${ax.toFixed(1)} ${ay.toFixed(1)}`;
            }
            d += `L${bx.toFixed(1)} ${by.toFixed(1)}`;
            pen = [bx, by];
        }
        if (d) riverCoords.push(d);
    }
    if (riverCoords.length) parts.push(`<path class="emap-river" d="${riverCoords.join('')}"/>`);
    return parts.join('');
}

// The rivers the event's own text names, inside a frame: their lines as one
// path, and a name for each that runs far enough through the frame, set at
// the middle of its longest stretch there (with two fallbacks along it for a
// caller that finds the middle taken). `mentions` is the event's text in any
// language (the Korean name with 강 decides, so "Don" or "San" in English
// prose cannot bring a river in); a river the text never names is left to the
// thin unnamed base-map lines. minLength is in frame pixels.
let riverBoxes = null;
let riverSource = null;     // the document the boxes were made from
function namedRivers(frame, project, lang, minLength = 70, mentions = '') {
    if (!mentions) return { path: '', labels: [] };
    const source = (getDataDocument('event-rivers') || {}).rivers || [];
    if (source !== riverSource) {
        riverSource = source;
        riverBoxes = source.map(river => {
            let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
            const lines = river.lines.map(flat => {
                const pts = [];
                for (let i = 0; i < flat.length; i += 2) {
                    pts.push([flat[i], flat[i + 1]]);
                    minX = Math.min(minX, flat[i]); maxX = Math.max(maxX, flat[i]);
                    minY = Math.min(minY, flat[i + 1]); maxY = Math.max(maxY, flat[i + 1]);
                }
                return pts;
            });
            return { river, lines, minX, maxX, minY, maxY };
        });
    }
    let d = '';
    const labels = [];
    for (const { river, lines, minX, maxX, minY, maxY } of riverBoxes) {
        if (!mentions.includes(river.ko) && !mentions.includes(`${river.ko.slice(0, -1)} 강`)) continue;
        if (minX > frame.x1 || maxX < frame.x0 || minY > frame.y1 || maxY < frame.y0) continue;
        let best = null; // the longest unbroken stretch inside the frame
        let total = 0;
        for (const pts of lines) {
            let run = null;
            const close = () => {
                if (run && (!best || run.length > best.length)) best = run;
                run = null;
            };
            for (let i = 0; i < pts.length - 1; i++) {
                const seg = clipSegment(pts[i], pts[i + 1], frame.x0, frame.x1, frame.y0, frame.y1);
                if (!seg) { close(); continue; }
                const a = project(seg[0][0], seg[0][1]);
                const b = project(seg[1][0], seg[1][1]);
                if (!run || Math.hypot(run.end[0] - a[0], run.end[1] - a[1]) > 0.5) {
                    close();
                    run = { points: [a], length: 0, end: a };
                    d += `M${a[0].toFixed(1)} ${a[1].toFixed(1)}`;
                }
                d += `L${b[0].toFixed(1)} ${b[1].toFixed(1)}`;
                const step = Math.hypot(b[0] - a[0], b[1] - a[1]);
                run.length += step;
                total += step;
                run.points.push(b);
                run.end = b;
            }
            close();
        }
        const text = localize({ ko: river.ko, en: river.en }, lang);
        if (!best || total < minLength || !text) continue;
        const at = share => {
            let left = best.length * share;
            for (let i = 1; i < best.points.length; i++) {
                const a = best.points[i - 1], b = best.points[i];
                const step = Math.hypot(b[0] - a[0], b[1] - a[1]);
                if (left <= step) return [a[0] + (b[0] - a[0]) * (left / (step || 1)), a[1] + (b[1] - a[1]) * (left / (step || 1))];
                left -= step;
            }
            return best.points[best.points.length - 1];
        };
        labels.push({ text, spots: [at(0.5), at(0.28), at(0.72)] });
    }
    return { path: d ? `<path class="emap-river is-named" d="${d}"/>` : '', labels };
}

function graticuleStep(lonSpan) {
    if (lonSpan >= 100) return 30;
    if (lonSpan >= 40) return 10;
    if (lonSpan >= 16) return 5;
    return 2;
}

// Fit a frame around the markers: pad, honor minimum spans, then trade span
// for aspect so the height stays in a pleasant band at a fixed width.
function fitFrame(markers) {
    let lons = markers.map(m => m.lng);
    if (Math.max(...lons) - Math.min(...lons) > 180) {
        lons = lons.map(lng => (lng < 0 ? lng + 360 : lng));
    }
    const lats = markers.map(m => m.lat);
    const midLon = (Math.min(...lons) + Math.max(...lons)) / 2;
    let midLat = (Math.min(...lats) + Math.max(...lats)) / 2;
    let lonSpan = Math.max((Math.max(...lons) - Math.min(...lons)) * PAD_FACTOR, MIN_LON_SPAN);
    let latSpan = Math.max((Math.max(...lats) - Math.min(...lats)) * PAD_FACTOR, MIN_LAT_SPAN);
    const kx = Math.max(0.2, Math.cos(midLat * Math.PI / 180));

    let height = WIDTH * latSpan / (lonSpan * kx);
    if (height < MIN_HEIGHT) {
        latSpan = MIN_HEIGHT * lonSpan * kx / WIDTH;
        height = MIN_HEIGHT;
    } else if (height > MAX_HEIGHT) {
        lonSpan = WIDTH * latSpan / (MAX_HEIGHT * kx);
        height = MAX_HEIGHT;
    }
    if (lonSpan > 360) lonSpan = 360;

    // Keep the frame on the map vertically (its lon seam is handled by the
    // shifted-ring pass instead).
    let y0 = midLat - latSpan / 2;
    let y1 = midLat + latSpan / 2;
    if (y1 > 88) { y0 -= y1 - 88; y1 = 88; }
    if (y0 < -88) { y1 += -88 - y0; y0 = -88; }

    return {
        x0: midLon - lonSpan / 2, x1: midLon + lonSpan / 2,
        y0, y1, lonSpan, latSpan: y1 - y0, kx,
        width: WIDTH, height: Math.round(height),
        lonShifted: lons.some((lng, i) => lng !== markers[i].lng),
    };
}

// A frame the event-control document fixes ({south, north, west, east}):
// a city map (the Paris Commune) that the fitted frame's regional minimum
// would shrink to a dot. The box is kept whole and widened to the height band.
function fixedFrame(box) {
    if (!box || ![box.south, box.north, box.west, box.east].every(Number.isFinite)) return null;
    if (!(box.north > box.south && box.east > box.west)) return null;
    const midLon = (box.west + box.east) / 2, midLat = (box.south + box.north) / 2;
    let lonSpan = box.east - box.west, latSpan = box.north - box.south;
    const kx = Math.max(0.2, Math.cos(midLat * Math.PI / 180));
    let height = WIDTH * latSpan / (lonSpan * kx);
    if (height < MIN_HEIGHT) { latSpan = MIN_HEIGHT * lonSpan * kx / WIDTH; height = MIN_HEIGHT; }
    else if (height > MAX_HEIGHT) { lonSpan = WIDTH * latSpan / (MAX_HEIGHT * kx); height = MAX_HEIGHT; }
    const y0 = midLat - latSpan / 2, y1 = midLat + latSpan / 2;
    return {
        x0: midLon - lonSpan / 2, x1: midLon + lonSpan / 2,
        y0, y1, lonSpan, latSpan, kx,
        width: WIDTH, height: Math.round(height), lonShifted: false, fixed: true,
    };
}

// The surround the zoomed-out view may show: the frame's aspect, widened
// around its centre, kept on the map vertically. In frame pixels, so the
// frame itself stays at 0 0 width height.
function surroundOf(frame) {
    // A fixed (city) frame zooms out to its own surroundings, not a continent.
    let lonSpan = Math.min(360, frame.fixed ? frame.lonSpan * SURROUND_FACTOR
        : Math.max(frame.lonSpan * SURROUND_FACTOR, SURROUND_MIN_LON_SPAN));
    let latSpan = lonSpan * frame.latSpan / frame.lonSpan;
    if (latSpan > 170) {
        lonSpan *= 170 / latSpan;
        latSpan = 170;
    }
    if (lonSpan <= frame.lonSpan) return null;
    const midLon = (frame.x0 + frame.x1) / 2;
    let y1 = (frame.y0 + frame.y1) / 2 + latSpan / 2;
    if (y1 > 85) y1 = 85;
    if (y1 - latSpan < -85) y1 = -85 + latSpan;
    const x0 = midLon - lonSpan / 2;
    const px = frame.width / frame.lonSpan;
    const py = frame.height / frame.latSpan;
    return {
        x0, x1: x0 + lonSpan, y0: y1 - latSpan, y1,
        box: [(x0 - frame.x0) * px, (frame.y1 - y1) * py, lonSpan * px, latSpan * py],
    };
}

// The world inset's box, top-right: the labels and badges keep clear of it.
function insetRect() {
    const h = Math.round(INSET_W * (INSET_LAT_TOP - INSET_LAT_BOTTOM) / 360);
    return { x0: WIDTH - INSET_W - 10, x1: WIDTH - 10, y0: 10, y1: 10 + h };
}

function renderInset(frame) {
    const w = INSET_W;
    const h = Math.round(w * (INSET_LAT_TOP - INSET_LAT_BOTTOM) / 360);
    const px = lng => (lng + 180) / 360 * w;
    const py = lat => (INSET_LAT_TOP - lat) / (INSET_LAT_TOP - INSET_LAT_BOTTOM) * h;
    const parts = [];
    const x = WIDTH - w - 10;
    const y = 10;
    parts.push(`<g class="emap-inset" transform="translate(${x} ${y})">`);
    parts.push(`<rect class="emap-inset-sea" x="0" y="0" width="${w}" height="${h}"/>`);
    const coords = [];
    for (const ring of rings('low')) {
        // Every second point is plenty at ~0.35 px per degree.
        const step = ring.pts.length > 60 ? 2 : 1;
        const pts = [];
        for (let i = 0; i < ring.pts.length; i += step) {
            pts.push(`${px(ring.pts[i][0]).toFixed(1)} ${py(ring.pts[i][1]).toFixed(1)}`);
        }
        if (pts.length >= 3) coords.push(`M${pts.join('L')}Z`);
    }
    parts.push(`<path class="emap-inset-land" fill-rule="evenodd" d="${coords.join('')}"/>`);
    // The frame rectangle, wrapped into [-180, 180]; a dateline-spanning frame
    // becomes two slices.
    const fy = Math.max(0, py(frame.y1));
    const fh = Math.max(2, Math.min(h, py(frame.y0)) - fy);
    const spans = [];
    let a = frame.x0;
    let b = frame.x1;
    while (a > 180) { a -= 360; b -= 360; }
    if (b > 180) {
        spans.push([a, 180], [-180, b - 360]);
    } else {
        spans.push([a, b]);
    }
    for (const [s0, s1] of spans) {
        const fx = px(Math.max(-180, s0));
        const fw = Math.max(2, px(Math.min(180, s1)) - fx);
        parts.push(`<rect class="emap-inset-frame" x="${fx.toFixed(1)}" y="${fy.toFixed(1)}" width="${fw.toFixed(1)}" height="${fh.toFixed(1)}"/>`);
    }
    parts.push(`<rect class="emap-inset-border" x="0.5" y="0.5" width="${w - 1}" height="${h - 1}"/>`);
    parts.push('</g>');
    return parts.join('');
}

// ── Territorial control ──
// Optional per-event phases from event-control.js: the base side's colour
// over the whole region, then each phase's other sides as even-odd paths,
// one <g> per phase. The areas run out to sea (see bake-event-control.js),
// so the layer is clipped to the land path drawn above it. Only the first
// phase is shown without JavaScript; commulingo-event-map.js switches them.
function controlRingsPath(rings, frame, project) {
    const parts = [];
    for (const flat of rings) {
        const pts = [];
        let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
        for (let i = 0; i < flat.length; i += 2) {
            pts.push([flat[i], flat[i + 1]]);
            minX = Math.min(minX, flat[i]); maxX = Math.max(maxX, flat[i]);
            minY = Math.min(minY, flat[i + 1]); maxY = Math.max(maxY, flat[i + 1]);
        }
        if (minX > frame.x1 || maxX < frame.x0 || minY > frame.y1 || maxY < frame.y0) continue;
        // A margin keeps the clipped edge off the frame border.
        const clipped = clipRing(pts, frame.x0 - 1, frame.x1 + 1, frame.y0 - 1, frame.y1 + 1);
        if (clipped.length < 3) continue;
        parts.push('M' + clipped.map(p => {
            const [x, y] = project(p[0], p[1]);
            return `${x.toFixed(1)} ${y.toFixed(1)}`;
        }).join('L') + 'Z');
    }
    return parts.join('');
}

// The areas are built once, as <defs>, and drawn by layer(clipId) under
// the land clip. A phase's spots (a holdout city, the lagoon of Venice:
// areas a few pixels across, mostly water or under their marker once
// clipped) are drawn again as discs of fixed size, above the water.
const SPOT_RADIUS = 12;  // map units: clears the marker dot and its ring

function renderControlLayer(control, bounds, project, idBase) {
    // Sides are coloured by tone (blue, red, amber, purple, gray, green,
    // black), not by
    // id, so every event reuses the same few map colours.
    const tones = new Map((control.sides || []).map(side => [side.id, side.tone || 'gray']));
    const tone = id => esc(tones.get(id) || 'gray');
    const defs = [];
    const uses = [];
    const base = controlRingsPath(control.region || [], bounds, project);
    if (base) {
        defs.push(`<path id="${idBase}-base" fill-rule="evenodd" d="${base}"/>`);
        uses.push(`<use href="#${idBase}-base" class="emap-ctl is-${tone(control.base)}"/>`);
    }
    // A drawn side first knocks the base colour out (a land-coloured copy),
    // or its translucent tone would mix with the base's into a third colour.
    // The outline lives once in <defs>; both copies are <use>s of it.
    // Overlay sides (risings behind a front) are hatched over whoever holds
    // the ground, without knocking it out: one stripe pattern per tone.
    const hatches = new Set();
    const spots = [];
    control.phases.forEach((phase, i) => {
        const open = `<g class="emap-phase${i === 0 ? ' is-current' : ''}" data-phase="${i}">`;
        uses.push(open);
        const phaseSpots = [];
        for (const [side, rings] of Object.entries(phase.areas || {})) {
            const d = controlRingsPath(rings, bounds, project);
            if (!d) continue;
            const id = `${idBase}-${i}-${esc(side)}`;
            defs.push(`<path id="${id}" fill-rule="evenodd" d="${d}"/>`);
            uses.push(`<use href="#${id}" class="emap-ctl-knock"/><use href="#${id}" class="emap-ctl is-${tone(side)} is-drawn"/>`);
        }
        for (const [side, rings] of Object.entries(phase.overlays || {})) {
            const d = controlRingsPath(rings, bounds, project);
            if (!d) continue;
            const id = `${idBase}-${i}-${esc(side)}`;
            hatches.add(tone(side));
            defs.push(`<path id="${id}" fill-rule="evenodd" d="${d}"/>`);
            uses.push(`<use href="#${id}" class="emap-ctl-hatch is-${tone(side)}" fill="url(#${idBase}-hatch-${tone(side)})"/>`);
        }
        for (const [side, points] of Object.entries(phase.spots || {})) {
            for (const [lon, lat] of points) {
                const lng = lon < bounds.x0 ? lon + 360 : lon;  // a frame across the antimeridian
                if (lng < bounds.x0 || lng > bounds.x1 || lat < bounds.y0 || lat > bounds.y1) continue;
                const [x, y] = project(lng, lat);
                phaseSpots.push(`<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${SPOT_RADIUS}" class="emap-ctl is-${tone(side)} is-drawn is-spot"/>`);
            }
        }
        uses.push('</g>');
        if (phaseSpots.length) spots.push(open, ...phaseSpots, '</g>');
    });
    for (const t of hatches) {
        defs.push(`<pattern id="${idBase}-hatch-${t}" patternUnits="userSpaceOnUse" width="5" height="5" patternTransform="rotate(45)">`
            + `<line x1="0" y1="0" x2="0" y2="5" class="emap-hatch-line is-${t}"/></pattern>`);
    }
    return {
        defs: `<defs>${defs.join('')}</defs>`,
        layer: clipId => `<g class="emap-control" clip-path="url(#${clipId})">${uses.join('')}</g>`,
        spots: spots.length ? `<g class="emap-control">${spots.join('')}</g>` : '',
    };
}

// ── Timeline campaign map ──
// Timeline entries may carry an optional geo field (inline, so reordering the
// timeline can never orphan it):
//   { "kind": "point", "lat": 48.71, "lng": 44.51 }
//   { "kind": "arrow", "points": [[49.6,42.7],[48.7,43.5]], "variant": "red",
//     "actor": { "ko": "붉은 군대", "en": "Red Army" } }
// point = a static event (uprising, conference, surrender) → marker;
// arrow = movement (advance, retreat, evacuation) → curved polyline with an
// arrowhead. variant picks the side: 'red' (Red Army and allies) or 'axis'
// (their opponents); anything else falls back to the neutral stroke. actor
// names the force doing the moving (독일 제6군, 조선인민군) — arrows only.
// The distinct actors become an always-visible legend in the map's bottom-
// left corner (stroke sample + name), and the actor is prefixed to the
// highlight-only place label, so a reader can tell WHOSE advance an arrow
// is without decoding the color convention. Entries
// with geo are numbered ①②…-style in timeline order, and the same number
// appears on the map badge and on the timeline row — the pairing works with
// no JS; commulingo-event-map.js only adds hover/tap highlighting on top.
// Give geo only when it adds spatial information: two timeline beats at the
// same spot should carry ONE geo between them, or their badges overlap.

function validGeo(geo) {
    if (!geo || typeof geo !== 'object') return false;
    if (geo.kind === 'point') {
        return Number.isFinite(geo.lat) && Number.isFinite(geo.lng)
            && Math.abs(geo.lat) <= 85 && Math.abs(geo.lng) <= 180;
    }
    if (geo.kind === 'arrow') {
        return Array.isArray(geo.points) && geo.points.length >= 2
            && geo.points.every(p => Array.isArray(p)
                && Number.isFinite(p[0]) && Number.isFinite(p[1])
                && Math.abs(p[0]) <= 85 && Math.abs(p[1]) <= 180);
    }
    return false;
}

// The numbered geo entries of a timeline, in timeline order. Exported so the
// route can stamp the same numbers onto the timeline rows — one source for
// the numbering, so map and list can never disagree.
function timelineGeos(timeline) {
    const geos = [];
    (Array.isArray(timeline) ? timeline : []).forEach((item, index) => {
        if (item && validGeo(item.geo)) geos.push({ index, num: geos.length + 1, geo: item.geo });
    });
    return geos;
}

// A city-scale event — every marker and timeline point inside one city,
// CITY_SPAN degrees across — cannot show its sites on this basemap: it has
// no streets and the frame never narrows to a city, so the numbers would
// only pile up round one dot. Its map shows the city alone; the timeline
// rows name their sites in words instead (event-presentation.js).
const CITY_SPAN = 0.3;

function isCityScale(locations, timeline) {
    const geos = timelineGeos(timeline);
    if (!geos.length) return false;
    const points = (Array.isArray(locations) ? locations : [])
        .filter(loc => loc && loc.kind !== 'geo' && Number.isFinite(loc.lat) && Number.isFinite(loc.lng))
        .map(loc => [loc.lat, loc.lng])
        .concat(geos.flatMap(({ geo }) => (geo.kind === 'point' ? [[geo.lat, geo.lng]] : geo.points)));
    const lats = points.map(p => p[0]);
    const lngs = points.map(p => p[1]);
    const k = Math.cos((Math.min(...lats) + Math.max(...lats)) / 2 * Math.PI / 180);
    return Math.max(...lats) - Math.min(...lats) <= CITY_SPAN
        && (Math.max(...lngs) - Math.min(...lngs)) * k <= CITY_SPAN;
}

// The geometry the map numbers: none for a city-scale event. The page
// numbers its rows from this too, so map and list never disagree.
function numberedGeos(locations, timeline) {
    return isCityScale(locations, timeline) ? [] : timelineGeos(timeline);
}

const ARROW_VARIANTS = { red: 'red', axis: 'axis', blue: 'blue', purple: 'purple', amber: 'amber', green: 'green' };
// On the event map an arrow is a little larger than its legend sample.
const MAP_ARROW_SCALE = 1.3;

// A movement arrow is one filled shape, as on a campaign map: the route is
// smoothed through its waypoints, the shaft widens from the tail to the
// neck, and a solid head closes it. `planned` marks an intended move (an
// order, a proposal), drawn hollow and dashed by the stylesheet. Sizes are
// in frame pixels; a short route gets a proportionally smaller arrow.
function smoothRoute(pts) {
    if (pts.length < 3) return pts.map(([x, y]) => [x, y]);
    const out = [];
    for (let i = 0; i < pts.length - 1; i++) {
        const p0 = pts[Math.max(0, i - 1)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(pts.length - 1, i + 2)];
        for (let step = 0; step < 8; step++) {
            const t = step / 8;
            // Catmull-Rom through the curated waypoints.
            out.push([0, 1].map(k => 0.5 * ((2 * p1[k]) + (-p0[k] + p2[k]) * t
                + (2 * p0[k] - 5 * p1[k] + 4 * p2[k] - p3[k]) * t * t
                + (-p0[k] + 3 * p1[k] - 3 * p2[k] + p3[k]) * t * t * t)));
        }
    }
    out.push(pts[pts.length - 1].slice());
    return out;
}

function movementArrow(pts, variant, planned, scale = 1) {
    const route = smoothRoute(pts).filter((p, i, all) => i === 0 || Math.hypot(p[0] - all[i - 1][0], p[1] - all[i - 1][1]) > 1e-6);
    if (route.length < 2) return '';
    const dist = [0];
    for (let i = 1; i < route.length; i++) dist.push(dist[i - 1] + Math.hypot(route[i][0] - route[i - 1][0], route[i][1] - route[i - 1][1]));
    const length = dist[dist.length - 1];
    if (length < 0.01) return '';
    const headLength = Math.min(13 * scale, length * 0.45);
    const headHalf = headLength * 0.56;
    const neckHalf = headHalf * 0.42;
    const tailHalf = Math.max(0.5, headHalf * 0.14);
    const neckAt = length - headLength;
    // Point and unit direction at a distance along the route.
    const at = d => {
        let i = 1;
        while (i < route.length - 1 && dist[i] < d) i++;
        const span = dist[i] - dist[i - 1] || 1;
        const t = Math.min(1, Math.max(0, (d - dist[i - 1]) / span));
        const a = route[i - 1], b = route[i];
        return { x: a[0] + (b[0] - a[0]) * t, y: a[1] + (b[1] - a[1]) * t, ux: (b[0] - a[0]) / span, uy: (b[1] - a[1]) / span };
    };
    const left = [];
    const right = [];
    const steps = Math.max(2, Math.min(24, Math.round(neckAt / 6)));
    for (let i = 0; i <= steps; i++) {
        const d = neckAt * i / steps;
        const p = at(d);
        const half = tailHalf + (neckHalf - tailHalf) * (i / steps);
        left.push([p.x + p.uy * half, p.y - p.ux * half]);
        right.push([p.x - p.uy * half, p.y + p.ux * half]);
    }
    const neck = at(neckAt);
    const tip = route[route.length - 1];
    const outline = [...left,
        [neck.x + neck.uy * headHalf, neck.y - neck.ux * headHalf], tip,
        [neck.x - neck.uy * headHalf, neck.y + neck.ux * headHalf], ...right.reverse()];
    const d = 'M' + outline.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join('L') + 'Z';
    return `<path class="emap-arrow is-${variant}${planned ? ' is-planned' : ''}" d="${d}"/>`;
}

// The numbered geometry itself — arrows, point markers, ①②… badges and the
// highlight-only place names, layered onto the event map when the timeline
// carries geometry. avoid: label boxes the badges must slide clear of.
function renderGeometryLayer(geos, lang, frame, projectPt, avoid) {
    const parts = [];
    // Geometry first, then all badges on top. Badge anchors: the point itself,
    // or the arrow's midpoint; a collision pass pushes overlapping badges down.
    const badges = [];
    const legendRows = [];
    const legendSeen = new Map();
    for (const { num, geo } of geos) {
        const place = localize(geo.label, lang);
        if (geo.kind === 'point') {
            const [x, y] = projectPt([geo.lat, geo.lng]);
            parts.push(`<g class="emap-geo" data-geo-num="${num}">`
                + `<circle class="emap-marker" cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="5"/>`
                + '</g>');
            badges.push({ num, name: place, x: x + 11, y: y - 11, tx: x, ty: y });
        } else {
            const pts = geo.points.map(projectPt);
            const variant = ARROW_VARIANTS[geo.variant] || 'neutral';
            parts.push(`<g class="emap-geo" data-geo-num="${num}">`
                + movementArrow(pts, variant, false, MAP_ARROW_SCALE)
                + '</g>');
            const mid = pts.length === 2
                ? [(pts[0][0] + pts[1][0]) / 2, (pts[0][1] + pts[1][1]) / 2]
                : pts[Math.floor(pts.length / 2)];
            // The highlight label names the mover first: 「독일 제6군 · 칼라치」.
            const actor = localize(geo.actor, lang);
            const name = actor && place ? `${actor} · ${place}` : (actor || place);
            badges.push({ num, name, x: mid[0] + 12, y: mid[1] - 6, tx: mid[0], ty: mid[1] });
            if (actor) {
                const key = `${variant}|${actor}`;
                let row = legendSeen.get(key);
                if (!row) {
                    row = { variant, actor, nums: [] };
                    legendSeen.set(key, row);
                    legendRows.push(row);
                }
                row.nums.push(num);
            }
        }
    }
    // Actor legend, bottom-left (the inset owns the top-right): one row per
    // distinct force, its stroke sample drawn with the same classes as the
    // arrows so the mapping is literal. Sized for the enlarged mobile font;
    // the box joins the badge avoid-list so numbers never land under it.
    const legend = renderLegend(legendRows, frame);
    if (legend) avoid.push(legend.rect);
    // Place each number in the nearest free slot. Clamping a downward stack
    // collapsed dense city timelines onto the bottom edge; search in both
    // dimensions and reserve the mobile badge diameter plus a small gap.
    badges.sort((a, b) => a.y - b.y || a.x - b.x);
    const placed = [];
    for (const badge of badges) {
        const anchor = { x: badge.x, y: badge.y };
        const candidates = [anchor];
        // A fine grid, so a crowded anchor still finds a slot close by.
        for (let y = 14; y <= frame.height - 32; y += 7) {
            for (let x = 14; x <= frame.width - 14; x += 7) candidates.push({ x, y });
        }
        const free = p => p.x >= 14 && p.x <= frame.width - 14
            && p.y >= 14 && p.y <= frame.height - 32
            && !avoid.some(r => p.x > r.x0 - 14 && p.x < r.x1 + 14
                && p.y > r.y0 - 14 && p.y < r.y1 + 14)
            && !placed.some(p2 => Math.hypot(p.x - p2.x, p.y - p2.y) < 27);
        candidates.sort((a, b) => Math.hypot(a.x - anchor.x, a.y - anchor.y)
            - Math.hypot(b.x - anchor.x, b.y - anchor.y));
        const slot = candidates.find(free);
        if (slot) Object.assign(badge, slot);
        placed.push(badge);
    }
    // A badge pushed off its spot by a crowd (nine Paris sites, a world-scale
    // frame) would otherwise sit unexplained over another country: a thin
    // leader runs from the marker to the number. Drawn before the badges so
    // the circles cover its end; it carries data-geo-num to dim with them.
    for (const badge of badges) {
        const x = Math.min(frame.width - 12, Math.max(12, badge.x));
        const y = Math.min(frame.height - 12, Math.max(12, badge.y));
        const dist = Math.hypot(x - badge.tx, y - badge.ty);
        if (dist <= LEADER_MIN_PX) continue;
        const sx = badge.tx + (x - badge.tx) * 6 / dist;
        const sy = badge.ty + (y - badge.ty) * 6 / dist;
        parts.push(`<line class="emap-leader" data-geo-num="${badge.num}" x1="${sx.toFixed(1)}" y1="${sy.toFixed(1)}" x2="${x.toFixed(1)}" y2="${y.toFixed(1)}"/>`);
    }
    for (const badge of badges) {
        const x = Math.min(frame.width - 12, Math.max(12, badge.x));
        const y = Math.min(frame.height - 12, Math.max(12, badge.y));
        parts.push(`<g class="emap-badge" data-geo-num="${badge.num}">`
            + `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="9"/>`
            + `<text x="${x.toFixed(1)}" y="${(y + 3.5).toFixed(1)}" text-anchor="middle">${badge.num}</text>`
            + '</g>');
        // The place name for this beat (geo.label), revealed only while its
        // number is highlighted — everything else is dimmed then, so the name
        // can sit large under the badge without ever colliding when at rest.
        if (badge.name) {
            const labelWidth = Math.min(frame.width - 16, Array.from(badge.name)
                .reduce((w, ch) => w + (ch.charCodeAt(0) > 0x2e80 ? 17 : 9), 0));
            const nx = Math.min(frame.width - 8 - labelWidth / 2, Math.max(8 + labelWidth / 2, x));
            parts.push(`<text class="emap-geo-label" data-geo-num="${badge.num}" x="${nx.toFixed(1)}" y="${(y + 24).toFixed(1)}" text-anchor="middle">${esc(badge.name)}</text>`);
        }
    }
    return { parts, legend: legend ? legend.svg : '' };
}

// The actor legend box. Text width is estimated at the 14px mobile font size
// (full-width for CJK, roughly half for Latin), the larger of the two scales
// this SVG renders at, so the desktop box just carries a little extra air.
//
// Two forces on the same side share a stroke style (the side convention is
// the point of the variants), so the name alone cannot say which dashed
// arrow is whose: each row also carries its arrows' ①②… numbers, the same
// numbers the map badges wear. The mini-badges carry data-geo-num, so the
// page script gives them the full badge behavior for free — clicking one
// pins its arrow and scrolls to its timeline row.
function renderLegend(rows, frame) {
    if (!rows.length) return null;
    const textWidth = text => Array.from(text)
        .reduce((w, ch) => w + (ch.charCodeAt(0) > 0x2e80 ? 14 : 7.5), 0);
    const PAD = 9;
    const ROW_H = 19;
    const SAMPLE_W = 24;
    const NUM_STEP = 19;
    const boxW = Math.ceil(PAD + SAMPLE_W + 8
        + Math.max(...rows.map(r => textWidth(r.actor) + 7 + r.nums.length * NUM_STEP))
        + PAD);
    const boxH = PAD * 2 + ROW_H * rows.length - 6;
    const bx = 8;
    const by = frame.height - 8 - boxH;
    const parts = [`<g class="emap-legend"><rect class="emap-legend-box" x="${bx}" y="${by}" width="${boxW}" height="${boxH}"/>`];
    rows.forEach((row, i) => {
        const cy = by + PAD + ROW_H * i + 5;
        const tx = bx + PAD + SAMPLE_W + 8;
        parts.push(movementArrow([[bx + PAD, cy], [bx + PAD + SAMPLE_W, cy]], row.variant));
        parts.push(`<text x="${tx}" y="${cy + 4}">${esc(row.actor)}</text>`);
        // Numbers right-aligned as a column: every row's last badge hugs the
        // box's right padding, so the ragged name lengths stay on the left.
        row.nums.forEach((num, j) => {
            const cx = bx + boxW - PAD - 7.5 - NUM_STEP * (row.nums.length - 1 - j);
            parts.push(`<g class="emap-legend-num" data-geo-num="${num}">`
                + `<circle cx="${cx.toFixed(1)}" cy="${cy}" r="7.5"/>`
                + `<text x="${cx.toFixed(1)}" y="${cy + 3.5}" text-anchor="middle">${num}</text>`
                + '</g>');
        });
    });
    parts.push('</g>');
    return { svg: parts.join(''), rect: { x0: bx, x1: bx + boxW, y0: by, y1: by + boxH } };
}

// locations: [{ lat, lng, label: {ko,en}, kind? }] from the event row; kind
// 'main' gets the emphasized marker, kind 'geo' is a floating physical-
// geography name (river, strait — no dot, and no vote in the frame fit),
// anything else the standard marker. When the timeline carries geometry, the
// whole numbered campaign is drawn here too, so the map at the top of the
// page shows the full picture at rest; the frame widens to fit it.
// control: the event's territorial-control phases (event-control.js), or null.
// The scene map draws no timeline numbers, so the timeline's places that a
// card names (the battles: Isaszeg, Custoza, Novara) join the event's own
// markers as plain places, unless one already stands within ~10 km. The rest
// stay off: all of them crowded Baden until labels sat by the wrong dots.
const STORY_PLACE_GAP = 0.1; // degrees
// The event's own place markers obey the same rule (the main one stays): an
// unnamed far place (Saint-Domingue on the French Revolution map) would stretch
// the frame of every chapter that never goes there.
function storyMapPlaces(event, named) {
    const places = (Array.isArray(event.locations) ? event.locations : [])
        .filter(place => !named || !place || place.kind === 'main' || place.kind === 'geo' || named(place.label));
    const near = (a, b) => Math.abs(a.lat - b.lat) < STORY_PLACE_GAP && Math.abs(a.lng - b.lng) < STORY_PLACE_GAP;
    for (const row of Array.isArray(event.timeline) ? event.timeline : []) {
        const geo = row && row.geo;
        if (!geo || geo.kind !== 'point' || !Number.isFinite(geo.lat) || !Number.isFinite(geo.lng) || !geo.label) continue;
        if (places.some(place => place.kind !== 'geo' && near(place, geo))) continue;
        if (named && !named(geo.label)) continue;
        places.push({ lat: geo.lat, lng: geo.lng, kind: 'place', label: geo.label });
    }
    return places;
}

// Which of the scene map's places a card names: a label, a part of one split
// at 「와」, 「·」, 「,」 or "and" (「페슈트와 부더」 → 페슈트, 부더), or its first
// word, found as a whole word. Korean names may take a particle but must not run on into a
// longer name (「빈」 in 빈에서, not in 빈디슈그레츠).
const KO_PARTICLE = '의에은는이가을를과와도로으만까부';
function placesNamed(text, labels, lang) {
    const source = String(text || '');
    const isHangul = ch => /[가-힣]/.test(ch || '');
    const found = (part) => {
        if (lang === 'en') return new RegExp(`(^|[^\\p{L}])${part.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}($|[^\\p{L}])`, 'u').test(source);
        let at = source.indexOf(part);
        while (at !== -1) {
            const before = source[at - 1];
            const after = source[at + part.length];
            if (!isHangul(before) && (!isHangul(after) || KO_PARTICLE.includes(after))) return true;
            at = source.indexOf(part, at + 1);
        }
        return false;
    };
    return labels.filter(label => {
        const parts = String(label || '').split(lang === 'en' ? /\s*(?:,|\band\b|·|:)\s*/ : /\s*(?:와\s|·|,|:)\s*/)
            .map(part => part.trim()).filter(part => part.length >= (lang === 'en' ? 3 : 1));
        // 「지역: 도시」 answers to either part (「생도맹그: 카프프랑세」).
        // A site in a city also answers to the city: 「프랑크푸르트 파울 교회」,
        // 「런던 케닝턴」, 「부더 성」.
        const city = String(label || '').trim().split(/\s+/);
        if (city.length > 1 && city[0].length >= (lang === 'en' ? 4 : 2)) parts.push(city[0]);
        return parts.some(found);
    });
}

function renderEventMapSvg(locations, lang, title, timeline, control, mentions) {
    const entries = (Array.isArray(locations) ? locations : []).filter(loc =>
        loc && Number.isFinite(loc.lat) && Number.isFinite(loc.lng)
        && Math.abs(loc.lat) <= 85 && Math.abs(loc.lng) <= 180);
    const markers = entries.filter(loc => loc.kind !== 'geo');
    if (!markers.length) return null;
    const geos = numberedGeos(locations, timeline);
    const geoFit = geos.flatMap(({ geo }) => geo.kind === 'point'
        ? [{ lat: geo.lat, lng: geo.lng }]
        : geo.points.map(p => ({ lat: p[0], lng: p[1] })));

    const controlFit = control && Array.isArray(control.focus)
        ? control.focus.map(([lat, lng]) => ({ lat, lng })) : [];
    const frame = (control && fixedFrame(control.frame)) || fitFrame(markers.concat(geoFit, controlFit));
    const project = (lng, lat) => [
        (lng - frame.x0) / frame.lonSpan * frame.width,
        (frame.y1 - lat) / frame.latSpan * frame.height,
    ];
    const projectPt = p => {
        const lng = frame.lonShifted && p[1] < 0 ? p[1] + 360 : p[1];
        return project(lng, p[0]);
    };

    const parts = [];
    const label = lang === 'en' ? `Map: ${title || 'event locations'}` : `지도: ${title || '사건 위치'}`;
    // The geography sits in a nested <svg> whose viewBox starts on the
    // frame; it is drawn out to the surround, which only a zoomed-out view
    // (commulingo-event-map.js widens that viewBox) reveals. The inset,
    // legend and border stay on the outer frame.
    const surround = surroundOf(frame);
    const area = surround || frame;
    const box = surround ? surround.box : [0, 0, frame.width, frame.height];
    const fmt = n => Number(n.toFixed(1));
    parts.push(`<svg xmlns="http://www.w3.org/2000/svg" class="emap-svg" viewBox="0 0 ${frame.width} ${frame.height}" role="img" aria-label="${esc(label)}"`
        + (surround ? ` data-surround="${box.map(fmt).join(' ')}"` : '') + '>');
    parts.push(`<svg class="emap-world" x="0" y="0" width="${frame.width}" height="${frame.height}" viewBox="0 0 ${frame.width} ${frame.height}">`);

    const level = frame.lonSpan > LOW_RES_LON_SPAN ? 'low' : 'high';
    // The land doubles as the control layer's clip; clip-rule matters only
    // there. One map per page, so the event id makes the ids unique.
    // The surround: coarse land only, no rivers, lakes or control areas,
    // whose data stops at the event's region. The frame's own sea (crisp,
    // so no seam) covers it again, so its coarser coast never shows inside
    // the frame, and a zoomed-out view outlines the frame.
    if (surround) {
        parts.push(`<rect class="emap-sea" x="${fmt(box[0])}" y="${fmt(box[1])}" width="${fmt(box[2])}" height="${fmt(box[3])}"/>`);
        parts.push(`<path class="emap-land" fill-rule="evenodd" d="${landPath('low', surround, project)}"/>`);
    }
    parts.push(`<rect class="emap-sea" x="0" y="0" width="${frame.width}" height="${frame.height}"${surround ? ' shape-rendering="crispEdges"' : ''}/>`);
    const land = landPath(level, frame, project);
    let spots = '';
    if (control) {
        // The land doubles as the control layer's clip; clip-rule matters
        // only there. One map per page, so the event id makes the id unique.
        const id = String(control.eventId || 'event').replace(/[^a-z0-9-]/gi, '');
        const clipId = `emap-land-clip-${id}`;
        const ctl = renderControlLayer(control, frame, project, `emap-ctl-${id}`);
        parts.push(`<path id="emap-land-${id}" class="emap-land" fill-rule="evenodd" clip-rule="evenodd" d="${land}"/>`);
        parts.push(`<defs><clipPath id="${clipId}"><use href="#emap-land-${id}"/></clipPath></defs>`);
        parts.push(ctl.defs, ctl.layer(clipId));
        spots = ctl.spots;
    } else {
        parts.push(`<path class="emap-land" fill-rule="evenodd" d="${land}"/>`);
    }
    const rivers = level === 'high' ? namedRivers(frame, project, lang, 70, mentions) : { path: '', labels: [] };
    parts.push(waterLayers(level, frame, project), rivers.path, spots);

    // Faint graticule so scale reads at a glance.
    const step = graticuleStep(frame.lonSpan);
    const [gx0, gy0, gw, gh] = box.map(fmt);
    for (let lon = Math.ceil(area.x0 / step) * step; lon <= area.x1; lon += step) {
        const [x] = project(lon, 0);
        parts.push(`<line class="emap-grid" x1="${x.toFixed(1)}" y1="${gy0}" x2="${x.toFixed(1)}" y2="${fmt(gy0 + gh)}"/>`);
    }
    for (let lat = Math.ceil(area.y0 / step) * step; lat <= area.y1; lat += step) {
        const [, y] = project(0, lat);
        parts.push(`<line class="emap-grid" x1="${gx0}" y1="${y.toFixed(1)}" x2="${fmt(gx0 + gw)}" y2="${y.toFixed(1)}"/>`);
    }

    // Physical-geography names under the markers. Their boxes, and the marker
    // labels' below, feed the badge collision pass when geometry is drawn;
    // so does the world inset, when there is one.
    const avoid = frame.lonSpan < 200 ? [insetRect()] : [];
    for (const loc of entries) {
        if (loc.kind !== 'geo') continue;
        const lng = frame.lonShifted && loc.lng < 0 ? loc.lng + 360 : loc.lng;
        if (lng < frame.x0 + 1 || lng > frame.x1 - 1) continue;
        if (loc.lat < frame.y0 + 0.5 || loc.lat > frame.y1 - 0.5) continue;
        const text = localize(loc.label, lang);
        if (!text) continue;
        const [x, y] = project(lng, loc.lat);
        parts.push(`<text class="emap-label is-geo" x="${x.toFixed(1)}" y="${y.toFixed(1)}" text-anchor="middle">${esc(text)}</text>`);
        const w = text.length * 11.5;
        avoid.push({ x0: x - w / 2, x1: x + w / 2, y0: y - 11, y1: y + 4 });
    }

    // River names, beside the river at the middle of its run through the
    // frame (or a third of the way along when that would sit on another).
    for (const river of rivers.labels) {
        const w = Array.from(river.text).reduce((sum, ch) => sum + (ch.charCodeAt(0) > 0x2e80 ? 13 : 7), 0);
        const free = b => avoid.every(o => Math.min(o.x1, b.x1) <= Math.max(o.x0, b.x0) || Math.min(o.y1, b.y1) <= Math.max(o.y0, b.y0));
        const boxes = river.spots.map(([x, y]) => ({ x, y, b: { x0: x + 5, x1: x + 5 + w, y0: y - 15, y1: y + 2 } }))
            .filter(spot => spot.b.x0 > 2 && spot.b.x1 < frame.width - 2 && spot.b.y0 > 2 && spot.b.y1 < frame.height - 2);
        const pick = boxes.find(spot => free(spot.b));
        if (!pick) continue;
        parts.push(`<text class="emap-label is-water" x="${(pick.x + 5).toFixed(1)}" y="${(pick.y - 3).toFixed(1)}">${esc(river.text)}</text>`);
        avoid.push(pick.b);
    }

    // Markers, then their labels. Each label picks a spot on a ring round
    // its marker (right, left, below, above, the diagonals, then a line
    // further out) inside the frame, scored by what it covers (the other
    // labels, every marker and timeline point, the geography names) and by
    // whether it sits nearer another marker than its own, which would name
    // the wrong place. A greedy first pass (main place first, then top to
    // bottom) is refined by re-placing each label against all the others.
    // Widths and line heights are sized for the 17px mobile labels (the
    // media query in commulingo.css), the larger of the two scales this SVG
    // renders at.
    const placed = markers.map(marker => {
        const lng = frame.lonShifted && marker.lng < 0 ? marker.lng + 360 : marker.lng;
        const [x, y] = project(lng, marker.lat);
        return { marker, x, y, main: marker.kind === 'main' };
    }).sort((a, b) => b.main - a.main || a.y - b.y || a.x - b.x);
    for (const p of placed) {
        // data-place: the scene map (commulingo.js showStoryMap) marks the
        // places a card names by this label.
        parts.push(`<circle class="emap-marker${p.main ? ' is-main' : ''}" cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="${p.main ? 5.5 : 4}" data-place="${esc(localize(p.marker.label, lang) || '')}"/>`);
    }
    const dots = placed.map(p => ({ x: p.x, y: p.y, p }));
    for (const { geo } of geos) {
        if (geo.kind === 'point') {
            const [x, y] = projectPt([geo.lat, geo.lng]);
            dots.push({ x, y, p: null });
        }
    }
    const overlap = (a, b) => Math.max(0, Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0))
        * Math.max(0, Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0));
    const gap = (b, x, y) => Math.hypot(Math.max(b.x0 - x, 0, x - b.x1), Math.max(b.y0 - y, 0, y - b.y1));
    const SPOTS = [[9, 4, 'start'], [-9, 4, 'end'], [0, 25, 'middle'], [0, -12, 'middle'],
        [7, 20, 'start'], [7, -9, 'start'], [-7, 20, 'end'], [-7, -9, 'end'],
        [9, 23, 'start'], [9, -15, 'start'], [-9, 23, 'end'], [-9, -15, 'end'],
        [0, 44, 'middle'], [0, -31, 'middle']];
    const labels = [];
    for (const p of placed) {
        const text = localize(p.marker.label, lang);
        if (!text) continue;
        const w = Array.from(text).reduce((sum, ch) => sum + (ch.charCodeAt(0) > 0x2e80 ? 17 : 9), 0);
        // Near the right edge, the left side comes first. A timeline point
        // on the marker itself is the same place and cannot be confused.
        const order = p.x > frame.width * 0.8 ? [SPOTS[1], SPOTS[0], ...SPOTS.slice(2)] : SPOTS;
        const spots = [];
        order.forEach(([dx, dy, anchor], rank) => {
            const lx = p.x + dx;
            const ly = p.y + dy;
            const x0 = anchor === 'start' ? lx : anchor === 'end' ? lx - w : lx - w / 2;
            const b = { x0, x1: x0 + w, y0: ly - 13, y1: ly + 4 };
            if (b.x0 < 2 || b.x1 > frame.width - 2 || b.y0 < 2 || b.y1 > frame.height - 2) return;
            const own = gap(b, p.x, p.y);
            const fixed = rank * 2
                + dots.reduce((c, d) => c + (Math.hypot(d.x - p.x, d.y - p.y) <= 6 ? 0
                    : 4 * overlap(b, { x0: d.x - 8, x1: d.x + 8, y0: d.y - 8, y1: d.y + 8 })
                    + (gap(b, d.x, d.y) < own ? 150 : 0)), 0)
                + avoid.reduce((c, o) => c + 4 * overlap(b, o), 0);
            spots.push({ lx, ly, anchor, b, fixed });
        });
        // Too long for any spot inside the frame: beside the marker, clamped.
        if (!spots.length) {
            const lx = Math.min(frame.width - 2 - w, Math.max(2, p.x + 9));
            spots.push({ lx, ly: p.y + 4, anchor: 'start', b: { x0: lx, x1: lx + w, y0: p.y - 9, y1: p.y + 8 }, fixed: 0 });
        }
        labels.push({ p, text, spots, pick: null });
    }
    const choose = label => {
        let best = null;
        for (const spot of label.spots) {
            const cost = spot.fixed + labels.reduce((c, o) => c + (o === label || !o.pick ? 0 : 4 * overlap(spot.b, o.pick.b)), 0);
            if (!best || cost < best.cost) best = { cost, spot };
        }
        label.pick = best.spot;
    };
    labels.forEach(choose);
    for (let round = 0; round < 3; round++) labels.forEach(choose);
    // A label pushed off its marker by a crowd (Pest between Isaszeg, Pákozd
    // and Komárom) gets a leader line back to it, so it cannot be read as
    // naming the nearer dot. Drawn under the labels.
    for (const { p, pick } of labels) {
        const own = gap(pick.b, p.x, p.y);
        const closer = dots.some(d => d.p !== p && Math.hypot(d.x - p.x, d.y - p.y) > 6 && gap(pick.b, d.x, d.y) < own);
        // The nearest ring spot sits 9 px out; only a label further off, or
        // nearer another dot, needs the line.
        if (own <= 12 && !closer) continue;
        const tx = Math.min(Math.max(p.x, pick.b.x0), pick.b.x1);
        const ty = Math.min(Math.max(p.y, pick.b.y0), pick.b.y1);
        parts.push(`<line class="emap-leader is-label" x1="${p.x.toFixed(1)}" y1="${p.y.toFixed(1)}" x2="${tx.toFixed(1)}" y2="${ty.toFixed(1)}"/>`);
    }
    for (const { p, text, pick } of labels) {
        parts.push(`<text class="emap-label${p.main ? ' is-main' : ''}" x="${pick.lx.toFixed(1)}" y="${pick.ly.toFixed(1)}" text-anchor="${pick.anchor}" data-place="${esc(text)}">${esc(text)}</text>`);
        avoid.push(pick.b);
    }

    const geometry = geos.length ? renderGeometryLayer(geos, lang, frame, projectPt, avoid) : null;
    if (geometry) parts.push(...geometry.parts);
    if (surround) parts.push(`<rect class="emap-frame-outline" x="0" y="0" width="${frame.width}" height="${frame.height}"/>`);
    parts.push('</svg>');

    if (frame.lonSpan < 200) parts.push(renderInset(frame));
    if (geometry && geometry.legend) parts.push(geometry.legend);
    parts.push(`<rect class="emap-border" x="0.5" y="0.5" width="${frame.width - 1}" height="${frame.height - 1}"/>`);
    parts.push('</svg>');
    return { svg: parts.join('\n'), width: frame.width, height: frame.height };
}

// A fixed regional frame with the event's control phases and no markers,
// for a page that draws its own layer on top (the civil-war game). box is
// { west, east, south, north } in degrees; the result carries the
// projection so the caller can place its own points.
function renderRegionMapSvg(box, control, label) {
    const lonSpan = box.east - box.west;
    const latSpan = box.north - box.south;
    const kx = Math.cos((box.north + box.south) / 2 * Math.PI / 180);
    const frame = {
        x0: box.west, x1: box.east, y0: box.south, y1: box.north, lonSpan, latSpan, kx,
        width: WIDTH, height: Math.round(WIDTH * latSpan / (lonSpan * kx)), lonShifted: false,
    };
    const project = (lng, lat) => [
        (lng - frame.x0) / frame.lonSpan * frame.width,
        (frame.y1 - lat) / frame.latSpan * frame.height,
    ];
    const level = lonSpan > LOW_RES_LON_SPAN ? 'low' : 'high';
    const id = String(control && control.eventId || 'region').replace(/[^a-z0-9-]/gi, '');
    const parts = [`<svg xmlns="http://www.w3.org/2000/svg" class="emap-svg" viewBox="0 0 ${frame.width} ${frame.height}" role="img" aria-label="${esc(label)}">`];
    parts.push(`<rect class="emap-sea" x="0" y="0" width="${frame.width}" height="${frame.height}"/>`);
    const land = landPath(level, frame, project);
    if (control) {
        const clipId = `emap-land-clip-${id}`;
        const ctl = renderControlLayer(control, frame, project, `emap-ctl-${id}`);
        parts.push(`<path id="emap-land-${id}" class="emap-land" fill-rule="evenodd" clip-rule="evenodd" d="${land}"/>`);
        parts.push(`<defs><clipPath id="${clipId}"><use href="#emap-land-${id}"/></clipPath></defs>`);
        parts.push(ctl.defs, ctl.layer(clipId), ctl.spots);
    } else {
        parts.push(`<path class="emap-land" fill-rule="evenodd" d="${land}"/>`);
    }
    parts.push(waterLayers(level, frame, project));
    const step = graticuleStep(lonSpan);
    for (let lon = Math.ceil(frame.x0 / step) * step; lon <= frame.x1; lon += step) {
        const [x] = project(lon, 0);
        parts.push(`<line class="emap-grid" x1="${x.toFixed(1)}" y1="0" x2="${x.toFixed(1)}" y2="${frame.height}"/>`);
    }
    for (let lat = Math.ceil(frame.y0 / step) * step; lat <= frame.y1; lat += step) {
        const [, y] = project(0, lat);
        parts.push(`<line class="emap-grid" x1="0" y1="${y.toFixed(1)}" x2="${frame.width}" y2="${y.toFixed(1)}"/>`);
    }
    parts.push(`<rect class="emap-border" x="0.5" y="0.5" width="${frame.width - 1}" height="${frame.height - 1}"/>`);
    parts.push('</svg>');
    return { svg: parts.join('\n'), width: frame.width, height: frame.height, project: (lat, lng) => project(lng, lat) };
}


// A decision plate: the map at one date with the moves a decision turned
// on, set into the narrative where the text reaches that decision
// (event-brief.js `plates`, placed by a [[map:<id>]] paragraph). One phase of
// the event's control areas, the event's places that fall in the frame, and
// the plate's own arrows with their names. The frame is the plate's `frame`
// box or the arrows with air round them; the plate is 480 wide so its
// lettering stays legible at a phone's column width. `key` keeps the ids of
// several plates on one page apart.
const PLATE_WIDTH = 480;
const PLATE_MAX_ASPECT = 0.8;
const PLATE_ARROW_SCALE = 1.5;
function renderPlateSvg(locations, lang, control, plate, key, mentions) {
    const arrows = (plate.arrows || []).filter(arrow => validGeo({ kind: 'arrow', points: arrow.points }));
    const marks = (plate.marks || []).filter(mark => mark && Array.isArray(mark.point) && Number.isFinite(mark.point[0]) && Number.isFinite(mark.point[1]));
    const points = [...arrows.flatMap(arrow => arrow.points), ...marks.map(mark => mark.point)];
    let box = plate.frame;
    if (!box) {
        if (!points.length) return null;
        const lats = points.map(p => p[0]);
        const lngs = points.map(p => p[1]);
        const midLat = (Math.min(...lats) + Math.max(...lats)) / 2;
        const latSpan = Math.max((Math.max(...lats) - Math.min(...lats)) * 1.7, 2.2);
        const lonSpan = Math.max((Math.max(...lngs) - Math.min(...lngs)) * 1.7, latSpan * 1.25 / Math.cos(midLat * Math.PI / 180));
        const midLng = (Math.min(...lngs) + Math.max(...lngs)) / 2;
        box = { south: midLat - latSpan / 2, north: midLat + latSpan / 2, west: midLng - lonSpan / 2, east: midLng + lonSpan / 2 };
    }
    const latSpan = box.north - box.south;
    const kx = Math.cos((box.north + box.south) / 2 * Math.PI / 180);
    // Never taller than four fifths of its width (a phone screen holds the
    // plate and its caption): a north-south frame is widened east and west.
    const lonSpan = Math.max(box.east - box.west, latSpan / (kx * PLATE_MAX_ASPECT));
    const midLng = (box.east + box.west) / 2;
    const frame = {
        x0: midLng - lonSpan / 2, x1: midLng + lonSpan / 2, y0: box.south, y1: box.north, lonSpan, latSpan, kx,
        width: PLATE_WIDTH, height: Math.round(PLATE_WIDTH * latSpan / (lonSpan * kx)), lonShifted: false,
    };
    const project = (lng, lat) => [
        (lng - frame.x0) / frame.lonSpan * frame.width,
        (frame.y1 - lat) / frame.latSpan * frame.height,
    ];
    const id = String(key || 'plate').replace(/[^a-z0-9-]/gi, '');
    const title = localize(plate.title, lang) || '';
    const parts = [`<svg xmlns="http://www.w3.org/2000/svg" class="emap-svg eplate-svg" viewBox="0 0 ${frame.width} ${frame.height}" role="img" aria-label="${esc(lang === 'en' ? `Map: ${title}` : `지도: ${title}`)}">`];
    parts.push(`<rect class="emap-sea" x="0" y="0" width="${frame.width}" height="${frame.height}"/>`);
    const land = landPath('high', frame, project);
    if (control) {
        const clipId = `eplate-clip-${id}`;
        const ctl = renderControlLayer(control, frame, project, `eplate-ctl-${id}`);
        parts.push(`<path id="eplate-land-${id}" class="emap-land" fill-rule="evenodd" clip-rule="evenodd" d="${land}"/>`);
        parts.push(`<defs><clipPath id="${clipId}"><use href="#eplate-land-${id}"/></clipPath></defs>`);
        parts.push(ctl.defs, ctl.layer(clipId), ctl.spots);
    } else {
        parts.push(`<path class="emap-land" fill-rule="evenodd" d="${land}"/>`);
    }
    const rivers = namedRivers(frame, project, lang, 50, mentions);
    parts.push(waterLayers('high', frame, project), rivers.path);
    const textWidth = text => Array.from(text).reduce((sum, ch) => sum + (ch.charCodeAt(0) > 0x2e80 ? 14 : 7.5), 0);
    // Arrows under the place names, so a name is never cut by a shaft.
    const tags = [];
    for (const arrow of arrows) {
        const pts = arrow.points.map(p => project(p[1], p[0]));
        parts.push(movementArrow(pts, ARROW_VARIANTS[arrow.variant] || 'neutral', Boolean(arrow.planned), PLATE_ARROW_SCALE));
        const text = localize(arrow.label, lang);
        if (text) tags.push({ text, tail: pts[0], next: pts[1] });
    }
    // Names: the main place first, then the moves (behind each arrow's
    // tail, away from where it is heading; further back or beside it when
    // that spot is taken), then the other places. A place name that would
    // cover one already set is left out and its dot stays.
    const boxes = [];
    const free = box => boxes.every(b => Math.min(b.x1, box.x1) <= Math.max(b.x0, box.x0) || Math.min(b.y1, box.y1) <= Math.max(b.y0, box.y0));
    const names = [];
    const inside = (x, y) => x > 6 && x < frame.width - 6 && y > 6 && y < frame.height - 6;
    const places = (Array.isArray(locations) ? locations : [])
        .filter(loc => loc && loc.kind !== 'geo' && Number.isFinite(loc.lat) && Number.isFinite(loc.lng))
        .map(loc => ({ loc, xy: project(loc.lng, loc.lat), main: loc.kind === 'main' }))
        .filter(place => inside(place.xy[0], place.xy[1]));
    // Right of its dot, or left when that side is taken or off the plate;
    // the main place is named even when neither side is clear.
    const namePlace = ({ loc, xy: [x, y], main }) => {
        const text = localize(loc.label, lang) || '';
        if (!text) return;
        const w = textWidth(text);
        const sides = [false, true].map(end => {
            const x0 = end ? x - 8 - w : x + 8;
            return { end, box: { x0, x1: x0 + w, y0: y - 9, y1: y + 8 } };
        }).filter(side => side.box.x0 >= 4 && side.box.x1 <= frame.width - 4);
        if (!sides.length) return;
        const pick = sides.find(side => free(side.box)) || (main ? sides[sides.length - 1] : null);
        if (!pick) return;
        boxes.push(pick.box);
        names.push(`<text class="eplate-label${main ? ' is-main' : ''}" x="${(pick.end ? x - 8 : x + 8).toFixed(1)}" y="${(y + 5).toFixed(1)}" text-anchor="${pick.end ? 'end' : 'start'}">${esc(text)}</text>`);
    };
    for (const place of places) {
        const [x, y] = place.xy;
        parts.push(`<circle class="emap-marker${place.main ? ' is-main' : ''}" cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${place.main ? 5 : 3.5}"/>`);
        boxes.push({ x0: x - 5, x1: x + 5, y0: y - 5, y1: y + 5 });
    }
    // Marks: positions a side held, a square in its colour, named before
    // the moves so a held district is never the label left out.
    const markPlaces = marks.map(mark => ({ loc: { label: mark.label }, xy: project(mark.point[1], mark.point[0]), main: true, variant: ARROW_VARIANTS[mark.variant] || 'neutral' }))
        .filter(place => inside(place.xy[0], place.xy[1]));
    for (const place of markPlaces) {
        const [x, y] = place.xy;
        parts.push(`<rect class="eplate-mark is-${place.variant}" x="${(x - 5).toFixed(1)}" y="${(y - 5).toFixed(1)}" width="10" height="10"/>`);
        boxes.push({ x0: x - 6, x1: x + 6, y0: y - 6, y1: y + 6 });
    }
    places.filter(place => place.main).forEach(namePlace);
    markPlaces.forEach(namePlace);
    for (const tag of tags) {
        const dx = tag.tail[0] - tag.next[0];
        const dy = tag.tail[1] - tag.next[1];
        const len = Math.hypot(dx, dy) || 1;
        const w = textWidth(tag.text);
        let pick = null;
        for (const [back, side] of [[12, 0], [26, 0], [12, 16], [12, -16], [40, 0]]) {
            const x = Math.min(frame.width - 4 - w / 2, Math.max(4 + w / 2, tag.tail[0] + dx / len * back - dy / len * side));
            const y = Math.min(frame.height - 6, Math.max(16, tag.tail[1] + dy / len * (back + 4) + dx / len * side + 5));
            const box = { x0: x - w / 2 - 2, x1: x + w / 2 + 2, y0: y - 13, y1: y + 4 };
            if (!pick) pick = { x, y, box };
            if (free(box)) { pick = { x, y, box }; break; }
        }
        boxes.push(pick.box);
        names.push(`<text class="eplate-label is-move" x="${pick.x.toFixed(1)}" y="${pick.y.toFixed(1)}" text-anchor="middle">${esc(tag.text)}</text>`);
    }
    // The rivers the decision turns on come before the lesser places.
    for (const river of rivers.labels) {
        const w = textWidth(river.text);
        const pick = river.spots.map(([x, y]) => ({ x: x + 5, y: y - 3, box: { x0: x + 5, x1: x + 5 + w, y0: y - 16, y1: y + 1 } }))
            .filter(spot => spot.box.x0 > 3 && spot.box.x1 < frame.width - 3 && spot.box.y0 > 3 && spot.box.y1 < frame.height - 3)
            .find(spot => free(spot.box));
        if (!pick) continue;
        boxes.push(pick.box);
        names.push(`<text class="eplate-label is-water" x="${pick.x.toFixed(1)}" y="${pick.y.toFixed(1)}">${esc(river.text)}</text>`);
    }
    places.filter(place => !place.main).forEach(namePlace);
    parts.push(...names);
    parts.push(`<rect class="emap-border" x="0.5" y="0.5" width="${frame.width - 1}" height="${frame.height - 1}"/>`);
    parts.push('</svg>');
    return { svg: parts.join('\n'), width: frame.width, height: frame.height };
}

module.exports = { renderEventMapSvg, renderRegionMapSvg, renderPlateSvg, timelineGeos, numberedGeos, isCityScale, validGeo, storyMapPlaces, placesNamed };
