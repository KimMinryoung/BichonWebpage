/* Drawings of the war games' screen (war/ui/game.js): the star, the
   armoured train, the battle units' pictures (the board's ground is
   war/ui/ground.js). CELL is a board tile's size. */
(function (root) {
    'use strict';

    const { svg } = root.WarDom;
    const CELL = 48;

    function star(cx, cy, R, r) {
        const pts = [];
        for (let i = 0; i < 10; i++) {
            const a = -Math.PI / 2 + i * Math.PI / 5;
            const rad = i % 2 ? r : R;
            pts.push(`${(cx + rad * Math.cos(a)).toFixed(1)} ${(cy + rad * Math.sin(a)).toFixed(1)}`);
        }
        return 'M' + pts.join('L') + 'Z';
    }

    // Trotsky's train: a small locomotive, w wide, top-left at (x, y).
    function trainGlyph(x, y, w) {
        const k = w / 14;
        const g = svg('g', { class: 'cw-train', transform: `translate(${x} ${y}) scale(${k})` });
        // An armoured locomotive: a tall cab, the plated boiler with a gun
        // turret and a sloped prow, the frame on three wheels; the cab
        // carries a red star.
        g.append(
            svg('path', { d: 'M1 2.2h4.2V9H1z M5.2 4.4h6.4l1.9 2.4V9H5.2z M7 4.4V2.9h3.2v1.5z M10.2 3.4h2.6', class: 'cw-train-body' }),
            svg('path', { d: 'M.4 9h13.4v1.1H.4z', class: 'cw-train-frame' }),
            svg('circle', { cx: 3, cy: 10.7, r: 1.2, class: 'cw-train-wheel' }), svg('circle', { cx: 6.9, cy: 10.7, r: 1.2, class: 'cw-train-wheel' }), svg('circle', { cx: 10.8, cy: 10.7, r: 1.2, class: 'cw-train-wheel' }),
            svg('path', { d: star(3.1, 5.4, 1.6, .7), class: 'cw-train-star' }));
        return g;
    }

    function trainIcon() {
        const node = svg('svg', { viewBox: '0 0 14 12', class: 'cw-mk-train', 'aria-hidden': 'true' });
        node.append(trainGlyph(0, 0, 14));
        return node;
    }

    function starIcon() {
        const node = svg('svg', { viewBox: '0 0 12 12', class: 'cw-mk-star', 'aria-hidden': 'true' });
        node.append(svg('path', { d: star(6, 6.4, 5.8, 2.5) }));
        return node;
    }

    // Headgear over a head at the origin (radius 2.7): the side's own
    // (the Red Army's pointed budenovka, the peaked cap against it; a
    // scenario's ui.caps names others) or the unit's look (data: look) — a
    // sailor's ribboned cap, a worker's cap, a Cossack's papakha; for the
    // Second World War the Soviet SSh-40 helmet, the German Stahlhelm with
    // its flared skirt, the pilotka side cap and the ushanka with its flaps.
    const CAPS = {
        helmet: ['M-3.4 -.6C-3.4 -4.6 3.4 -4.6 3.4 -.6Z', 'M-3.9 -.8H3.9L3.5 .1H-3.5Z'],
        stahlhelm: ['M-3.1 -1.1C-3.1 -5 3.1 -5 3.1 -1.1L4.3 .9H2.7L2.3 -.4H-2.3L-2.7 .9H-4.3Z'],
        pilotka: ['M-3.1 -.7L-2.5 -3.4L3.1 -2.5V-.7Z'],
        ushanka: ['M-3.2 -1V-4.5Q0 -5.9 3.2 -4.5V-1Z', 'M-3.7 -1.3H-2.2V2.3H-3.7ZM2.2 -1.3H3.7V2.3H2.2Z'],
        budenovka: ['M-3 -.5C-3 -3.4-1.5 -5.8 0 -8.4C1.5 -5.8 3 -3.4 3 -.5Z'],
        peaked: ['M-4.8 -2.3Q0 -5.8 4.8 -2.3L3.3 -.9H-3.3Z', 'M-2.6 -.9H2.6L1.8 .2H-1.8Z'],
        sailor: ['M-4 -1.5Q0 -3.6 4 -1.5V-.5H-4Z', null, 'M3 -.8L5 3.8M3 -.8L3.8 4.2'],
        worker: ['M-2.8 -.9Q-2.7 -4.3 .4 -4.3Q3 -4.1 3 -.9Z', 'M1 -1.1H4.8L4 -.2H1Z'],
        papakha: ['M-3 -.6V-5.6Q0 -6.6 3 -5.6V-.6Z'],
    };
    const LOOK_CAP = { sailor: 'sailor', worker: 'worker', cossack: 'papakha', officer: 'peaked', helmet: 'helmet', stahlhelm: 'stahlhelm', pilotka: 'pilotka', ushanka: 'ushanka' };
    // The looks a battle unit may have (scenario check reads this list).
    const LOOKS = ['sailor', 'worker', 'cossack', 'officer', 'tachanka', 'helmet', 'stahlhelm', 'pilotka', 'ushanka'];
    // caps: the scenario's headgear by side (ui.caps: { red, white }).
    function capOf(u, side, caps) {
        return LOOK_CAP[u.look] || (caps && caps[side]) || (side === 'red' ? 'budenovka' : 'peaked');
    }
    function cap(name, cx, cy, k) {
        const g = svg('g', { transform: `translate(${cx} ${cy}) scale(${k})` });
        const [crown, brim, ribbons] = CAPS[name];
        g.append(svg('path', { d: crown, class: 'cw-pic-cap' }));
        if (brim) g.append(svg('path', { d: brim, class: 'cw-pic-cap' }));
        if (ribbons) g.append(svg('path', { d: ribbons, class: 'cw-pic-line' }));
        return g;
    }

    const HORSE = 'c2 -3 6 -3 10 -2l4 -3 2 1-1 3c2 1 3 3 3 5h-2l-1 -2-1 4h-2v-4h-7l-1 4h-2v-4c-2 0-3-1-2-2z';

    // The Stavka's reserve (2026-12-04, the owner's pick): three unit
    // marks stacked one behind another, the front one an infantry box with
    // its cross, in a 22×15 box whose top-left is (x, y), w wide.
    function reserveGlyph(x, y, w) {
        const g = svg('g', { class: 'cw-reserve', transform: `translate(${x} ${y}) scale(${w / 22})` });
        g.append(svg('path', { d: 'M9 4.5V1H21V9H17.5M5 8.5V5H17V13H13.5', class: 'cw-reserve-back' }));
        g.append(svg('rect', { x: 1, y: 9, width: 12, height: 5.5, class: 'cw-reserve-front' }));
        g.append(svg('path', { d: 'M1 9L13 14.5M13 9L1 14.5', class: 'cw-reserve-x' }));
        return g;
    }
    function reserveIcon() {
        const node = svg('svg', { viewBox: '0 0 22 15', class: 'cw-mk-reserve', 'aria-hidden': 'true' });
        node.append(reserveGlyph(0, 0, 22));
        return node;
    }

    // A cavalry army on the map (the 1st, Mironov's 2nd): a horse and its
    // rider in a budenovka, sabre up, in a 22×15 box whose top-left is
    // (x, y), w wide.
    function cavalryGlyph(x, y, w) {
        const k = w / 22;
        const g = svg('g', { class: 'cw-cavalry', transform: `translate(${x} ${y + 3 * k}) scale(${k})` });
        g.append(
            svg('path', { d: `M2 8${HORSE}`, class: 'cw-cav-horse' }),
            svg('path', { d: 'M10 5.4v-3', class: 'cw-cav-rider-under' }),
            svg('path', { d: 'M10 5.4v-3', class: 'cw-cav-rider' }),
            svg('path', { d: 'M11.4 3.6l6 -2.6', class: 'cw-cav-sabre' }),
            svg('circle', { cx: 10, cy: 1, r: 1.8, class: 'cw-cav-head' }),
            cap('budenovka', 10, 1, .7));
        return g;
    }

    // A tank side on, w wide, top-left at (x, y) of a 22×13 box: the
    // tracks on their road wheels, the hull, the turret and its gun. On
    // the strategic map a tank army stands this way on its railway.
    function tankGlyph(x, y, w) {
        const k = w / 22;
        const g = svg('g', { class: 'cw-tank', transform: `translate(${x} ${y}) scale(${k})` });
        g.append(
            svg('path', { d: 'M2.2 9.2h16.6q2 1.6 0 3.2H2.2q-2-1.6 0-3.2z', class: 'cw-tank-track' }),
            svg('path', { d: 'M1.4 9.2l1.6-3h15.6l2 3z', class: 'cw-tank-body' }),
            svg('path', { d: 'M6 6.2l1-3h6.4l1.4 3z', class: 'cw-tank-body' }),
            svg('path', { d: 'M13.6 4.4h7.6', class: 'cw-tank-gun' }),
            ...[4.2, 8, 11.8, 15.6].map(cx => svg('circle', { cx, cy: 10.8, r: 1.1, class: 'cw-tank-wheel' })));
        return g;
    }

    function tankIcon() {
        const node = svg('svg', { viewBox: '0 0 22 13', class: 'cw-mk-tank', 'aria-hidden': 'true' });
        node.append(tankGlyph(0, 0, 22));
        return node;
    }

    // An aeroplane from above, nose up, w wide, top-left at (x, y) of a
    // 22×15 box: an air army on the strategic map, a raid on the board.
    const PLANE = 'M11 .6c.8 0 1.2 1 1.3 3.2l.1 1.6 8.8 1.4v1.8l-8.8.2-.4 4 2.6 1v1.2h-7.2v-1.2l2.6-1-.4-4-8.8-.2V6.8l8.8-1.4.1-1.6C9.8 1.6 10.2.6 11 .6z';
    function planeGlyph(x, y, w) {
        const k = w / 22;
        const g = svg('g', { class: 'cw-plane', transform: `translate(${x} ${y}) scale(${k})` });
        g.append(svg('path', { d: PLANE, class: 'cw-plane-body' }));
        return g;
    }

    function planeIcon() {
        const node = svg('svg', { viewBox: '0 0 22 16', class: 'cw-mk-plane', 'aria-hidden': 'true' });
        node.append(planeGlyph(0, 0, 22));
        return node;
    }

    function cavalryIcon() {
        const node = svg('svg', { viewBox: '0 0 22 15', class: 'cw-mk-cav', 'aria-hidden': 'true' });
        node.append(cavalryGlyph(0, 0, 22));
        return node;
    }

    // A unit's picture in a 22×13 box at (x, y), its headgear rising a
    // little above: a soldier with his rifle, a rider, Makhno's machine-gun
    // cart, a gun, an anti-tank gun behind its shield, a tank, a boat or the
    // armoured train; a unit's pic names a picture of its own (PICS: rocket,
    // a rocket launcher's lorry; mortar, a mortar and its crewman; mg, a
    // machine gun and its gunner; hq, a commander under the staff's flag).
    // side ('red' or 'white') chooses the headgear a unit
    // without a look wears, from caps (the scenario's ui.caps) if given.
    const PICS = ['rocket', 'mortar', 'mg', 'hq'];
    function unitPicture(u, x, y, side, caps) {
        const g = svg('g', { class: 'cw-pic', 'aria-hidden': 'true' });
        if (u.rail) {
            g.append(trainGlyph(x + 3, y - 1, 17));
            return g;
        }
        const add = (d, k) => g.append(svg('path', { d, class: k }));
        if (u.pic === 'rocket') {
            // A rocket launcher: the lorry, its rails slanted up over the cab.
            add(`M${x + 1.5} ${y + 8.6}h18.4v2.2h-18.4zM${x + 14.4} ${y + 8.6}v-3.6h3.4l2.1 1.9v1.7z`, 'cw-pic-fill');
            add(`M${x + 1.6} ${y + 7.4}l13.6 -6.6M${x + 1.6} ${y + 5}l11 -5.3`, 'cw-pic-line');
            for (const cx of [4.6, 9, 17]) g.append(svg('circle', { cx: x + cx, cy: y + 11.6, r: 1.5, class: 'cw-pic-wheel' }));
        } else if (u.pic === 'mortar') {
            // A mortar: the tube steep over its base plate on the bipod, its
            // crewman kneeling beside it.
            add(`M${x + 11.6} ${y + 11.4}l-6.4 -10.4`, 'cw-pic-barrel');
            add(`M${x + 7.6} ${y + 5.2}l-4.4 7.6M${x + 7.6} ${y + 5.2}l-1.6 7.8M${x + 8.6} ${y + 12.8}h6`, 'cw-pic-line');
            add(`M${x + 13.4} ${y + 13}q.3 -4 4.3 -4.3q4 .3 4.3 4.3z`, 'cw-pic-fill');
            g.append(svg('circle', { cx: x + 17.7, cy: y + 5.6, r: 2.4, class: 'cw-pic-fill' }));
            g.append(cap(capOf(u, side, caps), x + 17.7, y + 5.6, .9));
        } else if (u.pic === 'mg') {
            // A machine gun: the Maxim's fat water jacket over its little
            // wheels, the shield, and the gunner low behind the grips.
            add(`M${x + 11.4} ${y + 6.6}h6.4`, 'cw-pic-barrel');
            add(`M${x + 17.8} ${y + 5.2}l2 .8v1.2l-2 .8zM${x + 9.4} ${y + 1.4}h2.4v8.8h-2.4z`, 'cw-pic-fill');
            add(`M${x + 19.8} ${y + 6.6}h1.8M${x + 15.5} ${y + 8.2}v3.4M${x + 14.4} ${y + 4.8}v-1.4`, 'cw-pic-line');
            add(`M${x + 1.4} ${y + 13}q.3 -4 4 -4.3q3.7 .3 4 4.3z`, 'cw-pic-fill');
            g.append(svg('circle', { cx: x + 5.4, cy: y + 6, r: 2.3, class: 'cw-pic-fill' }));
            for (const cx of [13.6, 17.4]) g.append(svg('circle', { cx: x + cx, cy: y + 11.6, r: 1.3, class: 'cw-pic-wheel' }));
            g.append(cap(capOf(u, side, caps), x + 5.4, y + 6, .85));
        } else if (u.pic === 'hq') {
            // A headquarters: its commander under the staff's flag.
            add(`M${x + 16} ${y + 13}v-13.6`, 'cw-pic-line');
            add(`M${x + 16} ${y - .6}h6l-1.7 2.3 1.7 2.3h-6z`, 'cw-pic-fill');
            add(`M${x + 1.2} ${y + 13}q.4 -4.4 5.6 -4.8q5.2 .4 5.6 4.8z`, 'cw-pic-fill');
            g.append(svg('circle', { cx: x + 6.8, cy: y + 5, r: 2.8, class: 'cw-pic-fill' }));
            g.append(cap(capOf(u, side, caps), x + 6.8, y + 5, 1));
        } else if (u.naval) {
            add(`M${x + 1} ${y + 8}h20l-3 5h-14z`, 'cw-pic-fill');
            add(`M${x + 10} ${y + 8}v-8M${x + 10} ${y + 1}l6 4h-6M${x + 4} ${y + 6}h4`, 'cw-pic-line');
        } else if (u.look === 'tachanka') {
            // The cart with its gun pointing back, the horse in front.
            add(`M${x + 1} ${y + 6.4}h9.4v3h-9.4zM${x + 3} ${y + 6.4}v-3.6h2.6v3.6z`, 'cw-pic-fill');
            add(`M${x + 3} ${y + 4.2}h-3.4M${x + 10.4} ${y + 8}h2.4`, 'cw-pic-line');
            g.append(svg('circle', { cx: x + 3.2, cy: y + 11.2, r: 2, class: 'cw-pic-wheel' }), svg('circle', { cx: x + 8.4, cy: y + 11.2, r: 2, class: 'cw-pic-wheel' }));
            const horse = svg('g', { transform: `translate(${x + 10} ${y + .8}) scale(.6)` });
            horse.append(svg('path', { d: `M1 7${HORSE}`, class: 'cw-pic-fill' }));
            g.append(horse);
        } else if (u.kind === 'cav' || u.kind === 'dragoon') {
            add(`M${x + 2} ${y + 8}${HORSE}`, 'cw-pic-fill');
            // The rider: body, sabre, head and headgear.
            add(`M${x + 10} ${y + 5.4}v-3M${x + 11.4} ${y + 3.6}l6 -2.6`, 'cw-pic-line');
            g.append(svg('circle', { cx: x + 10, cy: y + 1, r: 1.8, class: 'cw-pic-fill' }));
            g.append(cap(capOf(u, side, caps), x + 10, y + 1, .7));
        } else if (u.kind === 'tank') {
            add(`M${x + 2.2} ${y + 9.2}h16.6q2 1.6 0 3.2h-16.6q-2 -1.6 0 -3.2z`, 'cw-pic-line');
            add(`M${x + 1.4} ${y + 9.2}l1.6 -3h15.6l2 3zM${x + 6} ${y + 6.2}l1 -3h6.4l1.4 3z`, 'cw-pic-fill');
            add(`M${x + 13.6} ${y + 4.4}h7.6`, 'cw-pic-line');
            for (const cx of [4.2, 8, 11.8, 15.6]) g.append(svg('circle', { cx: x + cx, cy: y + 10.8, r: 1, class: 'cw-pic-wheel' }));
        } else if (u.kind === 'at') {
            // A low gun: the long barrel over the shield, the split trail behind.
            add(`M${x + 9} ${y + 6.4}l12 -2.6`, 'cw-pic-line');
            add(`M${x + 7} ${y + 4.2}l3.4 -1.2v6.8l-3.4 1.2z`, 'cw-pic-fill');
            add(`M${x + 8.6} ${y + 10}l-7.2 2.4M${x + 8.6} ${y + 10}l-4.8 2.9`, 'cw-pic-line');
            g.append(svg('circle', { cx: x + 10.4, cy: y + 10, r: 2.4, class: 'cw-pic-wheel' }));
        } else if (u.kind === 'art') {
            add(`M${x + 4} ${y + 8}l15 -7`, 'cw-pic-barrel');
            add(`M${x + 1} ${y + 12}l7 -4`, 'cw-pic-line');
            g.append(svg('circle', { cx: x + 8, cy: y + 9, r: 3.6, class: 'cw-pic-wheel' }));
        } else {
            // A soldier to the chest, his rifle and bayonet on his shoulder;
            // an officer's gold shoulder boards.
            add(`M${x + 15} ${y + 13}l5 -12.4M${x + 20} ${y + .6}l.9 -2.6`, 'cw-pic-line');
            add(`M${x + 1.6} ${y + 13}q.4 -4.6 6.4 -5q6 .4 6.4 5z`, 'cw-pic-fill');
            if (u.look === 'officer') add(`M${x + 2.6} ${y + 9.6}l4.2 -1.4.6 1.6 -4.2 1.4zM${x + 13.4} ${y + 9.6}l-4.2 -1.4-.6 1.6 4.2 1.4z`, 'cw-pic-gold');
            g.append(svg('circle', { cx: x + 8, cy: y + 4.6, r: 3, class: 'cw-pic-fill' }));
            g.append(cap(capOf(u, side, caps), x + 8, y + 4.6, 1.1));
        }
        return g;
    }

    // The marks a card leaves on the strategic map (the card's glyph; a card
    // onRail is a train): draw(p) stands it on the railway at p, icon() is
    // its sign in the front's strength bar. A front with several stands them
    // one behind another, in this order. A new mark goes here.
    const MAP_MARKS = {
        train: { draw: p => trainGlyph(p.x - 12, p.y - 16, 24), icon: trainIcon },
        cavalry: { draw: p => cavalryGlyph(p.x - 15, p.y - 20.5, 30), icon: cavalryIcon },
        tank: { draw: p => tankGlyph(p.x - 14, p.y - 17, 28), icon: tankIcon },
        plane: { draw: p => planeGlyph(p.x - 13, p.y - 24, 26), icon: planeIcon },
        reserve: { draw: p => reserveGlyph(p.x - 13, p.y - 20, 26), icon: reserveIcon },
    };
    const markOf = card => (card && (card.glyph || (card.onRail ? 'train' : null))) || null;

    root.WarGlyphs = { CELL, star, trainGlyph, trainIcon, starIcon, cavalryGlyph, cavalryIcon, tankGlyph, tankIcon, planeGlyph, planeIcon, reserveGlyph, reserveIcon, unitPicture, PICS, MAP_MARKS, markOf, LOOKS, CAPS };
})(window);
