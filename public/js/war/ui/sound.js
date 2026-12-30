/* global module */
/* Sound of the war games' screen (war/ui/game.js). A scenario names its
   sounds in ui.sounds; without that section the game stays silent and
   shows no sound button.

     ui.sounds = {
       base: '/sounds/war/',                       // prefix of every src
       volume: 0.7,                                // master gain (default 0.7)
       cues: {
         attack: ['rifle-1.mp3', 'rifle-2.mp3'],   // several: taken in turn
         'attack.tank': { src: 'tank-gun.mp3', gain: 0.8 },
         fall: 'blast.mp3',
       },
     }

   A cue name may carry a variant after a dot (attack.tank); a scenario
   without that variant falls back to the bare name (attack), and a cue it
   does not name plays nothing. The names the screen asks for are CUES
   below; the battle's events turn into them in cuesOf.

   Browsers let sound start only after a press, so the audio wakes on the
   first press or key in the page and loads every file then. The player's
   on/off is kept in the browser for all the war games (war-sound). A
   hidden tab plays nothing. Nothing here touches the rules: the sounds
   follow the events the rules have already written. */
(function (root) {
    'use strict';

    const KEY = 'war-sound';
    // What the screen asks for. The variant after the dot is the unit's
    // kind (inf, cav, art, tank, at, or a scenario's own) or rail for a
    // unit on the rails (tried before its kind), or a feat's kind.
    const CUES = {
        move: 'a unit marches (.rail, .kind)',
        attack: 'a blow (.rail, .kind of the attacker)',
        splash: 'a barrage falls on the target\'s neighbours',
        fall: 'a unit is destroyed (.rail, .kind)',
        surrender: 'a unit gives up',
        feat: 'a unit\'s feat (.kind of the feat: strike, barrage, sortie…)',
        air: 'planes strike (.mine for the player\'s own sortie)',
        cover: 'fighters take the sky',
        dogfight: 'the fighters meet',
        arrive: 'reinforcements arrive',
        turned: 'a line is outflanked',
        starve: 'hunger or a cut supply line wears a unit',
        cut: 'a unit is cut off from supply: an enemy pocketed (.mine for one of the player\'s own)',
        water: 'a unit is caught on the water (thaw)',
        weather: 'the weather turns',
        turn: 'the enemy\'s turn begins',
        won: 'the battle is won',
        lost: 'the battle is lost',
        settle: 'a season is sent',
        alloc: 'a unit is sent to a front or pulled from it',
        commissar: 'a commissar (a Stavka representative) is sent to a front',
        unplay: 'a card or a commissar is taken back',
        choose: 'a fork is decided',
        respond: 'an incident is answered',
        fronts: 'the fronts move after a season is sent',
        medal: 'the season\'s medal is won',
        next: 'the next season opens',
        step: 'a step of the season is turned to (장면 · 결정 · 작전 · 카드)',
        battle: 'a battle opens',
        end: 'the war is over (.won on the ending\'s screen, .lost when it ends at the table; a lost last battle sounds lost alone)',
        aim: 'a feat is armed on the screen, before it is used (no event)',
        play: 'a card is played or moved to another front (.id of the card: play.train)',
    };

    // The cues of a battle's events, in order: each a list of names to
    // try, most particular first. b gives the units' kinds.
    function cuesOf(b, events) {
        const unit = id => b.units.find(u => u.id === id);
        const out = [];
        const say = (name, ...variants) => out.push([...variants.filter(Boolean).map(v => `${name}.${v}`), name]);
        // A unit's variants: rail first for one on the rails (an armoured train), then its kind.
        const said = new Set();
        const once = (k, fn) => { if (!said.has(k)) { said.add(k); fn(); } };
        const as = (name, id) => { const u = unit(id); say(name, u && u.rail ? 'rail' : null, u && u.kind); };
        for (const e of events) {
            if (e.type === 'move') as('move', e.id);
            else if (e.type === 'attack') as('attack', e.from);
            else if (e.type === 'fall') as('fall', e.id);
            else if (e.type === 'feat') {
                const u = unit(e.id);
                say('feat', u && u.feat && u.feat.kind);
            } else if (e.type === 'air') say('air', e.mine ? 'mine' : null);
            // Many units cut off, starving or lines turned in one order sound once (each side's cut once).
            else if (e.type === 'cut') { const u = unit(e.id), mine = Boolean(u && b.sides && u.side === b.sides.player); once(mine ? 'cut.mine' : 'cut', () => say('cut', mine ? 'mine' : null)); }
            else if (e.type === 'starve' || e.type === 'turned') once(e.type, () => say(e.type));
            else if (['splash', 'surrender', 'cover', 'dogfight', 'arrive', 'water', 'weather'].includes(e.type)) say(e.type);
        }
        return out;
    }

    // The first of the names the scenario has.
    function pick(cues, names) {
        return [].concat(names).find(n => cues[n]) || null;
    }

    function create(spec) {
        const cues = (spec && spec.cues) || {};
        const has = Object.keys(cues).length > 0;
        const base = (spec && spec.base) || '';
        const master = spec && typeof spec.volume === 'number' ? spec.volume : 0.7;
        let on = true;
        try { on = root.localStorage.getItem(KEY) !== 'off'; } catch (_) { on = true; }

        let ctx = null;
        let out = null;
        const buffers = new Map();   // src → Promise<AudioBuffer|null>
        const turnOf = new Map();    // cue → the next of its files
        const lastAt = new Map();    // cue → when it last sounded
        let voices = 0;
        const MAX_VOICES = 6;
        const GAP_MS = 60;           // the same cue twice within this is heard once

        const files = name => [].concat(cues[name]).map(x => typeof x === 'string' ? { src: x, gain: 1 } : { src: x.src, gain: x.gain === undefined ? 1 : x.gain });

        function load(src) {
            if (!buffers.has(src)) {
                buffers.set(src, fetch(base + src)
                    .then(r => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(r.status))))
                    .then(data => new Promise((ok, no) => ctx.decodeAudioData(data, ok, no)))
                    .catch(() => null));
            }
            return buffers.get(src);
        }

        // Woken by the first press: the context, then every file.
        function wake() {
            if (!has || !on) return;
            const Ctx = root.AudioContext || root.webkitAudioContext;
            if (!Ctx) return;
            if (!ctx) {
                ctx = new Ctx();
                out = ctx.createGain();
                out.gain.value = master;
                out.connect(ctx.destination);
                // The planning table's own sounds first, the battle's after them:
                // all at once, a press's sound queued behind fifty files and came
                // too late to play (2026-12-06, the dev preview over HTTP/1.1).
                const first = name => /^(alloc|commissar|play|unplay|choose|respond|next|settle)(\.|$)/.test(name);
                const names = Object.keys(cues);
                Promise.allSettled(names.filter(first).flatMap(name => files(name).map(f => load(f.src))))
                    .then(() => { for (const name of names.filter(n => !first(n))) for (const f of files(name)) load(f.src); });
            }
            if (ctx.state === 'suspended') ctx.resume().catch(() => {});
        }
        if (has && root.document) {
            for (const type of ['pointerdown', 'keydown']) root.document.addEventListener(type, wake, { capture: true, passive: true });
        }

        // Where a file is loudest (s): a bang can be lined up with a picture.
        const peaks = new WeakMap();
        function peakOf(buf) {
            if (!peaks.has(buf)) {
                const d = buf.getChannelData(0);
                let at = 0, top = 0;
                for (let i = 0; i < d.length; i += 64) if (Math.abs(d[i]) > top) { top = Math.abs(d[i]); at = i; }
                peaks.set(buf, at / buf.sampleRate);
            }
            return peaks.get(buf);
        }

        // One cue now or after delay ms. names: a name or a list to try.
        // peak: the file's loudest moment comes this many ms after delay
        // (its start is skipped when that is too soon), as an air raid's
        // bang on the bombs' blast. Returns the name played (or null) for
        // tests and the log.
        function play(names, delay = 0, peak = null) {
            if (!has || !on || !ctx || (root.document && root.document.hidden)) return null;
            const name = pick(cues, names);
            if (!name) return null;
            const now = performance.now() + delay;
            if (now - (lastAt.get(name) || -Infinity) < GAP_MS) return null;
            lastAt.set(name, now);
            const list = files(name);
            const i = turnOf.get(name) || 0;
            turnOf.set(name, (i + 1) % list.length);
            const f = list[i];
            const at = ctx.currentTime + delay / 1000;
            load(f.src).then(buf => {
                // A file still loading when its moment has long passed is dropped.
                if (!buf || ctx.currentTime > at + 0.3 || voices >= MAX_VOICES) return;
                const node = ctx.createBufferSource();
                node.buffer = buf;
                const gain = ctx.createGain();
                gain.gain.value = f.gain;
                node.connect(gain).connect(out);
                voices++;
                node.onended = () => { voices--; };
                const skip = peak === null ? 0 : Math.max(0, peakOf(buf) - peak / 1000);
                node.start(Math.max(at, ctx.currentTime), skip);
            });
            return name;
        }

        // A battle's events as sound, one after another (step ms apart);
        // many at once (a turn not played back) are cut to the first few.
        // Starts at ms; returns when the last of them sounds (ms from now).
        // peaks: { <bare cue name>: ms } lines those cues' loudest moment up
        // that long after they start (play's peak).
        function battle(b, events, { step = 140, at = 0, peaks = null } = {}) {
            if (!has || !on) return at;
            const list = cuesOf(b, events).filter(names => pick(cues, names)).slice(0, MAX_VOICES);
            list.forEach((names, i) => play(names, at + i * step, peaks && peaks[names[names.length - 1]] !== undefined ? peaks[names[names.length - 1]] : null));
            return list.length ? at + (list.length - 1) * step : at;
        }

        function toggle() {
            on = !on;
            try { root.localStorage.setItem(KEY, on ? 'on' : 'off'); } catch (_) { /* this visit only */ }
            if (on) wake();
            else if (ctx) ctx.suspend().catch(() => {});
            return on;
        }

        return { has, isOn: () => on, toggle, wake, play, battle };
    }

    const api = { create, cuesOf, pick, CUES };
    if (typeof module === 'object' && module.exports) module.exports = api;
    else root.WarSound = api;
})(typeof window !== 'undefined' ? window : globalThis);
