// 「지하 인쇄소」의 화면: Three.js로 그린 단면 모형(집·굴·마구간 속 기계 방), 입력, 대사창, 소리.
// 규칙은 underground-press-engine.js가 돌리고, 여기서는 그 상태와 사건을 그린다.
// 모형은 모두 코드로 만든 상자·원기둥 조합이고 소리는 Web Audio로 만든다(외부 파일 없음).
import * as THREE from './vendor/three-0.188.0.module.min.js';

const G = window.UndergroundPress, BASE = window.UndergroundPressScript, EN = document.documentElement.lang === 'en';
const S = EN ? Object.assign({}, BASE, BASE.en) : BASE, K = G.K;
const say = (name, ...values) => S.words[name].replace(/\{(\d)\}/g, (m, i) => values[i]);
const nightName = i => EN ? S.nightNames[i] : [S.nights[i].name, S.nights[i].date];
const $ = id => document.getElementById(id);
const stage = $('upStage');
const dev = stage.dataset.dev === '1';
const coarse = matchMedia('(pointer: coarse)').matches;
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const lerp = (a, b, k) => a + (b - a) * k;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const R = Math.random;

// ── Shapes and paints.
const mat = (color, more) => new THREE.MeshLambertMaterial(Object.assign({ color, flatShading: true }, more));
const glow = (color, more) => new THREE.MeshBasicMaterial(Object.assign({ color }, more));
const M = {
    soil: mat(0x6b5139), soil2: mat(0x7a6045), sand: mat(0xb39a6c), cement: mat(0x8f8c84), oak: mat(0x7d5c38), oak2: mat(0x5d4329),
    floor: mat(0x8a6b48), plaster: mat(0xd9cdb4), plaster2: mat(0xc4b69a), stone: mat(0xa89c86), cobble: mat(0x6f6a62), yard: mat(0x8d7c5e),
    iron: mat(0x23282b), iron2: mat(0x38423c), steel: mat(0x9aa0a4), brass: mat(0xc9a54a), ink: mat(0x16171a),
    paper: mat(0xf2ecdb), ream: mat(0xd6b67e), wood: mat(0x6e4c33), wood2: mat(0x4a3424), cloth: mat(0x7b2f2a), cloth2: mat(0x3f5a6a),
    hay: mat(0xc9aa55), sack: mat(0xb9a988), horse: mat(0x5a3d2a), horse2: mat(0x2b2422), hood: mat(0x1d1d20), skin: mat(0xd9a784), boots: mat(0x1f1c1a),
    blouse: mat(0x6f7f8c), apron: mat(0x3b3f45), cap: mat(0x2c2f36), police: mat(0x15171c), cord: mat(0xd9822a), papakha: mat(0xefe6d2), coatCab: mat(0xd2bc8c), beard: mat(0x18130f), sash: mat(0xa21e2a),
    eye: glow(0xffe9b0), roof: mat(0x9c8f78), dark: mat(0x1c2030), red: mat(0xa21e2a), derrick: mat(0x8a7a66), derrick2: mat(0x5a4d42),
    lampWarm: new THREE.MeshLambertMaterial({ color: 0x55492a, emissive: 0xffb84a, emissiveIntensity: 1.6 }),
    lampWhite: new THREE.MeshLambertMaterial({ color: 0x889088, emissive: 0xeaffe0, emissiveIntensity: 2 }),
    window: new THREE.MeshLambertMaterial({ color: 0x3a3524, emissive: 0xd9a24a, emissiveIntensity: 0.5 }),
};
const unitBox = new THREE.BoxGeometry(1, 1, 1);
const unitCyl = new THREE.CylinderGeometry(1, 1, 1, 14);
const unitCone = new THREE.ConeGeometry(1, 1, 8);
function mesh(geo, m, sx, sy, sz, x, y, z, parent) {
    const o = new THREE.Mesh(geo, m); o.scale.set(sx, sy, sz); o.position.set(x || 0, y || 0, z || 0); o.castShadow = true; o.receiveShadow = true;
    if (parent) parent.add(o); return o;
}
const box = (w, h, d, m, x, y, z, parent) => mesh(unitBox, m, w, h, d, x, y, z, parent);
const cyl = (r, h, m, x, y, z, parent) => mesh(unitCyl, m, r, h, r, x, y, z, parent);
const cone = (r, h, m, x, y, z, parent) => mesh(unitCone, m, r, h, r, x, y, z, parent);
// A box given by its corners: easier for walls and slabs of earth.
const slab = (x0, x1, y0, y1, z0, z1, m, parent) => box(x1 - x0, y1 - y0, z1 - z0, m, (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, parent);
function label(text, w, h, color, bg, font) {
    const c = document.createElement('canvas'); c.width = 512; c.height = Math.max(32, Math.round(512 * h / w));
    const x = c.getContext('2d');
    if (bg) { x.fillStyle = bg; x.fillRect(0, 0, c.width, c.height); }
    x.fillStyle = color; x.font = `bold ${Math.round(c.height * 0.56)}px ${font || 'serif'}`; x.textAlign = 'center'; x.textBaseline = 'middle';
    x.fillText(text, c.width / 2, c.height / 2 + c.height * 0.04, c.width * 0.92);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
    return new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshLambertMaterial({ map: t, transparent: !bg }));
}

// ── The stage. x runs along the two lots (the lane on the left, the house, the yard, the stables), z comes towards the eye,
// and the near side (z = 0) is cut away, so the passage under the yard shows in the earth.
const canvas = $('upCanvas');
let renderer;
try { renderer = new THREE.WebGLRenderer({ canvas, antialias: !coarse, powerPreference: 'high-performance' }); } catch (error) { renderer = null; }
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(30, 1.6, 1, 400);
const hemi = new THREE.HemisphereLight(0x8090c0, 0x30283a, 0.9);
const moon = new THREE.DirectionalLight(0x9db4e8, 1.1);
moon.position.set(-18, 30, 16); moon.target.position.set(-4, 0, -4);
const fill = new THREE.DirectionalLight(0xb8a890, 0.7); fill.position.set(4, 6, 30); fill.target.position.set(-4, -1, -4);
scene.add(hemi, moon, moon.target, fill, fill.target);
scene.background = new THREE.Color(0x0b1020);
const world = new THREE.Group(); scene.add(world);
const BOX = { x0: -21, x1: 13.4, y0: -3, y1: 4.2, z0: -9, z1: 0.4 };
const SOUND_AT = new THREE.Vector3(-10.3, 0, -4);   // where the house's noise is drawn from
const P = {
    door: [-16.5, -4], doorIn: [-14.8, -4], cupboard: [-5.75, -1.5], houseStack: [-7.6, -1.6], houseReams: [-7.7, -4.2],
    shaft: [4.8, -1.3], pile: [8.35, -2.9], reams: [5.1, -3.5], machine: [6.5, -2.9],
};

