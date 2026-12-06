#!/usr/bin/env node
// Bake the named rivers of the event map.
//
// The base map (bake-event-basemap.js) carries the 50m river lines without
// names. A campaign is told by its rivers (the Vistula, the Oder, the
// Dnieper), so the rivers a reader meets in the prose are drawn in water
// colour and named on the map. Lines come from Natural Earth's 10m river
// centrelines (public domain) for the rivers listed in NAMES below; a few
// rivers the war articles need and Natural Earth lacks are sketched by hand
// in EXTRA (a handful of points each, good for a regional map only).
//
// Usage:
//   node scripts/bake-event-rivers.js <ne_10m_rivers_lake_centerlines.geojson>
// Source: https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/ne_10m_rivers_lake_centerlines.geojson
//
// Output scripts/content/event-rivers/event-rivers.json:
//   { "rivers": [{ "ko", "en", "rank", "lines": [[lng, lat, lng, lat, ...], ...] }] }
// The site reads the database document event-rivers, so publish the bake with
// the admin MCP: data_document_put key event-rivers, specPath
// content/event-rivers/event-rivers.json (expectedRevision from
// data_document_get). No deploy.
// rank is Natural Earth's scalerank (smaller = larger river; hand-drawn
// rivers get 9); coordinates are rounded to 2 decimals.

const fs = require('fs');
const path = require('path');

// Natural Earth name (name_en or name) → [Korean, English].
const NAMES = {
    Maas: ['뫼즈강', 'Meuse'],
    Danube: ['도나우강', 'Danube'], Volga: ['볼가강', 'Volga'], Dnieper: ['드네프르강', 'Dnieper'], Dnepre: ['드네프르강', 'Dnieper'],
    Oder: ['오데르강', 'Oder'], Elbe: ['엘베강', 'Elbe'], Vistula: ['비스와강', 'Vistula'], Neva: ['네바강', 'Neva'],
    Svir: ['스비리강', 'Svir'], 'Svir’': ['스비리강', 'Svir'], 'Zapadnaya Dvina': ['서드비나강', 'Western Dvina'],
    Dniester: ['드네스트르강', 'Dniester'], Don: ['돈강', 'Don'], Tisza: ['티서강', 'Tisza'], Tisa: ['티서강', 'Tisza'],
    Narva: ['나르바강', 'Narva'], Pripyat: ['프리퍄티강', 'Pripyat'], Donets: ['도네츠강', 'Donets'], Oka: ['오카강', 'Oka'],
    Desna: ['데스나강', 'Desna'], Prut: ['프루트강', 'Prut'], Kuban: ['쿠반강', 'Kuban'], Nemunas: ['네만강', 'Neman'],
    'Southern Bug': ['남부크강', 'Southern Bug'], Warta: ['바르타강', 'Warta'], Bug: ['부크강', 'Bug'], Seym: ['세임강', 'Seim'],
    Volkhov: ['볼호프강', 'Volkhov'], Khopr: ['호표르강', 'Khopyor'], Sava: ['사바강', 'Sava'], Drava: ['드라바강', 'Drava'],
    Drau: ['드라바강', 'Drava'], Kama: ['카마강', 'Kama'], Morava: ['모라바강', 'Morava'], Vltava: ['블타바강', 'Vltava'],
    Olt: ['올트강', 'Olt'], Mures: ['무레슈강', 'Mures'], Kura: ['쿠라강', 'Kura'], Velikaya: ['벨리카야강', 'Velikaya'],
    Msta: ['므스타강', 'Msta'], Rhine: ['라인강', 'Rhine'], Seine: ['센강', 'Seine'], Loire: ['루아르강', 'Loire'],
    Ebro: ['에브로강', 'Ebro'], Po: ['포강', 'Po'], Ural: ['우랄강', 'Ural'], Terek: ['테레크강', 'Terek'],
    Amur: ['아무르강', 'Amur'], Yalu: ['압록강', 'Yalu'], Tumen: ['두만강', 'Tumen'], Yangtze: ['양쯔강', 'Yangtze'],
    'Chang Jiang': ['양쯔강', 'Yangtze'], 'Huang He': ['황허강', 'Yellow River'], Mekong: ['메콩강', 'Mekong'],
    Songhua: ['쑹화강', 'Songhua'], Irtysh: ['이르티시강', 'Irtysh'], Ob: ['오비강', 'Ob'], Yenisey: ['예니세이강', 'Yenisei'],
    Lena: ['레나강', 'Lena'], Angara: ['안가라강', 'Angara'], Tigris: ['티그리스강', 'Tigris'], Euphrates: ['유프라테스강', 'Euphrates'],
    Nile: ['나일강', 'Nile'],
    Han: ['한강', 'Han'], Nakdong: ['낙동강', 'Nakdong'], Red: ['홍강', 'Red River'],
};

