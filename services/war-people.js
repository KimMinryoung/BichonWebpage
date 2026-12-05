// The people a war game names who have no card on the site (CommuLingo's
// people): the screen writes their names without a link (war/ui/game.js
// person; the owner, 2026-12-05: a name pressed and nothing came). A
// scenario's portraits are keyed by the people it names. The answer is the
// last one known: asked on a page's render, looked up again behind it when
// it is older than a few minutes (empty until the first look-up ends).
'use strict';

const { loadStandardizedPeople } = require('../data/commulingo/people-view');
const { redirectTarget } = require('../data/commulingo/people-store');

const AGE_MS = 5 * 60 * 1000;
const known = new Map();   // scenario id → { at, ids, busy }

function missingPeople(id, scenario) {
    const entry = known.get(id) || { at: 0, ids: [], busy: false };
    known.set(id, entry);
    if (!entry.busy && Date.now() - entry.at > AGE_MS) {
        entry.busy = true;
        loadStandardizedPeople('ko')
            .then(({ loaded, standardized }) => {
                entry.ids = Object.keys(scenario.portraits || {}).filter(p => !standardized.peopleById[p] && !redirectTarget(loaded.data, 'person', p));
                entry.at = Date.now();
            })
            .catch(() => { /* the last answer stands */ })
            .finally(() => { entry.busy = false; });
    }
    return entry.ids;
}

module.exports = { missingPeople };
