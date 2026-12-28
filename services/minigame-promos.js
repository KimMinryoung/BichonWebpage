// The small games (/games/armored-train/, /games/underground-press/) offered
// on the CommuLingo pages of what they play: a card on the terms named here
// and on the page of each person who speaks in the game. The card's words
// are the game list's own (data/war/pages.json games.page.<words>.*), its
// picture the list's. services/war-promos.js adds these to the war games' cards.
const warText = require('./war-text');

const GAMES = [
    {
        id: 'armored-train', words: 'train',
        // The film the people, the train and the operation come from, and the weapon itself.
        terms: ['red-square-film-1970', 'armoured-train'],
        people: [],
    },
    {
        id: 'underground-press', words: 'press',
        terms: ['nina-press'],
        // The cast of public/js/underground-press-script.js that the people dictionary holds.
        people: ['leonid-krasin', 'trifon-yenukidze', 'avel-yenukidze', 'prokofy-dzhaparidze', 'lenin', 'nadezhda-krupskaya', 'gorky', 'vera-komissarzhevskaya'],
    },
];

function cardOf(game, lang) {
    const text = warText.of(lang).pageText;
    const title = text(`games.page.${game.words}.a`);
    return {
        mini: true, scenario: game.id, id: null, game: title, title,
        kicker: text(`games.page.${game.words}.p`), pitch: text(`games.page.${game.words}.p#2`),
        picture: { src: `/images/${game.id}/card-v1.webp`, w: 740, h: 320 }, url: `/games/${game.id}/`,
    };
}

// The cards for a term or a person ('terms', 'people'), in the list's order.
function cardsFor(kind, id, lang) {
    return GAMES.filter(g => (g[kind] || []).includes(id)).map(g => cardOf(g, lang));
}

// A person's page (war-promos.js gamesOf's shape): each small game the person speaks in.
function gamesOf(personId, lang) {
    return cardsFor('people', personId, lang).map(card => ({ scenario: card.scenario, game: card.game, url: card.url, face: null, cards: [card] }));
}

module.exports = { GAMES, cardsFor, gamesOf };
