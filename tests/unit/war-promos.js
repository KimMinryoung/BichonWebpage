#!/usr/bin/env node
// The war games offered outside themselves (services/war-promos.js): every
// battle a promo names exists and has a picture and a share image on disk,
// the CommuLingo cards come at most two to a page and only in Korean, and
// a battle's own page is found only for the battles offered.
// @group game
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { SCENARIOS } = require('../../services/war-map');
const P = require('../../services/war-promos');

const ROOT = path.join(__dirname, '..', '..');
const onDisk = src => fs.existsSync(path.join(ROOT, 'public', src.replace(/^\//, '')));

const promoted = Object.values(SCENARIOS).filter(D => D.promo);
assert.ok(promoted.some(D => D.id === 'civil-war'), 'the civil war offers itself');

for (const D of promoted) {
    assert.ok(D.promo.pitch && D.pictures[D.promo.picture], `${D.id}: the whole war's pitch and picture`);
    assert.ok(onDisk(P.gamePage(D.id).image), `${D.id}: og-game.jpg (scripts/war-og-images.py)`);
    for (const [id, promo] of Object.entries(D.promo.battles)) {
        assert.ok(D.battles[id], `${D.id}: the promo's battle ${id} exists`);
        assert.ok(promo.pitch, `${D.id}/${id}: a pitch`);
        assert.ok(D.pictures[promo.picture], `${D.id}/${id}: picture ${promo.picture} is one of the scenario's`);
        const page = P.battlePage(D.id, id);
        assert.equal(page.url, `/games/${D.id}/battle/${id}/`);
        assert.ok(onDisk(page.picture.src), `${D.id}/${id}: ${page.picture.src}`);
        assert.ok(onDisk(page.image), `${D.id}/${id}: ${page.image} (scripts/war-og-images.py)`);
        for (const key of Object.keys(promo)) assert.ok(['pitch', 'picture', 'terms', 'events'].includes(key), `${D.id}/${id}: unknown promo key ${key}`);
    }
    // Every offered battle, in the order they were fought (not the promo's).
    const offered = P.battlesOf(D.id);
    assert.deepEqual(offered.map(b => b.id).sort(), Object.keys(D.promo.battles).sort(), 'every battle of the promo, once');
    const day = b => { const m = /(\d{4})년\s*(\d{1,2})월/.exec(b.date); return Number(m[1]) * 100 + Number(m[2]); };
    for (let i = 1; i < offered.length; i++) assert.ok(day(offered[i - 1]) <= day(offered[i]), `${D.id}: ${offered[i - 1].id} before ${offered[i].id}`);
}

assert.equal(P.battlePage('civil-war', 'no-such-battle'), null);
assert.equal(P.battlePage('civil-war', 'toString'), null, 'only the promo\'s own keys');
assert.equal(P.battlePage('no-such-war', 'kazan'), null);

// The cards: a battle on its term, the whole war on its event, a commander's battles.
const kazan = P.promosFor('terms', 'kazan-operation-1918', 'ko');
assert.equal(kazan.length, 1);
assert.equal(kazan[0].id, 'kazan');
assert.equal(P.promosFor('events', 'civil-war', 'ko')[0].id, null, 'the event names the whole war');
const trotsky = P.promosFor('people', 'trotsky', 'ko');
assert.ok(trotsky.length >= 1 && trotsky.length <= P.MAX_CARDS);
// An English page shows a game's card only while that game is offered in English (data/war/en/public.json).
const { englishOffered } = require('../../services/war-text');
if (englishOffered('civil-war')) assert.ok(P.promosFor('terms', 'kazan-operation-1918', 'en').every(c => /\.en\.jpg$|\.jpg$/.test(c.image)) && P.promosFor('terms', 'kazan-operation-1918', 'en').length > 0, 'the card of a game offered in English');
else assert.deepEqual(P.promosFor('terms', 'kazan-operation-1918', 'en'), [], 'the games are Korean only');
assert.deepEqual(P.promosFor('terms', 'no-such-term', 'ko'), []);
assert.deepEqual(P.promosFor('nonsense', 'x', 'ko'), []);

// A page with two entries: each card once, at most two.
const both = P.promosForAll([['terms', 'kazan-operation-1918'], ['terms', 'kazan-operation-1918'], ['events', 'civil-war'], ['terms', 'trotsky-train']], 'ko');
assert.equal(both.length, P.MAX_CARDS);
assert.equal(new Set(both.map(c => c.id)).size, both.length);

// The index from a scenario of its own: a person on the board finds the battle.
const index = P.buildIndex({
    x: {
        id: 'x', title: 'X', pictureDir: '/x/', pictures: { p: { caption: 'p', w: 1, h: 1 } },
        battles: { b: { title: 'B', date: 'd', turnLimit: 3, units: [{ person: ['이름', 'someone'] }, {}] } },
        promo: { pitch: 'w', picture: 'p', events: ['e'], battles: { b: { pitch: 'b', picture: 'p', terms: ['t'] } } },
    },
});
assert.equal(index.people.get('someone')[0].id, 'b');
// A person's page: each game with its face and battles; one only in the seasons gets the whole war.
const zhukov = P.gamesOf('zhukov', 'ko');
assert.ok(zhukov.length === 1 && zhukov[0].scenario === 'great-patriotic-war' && /<svg/.test(zhukov[0].face));
assert.ok(zhukov[0].cards.length >= 2 && zhukov[0].cards.every(c => c.id), 'his battles');
const lenin = P.gamesOf('lenin', 'ko').filter(g => !g.cards[0].mini);   // the small games come after (below)
assert.ok(lenin.length === 1 && lenin[0].cards.length === 1 && lenin[0].cards[0].id === null, 'only in the seasons: the whole war');
assert.ok(P.gamesOf('alexander-gorovets', 'ko')[0].cards.some(c => c.id === 'kursk'), 'an ace is in his battle');
if (englishOffered('great-patriotic-war')) assert.ok(P.gamesOf('zhukov', 'en').length > 0, 'the games offered in English');
else assert.deepEqual(P.gamesOf('zhukov', 'en'), [], 'the games are Korean only');
assert.equal(index.terms.get('t')[0].turns, 3);
assert.equal(index.events.get('e')[0].id, null);

console.log(`war promos: ${promoted.length} scenario(s), ${promoted.reduce((n, D) => n + Object.keys(D.promo.battles).length, 0)} battles offered`);

// The small games (services/minigame-promos.js): a card on each term and person
// they name, with the game list's words and a picture on disk, in both languages.
const Mini = require('../../services/minigame-promos');
for (const g of Mini.GAMES) {
    for (const lang of ['ko', 'en']) {
        for (const id of g.terms) {
            const card = P.promosForAll([['terms', id]], lang).find(c => c.mini && c.scenario === g.id);
            assert.ok(card, `${g.id}: a card on the term ${id} (${lang})`);
            assert.ok(card.title && card.kicker && card.pitch && !/games\.page/.test(card.title + card.kicker + card.pitch), `${g.id}: the card's words (${lang})`);
            assert.ok(onDisk(card.picture.src), card.picture.src);
            assert.equal(card.url, `/games/${g.id}/`);
        }
        for (const id of g.people) assert.ok(P.gamesOf(id, lang).some(x => x.scenario === g.id && x.cards.length === 1), `${g.id}: on the person ${id} (${lang})`);
    }
}
assert.deepEqual(Mini.cardsFor('terms', 'no-such-term', 'ko'), []);
