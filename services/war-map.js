// The strategic map of a war game (/games/<scenario>/): the coastline-only
// event basemap with the war's control phases (the scenario's
// map.control event-control document), framed on map.box, plus the
// screen position of the hub, every front's cities and the railways the
// game draws on it. Built once per scenario and control document; the
// game's own layer is drawn by public/js/war/ui/game.js.
const { renderRegionMapSvg } = require('../data/commulingo/event-map-svg');
const { loadEventControl, presentEventControl } = require('../data/commulingo/event-control');

const warText = require('./war-text');
const { terrainSvg } = require('./war-terrain');

// The scenarios as their scripts build them from their words (data/war/
// scenarios/<id>.json, changed without a deploy): SCENARIOS[id] is built
// again when the words change. A build that fails leaves the last one.
const FILES = {
    'civil-war': require.resolve('../public/js/war/scenarios/civil-war'),
    'great-patriotic-war': require.resolve('../public/js/war/scenarios/great-patriotic-war'),
};
const built = new Map();   // `${lang}:${id}` → { version, scenario }
// lang 'en': the scenario built from its English words (data/war/en/scenarios/<id>.json
// over the Korean); null when there are none.
function scenarioOf(id, lang = 'ko') {
    const words = warText.of(lang);
    const version = words.scenarioVersion(id);
    if (!version && words.lang === 'en') return null;
    const key = `${words.lang}:${id}`;
    const hit = built.get(key);
    if (hit && hit.version === version) return hit.scenario;
    let scenario;
    try {
        delete require.cache[FILES[id]];
        scenario = warText.building(words.lang, () => require(FILES[id]));
        // The script is one module whichever words it is built with: an English build does not stay as the module.
        if (words.lang === 'en') delete require.cache[FILES[id]];
    } catch (error) {
        if (!hit) throw error;
        console.error(`[war text] ${id}: kept the last scenario: ${error.message}`);
        hit.version = version;
        return hit.scenario;
    }
    // Which words it was built with (not part of its data: services/war-promos.js picks the share image by it).
    Object.defineProperty(scenario, 'lang', { value: words.lang });
    built.set(key, { version, scenario });
    return scenario;
}
const SCENARIOS = {};
for (const id of Object.keys(FILES)) Object.defineProperty(SCENARIOS, id, { enumerable: true, get: () => scenarioOf(id) });
// A scenario in a language: the English one when the game is offered in English, the Korean one otherwise.
const scenarioIn = (id, lang) => (FILES[id] ? scenarioOf(id, warText.langFor(id, lang)) : undefined);
// The words' versions together: what was drawn from the scenarios is drawn again when this changes.
const wordsVersion = (lang = 'ko') => Object.keys(FILES).map(id => warText.of(warText.langFor(id, lang)).scenarioVersion(id)).join('.');
const cached = new WeakMap();

function warMap(id, lang = 'ko') {
    const scenario = scenarioIn(id, lang);
    if (!scenario) throw new Error(`unknown war scenario ${id}`);
    return mapOf(scenario, warText.langFor(id, lang));
}

// The map of a scenario's data (the running one's, or an older one's when
// scripts/war-freeze.js keeps it: services/war-frozen.js).
function mapOf(scenario, lang = 'ko') {
    const { box, control: controlId, title, hub, railways = [] } = scenario.map;
    const control = loadEventControl(controlId);
    const hit = cached.get(scenario);
    if (hit && hit.control === control) return hit.map;
    const region = renderRegionMapSvg(box, control, title);
    const at = ([name, lat, lng]) => {
        const [x, y] = region.project(lat, lng);
        return { name, x: Math.round(x * 10) / 10, y: Math.round(y * 10) / 10 };
    };
    const points = { hub: at(hub), fronts: {}, railways: [], lines: [] };
    for (const [fid, front] of Object.entries(scenario.fronts)) points.fronts[fid] = front.cities.map(at);
    // The railways go into the basemap (drawn once as the bitmap, over
    // history's control areas, under the game layer). Their names and
    // their lines (for routing the fronts along them) go with the points.
    const xy = ([lat, lng]) => region.project(lat, lng).map(v => Math.round(v * 10) / 10);
    const rails = railways.map(r => {
        points.lines.push(r.pts.map(xy));
        const pts = r.pts.map(p => xy(p).join(',')).join(' ');
        if (r.label) points.railways.push({ id: r.id, name: r.name, at: xy(r.label) });
        return `<polyline class="cw-railway-bed" points="${pts}"/><polyline class="cw-railway" points="${pts}"/>`;
    });
    // Named places that are not front cities, and those beyond the frame
    // pinned to its edge where the line from the middle leaves it.
    points.places = (scenario.map.places || []).map(([name, lat, lng, kind, pos]) => Object.assign(at([name, lat, lng]), { kind, pos: pos || null }));
    // The operations' arrows, rings and clashes, and each step's box: what
    // is drawn so far, which its bubble hangs under, clear of the arrows.
    const pt = ([lat, lng]) => { const [x, y] = xy([lat, lng]); return { x, y }; };
    points.operations = Object.fromEntries(Object.entries(scenario.map.operations || {}).map(([oid, op]) => {
        const seen = [];
        return [oid, op.steps.map(step => {
            const draw = step.draw.map(d => Object.assign({}, d, d.path ? { path: d.path.map(pt) } : {}, d.gather ? { gather: pt(d.gather) } : {}, d.clash ? { clash: pt(d.clash) } : {}));
            for (const d of draw) seen.push(...(d.path || [d.gather || d.clash]));
            const box = { x0: Math.min(...seen.map(p => p.x)) - 12, x1: Math.max(...seen.map(p => p.x)) + 12, y0: Math.min(...seen.map(p => p.y)) - 12, y1: Math.max(...seen.map(p => p.y)) + 16 };
            return { draw, box };
        })];
    }));
    const mid = [region.width / 2, region.height / 2];
    points.beyond = (scenario.map.beyond || []).map(([name, lat, lng]) => {
        const [x, y] = region.project(lat, lng);
        const dx = x - mid[0], dy = y - mid[1];
        const k = Math.min(Math.abs(mid[0] / (dx || 1e-9)), Math.abs(mid[1] / (dy || 1e-9)));
        const side = Math.abs(dx) * mid[1] >= Math.abs(dy) * mid[0] ? (dx > 0 ? 'east' : 'west') : (dy > 0 ? 'south' : 'north');
        return { name, side, x: Math.round((mid[0] + dx * k) * 10) / 10, y: Math.round((mid[1] + dy * k) * 10) / 10 };
    });
    // The terrain lies on the land, clipped to it, under history's areas and the waters.
    const landClip = /<defs><clipPath id="(emap-land-clip-[^"]*)">.*?<\/clipPath><\/defs>/.exec(region.svg);
    const base = landClip
        ? region.svg.replace(landClip[0], `${landClip[0]}\n${terrainSvg(region.project, region.width, region.height, landClip[1])}`)
        : region.svg;
    const end = base.lastIndexOf('</svg>');
    const svg = `${base.slice(0, end)}<g class="cw-railways" aria-hidden="true">${rails.join('')}</g>\n${base.slice(end)}`;
    const presented = presentEventControl(control, lang);
    const map = {
        svg, width: region.width, height: region.height, points,
        phases: presented ? presented.phases : [], sides: presented ? presented.sides : [],
    };
    cached.set(scenario, { control, map });
    return map;
}

module.exports = { warMap, mapOf, SCENARIOS, scenarioIn, wordsVersion };
