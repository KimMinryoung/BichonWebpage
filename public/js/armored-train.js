// 「장갑열차」의 화면: Three.js로 그린 판, 입력, 대사창, 소리.
// 규칙은 armored-train-engine.js가 돌리고, 여기서는 그 상태와 사건을 그린다.
// 모형은 모두 코드로 만든 상자·원기둥 조합이다(외부 모델·텍스처 없음).
import * as THREE from './vendor/three-0.188.0.module.min.js';

// The script in the page's language: the English one lays its words over the Korean (same keys, same line counts).
const G = window.ArmoredTrain, S = document.documentElement.lang === 'en' ? Object.assign({}, window.ArmoredTrainScript, window.ArmoredTrainScript.en) : window.ArmoredTrainScript, K = G.K;
const say = (name, ...values) => S.words[name].replace(/\{(\d)\}/g, (m, i) => values[i]);
const $ = id => document.getElementById(id);
const stage = $('atStage');
const dev = stage.dataset.dev === '1';
const coarse = matchMedia('(pointer: coarse)').matches;
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const rngOf = seed => { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
const lerp = (a, b, k) => a + (b - a) * k;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));

// ── The line: gentle bends. A place is (s along the rails, d to the side).
const zc = s => 14 * Math.sin(s / 260) + 6 * Math.sin(s / 97 + 1);
const dz = s => 14 / 260 * Math.cos(s / 260) + 6 / 97 * Math.cos(s / 97 + 1);
const yaw = s => -Math.atan(dz(s));
// The country changes with the stations: snowy forest, then river and fields, then the dry steppe of the pits.
const sstep = (a, b, x) => { const k = clamp((x - a) / (b - a), 0, 1); return k * k * (3 - 2 * k); };
const biome = s => sstep(1180, 1420, s) + sstep(2780, 3020, s);
const LAND = [[0.957, 0.969, 0.984], [0.56, 0.63, 0.40], [0.71, 0.64, 0.44]];
const land = b => { const i = Math.min(1, Math.floor(b)), k = b - i; return LAND[i].map((x, j) => x + (LAND[i + 1][j] - x) * k); };
const put = (o, s, d, y) => { o.position.set(s, y || 0, zc(s) + (d || 0)); return o; };