// Rivers Natural Earth's 10m set lacks, sketched from their towns: [lat, lng].
const EXTRA = [
    { ko: '솜강', en: 'Somme', line: [[49.82, 3.28], [49.9, 2.9], [49.92, 2.3], [50.1, 1.83], [50.2, 1.6]] },
    { ko: '엔강', en: 'Aisne', line: [[49.2, 4.9], [49.5, 4.36], [49.38, 3.9], [49.38, 3.32], [49.43, 2.85]] },
    { ko: '딜강', en: 'Dyle', line: [[50.6, 4.5], [50.72, 4.6], [50.88, 4.7], [51.03, 4.48]] },
    { ko: '아강', en: 'Aa', line: [[50.6, 2.05], [50.75, 2.25], [50.87, 2.2], [50.98, 2.13]] },
    { ko: '손강', en: 'Saône', line: [[47.8, 5.6], [47.3, 5.1], [46.8, 4.85], [46.3, 4.83], [45.75, 4.83]] },
    { ko: '오르느강', en: 'Orne', line: [[48.7, 0.0], [48.75, -0.02], [48.9, -0.45], [49.18, -0.36], [49.28, -0.25]] },
    { ko: '세니오강', en: 'Senio', line: [[44.1, 11.55], [44.28, 11.88], [44.42, 11.95], [44.55, 12.1]] },
    { ko: '산테르노강', en: 'Santerno', line: [[44.1, 11.38], [44.35, 11.7], [44.5, 11.85], [44.57, 11.95]] },
    { ko: '흐론강', en: 'Hron', line: [[48.8, 19.9], [48.73, 19.15], [48.57, 18.85], [48.2, 18.6], [47.82, 18.74]] },
    { ko: '나이세강', en: 'Neisse', line: [[50.9, 14.82], [51.15, 14.99], [51.5, 14.73], [51.95, 14.72], [52.07, 14.76]] },
    { ko: '필리차강', en: 'Pilica', line: [[50.7, 19.75], [51.1, 19.9], [51.4, 20.0], [51.62, 20.6], [51.86, 21.28]] },
    { ko: '나레프강', en: 'Narew', line: [[53.1, 23.2], [53.18, 22.07], [52.9, 21.5], [52.6, 21.1], [52.44, 20.68]] },
    { ko: '산강', en: 'San', line: [[49.45, 22.35], [49.78, 22.77], [50.1, 22.5], [50.4, 22.3], [50.73, 21.85]] },
    { ko: '베레지나강', en: 'Berezina', line: [[54.9, 28.4], [54.23, 28.5], [53.6, 28.9], [53.15, 29.23], [52.55, 30.2]] },
    { ko: '소시강', en: 'Sozh', line: [[54.2, 31.9], [53.7, 31.72], [53.1, 31.0], [52.43, 31.0], [51.95, 30.8]] },
    { ko: '테레크강', en: 'Terek', line: [[42.7, 44.6], [43.03, 44.68], [43.74, 44.65], [43.65, 45.6], [43.6, 46.6], [43.8, 47.4]] },
    { ko: '미우스강', en: 'Mius', line: [[48.1, 38.75], [47.75, 38.85], [47.4, 38.65], [47.2, 38.6]] },
    { ko: '몰로치나야강', en: 'Molochnaya', line: [[47.35, 35.65], [47.1, 35.5], [46.85, 35.37], [46.55, 35.3]] },
    { ko: '루가강', en: 'Luga', line: [[58.65, 30.6], [58.73, 29.85], [59.1, 29.2], [59.38, 28.6], [59.67, 28.3]] },
    { ko: '드루트강', en: 'Drut', line: [[54.45, 29.55], [54.0, 29.72], [53.6, 29.75], [53.3, 29.9], [53.08, 30.05]] },
    { ko: '프티치강', en: 'Ptich', line: [[53.75, 27.3], [53.45, 27.8], [53.15, 28.3], [52.9, 28.68], [52.5, 28.75], [52.1, 28.75]] },
    { ko: '프로냐강', en: 'Pronya', line: [[54.25, 30.6], [54.0, 30.65], [53.8, 30.8], [53.6, 30.95], [53.44, 31.0]] },
    { ko: '바샤강', en: 'Basya', line: [[54.05, 31.25], [53.81, 30.97], [53.7, 30.85]] },
    { ko: '루체사강', en: 'Luchesa', line: [[54.65, 30.45], [54.85, 30.25], [55.05, 30.15], [55.19, 30.2]] },
    { ko: '브주라강', en: 'Bzura', line: [[51.85, 19.4], [52.06, 19.2], [52.11, 19.94], [52.23, 20.24], [52.38, 20.2]] },
    { ko: '브르다강', en: 'Brda', line: [[53.95, 17.2], [53.7, 17.6], [53.6, 17.85], [53.4, 17.95], [53.15, 18.0], [53.12, 18.13]] },
    { ko: '비에프시강', en: 'Wieprz', line: [[50.5, 23.4], [50.98, 23.17], [51.25, 22.9], [51.45, 22.6], [51.64, 22.45], [51.55, 21.85]] },
    { ko: '브크라강', en: 'Wkra', line: [[53.2, 20.0], [53.0, 20.3], [52.75, 20.45], [52.5, 20.6], [52.45, 20.75]] },
    { ko: '시차라강', en: 'Shchara', line: [[53.2, 26.3], [52.85, 25.9], [52.95, 25.45], [53.09, 25.32], [53.25, 24.95], [53.42, 24.6]] },
    { ko: '할하강', en: 'Khalkha', line: [[47.3, 119.6], [47.5, 118.85], [47.62, 118.72], [47.74, 118.6], [47.85, 118.52], [47.98, 118.4], [48.05, 118.1], [47.95, 117.85]] },
    { ko: '끼꿍강', en: 'Ky Cung', line: [[21.6, 107.0], [21.75, 106.85], [21.85, 106.76], [22.0, 106.6], [22.2, 106.45], [22.35, 106.6]] },
];