function buildEarth() {
    // The back of the block, whole; the near strip leaves the passage and its two shafts open to the eye.
    slab(-21, 13.4, -3, -0.02, -13, -2.6, M.soil, world);
    slab(-21, -16, -3, -0.02, -2.6, 2.2, M.soil, world);                 // under the lane, which runs on past the cut
    slab(-16, -6.4, -3, -0.02, -2.6, 0, M.soil, world);
    slab(-6.4, 5.4, -3, -2.1, -2.6, 0, M.soil2, world);                  // under the passage
    slab(-5.1, 4.2, -0.5, -0.02, -2.6, 0, M.soil, world);               // the yard's earth over it
    slab(5.4, 13.4, -3, -0.02, -2.6, 0, M.soil, world);
    slab(-21, 13.4, -1.25, -1.15, -2.62, -2.58, M.sand, world);          // a seam of sand, to read the cut as earth
    [[-16, -6.4], [5.4, 13.4]].forEach(([a, b]) => slab(a, b, -1.25, -1.15, -0.02, 0.02, M.sand, world));
    // The passage: cement on the back and floor, oak frames along it, as the printer Sturua tells it.
    slab(-6.4, 5.4, -2.1, -0.5, -2.62, -2.5, M.cement, world);
    slab(-6.4, 5.4, -2.12, -2.04, -2.5, 0, M.cement, world);
    for (let x = -4.6; x <= 4.2; x += 1.45) { box(0.16, 1.56, 0.16, M.oak, x, -1.3, -2.36, world); box(0.16, 1.56, 0.16, M.oak, x, -1.3, -0.14, world); box(0.2, 0.14, 2.4, M.oak2, x, -0.6, -1.25, world); }
    [-6.3, -5.2, 4.3, 5.3].forEach(x => slab(x - 0.05, x + 0.05, -2.1, -0.02, -2.5, -0.1, M.cement, world));
    [[-6.1, -5.4], [4.5, 5.2]].forEach(([a, b]) => { for (let y = -1.8; y < -0.1; y += 0.34) box(b - a, 0.05, 0.08, M.oak, (a + b) / 2, y, -2.42, world); box(0.07, 2, 0.07, M.oak2, a, -1.05, -2.42, world); box(0.07, 2, 0.07, M.oak2, b, -1.05, -2.42, world); });
}
function buildLane() {
    slab(-21, -16, -0.02, 0.04, -13, 2.2, M.cobble, world);
    const stones = new THREE.InstancedMesh(unitBox, M.stone, 150), m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3();
    let seed = 7; const r = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    for (let i = 0; i < 150; i += 1) { p.set(-20.8 + r() * 4.6, 0.05, -12.8 + r() * 14.8); s.set(0.3 + r() * 0.3, 0.03, 0.25 + r() * 0.25); stones.setMatrixAt(i, m4.compose(p, q, s)); }
    stones.receiveShadow = true; world.add(stones);
    // The lane's lamp, and the far side: a blank wall of the neighbours.
    const post = new THREE.Group(); post.position.set(-20.3, 0, -7.4); world.add(post);
    cyl(0.07, 3.2, M.iron, 0, 1.6, 0, post); box(0.5, 0.06, 0.06, M.iron, 0.22, 3.1, 0, post); box(0.3, 0.4, 0.3, M.lampWarm, 0.45, 2.85, 0, post); cone(0.26, 0.2, M.iron, 0.45, 3.14, 0, post);
    const l = new THREE.PointLight(0xffb060, 26, 13, 1.7); l.position.set(-19.8, 2.8, -7.4); world.add(l);
    slab(-21.4, -21, 0, 2.4, -13, 2.2, M.plaster2, world);
}
function buildHouse() {
    const g = new THREE.Group(); world.add(g);
    slab(-15.6, -5, -0.02, 0.05, -8, 0, M.floor, g);
    for (let z = -7.4; z < 0; z += 0.8) slab(-15.6, -6.4, 0.05, 0.056, z, z + 0.03, M.wood2, g);
    slab(-15.9, -4.7, 0, 3.1, -8.3, -8, M.plaster, g);                    // back wall
    slab(-5, -4.7, 0, 3.1, -8, 0, M.plaster, g);                          // the wall towards the yard
    slab(-15.9, -15.6, 0, 1, -8, -4.7, M.plaster2, g); slab(-15.9, -15.6, 0, 1, -3.3, 0, M.plaster2, g);   // the lane wall, cut low
    box(0.34, 2.3, 0.16, M.wood2, -15.75, 1.15, -4.7, g); box(0.34, 2.3, 0.16, M.wood2, -15.75, 1.15, -3.3, g); box(0.34, 0.16, 1.56, M.wood2, -15.75, 2.36, -4, g);
    const plate = label('1-я Параллельная · 102', 1.5, 0.3, '#f4efe0', '#27406e', 'sans-serif'); plate.position.set(-15.92, 1.62, -2.3); plate.rotation.y = -Math.PI / 2; g.add(plate);
    const plate2 = label('1-я Параллельная · 102', 1.9, 0.38, '#f4efe0', '#27406e', 'sans-serif'); plate2.position.set(-12.2, 2.75, -7.98); g.add(plate2);
    const door = new THREE.Group(); door.position.set(-15.75, 0, -4.62); g.add(door); box(0.1, 2.1, 1.24, M.wood, 0, 1.05, 0.62, door); box(0.05, 0.14, 0.05, M.brass, -0.08, 1.05, 1.1, door);
    // Windows in the back wall, shuttered: only cracks of light.
    [-13.4, -9.6].forEach(x => { box(1.1, 1.3, 0.06, M.wood2, x, 1.75, -7.97, g); box(0.04, 1.2, 0.07, M.window, x, 1.75, -7.95, g); });
    // The compositors' frames: sloping cases of type.
    [-13.2, -11.2].forEach(x => {
        box(1.5, 0.9, 0.7, M.wood2, x, 0.45, -7.4, g);
        const lower = box(1.5, 0.08, 0.85, M.wood, x, 1.02, -7.35, g); lower.rotation.x = 0.35;
        const upper = box(1.5, 0.08, 0.7, M.wood, x, 1.5, -7.72, g); upper.rotation.x = 0.95;
        for (let i = 0; i < 6; i += 1) for (let j = 0; j < 3; j += 1) { const c = box(0.2, 0.03, 0.2, i % 2 === j % 2 ? M.steel : M.ink, x - 0.6 + i * 0.24, 1.0 + j * 0.085, -7.1 - j * 0.24, g); c.rotation.x = 0.35; }
    });
    // A line of proofs drying, the table with its kerosene lamp and samovar, the bunks: the printers live here and do not go out.
    box(7.6, 0.02, 0.02, M.ink, -10.4, 2.5, -7.8, g);
    for (let i = 0; i < 7; i += 1) box(0.5, 0.7, 0.02, M.paper, -13.6 + i * 1.02, 2.14, -7.8, g).rotation.z = (i % 3 - 1) * 0.04;
    box(2, 0.1, 1.1, M.wood, -10.6, 0.8, -4.6, g); [[-11.5, -5.05], [-9.7, -5.05], [-11.5, -4.15], [-9.7, -4.15]].forEach(([x, z]) => box(0.1, 0.8, 0.1, M.wood2, x, 0.4, z, g));
    cyl(0.12, 0.22, M.brass, -10.9, 0.96, -4.6, g); box(0.14, 0.26, 0.14, M.lampWarm, -10.9, 1.2, -4.6, g);
    cyl(0.2, 0.4, M.brass, -10.0, 1.05, -4.7, g); cyl(0.07, 0.2, M.brass, -10.0, 1.35, -4.7, g);
    box(0.7, 0.02, 0.5, M.paper, -10.5, 0.86, -4.3, g);
    [-7.2, -5.9].forEach(z => { box(2.1, 0.5, 0.95, M.wood2, -14.3, 0.25, z, g); box(2.0, 0.14, 0.9, M.cloth2, -14.3, 0.57, z, g); box(0.45, 0.14, 0.6, M.paper, -15.05, 0.68, z, g); });
    box(0.5, 0.9, 0.5, M.iron, -6.0, 0.45, -7.3, g); cyl(0.09, 2.2, M.iron, -6.0, 2, -7.3, g);   // the stove
    [[-14.9, -1.0], [-14.2, -0.8], [-14.7, -1.8]].forEach(([x, z]) => barrel(x, z, g));          // kerosene barrels by the door: paper comes in them, sheets go out
    const lamp = new THREE.PointLight(0xffb45a, 22, 12, 1.6); lamp.position.set(-10.9, 1.7, -4.4); g.add(lamp);
    // The wall cupboard: its floor is the trapdoor, a block of concrete that sinks into the cellar.
    const cup = new THREE.Group(); cup.position.set(-5.75, 0, -1.5); g.add(cup);
    box(1.2, 2.4, 0.08, M.wood2, 0, 1.2, -1.04, cup); box(1.2, 2.4, 0.08, M.wood2, 0, 1.2, 1.04, cup); box(1.3, 0.08, 2.16, M.wood2, 0, 2.44, 0, cup);
    [1.9, 1.3].forEach(y => box(0.5, 0.04, 2, M.wood, 0.3, y, 0, cup));
    for (let i = 0; i < 5; i += 1) box(0.3, 0.26, 0.22, [M.cloth, M.cloth2, M.sack][i % 3], 0.3, 1.46, -0.8 + i * 0.4, cup);
    const leaves = [-1, 1].map(k => { const leaf = new THREE.Group(); leaf.position.set(-0.6, 0, k * 1.0); box(0.06, 2.3, 1.0, M.wood, 0, 1.2, -k * 0.5, leaf); cup.add(leaf); return leaf; });
    const hatch = box(1.06, 0.16, 1.9, M.cement, 0, -0.03, 0, cup);
    return { door, leaves, hatch, lamp };
}
function barrel(x, z, parent, y) {
    const g = new THREE.Group(); g.position.set(x, y || 0.05, z); parent.add(g);
    cyl(0.3, 0.8, M.oak, 0, 0.4, 0, g); [0.14, 0.4, 0.66].forEach(h => cyl(0.31, 0.05, M.iron, 0, h, 0, g));
    return g;
}
function horse(m) {
    const g = new THREE.Group();
    box(1.5, 0.6, 0.5, m, 0, 1.25, 0, g); box(0.34, 0.8, 0.34, m, 0.82, 1.75, 0, g).rotation.z = -0.5; box(0.55, 0.3, 0.3, m, 1.12, 2.02, 0, g);
    [[-0.55, -0.16], [-0.55, 0.16], [0.55, -0.16], [0.55, 0.16]].forEach(([x, z]) => box(0.14, 0.95, 0.14, m, x, 0.48, z, g));
    box(0.1, 0.7, 0.1, M.horse2, -0.8, 1.15, 0, g).rotation.z = -0.3;
    return g;
}
function wheel(r, x, z, parent) {
    const w = new THREE.Group(); w.position.set(x, r, z); parent.add(w);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(r, r * 0.08, 6, 18), M.wood2); w.add(rim);
    for (let i = 0; i < 4; i += 1) box(r * 2, r * 0.07, 0.04, M.wood, 0, 0, 0, w).rotation.z = i * Math.PI / 4;
    return w;
}
function buildStables() {
    const g = new THREE.Group(); world.add(g);
    slab(-0.3, 13.4, -0.02, 0.05, -8.6, 0, M.yard, g);
    slab(-0.3, 13.4, 0, 3.3, -8.9, -8.6, M.stone, g); slab(13.1, 13.4, 0, 3.3, -8.6, 0, M.stone, g);   // back and far walls, whole
    slab(-0.3, 0, 0, 1.1, -8.6, 0, M.stone, g);                                                        // towards the yard, cut low
    // The room in the middle that no door opens on: walls whole at the back and far side, cut low towards the eye.
    slab(4, 9.3, 0.05, 0.1, -4.6, -0.3, M.cement, g);
    slab(4, 9.3, 0, 2.9, -4.9, -4.6, M.plaster2, g); slab(9.3, 9.6, 0, 2.9, -4.9, -0.3, M.plaster2, g);
    slab(3.7, 4, 0, 1.15, -4.9, -0.3, M.plaster2, g); slab(3.7, 9.6, 0, 0.5, -0.3, 0, M.plaster2, g);
    // Fodder on the yard side: sacks of oats and barley, a bin, hay heaped against the room's wall.
    for (let i = 0; i < 7; i += 1) box(0.9, 0.42, 0.56, M.sack, 1.0 + (i % 2) * 1.0, 0.26 + Math.floor(i / 2) * 0.42, -1.2 - (i % 3) * 0.2, g).rotation.y = (i % 3 - 1) * 0.15;
    box(1.8, 0.9, 1.1, M.wood, 1.6, 0.5, -3.6, g); box(1.7, 0.06, 1.0, M.hay, 1.6, 0.94, -3.6, g);
    [[2.6, -6.6, 1.5], [1.2, -7.2, 1.1], [3.2, -5.2, 0.9], [6.2, -5.8, 1.3], [8.0, -5.6, 1.0]].forEach(([x, z, r]) => { const h = mesh(new THREE.IcosahedronGeometry(1, 0), M.hay, r, r * 0.7, r, x, r * 0.45, z, g); h.rotation.y = x; });
    // The stalls behind the room, and the carriage shed on the far side.
    [6.4, 8.6].forEach((x, i) => { const h = horse(i ? M.horse2 : M.horse); h.position.set(x, 0.05, -7.4); h.rotation.y = Math.PI; g.add(h); box(0.1, 1.3, 2.2, M.wood2, x + 1.15, 0.65, -7.5, g); });
    box(4.4, 0.4, 0.5, M.wood, 7.4, 0.9, -8.3, g); box(4.3, 0.1, 0.44, M.hay, 7.4, 1.12, -8.3, g);
    const cart = new THREE.Group(); cart.position.set(11.4, 0, -3.4); cart.rotation.y = Math.PI / 2; g.add(cart);
    box(2.6, 0.2, 1.3, M.wood, 0, 1.0, 0, cart); [-1, 1].forEach(k => { box(2.6, 0.5, 0.06, M.wood2, 0, 1.3, k * 0.62, cart); wheel(0.75, 0, k * 0.78, cart); box(2.2, 0.08, 0.08, M.wood2, 2.3, 0.9, k * 0.4, cart); });
    box(0.5, 0.9, 0.5, M.wood2, 12.2, 0.45, -7.4, g); cyl(0.24, 0.5, M.oak, 10.6, 0.3, -7.6, g);
    const sign = label('ОВЕСЪ · ЯЧМЕНЬ · СѢНО', 3.4, 0.5, '#2a2420', '#c9b98f'); sign.position.set(2.2, 2.5, -8.58); g.add(sign);
    // The press.
    const press = new THREE.Group(); press.position.set(P.machine[0], 0.1, P.machine[1]); g.add(press);
    [-0.72, 0.72].forEach(z => { box(3.3, 0.9, 0.12, M.iron2, 0, 0.5, z, press); box(0.7, 1.3, 0.14, M.iron2, 0, 1.35, z, press); box(0.3, 0.3, 0.2, M.iron, -1.5, 0.15, z, press); box(0.3, 0.3, 0.2, M.iron, 1.5, 0.15, z, press); });
    box(3.3, 0.1, 1.4, M.iron, 0, 0.9, 0, press);
    const bed = new THREE.Group(); bed.position.y = 1.0; press.add(bed); box(1.5, 0.12, 1.25, M.steel, 0, 0, 0, bed); box(1.2, 0.05, 1.0, M.ink, 0, 0.08, 0, bed);
    const drum = new THREE.Group(); drum.position.set(0, 1.55, 0); press.add(drum);
    const roll = cyl(0.42, 1.3, M.steel, 0, 0, 0, drum); roll.rotation.x = Math.PI / 2; box(0.86, 0.5, 1.2, M.paper, 0, 0.22, 0, drum).scale.y = 0.02;
    const fly = new THREE.Group(); fly.position.set(-1.25, 1.0, 0.92); press.add(fly);
    fly.add(new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.07, 8, 22), M.iron)); for (let i = 0; i < 3; i += 1) box(1.24, 0.07, 0.05, M.iron, 0, 0, 0, fly).rotation.z = i * Math.PI / 3;
    cyl(0.08, 0.3, M.steel, -1.25, 1.0, 0.8, press).rotation.x = Math.PI / 2;
    const board = box(1.5, 0.05, 1.3, M.wood, -0.95, 2.02, 0, press); board.rotation.z = -0.22; box(0.9, 0.06, 1.0, M.paper, -1.05, 2.1, 0, press).rotation.z = -0.22;
    const rake = new THREE.Group(); rake.position.set(0.6, 1.25, 0); press.add(rake); for (let i = 0; i < 5; i += 1) box(1.05, 0.03, 0.03, M.wood, 0.52, 0, -0.5 + i * 0.25, rake);
    box(1.2, 0.08, 1.2, M.wood, 1.85, 0.62, 0, press); box(0.1, 0.6, 0.1, M.wood2, 1.4, 0.3, -0.5, press); box(0.1, 0.6, 0.1, M.wood2, 2.3, 0.3, 0.5, press);
    const makers = label('AUGSBURG', 1.3, 0.2, '#d9b860', '#23282b'); makers.position.set(0.9, 0.52, 0.79); press.add(makers);
    box(0.5, 0.3, 0.9, M.wood2, -1.6, 0.25, 0, press);   // the feeder's step
    // The spirit lamp with its mantle: a white light, and the only one in the room.
    box(0.05, 0.05, 0.9, M.iron, 6.7, 2.7, -4.2, g); cyl(0.09, 0.2, M.brass, 6.7, 2.55, -3.8, g); const mantle = box(0.16, 0.22, 0.16, M.lampWhite, 6.7, 2.36, -3.8, g);
    const lamp = new THREE.PointLight(0xeaffe2, 30, 11, 1.5); lamp.position.set(6.7, 2.2, -3.4); g.add(lamp);
    return { bed, drum, fly, rake, lamp, mantle };
}
function buildYard() {
    slab(-4.7, -0.3, -0.02, 0.05, -8.6, 0, M.yard, world);
    slab(-4.7, -0.3, 0, 2.4, -8.9, -8.6, M.stone, world);
    cyl(0.5, 0.7, M.stone, -2.6, 0.35, -6.4, world); cyl(0.4, 0.06, M.dark, -2.6, 0.71, -6.4, world);   // a well
    box(0.1, 2.0, 0.1, M.wood2, -3.1, 1.0, -6.4, world); box(0.1, 2.0, 0.1, M.wood2, -2.1, 1.0, -6.4, world); box(1.2, 0.1, 0.1, M.wood2, -2.6, 2.0, -6.4, world);
    box(0.5, 0.5, 0.5, M.wood, -1.3, 0.3, -2.2, world); box(0.5, 0.5, 0.5, M.wood, -1.5, 0.3, -3.0, world);
}
function derrick(x, z, h, parent) {
    // A wooden derrick of the Baku fields: four legs leaning in, boarded round, a shed at the foot.
    const g = new THREE.Group(); g.position.set(x, 0, z); parent.add(g);
    const body = mesh(new THREE.CylinderGeometry(0.16, 1, 1, 4).rotateY(Math.PI / 4), M.derrick, h * 0.2, h, h * 0.2, 0, h / 2, 0, g); body.castShadow = false;
    box(h * 0.12, h * 0.05, h * 0.12, M.derrick2, 0, h + h * 0.025, 0, g);
    for (let i = 1; i < 5; i += 1) box(h * 0.2 * (1 - i / 5.4) * 1.45, 0.1, h * 0.2 * (1 - i / 5.4) * 1.45, M.derrick2, 0, h * i / 5, 0, g);
    box(h * 0.3, h * 0.16, h * 0.22, M.derrick2, h * 0.24, h * 0.08, 0, g);
    return g;
}
function buildTown() {
    // Behind the lots: flat roofs of the quarter, a minaret, and the derricks of the oilfields.
    let seed = 11; const r = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    for (let x = -24; x < 16; ) { const w = 3 + r() * 3, h = 2.2 + r() * 1.4; const b = slab(x, x + w - 0.2, 0, h, -15.4, -13.2, r() < 0.5 ? M.plaster2 : M.stone, world); b.castShadow = false; slab(x - 0.1, x + w - 0.1, h, h + 0.2, -15.5, -13.1, M.roof, world); if (r() < 0.55) box(0.5, 0.7, 0.05, M.window, x + w / 2, h * 0.55, -13.17, world); x += w; }
    slab(-30, 22, -0.4, 0, -40, -13, M.dark, world);
    const mn = new THREE.Group(); mn.position.set(-12.5, 0, -16.6); world.add(mn);
    cyl(0.6, 8, M.plaster, 0, 4, 0, mn); cyl(1.0, 0.25, M.stone, 0, 6.6, 0, mn); cyl(0.46, 1.4, M.plaster, 0, 8.6, 0, mn); cone(0.62, 1.5, M.cloth2, 0, 10, 0, mn); cyl(0.03, 0.7, M.brass, 0, 11, 0, mn);
    const dome = mesh(new THREE.SphereGeometry(1, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), M.cloth2, 2.4, 1.9, 2.4, -8.6, 4, -17.4, world); slab(-11, -6.2, 0, 4, -19.6, -15.6, M.plaster, world); dome.castShadow = false;
    // The Maiden Tower of the old town, and one well that takes fire on some nights.
    const tower = new THREE.Group(); tower.position.set(10.5, 0, -18.5); world.add(tower);
    cyl(2.3, 9.5, M.stone, 0, 4.75, 0, tower); box(2, 8.6, 3.4, M.stone, 2.4, 4.3, 0, tower); for (let i = 0; i < 6; i += 1) cyl(2.34, 0.12, M.plaster2, 0, 1.4 + i * 1.4, 0, tower);
    const blaze = new THREE.Group(); blaze.position.set(1.2, 12, -20); blaze.visible = false; world.add(blaze);
    const flame = mesh(unitCone, glow(0xff8a2a, { transparent: true, opacity: 0.9 }), 1.6, 9, 1.6, 0, 4.5, 0, blaze); flame.castShadow = false;
    const flame2 = mesh(unitCone, glow(0xffe08a, { transparent: true, opacity: 0.9 }), 0.8, 6, 0.8, 0, 3, 0, blaze); flame2.castShadow = false;
    const smokeCol = mesh(unitCyl, glow(0x2a2422, { transparent: true, opacity: 0.6 }), 2.2, 10, 2.2, 0.8, 13, 0, blaze); smokeCol.castShadow = false;
    const blazeLight = new THREE.PointLight(0xff5a20, 0, 80, 1.2); blazeLight.position.set(1.2, 16, -18); world.add(blazeLight);
    built.blaze = { g: blaze, flame, flame2, light: blazeLight };
    [[-19.5, -18, 9], [-3, -17.5, 10.5], [1.2, -20, 12], [5.4, -17, 9.5], [9.6, -19.5, 11.5], [13, -17, 9], [-16, -22, 12], [-1, -24, 13], [8, -25, 14], [17, -22, 12], [-24, -21, 11]].forEach(([x, z, h]) => derrick(x, z, h, world));
}

