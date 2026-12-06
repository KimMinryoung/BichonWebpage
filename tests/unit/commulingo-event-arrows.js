const assert = require('node:assert/strict');
const { renderEventMapSvg } = require('../../data/commulingo/event-map-svg');
const label={ko:'검증',en:'Check'};
const locations=[{lat:40,lng:0,kind:'main',label},{lat:50,lng:20,label}];
// A movement arrow is one closed, filled shape: its tip is the route's end,
// it points the way the route runs, and a longer route gets a larger head
// up to a bound. A route of no length draws nothing.
const timeline=[.05,.5,8].map(d=>({geo:{kind:'arrow',points:[[45,5],[45,5+d]],variant:'axis'}}));
const {svg}=renderEventMapSvg(locations,'en','Check',timeline);
const arrows=[...svg.matchAll(/<g class="emap-geo" data-geo-num="\d+"><path class="emap-arrow is-axis" d="(M[^"]+Z)"\/>/g)];
assert.equal(arrows.length,3);
assert(!svg.includes('NaN'));
const spans=arrows.map(([,d])=>{
 const c=d.match(/-?\d+(?:\.\d+)?/g).map(Number);
 const pts=[];for(let i=0;i<c.length;i+=2)pts.push([c[i],c[i+1]]);
 const tip=pts.reduce((best,p)=>p[0]>best[0]?p:best);
 const ys=pts.map(p=>p[1]);
 const span=Math.max(...ys)-Math.min(...ys);
 assert(Math.abs(tip[1]-(Math.max(...ys)+Math.min(...ys))/2)<0.2,'eastward heads point east: the tip is on the axis');
 assert(pts.filter(p=>p[0]===tip[0]).length===1,'one tip');
 assert(span<=20,'long routes have bounded heads');
 return span;
});
assert(spans[0]<spans[1]&&spans[1]<spans[2]);
const zero=renderEventMapSvg(locations,'en','Check',[{geo:{kind:'arrow',points:[[45,5],[45,5]]}}]).svg;
assert(!zero.includes('NaN'));assert(!zero.includes('class="emap-arrow'));
// A curved route passes through its waypoints: the shape reaches the last one.
const bent=renderEventMapSvg(locations,'en','Check',[{geo:{kind:'arrow',points:[[42,2],[46,6],[44,12]],variant:'red'}}]).svg;
assert.match(bent,/<path class="emap-arrow is-red" d="M[^"]+Z"\/>/);
// A decision plate: one phase of the control areas is not needed to draw;
// the arrows carry their names and a planned move is marked.
const { renderPlateSvg } = require('../../data/commulingo/event-map-svg');
const plate=renderPlateSvg(locations,'en',null,{title:label,arrows:[
 {variant:'axis',planned:true,label:{ko:'갑',en:'First'},points:[[44,4],[45,8]]},
 {variant:'red',points:[[46,12],[45,9]]}]},'check-plan');
assert.match(plate.svg,/class="emap-arrow is-axis is-planned"/);
assert.match(plate.svg,/class="emap-arrow is-red"/);
assert.match(plate.svg,/<text class="eplate-label is-move"[^>]*>First</);
assert(plate.height<=plate.width*0.8+1,'a plate is never taller than four fifths of its width');
assert.equal(renderPlateSvg(locations,'en',null,{title:label,arrows:[]},'none'),null);
// A third side: its own colour for arrows, and marks for positions held.
const held=renderPlateSvg(locations,'en',null,{title:label,arrows:[{variant:'purple',points:[[44,4],[45,8]]}],
 marks:[{point:[44.5,6],label:{ko:'봉기군',en:'Insurgents'},variant:'purple'}]},'check-marks');
assert.match(held.svg,/class="emap-arrow is-purple"/);
assert.match(held.svg,/<rect class="eplate-mark is-purple"/);
assert.match(held.svg,/>Insurgents</);
assert.match(renderPlateSvg(locations,'en',null,{title:label,marks:[{point:[44.5,6],label:{ko:'갑',en:'Held'}}]},'only-marks').svg,/eplate-mark is-neutral/);
// Place labels: a far-away label keeps its spot beside its marker; near
// ones move round their markers without covering each other or a marker.
const labelBoxes = svg => [...svg.matchAll(/<text class="emap-label[^"]*" x="([\d.]+)" y="([\d.]+)" text-anchor="(\w+)"[^>]*>([^<]+)/g)]
    .map(m => {
        const w = Array.from(m[4]).reduce((sum, ch) => sum + (ch.charCodeAt(0) > 0x2e80 ? 17 : 9), 0);
        const x = Number(m[1]);
        const x0 = m[3] === 'start' ? x : m[3] === 'end' ? x - w : x - w / 2;
        return { text: m[4], x, y: Number(m[2]), x0, x1: x0 + w, y0: Number(m[2]) - 13, y1: Number(m[2]) + 4 };
    });
const markerXYs = svg => [...svg.matchAll(/<circle class="emap-marker[^"]*" cx="([\d.]+)" cy="([\d.]+)"/g)].map(m => [Number(m[1]), Number(m[2])]);
const spread = renderEventMapSvg([
    { lat: 55.75, lng: 37.62, label: { en: 'Moscow' } }, { lat: 55.3, lng: 38.4, label: { en: 'Kolomna' } },
    { lat: 55.9, lng: 38.1, label: { en: 'Sergiyev Posad' } },
    { lat: 52.29, lng: 104.28, label: { en: 'Irkutsk' } }, { lat: 43.12, lng: 131.89, label: { en: 'Vladivostok' } },
], 'en', 'Labels', []).svg;
const boxes = labelBoxes(spread);
const irkutsk = boxes.find(b => b.text === 'Irkutsk');
assert(markerXYs(spread).some(([x, y]) => Math.abs(y + 4 - irkutsk.y) < 0.2 && Math.abs(x + 9 - irkutsk.x) < 0.2),
    'a label with no neighbour stays beside its marker');
boxes.forEach((a, i) => boxes.slice(i + 1).forEach(b => assert(
    Math.min(a.x1, b.x1) <= Math.max(a.x0, b.x0) || Math.min(a.y1, b.y1) <= Math.max(a.y0, b.y0),
    `${a.text} and ${b.text} do not overlap`)));
for (const b of boxes) {
    assert(markerXYs(spread).every(([x, y]) => !(x > b.x0 + 2 && x < b.x1 - 2 && y > b.y0 + 2 && y < b.y1 - 2)),
        `${b.text} covers no marker`);
}
// Zooming out: the geography is nested and drawn past the frame.
const surround = spread.match(/data-surround="([-\d. ]+)"/);
assert(surround, 'the map carries its surround');
const [sx, sy, sw, sh] = surround[1].split(' ').map(Number);
assert(sx < 0 && sy < 0 && sw > 720 && sh > 0, 'the surround contains the frame');
assert.match(spread, /<svg class="emap-world" x="0" y="0" width="720"/);
console.log('event arrows: filled shapes, direction, sizing, degenerate routes and decision plates OK');
