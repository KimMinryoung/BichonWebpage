// The war games offered outside themselves: a card on the CommuLingo pages
// a scenario names (its promo: the whole war on its events, a battle on its
// terms and events and on the people who command on its board), the list
// of battles to play one at a time, and each battle's own page and share
// image. Built once from the published scenarios (services/war-map.js).
const { SCENARIOS, scenarioIn, wordsVersion } = require('./war-map');
const warText = require('./war-text');
const Mini = require('./minigame-promos');
const WarWords = require('../public/js/war/words');
const Art = require('../public/js/war/art');
const fs = require('fs');
const path = require('path');

const MAX_CARDS = 2;

// A picture of the scenario as an <img>'s attributes: the small file when
// there is one (the cards are small), the full one otherwise.
function pictureOf(D, name) {
    const p = D.pictures && D.pictures[name];
    if (!p) return null;
    const src = `${D.pictureDir}${name}-v1${p.sm ? '-sm' : ''}.webp`;
    return { src, alt: p.caption, w: p.w, h: p.h };
}

const gameUrl = D => `/games/${D.id}/`;
const battleUrl = (D, id) => `/games/${D.id}/battle/${id}/`;
// The share image (scripts/war-og-images.py): the whole war's, or a battle's.
// A scenario built in English has its own (og-<id>.en.jpg, the title drawn
// in English) once the file is made; the Korean one until then.
const PUBLIC = path.join(__dirname, '..', 'public');
function ogImage(D, id) {
    const name = `${D.pictureDir}og-${id || 'game'}`;
    return D.lang === 'en' && fs.existsSync(path.join(PUBLIC, `${name}.en.jpg`)) ? `${name}.en.jpg` : `${name}.jpg`;
}

// One battle as its card and page show it.
function battleOf(D, id) {
    const b = D.battles[id];
    const promo = D.promo.battles[id];
    return {
        scenario: D.id, game: D.title, id, title: b.title, date: b.date, turns: b.turnLimit,
        pitch: promo.pitch, picture: pictureOf(D, promo.picture), url: battleUrl(D, id), image: ogImage(D, id),
    };
}

function wholeOf(D) {
    return {
        scenario: D.id, game: D.title, id: null, title: D.title, pitch: D.promo.pitch,
        picture: pictureOf(D, D.promo.picture), url: gameUrl(D), image: ogImage(D),
        battles: Object.keys(D.promo.battles).length,
    };
}

// The people a part of a scenario names by id (scenarios/<id>.js who and
// nameOf: on the server a name stands as ⟨id⟩), and the commanders on a
// battle's board (unit.person).
function peopleIn(part) {
    const ids = new Set();
    (function walk(v) {
        if (Array.isArray(v)) {
            if (v.length === 2 && typeof v[1] === 'string' && v[0] === `⟨${v[1]}⟩`) ids.add(v[1]);
            v.forEach(walk);
        } else if (v && typeof v === 'object') Object.values(v).forEach(walk);
    })(part);
    return ids;
}

// kind ('events', 'terms', 'people') → id → cards, in the scenario's order.
// people: a person's battles (anyone a battle names: its commanders, voices,
// aces), or the whole war for one who is only in its seasons (the owner,
// 2026-12-12); games: person id → [{ scenario, game, url, face, cards }],
// each game the person is in with the face it draws (war/art.js).
function buildIndex(scenarios) {
    const index = { events: new Map(), terms: new Map(), people: new Map(), games: new Map() };
    const add = (kind, id, card) => {
        if (!index[kind].has(id)) index[kind].set(id, []);
        const list = index[kind].get(id);
        if (!list.some(c => c.scenario === card.scenario && c.id === card.id)) list.push(card);
    };
    for (const D of Object.values(scenarios)) {
        if (!D.promo) continue;
        for (const id of D.promo.events || []) add('events', id, wholeOf(D));
        for (const bid of Object.keys(D.promo.battles)) {
            const card = battleOf(D, bid);
            const promo = D.promo.battles[bid];
            for (const id of promo.terms || []) add('terms', id, card);
            for (const id of promo.events || []) add('events', id, card);
        }
        const inBattles = new Map();   // person id → battle cards
        for (const bid of battleIds(D)) {
            const named = peopleIn(D.battles[bid]);
            for (const u of D.battles[bid].units) if (u.person) named.add(u.person[1]);
            for (const id of named) {
                if (!inBattles.has(id)) inBattles.set(id, []);
                inBattles.get(id).push(battleOf(D, bid));
            }
        }
        const art = Art.create(D);
        for (const id of new Set([...peopleIn(D), ...inBattles.keys()])) {
            const cards = inBattles.get(id) || [wholeOf(D)];
            for (const card of cards) add('people', id, card);
            if (!index.games.has(id)) index.games.set(id, []);
            index.games.get(id).push({ scenario: D.id, game: D.title, url: gameUrl(D), face: D.portraits && D.portraits[id] ? art.portrait(id) : null, cards });
        }
    }
    return index;
}