// ── People, the cab.
function figure(coat, hat, more) {
    const g = new THREE.Group();
    box(0.22, 0.8, 0.24, M.boots, -0.14, 0.4, 0, g); box(0.22, 0.8, 0.24, M.boots, 0.14, 0.4, 0, g);
    box(0.56, 0.78, 0.36, coat, 0, 1.2, 0, g); box(0.3, 0.3, 0.3, M.skin, 0, 1.76, 0, g); box(0.36, 0.16, 0.36, hat, 0, 1.98, 0, g);
    const arms = [-1, 1].map(k => { const arm = new THREE.Group(); arm.position.set(k * 0.38, 1.52, 0); box(0.16, 0.66, 0.16, coat, 0, -0.3, 0, arm); g.add(arm); return arm; });
    g.userData.arms = arms; if (more) more(g); return g;
}
const face = (o, x, z, tx, tz) => { o.position.set(x, o.position.y, z); if (tx !== undefined) o.rotation.y = Math.atan2(tx - x, tz - z); };
const people = {};
function buildPeople() {
    const worker = (apron, hat) => figure(M.blouse, hat || M.cap, g => { if (apron) box(0.5, 0.7, 0.05, M.apron, 0, 1.0, 0.2, g); });
    people.feeder = worker(true); people.feeder.position.set(P.machine[0] - 1.6, 0.6, P.machine[1] + 0.75); people.feeder.rotation.y = Math.PI;
    people.taker = worker(true); face(people.taker, P.machine[0] + 1.9, P.machine[1] + 1.0, P.machine[0] + 1.9, P.machine[1]);
    people.avel = figure(M.wood2, mat(0xb5683a)); face(people.avel, -12.2, -6.5, -12.2, -8);
    people.semyon = figure(M.apron, M.cap); face(people.semyon, -13.6, -2.6, -16, -4);
    people.carriers = [0, 1].map(() => { const c = worker(false, M.wood2); c.userData.load = box(0.5, 0.3, 0.4, M.paper, 0, 1.25, 0.36, c); return c; });
    Object.values(people).flat().forEach(o => world.add(o));
    // The constable: black coat and cap, orange cord, a sabre, a lantern.
    const cop = figure(M.police, M.police, g => {
        box(0.66, 1.0, 0.46, M.police, 0, 0.72, 0, g); box(0.7, 0.1, 0.5, M.police, 0, 1.56, 0, g);            // the skirts of the greatcoat, the shoulders
        box(0.32, 0.2, 0.06, M.ink, 0, 1.8, 0.14, g); box(0.42, 0.05, 0.3, M.ink, 0, 1.9, 0.26, g);              // the face lost under the peak
        [-0.07, 0.07].forEach(x => box(0.04, 0.03, 0.02, M.eye, x, 1.8, 0.18, g));                                // and two points of light in it
        box(0.05, 0.5, 0.05, M.cord, 0.2, 1.3, 0.24, g).rotation.z = 0.5; box(0.06, 1.0, 0.06, M.steel, -0.4, 0.7, -0.1, g).rotation.x = 0.3; box(0.1, 0.08, 0.04, M.cord, 0, 1.98, 0.19, g);
    });
    cop.scale.setScalar(1.28);
    const lantern = box(0.2, 0.28, 0.2, M.lampWarm, 0.46, 0.95, 0.2, cop); const copLight = new THREE.PointLight(0xcfe0ff, 26, 11, 1.6); copLight.position.copy(lantern.position); cop.add(copLight);
    const beam = new THREE.Mesh(new THREE.ConeGeometry(1.5, 6, 20, 1, true).rotateX(-Math.PI / 2).translate(0, 0, 3), glow(0xcfe0ff, { transparent: true, opacity: 0.2, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }));
    beam.position.set(0.46, 0.95, 0.3); beam.rotation.x = 0.14; cop.add(beam); cop.userData.beam = beam;
    cop.visible = false; world.add(cop);
    // The cab: a hooded phaeton and its horse, the cabman in a papakha.
    const cab = new THREE.Group(); cab.visible = false; world.add(cab);
    const body = new THREE.Group(); cab.add(body);
    box(1.2, 0.5, 2.2, M.hood, 0, 1.0, 0, body); box(1.1, 0.5, 0.7, M.cloth, 0, 1.3, -0.5, body); box(1.2, 1.0, 0.1, M.hood, 0, 1.75, -0.95, body); box(1.2, 0.08, 1.0, M.hood, 0, 2.25, -0.5, body);
    box(1.0, 0.3, 0.5, M.wood2, 0, 1.45, 0.85, body); [-0.3, 0.3].forEach(x => barrel(x, -0.35, body, 1.25));
    const wheels = [wheel(0.6, -0.72, -0.6, body), wheel(0.6, 0.72, -0.6, body), wheel(0.42, -0.72, 0.8, body), wheel(0.42, 0.72, 0.8, body)]; wheels.forEach(w => { w.rotation.y = Math.PI / 2; });
    [-0.4, 0.4].forEach(x => box(0.06, 0.06, 2.2, M.wood2, x, 0.95, 2.1, body));
    const nag = horse(M.horse2); nag.rotation.y = -Math.PI / 2; nag.position.set(0, 0, 2.4); body.add(nag);
    const cabLamp = box(0.14, 0.2, 0.14, M.lampWarm, 0.7, 1.5, 0.5, body); const cl = new THREE.PointLight(0xffc060, 30, 10, 1.6); cl.position.copy(cabLamp.position); body.add(cl);
    const driver = figure(M.coatCab, M.papakha, g => { box(0.38, 0.2, 0.38, M.papakha, 0, 2.12, 0, g); box(0.26, 0.16, 0.06, M.beard, 0, 1.62, 0.17, g); box(0.6, 0.12, 0.4, M.sash, 0, 1.0, 0, g); }); driver.position.set(0, 0.75, 0.85); body.add(driver);
    const walker = figure(M.coatCab, M.papakha, g => { box(0.38, 0.2, 0.38, M.papakha, 0, 2.12, 0, g); box(0.26, 0.16, 0.06, M.beard, 0, 1.62, 0.17, g); box(0.6, 0.12, 0.4, M.sash, 0, 1.0, 0, g); barrel(0, 0.46, g, 0.86); }); walker.visible = false; world.add(walker);   // he stands at the door with a kerosene barrel in his arms
    // A sheet of the paper floats over the friend, so nobody takes him for the constable.
    const sheet = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 0.8), new THREE.MeshBasicMaterial({ map: sheetTexture('ИСКРА'), side: THREE.DoubleSide })); sheet.visible = false; world.add(sheet);
    return { cop, cab, wheels, driver, walker, sheet };
}

