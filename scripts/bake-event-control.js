#!/usr/bin/env node
// Bake the event map's territorial-control phases.
//
// Reads each scripts/content/event-control/<eventId>.js (phases composed of
// traced areas, hand-drawn polygons, circles and railway corridors) and
// resolves it into disjoint per-side areas inside the region (the event's
// Natural Earth units and coastal waters, less neighbouring land), so the
// renderer only projects rings and clips them to its coastline.
//
// Usage:
//   node scripts/bake-event-control.js <ne_50m_admin_0_map_units.geojson> [eventId ...]
// Source: https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/ne_50m_admin_0_map_units.geojson
// Event ids limit the bake to those events. Specs with province items also
// need NE_ADMIN1=<ne_10m_admin_1_states_provinces.geojson>, from the same
// repository.
// Requires the polygon-clipping devDependency (bake time only).
//
// Output scripts/content/event-control/baked/event-control/<eventId>.json
// (BAKE_OUT_DIR overrides the baked/ root). The site reads the database
// document event-control/<eventId>, so publish the bake with
//   scripts/commulingo-data put scripts/content/event-control/baked
// Each baked file:
// Spec fields: region (Natural Earth ADM0 codes), bounds (optional crop box
// [[lat0, lng0], [lat1, lng1]]), sea (coastal waters, one or more [lat, lng] rings), base (the remainder side), precedence (drawn sides, highest first),
// carve (sides the base's pockets cut; default all), overlays (sides drawn
// as hatching over the others, such as risings behind a front: never cut
// and cutting nothing), simplify (degrees,
// default 0.08), focus (extra points
// the map frame must include), sides [{ id, label, tone }], note, sources,
// traced (the event's .traced.json), phases [{ date: [year, month?, day?]
// (the career-period point), label, <side>: items,
// spots?: { side: [circle or [lat, lng], ...] } }]: spots mark holdings too
// small to see (a city, a lagoon) with a disc of fixed size.
// Items: 'traced' | { traced: [year, month?, day?], side?, file? } | [[lat, lng], ...] |
// { circle: [lat, lng, r] } | { corridor: [[lat, lng], ...], width } |
// { area: item, minus: [items] } | { units: [ADM0 codes] } (whole Natural
// Earth units) | { provinces: [names], country: ADM0 } (Natural Earth
// admin-1 by `name`: modern provinces standing in for historical ones).
//
//   { eventId, frame? {south, north, west, east}, base, focus?, region: [ring, ...], sides: [{ id, label, tone }], note, sources,
//     phases: [{ date: [year, month?, day?], label, traced, areas: { side: [ring, ...] },
//                overlays?: { side: [ring, ...] }, spots?: { side: [[lng, lat], ...] } }] }
// where a ring is a flat [lng, lat, ...] outline rounded to 0.01°. The
// region is drawn once in the base side's colour (whatever no other side
// holds); each phase's other sides are even-odd paths on top and never
// overlap one another.

const fs = require('fs');
const path = require('path');
const pc = require('polygon-clipping');
const { canonicalPeriod, formatPeriod } = require('../data/commulingo/career-period');

// polygon-clipping 0.15 can recurse without end (RingOut.enclosingRing) on
// nearly coincident vertices, which the traced grid rings and the Natural
// Earth coast produce. Snapping every operand and result to 1e-4° avoids it.
const snap = geom => geom.map(poly => poly.map(ring => ring.map(([x, y]) => [
    Math.round(x * 1e4) / 1e4, Math.round(y * 1e4) / 1e4,
])));
const clip = name => (...geoms) => snap(pc[name](...geoms.map(snap)));
const union = clip('union');
const intersection = clip('intersection');
const difference = clip('difference');
const xor = clip('xor');

