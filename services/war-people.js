// The people a war game names, as CommuLingo's people dictionary has them.
//
// missingPeople: the ones who have no card on the site: the screen writes
// their names without a link (war/ui/game.js person; the owner, 2026-12-05:
// a name pressed and nothing came).
//
// peopleNames / namesScript: the names of the ones who have a card, in the
// dictionary's spelling (the owner, 2026-12-12: a person the dictionary has
// is named as the dictionary names them, so a spelling is fixed once and an
// English screen takes the dictionary's English name). A scenario names its
// people by id (scenarios/<id>.js nameOf); the page loads their names from
// /games/war-names/<id>.js (routes/redirects.js) before the scenario's
// script. The route lives outside the kept versions (scripts/war-freeze.js),
// so they read today's names too.
//
// A scenario's portraits are keyed by the people it names. The answer is
// the last one known: asked on a page's render, looked up again behind it
// when it is older than a few minutes; `ready` waits for the first look-up.
'use strict';

const crypto = require('crypto');
const { loadStandardizedPeople } = require('../data/commulingo/people-view');
const { redirectTarget } = require('../data/commulingo/people-store');

const AGE_MS = 5 * 60 * 1000;
// Everyone a scenario names: its portraits, the people its links open (/commulingo/people/<id>) and the ones it names by id.
const named = new WeakMap();
function namedIn(scenario) {
    if (named.has(scenario)) return named.get(scenario);
    const ids = new Set(Object.keys(scenario.portraits || {}));
    (function walk(v) {
        // (A name the scenario asks for by id stands on the server as ⟨id⟩: scenarios/<id>.js nameOf.)
        if (typeof v === 'string') { const m = /^\/commulingo\/people\/([a-z0-9-]+)$|^⟨([a-z0-9-]+)⟩$/.exec(v); if (m) ids.add(m[1] || m[2]); }
        else if (Array.isArray(v)) v.forEach(walk);
        else if (v && typeof v === 'object') Object.values(v).forEach(walk);
    })(scenario);
    named.set(scenario, [...ids]);
    return named.get(scenario);
}
const known = new Map();   // `${lang}:${scenario id}` → { at, ids, names, script, busy, first }

// lang: the language the names are in ('en': the dictionary's English names, for the English screen).
function entryOf(id, scenario, lang = 'ko') {
    const language = lang === 'en' ? 'en' : 'ko';
    const key = `${language}:${id}`;
    const entry = known.get(key) || { at: 0, ids: [], names: {}, script: null, busy: false, first: null };
    known.set(key, entry);
    if (!entry.busy && Date.now() - entry.at > AGE_MS) {
        entry.busy = true;
        const look = loadStandardizedPeople(language)
            .then(({ loaded, standardized }) => {
                const ids = Object.keys(scenario.portraits || {});
                entry.ids = ids.filter(p => !standardized.peopleById[p] && !redirectTarget(loaded.data, 'person', p));
                const names = {};
                for (const p of namedIn(scenario)) {
                    const person = standardized.peopleById[p];
                    // The name without the patronymic and qualifier (레프 트로츠키), as lists and links name people.
                    const name = person && ((person.names && person.names.short) || person.displayName);
                    if (name) names[p] = name;
                }
                if (JSON.stringify(names) !== JSON.stringify(entry.names) || !entry.script) {
                    entry.names = names;
                    // </script> cannot close the tag from inside a name; U+2028/9 end a line in old engines.
                    const body = JSON.stringify(names).replace(/</g, '\\u003c').replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029');
                    entry.script = {
                        // The language is part of the version: the page's script is asked for by it (routes/redirects.js).
                        version: crypto.createHash('sha1').update(`${language}:${body}`).digest('hex').slice(0, 12),
                        script: `(window.WarPeopleNames=window.WarPeopleNames||{})[${JSON.stringify(id)}]=${body};\n`,
                    };
                }
                entry.at = Date.now();
            })
            .catch(() => { /* the last answer stands */ })
            .finally(() => { entry.busy = false; });
        if (!entry.first) entry.first = look;
    }
    return entry;
}

const missingPeople = (id, scenario, lang) => entryOf(id, scenario, lang).ids;
// person id → the dictionary's name, for the ones the scenario names who have a card.
const peopleNames = (id, scenario, lang) => entryOf(id, scenario, lang).names;
// The names as a page's script ({ version, script }), or null before the first look-up ends.
const namesScript = (id, scenario, lang) => entryOf(id, scenario, lang).script;
// Resolves when the first look-up has ended (at once after it).
const ready = (id, scenario, lang) => entryOf(id, scenario, lang).first || Promise.resolve();

module.exports = { missingPeople, peopleNames, namesScript, ready };