// ── The stacks: paper waiting, sheets printed, on both sides of the passage.
const sheetTexture = title => {
    const c = document.createElement('canvas'); c.width = 256; c.height = 256; const x = c.getContext('2d');
    x.fillStyle = '#f2ecdb'; x.fillRect(0, 0, 256, 256); x.fillStyle = '#1a1714'; x.textAlign = 'center';
    x.font = '11px serif'; x.fillText('Россійская Соціаль-Демократическая Рабочая Партія', 128, 22, 236);
    x.font = 'italic 11px serif'; x.fillText('Пролетаріи всѣхъ странъ, соединяйтесь!', 128, 38, 236);
    x.font = 'bold 30px serif'; x.fillText(title, 128, 76, 232); x.fillRect(14, 88, 228, 2);
    for (let col = 0; col < 2; col += 1) for (let y = 102; y < 244; y += 7) x.fillRect(16 + col * 116, y, 96 + ((y * 7 + col * 13) % 14), 2);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
};
// A pile one can count: a hundred sheets to a bundle tied with a strip, bundles side by side in `cols` columns,
// on a mat of its own colour that marks the place while it is empty.
function stack(x, z, w, d, m, parent, cols, max, band, mat) {
    const g = new THREE.Group(); g.position.set(x, 0.08, z); parent.add(g);
    if (mat) box(w + 0.36, 0.05, d + 0.36, mat, x, 0.085, z, parent);
    const cw = w / cols, H = 0.3, GAP = 0.045, slabs = [];
    for (let i = 0; i < max; i += 1) { const cx = (i % cols - (cols - 1) / 2) * cw; slabs.push({ s: box(cw - 0.06, H, d, m, cx, 0, 0, g), b: box(0.12, H, d + 0.03, band, cx, 0, 0, g), layer: Math.floor(i / cols) }); }
    const top = new THREE.Mesh(new THREE.PlaneGeometry(cw - 0.06, d), new THREE.MeshLambertMaterial({ color: 0xffffff })); top.rotation.x = -Math.PI / 2; top.position.x = -(cols - 1) / 2 * cw; top.visible = false; g.add(top);
    const pile = { g, top, set(n) {
        const on = n > 0.01; g.visible = on; if (!on) return;
        slabs.forEach((o, i) => {
            const f = clamp(n - i, 0, 1), y = o.layer * (H + GAP); o.s.visible = f > 0.01; o.b.visible = f > 0.3;
            if (f > 0.01) { o.s.scale.y = H * f; o.s.position.y = y + H * f / 2; o.b.scale.y = H * f + 0.012; o.b.position.y = o.s.position.y; if (i % cols === 0) top.position.y = y + H * f + 0.006; }
        });
    } };
    return pile;
}

// ── What is heard: a ring on the ground as wide as the sound carries.
const ring = new THREE.Mesh(new THREE.RingGeometry(0.975, 1, 72).rotateX(-Math.PI / 2), glow(0xffffff, { transparent: true, opacity: 0.5, depthTest: false })); ring.renderOrder = 4;
const pulse = new THREE.Mesh(new THREE.RingGeometry(0.9, 1, 72).rotateX(-Math.PI / 2), glow(0xffffff, { transparent: true, opacity: 0, depthTest: false })); pulse.renderOrder = 4;
ring.position.copy(SOUND_AT).setY(0.12); pulse.position.copy(ring.position); world.add(ring, pulse);
const mark = (() => {   // a red point over whoever is listening
    const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'); x.fillStyle = '#e0202c'; x.strokeStyle = '#fff'; x.lineWidth = 5; x.beginPath(); x.moveTo(8, 10); x.lineTo(56, 10); x.lineTo(32, 56); x.closePath(); x.fill(); x.stroke();
    const tx = new THREE.CanvasTexture(c); tx.colorSpace = THREE.SRGBColorSpace; const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tx, depthTest: false })); sp.scale.set(1.3, 1.3, 1); sp.renderOrder = 6; sp.visible = false; world.add(sp); return sp;
})();

// ── Sound: all of it made here, no files.
const audio = {
    ctx: null, out: null, noise: null, on: localStorage.getItem('undergroundPressSound') !== '0',
    start() {
        if (this.ctx || !this.on) { if (this.ctx && this.on) this.ctx.resume(); return; }
        const Ctx = window.AudioContext || window.webkitAudioContext; if (!Ctx) return;
        this.ctx = new Ctx(); this.out = this.ctx.createGain(); this.out.gain.value = 0.5; this.out.connect(this.ctx.destination);
        const buf = this.ctx.createBuffer(1, this.ctx.sampleRate, this.ctx.sampleRate), d = buf.getChannelData(0); for (let i = 0; i < d.length; i += 1) d[i] = R() * 2 - 1; this.noise = buf;
    },
    set(on) { this.on = on; localStorage.setItem('undergroundPressSound', on ? '1' : '0'); if (on) this.start(); else if (this.ctx) this.ctx.suspend(); },
    hiss(vol, len, f0, f1, type, delay) {
        if (!this.ctx || !this.on) return; const t = this.ctx.currentTime + (delay || 0), src = this.ctx.createBufferSource(), f = this.ctx.createBiquadFilter(), g = this.ctx.createGain();
        src.buffer = this.noise; src.loop = true; f.type = type || 'lowpass'; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(Math.max(30, f1), t + len);
        g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + len); src.connect(f); f.connect(g); g.connect(this.out); src.start(t, R() * 0.5); src.stop(t + len + 0.05);
    },
    tone(vol, len, f0, f1, wave, delay) {
        if (!this.ctx || !this.on) return; const t = this.ctx.currentTime + (delay || 0), o = this.ctx.createOscillator(), g = this.ctx.createGain();
        o.type = wave || 'sine'; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + len);
        g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.02); g.gain.exponentialRampToValueAtTime(0.001, t + len); o.connect(g); g.connect(this.out); o.start(t); o.stop(t + len + 0.05);
    },
    // One turn of the press: the bed runs out and back, the sheet falls. Muffled when the trapdoor is up.
    clack(open) { const top = lerp(500, 2600, open), v = lerp(0.07, 0.16, open); this.hiss(v, 0.09, top, top * 0.4); this.tone(v, 0.12, 110, 60, 'triangle'); this.hiss(v * 0.6, 0.06, top * 1.4, top, 'bandpass', 0.2); },
    knock(heavy) { for (let i = 0; i < (heavy ? 5 : 3); i += 1) { this.tone(heavy ? 0.6 : 0.2, heavy ? 0.22 : 0.08, heavy ? 80 : 190, heavy ? 38 : 120, 'triangle', i * (heavy ? 0.26 : 0.16)); if (heavy) this.hiss(0.3, 0.14, 900, 160, 'lowpass', i * 0.26); } },
    foot(near) { this.tone(0.1 + near * 0.22, 0.12, 70, 42, 'sine'); this.hiss(0.04 + near * 0.08, 0.06, 1400, 500, 'bandpass', 0.02); },
    heart(v) { this.tone(v, 0.1, 62, 40, 'sine'); this.tone(v * 0.7, 0.12, 54, 36, 'sine', 0.16); },
    // The north wind: filtered noise that rises and falls.
    wind(level) {
        if (!this.ctx || !this.on) return;
        if (!this.windGain) { const src = this.ctx.createBufferSource(), f = this.ctx.createBiquadFilter(), g = this.ctx.createGain(); src.buffer = this.noise; src.loop = true; f.type = 'bandpass'; f.frequency.value = 420; f.Q.value = 0.6; g.gain.value = 0; src.connect(f); f.connect(g); g.connect(this.out); src.start(); this.windGain = g; this.windFilter = f; }
        this.windGain.gain.setTargetAtTime(level * 0.3, this.ctx.currentTime, 0.5); this.windFilter.frequency.setTargetAtTime(320 + level * 260 + Math.sin(this.ctx.currentTime * 0.9) * 120, this.ctx.currentTime, 0.3);
    },
    // A low drone that swells while the constable is about.
    dread(level) {
        if (!this.ctx || !this.on) return;
        if (!this.droneGain) { const o = this.ctx.createOscillator(), o2 = this.ctx.createOscillator(), g = this.ctx.createGain(); o.type = 'sawtooth'; o.frequency.value = 41; o2.type = 'sine'; o2.frequency.value = 43.5; const f = this.ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 160; g.gain.value = 0; o.connect(f); o2.connect(f); f.connect(g); g.connect(this.out); o.start(); o2.start(); this.droneGain = g; }
        this.droneGain.gain.setTargetAtTime(level * 0.22, this.ctx.currentTime, 0.4);
    },
    hoof() { this.tone(0.08, 0.05, 520, 300, 'triangle'); this.tone(0.07, 0.05, 440, 260, 'triangle', 0.13); },
    slabMove() { this.hiss(0.14, 1.5, 220, 90); },
    creak() { this.tone(0.07, 0.5, 320, 520, 'sawtooth'); },
    sting() { this.tone(0.12, 0.5, 466, 440, 'square'); this.tone(0.1, 0.5, 494, 470, 'square'); },
    chime() { this.tone(0.12, 0.4, 660, 660, 'triangle'); this.tone(0.12, 0.5, 880, 880, 'triangle', 0.12); },
    whistle() { for (let i = 0; i < 6; i += 1) this.tone(0.1, 0.09, 2300, 2100, 'square', i * 0.1); },
    dawn() { [392, 494, 587].forEach((f, i) => this.tone(0.1, 0.9, f, f, 'triangle', i * 0.18)); },
};