const CONTENT_DIR = path.join(__dirname, 'content', 'event-control');
const OUT_ROOT = process.env.BAKE_OUT_DIR || path.join(CONTENT_DIR, 'baked');
const OUT_DIR = path.join(OUT_ROOT, 'event-control');
// Degrees. The event map draws no borders, so a control boundary on land is
// the only line there and can be coarse; the coast comes from the basemap.
// A spec may coarsen it (spec.simplify) when its map spans a continent.
const DEFAULT_SIMPLIFY = 0.08;
let SIMPLIFY = DEFAULT_SIMPLIFY;
// A city map (spec.precision, spec.minArea) keeps finer outlines: decimals
// of a degree, and the smallest area kept in square degrees.
let PRECISION = 2;
let MIN_AREA = 0.004;  // square degrees; smaller slivers are dropped

function simplifyRing(ring, tol) {
    if (ring.length < 8) return ring;
    const keep = new Uint8Array(ring.length);
    const far = Math.floor(ring.length / 2);
    keep[0] = keep[far] = keep[ring.length - 1] = 1;
    const rec = (a, b) => {
        const [x1, y1] = ring[a];
        const [x2, y2] = ring[b];
        const dx = x2 - x1;
        const dy = y2 - y1;
        const L = Math.hypot(dx, dy) || 1e-9;
        let best = -1, bi = -1;
        for (let i = a + 1; i < b; i++) {
            const d = Math.abs(dy * ring[i][0] - dx * ring[i][1] + x2 * y1 - y2 * x1) / L;
            if (d > best) { best = d; bi = i; }
        }
        if (best > tol) { keep[bi] = 1; rec(a, bi); rec(bi, b); }
    };
    rec(0, far);
    rec(far, ring.length - 1);
    return ring.filter((_, i) => keep[i]);
}

function ringArea(ring) {
    let a = 0;
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
        a += (ring[j][0] + ring[i][0]) * (ring[j][1] - ring[i][1]);
    }
    return Math.abs(a / 2);
}

// The region the sides divide: the event's own Natural Earth units plus its
// coastal waters (spec.sea), less every other country's land. The areas may
// therefore run out to sea; the renderer clips them to the drawn coastline,
// so no phase repeats the coast's thousands of vertices. Only land borders
// with neighbours stay exact.
// sea: one ring or several; bounds: [[lat0, lng0], [lat1, lng1]] crops
// units that reach far beyond the story (Russia to the Pacific).
function regionGeometry(geojsonPath, codes, sea, bounds) {
    const geo = JSON.parse(fs.readFileSync(geojsonPath, 'utf8'));
    const polygonsOf = feature => {
        const g = feature.geometry;
        const polys = g.type === 'Polygon' ? [g.coordinates] : g.coordinates;
        return polys.filter(poly => poly[0].length >= 4);
    };
    // Simplify once, after the boolean work: neighbours simplified apart
    // leave slivers along their shared border (Russia–Ukraine did).
    const simplified = multi => union(...multi
        .map(poly => poly.map(r => simplifyRing(r, SIMPLIFY)).filter(r => r.length >= 4))
        .filter(poly => poly.length)
        .map(poly => [poly]));
    const box = bounds ? [[[
        [bounds[0][1], bounds[0][0]], [bounds[1][1], bounds[0][0]],
        [bounds[1][1], bounds[1][0]], [bounds[0][1], bounds[1][0]],
    ]]] : null;
    const inBox = polys => (box ? polys.flatMap(p => intersection([p], box)) : polys);
    const own = inBox(geo.features.filter(f => codes.includes(f.properties.ADM0_A3)).flatMap(polygonsOf));
    if (!own.length) throw new Error(`no Natural Earth units ${codes.join(', ')}`);
    const seas = !sea ? [] : Array.isArray(sea[0][0]) ? sea : [sea];
    // Neighbours are whatever land touches the region's box, padded.
    let [x0, y0, x1, y1] = [Infinity, Infinity, -Infinity, -Infinity];
    const grow = ([x, y]) => { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); };
    own.forEach(poly => poly[0].forEach(grow));
    seas.forEach(ring => toRing(ring).forEach(grow));
    const touches = poly => poly[0].some(([x, y]) => x > x0 - 2 && x < x1 + 2 && y > y0 - 2 && y < y1 + 2);
    const others = geo.features.filter(f => !codes.includes(f.properties.ADM0_A3))
        .flatMap(polygonsOf).filter(touches);
    const land = union(...own.map(p => [p]));
    const withSea = seas.length ? union(land, ...seas.map(ring => [[toRing(ring)]])) : land;
    return simplified(others.length ? difference(withSea, union(...others.map(p => [p]))) : withSea);
}