// Built again when the scenarios' words change (services/war-map.js). The
// English index holds the games offered in English (services/war-text.js
// englishOffered), built from their English words.
const indexed = {};
function index(lang) {
    const language = lang === 'en' ? 'en' : 'ko';
    const ids = Object.keys(SCENARIOS).filter(id => language === 'ko' || warText.englishOffered(id));
    const version = `${ids.join(',')}:${wordsVersion(language)}`;
    if (!indexed[language] || indexed[language].version !== version) {
        indexed[language] = { version, index: buildIndex(Object.fromEntries(ids.map(id => [id, scenarioIn(id, language)]))) };
    }
    return indexed[language].index;
}

// The cards for a CommuLingo page (kind: 'events', 'terms', 'people'): at
// most two, the war games' first and then the small games'
// (services/minigame-promos.js). An English page has the games offered in English.
function promosFor(kind, id, lang) {
    const all = index(lang);
    if (!all[kind] || kind === 'games') return [];
    return (all[kind].get(id) || []).concat(Mini.cardsFor(kind, id, lang)).slice(0, MAX_CARDS);
}

// A person's page: each game the person is in, with the face it draws and
// every battle the person is in (the whole war when none), then the small
// games the person speaks in.
function gamesOf(personId, lang) {
    return (index(lang).games.get(personId) || []).concat(Mini.gamesOf(personId, lang));
}

// The cards for a page that shows more than one entry (an event with its
// paired term): [[kind, id], ...], each card once, at most two.
function promosForAll(keys, lang) {
    const out = [];
    for (const [kind, id] of keys) {
        for (const card of promosFor(kind, id, lang)) {
            if (!out.some(c => c.scenario === card.scenario && c.id === card.id)) out.push(card);
        }
    }
    return out.slice(0, MAX_CARDS);
}

// The offered battles in the order they were fought (a battle added later
// sits in the scenario's promo after the older ones): by the first day of
// its date (「1920년 2월 25일–3월 2일」; 「8월 말」 counts as the month's end;
// an English date the same: war/words.js dateOf).
const dayOf = WarWords.dayOf;
const foughtOn = (D, id) => dayOf(D.battles[id].date);
const battleIds = D => Object.keys(D.promo.battles).map((id, i) => [foughtOn(D, id), i, id]).sort((a, b) => a[0] - b[0] || a[1] - b[1]).map(x => x[2]);

// A scenario's battles to play one at a time, in the order they were fought.
function battlesOf(scenarioId, lang) {
    const D = scenarioIn(scenarioId, lang);
    return D && D.promo ? battleIds(D).map(id => battleOf(D, id)) : [];
}

// A battle's own page, or null when the scenario offers no such battle.
function battlePage(scenarioId, battleId, lang) {
    const D = scenarioIn(scenarioId, lang);
    if (!D || !D.promo || !Object.hasOwn(D.promo.battles, battleId)) return null;
    return battleOf(D, battleId);
}

function gamePage(scenarioId, lang) {
    const D = scenarioIn(scenarioId, lang);
    return D && D.promo ? wholeOf(D) : null;
}

// The same of a scenario's data in hand (an older version kept by scripts/war-freeze.js).
const pagesOf = D => ({ battles: D.promo ? battleIds(D).map(id => battleOf(D, id)) : [], warPage: D.promo ? wholeOf(D) : null });

// How long a whole war takes to play, in minutes [from, to], counted from the
// scenario itself (the owner, 2026-12-23: the time follows the game's own
// size): two minutes a period and twenty seconds a turn of each battle its
// periods lead to, as the ten-minute band that holds it (30–40, 50–60).
function playMinutes(D) {
    const fought = [...new Set((D.turns || []).map(t => t.battle).filter(Boolean))];
    const turns = fought.reduce((sum, id) => sum + (((D.battles || {})[id] || {}).turnLimit || 0), 0);
    const from = Math.floor(((D.turns || []).length * 2 + turns / 3) / 10) * 10;
    return [from, from + 10];
}

module.exports = { playMinutes, dayOf, pagesOf, promosFor, promosForAll, gamesOf, battlesOf, battlePage, gamePage, buildIndex, MAX_CARDS };