// ── Faces: the same blocks as the figures, drawn once into pictures.
function portraits() {
    const out = {};
    let small;
    try { small = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }); } catch (error) { return out; }
    small.setSize(160, 160, false);
    const cam = new THREE.OrthographicCamera(-1.2, 1.2, 1.28, -1.12, 0.1, 20); cam.position.set(1.3, 0.6, 5); cam.lookAt(0, 0.25, 0);
    const B = (c, x, y, z, w, h, d, parent, rot) => { const o = box(w, h, d, mat(c), x, y, z, parent); if (rot) o.rotation.z = rot; return o; };
    const moustache = (g, c, w) => { B(c, -0.13, 0.17, 0.4, w || 0.24, 0.07, 0.06, g, 0.25); B(c, 0.13, 0.17, 0.4, w || 0.24, 0.07, 0.06, g, -0.25); };
    const cap = (g, crown, band) => { B(crown, 0, 0.94, 0, 0.94, 0.2, 0.88, g); B(band, 0, 0.8, 0, 0.92, 0.12, 0.86, g); B(0x15171a, 0, 0.74, 0.5, 0.62, 0.06, 0.3, g); };
    const hair = (g, c) => { B(c, 0, 0.84, -0.02, 0.84, 0.16, 0.74, g); [-1, 1].forEach(k => B(c, k * 0.4, 0.6, -0.04, 0.05, 0.4, 0.6, g)); };
    // Krasin the engineer: collar and tie, pointed beard. Semyon in a worker's cap and blouse. Avel fair and reddish, in a waistcoat.
    // Sturua young, in the printer's apron. The cabman in a tall sheepskin papakha. The constable in black with an orange cord.
    const specs = {
        lenin: { bg: 0x6a2a2a, coat: 0x2a2c33, hair: 0x9a5a34, skin: 0xe2b896, w: 0.78, make(g) {   // the high bald brow, reddish beard and moustache, collar and tie
            [-1, 1].forEach(k => B(0x9a5a34, k * 0.4, 0.5, -0.06, 0.05, 0.3, 0.5, g)); B(0xe2b896, 0, 0.86, 0, 0.74, 0.1, 0.66, g);
            moustache(g, 0x9a5a34); B(0x9a5a34, 0, -0.1, 0.36, 0.3, 0.18, 0.08, g); B(0x9a5a34, 0, -0.22, 0.38, 0.14, 0.12, 0.08, g);
            [-1, 1].forEach(k => B(0xf2efe6, k * 0.14, -0.4, 0.34, 0.24, 0.2, 0.1, g, k * 0.5)); B(0x1c1c22, 0, -0.56, 0.4, 0.12, 0.34, 0.04, g);
        } },
        krupskaya: { bg: 0x3d4a52, coat: 0x34363c, hair: 0x4a3626, skin: 0xe8c6ac, w: 0.82, make(g) {   // hair drawn back into a knot, a high plain collar
            B(0x4a3626, 0, 0.84, -0.04, 0.86, 0.18, 0.74, g); B(0x4a3626, 0, 0.9, -0.42, 0.4, 0.34, 0.3, g); [-1, 1].forEach(k => B(0x4a3626, k * 0.42, 0.56, -0.06, 0.05, 0.44, 0.56, g));
            B(0x34363c, 0, -0.34, 0.04, 0.46, 0.2, 0.42, g); B(0xf2efe6, 0, -0.26, 0.2, 0.4, 0.05, 0.06, g);
        } },
        gorky: { bg: 0x4a4436, coat: 0x17181c, hair: 0x3a2c22, skin: 0xd9b090, w: 0.8, make(g) {   // long hair brushed back, a heavy moustache, the black high-collared blouse
            B(0x3a2c22, 0, 0.86, -0.04, 0.9, 0.2, 0.8, g); [-1, 1].forEach(k => B(0x3a2c22, k * 0.44, 0.4, -0.08, 0.07, 0.8, 0.6, g));
            B(0x3a2c22, -0.15, 0.14, 0.4, 0.3, 0.1, 0.07, g, 0.3); B(0x3a2c22, 0.15, 0.14, 0.4, 0.3, 0.1, 0.07, g, -0.3);
            B(0x17181c, 0, -0.34, 0.04, 0.46, 0.2, 0.42, g); [-0.5, -0.64].forEach(y => B(0x8a8a80, -0.1, y, 0.38, 0.05, 0.05, 0.03, g));
        } },
        komissarzhevskaya: { bg: 0x5a3a4a, coat: 0xe6dfd0, hair: 0x2a1e18, skin: 0xf0d6c2, w: 0.7, make(g) {   // dark hair piled high, large dark eyes, a pale dress
            B(0x2a1e18, 0, 0.92, -0.02, 0.86, 0.36, 0.78, g); B(0x2a1e18, 0, 1.14, -0.1, 0.5, 0.2, 0.5, g); [-1, 1].forEach(k => B(0x2a1e18, k * 0.38, 0.5, -0.08, 0.06, 0.5, 0.56, g));
            [-0.17, 0.17].forEach(x => B(0x1a1412, x, 0.44, 0.365, 0.14, 0.13, 0.04, g)); B(0xb0504a, 0, 0.07, 0.365, 0.16, 0.05, 0.04, g);
            B(0xf0d6c2, 0, -0.5, 0.36, 0.5, 0.2, 0.04, g); B(0x8a2a34, 0, -0.44, 0.4, 0.08, 0.08, 0.04, g);
        } },
        dzhaparidze: { bg: 0x34403a, coat: 0x30323a, hair: 0x17120f, skin: 0xd6a886, w: 0.78, make(g) {   // black hair, a short full beard, a student's buttoned jacket
            hair(g, 0x17120f); moustache(g, 0x17120f, 0.26); B(0x17120f, 0, -0.06, 0.36, 0.72, 0.26, 0.06, g); B(0x17120f, 0, -0.22, 0.36, 0.5, 0.12, 0.06, g);
            B(0x30323a, 0, -0.34, 0.04, 0.46, 0.2, 0.42, g); [-0.5, -0.64, -0.78].forEach(y => B(0xc9a54a, 0, y, 0.38, 0.07, 0.07, 0.03, g));
        } },
        semyon: { bg: 0x5a3a30, coat: 0x4b545c, hair: 0x1d1814, skin: 0xd6a582, make(g) { cap(g, 0x2c2f36, 0x23262c); moustache(g, 0x1d1814, 0.28); B(0x4b545c, 0, -0.36, 0.06, 0.5, 0.14, 0.44, g); [-0.5, -0.66].forEach(y => B(0xd9d2c0, 0.08, y, 0.38, 0.06, 0.06, 0.03, g)); } },
        krasin: { bg: 0x2f3f52, coat: 0x23252b, hair: 0x2a211b, skin: 0xe0b89a, w: 0.74, make(g) {
            hair(g, 0x2a211b); moustache(g, 0x2a211b); B(0x2a211b, 0, -0.1, 0.36, 0.34, 0.2, 0.08, g); B(0x2a211b, 0, -0.24, 0.38, 0.16, 0.14, 0.08, g);
            [-1, 1].forEach(k => B(0xf2efe6, k * 0.14, -0.4, 0.34, 0.24, 0.2, 0.1, g, k * 0.5)); B(0x6b1f26, 0, -0.56, 0.4, 0.12, 0.34, 0.04, g);
            [-1, 1].forEach(k => B(0x2e3138, k * 0.36, -0.6, 0.38, 0.3, 0.5, 0.04, g, k * -0.3));
        } },
        avel: { bg: 0x4a4a36, coat: 0x5a4a3a, hair: 0xb5683a, skin: 0xe8c0a2, w: 0.86, make(g) { hair(g, 0xb5683a); moustache(g, 0xb5683a, 0.2); [-1, 1].forEach(k => B(0xe2a590, k * 0.27, 0.2, 0.352, 0.14, 0.08, 0.02, g)); B(0xe9e3d2, 0, -0.6, 0.38, 0.3, 0.5, 0.02, g); [-1, 1].forEach(k => B(0x3a3028, k * 0.3, -0.62, 0.39, 0.34, 0.5, 0.03, g)); } },
        sturua: { bg: 0x3d4a44, coat: 0x6f7f8c, hair: 0x14110f, skin: 0xd9a986, w: 0.76, make(g) { hair(g, 0x14110f); moustache(g, 0x14110f, 0.18); B(0x3b3f45, 0, -0.7, 0.38, 0.9, 0.6, 0.03, g); [-1, 1].forEach(k => B(0x3b3f45, k * 0.3, -0.36, 0.3, 0.08, 0.3, 0.03, g, k * 0.3)); B(0x16171a, 0.3, 0.3, 0.36, 0.14, 0.06, 0.01, g, 0.4); } },
        cabman: { bg: 0x40304a, coat: 0xd2bc8c, hair: 0x18130f, skin: 0xc9966e, make(g) { B(0xefe6d2, 0, 1.0, 0, 0.96, 0.56, 0.9, g); B(0xd9cdb4, 0, 0.76, 0, 1.0, 0.1, 0.94, g); moustache(g, 0x18130f, 0.3); B(0x18130f, 0, -0.08, 0.36, 0.7, 0.3, 0.06, g); B(0x18130f, 0, -0.28, 0.36, 0.44, 0.16, 0.06, g); [-0.5, -0.64, -0.78].forEach(y => B(0xc9a54a, 0, y, 0.38, 0.1, 0.05, 0.03, g)); } },
        police: { bg: 0x0d0e14, coat: 0x0f1014, hair: 0x0c0b0b, skin: 0x5a4a44, w: 0.9, make(g) { cap(g, 0x0f1014, 0x0f1014); B(0x0f1014, 0, 0.72, 0.56, 0.86, 0.06, 0.42, g); B(0xd9822a, 0, 0.8, 0.44, 0.92, 0.04, 0.02, g); B(0xc9c9c0, 0, 0.92, 0.45, 0.12, 0.14, 0.03, g); B(0x08080a, 0, 0.5, 0.36, 0.8, 0.3, 0.02, g); [-0.19, 0.19].forEach(x => B(0xffe9b0, x, 0.44, 0.4, 0.07, 0.04, 0.02, g)); moustache(g, 0x0c0b0b, 0.4); B(0x0c0b0b, 0, 0.13, 0.4, 0.5, 0.06, 0.06, g); B(0x15171c, 0, -0.36, 0.06, 0.5, 0.14, 0.44, g); B(0xd9822a, 0.3, -0.62, 0.38, 0.06, 0.6, 0.03, g, 0.5); [-0.5, -0.66, -0.82].forEach(y => B(0xc9c9c0, 0, y, 0.38, 0.07, 0.07, 0.03, g)); } },
    };
    Object.keys(specs).forEach(who => {
        const sp = specs[who], sc = new THREE.Scene(), g = new THREE.Group(); sc.background = new THREE.Color(sp.bg);
        sc.add(new THREE.HemisphereLight(0xffffff, 0x666677, 1.6)); const key = new THREE.DirectionalLight(0xfff0dd, 2.2); key.position.set(2, 3, 4); sc.add(key);
        B(sp.coat, 0, -0.85, 0, 1.6, 0.9, 0.74, g); B(sp.skin, 0, -0.26, 0, 0.36, 0.3, 0.34, g); B(sp.skin, 0, 0.35, 0, sp.w || 0.8, 0.88, 0.7, g);
        [-0.19, 0.19].forEach(x => { B(0x1d1a18, x, 0.44, 0.36, 0.1, 0.09, 0.05, g); B(sp.hair, x, 0.57, 0.36, 0.22, 0.05, 0.05, g); });
        B(0xb98363, 0, 0.3, 0.4, 0.1, 0.22, 0.12, g); B(0x7a4a40, 0, 0.07, 0.36, 0.24, 0.045, 0.04, g);
        sp.make(g); sc.add(g); small.render(sc, cam); out[who] = small.domElement.toDataURL('image/png');
    });
    small.dispose(); small.forceContextLoss();
    return out;
}

// ── The run, the panels around the picture, and the hands on it.
const tint = new THREE.Color();
const dust = (() => {   // streaks of dust that the wind drives down the lots
    const n = 160, pos = new Float32Array(n * 3); let seed = 5; const r = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    for (let i = 0; i < n; i += 1) pos.set([-21 + r() * 34, 0.3 + r() * 3.4, -14 + r() * 17], i * 3);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const o = new THREE.Points(g, new THREE.PointsMaterial({ color: 0xd9c9a0, size: 0.24, transparent: true, opacity: 0, depthWrite: false })); o.visible = false; o.frustumCulled = false; world.add(o); return o;
})();
let gale = 0, glare = 0, shownLang = -1, shownOut = -1;
let state = null, pending = {}, faces = {}, clock = 0, last = 0, acc = 0, phase = 0, endT = 0, shownNight = -1, talkKey = '', pulseT = 1, stepT = 0, flashT = 0, built = null, sheets = [], dread = 0, beat = 0, shake = 0;
const camBase = new THREE.Vector3();
const carriers = [0, 0.5];
const ui = {
    clock: $('upClock'), nightBar: $('upNight'), sent: $('upSent'), sentBar: $('upSentBar'), sus: $('upSus'), alert: $('upAlert'), talk: $('upTalk'), face: $('upFace'), who: $('upWho'), role: $('upRole'), line: $('upLine'),
    act: $('upAct'), flash: $('upFlash'), dread: $('upDread'), env: $('upEnv'), forme: $('upForme'), place: $('upPlace'), start: $('upStart'), end: $('upEnd'), lever: [...document.querySelectorAll('#upLever button')], hatch: $('upHatch'), door: $('upDoor'), sound: $('upSound'),
    tags: ['upTagPaper', 'upTagPile', 'upTagOut', 'upTagReams'].map($), go: [...document.querySelectorAll('[data-up-go]')],
};
const setText = (el, text) => { if (el.textContent !== text) el.textContent = text; };
const pileWord = ui.tags[1].querySelector('span').textContent;
const hourText = t => { const m = Math.floor(22 * 60 + clamp(t / K.nightLen, 0, 1) * 7 * 60); return `${String(Math.floor(m / 60) % 24).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`; };