// [lat, lng] authoring coordinates -> [lng, lat] ring.
const toRing = points => points.map(([lat, lng]) => [lng, lat]);

function circlePolygon([lat, lng, r]) {
    const k = Math.cos(lat * Math.PI / 180);
    const ring = [];
    for (let i = 0; i < 32; i++) {
        const t = (i / 32) * 2 * Math.PI;
        ring.push([lng + (r / k) * Math.cos(t), lat + r * Math.sin(t)]);
    }
    return [[ring]];
}

// A buffered railway line: one quad per segment plus a round joint at each
// town, in a locally isotropic frame (degrees of latitude).
function corridorPolygon(points, width) {
    const parts = points.map(p => circlePolygon([p[0], p[1], width]));
    for (let i = 0; i < points.length - 1; i++) {
        const [la1, lo1] = points[i];
        const [la2, lo2] = points[i + 1];
        const k = Math.cos(((la1 + la2) / 2) * Math.PI / 180);
        const dx = (lo2 - lo1) * k;
        const dy = la2 - la1;
        const L = Math.hypot(dx, dy) || 1e-9;
        const nx = (-dy / L) * width;
        const ny = (dx / L) * width;
        parts.push([[[
            [lo1 + nx / k, la1 + ny], [lo2 + nx / k, la2 + ny],
            [lo2 - nx / k, la2 - ny], [lo1 - nx / k, la1 - ny],
        ]]]);
    }
    return union(...parts);
}

// Traced rings are an even-odd set: XOR turns them into a proper multipolygon.
function tracedGeometry(rings) {
    if (!rings || !rings.length) return [];
    return xor(...rings.map(r => [[r]]));
}


const geojsonCache = new Map();
function readGeojson(file) {
    if (!geojsonCache.has(file)) geojsonCache.set(file, JSON.parse(fs.readFileSync(file, 'utf8')).features);
    return geojsonCache.get(file);
}
// Whole features as one simplified multipolygon; throws on a name that
// matches nothing, so a misspelt province is not silently left unpainted.
function featureGeometry(features, names, key, what) {
    const polys = [];
    for (const name of names) {
        const hits = features.filter(f => f.properties[key] === name);
        if (!hits.length) throw new Error(`no ${what} ${name}`);
        for (const f of hits) {
            const g = f.geometry;
            // Unsimplified: neighbours simplified apart leave a seam along
            // their shared border; flatten() simplifies the union.
            for (const poly of g.type === 'Polygon' ? [g.coordinates] : g.coordinates) {
                if (poly[0].length >= 4 && ringArea(poly[0]) >= MIN_AREA) polys.push([poly[0]]);
            }
        }
    }
    return polys.length ? union(...polys.map(p => [p])) : [];
}
let unitsFile = null;

const readTraced = file => JSON.parse(fs.readFileSync(path.join(CONTENT_DIR, file), 'utf8'));
// A .traced.json file keys its phases by the formatted date ('1945.08').
const tracedKey = point => formatPeriod({ start: point });
// A phase date is [year, month?, day?], the career-period point.
const phaseName = (spec, phase) => `${spec.eventId} ${Array.isArray(phase.date) ? phase.date.join('.') : phase.date}`;