// ── Shapes and paints.
const mat = (color, more) => new THREE.MeshLambertMaterial(Object.assign({ color, flatShading: true }, more));
const glow = (color, more) => new THREE.MeshBasicMaterial(Object.assign({ color }, more));
const M = {
    hull: mat(0x4c5d4b), hull2: mat(0x39473a), white: mat(0x8f959a), white2: mat(0x70767c),
    steel: mat(0x2a2e33), iron: mat(0x55595e), red: mat(0xb3202c), wood: mat(0x6e4c33), wood2: mat(0x4a3424), fresh: mat(0xb08a5a),
    snow: mat(0xf4f7fb), drift: mat(0xe2eaf3), sand: mat(0xa89a78), skin: mat(0xd9a784), boots: mat(0x1f1c1a),
    coat: mat(0x6b6456), grey: mat(0x7a7f86), khaki: mat(0x76734f), black: mat(0x1b1b1d), coal: mat(0x17181a),
    plaster: mat(0xc9b79a), logs: mat(0x6a4a35), ice: mat(0x5d7b93), plank: mat(0x8a7357), crater: mat(0x35312e),
    pine: mat(0xffffff, { vertexColors: true }), birch: mat(0xe6e1d6), twig: mat(0x9a8e84), bush: mat(0x55493f),
    lamp: new THREE.MeshLambertMaterial({ color: 0x55492a, emissive: 0xffc55a, emissiveIntensity: 0 }),
    fir: mat(0x2f4f34), ground: mat(0xf4f7fb), thatch: mat(0xb08d4a), hut: mat(0xe9e4d6), straw: mat(0xbfa466), poplar: mat(0xa89a52), slag: mat(0x3d3936), brick: mat(0x7a4032), tuft: mat(0x8f8250), kurgan: mat(0xa3925f), roofIron: mat(0x6b3f33), tint: mat(0xffffff), green: mat(0x2f8a4a),
    gold: mat(0xc9a54a), blue: mat(0x2f4a86), flagWhite: mat(0xe9e9e4),
};
const unitBox = new THREE.BoxGeometry(1, 1, 1);
const unitCyl = new THREE.CylinderGeometry(1, 1, 1, 10);
const unitCone = new THREE.ConeGeometry(1, 1, 7);
const unitRoof = new THREE.ConeGeometry(0.7071, 1, 4).rotateY(Math.PI / 4);
const unitBall = new THREE.IcosahedronGeometry(1, 1);
const pineCone = (() => {
    const g = new THREE.ConeGeometry(1, 1, 7).toNonIndexed(), p = g.attributes.position, c = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i += 1) { const top = p.getY(i) > 0; c.set(top ? [0.93, 0.96, 1] : [0.13, 0.25, 0.17], i * 3); }
    g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.computeVertexNormals(); return g;
})();
function mesh(geo, m, sx, sy, sz, x, y, z, parent) {
    const o = new THREE.Mesh(geo, m); o.scale.set(sx, sy, sz); o.position.set(x || 0, y || 0, z || 0); o.castShadow = true; o.receiveShadow = true;
    if (parent) parent.add(o); return o;
}
const box = (w, h, d, m, x, y, z, parent) => mesh(unitBox, m, w, h, d, x, y, z, parent);
const cyl = (r, h, m, x, y, z, parent) => mesh(unitCyl, m, r, h, r, x, y, z, parent);
const cone = (r, h, m, x, y, z, parent) => mesh(unitCone, m, r, h, r, x, y, z, parent);
const along = o => { o.rotation.z = Math.PI / 2; return o; };   // a cylinder laid along the car
const across = o => { o.rotation.x = Math.PI / 2; return o; };  // a cylinder laid across the rails
function label(text, w, h, color, bg) {
    const c = document.createElement('canvas'); c.width = 512; c.height = Math.max(32, Math.round(512 * h / w));
    const x = c.getContext('2d');
    if (bg) { x.fillStyle = bg; x.fillRect(0, 0, c.width, c.height); }
    x.fillStyle = color; x.font = `bold ${Math.round(c.height * 0.6)}px sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle';
    x.fillText(text, c.width / 2, c.height / 2 + c.height * 0.04, c.width * 0.92);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
    return new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshLambertMaterial({ map: t, transparent: !bg }));
}
const starShape = (() => {
    const sh = new THREE.Shape();
    for (let i = 0; i < 10; i += 1) { const r = i % 2 ? 0.4 : 1, a = Math.PI / 2 + i * Math.PI / 5; if (i) sh.lineTo(Math.cos(a) * r, Math.sin(a) * r); else sh.moveTo(Math.cos(a) * r, Math.sin(a) * r); }
    return new THREE.ShapeGeometry(sh);
})();
const star = (size, x, y, z, parent, back) => { const o = new THREE.Mesh(starShape, M.red); o.scale.setScalar(size); o.position.set(x, y, z); if (back) o.rotation.y = Math.PI; parent.add(o); return o; };

// ── The stage.
const canvas = $('atCanvas');
let renderer;
try { renderer = new THREE.WebGLRenderer({ canvas, antialias: !coarse, powerPreference: 'high-performance' }); } catch (error) { renderer = null; }
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(42, 1.6, 1, 1100);
const hemi = new THREE.HemisphereLight(0xdfe9f5, 0x8f97a3, 1.4);
const sun = new THREE.DirectionalLight(0xfff1dc, 2.6);
scene.add(hemi, sun, sun.target);
scene.fog = new THREE.Fog(0xc9d6e2, 150, 520);
scene.background = new THREE.Color(0xc9d6e2);
const ground = new THREE.Mesh(new THREE.PlaneGeometry(1800, 1800).rotateX(-Math.PI / 2), M.ground);
ground.receiveShadow = true; scene.add(ground);
const blast = [0, 1].map(() => { const l = new THREE.PointLight(0xffa040, 0, 90, 1.6); scene.add(l); return l; });
const firebox = new THREE.PointLight(0xff7a30, 30, 16, 1.8); scene.add(firebox);
const horizon = new THREE.Mesh(new THREE.PlaneGeometry(520, 190), (() => {
    const c = document.createElement('canvas'); c.width = 256; c.height = 128; const x = c.getContext('2d');
    const g = x.createRadialGradient(128, 128, 4, 128, 128, 128); g.addColorStop(0, 'rgba(255,150,60,1)'); g.addColorStop(0.5, 'rgba(230,70,30,.5)'); g.addColorStop(1, 'rgba(200,40,20,0)');
    x.fillStyle = g; x.fillRect(0, 0, 256, 128);
    return new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false, fog: false, blending: THREE.AdditiveBlending, opacity: 0 });
})());
horizon.rotation.y = -Math.PI / 2; scene.add(horizon);
const disc = new THREE.Mesh(new THREE.CircleGeometry(16, 20), glow(0xfff6e0, { fog: false, transparent: true, opacity: 0.9 })); scene.add(disc);

// Light by the hour: morning at the depot, a low sun over the river, night at Stepnaya.
const HOURS = [
    { at: 0, sky: 0xc9d6e2, sun: 0xfff1dc, power: 2.6, sky2: 0xdfe9f5, soil: 0x8f97a3, fill: 1.4, high: 95, night: 0 },
    { at: 0.4, sky: 0xd3d6dc, sun: 0xfff0dc, power: 2.5, sky2: 0xe2e6ee, soil: 0x93969f, fill: 1.35, high: 72, night: 0 },
    { at: 0.62, sky: 0xe6bd9c, sun: 0xffb27a, power: 2.2, sky2: 0xd6c2c0, soil: 0x7f7890, fill: 1.1, high: 36, night: 0.25 },
    { at: 0.74, sky: 0x6c6a92, sun: 0xd98672, power: 1.2, sky2: 0x8b8ab0, soil: 0x4e4a66, fill: 0.9, high: 26, night: 0.7 },
    { at: 1, sky: 0x1c2136, sun: 0x93a8dc, power: 0.75, sky2: 0x4a5680, soil: 0x262a40, fill: 0.75, high: 80, night: 1 },
];
const cA = new THREE.Color(), cB = new THREE.Color();
const mix = (a, b, k) => cA.setHex(a).lerp(cB.setHex(b), k);
let night = 0;
function hour(p) {
    let i = 0; while (i < HOURS.length - 2 && p > HOURS[i + 1].at) i += 1;
    const a = HOURS[i], b = HOURS[i + 1], k = clamp((p - a.at) / (b.at - a.at), 0, 1);
    scene.fog.color.copy(mix(a.sky, b.sky, k)); scene.background.copy(scene.fog.color);
    sun.color.copy(mix(a.sun, b.sun, k)); sun.intensity = lerp(a.power, b.power, k);
    hemi.color.copy(mix(a.sky2, b.sky2, k)); hemi.groundColor.copy(mix(a.soil, b.soil, k)); hemi.intensity = lerp(a.fill, b.fill, k);
    night = lerp(a.night, b.night, k);
    M.lamp.emissiveIntensity = night * 1.6;
    disc.material.color.copy(mix(a.sun, b.sun, k)).lerp(cB.setHex(0xffffff), 0.4);
    return lerp(a.high, b.high, k);
}

// ── Puffs: smoke, fire, snow and earth, one cloud of points.
const PUFFS = 1400;
const puffs = (() => {
    const geo = new THREE.BufferGeometry();
    const pos = new Float32Array(PUFFS * 3), size = new Float32Array(PUFFS), col = new Float32Array(PUFFS * 4);
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('aSize', new THREE.BufferAttribute(size, 1)); geo.setAttribute('aColor', new THREE.BufferAttribute(col, 4));
    const material = new THREE.ShaderMaterial({
        uniforms: { uScale: { value: 600 }, uFog: { value: new THREE.Color() }, uNear: { value: 150 }, uFar: { value: 520 } },
        vertexShader: 'attribute float aSize; attribute vec4 aColor; varying vec4 vColor; varying float vDepth; uniform float uScale; void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = aSize * uScale / -mv.z; vColor = aColor; vDepth = -mv.z; }',
        fragmentShader: 'varying vec4 vColor; varying float vDepth; uniform vec3 uFog; uniform float uNear; uniform float uFar; void main(){ float r = length(gl_PointCoord - 0.5); float a = smoothstep(0.5, 0.18, r) * vColor.a; if (a < 0.01) discard; float f = smoothstep(uNear, uFar, vDepth); gl_FragColor = vec4(mix(vColor.rgb, uFog, f * 0.85), a); }',
        transparent: true, depthWrite: false,
    });
    const points = new THREE.Points(geo, material); points.frustumCulled = false; points.renderOrder = 5; scene.add(points);
    const list = Array.from({ length: PUFFS }, () => ({ life: 1, max: 0 }));
    let next = 0;
    // o: { p: [x, y, z], v: [x, y, z], max, s0, s1, c0, c1, a, g, drag }
    function add(o) {
        const it = list[next]; next = (next + 1) % PUFFS;
        Object.assign(it, { g: 0, drag: 1, a: 1, c1: o.c0 }, o, { life: 0, x: o.p[0], y: o.p[1], z: o.p[2], vx: o.v[0], vy: o.v[1], vz: o.v[2] });
    }
    function update(dt) {
        for (let i = 0; i < PUFFS; i += 1) {
            const it = list[i];
            if (it.life >= it.max) { size[i] = 0; continue; }
            it.life += dt; const k = Math.min(1, it.life / it.max), drag = Math.pow(it.drag, dt * 60);
            it.vy += it.g * dt; it.vx *= drag; it.vy *= drag; it.vz *= drag;
            it.x += it.vx * dt; it.y += it.vy * dt; it.z += it.vz * dt;
            if (it.y < 0.1 && it.g < 0) { it.y = 0.1; it.vy = 0; it.vx *= 0.5; it.vz *= 0.5; }
            pos[i * 3] = it.x; pos[i * 3 + 1] = it.y; pos[i * 3 + 2] = it.z;
            size[i] = lerp(it.s0, it.s1, k);
            col[i * 4] = lerp(it.c0[0], it.c1[0], k); col[i * 4 + 1] = lerp(it.c0[1], it.c1[1], k); col[i * 4 + 2] = lerp(it.c0[2], it.c1[2], k);
            col[i * 4 + 3] = it.a * (1 - k) * Math.min(1, it.life * 12);
        }
        geo.attributes.position.needsUpdate = true; geo.attributes.aSize.needsUpdate = true; geo.attributes.aColor.needsUpdate = true;
        material.uniforms.uFog.value.copy(scene.fog.color).convertLinearToSRGB();
    }
    return { add, update, material };
})();
const R = Math.random;
let dust = [0.96, 0.98, 1];   // what wheels, hooves and shells throw up: snow, then the dust of the steppe
const spread = n => (R() - 0.5) * 2 * n;
const FIRE = [1, 0.72, 0.28], EMBER = [0.9, 0.3, 0.1], SOOT = [0.16, 0.15, 0.15], EARTH = [0.3, 0.26, 0.22];
function smoke(x, y, z, n, big, dark) {
    for (let i = 0; i < n; i += 1) puffs.add({ p: [x + spread(0.6), y, z + spread(0.6)], v: [spread(1.2) - 1.5, 2.5 + R() * 2.5, spread(1.2) + 1], max: 2.2 + R() * 2.4, s0: 1.4 * big, s1: 7 * big, c0: dark ? SOOT : [0.42, 0.42, 0.44], c1: dark ? [0.4, 0.4, 0.42] : [0.82, 0.84, 0.88], a: 0.7, drag: 0.985 });
}
function burst(x, y, z, power, snowy) {
    for (let i = 0; i < 10 * power; i += 1) puffs.add({ p: [x + spread(1), y + R(), z + spread(1)], v: [spread(7), 3 + R() * 9, spread(7)], max: 0.35 + R() * 0.45, s0: 5 * power, s1: 1.5, c0: FIRE, c1: EMBER, a: 1, drag: 0.93 });
    for (let i = 0; i < 9 * power; i += 1) puffs.add({ p: [x + spread(1.5), y + 1, z + spread(1.5)], v: [spread(4), 4 + R() * 5, spread(4)], max: 1.8 + R() * 2, s0: 3 * power, s1: 10 * power, c0: SOOT, c1: [0.5, 0.5, 0.52], a: 0.75, drag: 0.96 });
    for (let i = 0; i < 14 * power; i += 1) puffs.add({ p: [x + spread(1.5), y + 0.3, z + spread(1.5)], v: [spread(11), 6 + R() * 12, spread(11)], max: 0.9 + R() * 0.8, s0: 1.6, s1: 0.9, c0: snowy ? dust : EARTH, c1: snowy ? dust : EARTH, a: 1, g: -26, drag: 0.99 });
}
function sparks(x, y, z, n) {
    for (let i = 0; i < n; i += 1) puffs.add({ p: [x, y, z], v: [spread(9), 2 + R() * 8, spread(9)], max: 0.3 + R() * 0.4, s0: 0.9, s1: 0.3, c0: [1, 0.9, 0.5], c1: EMBER, a: 1, g: -22 });
}
const snowfall = (() => {
    const N = coarse ? 500 : 900, geo = new THREE.BufferGeometry(), p = new Float32Array(N * 3);
    for (let i = 0; i < N; i += 1) p.set([spread(150), R() * 70, spread(110)], i * 3);
    geo.setAttribute('position', new THREE.BufferAttribute(p, 3));
    const dot = document.createElement('canvas'); dot.width = dot.height = 32; const dx = dot.getContext('2d'); dx.fillStyle = '#fff'; dx.beginPath(); dx.arc(16, 16, 13, 0, 7); dx.fill();
    const points = new THREE.Points(geo, new THREE.PointsMaterial({ color: 0xffffff, size: 0.5, map: new THREE.CanvasTexture(dot), transparent: true, opacity: 0.8, depthWrite: false }));
    points.frustumCulled = false; scene.add(points);
    return { points, update(dt, cx, cz, moved) {
        for (let i = 0; i < N; i += 1) {
            let x = p[i * 3] - (moved + 5 * dt), y = p[i * 3 + 1] - (7 + (i % 5)) * dt, z = p[i * 3 + 2] + 2 * dt;
            if (y < 0) y += 70; if (x < -150) x += 300; if (x > 150) x -= 300; if (z > 110) z -= 220;
            p[i * 3] = x; p[i * 3 + 1] = y; p[i * 3 + 2] = z;
        }
        geo.attributes.position.needsUpdate = true; points.position.set(cx, 0, cz);
    } };
})();

// ── The rolling stock.
function wheel(r, m, x, z, car) {
    const g = new THREE.Group(); g.position.set(x, r + 0.12, z); g.rotation.x = Math.PI / 2;
    cyl(r, 0.24, m, 0, 0, 0, g); box(r * 1.7, 0.27, 0.16, M.iron, 0, 0, 0, g); box(0.16, 0.27, r * 1.7, M.iron, 0, 0, 0, g);
    g.userData.r = r; car.add(g); car.userData.wheels.push(g); return g;
}
function gunCar(pal, slogan) {
    const car = new THREE.Group(); car.userData.wheels = [];
    box(9.6, 0.5, 2.5, M.steel, 0, 1.15, 0, car); box(9.7, 1.8, 3.1, pal[0], 0, 2.3, 0, car); box(8.7, 0.8, 2.5, pal[1], 0, 3.55, 0, car);
    box(9.9, 0.25, 3.3, pal[1], 0, 1.45, 0, car);
    [-3.4, -2.3, 2.3, 3.4].forEach(x => [-1.05, 1.05].forEach(z => wheel(0.55, M.steel, x, z, car)));
    [-3, 3].forEach(x => [-1, 1].forEach(z => along(cyl(0.07, 0.9, M.steel, x, 2.5, z * 1.75, car)).rotation.set(Math.PI / 2, 0, 0)));
    const turret = new THREE.Group(); turret.position.set(0, 3.95, 0); car.add(turret);
    cyl(1.25, 1.0, pal[1], 0, 0.5, 0, turret); cyl(1.0, 0.25, pal[0], 0, 1.1, 0, turret);
    const barrel = new THREE.Group(); barrel.position.set(0.9, 0.55, 0); turret.add(barrel);
    along(cyl(0.17, 3.4, M.steel, 1.7, 0, 0, barrel)); along(cyl(0.25, 0.5, M.steel, 3.5, 0, 0, barrel)); box(1.2, 0.7, 0.9, pal[0], 0.2, 0, 0, barrel);
    car.userData.turret = turret; car.userData.barrel = barrel;
    if (pal[0] === M.hull) { star(0.55, -3.2, 2.5, 1.57, car); star(0.55, 3.2, 2.5, -1.57, car, true); }
    if (slogan) { const a = label(slogan, 4.6, 0.62, '#e9e4d4'); a.position.set(0.6, 2.45, 1.57); car.add(a); const b = label(slogan, 4.6, 0.62, '#e9e4d4'); b.position.set(-0.6, 2.45, -1.57); b.rotation.y = Math.PI; car.add(b); }
    return car;
}
function engineCar(pal, banner) {
    const car = new THREE.Group(); car.userData.wheels = [];
    box(9, 0.5, 2.5, M.steel, 0, 1.3, 0, car); box(5.6, 2.3, 2.9, pal[0], 1.5, 2.75, 0, car); box(0.7, 1.7, 2.6, pal[1], 4.5, 2.45, 0, car);
    box(3.1, 3.2, 3.1, pal[0], -2.9, 3.15, 0, car); box(3.5, 0.22, 3.4, pal[1], -2.9, 4.85, 0, car); box(9.2, 0.3, 3.2, pal[1], 0, 1.6, 0, car);
    cyl(0.4, 1.3, M.steel, 3.2, 4.5, 0, car); cyl(0.5, 0.2, M.steel, 3.2, 5.2, 0, car); cyl(0.6, 0.6, pal[1], 1.3, 4.1, 0, car); cyl(0.35, 0.5, pal[1], -0.2, 4.1, 0, car);
    [-0.6, 1.4, 3.3].forEach(x => [-1.05, 1.05].forEach(z => wheel(0.85, M.red, x, z, car)));
    [-3.4, -2.3].forEach(x => [-1.05, 1.05].forEach(z => wheel(0.55, M.steel, x, z, car)));
    car.userData.rods = [-1, 1].map(z => box(4.3, 0.16, 0.12, M.iron, 1.35, 0.97, z * 1.28, car));
    mesh(unitBox, M.lamp, 0.45, 0.45, 0.45, 4.95, 3.5, 0, car);
    const beam = new THREE.Mesh(new THREE.ConeGeometry(5, 34, 12, 1, true).rotateZ(Math.PI / 2).translate(17, 0, 0), glow(0xffe9a8, { transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }));
    beam.position.set(5.2, 3.5, 0); beam.rotation.z = -0.07; car.add(beam); car.userData.beam = beam;
    cyl(0.05, 2.6, M.steel, -3.9, 6.1, 1.2, car);
    const flag = new THREE.Group(); flag.position.set(-3.9, 6.75, 1.2); car.add(flag);
    const cloth = banner.map((m, i) => { const o = new THREE.Mesh(new THREE.PlaneGeometry(2, 1.15 / banner.length, 8, 1), m); o.position.set(-1, 0.4 - (i + 0.5) * 1.15 / banner.length + 0.2, 0); flag.add(o); return o; });
    car.userData.cloth = cloth; car.userData.stack = new THREE.Vector3(3.2, 5.4, 0);
    return car;
}
function tenderCar(pal) {
    const car = new THREE.Group(); car.userData.wheels = [];
    box(4.6, 0.5, 2.5, M.steel, 0, 1.15, 0, car); box(4.7, 2.0, 3.0, pal[0], 0, 2.4, 0, car);
    for (let i = 0; i < 6; i += 1) box(1.1, 0.6, 1.0, M.coal, -1.6 + (i % 3) * 1.5, 3.55 + (i % 2) * 0.15, i < 3 ? -0.6 : 0.6, car).rotation.y = i;
    [-1.4, 1.4].forEach(x => [-1.05, 1.05].forEach(z => wheel(0.55, M.steel, x, z, car)));
    return car;
}
function flatCar() {
    const car = new THREE.Group(); car.userData.wheels = [];
    box(8, 0.4, 2.8, M.wood2, 0, 1.2, 0, car);
    for (let i = 0; i < 4; i += 1) box(6.6, 0.16, 0.14, M.iron, -0.4, 1.5 + (i >> 1) * 0.18, -0.9 + (i % 2) * 0.3, car);
    for (let i = 0; i < 6; i += 1) box(2.4, 0.22, 0.32, M.wood, -1.6 + (i % 3) * 0.5, 1.52 + (i > 2 ? 0.24 : 0), 0.6, car);
    for (let i = 0; i < 5; i += 1) box(0.95, 0.4, 0.55, M.sand, 3.3, 1.6 + (i > 2 ? 0.4 : 0), -0.9 + (i % 3) * 0.9 - (i > 2 ? -0.45 : 0), car);
    [-2.7, 2.7].forEach(x => [-1.05, 1.05].forEach(z => wheel(0.55, M.steel, x, z, car)));
    return car;
}
// The armor shows on the train itself: burnt, holed plates appear car by car as it goes
// (and go again when a station mends it), then smoke, then fire.
const scars = [];
const scorchMat = mat(0x141312), emberMat = glow(0xff6a1e);
function scar(car, half, side, y0, y1, seed) {
    const r = rngOf(seed);
    for (let i = 0; i < 7; i += 1) {
        const g = new THREE.Group(), w = 0.9 + r() * 1.3, h = 0.5 + r() * 0.7, front = i % 2 ? 1 : -1;
        box(w, h, 0.08, scorchMat, 0, 0, 0, g).rotation.z = (r() - 0.5) * 0.8; box(w * 0.55, h * 0.5, 0.1, scorchMat, w * 0.3, h * 0.3, 0, g).rotation.z = r();
        if (i > 3) box(w * 0.3, h * 0.3, 0.12, emberMat, 0, 0, 0, g);
        g.position.set((r() - 0.5) * 2 * half, lerp(y0, y1, r()), front * (side + 0.03)); g.visible = false; car.add(g);
        scars.push({ g, rank: r() });
    }
}
const RED = [M.hull, M.hull2], WHITE = [M.white, M.white2];
const train = [
    { car: flatCar(), at: 18 }, { car: gunCar(RED, 'КРАСНЫЙ ВАРЯГ'), at: 8.5, turret: 0 }, { car: engineCar(RED, [M.red]), at: -1.5 },
    { car: tenderCar(RED), at: -9 }, { car: gunCar(RED, 'КРАСНЫЙ ВАРЯГ'), at: -17, turret: 1 },
];
train.forEach(t => scene.add(t.car));
scar(train[1].car, 4.3, 1.55, 1.7, 3.1, 11); scar(train[2].car, 4, 1.56, 1.9, 3.7, 12); scar(train[3].car, 2, 1.5, 1.7, 3.2, 13); scar(train[4].car, 4.3, 1.55, 1.7, 3.1, 14);
scars.sort((a, b) => a.rank - b.rank);
const hullClean = [M.hull.color.clone(), M.hull2.color.clone()], hullBurnt = new THREE.Color(0x2a2c27);
train[4].car.userData.rest = Math.PI;
function rollCar(car, s, d, travelled, tilt) {
    put(car, s, d); car.rotation.set(tilt || 0, yaw(s), 0);
    car.userData.wheels.forEach(w => { w.rotation.y = -travelled / w.userData.r; });
    if (car.userData.rods) { const a = -travelled / 0.85; car.userData.rods.forEach(rod => { rod.position.x = 1.35 + Math.cos(a) * 0.45; rod.position.y = 0.97 - Math.sin(a) * 0.45; }); }
}
function wave(car, time, wind) {
    if (!car.userData.cloth) return;
    car.userData.cloth.forEach(o => {
        const p = o.geometry.attributes.position;
        for (let i = 0; i < p.count; i += 1) { const x = p.getX(i) + 1; p.setZ(i, Math.sin(x * 3.2 - time * (5 + wind * 0.4)) * 0.16 * (1 - x / 2)); }
        p.needsUpdate = true;
    });
}
function aimTurret(car, x, z, dt) {
    const turret = car.userData.turret;
    const want = x === null ? (car.userData.rest || 0) : Math.atan2(-(z - car.position.z), x - car.position.x) - car.rotation.y;
    let diff = (want - turret.rotation.y) % (Math.PI * 2); if (diff > Math.PI) diff -= Math.PI * 2; if (diff < -Math.PI) diff += Math.PI * 2;
    turret.rotation.y += diff * Math.min(1, dt * 9);
    car.userData.barrel.position.x += (0.9 - car.userData.barrel.position.x) * Math.min(1, dt * 6);
}

// ── People, horses, guns.
function figure(coat, hat, rifle) {
    const g = new THREE.Group();
    box(0.24, 0.8, 0.22, M.boots, 0, 0.4, -0.14, g); box(0.24, 0.8, 0.22, M.boots, 0, 0.4, 0.14, g);
    box(0.36, 0.78, 0.56, coat, 0, 1.2, 0, g); box(0.3, 0.3, 0.3, M.skin, 0, 1.76, 0, g); box(0.36, 0.16, 0.36, hat, 0, 1.98, 0, g);
    const arm = new THREE.Group(); arm.position.set(0, 1.52, 0.38); box(0.16, 0.66, 0.16, coat, 0, -0.3, 0, arm); g.add(arm);
    box(0.16, 0.66, 0.16, coat, 0, 1.22, -0.38, g);
    if (rifle) box(0.06, 1.3, 0.06, M.steel, 0.2, 1.3, -0.3, g).rotation.z = -0.3;
    g.userData.arm = arm; return g;
}
const HORSES = [mat(0x5a3d2a), mat(0x2b2422), mat(0x8a7a6a), mat(0x74482c)];
function horseman(i) {
    const g = new THREE.Group(), body = new THREE.Group(); g.add(body); const hm = HORSES[i % HORSES.length];
    box(1.9, 0.75, 0.6, hm, 0, 1.4, 0, body); box(0.45, 0.95, 0.4, hm, 1.0, 1.95, 0, body).rotation.z = -0.5; box(0.7, 0.34, 0.34, hm, 1.5, 2.35, 0, body);
    box(0.1, 0.6, 0.1, M.black, -1.0, 1.35, 0, body).rotation.z = -0.5;
    g.userData.legs = [[0.7, 0.2], [0.7, -0.2], [-0.7, 0.2], [-0.7, -0.2]].map(([x, z]) => { const leg = new THREE.Group(); leg.position.set(x, 1.1, z); box(0.18, 1.0, 0.18, hm, 0, -0.5, 0, leg); body.add(leg); return leg; });
    box(0.4, 0.8, 0.5, M.grey, -0.1, 2.2, 0, body); box(0.28, 0.28, 0.28, M.skin, -0.1, 2.76, 0, body); box(0.36, 0.26, 0.36, M.black, -0.1, 3.0, 0, body);
    const arm = new THREE.Group(); arm.position.set(0, 2.5, 0.34); box(0.14, 0.6, 0.14, M.grey, 0, 0.3, 0, arm); box(0.05, 1.1, 0.03, M.flagWhite, 0, 1.1, 0, arm); arm.rotation.z = -0.6; body.add(arm);
    g.userData.body = body; g.userData.phase = R() * 6; return g;
}
function sandbags(g, r, from, to, layers) {
    for (let l = 0; l < layers; l += 1) for (let a = from + l * 0.12; a < to; a += 0.42) { const b = box(1.0, 0.42, 0.6, M.sand, Math.cos(a) * r, 0.22 + l * 0.42, Math.sin(a) * r, g); b.rotation.y = -a + Math.PI / 2; }
}
function fieldGun() {
    const g = new THREE.Group(), piece = new THREE.Group(); g.add(piece);
    [-0.75, 0.75].forEach(z => across(cyl(0.62, 0.14, M.wood2, 0, 0.62, z, piece)));
    box(0.12, 1.15, 1.5, M.khaki, 0.35, 1.05, 0, piece); const barrel = along(cyl(0.12, 2.3, M.steel, 1.1, 1.1, 0, piece)); barrel.rotation.z = Math.PI / 2 - 0.12;
    box(2.2, 0.14, 0.22, M.steel, -1.1, 0.4, 0, piece).rotation.z = 0.2;
    const crew = [figure(M.grey, M.khaki), figure(M.grey, M.khaki)]; crew[0].position.set(-0.9, 0, 1.0); crew[1].position.set(-1.3, 0, -1.0); crew.forEach(c => piece.add(c));
    box(0.8, 0.5, 0.5, M.wood, -2.2, 0.25, 0.6, piece); sandbags(g, 3, -0.9, 0.9, 2);
    g.userData.piece = piece; g.userData.crew = crew; return g;
}
function nestModel() {
    const g = new THREE.Group(); sandbags(g, 1.9, 0, Math.PI * 2, 2);
    const mg = along(cyl(0.07, 1.2, M.steel, 1.2, 1.05, 0, g)); box(0.3, 0.3, 0.3, M.steel, 0.6, 1.0, 0, g);
    const crew = [figure(M.grey, M.khaki), figure(M.grey, M.khaki)]; crew[0].position.set(0.1, -0.4, 0.3); crew[1].position.set(-0.4, -0.4, -0.5); crew.forEach(c => g.add(c));
    const flash = new THREE.Mesh(unitBall, glow(0xffe08a)); flash.scale.setScalar(0.35); flash.position.set(1.9, 1.05, 0); flash.visible = false; g.add(flash);
    g.userData.flash = flash; g.userData.mg = mg; g.userData.crew = crew; return g;
}
function logPile() {
    const g = new THREE.Group();
    [[-0.7, 0.9], [0, 0.9], [0.7, 0.9], [-0.35, 1.5], [0.35, 1.5], [0, 2.1]].forEach(([x, y], i) => { const l = across(cyl(0.33, 4.6, i % 2 ? M.wood : M.wood2, x, y, 0, g)); l.rotation.z = (i - 2.5) * 0.03; });
    box(1.6, 0.14, 4.2, M.snow, 0, 2.5, 0, g);
    return g;
}
// kind 0: a log izba under snow; 1: the same under straw; 2: a whitewashed hut of the steppe.
function house(r, kind) {
    const g = new THREE.Group(), w = 5 + r() * 3, d = 4.5 + r() * 2;
    box(w, 3, d, kind === 2 ? M.hut : M.logs, 0, 1.5, 0, g); mesh(unitRoof, kind ? M.thatch : M.snow, w + 1.2, kind === 2 ? 3 : 2.4, d + 1.2, 0, kind === 2 ? 4.5 : 4.2, 0, g);
    if (kind === 2) { box(0.5, 1.1, 0.12, M.blue, 0, 1.7, d / 2 + 0.05, g); }
    box(0.7, 1.4, 0.7, M.plaster, w * 0.25, 4.4, 0, g); mesh(unitBox, M.lamp, 0.9, 0.9, 0.1, -w * 0.2, 1.7, d / 2 + 0.03, g); mesh(unitBox, M.lamp, 0.9, 0.9, 0.1, w * 0.22, 1.7, d / 2 + 0.03, g);
    return g;
}
function windmill() {
    const g = new THREE.Group();
    mesh(unitCyl, M.wood, 2.4, 8, 2.4, 0, 4, 0, g); cone(3, 2.4, M.wood2, 0, 9.2, 0, g);
    const sails = new THREE.Group(); sails.position.set(0, 7.6, 2.7); g.add(sails);
    for (let i = 0; i < 4; i += 1) { const arm = new THREE.Group(); arm.rotation.z = i * Math.PI / 2; box(0.25, 6.6, 0.12, M.wood2, 0, 3.5, 0, arm); box(1.3, 5, 0.06, M.plank, 0.7, 4, 0, arm); sails.add(arm); }
    g.userData.sails = sails; return g;
}
function pit() {
    const g = new THREE.Group();
    [[-2, -2], [2, -2], [-2, 2], [2, 2]].forEach(([x, z]) => { const leg = box(0.4, 15, 0.4, M.steel, x * 0.8, 7.2, z * 0.8, g); leg.rotation.z = -x * 0.05; leg.rotation.x = z * 0.05; });
    box(4.4, 0.4, 4.4, M.steel, 0, 14.6, 0, g); across(cyl(1.7, 0.3, M.iron, 0, 16.2, 0, g)); const stay = box(0.4, 18, 0.4, M.steel, 6, 7.2, 0, g); stay.rotation.z = 0.62;
    box(9, 5, 7, M.brick, -8, 2.5, 0, g); mesh(unitRoof, M.roofIron, 10, 2, 8, -8, 6, 0, g); cyl(1.1, 22, M.brick, -14, 11, 3, g);
    cone(34, 19, M.slag, 30, 9.5, -40, g); cone(22, 12, M.slag, -34, 6, -50, g);
    return g;
}
function church() {
    const g = new THREE.Group();
    box(7, 7, 9, M.flagWhite, 0, 3.5, 0, g); mesh(unitRoof, M.snow, 8, 2.5, 10, 0, 8.2, 0, g); box(3.4, 12, 3.4, M.flagWhite, 0, 6, -5.5, g);
    mesh(unitBall, M.blue, 2.1, 2.5, 2.1, 0, 13.6, -5.5, g); cone(0.7, 2.4, M.blue, 0, 16.6, -5.5, g); box(0.12, 1.6, 0.12, M.gold, 0, 18.4, -5.5, g); box(0.8, 0.12, 0.12, M.gold, 0, 18.5, -5.5, g);
    return g;
}

// ── The country along the line, built a stretch at a time.
const level = S.level;
const bridges = level.filter(e => e.type === 'bridge'), sidings = level.filter(e => e.type === 'siding'), stations = level.filter(e => e.type === 'station');
const onBridge = s => bridges.some(b => s > b.s - 3 && s < b.s + b.len + 3);
const blocked = (s, d) => Math.abs(d) < 11 || bridges.some(b => s > b.s - 14 && s < b.s + b.len + 14)
    || sidings.some(x => s > x.s - 10 && s < x.s + x.len + 10 && d < -8 && d > -27)
    || stations.some(x => Math.abs(s - x.s) < 46 && d > -22 && d < 34)
    || level.some(e => (e.type === 'gun' || e.type === 'nest') && Math.hypot(s - e.s, d - e.d) < 11);
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _p = new THREE.Vector3(), _s = new THREE.Vector3();
function instances(geo, material, list, parent, cast) {
    if (!list.length) return null;
    const im = new THREE.InstancedMesh(geo, material, list.length);
    list.forEach((it, i) => { _e.set(it.rx || 0, it.ry || 0, it.rz || 0); _q.setFromEuler(_e); _p.set(it.p[0], it.p[1], it.p[2]); _s.set(it.s[0], it.s[1], it.s[2]); im.setMatrixAt(i, _m.compose(_p, _q, _s)); if (it.c) im.setColorAt(i, cA.setRGB(it.c[0], it.c[1], it.c[2], THREE.SRGBColorSpace)); });
    im.castShadow = cast !== false; im.receiveShadow = true; parent.add(im); return im;
}
const bedMat = mat(0xffffff, { vertexColors: true });
function trackBed(s0, s1, d, parent, lists) {
    const pos = [], col = [], dark = [0.36, 0.33, 0.31], lite = land(biome((s0 + s1) / 2)).map(x => x * 0.95);
    const at = (s, off, y) => { const k = dz(s), n = Math.hypot(1, k); return [s - k / n * off, y, zc(s) + d + off / n]; };
    const quad = (a, b, c, e, ca, cb) => { pos.push(...a, ...b, ...c, ...a, ...c, ...e); col.push(...ca, ...cb, ...cb, ...ca, ...cb, ...ca); };
    for (let s = s0; s < s1 - 0.01; s += 6) {
        const t = s + 6;
        if (!onBridge(s + 3)) {
            quad(at(s, 4.6, 0), at(t, 4.6, 0), at(t, 2.3, 0.5), at(s, 2.3, 0.5), lite, lite); quad(at(s, 2.3, 0.5), at(t, 2.3, 0.5), at(t, -2.3, 0.5), at(s, -2.3, 0.5), dark, dark);
            quad(at(s, -2.3, 0.5), at(t, -2.3, 0.5), at(t, -4.6, 0), at(s, -4.6, 0), lite, lite);
        }
        const m = s + 3, k = dz(m), n = Math.hypot(1, k);
        [-1, 1].forEach(side => lists.rails.push({ p: at(m, side * 1.05, 0.78), s: [6 * n + 0.06, 0.2, 0.14], ry: yaw(m) }));
    }
    // quad() winds a, b, c, e with the colours of the two sides; fix the colours of each triangle by position.
    for (let i = 0; i < col.length / 3; i += 1) { const c = pos[i * 3 + 1] > 0.25 ? dark : lite; col[i * 3] = c[0]; col[i * 3 + 1] = c[1]; col[i * 3 + 2] = c[2]; }
    for (let s = s0; s < s1 - 0.01; s += 1.6) lists.ties.push({ p: [s, 0.6, zc(s) + d], s: [0.36, 0.2, 3.3], ry: yaw(s) });
    if (!pos.length) return;
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); geo.computeVertexNormals();
    const bed = new THREE.Mesh(geo, bedMat); bed.receiveShadow = true; bed.userData.own = true; parent.add(bed);
}
const len3 = c => (((c * 131) >>> 0) % 3 + 0.5) * 40 - 2.5;   // a lane between two plots: where the poplars stand
const CH = 120, chunks = new Map(), wireMat = new THREE.LineBasicMaterial({ color: 0x2a2a2e });
function buildChunk(c) {
    const g = new THREE.Group(), r = rngOf(c * 7919 + 13), s0 = c * CH, s1 = s0 + CH;
    const L = { ties: [], rails: [], trunks: [], cones: [], birch: [], crown: [], mounds: [], bushes: [], poles: [], arms: [], posts: [], fields: [], green: [], tufts: [], kurgans: [], poplars: [], hay: [] };
    const b = biome(s0 + CH / 2), open = s => !bridges.some(x => s > x.s - 50 && s < x.s + x.len + 50) && !stations.some(x => Math.abs(s - x.s) < 60);
    trackBed(s0, s1, 0, g, L);
    sidings.forEach(x => { const a = Math.max(s0, x.s), b = Math.min(s1, x.s + x.len); if (b > a) trackBed(a, b, x.d, g, L); });
    const wire = [[], []];
    for (let s = s0; s <= s1; s += 60) {
        if (onBridge(s)) continue;
        L.poles.push({ p: [s, 3.6, zc(s) - 7], s: [0.13, 7.2, 0.13] }); L.arms.push({ p: [s, 6.6, zc(s) - 7], s: [0.12, 0.12, 1.7] });
        wire[0].push(new THREE.Vector3(s, 6.7, zc(s) - 7.7)); wire[1].push(new THREE.Vector3(s, 6.7, zc(s) - 6.3));
    }
    wire.forEach(w => { if (w.length > 1) { const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints(w), wireMat); line.userData.own = true; g.add(line); } });
    const wood = 0.5 + 0.5 * Math.sin(c * 1.3 + 0.7), trees = (8 + wood * 38) * (b < 1 ? lerp(1, 0.22, b) : lerp(0.22, 0.05, b - 1));
    for (let i = 0; i < trees; i += 1) {
        const s = s0 + r() * CH, far = r() < 0.74, d = far ? -(12 + r() * r() * 200) : 26 + r() * 26, k = 0.8 + r() * 0.7, z = zc(s) + d;
        if (blocked(s, d)) continue;
        if (r() < 0.72 * (1 - b * 0.45)) {
            L.trunks.push({ p: [s, 0.8 * k, z], s: [0.26 * k, 1.6 * k, 0.26 * k] });
            for (let j = 0; j < 3; j += 1) (b < 0.5 ? L.cones : L.green).push({ p: [s, (2.6 + j * 2) * k, z], s: [(2.5 - j * 0.6) * k, 3.2 * k, (2.5 - j * 0.6) * k], ry: r() * 6 });
        } else {
            L.birch.push({ p: [s, 3 * k, z], s: [0.15 * k, 6 * k, 0.15 * k] }); L.crown.push({ p: [s, 6.4 * k, z], s: [2 * k, 2.6 * k, 2 * k], ry: r() * 6 });
        }
    }
    for (let i = 0; i < 14 * Math.max(0, 1 - b * 1.5); i += 1) { const s = s0 + r() * CH, d = r() < 0.6 ? -(12 + r() * 150) : 12 + r() * 44; if (!blocked(s, d)) L.mounds.push({ p: [s, 0, zc(s) + d], s: [4 + r() * 9, 0.5 + r() * 0.9, 3 + r() * 6], ry: r() * 3 }); }
    for (let i = 0; i < 8; i += 1) { const s = s0 + r() * CH, d = r() < 0.6 ? -(11 + r() * 60) : 11 + r() * 40; if (!blocked(s, d)) L.bushes.push({ p: [s, 0.5, zc(s) + d], s: [1 + r(), 0.7 + r() * 0.5, 1 + r()], ry: r() * 3 }); }
    if (b > 0.45 && b < 1.6) {
        // Meadow and fields: no straight edges. Each patch is a few low discs of one colour laid over one another,
        // so its outline is uneven; the colours are grass tones with some stubble and a little plough.
        const paint = [[0.47, 0.56, 0.33], [0.66, 0.70, 0.42], [0.74, 0.68, 0.44], [0.50, 0.42, 0.31], [0.62, 0.67, 0.46]];
        for (let i = 0; i < 7; i += 1) {
            const s = s0 + r() * CH, d = r() < 0.65 ? -(24 + r() * 150) : 16 + r() * 26, k = Math.floor(r() * paint.length), size = d < 0 ? 14 + r() * 22 : 8 + r() * 8;
            if (!open(s)) continue;
            for (let j = 0; j < 4; j += 1) L.fields.push({ p: [s + (r() - 0.5) * size * 1.6, 0.03 + k * 0.012, zc(s) + d + (r() - 0.5) * size * 0.9], s: [size * (0.6 + r() * 0.7), 0.04, size * (0.35 + r() * 0.4)], ry: r() * 3, c: paint[k] });
        }
        for (let i = 0; i < 3; i += 1) { const s = s0 + r() * CH, d = -(18 + r() * 8); if (!blocked(s, d)) L.hay.push({ p: [s, 0.9, zc(s) + d], s: [2.2 + r() * 0.6, 2.4 + r() * 0.5, 2.2 + r() * 0.6] }); }
        if (((c * 97) >>> 0) % 3 !== 0) { const s = s0 + len3(c); for (let i = 0; i < 8; i += 1) { const d = -(16 + i * 9); if (!blocked(s, d)) { L.trunks.push({ p: [s, 1.5, zc(s) + d], s: [0.22, 3, 0.22] }); L.poplars.push({ p: [s, 7.5, zc(s) + d], s: [1.2, 6, 1.2], ry: i }); } } }
    }
    if (b > 1.3) for (let i = 0; i < 80 * Math.min(1, b - 1.2); i += 1) { const s = s0 + r() * CH, d = (r() < 0.5 ? -1 : 1) * (6 + r() * r() * 110); L.tufts.push({ p: [s, 0.3, zc(s) + d], s: [0.5 + r() * 0.5, 0.35 + r() * 0.3, 0.5 + r() * 0.5], ry: r() * 6 }); }
    if (b > 1.5 && r() < 0.55) { const s = s0 + r() * CH, d = -(70 + r() * 110); L.kurgans.push({ p: [s, 0, zc(s) + d], s: [16 + r() * 12, 4 + r() * 4, 14 + r() * 10] }); }
    const village = ((c * 2654435761) >>> 0) % 4 === 1, sv = s0 + 60;
    if (village && !stations.some(x => Math.abs(x.s - sv) < 160) && !bridges.some(b => Math.abs(b.s + b.len / 2 - sv) < 140)) {
        const n = 4 + Math.floor(r() * 4), side = -1;
        for (let i = 0; i < n; i += 1) {
            const s = sv + (i - n / 2) * 13 + r() * 5, d = side * (34 + r() * 46);
            if (blocked(s, d)) continue;
            const h = house(r, Math.round(b)); put(h, s, d); h.rotation.y = yaw(s) + (r() - 0.5) * 0.5; g.add(h);
            for (let j = 0; j < 5; j += 1) L.posts.push({ p: [s - 5 + j * 2.4, 0.5, zc(s) + d + side * -6], s: [0.14, 1, 0.14] });
        }
        if (((c * 40503) >>> 0) % 3 === 0 && b < 1.5) { const ch = church(); put(ch, sv + 8, -110); g.add(ch); }
        if (b > 0.5 && b < 1.5) { const wm = windmill(); put(wm, sv - 44, -58); g.userData.sails = wm.userData.sails; g.add(wm); }
    }
    if (b > 1.5 && ((c * 2654435761) >>> 0) % 4 === 3 && open(sv)) {
        const p = pit(); put(p, sv, -120); p.rotation.y = yaw(sv); g.add(p);
    }
    instances(unitBox, M.wood2, L.ties, g, false); instances(unitBox, M.iron, L.rails, g, false);
    instances(unitCyl, M.wood2, L.trunks, g); instances(pineCone, M.pine, L.cones, g); instances(unitCone, M.fir, L.green, g); instances(unitCyl, M.birch, L.birch, g); instances(unitBall, M.twig, L.crown, g);
    instances(unitCyl, M.tint, L.fields, g, false); instances(unitBall, M.tuft, L.tufts, g, false); instances(unitBall, M.kurgan, L.kurgans, g, false); instances(unitBall, M.poplar, L.poplars, g); instances(unitBall, M.straw, L.hay, g);
    instances(unitBall, M.drift, L.mounds, g, false); instances(unitBall, M.bush, L.bushes, g); instances(unitCyl, M.wood2, L.poles, g); instances(unitBox, M.wood2, L.arms, g); instances(unitBox, M.wood, L.posts, g);
    scene.add(g); return g;
}
function ensureChunks(pos) {
    const a = Math.floor((pos - 320) / CH), b = Math.floor((pos + 560) / CH);
    for (let c = a; c <= b; c += 1) if (!chunks.has(c)) chunks.set(c, buildChunk(c));
    for (const [c, g] of chunks) if (c < a || c > b) { scene.remove(g); g.traverse(o => { if (o.isInstancedMesh) o.dispose(); else if (o.userData.own) o.geometry.dispose(); }); chunks.delete(c); }
}
// Far hills behind the line.
(() => { const r = rngOf(5); const hills = []; for (let s = -600; s < S.length + 900; s += 150) { const b = biome(s), flat = b > 1 ? lerp(1, 0.3, b - 1) : 1; hills.push({ p: [s + r() * 90, 0, zc(s) - 380 - r() * 160], s: [110 + r() * 110, (26 + r() * 46) * flat, 90 + r() * 80], ry: r() * 6, c: land(b).map(x => x * 0.88) }); } instances(unitCone, M.tint, hills, scene, false); })();

// ── What the level puts on and beside the rails.
const vis = new Map();
const fires = [];
function bridgeModel(e) {
    const g = new THREE.Group(), mid = e.s + e.len / 2;
    const river = box(e.len - 6, 0.06, 900, M.ice, mid, 0.04, zc(mid), g); river.castShadow = false;
    const r = rngOf(e.s); for (let i = 0; i < 26; i += 1) box(3 + r() * 6, 0.12, 2 + r() * 5, M.flagWhite, e.s + 6 + r() * (e.len - 14), 0.09, zc(mid) + (r() - 0.5) * 500, g).rotation.y = r() * 3;
    const panels = [];
    for (let s = e.s; s < e.s + e.len - 0.1; s += 8) {
        const p = new THREE.Group(); put(p, s + 4, 0); p.rotation.y = yaw(s + 4);
        box(8.1, 0.5, 5, M.steel, 0, 0.25, 0, p);
        [-2.6, 2.6].forEach(z => { box(8.1, 0.3, 0.3, M.iron, 0, 0.75, z, p); box(8.1, 0.3, 0.3, M.iron, 0, 6.2, z, p); box(0.25, 5.4, 0.25, M.iron, -4, 3.5, z, p); const dgn = box(9.6, 0.2, 0.2, M.iron, 0, 3.5, z, p); dgn.rotation.z = ((s / 8) % 2 ? 1 : -1) * 0.6; });
        box(0.25, 0.25, 5.4, M.iron, -4, 6.2, 0, p); if ((s - e.s) % 24 === 0) box(2.4, 1.2, 6.6, M.plaster, 0, -0.3, 0, p);
        g.add(p); panels.push(p);
    }
    scene.add(g); return { g, panels };
}
function stationModel(e) {
    const g = new THREE.Group(), snowy = biome(e.s) < 0.5, roof = snowy ? M.snow : M.roofIron; put(g, e.s, 0); g.rotation.y = yaw(e.s);
    box(52, 0.8, 5.5, M.plank, 2, 0.4, 7.4, g); if (snowy) box(52, 0.14, 5.5, M.snow, 2, 0.84, 7.4, g).castShadow = false;
    box(15, 5, 8, M.plaster, -6, 2.5, 17, g); mesh(unitRoof, roof, 17.5, 3.2, 10.5, -6, 6.6, 17, g); box(1.6, 2.6, 0.2, M.wood2, -6, 1.3, 12.95, g);
    [-11, -8.5, -3.5, -1].forEach(x => mesh(unitBox, M.lamp, 1.2, 1.5, 0.12, x, 2.9, 12.96, g));
    [-10.5, -7.5, -10.5, -7.5].forEach((x, i) => box(0.5, 9, 0.5, M.wood2, x + (i > 1 ? 0 : 0), 4.5, -11 + (i > 1 ? 3 : 0), g));
    cyl(3, 3.8, M.wood, -9, 10.6, -9.5, g); cone(3.4, 1.8, roof, -9, 13.4, -9.5, g); box(4, 0.25, 0.25, M.steel, -6, 9, -8.2, g);
    [-18, 0, 18].forEach(x => { cyl(0.1, 4.6, M.steel, x, 2.9, 5.2, g); mesh(unitBox, M.lamp, 0.5, 0.5, 0.5, x, 5.3, 5.2, g); });
    cyl(0.12, 8, M.steel, 27, 4, -5, g); box(2.2, 0.4, 0.14, M.red, 27.9, 7.4, -5, g).rotation.z = 0.5;
    const people = [];
    const r = rngOf(e.s), n = e.final ? 16 : 6;
    for (let i = 0; i < n; i += 1) { const f = figure([M.coat, M.khaki, M.grey, M.wood2][i % 4], i % 3 ? M.black : M.red, i % 2 === 0); f.position.set(-22 + r() * 46, 0.84, 6 + r() * 2.6); f.rotation.y = -Math.PI / 2 + (r() - 0.5); f.userData.arm.rotation.x = 0; g.add(f); people.push(f); }
    if (e.final) {
        const sign = label('ПОКРОВСКОЕ', 7, 1.1, '#1b1b1d', '#e9e4d4'); sign.position.set(-6, 4.5, 12.94); g.add(sign);
        [-16, 16].forEach(x => cyl(0.1, 5.4, M.wood2, x * 0.55 + 6, 3.5, 9.9, g));
        const ban = label('ВСЯ ВЛАСТЬ СОВЕТАМ!', 16, 1.5, '#f4efe0', '#b3202c'); ban.position.set(6, 5.6, 9.9); g.add(ban);
        const works = pit(); works.position.set(-10, 0, -120); g.add(works);
        const bag = new THREE.Group(); bag.position.set(30, 0, 6); sandbags(bag, 3.4, -1.6, 1.6, 3); g.add(bag);
        [[40, -46], [8, -58], [-30, -50], [62, 30], [-48, -78]].forEach(([x, z], i) => {
            const h = house(r, 2); h.position.set(x, 0, z); h.rotation.y = r(); g.add(h);
            if (i < 3) fires.push({ s: e.s + x, d: z, y: 3.5, big: 1.5 });
        });
    }
    scene.add(g); return { g, people };
}
function breakModel(e) {
    const g = new THREE.Group(); put(g, e.s + 2.5, 0); g.rotation.y = yaw(e.s);
    const torn = new THREE.Group(), mended = new THREE.Group(); g.add(torn, mended);
    if (e.bridge) box(9, 0.9, 5.4, M.black, 0, 0.5, 0, torn);
    else { const hole = cyl(3.6, 0.5, M.crater, 0, 0.62, 0, torn); hole.scale.z = 2.6; cyl(4.6, 0.3, biome(e.s) < 0.5 ? M.drift : M.kurgan, 0, 0.4, 0, torn).scale.z = 3.4; }
    [-1.05, 1.05].forEach((z, i) => { const rail = box(4.4, 0.2, 0.14, M.iron, -2.6, 1.7, z, torn); rail.rotation.z = 0.5 + i * 0.2; rail.rotation.y = i ? 0.3 : -0.2; });
    for (let i = 0; i < 4; i += 1) box(0.36, 0.2, 3.3, M.wood2, -3 + i * 2.1, 1.0, (i % 2 - 0.5) * 2.6, torn).rotation.set(0.3 * i, i, 0.4);
    cyl(0.08, 3.4, M.wood2, -6, 1.7, 4.6, torn); const sign = box(1.3, 1.3, 0.1, M.red, -6, 3.6, 4.6, torn); sign.rotation.z = Math.PI / 4;
    const ring = new THREE.Mesh(new THREE.RingGeometry(5.2, 5.9, 28).rotateX(-Math.PI / 2), glow(0xd2222d, { transparent: true, opacity: 0.7, depthWrite: false })); ring.position.y = 1.02; torn.add(ring);
    const ties = [0, 1, 2, 3, 4, 5].map(i => box(0.4, 0.24, 3.4, M.fresh, -3.4 + i * 1.5, 0.66, 0, mended));
    const rails = [-1.05, 1.05].map(z => box(9.4, 0.22, 0.16, M.iron, 0, 0.84, z, mended));
    const deck = e.bridge ? box(9, 0.3, 5, M.fresh, 0, 0.45, 0, mended) : null;
    // Mended: a green flag where the red sign stood.
    const flag = new THREE.Group(); flag.position.set(-6, 0, 4.6); cyl(0.08, 3.6, M.wood2, 0, 1.8, 0, flag); box(1.3, 0.8, 0.08, M.green, 0.7, 3.1, 0, flag); g.add(flag);
    // The repair gang: they get down from the flat car, run to the break, lay ties and rails, cheer and run back.
    const crew = [0, 1, 2, 3].map(i => { const f = figure(i % 2 ? M.coat : M.khaki, i === 0 ? M.red : M.black); f.visible = false; scene.add(f); return { f, s: 0, d: 0, at: false }; });
    scene.add(g); return { g, torn, mended, ties, rails, deck, flag, crew, ring, cheer: 0, mendedAtStart: e.done, extra: crew.map(c => c.f) };
}
function trainModel(pal, banner) {
    const cars = [{ car: gunCar(pal), at: 12 }, { car: engineCar(pal, banner), at: 1.5 }, { car: gunCar(pal), at: -10 }];
    cars.forEach(c => scene.add(c.car)); cars[2].car.userData.rest = Math.PI; return cars;
}
const makers = {
    gun(e) { const g = fieldGun(); put(g, e.s, e.d); g.rotation.y = e.d > 0 ? Math.PI / 2 : -Math.PI / 2; scene.add(g); return { g }; },
    nest(e) { const g = nestModel(); put(g, e.s, e.d); g.rotation.y = e.d > 0 ? Math.PI / 2 : -Math.PI / 2; const tr = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]), new THREE.LineBasicMaterial({ color: 0xffe08a, transparent: true, opacity: 0.8 })); tr.frustumCulled = false; tr.visible = false; scene.add(g, tr); return { g, tr }; },
    block(e) { const g = logPile(); put(g, e.s + 1.5, 0); g.rotation.y = yaw(e.s); scene.add(g); return { g }; },
    break: breakModel, bridge: bridgeModel, station: stationModel,
    rider(e) { const g = horseman(e.id); scene.add(g); return { g, ps: e.s, pd: e.d, vs: 0, vd: 0 }; },
    sappers(e) { const g = new THREE.Group(); put(g, e.s, 0); g.rotation.y = yaw(e.s); const men = [0, 1, 2].map(i => { const f = figure(M.grey, M.khaki); f.position.set(i * 1.3 - 1, 0.5, i % 2 ? 1.6 : -1.6); f.scale.y = 0.75; g.add(f); return f; }); box(0.9, 0.6, 0.7, M.wood, 0.4, 0.8, 0, g); box(0.9, 0.6, 0.7, M.wood, 1.6, 0.8, 0.3, g); const spark = new THREE.Mesh(unitBall, glow(0xfff0a0)); spark.scale.setScalar(0.3); spark.position.set(2.4, 1.2, 0); g.add(spark); scene.add(g); return { g, men, spark }; },
    boss(e) { return { cars: trainModel(WHITE, [M.flagWhite, M.blue, M.red]), smoke: 0 }; },
};
const pointerMap = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'); x.fillStyle = '#e0202c'; x.strokeStyle = '#fff'; x.lineWidth = 5; x.beginPath(); x.moveTo(8, 10); x.lineTo(56, 10); x.lineTo(32, 56); x.closePath(); x.fill(); x.stroke(); const tx = new THREE.CanvasTexture(c); tx.colorSpace = THREE.SRGBColorSpace; return tx; })();
const pointers = new Map();
function point(e, x, y, z, on, small) {
    let sp = pointers.get(e.id);
    if (!sp) { if (!on) return; sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: pointerMap, sizeAttenuation: false, depthTest: false, fog: false })); sp.renderOrder = 9; scene.add(sp); pointers.set(e.id, sp); }
    sp.visible = on; if (!on) return;
    const k = small ? 0.022 : 0.034; sp.scale.set(k, k, 1); sp.position.set(x, y + Math.sin(clock * 5 + e.id) * 0.25, z);
}
const seen = e => { if (!vis.has(e.id) && makers[e.type]) vis.set(e.id, makers[e.type](e)); return vis.get(e.id); };
const topple = (o, dir) => { o.rotation.z = (dir || 1) * 1.45; o.position.y = Math.max(o.position.y, 0.25); };

// ── Shells, marks and other passing things.
const shellGeo = new THREE.SphereGeometry(0.3, 8, 6);
const flying = [], marks = [], tracers = [];
const markPool = Array.from({ length: 10 }, () => {
    const g = new THREE.Group();
    const ring = new THREE.Mesh(new THREE.RingGeometry(3.4, 4.1, 28).rotateX(-Math.PI / 2), glow(0xe0202c, { transparent: true, depthWrite: false }));
    const fill = new THREE.Mesh(new THREE.CircleGeometry(3.4, 28).rotateX(-Math.PI / 2), glow(0xe0202c, { transparent: true, opacity: 0.45, depthWrite: false }));
    const zone = new THREE.Mesh(new THREE.PlaneGeometry(K.hitHalf * 2, 3.4).rotateX(-Math.PI / 2), glow(0xe0202c, { transparent: true, opacity: 0.16, depthWrite: false }));
    g.add(ring, fill, zone); g.visible = false; g.renderOrder = 3; scene.add(g); return { g, fill, ring };
});
const shellPool = Array.from({ length: 16 }, () => { const o = new THREE.Mesh(shellGeo, glow(0xffe6a8)); o.visible = false; scene.add(o); return o; });
const tracerPool = Array.from({ length: 5 }, () => { const l = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]), new THREE.LineBasicMaterial({ color: 0xfff0b0 })); l.frustumCulled = false; l.visible = false; scene.add(l); return l; });
const scorchPool = Array.from({ length: 18 }, () => { const o = new THREE.Mesh(new THREE.CircleGeometry(1, 12).rotateX(-Math.PI / 2), glow(0x2a2624, { transparent: true, opacity: 0.55, depthWrite: false })); o.visible = false; scene.add(o); return o; });
let scorchAt = 0;
const reticle = new THREE.Mesh(new THREE.RingGeometry(1.6, 2, 20).rotateX(-Math.PI / 2), glow(0xffffff, { transparent: true, depthWrite: false })); reticle.visible = false; scene.add(reticle);
const rangeRing = new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(Array.from({ length: 64 }, (_, i) => new THREE.Vector3(Math.cos(i / 64 * 6.2832) * K.range, 0.9, Math.sin(i / 64 * 6.2832) * K.range))), new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0 })); scene.add(rangeRing);
function fly(from, to, flight, arc, mark) {
    const o = shellPool.find(x => !x.visible); if (!o) return;
    o.visible = true; flying.push({ o, from: from.clone(), to: to.clone(), t: 0, flight, arc, mark });
}
function leaveScorch(x, z, r) { const o = scorchPool[scorchAt]; scorchAt = (scorchAt + 1) % scorchPool.length; o.visible = true; o.position.set(x, 0.07 + scorchAt * 0.002, z); o.scale.setScalar(r); }
let shake = 0, flashT = 0;

// ── Sound: all of it made here, no files.
const audio = {
    ctx: null, out: null, noise: null, on: localStorage.getItem('armoredTrainSound') !== '0',
    start() {
        if (this.ctx || !this.on) { if (this.ctx && this.on) this.ctx.resume(); return; }
        const Ctx = window.AudioContext || window.webkitAudioContext; if (!Ctx) return;
        this.ctx = new Ctx(); this.out = this.ctx.createGain(); this.out.gain.value = 0.5; this.out.connect(this.ctx.destination);
        const buf = this.ctx.createBuffer(1, this.ctx.sampleRate, this.ctx.sampleRate), d = buf.getChannelData(0); for (let i = 0; i < d.length; i += 1) d[i] = R() * 2 - 1; this.noise = buf;
    },
    set(on) { this.on = on; localStorage.setItem('armoredTrainSound', on ? '1' : '0'); if (on) this.start(); else if (this.ctx) this.ctx.suspend(); },
    hiss(vol, len, f0, f1, type) {
        if (!this.ctx || !this.on) return; const t = this.ctx.currentTime, src = this.ctx.createBufferSource(), f = this.ctx.createBiquadFilter(), g = this.ctx.createGain();
        src.buffer = this.noise; src.loop = true; f.type = type || 'lowpass'; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(Math.max(30, f1), t + len);
        g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + len); src.connect(f); f.connect(g); g.connect(this.out); src.start(t, R() * 0.5); src.stop(t + len + 0.05);
    },
    tone(vol, len, f0, f1, wave, delay) {
        if (!this.ctx || !this.on) return; const t = this.ctx.currentTime + (delay || 0), o = this.ctx.createOscillator(), g = this.ctx.createGain();
        o.type = wave || 'sine'; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + len);
        g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.02); g.gain.exponentialRampToValueAtTime(0.001, t + len); o.connect(g); g.connect(this.out); o.start(t); o.stop(t + len + 0.05);
    },
    cannon(vol) { this.hiss(vol, 0.5, 1800, 90); this.tone(vol, 0.35, 120, 38); },
    boom(vol) { this.hiss(vol, 1.1, 900, 50); this.tone(vol * 0.9, 0.6, 80, 28); },
    rattle() { for (let i = 0; i < 4; i += 1) this.tone(0.12, 0.05, 240, 120, 'square', i * 0.06); },
    clank() { [520, 830, 1240].forEach(f => this.tone(0.14, 0.3, f, f * 0.97, 'triangle')); },
    chuff(vol) { this.hiss(vol, 0.16, 700, 240, 'bandpass'); },
    whistle() { this.tone(0.1, 1.1, 610, 600, 'triangle'); this.tone(0.08, 1.1, 765, 752, 'triangle'); this.hiss(0.05, 1.1, 3000, 2500, 'bandpass'); },
    hammer() { this.tone(0.16, 0.12, 900, 700, 'triangle'); },
    chime() { this.tone(0.12, 0.4, 660, 660, 'triangle'); this.tone(0.12, 0.5, 880, 880, 'triangle', 0.12); },
};

// ── Faces: the same blocks as the figures, drawn once into pictures.
function portraits() {
    const out = {};
    let small;
    try { small = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }); } catch (error) { return out; }
    small.setSize(160, 160, false);
    const cam = new THREE.OrthographicCamera(-1.2, 1.2, 1.28, -1.12, 0.1, 20); cam.position.set(1.3, 0.6, 5); cam.lookAt(0, 0.25, 0);
    const P = (c, x, y, z, w, h, d, parent, rot) => { const o = box(w, h, d, mat(c), x, y, z, parent); if (rot) o.rotation.z = rot; return o; };
    // As the screenplay draws them: Kutasov in a tunic with crimson tabs across the chest and field glasses; Amelin thin
    // and pale after the hospitals, hair cropped; the sailor with trimmed black wings of a moustache under his ribboned cap;
    // Uno neat and rosy with his pipe; Karpushonok grinning in a new English tunic; the White captain in blue shoulder boards.
    const cap = (g, crown, band, badge) => { P(crown, 0, 0.94, 0, 0.94, 0.2, 0.88, g); P(band, 0, 0.8, 0, 0.92, 0.12, 0.86, g); P(0x15171a, 0, 0.74, 0.5, 0.62, 0.06, 0.3, g); if (badge) P(badge, 0, 0.84, 0.44, 0.15, 0.15, 0.04, g, Math.PI / 4); };
    const collar = (g, c) => [-1, 1].forEach(k => P(c, k * 0.3, -0.42, 0.3, 0.4, 0.2, 0.2, g, k * 0.5));
    const specs = {
        kutasov: { bg: 0x4a4436, coat: 0x77714f, hair: 0x4a3a2c, skin: 0xd9a986, make(g) {
            cap(g, 0x77714f, 0x5f5a41, 0xc8242e); P(0x77714f, 0, -0.36, 0.06, 0.5, 0.14, 0.44, g);
            [-0.5, -0.64, -0.78].forEach(y => P(0xa81f2b, 0, y, 0.38, 0.96, 0.08, 0.04, g));
            [-0.14, 0.14].forEach(x => P(0x15171a, x, -0.74, 0.5, 0.2, 0.26, 0.18, g)); P(0x2a2420, 0, -0.5, 0.44, 0.03, 0.3, 0.03, g);
            P(0x4a3f33, 0.52, -0.6, 0.38, 0.09, 0.9, 0.05, g, 0.5);
        } },
        amelin: { bg: 0x8f2a2a, coat: 0x7b796e, hair: 0x8a6a48, skin: 0xe8c9ae, w: 0.7, make(g) {
            cap(g, 0x6e6a52, 0x615d48, 0xc8242e); collar(g, 0x6c6a60);
            [-1, 1].forEach(k => { P(0x8a6a48, k * 0.36, 0.6, 0.02, 0.04, 0.2, 0.5, g); P(0xd3ad92, k * 0.25, 0.14, 0.352, 0.1, 0.24, 0.02, g); P(0xcfa893, k * 0.19, 0.36, 0.352, 0.14, 0.04, 0.02, g); });
            P(0xa3202a, -0.3, -0.42, 0.42, 0.16, 0.1, 0.03, g, -0.5); P(0xa3202a, 0.3, -0.42, 0.42, 0.16, 0.1, 0.03, g, 0.5);
        } },
        koltsov: { bg: 0x2f4a66, coat: 0x1c1e24, hair: 0x15120f, skin: 0xe2b28f, make(g) {
            P(0x17181c, 0, 0.9, 0, 1.0, 0.16, 0.94, g); P(0x17181c, 0, 0.8, 0, 0.84, 0.1, 0.78, g); P(0xc9a54a, 0, 0.8, 0.4, 0.5, 0.05, 0.02, g);
            P(0x17181c, 0.5, 0.5, -0.4, 0.07, 0.6, 0.05, g, 0.25); P(0x17181c, 0.62, 0.52, -0.4, 0.07, 0.5, 0.05, g, 0.5);
            P(0x15120f, -0.13, 0.17, 0.4, 0.24, 0.07, 0.06, g, 0.3); P(0x15120f, 0.13, 0.17, 0.4, 0.24, 0.07, 0.06, g, -0.3);
            [-0.42, -0.54, -0.66].forEach((y, i) => P(i % 2 ? 0xf0f0ea : 0x2f4a86, 0, y, 0.34, 0.5, 0.12, 0.1, g)); collar(g, 0x26282f);
        } },
        uno: { bg: 0x4f5d49, coat: 0x7b796e, hair: 0xd8c27c, skin: 0xebb89c, make(g) {
            cap(g, 0x6e6a52, 0x615d48, 0xc8242e); collar(g, 0x6c6a60);
            [-1, 1].forEach(k => { P(0xe59a8c, k * 0.26, 0.2, 0.352, 0.16, 0.1, 0.02, g); P(0xd8c27c, k * 0.36, 0.58, 0.02, 0.04, 0.22, 0.5, g); });
            P(0x3a2a20, 0.14, 0.04, 0.5, 0.06, 0.06, 0.3, g); P(0x5a3a26, 0.14, 0.1, 0.68, 0.14, 0.18, 0.14, g);
        } },
        karpushonok: { bg: 0x5a5040, coat: 0x80754a, hair: 0x6a4a30, skin: 0xdcaa88, make(g) {
            P(0x8d8a80, 0, 0.92, 0, 0.98, 0.42, 0.92, g); P(0x7c7970, 0, 0.74, 0, 1.0, 0.1, 0.94, g);
            P(0xc09474, 0, 0.0, 0.352, 0.74, 0.3, 0.02, g); P(0xf2ede2, 0, 0.07, 0.38, 0.36, 0.08, 0.04, g);
            [-1, 1].forEach(k => { P(0xf4f0e8, k * 0.19, 0.44, 0.353, 0.18, 0.15, 0.02, g); P(0x6f6641, k * 0.44, -0.62, 0.38, 0.36, 0.26, 0.03, g); P(0x80754a, k * 0.2, -0.4, 0.3, 0.3, 0.16, 0.2, g, k * 0.4); });
        } },
        fortunatov: { bg: 0x2c3040, coat: 0x6c7466, hair: 0x2a2320, skin: 0xd6a685, make(g) {
            cap(g, 0x6c7466, 0x3a4a3a); P(0xf0f0ea, 0, 0.82, 0.44, 0.1, 0.13, 0.04, g); P(0xd9822a, 0, 0.82, 0.46, 0.05, 0.07, 0.03, g);
            P(0x2a2320, 0, 0.17, 0.4, 0.32, 0.05, 0.06, g); P(0x6c7466, 0, -0.36, 0.06, 0.5, 0.14, 0.44, g);
            [-1, 1].forEach(k => { P(0xf0f0ea, k * 0.6, -0.39, 0, 0.46, 0.04, 0.6, g); P(0x2f4f9a, k * 0.6, -0.36, 0, 0.4, 0.05, 0.52, g); });
            P(0x4a3f33, -0.52, -0.6, 0.38, 0.09, 0.9, 0.05, g, -0.5);
        } },
    };
    Object.keys(specs).forEach(who => {
        const sp = specs[who], sc = new THREE.Scene(), g = new THREE.Group(); sc.background = new THREE.Color(sp.bg);
        sc.add(new THREE.HemisphereLight(0xffffff, 0x666677, 1.6)); const key = new THREE.DirectionalLight(0xfff0dd, 2.2); key.position.set(2, 3, 4); sc.add(key);
        P(sp.coat, 0, -0.85, 0, 1.6, 0.9, 0.74, g); P(sp.skin, 0, -0.26, 0, 0.36, 0.3, 0.34, g); P(sp.skin, 0, 0.35, 0, sp.w || 0.8, 0.88, 0.7, g);
        [-0.19, 0.19].forEach(x => { P(0x1d1a18, x, 0.44, 0.36, 0.1, 0.09, 0.05, g); P(sp.hair, x, 0.57, 0.36, 0.22, 0.05, 0.05, g); });
        P(0xb98363, 0, 0.3, 0.4, 0.1, 0.22, 0.12, g); P(0x7a4a40, 0, 0.07, 0.36, 0.24, 0.045, 0.04, g);
        sp.make(g); sc.add(g); small.render(sc, cam); out[who] = small.domElement.toDataURL('image/png');
    });
    small.dispose(); small.forceContextLoss();
    return out;
}

// ── The run, the panels around the picture, and the hands on it.
let state = null, jumped = false, pending = {}, faces = {}, clock = 0, last = 0, acc = 0, travelled = 0, lastPos = 0, tilt = 0, aimAt = null, aimT = 0, chuffAt = 0, hitT = 0, endT = 0, actShown = 0, talkKey = '';
const ui = { hp: $('atHp'), coal: $('atCoal'), ammo: $('atAmmo'), speed: $('atSpeed'), pips: [...document.querySelectorAll('#atPips i')], dot: $('atRouteDot'), alert: $('atAlert'), boss: $('atBoss'), talk: $('atTalk'), face: $('atFace'), who: $('atWho'), role: $('atRole'), line: $('atLine'), supply: $('atSupply'), act: $('atAct'), flash: $('atFlash'), start: $('atStart'), end: $('atEnd'), lever: [...document.querySelectorAll('#atLever button')], sound: $('atSound') };
const setText = (el, text) => { if (el.textContent !== text) el.textContent = text; };
const setBar = (el, part) => { const w = Math.round(clamp(part, 0, 1) * 100) + '%'; const b = el.querySelector('b'); if (b.style.width !== w) b.style.width = w; el.classList.toggle('is-low', part < 0.3); };
const clockText = t => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;

function begin(at) {
    vis.forEach(v => { (v.cars ? v.cars.map(c => c.car) : [v.g]).concat(v.extra || []).forEach(o => o && scene.remove(o)); if (v.tr) scene.remove(v.tr); });
    vis.clear(); pointers.forEach(sp => scene.remove(sp)); pointers.clear(); fires.length = 0; marks.length = 0; flying.length = 0; markPool.forEach(m => { m.g.visible = false; }); shellPool.forEach(o => { o.visible = false; }); scorchPool.forEach(o => { o.visible = false; });
    state = G.create(S, Math.floor(R() * 1e9)); pending = {}; travelled = 0; tilt = 0; aimAt = null; endT = 0; actShown = 0; talkKey = '';
    jumped = Boolean(at);
    if (at) {
        // The dev preview's ?at=<metres>: the run as if the line behind were already done.
        while (state.phase === 'scene') G.step(state, S, { advance: true });
        state.ents.forEach(e => { if (e.s >= at - 10) return; if (e.type === 'break' || e.type === 'station' || e.type === 'bark') e.done = true; else if (e.hp !== undefined) e.hp = 0; if (e.wake !== undefined) e.awake = true; });
        state.pos = at; state.minPos = at; state.act = 1 + stations.filter(x => x.s < at).length; state.events.length = 0;
    }
    lastPos = state.pos;
    state.ents.forEach(seen);
    ui.start.hidden = true; ui.end.hidden = true; stage.classList.add('is-playing');
    if (dev) window.__armoredTrain = { state, G, S, faces, press: input => Object.assign(pending, input) };
}

function muzzle(car) { return car.userData.turret.localToWorld(new THREE.Vector3(4.6, 0.55, 0)); }
function near(s) { return clamp(1 - Math.abs(s - state.pos) / 260, 0.15, 1); }
function handle(ev) {
    const at = (s, d, y) => new THREE.Vector3(s, y || 0, zc(s) + (d || 0));
    switch (ev.type) {
    case 'fire': {
        const car = train[ev.turret ? 4 : 1].car, to = at(ev.s, ev.d, 0.4);
        aimAt = to; aimT = 2.5; aimTurret(car, to.x, to.z, 1);
        car.updateMatrixWorld(true); const from = muzzle(car);
        fly(from, to, ev.flight, 6 + from.distanceTo(to) * 0.1);
        for (let i = 0; i < 8; i += 1) puffs.add({ p: [from.x, from.y, from.z], v: [(to.x - from.x) * 0.1 + spread(2), 1 + R() * 2, (to.z - from.z) * 0.1 + spread(2)], max: 0.25 + R() * 0.5, s0: 3, s1: 5, c0: i < 4 ? FIRE : [0.7, 0.7, 0.7], c1: [0.6, 0.6, 0.62], a: 0.9, drag: 0.9 });
        car.userData.barrel.position.x = 0.3; audio.cannon(0.5); shake = Math.max(shake, 0.25);
        reticle.visible = true; reticle.position.set(to.x, 0.5, to.z); reticle.material.opacity = 1;
        break;
    }
    case 'burst': {
        const p = at(ev.s, ev.d, 0.6);
        burst(p.x, p.y, p.z, ev.hit ? 1.6 : 1, !ev.hit); leaveScorch(p.x, p.z, ev.hit ? 4.5 : 3.2);
        const l = blast[ev.ours ? 0 : 1]; l.position.set(p.x, 5, p.z); l.intensity = 900;
        audio.boom((ev.hit ? 0.8 : 0.45) * near(ev.s)); shake = Math.max(shake, (ev.hit ? 1.3 : 0.45) * near(ev.s));
        if (ev.hit) sparks(p.x, 3, p.z, 24);
        break;
    }
    case 'aim': {
        const m = markPool.find(x => !x.g.visible);
        if (m) { m.g.visible = true; put(m.g, ev.s, 0, 0.98); m.g.rotation.y = yaw(ev.s); marks.push({ m, t: 0, flight: ev.flight, s: ev.s, from: at(ev.from.s, ev.from.d, 1.4), shell: false }); }
        const f = at(ev.from.s, ev.from.d, 1.6); burst(f.x, f.y, f.z, 0.35, true); audio.cannon(0.3 * near(ev.from.s));
        break;
    }
    case 'hurt':
        if (ev.amount >= 5) { flashT = 0.5; audio.clank(); if (navigator.vibrate && !calm) navigator.vibrate(60); }
        hitT = 0.25;
        break;
    case 'mg': {
        const car = train[R() < 0.5 ? 1 : 4].car, l = tracerPool.find(x => !x.visible);
        if (l) { const p = l.geometry.attributes.position, to = at(ev.s, ev.d, 1.6); p.setXYZ(0, car.position.x, 2.6, car.position.z); p.setXYZ(1, to.x, to.y, to.z); p.needsUpdate = true; l.visible = true; tracers.push({ l, t: 0.07 }); }
        audio.rattle();
        break;
    }
    case 'kill': {
        const v = vis.get(ev.id), p = at(ev.s, ev.d, 0.5);
        if (ev.kind === 'gun' && v) { v.g.userData.piece.rotation.z = 0.5; v.g.userData.piece.position.y = 0.3; v.g.userData.crew.forEach((c, i) => topple(c, i ? 1 : -1)); fires.push({ s: ev.s, d: ev.d, y: 1, big: 0.7, ttl: 14 }); }
        if (ev.kind === 'nest' && v) { v.g.children.forEach((c, i) => { if (c.material === M.sand && i % 2) { c.position.multiplyScalar(1.5); c.rotation.z = i; } }); v.g.userData.crew.forEach((c, i) => topple(c, i ? 1 : -1)); v.g.userData.flash.visible = false; v.tr.visible = false; fires.push({ s: ev.s, d: ev.d, y: 1, big: 0.5, ttl: 8 }); }
        if (ev.kind === 'rider' && v) { v.down = 0.01; for (let i = 0; i < 6; i += 1) puffs.add({ p: [p.x, 1, p.z], v: [spread(4), 2 + R() * 3, spread(4)], max: 0.8, s0: 2, s1: 3, c0: dust, c1: dust, a: 0.9, g: -12 }); }
        if (ev.kind === 'sappers' && v) { v.men.forEach((c, i) => topple(c, i % 2 ? 1 : -1)); v.spark.visible = false; audio.chime(); }
        if (ev.kind === 'block' && v) { v.g.visible = false; for (let i = 0; i < 16; i += 1) puffs.add({ p: [p.x, 1.4, p.z], v: [spread(10), 4 + R() * 9, spread(10)], max: 1.2, s0: 1.3, s1: 1, c0: [0.45, 0.31, 0.2], c1: [0.45, 0.31, 0.2], a: 1, g: -24 }); }
        if (ev.kind === 'boss' && v) { v.dead = 0.01; fires.push({ s: ev.s, d: ev.d, y: 3, big: 1.6, boss: ev.id }); audio.boom(0.9); shake = 1.5; }
        break;
    }
    case 'dent': { const e = state.ents[ev.id], v = vis.get(ev.id), p = at(e.s, e.d, 2); sparks(p.x, p.y, p.z, 14); if (e.type === 'block' && v) v.g.children.slice(3, 6).forEach(c => { c.visible = false; }); break; }
    case 'derail': tilt = 1; shake = 2; audio.boom(0.9); audio.clank(); break;
    case 'ram': { const p = at(ev.s, 0, 1.5); const v = vis.get(ev.id); if (v) v.g.visible = false; for (let i = 0; i < 20; i += 1) puffs.add({ p: [p.x, p.y, p.z], v: [4 + spread(9), 4 + R() * 9, spread(10)], max: 1.2, s0: 1.3, s1: 1, c0: [0.45, 0.31, 0.2], c1: [0.45, 0.31, 0.2], a: 1, g: -24 }); shake = 1.4; audio.boom(0.6); audio.clank(); break; }
    case 'repaired': tilt = 0; audio.chime(); break;
    case 'blown': { const p = at(ev.s, 0, 2); burst(p.x, p.y, p.z, 3, false); burst(p.x + 5, p.y, p.z, 2, false); audio.boom(1); shake = 2.2; const b = [...vis.values()].find(v => v.panels); if (b) b.panels.slice(0, 2).forEach((pn, i) => { pn.rotation.z = i ? 0.25 : -0.4; pn.position.y = -1.6; }); break; }
    case 'approach': case 'arrive': audio.whistle(); break;
    case 'supplied': audio.chime(); break;
    case 'far': rangeRing.material.opacity = 0.9; break;
    case 'dry': audio.hammer(); break;
    case 'lost': endT = 1.8; if (ev.reason === 'armor') { train.forEach(t => { burst(t.car.position.x, 3, t.car.position.z, 2, false); fires.push({ s: state.pos + t.at, d: 0, y: 3, big: 1.2 }); }); audio.boom(1); shake = 2.5; } break;
    case 'won': endT = 0.6; break;
    default:
    }
}

function syncEntities(dt) {
    let nearestRepair = null;
    state.ents.forEach(e => {
        if (Math.abs(e.s - state.pos) > 520 && e.type !== 'bridge' && e.type !== 'station') return;
        const v = seen(e); if (!v) return;
        if (e.type === 'break') {
            const part = e.done ? 1 : e.progress / e.time, working = Boolean(state.repair && state.repair.id === e.id && !state.repair.blocked);
            v.torn.visible = !e.done; v.flag.visible = e.done; v.ring.scale.setScalar(1 + 0.12 * Math.sin(clock * 5));
            v.ties.forEach((tie, i) => { tie.visible = e.done || part > (i + 1) / 8; });
            v.rails.forEach((rail, i) => { rail.visible = e.done || part > 0.8 + i * 0.1; });
            if (v.deck) v.deck.visible = e.done || part > 0.4;
            if (e.done && !v.mendedAtStart && !v.cheered) { v.cheered = true; v.cheer = 1.8; }
            v.cheer = Math.max(0, v.cheer - dt);
            const out = working || v.cheer > 0;
            v.crew.forEach((c, i) => {
                const hs = state.pos + 15 + i * 1.6, hd = i % 2 ? 2.4 : -2.4;
                if (!c.f.visible) { if (!out) return; c.f.visible = true; c.s = hs; c.d = hd; }
                const ts = out ? e.s - 1.1 + i * 2.2 : hs, td = out ? (i % 2 ? 2.5 : -2.5) : hd;
                const ds = ts - c.s, dd = td - c.d, far = Math.hypot(ds, dd), step = Math.min(far, 13 * dt);
                if (far > 0.05) { c.s += ds / far * step; c.d += dd / far * step; }
                c.at = far < 0.4;
                put(c.f, c.s, c.d, 0.5 + (c.at ? 0 : Math.abs(Math.sin(clock * 16 + i)) * 0.2));
                c.f.rotation.y = c.at ? yaw(c.s) + (c.d > 0 ? Math.PI / 2 : -Math.PI / 2) : Math.atan2(-dd, ds);
                c.f.userData.arm.rotation.z = !c.at ? Math.sin(clock * 16 + i) * 0.7 : v.cheer > 0 ? 2.7 + Math.sin(clock * 14 + i) * 0.35 : working ? -1.2 + Math.abs(Math.sin(clock * 7 + i)) * 1.7 : 0;
                if (working && c.at && R() < 0.05) sparks(c.f.position.x, 1, zc(c.s) + c.d * 0.5, 2);
                if (!out && c.at) c.f.visible = false;
            });
            if (working) { nearestRepair = e; if (v.crew[0].at && Math.floor(clock * 3.5) !== Math.floor((clock - dt) * 3.5)) audio.hammer(); }
        }
        if (e.type === 'gun' || e.type === 'nest') point(e, v.g.position.x, 5.2, v.g.position.z, e.hp > 0 && Math.abs(e.s - state.pos) < 230);
        if (e.type === 'block') point(e, v.g.position.x, 5.5, v.g.position.z, e.hp > 0 && e.s - state.pos < 320 && e.s > state.pos);
        if (e.type === 'sappers') point(e, v.g.position.x, 6, v.g.position.z, e.hp > 0 && e.awake);
        if (e.type === 'gun' && e.hp > 0) { const want = Math.atan2(-(zc(state.pos) - v.g.position.z), state.pos - e.s); v.g.rotation.y += (want - v.g.rotation.y) * Math.min(1, dt * 2); }
        if (e.type === 'nest') {
            const on = e.hp > 0 && e.firing; v.g.userData.flash.visible = on && Math.sin(clock * 60) > 0; v.tr.visible = on && Math.sin(clock * 47) > -0.2;
            if (e.hp > 0) v.g.rotation.y = Math.atan2(-(zc(state.pos) - v.g.position.z), state.pos - e.s);
            if (on) { const p = v.tr.geometry.attributes.position, hitS = state.pos + spread(18); p.setXYZ(0, v.g.position.x, 1.1, v.g.position.z); p.setXYZ(1, hitS, 2.2, zc(hitS) + Math.sign(e.d) * 1.5); p.needsUpdate = true; if (R() < 0.3) sparks(hitS, 2.4, zc(hitS) + Math.sign(e.d) * 1.6, 2); if (Math.floor(clock * 4) !== Math.floor((clock - dt) * 4)) audio.rattle(); }
        }
        if (e.type === 'rider') {
            point(e, v.g.position.x, 5.4, v.g.position.z, e.hp > 0, true);
            if (v.down) { v.down += dt; v.g.rotation.z = Math.min(1.5, v.down * 5); v.g.position.y = Math.max(-1.6, -(v.down - 2) * 0.9 * (v.down > 2)); if (v.down > 4) v.g.visible = false; return; }
            if (e.hp <= 0) { v.g.visible = false; return; }
            v.vs = lerp(v.vs, (e.s - v.ps) / Math.max(dt, 0.001), 0.2); v.vd = lerp(v.vd, (e.d - v.pd) / Math.max(dt, 0.001), 0.2); v.ps = e.s; v.pd = e.d;
            put(v.g, e.s, e.d);
            const speed = Math.hypot(v.vs, v.vd);
            if (speed > 1) v.g.rotation.y = Math.atan2(-(v.vd + dz(e.s) * v.vs), v.vs);
            const ph = clock * 13 + v.g.userData.phase, k = Math.min(1, speed / 9);
            v.g.userData.legs.forEach((leg, i) => { leg.rotation.z = Math.sin(ph + (i < 2 ? 0 : Math.PI) + (i % 2) * 0.6) * 0.8 * k; });
            v.g.userData.body.position.y = Math.abs(Math.sin(ph)) * 0.25 * k; v.g.userData.body.rotation.z = Math.sin(ph) * 0.06 * k;
            if (k > 0.5 && R() < 0.25) puffs.add({ p: [v.g.position.x, 0.2, v.g.position.z], v: [spread(1.5), 1 + R() * 1.5, spread(1.5)], max: 0.7, s0: 1.2, s1: 3, c0: dust, c1: dust, a: 0.6 });
        }
        if (e.type === 'sappers' && e.hp > 0 && e.awake) { v.spark.visible = Math.sin(clock * 30) > -0.3; if (R() < 0.3) sparks(v.g.position.x + 2.4, 1.3, v.g.position.z, 1); }
        if (e.type === 'boss') {
            v.cars.forEach(c => {
                rollCar(c.car, e.s + c.at, e.d, e.s, v.dead ? 0.1 : 0); wave(c.car, clock, e.v);
                if (c.car.userData.turret) aimTurret(c.car, e.awake && e.hp > 0 ? state.pos : null, zc(state.pos), dt);
                if (c.car.userData.stack && e.hp > 0 && e.awake && R() < 0.5) { const p = c.car.localToWorld(c.car.userData.stack.clone()); smoke(p.x, p.y, p.z, 1, 1, true); }
            });
        }
    });
    return nearestRepair;
}

function syncPanels(repairing) {
    setBar(ui.hp, state.hp / K.hp); setBar(ui.coal, state.coal / K.coal); setText(ui.ammo, String(state.ammo));
    ui.ammo.parentNode.classList.toggle('is-low', state.ammo === 0);
    setText(ui.speed, String(Math.round(Math.abs(state.speed) * 3.6)));
    ui.pips.forEach((pip, i) => pip.classList.toggle('is-ready', state.cool[i] <= 0 && state.ammo > 0));
    ui.dot.style.left = clamp(state.pos / S.length, 0, 1) * 100 + '%';
    ui.lever.forEach(b => b.classList.toggle('is-on', Number(b.dataset.level) === state.throttle));
    ui.hp.classList.toggle('is-hit', hitT > 0);
    // One line of warning: the fuse on the bridge, then what blocks the rails.
    const sap = state.ents.find(e => e.type === 'sappers' && e.awake && e.hp > 0), ahead = G.obstacle(state);
    let text = '', danger = false, bar = -1;
    if (state.phase === 'run') {
        if (sap) { text = say('fuse', Math.ceil(sap.fuse)); danger = true; } else if (state.repair) { text = say(state.repair.blocked ? 'blocked' : 'repair'); bar = state.repair.part; danger = state.repair.blocked; } else if (state.auto) text = say('station'); else if (ahead && ahead.s - state.pos < 320) {
            const gap = Math.max(0, Math.round(ahead.s - state.pos - K.front));
            text = say('ahead', say(ahead.type === 'block' ? 'block' : ahead.bridge ? 'bridge' : 'gap'), gap);
            danger = ahead.type === 'break' && state.speed > 4 && state.speed * state.speed / (2 * K.brake) + 10 > gap;
        }
    }
    ui.alert.hidden = !text; if (text) { setText(ui.alert.firstElementChild, text); ui.alert.classList.toggle('is-danger', danger); const b = ui.alert.querySelector('i'); b.hidden = bar < 0; if (bar >= 0) b.firstElementChild.style.width = Math.round(bar * 100) + '%'; }
    const boss = state.ents.find(e => e.type === 'boss' && e.awake && e.hp > 0);
    ui.boss.hidden = !boss; if (boss) setBar(ui.boss, boss.hp / K.bossHp);
    // The talk: a scene waits for a press, a bark passes by itself.
    const speech = state.phase === 'scene' ? ['scene', state.scene.id, state.scene.i, S.scenes[state.scene.id][state.scene.i]] : state.bark && state.phase === 'run' ? ['bark', state.bark.id, state.bark.i, S.barks[state.bark.id][state.bark.i]] : null;
    const key = speech ? speech.slice(0, 3).join(':') : '';
    if (key !== talkKey) {
        talkKey = key; ui.talk.hidden = !speech;
        if (speech) { const l = speech[3], who = S.cast[l.who]; ui.talk.className = 'at-talk is-' + speech[0]; ui.who.textContent = who.name; ui.role.textContent = who.role; ui.line.textContent = l.text; if (faces[l.who]) { ui.face.src = faces[l.who]; ui.face.hidden = false; } else ui.face.hidden = true; }
    }
    ui.supply.hidden = state.phase !== 'halt';
    if (state.act !== actShown && state.phase === 'run') { actShown = state.act; ui.act.textContent = say('act', state.act, S.acts[state.act - 1] || ''); ui.act.classList.remove('is-shown'); void ui.act.offsetWidth; ui.act.classList.add('is-shown'); }
    stage.classList.toggle('is-waiting', state.phase === 'scene' || state.phase === 'halt');
}

function finish() {
    const won = state.phase === 'won', stars = G.stars(state);
    let best = null; try { best = JSON.parse(localStorage.getItem('armoredTrainBest') || 'null'); } catch (error) { best = null; }
    if (won && !jumped && (!best || stars > best.stars || (stars === best.stars && state.t < best.t))) { best = { stars, t: Math.round(state.t) }; localStorage.setItem('armoredTrainBest', JSON.stringify(best)); }
    $('atEndTitle').textContent = say(won ? 'won' : state.reason === 'coal' ? 'coal' : 'lost');
    $('atEndStars').textContent = won ? '★'.repeat(stars) + '☆'.repeat(3 - stars) : '';
    $('atEndStars').hidden = !won;
    const ending = won ? null : S.endings[state.reason];
    $('atEndTalk').hidden = !ending;
    if (ending) { const who = S.cast[ending.who]; $('atEndWho').textContent = who.name; $('atEndRole').textContent = who.role; $('atEndLine').textContent = ending.text; $('atEndFace').hidden = !faces[ending.who]; if (faces[ending.who]) $('atEndFace').src = faces[ending.who]; }
    $('atEndStats').textContent = won ? say('stats', clockText(state.t), Math.round(state.hp), state.ammo) : `${Math.round(state.pos)}m / ${S.length}m`;
    $('atEndBest').textContent = best ? say('best', '★'.repeat(best.stars), clockText(best.t)) : ''; $('atEndBest').hidden = !best;
    ui.end.hidden = false; stage.classList.remove('is-playing'); ui.talk.hidden = true; talkKey = '';
}

const camAt = new THREE.Vector3(), camLook = new THREE.Vector3(), tmp = new THREE.Vector3();
let lead = 0, viewW = 0, viewH = 0;
function resize() {
    const w = stage.clientWidth, h = stage.clientHeight; if (!w || !h || (w === viewW && h === viewH)) return;
    viewW = w; viewH = h; renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, coarse ? 1.75 : 2)); renderer.setSize(w, h, false);
    camera.aspect = w / h; camera.fov = w / h < 1 ? 52 : 42; camera.updateProjectionMatrix();
    puffs.material.uniforms.uScale.value = h * renderer.getPixelRatio() / (2 * Math.tan(camera.fov * Math.PI / 360));
}
function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min(0.1, (now - last) / 1000); last = now;
    if (document.hidden || dt <= 0) return;
    clock += dt; resize();
    const speed = state ? state.speed : 0;
    if (state) {
        acc += dt; let n = 0;
        while (acc >= K.dt && n < 6) { G.step(state, S, pending); pending = {}; state.events.forEach(handle); state.events.length = 0; acc -= K.dt; n += 1; }
        if (n === 6) acc = 0;
        if (endT > 0 && (state.phase === 'won' || state.phase === 'lost')) { endT -= dt; if (endT <= 0) finish(); }
    }
    const moved = (state ? state.pos : 0) - lastPos; lastPos = state ? state.pos : 0; travelled += moved;
    const p = state ? state.pos : 0;
    // The train.
    const lean = tilt ? 0.16 : 0;
    train.forEach((t, i) => { rollCar(t.car, p + t.at, 0, travelled, i < 2 ? lean : 0); if (i < 2 && lean) t.car.position.y = 0.35; wave(t.car, clock, speed); });
    aimT -= dt; if (aimT <= 0) aimAt = null;
    [train[1].car, train[4].car].forEach(car => aimTurret(car, aimAt ? aimAt.x : null, aimAt ? aimAt.z : 0, dt));
    const loco = train[2].car; loco.updateMatrixWorld();
    const stack = tmp.copy(loco.userData.stack).applyMatrix4(loco.matrixWorld), work = state && state.phase === 'run' ? Math.abs(speed) / 20 + (state.throttle > 0 ? 0.4 : 0.1) : 0.15;
    if (R() < work * 1.2) smoke(stack.x, stack.y, stack.z, 1, 0.9 + work * 0.6, state && state.throttle === 2);
    if (Math.abs(speed) > 6 && R() < 0.5) puffs.add({ p: [p + spread(20), 0.4, zc(p) + (R() < 0.5 ? -1.8 : 1.8)], v: [-speed * 0.2, 1 + R(), spread(2)], max: 0.7, s0: 1.2, s1: 3.5, c0: dust, c1: dust, a: 0.5 });
    const worn = state ? 1 - state.hp / K.hp : 0, shown = Math.round(worn * scars.length);
    scars.forEach((sc, i) => { sc.g.visible = i < shown; });
    M.hull.color.copy(hullClean[0]).lerp(hullBurnt, worn * 0.6); M.hull2.color.copy(hullClean[1]).lerp(hullBurnt, worn * 0.6);
    if (state && state.phase !== 'lost' && worn > 0.4 && R() < (worn - 0.3) * 0.9) { const c = train[1 + Math.floor(R() * 4)].car; smoke(c.position.x + spread(3), 3.8, c.position.z, 1, 0.8, true); if (worn > 0.7 && R() < 0.6) puffs.add({ p: [c.position.x + spread(3), 3.6, c.position.z + spread(1)], v: [spread(1), 2 + R() * 2, spread(1)], max: 0.5 + R() * 0.4, s0: 2.6, s1: 0.8, c0: FIRE, c1: EMBER, a: 0.9 }); }
    firebox.position.set(loco.position.x - 2, 3, loco.position.z); firebox.intensity = (22 + Math.sin(clock * 9) * 5) * (0.4 + night);
    loco.userData.beam.material.opacity = night * 0.06;
    chuffAt += Math.abs(speed) * dt / 4.2; if (chuffAt >= 1) { chuffAt -= 1; audio.chuff(0.1 + Math.abs(speed) / 20 * 0.1); }
    // What is on the line, and what flies.
    const repairing = state ? syncEntities(dt) : null;
    for (let i = flying.length - 1; i >= 0; i -= 1) {
        const f = flying[i]; f.t += dt; const k = Math.min(1, f.t / f.flight);
        f.o.position.lerpVectors(f.from, f.to, k); f.o.position.y += Math.sin(k * Math.PI) * f.arc;
        if (R() < 0.6) puffs.add({ p: [f.o.position.x, f.o.position.y, f.o.position.z], v: [0, 0.3, 0], max: 0.4, s0: 0.9, s1: 1.6, c0: [0.8, 0.8, 0.8], c1: [0.8, 0.8, 0.8], a: 0.5 });
        if (k >= 1) { f.o.visible = false; flying.splice(i, 1); }
    }
    for (let i = marks.length - 1; i >= 0; i -= 1) {
        const m = marks[i]; m.t += dt; const k = Math.min(1, m.t / m.flight);
        m.m.fill.scale.setScalar(Math.max(0.05, k)); m.m.ring.material.opacity = 0.55 + 0.45 * Math.sin(clock * (8 + k * 22));
        if (!m.shell && m.flight - m.t < 0.9) { m.shell = true; const to = new THREE.Vector3(m.s, 0.9, zc(m.s)); const from = to.clone().lerp(m.from, 0.45); from.y = 55; fly(from, to, m.flight - m.t, 0); }
        if (k >= 1) { m.m.g.visible = false; marks.splice(i, 1); }
    }
    for (let i = tracers.length - 1; i >= 0; i -= 1) { tracers[i].t -= dt; if (tracers[i].t <= 0) { tracers[i].l.visible = false; tracers.splice(i, 1); } }
    for (let i = fires.length - 1; i >= 0; i -= 1) {
        const f = fires[i]; if (f.ttl !== undefined) { f.ttl -= dt; if (f.ttl <= 0) { fires.splice(i, 1); continue; } }
        const s = f.boss !== undefined && state ? state.ents[f.boss].s : f.s;
        if (Math.abs(s - p) > 420) continue;
        if (R() < 0.5 * f.big) puffs.add({ p: [s + spread(1.5 * f.big), f.y, zc(s) + f.d + spread(1.5 * f.big)], v: [spread(1), 3 + R() * 3, spread(1)], max: 0.6 + R() * 0.5, s0: 3.5 * f.big, s1: 1, c0: FIRE, c1: EMBER, a: 0.9 });
        if (R() < 0.25) smoke(s, f.y + 2, zc(s) + f.d, 1, 1.4 * f.big, true);
    }
    if (reticle.visible) { reticle.material.opacity -= dt * 1.6; reticle.scale.setScalar(1 + (1 - reticle.material.opacity) * 0.6); if (reticle.material.opacity <= 0) reticle.visible = false; }
    rangeRing.position.set(p, 0, zc(p)); rangeRing.material.opacity = Math.max(0, rangeRing.material.opacity - dt * 1.2); rangeRing.visible = rangeRing.material.opacity > 0.01;
    blast.forEach(l => { l.intensity *= Math.pow(0.0005, dt); });
    puffs.update(dt);
    // Light and camera.
    const high = hour(clamp(p / S.length, 0, 1));
    const wide = clamp((camera.aspect - 0.6) / 1.0, 0, 1);
    lead += ((speed * 0.8) - lead) * Math.min(1, dt * 1.5);
    const cz = zc(p);
    camAt.set(p + lead * wide + lerp(-78, -24, wide), lerp(60, 43, wide), cz + lerp(26, 66, wide));
    camLook.set(p + lead * wide + lerp(22, 20, wide), 0, cz + lerp(-3, -8, wide));
    shake = Math.max(0, shake - dt * 2.4); const sk = calm ? 0 : shake;
    camera.position.copy(camAt).add(tmp.set(spread(sk), spread(sk), spread(sk))); camera.lookAt(camLook);
    sun.target.position.set(p + 20, 0, cz); sun.position.set(p + 20 - 70, high, cz + 60);
    ground.position.set(Math.round(p / 50) * 50, 0, 0); horizon.position.set(S.length + 380, 60, zc(S.length)); horizon.material.opacity = clamp((p / S.length - 0.6) * 3, 0, 1) * 0.9;
    disc.position.set(p + 260, 40 + high * 1.5, cz - 620); disc.lookAt(camera.position);
    const here = biome(p + 30), tone = land(here);
    M.ground.color.setRGB(tone[0], tone[1], tone[2], THREE.SRGBColorSpace); dust = here < 0.5 ? [0.96, 0.98, 1] : tone.map(x => Math.min(1, x * 1.12));
    snowfall.points.material.opacity = lerp(0.8, 0.22, here / 2);
    chunks.forEach(g => { if (g.userData.sails) g.userData.sails.rotation.z += dt * 0.5; });
    snowfall.update(dt, p + lead + 20, cz - 10, moved);
    ensureChunks(p);
    if (state) syncPanels(repairing);
    hitT -= dt; flashT = Math.max(0, flashT - dt); ui.flash.style.opacity = String(Math.min(0.55, flashT * 1.4));
    renderer.render(scene, camera);
}

// ── Hands.
const ray = new THREE.Raycaster(), plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -0.6), hitPoint = new THREE.Vector3(), ndc = new THREE.Vector2();
function fireAt(clientX, clientY) {
    const box2 = canvas.getBoundingClientRect(), px = clientX - box2.left, py = clientY - box2.top;
    // A press near an enemy is a shot at it, led by how it moves.
    let best = null, bestFar = coarse ? 52 : 40;
    state.ents.forEach(e => {
        if (!(e.hp > 0) || !['gun', 'nest', 'rider', 'sappers', 'boss', 'block'].includes(e.type) || ((e.type === 'sappers' || e.type === 'boss') && !e.awake)) return;
        (e.type === 'boss' ? [-12, 0, 12] : [0]).forEach(off => {
            tmp.set(e.s + off, 1.5, zc(e.s + off) + e.d).project(camera);
            const far = Math.hypot((tmp.x + 1) / 2 * box2.width - px, (1 - tmp.y) / 2 * box2.height - py);
            if (far < bestFar) { bestFar = far; best = { e, off }; }
        });
    });
    if (best) {
        const e = best.e, v = vis.get(e.id), flight = 0.5 + Math.hypot(e.s - state.pos, e.d) / 120;
        const vs = e.type === 'boss' ? e.v : e.type === 'rider' && v ? v.vs : 0, vd = e.type === 'rider' && v ? v.vd : 0;
        pending.fire = { s: e.s + best.off * 0.5 + vs * flight, d: e.d + vd * flight }; return;
    }
    ndc.set(px / box2.width * 2 - 1, -(py / box2.height) * 2 + 1); ray.setFromCamera(ndc, camera);
    if (ray.ray.intersectPlane(plane, hitPoint)) pending.fire = { s: hitPoint.x, d: hitPoint.z - zc(hitPoint.x) };
}
function press(event) {
    if (!state) return;
    audio.start();
    if (state.phase === 'scene') { pending.advance = true; return; }
    if (state.phase === 'run' && event.target === canvas) fireAt(event.clientX, event.clientY);
}
const lever = level => { if (state && state.phase === 'run') pending.throttle = clamp(level, -1, 2); };

function boot() {
    if (!renderer) { $('atNoWebgl').hidden = false; ui.start.querySelector('button').disabled = true; return; }
    renderer.shadowMap.enabled = true; sun.castShadow = true;
    sun.shadow.mapSize.set(coarse ? 1024 : 2048, coarse ? 1024 : 2048);
    Object.assign(sun.shadow.camera, { left: -130, right: 130, top: 110, bottom: -110, near: 1, far: 420 }); sun.shadow.camera.updateProjectionMatrix(); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.6;
    faces = portraits();
    stage.addEventListener('pointerdown', event => { if (event.target.closest('button')) return; press(event); });
    ui.lever.forEach(b => b.addEventListener('click', () => lever(Number(b.dataset.level))));
    ui.supply.querySelectorAll('button').forEach(b => b.addEventListener('click', () => { pending.choice = b.dataset.supply; }));
    document.querySelectorAll('[data-at-start]').forEach(b => b.addEventListener('click', () => { audio.start(); begin(dev ? Number(new URLSearchParams(location.search).get('at')) || 0 : 0); audio.whistle(); }));
    ui.sound.setAttribute('aria-pressed', String(audio.on));
    ui.sound.addEventListener('click', () => { audio.set(!audio.on); ui.sound.setAttribute('aria-pressed', String(audio.on)); });
    window.addEventListener('keydown', event => {
        if (!state || event.target.closest('input, textarea, select') || event.metaKey || event.ctrlKey || event.altKey) return;
        const k = event.key.toLowerCase();
        if (state.phase === 'scene' && (k === ' ' || k === 'enter')) { pending.advance = true; event.preventDefault(); return; }
        if (state.phase !== 'run') return;
        if (k === 'w' || k === 'arrowup') { lever(state.throttle + 1); event.preventDefault(); } else if (k === 's' || k === 'arrowdown') { lever(state.throttle - 1); event.preventDefault(); } else if (k === ' ') { lever(0); event.preventDefault(); }
    });
    let best = null; try { best = JSON.parse(localStorage.getItem('armoredTrainBest') || 'null'); } catch (error) { best = null; }
    if (best) { $('atStartBest').textContent = say('best', '★'.repeat(best.stars), clockText(best.t)); $('atStartBest').hidden = false; }
    last = performance.now(); requestAnimationFrame(frame);
}
boot();