function begin(night) {
    state = G.create(S, Math.floor(R() * 1e9)); pending = {}; endT = 0; shownNight = -1; talkKey = ''; phase = 0;
    if (night) {   // the dev preview's ?at=<night>: as if the earlier nights were done
        while (state.phase === 'scene') G.step(state, S, { advance: true });
        state.night = clamp(night - 1, 0, S.nights.length - 1); state.phase = 'scene'; state.scene = { id: S.nights[state.night].scene, i: 0 }; state.events.length = 0;
    }
    ui.start.hidden = true; ui.end.hidden = true; stage.classList.add('is-playing');
    if (dev) window.__undergroundPress = { state, G, S, press: input => Object.assign(pending, input) };
}
function handle(ev) {
    if (ev.type === 'hatch') audio.slabMove();
    else if (ev.type === 'knock') { audio.knock(ev.who === 'police'); if (ev.who === 'police') shake = 1; }
    else if (ev.type === 'back') { audio.sting(); shake = 0.5; }
    else if (ev.type === 'door') { audio.creak(); if (ev.forced) { audio.knock(true); shake = 1.4; } }
    else if (ev.type === 'handover') audio.chime();
    else if (ev.type === 'heard') { audio.sting(); flashT = 0.5; shake = Math.max(shake, 0.4); }
    else if (ev.type === 'refuse') audio.tone(0.12, 0.2, 160, 120, 'square');
    else if (ev.type === 'dawn') audio.dawn();
    else if (ev.type === 'forme') audio.slabMove();
    else if (ev.type === 'formeSet') audio.chime();
    else if (ev.type === 'fire') { audio.hiss(0.3, 1.6, 300, 60); shake = 0.6; }
    else if (ev.type === 'lost') { if (ev.reason !== 'dawn') audio.whistle(); flashT = 1; endT = 1.6; }
    else if (ev.type === 'won') { audio.dawn(); endT = 0.6; }
}
const tmp = new THREE.Vector3();
// Where a caller stands: the lane runs from behind the houses (z = -13) past the door to the near edge.
function placeVisitor(dt) {
    const v = state && state.phase === 'run' ? state.visitor : null, cop = built.callers.cop, cab = built.callers.cab, walker = built.callers.walker;
    cop.visible = Boolean(v && v.type !== 'cab'); cab.visible = Boolean(v && v.type === 'cab'); walker.visible = false; mark.visible = false; built.callers.sheet.visible = false;
    if (!v) return;
    const k = clamp(v.t / (v.stage === 'come' ? K.come[v.type] : v.stage === 'near' ? K.near[v.type] : v.stage === 'go' ? K.go : 1), 0, 1);
    let x = -18.6, z = -13, tx = x, tz = 0, walking = true;
    if (v.type === 'walk') { z = v.stage === 'come' ? lerp(-13, -8.5, k) : v.stage === 'near' ? lerp(-8.5, -0.5, k) : lerp(-0.5, 3, k); tz = 5; }
    else if (v.type === 'listen') {
        const spot = [-16.5, -6.2];
        if (v.stage === 'come') { const from = v.returned ? 2.4 : -13; x = lerp(-18.6, spot[0], k * k); z = lerp(from, spot[1], v.returned ? clamp((v.t - (K.come.listen - K.backWarn)) / K.backWarn, 0, 1) : k); tx = spot[0]; tz = spot[1] + (v.returned ? -3 : 3); } else if (v.stage === 'near') { x = spot[0]; z = spot[1]; tx = -10; tz = spot[1]; walking = false; } else { x = lerp(spot[0], -18.6, k); z = lerp(spot[1], -13, k); tx = -18.6; tz = -20; }
    } else if (v.type === 'police') {
        if (v.stage === 'come') { x = lerp(-18.6, P.door[0], k * k); z = lerp(-13, P.door[1], k); tx = P.door[0]; tz = P.door[1] + 3; } else if (v.stage === 'knock') { x = P.door[0]; z = P.door[1]; tx = -10; tz = P.door[1]; walking = false; cop.userData.arms[1].rotation.x = -1.6 + Math.sin(clock * 14) * 0.5; } else if (v.stage === 'in') {
            // Through the house: to the table, along the stacks, a look into the cupboard, and back.
            // Through the house, slowly; then he stands before the cupboard and looks at it for a long time.
            const path = [[0, P.door[0], P.door[1]], [0.14, -13, -4], [0.3, -9.4, -3.4], [0.44, -7.5, -1.6], [0.78, -7.5, -1.6], [0.9, -11, -4], [1, -14.6, -4]], u = clamp(v.t / K.inspect, 0, 0.999);
            let i = 0; while (path[i + 1][0] <= u) i += 1;
            const f = (u - path[i][0]) / (path[i + 1][0] - path[i][0]);
            x = lerp(path[i][1], path[i + 1][1], f); z = lerp(path[i][2], path[i + 1][2], f); tx = path[i + 1][1]; tz = path[i + 1][2];
            if (i === 3) { tx = P.cupboard[0]; tz = P.cupboard[1]; walking = false; }
        } else { x = lerp(P.door[0], -18.6, k); z = lerp(P.door[1], -13, k); tx = -18.6; tz = -20; }
    }
    if (v.type === 'cab') {
        const stop = P.door[1] - 2.2;
        z = v.stage === 'come' ? lerp(-15, stop, 1 - (1 - k) * (1 - k)) : v.stage === 'go' ? lerp(stop, 6, k * k) : stop;
        cab.position.set(-18.7, 0.04, z); cab.visible = z < 3.4;
        const rolling = v.stage === 'come' || v.stage === 'go';
        if (rolling) { built.callers.wheels.forEach(w => { w.rotation.x += dt * 5; }); stepT -= dt; if (stepT <= 0) { stepT = 0.42; audio.hoof(); } }
        built.callers.driver.visible = rolling; walker.visible = !rolling;
        const sheet = built.callers.sheet; sheet.visible = cab.visible; sheet.position.set(rolling ? -18.7 : P.door[0], (rolling ? 4.1 : 3.3) + Math.sin(clock * 3) * 0.12, rolling ? z + 0.6 : P.door[1] + 0.2); sheet.quaternion.copy(camera.quaternion);
        if (!rolling) { face(walker, P.door[0], P.door[1] + 0.2, -10, P.door[1]); walker.position.y = 0.04; walker.userData.arms[1].rotation.x = v.stage === 'knock' ? -1.6 + Math.sin(clock * 10) * 0.4 : -1.1; walker.userData.arms[0].rotation.x = -1.1; }
        return;
    }
    cop.position.y = 0.04; face(cop, x, z, tx, tz); cop.visible = z < 2.6;
    cop.userData.beam.rotation.y = walking ? Math.sin(clock * 1.3) * 0.5 : Math.sin(clock * 0.7) * 0.12;
    if (walking) { cop.position.y = 0.04 + Math.abs(Math.sin(clock * 5)) * 0.05; cop.userData.arms[0].rotation.x = Math.sin(clock * 5) * 0.4; if (v.stage !== 'knock') cop.userData.arms[1].rotation.x = 0; stepT -= dt; if (stepT <= 0) { stepT = 0.62; audio.foot(clamp(1 - Math.hypot(x - SOUND_AT.x, z - SOUND_AT.z) / 14, 0, 1)); } }
    if (state.hearing) { mark.visible = true; mark.position.set(x, 3 + Math.sin(clock * 9) * 0.15, z); }
}
// The carriers' round: house stack, cupboard, down, along the passage, up, the stacks by the machine, and back.
const ROUND = [[P.houseStack[0], 0, P.houseStack[1]], [-6.6, 0, -1.5], [-5.75, 0, -1.5], [-5.75, -2.04, -1.3], [4.8, -2.04, -1.3], [4.8, 0.1, -1.3], [P.pile[0] - 1, 0.1, -1.4]];
function placeCarriers(dt) {
    const open = state && state.phase === 'run' && state.hatch > 0.98, busy = open && (state.pile > 1 || (state.housePaper > 1 && state.paper < K.paperCap - 1));
    people.carriers.forEach((c, n) => {
        let u = carriers[n];
        if (busy) u = (u + dt / 5.2) % 1; else { const home = u < 0.25 || u > 0.75 ? (u > 0.75 ? 1 : 0) : 0.5; u += clamp(home - u, -dt / 1.6, dt / 1.6); if (u >= 1) u = 0; }
        carriers[n] = u;
        const way = u < 0.5 ? u * 2 : (1 - u) * 2, f = clamp(way, 0, 0.9999) * (ROUND.length - 1), i = Math.floor(f), k = f - i, a = ROUND[i], b = ROUND[i + 1];
        c.position.set(lerp(a[0], b[0], k), lerp(a[1], b[1], k) + (busy ? Math.abs(Math.sin(clock * 8 + n)) * 0.04 : 0), lerp(a[2], b[2], k) + (n ? 0.35 : -0.35));
        const dir = u < 0.5 ? 1 : -1; c.rotation.y = Math.atan2((b[0] - a[0]) * dir, (b[2] - a[2]) * dir);
        c.userData.load.visible = busy; c.userData.load.material = u < 0.5 ? M.ream : M.paper;
        c.userData.arms.forEach(arm => { arm.rotation.x = busy ? -1.2 : 0; });
    });
}
function syncWorld(dt) {
    const run = state && state.phase === 'run', rpm = state ? state.rpm : 0, hatch = state ? state.hatch : 0;
    // The press: one turn is one sheet. The bed runs under the cylinder and back, the rake lays the sheet on the pile.
    const before = phase; phase += rpm * dt * 2.3; if (Math.floor(phase) !== Math.floor(before) && run) audio.clack(hatch);
    const a = phase * Math.PI * 2;
    built.press.bed.position.x = Math.sin(a) * 0.75; built.press.drum.rotation.z = -a * 1.2; built.press.fly.rotation.z = a; built.press.rake.rotation.z = Math.max(0, Math.sin(a)) * 2.2;
    people.feeder.userData.arms.forEach(arm => { arm.rotation.x = -1.1 + Math.sin(a) * 0.4 * Math.min(1, rpm * 3); });
    people.taker.userData.arms[0].rotation.x = -0.7 + Math.cos(a) * 0.3 * Math.min(1, rpm * 3);
    built.press.lamp.intensity = 28 + Math.sin(clock * 23) * 1.2;
    // The trapdoor sinks into the cellar and the cupboard's leaves swing open with it.
    built.house.hatch.position.y = -0.03 - hatch * 1.95; built.house.leaves.forEach((leaf, i) => { leaf.rotation.y = (i ? 1 : -1) * hatch * 1.9; });
    const v = run ? state.visitor : null;
    built.house.door.rotation.y = lerp(built.house.door.rotation.y, v && v.stage === 'in' ? 1.5 : 0, Math.min(1, dt * 6));
    const called = v && (v.stage === 'knock' || v.stage === 'in') && v.type !== 'walk';
    const sx = called ? P.doorIn[0] : -13.6, sz = called ? P.doorIn[1] + 0.9 : -2.6;
    people.semyon.position.x = lerp(people.semyon.position.x, sx, Math.min(1, dt * 3)); people.semyon.position.z = lerp(people.semyon.position.z, sz, Math.min(1, dt * 3)); people.semyon.rotation.y = Math.atan2(-16 - people.semyon.position.x, -4 - people.semyon.position.z);
    people.avel.userData.arms[0].rotation.x = -1 + Math.sin(clock * 5) * 0.25;
    placeVisitor(dt); placeCarriers(dt);
    const fear = !v || v.type === 'cab' ? 0 : v.stage === 'go' ? 0.25 : v.type === 'police' ? (v.stage === 'come' ? 0.7 : 1) : v.stage === 'near' ? (v.type === 'listen' ? 0.85 : 0.6) : 0.45;
    dread = lerp(dread, Math.max(fear, run && state.hearing ? 1 : 0), Math.min(1, dt * 2.5));
    ui.dread.style.opacity = String(dread * 0.9); built.house.lamp.intensity = lerp(22, 5, dread); audio.dread(dread);
    if (dread > 0.3) { beat -= dt * (1 + dread * 0.9 + (run ? state.sus / K.susRaid : 0)); if (beat <= 0) { beat = 1; audio.heart(0.2 + dread * 0.3); } }
    if (state) {
        sheets[0].set(state.paper / 100); sheets[1].set(state.pile / 100); sheets[2].set(state.houseDone / 100); sheets[3].set(state.housePaper / 100);
    }
    // The ring of sound: white while nobody is there to hear, red when somebody is inside it.
    const reach = state ? G.leak(state) * 30 : 0, heard = run && state.hearing;
    ring.visible = run && reach > 0.4; ring.scale.setScalar(Math.max(0.01, reach)); ring.material.color.setHex(heard ? 0xff3a44 : 0xffffff); ring.material.opacity = heard ? 0.95 : 0.4;
    pulseT += dt * (0.6 + rpm); if (pulseT > 1) pulseT = 0;
    pulse.visible = ring.visible; pulse.scale.setScalar(Math.max(0.01, reach * pulseT)); pulse.material.opacity = (1 - pulseT) * (heard ? 0.6 : 0.25); pulse.material.color.copy(ring.material.color);
    // The town: dust on the north wind, a well burning beyond the roofs.
    const windy = run && state.wind > 0, burning = run && state.fire > 0;
    gale = lerp(gale, windy ? 1 : 0, Math.min(1, dt * 2)); audio.wind(gale); dust.visible = gale > 0.03; dust.material.opacity = gale * 0.75;
    if (dust.visible) { const p = dust.geometry.attributes.position; for (let i = 0; i < p.count; i += 1) { let z = p.getZ(i) + dt * (14 + (i % 5) * 3); if (z > 3) z = -14; p.setZ(i, z); } p.needsUpdate = true; }
    glare = lerp(glare, burning ? 1 : 0, Math.min(1, dt * 1.5)); built.blaze.g.visible = glare > 0.03; built.blaze.light.intensity = glare * (700 + Math.sin(clock * 17) * 160);
    built.blaze.flame.scale.set(1.6 * glare, (8 + Math.sin(clock * 11) * 1.4) * glare, 1.6 * glare); built.blaze.flame2.scale.y = (5.4 + Math.sin(clock * 15) * 1.2) * glare;
    // The hour: night blue, then the sky pales towards five.
    const p = run ? clamp(state.t / K.nightLen, 0, 1) : 0, dawn = clamp((p - 0.72) / 0.28, 0, 1);
    scene.background.setHex(0x0b1020).lerp(tint.setHex(0x3a1410), glare * 0.6).lerp(tint.setHex(0x7a6a86), dawn * dawn); hemi.intensity = 0.9 + dawn * 0.9; moon.intensity = 1.1 + dawn * 0.6; 
}
function syncPanels() {
    const run = state.phase === 'run', night = S.nights[state.night], sent = Math.round(state.sent[state.night]);
    setText(ui.clock, hourText(run ? state.t : 0));
    ui.nightBar.firstElementChild.style.width = clamp(state.t / K.nightLen, 0, 1) * 100 + '%';
    const tongues = night.langs || 1, by = state.sentBy[state.night], per = G.share(night);
    if (tongues > 1) { setText(ui.sent, S.langs.slice(0, tongues).map((l, i) => `${l[1]} ${Math.round(by[i])}`).join(' · ') + say('each', per)); ui.sentBar.firstElementChild.style.width = clamp(Math.min(...by.slice(0, tongues)) / per, 0, 1) * 100 + '%'; } else { setText(ui.sent, say('sent', sent, night.quota)); ui.sentBar.firstElementChild.style.width = clamp(sent / night.quota, 0, 1) * 100 + '%'; }
    ui.sentBar.classList.toggle('is-done', G.met(state, night));
    const formeOn = run && tongues > 1 && (state.hatchWant === 1 || state.forme > 0); ui.forme.hidden = !formeOn;
    if (formeOn) { setText(ui.forme, state.forme > 0 ? say('formeBusy') : say('forme', S.langs[(state.lang + 1) % tongues][0])); ui.forme.classList.toggle('is-wait', state.forme > 0 || state.hatch < 0.98 || state.rpm >= 0.05); }
    const env = run ? [state.wind > 0 ? say('wind') : '', state.fire > 0 ? say('fire') : ''].filter(Boolean).join('  ·  ') : ''; ui.env.hidden = !env; if (env) { setText(ui.env, env); ui.env.classList.toggle('is-danger', state.fire > 0); }
    // On a night of several tongues the piles carry the tongue's own heading, and the pile by the machine its name.
    if (run && state.lang !== shownLang) { shownLang = state.lang; sheets[1].top.material.map = sheetTexture(night.sheets[state.lang] || night.sheets[0]); sheets[1].top.material.needsUpdate = true; if (tongues > 1) setText(ui.tags[1].querySelector('span'), S.langs[state.lang][0]); }
    const outLang = tongues > 1 ? state.doneBy.indexOf(Math.max(...state.doneBy)) : 0;
    if (run && outLang !== shownOut) { shownOut = outLang; sheets[2].top.material.map = sheetTexture(night.sheets[outLang] || night.sheets[0]); sheets[2].top.material.needsUpdate = true; }
    ui.sus.firstElementChild.style.width = clamp(state.sus / K.susRaid, 0, 1) * 100 + '%'; ui.sus.parentNode.classList.toggle('is-low', state.sus > 55);
    ui.sus.parentNode.dataset.raids = String(state.raids);
    ui.lever.forEach(b => b.classList.toggle('is-on', Number(b.dataset.level) === state.throttle));
    const open = state.hatchWant === 1; ui.hatch.classList.toggle('is-on', open); setText(ui.hatch.lastElementChild, ui.hatch.dataset[open ? 'shut' : 'open']);
    const v = run ? state.visitor : null, knock = Boolean(v && v.stage === 'knock');
    ui.door.hidden = !knock; ui.door.classList.toggle('is-wait', knock && !G.shut(state));
    // One line of warning: who is in the lane and what he is doing, else when the cab comes next.
    let text = '', danger = false;
    if (run) {
        if (state.hearing) { text = say('heard'); danger = true; } else if (v && v.stage !== 'go') {
            const left = v.stage === 'knock' ? Math.ceil((v.type === 'cab' ? K.cabWait : K.policeWait) - v.t) : v.stage === 'in' ? Math.ceil(K.inspect - v.t) : '';
            text = v.returned && v.stage === 'come' ? say('back') : say(v.type + v.stage[0].toUpperCase() + v.stage.slice(1), left); danger = v.type !== 'cab' && (v.type === 'police' || G.leak(state) > K.hear[v.type]);
        } else { const cab = state.visits.find(x => x.type === 'cab'); if (cab) text = say('next', hourText(cab.t)); }
    }
    ui.alert.hidden = !text; if (text) { setText(ui.alert, text); ui.alert.classList.toggle('is-danger', danger); ui.alert.classList.toggle('is-friend', Boolean(v && v.type === 'cab' && v.stage !== 'go' && !danger)); }
    // The talk: a scene waits for a press, a passing word goes by itself.
    const speech = state.phase === 'scene' ? ['scene', state.scene.id, state.scene.i, S.scenes[state.scene.id][state.scene.i]] : state.bark && run ? ['bark', state.bark.id, state.bark.i, S.barks[state.bark.id][state.bark.i]] : null;
    const key = speech ? speech.slice(0, 3).join(':') : '';
    if (key !== talkKey) {
        talkKey = key; ui.talk.hidden = !speech;
        if (speech) { const l = speech[3], who = S.cast[l.who]; ui.talk.className = 'up-talk is-' + speech[0];
            let place = ''; if (speech[0] === 'scene') for (let i = speech[2]; i >= 0 && !place; i -= 1) place = S.scenes[speech[1]][i].place || ''; ui.place.textContent = place; ui.place.hidden = !place; ui.who.textContent = who.name; ui.role.textContent = who.role; ui.line.textContent = l.text; if (faces[l.who]) { ui.face.src = faces[l.who]; ui.face.hidden = false; } else ui.face.hidden = true; }
    }
    if (run && state.night !== shownNight) {
        shownNight = state.night; const [name, date] = nightName(state.night); ui.act.textContent = say('night', date, name); ui.act.classList.remove('is-shown'); void ui.act.offsetWidth; ui.act.classList.add('is-shown');
        shownLang = -1; shownOut = -1; setText(ui.tags[1].querySelector('span'), pileWord);
        ui.nightBar.querySelectorAll('u').forEach(u => u.remove()); night.visits.filter(x => x.type === 'cab').forEach(x => { const u = document.createElement('u'); u.style.left = x.t / K.nightLen * 100 + '%'; ui.nightBar.appendChild(u); });
    }
    stage.classList.toggle('is-waiting', state.phase === 'scene');
    // The row of counts, in the order the paper travels: house paper, machine-room paper, printed, to go out.
    // Each gauge shows how full the place is (what waits to go out is measured against one language's share, or the night's).
    const full = [K.paperCap, K.pileCap, Math.max(300, G.share(S.nights[state.night])), K.houseCap];
    [state.paper, state.pile, state.houseDone, state.housePaper].forEach((n, i) => {
        const tag = ui.tags[i]; setText(tag.querySelector('strong'), String(Math.round(n))); tag.querySelector('b').style.width = clamp(n / full[i], 0, 1) * 100 + '%';
        tag.classList.toggle('is-brim', i === 1 && n >= K.pileCap - 1); tag.classList.toggle('is-out', (i === 0 || i === 3) && n < 1); tag.classList.toggle('is-ready', i === 2 && n >= full[2]);
    });
    const ajar = run && state.hatch > 0.98, moving = [ajar && state.housePaper > 0 && state.paper < K.paperCap - 1, run && state.rpm > 0.05 && state.paper > 0 && state.pile < K.pileCap - 1, ajar && state.pile > 0];
    ui.go.forEach((el, i) => el.classList.toggle('is-on', moving[i]));
}
function finish() {
    const won = state.phase === 'won', stars = G.stars(state, S), total = Math.round(G.delivered(state));
    let best = null; try { best = JSON.parse(localStorage.getItem('undergroundPressBest') || 'null'); } catch (error) { best = null; }
    if (won && !dev && (!best || stars > best.stars || (stars === best.stars && total > best.n))) { best = { stars, n: total }; localStorage.setItem('undergroundPressBest', JSON.stringify(best)); }
    $('upEndTitle').textContent = say(won ? 'won' : state.reason);
    $('upEndStars').textContent = won ? '★'.repeat(stars) + '☆'.repeat(3 - stars) : ''; $('upEndStars').hidden = !won;
    const ending = won ? null : S.endings[state.reason];
    $('upEndTalk').hidden = !ending;
    if (ending) { const who = S.cast[ending.who]; $('upEndWho').textContent = who.name; $('upEndRole').textContent = who.role; $('upEndLine').textContent = ending.text; $('upEndFace').hidden = !faces[ending.who]; if (faces[ending.who]) $('upEndFace').src = faces[ending.who]; }
    $('upEndStats').textContent = won ? say('stats', total, state.raids) : say('lostStats', nightName(state.night).reverse().join(' · '), total);
    $('upEndBest').textContent = best ? say('best', '★'.repeat(best.stars), best.n) : ''; $('upEndBest').hidden = !best;
    ui.end.hidden = false; stage.classList.remove('is-playing'); ui.talk.hidden = true; talkKey = '';
}