function resolveItem(item, side, phase, traced) {
    if (item === 'traced') return tracedGeometry((traced.phases[tracedKey(phase.date)] || {})[side]);
    // { traced: [year, month?, day?], side?, file? }: another phase, side or event's tracing.
    if (item && item.traced) {
        const source = item.file ? readTraced(item.file) : traced;
        return tracedGeometry((source.phases[tracedKey(item.traced)] || {})[item.side || 'ccp']);
    }
    // { area: item, minus: [items] }: an area with others cut out of it.
    if (item && item.area) {
        return minus(resolveItem(item.area, side, phase, traced), unionOf(item.minus, side, phase, traced));
    }
    if (item && item.units) return featureGeometry(readGeojson(unitsFile), item.units, 'ADM0_A3', 'Natural Earth unit');
    if (item && item.provinces) {
        if (!process.env.NE_ADMIN1) throw new Error('province items need NE_ADMIN1=<ne_10m_admin_1_states_provinces.geojson>');
        const features = readGeojson(process.env.NE_ADMIN1).filter(f => f.properties.adm0_a3 === item.country);
        return featureGeometry(features, item.provinces, 'name', `${item.country} province`);
    }
    if (item && item.circle) return circlePolygon(item.circle);
    if (item && item.corridor) return corridorPolygon(item.corridor, item.width);
    if (Array.isArray(item) && Array.isArray(item[0])) return [[toRing(item)]];
    throw new Error(`${[].concat(phase.date).join('.')} ${side}: unknown area item ${JSON.stringify(item).slice(0, 80)}`);
}

function unionOf(items, side, phase, traced) {
    const geoms = (items || []).map(item => resolveItem(item, side, phase, traced)).filter(g => g.length);
    if (!geoms.length) return [];
    return union(...geoms);
}

const minus = (a, ...bs) => {
    const rest = bs.filter(b => b.length);
    return a.length && rest.length ? difference(a, ...rest) : a;
};
const within = (a, region) => (a.length ? intersection(a, region) : []);

function flatten(multi) {
    const rings = [];
    for (const poly of multi) {
        poly.forEach((ring, index) => {
            // Keep holes regardless of size only when their shell survives.
            if (index === 0 && ringArea(ring) < MIN_AREA) return;
            if (index > 0 && ringArea(ring) < MIN_AREA / 4) return;
            const flat = [];
            let prev = null;
            for (const [lng, lat] of simplifyRing(ring, SIMPLIFY / 2)) {
                const x = Number(lng.toFixed(PRECISION));
                const y = Number(lat.toFixed(PRECISION));
                if (prev && prev[0] === x && prev[1] === y) continue;
                flat.push(x, y);
                prev = [x, y];
            }
            if (flat.length >= 8) rings.push(flat);
        });
    }
    return rings;
}