const [, , source] = process.argv;
if (!source) {
    console.error('usage: node scripts/bake-event-rivers.js <ne_10m_rivers_lake_centerlines.geojson>');
    process.exit(1);
}
const round = n => Math.round(n * 100) / 100;
const flatten = coords => {
    const flat = [];
    let px = null;
    let py = null;
    for (const [lng, lat] of coords) {
        const x = round(lng);
        const y = round(lat);
        if (x === px && y === py) continue;
        flat.push(x, y);
        px = x; py = y;
    }
    return flat;
};
const byName = new Map();
for (const feature of JSON.parse(fs.readFileSync(source, 'utf8')).features) {
    const props = feature.properties || {};
    const pair = NAMES[props.name_en] || NAMES[props.name];
    if (!pair || !feature.geometry) continue;
    const key = pair[1];
    const river = byName.get(key) || { ko: pair[0], en: pair[1], rank: props.scalerank, lines: [] };
    river.rank = Math.min(river.rank, props.scalerank);
    const lines = feature.geometry.type === 'LineString' ? [feature.geometry.coordinates] : feature.geometry.coordinates;
    for (const line of lines) {
        const flat = flatten(line);
        if (flat.length >= 4) river.lines.push(flat);
    }
    byName.set(key, river);
}
for (const extra of EXTRA) {
    if (byName.has(extra.en)) continue;
    byName.set(extra.en, { ko: extra.ko, en: extra.en, rank: 9, lines: [flatten(extra.line.map(([lat, lng]) => [lng, lat]))] });
}
const rivers = [...byName.values()].sort((a, b) => a.rank - b.rank || a.en.localeCompare(b.en));
const out = path.join(__dirname, 'content', 'event-rivers', 'event-rivers.json');
fs.mkdirSync(path.dirname(out), { recursive: true });
const tmp = `${out}.tmp`;
fs.writeFileSync(tmp, JSON.stringify({ rivers }));
fs.renameSync(tmp, out);
console.log(`${rivers.length} rivers, ${rivers.reduce((n, r) => n + r.lines.length, 0)} lines, ${Math.round(fs.statSync(out).size / 1024)} KB`);
console.log(rivers.map(r => r.ko).join(' '));