// The eye: from the front on a wide screen; on an upright phone from the lane end, looking along the lots.
let viewW = 0, viewH = 0;
// What the player's fingers add to the fitted view: turn (az, el), zoom, and a slide of the picture (world units along the camera's right and up).
const view = { az: 0, el: 0, zoom: 1, px: 0, py: 0, dirty: false };
function resize() {
    const w = stage.clientWidth, h = stage.clientHeight; if (!w || !h || (w === viewW && h === viewH && !view.dirty)) return;
    viewW = w; viewH = h; view.dirty = false; renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, coarse ? 1.75 : 2)); renderer.setSize(w, h, false);
    const wide = clamp((w / h - 0.62) / 0.75, 0, 1), tall = wide < 0.5;
    camera.aspect = w / h; camera.fov = lerp(22, 30, wide); camera.updateProjectionMatrix();
    const az = clamp(lerp(-1.42, 0, wide) + view.az, -1.56, 1.2), el = clamp(lerp(0.72, 0.5, wide) + view.el, 0.16, 1.45);
    // On a tall screen the far end of the stables and the deep earth are left out, so the rooms come out larger.
    const x1 = tall ? 9.9 : BOX.x1, yb = tall ? -2.4 : BOX.y0, yt = tall ? 3.4 : BOX.y1;
    const dir = new THREE.Vector3(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)), look = new THREE.Vector3((BOX.x0 + x1) / 2, -0.6, (BOX.z0 + BOX.z1) / 2);
    const top = 1 - 2 * (tall ? 118 : 96) / h, bottom = -1 + 2 * (tall ? 104 : 70) / h;
    const corners = []; [BOX.x0, x1].forEach(x => [yb, yt].forEach(y => [BOX.z0, BOX.z1].forEach(z => corners.push(new THREE.Vector3(x, y, z)))));
    let near = 8, farD = 320;
    for (let i = 0; i < 22; i += 1) {
        const d = (near + farD) / 2; camera.position.copy(look).addScaledVector(dir, d); camera.lookAt(look); camera.updateMatrixWorld();
        let x0 = 9, xx = -9, y0 = 9, y1 = -9; corners.forEach(c => { tmp.copy(c).project(camera); x0 = Math.min(x0, tmp.x); xx = Math.max(xx, tmp.x); y0 = Math.min(y0, tmp.y); y1 = Math.max(y1, tmp.y); });
        if (xx - x0 <= 1.94 && y1 - y0 <= top - bottom) farD = d; else near = d;
    }
    // Slide the picture between the panels above and below.
    camera.position.copy(look).addScaledVector(dir, farD); camera.lookAt(look); camera.updateMatrixWorld();
    let x0 = 9, xx = -9, y0 = 9, y1 = -9; corners.forEach(c => { tmp.copy(c).project(camera); x0 = Math.min(x0, tmp.x); xx = Math.max(xx, tmp.x); y0 = Math.min(y0, tmp.y); y1 = Math.max(y1, tmp.y); });
    const half = Math.tan(camera.fov * Math.PI / 360) * farD, shift = ((top + bottom) / 2 - (y0 + y1) / 2) * half, side = -(x0 + xx) / 2 * half * camera.aspect;
    const up = new THREE.Vector3(0, 1, 0).applyQuaternion(camera.quaternion), right = new THREE.Vector3(1, 0, 0).applyQuaternion(camera.quaternion);
    camera.position.addScaledVector(up, -shift).addScaledVector(right, -side);
    // The player's zoom and slide: closer along the line of sight, then across it.
    view.unit = 2 * half / view.zoom / h;
    camera.position.addScaledVector(dir, -farD * (1 - 1 / view.zoom)).addScaledVector(right, -view.px).addScaledVector(up, view.py); camBase.copy(camera.position);
}
// One finger (or the mouse) turns the view, two fingers pinch to zoom and drag to slide, the wheel zooms, a double tap puts it back.
function gestures() {
    const touches = new Map(); let moved = false, span = 0, mid = null, lastTap = 0;
    const turn = () => { view.az = clamp(view.az, -1.6, 1.6); view.el = clamp(view.el, -0.6, 0.8); view.zoom = clamp(view.zoom, 0.8, 4); const lim = 14 * (1 - 1 / Math.max(1, view.zoom)) + 2; view.px = clamp(view.px, -lim, lim); view.py = clamp(view.py, -lim, lim); view.dirty = true; };
    stage.addEventListener('pointerdown', event => {
        audio.start(); if (event.target.closest('button, a')) return;
        touches.set(event.pointerId, { x: event.clientX, y: event.clientY, x0: event.clientX, y0: event.clientY }); if (touches.size === 1) moved = false; else { span = 0; mid = null; moved = true; }
        try { stage.setPointerCapture(event.pointerId); } catch { /* a pointer that is already gone */ }
    });
    stage.addEventListener('pointermove', event => {
        const p = touches.get(event.pointerId); if (!p) return;
        const dx = event.clientX - p.x, dy = event.clientY - p.y; p.x = event.clientX; p.y = event.clientY;
        if (touches.size === 1) {
            if (!moved && Math.hypot(p.x - p.x0, p.y - p.y0) < 8) return;
            moved = true; view.az -= dx * 0.006; view.el += dy * 0.005; turn();
        } else if (touches.size === 2) {
            const [a, b] = [...touches.values()], d = Math.hypot(a.x - b.x, a.y - b.y), m = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
            if (span > 0 && d > 0) view.zoom *= d / span;
            if (mid) { view.px += (m.x - mid.x) * (view.unit || 0.05); view.py += (m.y - mid.y) * (view.unit || 0.05); }
            span = d; mid = m; turn();
        }
    });
    const lift = event => {
        if (!touches.delete(event.pointerId)) return; span = 0; mid = null;
        if (touches.size || moved || event.type !== 'pointerup') return;
        const now = performance.now(); if (now - lastTap < 320) { Object.assign(view, { az: 0, el: 0, zoom: 1, px: 0, py: 0, dirty: true }); lastTap = 0; return; } lastTap = now;
        if (state && state.phase === 'scene') pending.advance = true;
    };
    stage.addEventListener('pointerup', lift); stage.addEventListener('pointercancel', lift);
    stage.addEventListener('wheel', event => { if (!stage.classList.contains('is-playing')) return; event.preventDefault(); view.zoom *= Math.exp(-event.deltaY * 0.0012); turn(); }, { passive: false });
}
function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min(0.1, (now - last) / 1000); last = now;
    if (document.hidden || dt <= 0) return;
    clock += dt; resize();
    if (state) {
        acc += dt; let n = 0;
        while (acc >= K.dt && n < 6) { G.step(state, S, pending); pending = {}; state.events.forEach(handle); state.events.length = 0; acc -= K.dt; n += 1; }
        if (n === 6) acc = 0;
        if (endT > 0 && (state.phase === 'won' || state.phase === 'lost')) { endT -= dt; if (endT <= 0) finish(); }
    }
    syncWorld(dt);
    if (state) syncPanels();
    flashT = Math.max(0, flashT - dt); ui.flash.style.opacity = String(Math.min(0.55, flashT * 1.2));
    shake = Math.max(0, shake - dt * 1.6); const sk = calm ? 0 : shake * 0.35; camera.position.set(camBase.x + (R() - 0.5) * sk, camBase.y + (R() - 0.5) * sk, camBase.z + (R() - 0.5) * sk);
    renderer.render(scene, camera);
}