function bakeEvent(spec, ne) {
    SIMPLIFY = spec.simplify || DEFAULT_SIMPLIFY;
    PRECISION = spec.precision || 2;
    MIN_AREA = spec.minArea || 0.004;
    const traced = spec.traced ? readTraced(spec.traced) : { phases: {} };
    const region = regionGeometry(ne, spec.region, spec.sea, spec.bounds);
    const used = new Set();
    // Sides other than the base, highest precedence first: a side loses
    // whatever a higher one holds. The base side's items in a phase are
    // pockets (cities, railway corridors) carved out of the sides named in
    // spec.carve; the base itself is the remainder, laid down once over the
    // whole region by the renderer, so no shared boundary is stored twice.
    const layered = new Set(spec.overlays || []);
    const drawn = spec.precedence || spec.sides.map(side => side.id)
        .filter(id => id !== spec.base && !layered.has(id));
    const carved = new Set(spec.carve || drawn);
    const phases = spec.phases.map(phase => {
        const period = canonicalPeriod({ start: phase.date }, `${phaseName(spec, phase)} date`);
        if (Object.keys(period).length !== 1) throw new Error(`${phaseName(spec, phase)}: a phase date is one [year, month?, day?]`);
        const pockets = unionOf(phase[spec.base], spec.base, phase, traced);
        const taken = [];
        const areas = {};
        for (const side of drawn) {
            let geom = within(unionOf(phase[side], side, phase, traced), region);
            if (carved.has(side)) geom = minus(geom, pockets);
            geom = minus(geom, ...taken);
            if (geom.length) taken.push(geom);
            const rings = flatten(geom);
            if (rings.length) { areas[side] = rings; used.add(side); }
        }
        const overlays = {};
        for (const side of layered) {
            const rings = flatten(within(unionOf(phase[side], side, phase, traced), region));
            if (rings.length) { overlays[side] = rings; used.add(side); }
        }
        // Spots: a side's holding too small to see at the map's scale (a
        // city, a lagoon), which the renderer marks with a disc of fixed
        // size over its own area. Items are circles or [lat, lng] points.
        const spots = {};
        for (const [side, items] of Object.entries(phase.spots || {})) {
            if (!spec.sides.some(s => s.id === side)) {
                throw new Error(`${phaseName(spec, phase)}: spot side ${side} is not in the legend`);
            }
            spots[side] = items.map(item => {
                const [lat, lng] = item.circle || item;
                if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
                    throw new Error(`${phaseName(spec, phase)}: a spot is a circle or [lat, lng]`);
                }
                return [lng, lat];
            });
        }
        return {
            date: phase.date, label: phase.label, traced: Boolean(phase.traced), areas,
            ...(Object.keys(overlays).length ? { overlays } : {}),
            ...(Object.keys(spots).length ? { spots } : {}),
        };
    });
    used.add(spec.base);
    // The page links each source by its label; a bare URL string would
    // print as an empty link.
    for (const src of spec.sources || []) {
        if (!src || typeof src.label !== 'string' || !src.label || !/^https?:\/\//.test(src.url || '')) {
            throw new Error(`${spec.eventId}: a source needs { label, url }: ${JSON.stringify(src)}`);
        }
    }
    return {
        eventId: spec.eventId,
        ...(spec.frame ? { frame: spec.frame } : {}),
        base: spec.base,
        // Extra [lat, lng] points the map frame must include, when the
        // event's own markers would crop the areas that matter.
        ...(spec.focus ? { focus: spec.focus } : {}),
        region: flatten(region),
        sides: spec.sides.filter(side => used.has(side.id))
            .map(side => (layered.has(side.id) ? { ...side, overlay: true } : side)),
        note: spec.note,
        sources: spec.sources,
        phases,
    };
}

function main() {
    const ne = process.argv[2];
    if (!ne) {
        console.error('usage: node scripts/bake-event-control.js <ne_50m_admin_0_map_units.geojson> [eventId ...]');
        process.exit(2);
    }
    unitsFile = ne;
    const only = process.argv.slice(3);
    fs.mkdirSync(OUT_DIR, { recursive: true });
    for (const file of fs.readdirSync(CONTENT_DIR).filter(f => f.endsWith('.js')).sort()) {
        if (only.length && !only.includes(file.replace(/\.js$/, ''))) continue;
        const spec = require(path.join(CONTENT_DIR, file));
        const baked = bakeEvent(spec, ne);
        const target = path.join(OUT_DIR, `${spec.eventId}.json`);
        const text = JSON.stringify(baked) + '\n';
        fs.writeFileSync(target + '.tmp', text);
        fs.renameSync(target + '.tmp', target);
        const points = baked.phases.reduce((s, p) => s + Object.values(p.areas)
            .reduce((t, rings) => t + rings.reduce((u, r) => u + r.length / 2, 0), 0), 0);
        console.log(`${spec.eventId}: ${baked.phases.length} phases, ${points} points, ${(text.length / 1024).toFixed(0)} KB`);
    }
    console.log(`publish: scripts/commulingo-data put ${path.relative(process.cwd(), OUT_ROOT) || '.'}`);
}

if (require.main === module) main();
module.exports = { regionGeometry, bakeEvent, corridorPolygon, circlePolygon };
