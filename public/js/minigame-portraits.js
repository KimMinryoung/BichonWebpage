// The faces of the small games (장갑열차, 지하 인쇄소): busts painted on a canvas, one per speaker.
// `MinigamePortraits.paint(set)` returns { who: dataURL } for the set 'press' or 'train'; `MinigamePortraits.sets` lists who is in each.
// Everything is drawn in a 100 × 100 space: the eyes sit at y 48, the chin near 74, the shoulders run off the bottom.
/* global Path2D */
(function (root) {
    'use strict';
    const hex = c => (typeof c === 'number' ? '#' + c.toString(16).padStart(6, '0') : c);
    // k < 0 darkens, k > 0 lightens.
    const tone = (c, k) => { const n = parseInt(hex(c).slice(1), 16); return 'rgb(' + [n >> 16, (n >> 8) & 255, n & 255].map(v => Math.round(k < 0 ? v * (1 + k) : v + (255 - v) * k)).join(',') + ')'; };
    const headPath = (w, j, c, top, chin) => `M50 ${top}C${50 + w * 0.8} ${top} ${50 + w} ${top + 9} ${50 + w} 44C${50 + w} 54 ${50 + w - 0.5} 59 ${50 + j} 66C${50 + j - 2.5} 70.5 ${50 + c} ${chin} 50 ${chin}C${50 - c} ${chin} ${50 - j + 2.5} 70.5 ${50 - j} 66C${50 - w + 0.5} 59 ${50 - w} 54 ${50 - w} 44C${50 - w} ${top + 9} ${50 - w * 0.8} ${top} 50 ${top}Z`;

    function kit(x, sp) {
        const t = {
            x, sp, tone,
            fill(c, d) { x.fillStyle = hex(c); x.fill(new Path2D(d)); },
            line(c, w, d) { x.strokeStyle = hex(c); x.lineWidth = w; x.lineCap = 'round'; x.lineJoin = 'round'; x.stroke(new Path2D(d)); },
            dot(c, cx, cy, r, ry) { x.fillStyle = hex(c); x.beginPath(); x.ellipse(cx, cy, r, ry || r, 0, 0, Math.PI * 2); x.fill(); },
            both(fn) { fn(); x.save(); x.translate(100, 0); x.scale(-1, 1); fn(); x.restore(); },
            clip(d, fn) { x.save(); x.clip(new Path2D(d)); fn(); x.restore(); },
            // ── Clothes.
            shoulders(c, drop) { const y = 80 + (drop || 0); t.fill(c, `M10 125C10 ${y + 8} 21 ${y + 3} 38 ${y}L42 77L58 77L62 ${y}C79 ${y + 3} 90 ${y + 8} 90 125Z`); },
            // A stand collar round the neck, as on a tunic or a Russian blouse.
            stand(c, h) { const y = 80 - (h || 5); t.fill(c, `M41.6 ${y}Q50 ${y + 2.6} 58.4 ${y}L59.4 81.5Q50 85 40.6 81.5Z`); t.line(tone(c, -0.35), 0.5, `M41 81.4Q50 84.8 59 81.4`); },
            // Shirt front, stiff collar, tie and the lapels of a jacket.
            suit(coat, tie, vest) {
                t.fill(0xf1ede2, 'M41 78L59 78L55 101L45 101Z');
                if (vest) t.both(() => t.fill(vest, 'M50 90L58.5 80L61 101L50 101Z'));
                t.fill(tie, 'M47.6 80.6L52.4 80.6L51.5 84.6L48.5 84.6Z'); t.fill(tone(tie, -0.15), `M48.5 84.6L51.5 84.6L53.4 ${vest ? 91 : 101}L50 ${vest ? 93 : 101}L46.6 ${vest ? 91 : 101}Z`);
                t.both(() => { t.fill(0xfaf7ee, 'M50 81L57.6 75.5L59.6 81L54.4 86.4Z'); t.line(0xb9b3a4, 0.35, 'M50 81L54.4 86.4L59.6 81'); });
                t.both(() => { t.fill(tone(coat, 0.1), 'M59.5 80.5L67 83L60 92L64 94L55 101L52 101Z'); t.line(tone(coat, -0.4), 0.45, 'M59.5 80.5L52 101M67 83L60 92L64 94L56 101'); });
            },
            buttons(c, xs, ys, r) { ys.forEach(y => { t.dot(tone(c, -0.35), xs + 0.25, y + 0.3, r || 1.05); t.dot(c, xs, y, r || 1.05); t.dot(tone(c, 0.5), xs - 0.3, y - 0.3, (r || 1.05) * 0.35); }); },
            strap(c, dir) { t.fill(c, dir > 0 ? 'M61 80L65 81.5L45 101L39.5 101Z' : 'M39 80L35 81.5L55 101L60.5 101Z'); },
            // ── Hair on the face.
            moustache(c, half, droop, thick) {
                const h = half || 7, d = droop || 0, k = thick || 2.2;
                t.both(() => t.fill(c, `M50 61.3C52.5 60.2 ${50 + h - 1.5} 60.4 ${50 + h + 0.8} ${62.6 + d}C${50 + h - 1} ${63 + k * 0.55 + d * 0.6} ${53.5} ${62.2 + k} 50 ${62.4 + k * 0.5}Z`));
                t.line(tone(c, -0.3), 0.3, `M50 61.5L50 ${62.2 + k * 0.5}`);
            },
            // A beard round the jaw, open at the mouth. `d` is how far it hangs under the chin.
            beard(c, d, cheek) {
                const { w, j, c: cw, chin } = t.head, y = chin + (d || 2), up = cheek || 53;
                t.fill(c, `M${50 - w - 0.3} ${up}C${50 - w} 60 ${50 - j - 0.6} 68 ${50 - cw - 2} ${y - 1}Q50 ${y + 3.4} ${50 + cw + 2} ${y - 1}C${50 + j + 0.6} 68 ${50 + w} 60 ${50 + w + 0.3} ${up}C${50 + w - 2.5} 58 58.5 59.5 56.6 62.4L56.4 66.4Q50 69 43.6 66.4L43.4 62.4C41.5 59.5 ${50 - w + 2.5} 58 ${50 - w - 0.3} ${up}Z`);
                t.fill(tone(c, 0.12), `M44.5 68.4Q50 70.6 55.5 68.4Q50 ${y + 1} 44.5 68.4Z`);
            },
            // Moustache joined to a pointed beard on the chin.
            vandyke(c, d) {
                const y = t.head.chin + (d || 4);
                t.fill(c, `M43.4 62C41.4 68 44 ${y - 3} 50 ${y}C56 ${y - 3} 58.6 68 56.6 62L55 62.6L55.4 66.2Q50 68.6 44.6 66.2L45 62.6Z`);
                t.fill(tone(c, 0.14), `M47 68.6Q50 69.8 53 68.6Q51.5 ${y - 3} 50 ${y - 1.5}Q48.5 ${y - 3} 47 68.6Z`);
            },
            // ── Hats.
            // A peaked cap: crown, band, glossy peak. Draw after the face.
            cap(crown, band, o) {
                const q = o || {}, wide = q.wide || 0, up = q.up || 0;
                t.fill(crown, `M${30 - wide} ${28 - up}C${29 - wide} ${17 - up} 40 ${12.5 - up} 50 ${12.5 - up}C60 ${12.5 - up} ${71 + wide} ${17 - up} ${70 + wide} ${28 - up}L68 32L32 32Z`);
                t.fill(tone(crown, 0.16), `M${33 - wide} ${22 - up}C36 ${16 - up} 44 ${14 - up} 50 ${14 - up}C56 ${14 - up} 60 ${15 - up} 62 ${16.5 - up}C54 ${15.5 - up} 40 ${16 - up} ${33 - wide} ${22 - up}Z`);
                t.fill(band, 'M31.6 30.6Q50 28.6 68.4 30.6L67.8 37Q50 39.6 32.2 37Z');
                t.fill(q.peak || 0x121316, 'M32.6 36.6Q50 39.4 67.4 36.6C66.6 41.4 58.6 43 50 43C41.4 43 33.4 41.4 32.6 36.6Z');
                t.line('rgba(255,255,255,0.35)', 0.6, 'M38 39.6Q50 41.6 60 40');
                if (q.piping) t.line(q.piping, 0.5, 'M31.6 30.6Q50 28.6 68.4 30.6');
            },
            star(c, cx, cy, r) { let d = ''; for (let i = 0; i < 10; i += 1) { const a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? r * 0.42 : r; d += (i ? 'L' : 'M') + (cx + Math.cos(a) * rr).toFixed(2) + ' ' + (cy + Math.sin(a) * rr).toFixed(2); } t.fill(c, d + 'Z'); },
            // A tall sheepskin hat. `curl` is the colour of the tufts.
            papakha(c, curl, top) {
                const y = top || 9;
                t.fill(c, `M30.6 38C28 30 29 ${y + 6} 35 ${y + 2}C43 ${y - 2} 57 ${y - 2} 65 ${y + 2}C71 ${y + 6} 72 30 69.4 38Q50 42.6 30.6 38Z`);
                for (let i = 0; i < 70; i += 1) { const px = 32 + ((i * 7919) % 340) / 10, py = y + 3 + ((i * 104729) % ((31 - y) * 10)) / 10; t.line(curl, 0.55, `M${px} ${py}q1.2 -1.8 2.4 0q-0.4 1.4 -1.6 1`); }
                t.line(tone(c, -0.3), 0.5, 'M30.6 38Q50 42.6 69.4 38');
            },
        };
        return t;
    }

    // The bust itself, in the order a painter would lay it down.
    function bust(x, sp) {
        const t = kit(x, sp), skin = sp.skin, dark = tone(skin, -0.2), ink = sp.ink || '#2a1c18';
        const h = t.head = { w: sp.w || 16.5, j: sp.j || 12.5, c: sp.c || 6, top: sp.crown || 23, chin: sp.chin || 74.5 };
        const d = headPath(h.w, h.j, h.c, h.top, h.chin), e = Object.assign({ s: 1, open: 1, color: 0x4a3324, dx: 8.5 }, sp.eye), b = Object.assign({ w: 1.7, tilt: 0, y: 0 }, sp.brow);
        if (sp.back) sp.back(t);
        t.fill(dark, 'M42.6 62L57.4 62L58 81Q50 85 42 81Z'); t.fill(tone(skin, -0.38), 'M42.8 66Q50 80 57.2 66L57.4 71Q50 81 42.6 71Z');
        if (sp.cloth) sp.cloth(t);
        t.both(() => { t.dot(dark, 50 + h.w + 0.4, 50.5, 2.7, 5); t.dot(tone(skin, -0.34), 50 + h.w + 0.5, 50.6, 1.2, 3); });
        t.fill(skin, d);
        t.clip(d, () => {
            t.fill(sp.lit === 'below' ? 'rgba(0,0,0,0.5)' : 'rgba(110,50,40,0.2)', 'M57 18C63 34 60 50 63.5 62C61 70 55 75 50 77L84 82L84 18Z');   // the side away from the lamp
            if (sp.lit === 'below') t.fill('rgba(190,215,255,0.1)', 'M38 66Q50 72 62 66Q58 76 50 76Q42 76 38 66Z');
            t.both(() => t.fill('rgba(110,50,40,0.13)', `M${50 + e.dx - 5.5} 44.6Q${50 + e.dx} 42.6 ${50 + e.dx + 5.6} 45L${50 + e.dx + 4.6} 48.5L${50 + e.dx - 4.6} 48.5Z`));
            if (sp.blush) t.both(() => t.dot(sp.blush, 60.5, 57, 4.2, 2.8));
            if (sp.hollow) t.both(() => t.dot('rgba(110,60,50,0.11)', 60.6, 60.5, 2.8, 5.4));
            if (sp.shade) sp.shade(t);
        });
        t.line(tone(skin, -0.42), 0.45, d);
        // Eyes and brows.
        t.both(() => {
            const cx = 50 + e.dx, cy = 48, s = e.s, o = e.open * s, white = `M${cx - 4.3 * s} ${cy + 0.3}Q${cx} ${cy - 3.5 * o} ${cx + 4.3 * s} ${cy}Q${cx} ${cy + 2.7 * o} ${cx - 4.3 * s} ${cy + 0.3}Z`;
            t.fill(sp.white || 0xf3ece2, white);
            if (!sp.blank) t.clip(white, () => { t.dot(e.color, cx, cy - 0.2, 2.25 * s); t.dot(0x14100e, cx, cy - 0.2, 1.05 * s); t.fill('rgba(40,20,15,0.25)', `M${cx - 5} ${cy - 4}L${cx + 5} ${cy - 4}L${cx + 5} ${cy - 1.9 * o}L${cx - 5} ${cy - 1.7 * o}Z`); });
            t.line(ink, 0.75 * s, `M${cx - 4.5 * s} ${cy + 0.4}Q${cx} ${cy - 3.7 * o} ${cx + 4.6 * s} ${cy - 0.1}`);
            if (e.lash) t.line(ink, 0.5, `M${cx + 4.4 * s} ${cy - 0.2}l1 -0.9M${cx + 3.3 * s} ${cy - 1.5 * o}l0.8 -1.1`);
            if (e.lid) t.line(tone(skin, -0.36), 0.5, `M${cx - 3.8 * s} ${cy - 2.5 * o}Q${cx} ${cy - 5 * o} ${cx + 4 * s} ${cy - 2.3 * o}`);
            if (e.bag) t.line(tone(skin, -0.3), 0.4, `M${cx - 3.4} ${cy + 3.2}Q${cx} ${cy + 4.4} ${cx + 3.6} ${cy + 2.8}`);
            if (b.w) t.line(b.color || sp.hair, b.w, `M${cx - 4.9} ${43.6 + b.y + b.tilt}Q${cx - 0.6} ${41.1 + b.y - (b.arch || 0)} ${cx + 5.8} ${43.3 + b.y - b.tilt * 0.4}`);
        });
        if (!sp.blank) [-1, 1].forEach(k => t.dot('rgba(255,255,255,0.85)', 50 + k * e.dx - 0.8 * e.s, 47.1, 0.5 * e.s));
        // Nose and mouth.
        const n = sp.nose || 1;
        t.fill('rgba(110,50,40,0.22)', `M50.6 47.5L${52.6 + n * 1.6} 58.4Q52.4 61 50 60.2Z`);
        t.line(tone(skin, -0.45), 0.6, `M${46 - n * 0.7} 58.6Q47 60.4 48.6 59.6Q50 60.8 51.4 59.6Q53 60.4 ${54 + n * 0.7} 58.6`);
        t.line('rgba(255,255,255,0.3)', 0.7, 'M49.4 49L49.2 56.6');
        const m = Object.assign({ w: 5.4, curve: 1.5, lip: 0xb5645a }, sp.mouth);
        if (m.teeth) { t.fill(0x5a2a26, `M${50 - m.w} 63.6Q50 ${64.4} ${50 + m.w} 63.6Q50 ${69 + m.curve} ${50 - m.w} 63.6Z`); t.fill(0xf6f1e6, `M${50 - m.w + 1} 64Q50 64.8 ${50 + m.w - 1} 64Q50 ${66.6} ${50 - m.w + 1} 64Z`); t.line(m.lip, 0.7, `M${50 - m.w} 63.6Q50 ${69.4 + m.curve} ${50 + m.w} 63.6`); } else {
            t.fill(m.lip, `M${50 - m.w + 0.8} 65.2Q50 ${67.8 + m.curve * 0.4} ${50 + m.w - 0.8} 65.2Q50 66.4 ${50 - m.w + 0.8} 65.2Z`); t.fill(tone(m.lip, -0.12), `M${50 - m.w + 0.6} 64.9Q48 63.4 50 64.2Q52 63.4 ${50 + m.w - 0.6} 64.9Q50 65.9 ${50 - m.w + 0.6} 64.9Z`);
            t.line(tone(m.lip, -0.55), 0.55, `M${50 - m.w} ${64.9 - m.curve * 0.25}Q50 ${65.2 + m.curve * 0.5} ${50 + m.w} ${64.9 - m.curve * 0.25}`);
        }
        t.line('rgba(110,50,40,0.25)', 0.5, 'M46.6 69.6Q50 70.8 53.4 69.6');
        if (sp.face) sp.face(t);
        if (sp.top) sp.top(t);
    }

    // ── Pieces several people share.
    const shortHair = (t, c, top, part) => {
        const y = top || 20;
        t.fill(c, `M32.8 46C30.4 32 37 ${y} 50 ${y}C63 ${y} 69.6 32 67.2 46C66.6 40 65 35.4 61.6 32.6C56 ${part ? 28 : 30} 44 ${part ? 33 : 30} 38.6 33C35.4 36 33.6 40.6 32.8 46Z`);
        t.fill(tone(c, 0.16), `M39 ${y + 7}C43 ${y + 2.4} 52 ${y + 1} 59 ${y + 4}C52 ${y + 3} 45 ${y + 4.4} 39 ${y + 7}Z`);
    };
    const redArmyCap = (t, crown, band) => { t.cap(crown, band); t.star(0xc8242e, 50, 33.4, 3.1); t.dot(0xe9c15a, 50, 33.4, 0.7); };
    const capShade = t => t.fill('rgba(40,20,15,0.3)', 'M30 30L70 30L70 44.5Q50 47.5 30 44.5Z');
    const greatcoat = (t, c, tab) => { t.shoulders(c); t.both(() => { t.fill(tone(c, 0.1), 'M58.6 77L66.5 80.6L62 90L50 84Z'); t.line(tone(c, -0.35), 0.45, 'M66.5 80.6L62 90L50 84'); if (tab) t.fill(tab, 'M59.6 79.2L64.6 81.4L62.4 86L57.2 83.4Z'); }); };

    const press = {
        // The high bald brow, narrowed eyes, reddish moustache and pointed beard; dark suit, collar and tie.
        lenin: { bg: 0x7a2c2c, skin: 0xe6bc9a, hair: 0x9a5632, w: 16.8, crown: 20.5, eye: { open: 0.74, color: 0x4a3020, bag: true }, brow: { tilt: 0.5, arch: 0.6 }, mouth: { curve: 2.2 },
            cloth(t) { t.shoulders(0x2a2c33); t.suit(0x2a2c33, 0x1b1c22, 0x34363d); },
            shade(t) { t.fill('rgba(255,255,255,0.2)', 'M40 24C44 21.5 50 21.5 54 23.5C50 25 44 26 40 29Z'); },
            face(t) { t.vandyke(0x9a5632, 4.6); t.moustache(0x9a5632, 7.6, 0.6, 2.6); },
            top(t) { t.both(() => t.fill(0x8a4c2c, 'M66.6 47C68.6 41 67.6 34 64 29.6C64.6 35 64.6 41 64.2 46.6Z')); } },
        // Hair parted and drawn back to a knot, heavy lids, a plain dark dress with a white edge at the collar.
        krupskaya: { zoom: 1.26, rise: 12, bg: 0x44545c, skin: 0xedccb2, hair: 0x5a4030, w: 16, j: 12, c: 5.4, eye: { s: 1.08, lid: true, color: 0x5d6a6a, open: 0.92 }, brow: { w: 1.1, arch: 0.3 }, mouth: { w: 4.8, lip: 0xb8635e, curve: 0.8 }, nose: 0.8,
            back(t) { t.dot(0x4a3426, 50, 19.4, 9, 6.4); t.fill(0x4a3426, 'M32 46C29.6 34 36 20 50 20C64 20 70.4 34 68 46Z'); },
            cloth(t) { t.shoulders(0x2f3138, 1); t.stand(0x2f3138, 6); t.line(0xf1ede2, 0.9, 'M41.8 74.2Q50 76.8 58.2 74.2'); t.buttons(0x15161a, 50, [88, 94.5], 0.9); },
            top(t) { t.fill(0x5a4030, 'M50 21.5C40 21 33.4 28 32.8 45C36 36 42 30.6 50 28.4C58 30.6 64 36 67.2 45C66.6 28 60 21 50 21.5Z'); t.line(0x3a2a1e, 0.5, 'M50 21.6L50 28.2'); t.both(() => t.line(tone(0x5a4030, 0.2), 0.45, 'M52 24.4C58 26 62.6 31 65 37')); } },
        // Long hair thrown back, broad cheekbones, a heavy drooping moustache, the black high-collared blouse.
        gorky: { bg: 0x57503f, skin: 0xdcb492, hair: 0x3d2e22, w: 17.4, j: 13.4, c: 6.6, eye: { open: 0.86, color: 0x54606a, bag: true }, brow: { w: 2, tilt: 0.7 }, nose: 1.5, hollow: true,
            back(t) { t.fill(0x33261c, 'M30 52C26.6 34 35 16.6 50 16.6C65 16.6 73.4 34 70 52C70 58 68.6 63 66.6 66L66 44L34 44L33.4 66C31.4 63 30 58 30 52Z'); },
            cloth(t) { t.shoulders(0x17181c); t.stand(0x1d1e23, 6.6); t.line(0x34363d, 0.5, 'M54 76.6L54.6 101'); t.buttons(0x8d8d84, 56.6, [79, 84.2], 0.8); },
            face(t) { t.moustache(0x3d2e22, 9, 3.2, 3.4); },
            top(t) { t.fill(0x3d2e22, 'M32.2 47C30.6 32 38 19 50 19C62 19 69.4 32 67.8 47C66.4 39 63.4 33.4 59.6 31C53 27.6 43.6 28.6 38.6 32.4C35.4 35.4 33.2 40.6 32.2 47Z'); t.line(tone(0x3d2e22, 0.22), 0.5, 'M40 26C46 22.4 55 22.4 61 27M43 29.4C48 26.6 54 26.6 58.6 29.4'); } },
        // Dark hair piled high, a narrow face, large dark eyes, a pale dress with lace at the throat.
        komissarzhevskaya: { zoom: 1.22, rise: 9, bg: 0x64404f, skin: 0xf2dac6, hair: 0x2c1f18, w: 15, j: 10.6, c: 4.6, crown: 24, eye: { s: 1.15, color: 0x2a1d16, lash: true, lid: true, dx: 8 }, brow: { w: 0.9, arch: 0.9, y: -0.8 }, mouth: { w: 4.2, lip: 0xb9484a, curve: 0.6 }, nose: 0.6, blush: 'rgba(214,120,110,0.22)',
            back(t) { t.fill(0x241913, 'M30.4 44C26 26 37 10 50 10C63 10 74 26 69.6 44C69.6 50 68.4 54 67 56L66 40L34 40L33 56C31.6 54 30.4 50 30.4 44Z'); },
            cloth(t) { t.shoulders(0xe6dfd0, 2); t.fill(0xf7f3ea, 'M40.6 78.6Q50 76 59.4 78.6L62 86Q50 82.6 38 86Z'); for (let i = 0; i < 7; i += 1) t.dot(0xf7f3ea, 39.6 + i * 3.5, 85.6 - Math.sin((i / 6) * Math.PI) * 2.6, 2); t.dot(0x7a2230, 50, 82, 1.7); t.dot(0xd9a0a6, 49.5, 81.5, 0.5); t.line(0xc9c0ac, 0.4, 'M30 92Q50 86 70 92'); },
            top(t) { t.fill(0x2c1f18, 'M33.6 46C31.6 32 39.4 23.4 50 24.4C60.6 23.4 68.4 32 66.4 46C64.4 37 58.4 31.4 50 31.4C41.6 31.4 35.6 37 33.6 46Z'); t.line(tone(0x2c1f18, 0.24), 0.5, 'M38 22C43 15.6 57 15.6 62 22M41 26.4C46 22.6 54 22.6 59 26.4'); } },
        // Thick black hair, a short full beard, a student's buttoned jacket.
        dzhaparidze: { bg: 0x3b4a42, skin: 0xd8aa88, hair: 0x18130f, w: 16.6, eye: { color: 0x2c1e16 }, brow: { w: 2.2, tilt: 0.3 }, nose: 1.2,
            cloth(t) { t.shoulders(0x30323a); t.stand(0x383a43, 5.4); t.buttons(0xc9a54a, 50, [87.6, 94.4]); t.line(0x1f2026, 0.45, 'M50 82.6L50 101'); },
            face(t) { t.beard(0x18130f, 2.2, 54); t.moustache(0x18130f, 7.6, 1, 2.6); },
            top(t) { shortHair(t, 0x18130f, 17.6); t.fill(0x18130f, 'M33 46C31.6 40 32.6 36 34.6 33.4L36 46Z M67 46C68.4 40 67.4 36 65.4 33.4L64 46Z'); } },
        // Trifon Yenukidze: a worker's dark cap, a black moustache, a grey blouse.
        semyon: { zoom: 1.16, rise: 9, bg: 0x6a4436, skin: 0xd8a784, hair: 0x1d1814, w: 17, j: 13.2, eye: { color: 0x33241a, open: 0.9 }, brow: { w: 2, tilt: 0.5 }, nose: 1.3,
            cloth(t) { t.shoulders(0x4b545c); t.stand(0x565f68, 5.6); t.line(0x333a41, 0.5, 'M54.6 76.4L55 101'); t.buttons(0xd9d2c0, 57, [79.4, 85, 91.4], 0.8); },
            shade: capShade, face(t) { t.moustache(0x1d1814, 8.6, 1.6, 3); },
            top(t) { t.both(() => t.fill(0x1d1814, 'M66.8 46C67.6 41 67 37 66 35L64.4 45.6Z')); t.cap(0x2c2f36, 0x24272d, { up: -3 }); } },
        // The engineer: hair neatly parted, moustache and a pointed beard, stiff collar and a wine tie.
        krasin: { bg: 0x34475c, skin: 0xe3bc9e, hair: 0x2c221c, w: 15.8, j: 11.6, c: 5.4, eye: { color: 0x3c4a54 }, brow: { w: 1.6, arch: 0.5 }, mouth: { curve: 1 },
            cloth(t) { t.shoulders(0x23252b); t.suit(0x23252b, 0x6b1f26); },
            face(t) { t.vandyke(0x2c221c, 5.4); t.moustache(0x2c221c, 7.4, 0.2, 2.2); },
            top(t) { shortHair(t, 0x2c221c, 19.6, true); t.line(0xb7906f, 0.4, 'M42.6 22.6L44.4 31.4'); } },
        // Avel Yenukidze: fair reddish hair, a small moustache, ruddy cheeks, a waistcoat over the shirt.
        avel: { bg: 0x55553c, skin: 0xeac4a6, hair: 0xb5683a, w: 17.4, j: 13.6, c: 6.6, eye: { color: 0x5a7080 }, brow: { w: 1.5, color: 0xa25c34 }, blush: 'rgba(214,110,90,0.26)', mouth: { curve: 2 },
            cloth(t) { t.shoulders(0xe9e3d2); t.stand(0xf1ecdd, 4.4); t.both(() => { t.fill(0x4c3f33, 'M61 80.6L78 85.6L80 101L53 101L52 92Z'); t.line(0x2e261f, 0.45, 'M61 80.6L52 92L53 101'); }); t.buttons(0xb9b2a0, 50, [86.4, 92.6], 0.7); },
            face(t) { t.moustache(0xb5683a, 6.4, 0.4, 1.9); },
            top(t) { shortHair(t, 0xb5683a, 19); t.line(0xd58a56, 0.6, 'M40 25C45 21.6 54 21.4 60 24.6'); } },
        // Vano Sturua: young, black-haired, in the printer's apron, a smear of ink on the cheek.
        sturua: { bg: 0x44534c, skin: 0xdbab88, hair: 0x15110f, w: 16, j: 12, eye: { color: 0x2a1c14, s: 1.06 }, brow: { w: 1.9 }, mouth: { curve: 1.8 },
            cloth(t) { t.shoulders(0x74848f); t.stand(0x7f8f9a, 4.8); t.fill(0x3b3f45, 'M39 88L61 88L63 101L37 101Z'); t.both(() => t.fill(0x3b3f45, 'M59.4 88L61.6 88L66.6 81.4L64.6 80.6Z')); t.line(0x25282c, 0.45, 'M39 88L61 88'); },
            shade(t) { t.fill('rgba(20,20,24,0.62)', 'M37.4 55.6L41.6 53.6L42.6 55L38.6 57.6Z'); },
            face(t) { t.moustache(0x15110f, 6, 0.2, 1.6); },
            top(t) { shortHair(t, 0x15110f, 18.4); t.fill(0x15110f, 'M38 33C40 27.6 46 25.6 50 28C46 28.6 42 30.4 38 33Z'); } },
        // The cabman: a tall pale sheepskin hat, a black beard, a sheepskin coat.
        cabman: { zoom: 1.16, rise: 9, bg: 0x4a3856, skin: 0xcb9870, hair: 0x18130f, w: 17.4, j: 13.8, c: 7, eye: { color: 0x2c1c12, open: 0.9 }, brow: { w: 2.4, tilt: 0.3 }, nose: 1.6, mouth: { curve: 2.4 },
            cloth(t) { t.shoulders(0xd2bc8c); t.both(() => { t.fill(0xefe6d2, 'M58 77L66.6 79.6L60 93L50 86.6Z'); for (let i = 0; i < 6; i += 1) t.line(0xcfc3a8, 0.5, `M${56 + i * 1.4} ${80 + i * 1.6}q1 -1.4 2 0`); }); t.fill(0x8a3b2a, 'M22 96L78 96L79 101L21 101Z'); },
            shade: capShade, face(t) { t.beard(0x18130f, 5, 51); t.moustache(0x18130f, 8.6, 1.4, 3); },
            top(t) { t.papakha(0xefe6d2, 0xcbbfa4); } },
        // The constable: black cap and greatcoat, an orange cord, the face lost under the peak but for two points of light.
        police: { zoom: 1.16, rise: 9, bg: 0x0b0c12, skin: 0x4a3d3c, hair: 0x09090a, ink: '#050506', w: 18, j: 14.6, c: 7.6, lit: 'below', blank: true, white: 0xffe7a6, eye: { open: 0.5, s: 0.96 }, brow: { w: 2.8, tilt: 1.8, y: 0.9 }, nose: 1.6, mouth: { lip: 0x3a2826, w: 6, curve: -1.6 }, hollow: true,
            cloth(t) { greatcoat(t, 0x101116); t.both(() => t.fill(0xd9822a, 'M68 81.6L80 85.6L79.4 88L67 84Z')); t.line(0xd9822a, 1.3, 'M63 84C60 92 55 97 49 101'); t.line(0xa25c18, 0.4, 'M63.6 84.4C60.6 92.4 55.6 97.4 49.6 101.4'); t.buttons(0xc9c9c0, 44.6, [89, 96]); t.buttons(0xc9c9c0, 55.4, [89, 96]); },
            shade(t) { t.fill('rgba(0,0,0,0.72)', 'M28 28L72 28L72 46Q61 52.6 50 49Q39 52.6 28 46Z'); },
            face(t) { t.moustache(0x09090a, 11.6, 2.6, 4.4); t.both(() => t.fill(0x09090a, 'M67.6 44L68.6 58C66.6 60 64.6 59 64 56L65 44Z')); t.both(() => { const g = t.x.createRadialGradient(58.2, 48, 0.4, 58.2, 48, 6); g.addColorStop(0, 'rgba(255,226,150,0.55)'); g.addColorStop(1, 'rgba(255,226,150,0)'); t.x.fillStyle = g; t.x.fillRect(50, 40, 18, 16); }); },
            top(t) { t.cap(0x0e0f14, 0x0e0f14, { wide: 1.4, piping: 0xd9822a, peak: 0x050507 }); t.line(0xd9822a, 0.5, 'M32.2 36.6Q50 39.2 67.8 36.6'); t.fill(0xc9c9c0, 'M47.6 30.6L52.4 30.6L52 36L50 37.4L48 36Z'); t.fill('rgba(0,0,0,0.45)', 'M32.6 41.6Q50 45.6 67.4 41.6L67.4 44Q50 48.6 32.6 44Z'); } },
    };

    const train = {
        // The division commander: a tunic with crimson tabs across the chest, field glasses on a strap.
        kutasov: { zoom: 1.1, rise: 9, bg: 0x57503f, skin: 0xdaaa86, hair: 0x4a3a2c, w: 17.2, j: 13.6, c: 6.8, eye: { color: 0x4a3626, open: 0.86, bag: true }, brow: { w: 2.2, tilt: 0.8 }, nose: 1.4, hollow: true, mouth: { curve: 0.4 },
            cloth(t) { t.shoulders(0x77714f); t.stand(0x827c58, 5.6); [83.4, 88.2, 93].forEach(y => { t.fill(0xa81f2b, `M27 ${y}L73 ${y}L71.4 ${y + 3}L28.6 ${y + 3}Z`); t.buttons(0xc9a54a, 50, [y + 1.7], 0.8); }); t.strap(0x4a3f33, 1); t.line(0x1c1a18, 0.6, 'M43.6 81.6L46 90M56.4 81.6L54 90'); t.fill(0x15171a, 'M43 89.6L49.4 89.6L49.4 101L43 101Z M50.6 89.6L57 89.6L57 101L50.6 101Z'); t.line(0x3a3d44, 0.5, 'M44 91L48.4 91M51.6 91L56 91'); },
            shade: capShade, face(t) { t.moustache(0x4a3a2c, 7.6, 1, 2.6); },
            top(t) { t.both(() => t.fill(0x4a3a2c, 'M67 46C67.8 41 67.2 37 66.2 35L64.6 45.6Z')); redArmyCap(t, 0x77714f, 0x5f5a41); } },
        // The commissar: thin and pale after the hospitals, hair cropped, a soldier's greatcoat with red tabs.
        amelin: { zoom: 1.16, rise: 9, bg: 0x8f2e2e, skin: 0xebcfb6, hair: 0x8a6a48, w: 15, j: 10.8, c: 5, eye: { color: 0x6a7a80, s: 1.04, bag: true }, brow: { w: 1.3, arch: 0.4 }, hollow: true, mouth: { w: 4.6, lip: 0xb58378, curve: 0.2 }, nose: 0.9,
            cloth(t) { greatcoat(t, 0x7b796e, 0xa3202a); t.stand(0x6f6d5e, 4.6); },
            shade(t) { capShade(t); t.both(() => t.fill('rgba(110,70,70,0.16)', 'M54.6 50.6Q58.6 52.4 62.6 50.4Q59 53.6 54.6 50.6Z')); },
            top(t) { t.both(() => t.fill(0x8a6a48, 'M65.4 45C66 41 65.6 38 64.8 36L63.4 44.6Z')); redArmyCap(t, 0x6e6a52, 0x615d48); } },
        // The sailor: a ribboned cap, trimmed black wings of a moustache, a striped vest under the pea coat.
        koltsov: { zoom: 1.1, rise: 10, bg: 0x2f4a66, skin: 0xe3b490, hair: 0x15120f, w: 17, j: 13.4, c: 6.8, eye: { color: 0x2c2018 }, brow: { w: 2.3, tilt: 0.4 }, nose: 1.2, mouth: { curve: 2 },
            back(t) { t.fill(0x121317, 'M70 30C76 34 78 44 75.6 56L72.6 55C74 46 72.6 38 68 33Z M72 29C80 31 84 40 83.4 51L80.4 50.6C80.4 42 77 35 70 32Z'); t.line(0xc9a54a, 0.4, 'M74.4 53.6L76.2 54.2M81 49.2L82.8 49.4'); },
            cloth(t) { t.shoulders(0x1c1e24); t.fill(0xf0f0ea, 'M42 78L58 78L55 101L45 101Z'); t.clip('M42 78L58 78L55 101L45 101Z', () => [82.4, 87, 91.6, 96.2].forEach(y => t.line(0x2f4a86, 1.9, `M40 ${y}Q50 ${y + 1.6} 60 ${y}`))); t.both(() => { t.fill(0x26282f, 'M58.4 77L67 80.6L58 101L54 101Z'); t.line(0x0e0f12, 0.45, 'M58.4 77L54 101'); }); },
            shade(t) { t.fill('rgba(40,20,15,0.28)', 'M30 28L70 28L70 40Q50 42.6 30 40Z'); },
            face(t) { t.both(() => t.fill(0x15120f, 'M50 61.2C54 59.8 59 61 62.6 59.6C60.6 63.6 55 64.6 50 63.4Z')); },
            top(t) { t.both(() => t.fill(0x15120f, 'M67 46C67.8 41 67.2 38 66.4 36.6L64.8 45.6Z')); t.fill(0x15161b, 'M25 26C26 17.6 39 14 50 14C61 14 74 17.6 75 26C75 29.6 71 31.6 68.4 32.4L31.6 32.4C29 31.6 25 29.6 25 26Z'); t.fill(0x2b2d35, 'M29 22C34 17.4 44 15.6 50 15.6C56 15.6 62 16.6 66 18.4C56 17.4 40 17.6 29 22Z'); t.fill(0x101115, 'M31.8 31.6Q50 29.8 68.2 31.6L67.6 38Q50 40.4 32.4 38Z'); t.line(0xc9a54a, 0.9, 'M37 35.4L39 35.6M41 35.8L43.4 36M45.6 36.1L48 36.2M50 36.2L52.6 36.2M54.6 36.1L57 36M59 35.8L61 35.6M62.6 35.4L63.6 35.3'); t.line(0xf0f0ea, 0.45, 'M31.6 32.4L68.4 32.4'); } },
        // Uno: neat, fair and rosy, a pipe in the corner of his mouth.
        uno: { zoom: 1.16, rise: 9, bg: 0x566650, skin: 0xedbc9f, hair: 0xd8c27c, w: 16.8, j: 13, c: 6.4, eye: { color: 0x5c86a8, s: 1.04 }, brow: { w: 1.3, color: 0xc2a660, arch: 0.4 }, blush: 'rgba(224,110,96,0.32)', mouth: { curve: 1.6 },
            cloth(t) { greatcoat(t, 0x7b796e, 0xa3202a); t.stand(0x6f6d5e, 4.6); },
            shade: capShade,
            face(t) { t.line(0x2e2019, 1.5, 'M54.6 65.4L63 69'); t.fill(0x5a3a26, 'M61.6 64.6L68.6 64.6L68 72C66 73.6 63.6 73.4 62 72Z'); t.fill(0x2a1a12, 'M61.6 64.6L68.6 64.6L68.4 66L61.8 66Z'); t.line('rgba(240,240,240,0.4)', 0.8, 'M65 63C66.6 60 64 58 65.6 55C66.6 53 65.6 51.6 66.2 50'); },
            top(t) { t.both(() => t.fill(0xd8c27c, 'M66.8 46C67.6 41 67 38 66 36L64.4 45.6Z')); redArmyCap(t, 0x6e6a52, 0x615d48); } },
        // Karpushonok: a grey lambskin hat, a broad grin, a new English tunic with its pockets.
        karpushonok: { zoom: 1.16, rise: 9, bg: 0x625844, skin: 0xdeac8a, hair: 0x6a4a30, w: 17.6, j: 14, c: 7, eye: { color: 0x5a4630, open: 0.8, s: 1.04 }, brow: { w: 1.8, arch: 1, y: -0.6 }, blush: 'rgba(210,110,90,0.24)', nose: 1.5, mouth: { teeth: true, w: 7, curve: 1.6 },
            cloth(t) { t.shoulders(0x80754a); t.both(() => { t.fill(0x8c8154, 'M50 82L58.6 77L64 82.6L55 90Z'); t.line(0x5a5234, 0.45, 'M50 82L55 90L64 82.6'); t.fill(0x756b43, 'M63 91L79 91L79 101L63 101Z'); t.fill(0x8c8154, 'M63 91L79 91L71 95.6Z'); t.buttons(0x4a4226, 71, [94], 0.7); }); t.buttons(0x4a4226, 50, [92, 98], 0.8); t.line(0x5a5234, 0.45, 'M50 84L50 101'); },
            shade(t) { capShade(t); t.both(() => t.line('rgba(110,50,40,0.3)', 0.5, 'M58.6 60C60.6 62 60.6 65 59.4 67')); },
            top(t) { t.both(() => t.fill(0x6a4a30, 'M67.4 46C68.2 42 67.6 39 66.8 37.6L65.2 45.6Z')); t.papakha(0x8d8a80, 0x6c6960, 15); } },
        // The White captain: a cap with the oval cockade, a thin moustache, blue shoulder boards, a strap across the chest.
        fortunatov: { zoom: 1.16, rise: 9, bg: 0x2c3040, skin: 0xd8a888, hair: 0x2a2320, w: 15.8, j: 11.8, c: 5.6, eye: { color: 0x54606c, open: 0.8 }, brow: { w: 1.6, tilt: 1 }, hollow: true, mouth: { w: 4.8, curve: -0.6, lip: 0xa86a60 },
            cloth(t) { t.shoulders(0x6c7466); t.stand(0x76806f, 5.6); t.both(() => { t.fill(0xf0f0ea, 'M63.6 80.2L84.6 87L83.4 91.6L62.4 84Z'); t.fill(0x2f4f9a, 'M64.4 81.2L83.4 87.4L82.8 90.2L63.6 83.6Z'); t.line(0xe9c15a, 0.5, 'M65 82.4L83 88.6'); t.dot(0xe9c15a, 66.4, 82.6, 0.7); }); t.strap(0x4a3f33, -1); t.buttons(0xc9a54a, 50, [87, 93.4, 99.6], 0.8); },
            shade: capShade,
            face(t) { t.both(() => t.fill(0x2a2320, 'M50 61.6C53 60.8 56 61.2 58.6 62.6C55.6 63.2 52.6 63.2 50 62.8Z')); },
            top(t) { t.both(() => t.fill(0x2a2320, 'M66.2 46C67 41 66.4 38 65.6 36L64 45.6Z')); t.cap(0x6c7466, 0x3a4a3a, { piping: 0x9a2a2a }); t.dot(0xf0f0ea, 50, 33.6, 1.9, 2.6); t.dot(0xd9822a, 50, 33.6, 1.2, 1.8); t.dot(0x15171a, 50, 33.6, 0.6, 1); } },
    };

    const sets = { press, train };
    function paint(set, size) {
        const out = {}, px = size || 216, specs = sets[set] || {};
        Object.keys(specs).forEach(who => {
            const sp = specs[who], c = document.createElement('canvas'), layer = document.createElement('canvas'); c.width = c.height = layer.width = layer.height = px;
            const x = c.getContext('2d'), lx = layer.getContext('2d'); if (!x || !lx) return;
            // The bust fills the frame: bare heads are drawn larger, hats keep their room.
            const k = sp.zoom || 1.3, up = sp.rise === undefined ? 16 : sp.rise;
            lx.scale(px / 100, px / 100); lx.save(); lx.translate(50 - 50 * k, 4 - up * k); lx.scale(k, k); bust(lx, sp); lx.restore();
            // One lamp for the whole figure: up and to the left, so the far side falls into shadow.
            lx.globalCompositeOperation = 'source-atop';
            const far = lx.createLinearGradient(44, 0, 92, 0); far.addColorStop(0, 'rgba(24,12,30,0)'); far.addColorStop(1, 'rgba(24,12,30,0.42)'); lx.fillStyle = far; lx.fillRect(0, 0, 100, 100);
            const near = lx.createRadialGradient(34, 24, 2, 34, 24, 46); near.addColorStop(0, 'rgba(255,240,214,0.2)'); near.addColorStop(1, 'rgba(255,240,214,0)'); lx.fillStyle = near; lx.fillRect(0, 0, 100, 100);
            x.scale(px / 100, px / 100); x.fillStyle = hex(sp.bg); x.fillRect(0, 0, 100, 100);
            const glow = x.createRadialGradient(46, 42, 2, 50, 50, 74); glow.addColorStop(0, 'rgba(255,244,224,0.22)'); glow.addColorStop(1, 'rgba(0,0,0,0.36)'); x.fillStyle = glow; x.fillRect(0, 0, 100, 100);
            x.drawImage(layer, 0, 0, 100, 100);
            out[who] = c.toDataURL('image/png');
        });
        return out;
    }
    root.MinigamePortraits = { paint, sets: { press: Object.keys(press), train: Object.keys(train) } };
}(typeof window !== 'undefined' ? window : globalThis));