// ── Hands.
const lever = level => { if (state && state.phase === 'run') pending.throttle = clamp(level, 0, 2); };
function boot() {
    if (!renderer) { $('upNoWebgl').hidden = false; ui.start.querySelector('button').disabled = true; return; }
    renderer.shadowMap.enabled = true; moon.castShadow = true; moon.shadow.mapSize.set(coarse ? 1024 : 2048, coarse ? 1024 : 2048);
    Object.assign(moon.shadow.camera, { left: -26, right: 26, top: 22, bottom: -22, near: 1, far: 90 }); moon.shadow.camera.updateProjectionMatrix(); moon.shadow.bias = -0.0005; moon.shadow.normalBias = 0.05;
    built = {}; buildEarth(); buildLane(); buildYard(); buildTown();
    Object.assign(built, { house: buildHouse(), press: buildStables(), callers: buildPeople() });
    const tan = mat(0x8a6a3c), red = mat(0xa21e2a), string = mat(0x3a2a1c);
    sheets = [stack(P.reams[0], P.reams[1], 1.0, 1.2, M.ream, world, 1, 6, string, tan), stack(P.pile[0], P.pile[1], 0.9, 1.0, M.paper, world, 1, 5, red, null), stack(P.houseStack[0], P.houseStack[1], 1.8, 1.4, M.paper, world, 2, 12, red, red), stack(P.houseReams[0], P.houseReams[1], 1.9, 1.5, M.ream, world, 2, 16, string, tan)];
    sheets[1].top.visible = sheets[2].top.visible = true;
    sheets.forEach(s => { s.g.position.y = s === sheets[0] ? 0.1 : s === sheets[1] ? 0.76 : 0.06; });
    faces = portraits();
    gestures();
    ui.lever.forEach(b => b.addEventListener('click', () => lever(Number(b.dataset.level))));
    ui.hatch.addEventListener('click', () => { if (state && state.phase === 'run') pending.hatch = 'toggle'; });
    ui.forme.addEventListener('click', () => { if (state && state.phase === 'run') pending.forme = true; });
    ui.door.addEventListener('click', () => { if (state && state.phase === 'run') pending.door = true; });
    document.querySelectorAll('[data-up-start]').forEach(b => b.addEventListener('click', () => { audio.start(); begin(dev ? Number(new URLSearchParams(location.search).get('at')) || 0 : 0); }));
    ui.sound.setAttribute('aria-pressed', String(audio.on));
    ui.sound.addEventListener('click', () => { audio.set(!audio.on); ui.sound.setAttribute('aria-pressed', String(audio.on)); });
    window.addEventListener('keydown', event => {
        if (!state || event.target.closest('input, textarea, select') || event.metaKey || event.ctrlKey || event.altKey) return;
        const k = event.key.toLowerCase();
        if (state.phase === 'scene' && (k === ' ' || k === 'enter')) { pending.advance = true; event.preventDefault(); return; }
        if (state.phase !== 'run') return;
        if (k === 'f') { pending.forme = true; event.preventDefault(); } else if (k === 'w' || k === 'arrowup') { lever(state.throttle + 1); event.preventDefault(); } else if (k === 's' || k === 'arrowdown') { lever(state.throttle - 1); event.preventDefault(); } else if (k === ' ') { pending.hatch = 'toggle'; event.preventDefault(); } else if (k === 'enter' || k === 'd') { pending.door = true; event.preventDefault(); }
    });
    let best = null; try { best = JSON.parse(localStorage.getItem('undergroundPressBest') || 'null'); } catch (error) { best = null; }
    if (best) { $('upStartBest').textContent = say('best', '★'.repeat(best.stars), best.n); $('upStartBest').hidden = false; }
    last = performance.now(); requestAnimationFrame(frame);
}
boot();
