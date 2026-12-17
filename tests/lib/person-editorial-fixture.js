// Only fixture data for isolated tests. Production writers never import this file.
if (process.env.COMMULINGO_ISOLATED_TEST !== '1' || process.env.DB_NAME !== 'commulingo_integrity_test') throw new Error('isolated fixture only');
const store = require('../../data/commulingo/people-admin-store');
const sectionStore = require('../../data/commulingo/people-sections-store');
const source = 'Isolated test fixture, p. 1';
// A new person needs evidence that names them, so the fixture excerpt carries the payload's own name.
function excerptOf(payload) {
    const name = payload.nativeName || payload.cyrillic || payload.name?.en || payload.name?.ko;
    return name ? `${name}, fixture record.` : '';
}
function evidence(payload) {
    const ref = Array.isArray(payload.sources) && payload.sources.length ? payload.sources[0] : source;
    return { evidence: Object.keys(payload).filter(field => ['bio','moment','years','citizenship','nationalOrigin','origin','body'].includes(field))
        .map(field => ({ field, claim: `Fixture ${field}`, source: ref, locator: 'p. 1', excerpt: excerptOf(payload) })), ...payload };
}
// New people need a documented activity; fixtures that do not test activities get a neutral one.
function withActivity(payload) {
    if (payload.activities) return payload;
    const ref = Array.isArray(payload.sources) && payload.sources.length ? payload.sources[0] : source;
    return { ...payload, activities: [{ functionId: 'scholarship', affiliationId: null, affiliationStatus: 'unresolved', relation: 'unresolved', primary: true,
        startYear: 1900, evidence: [{ source: ref, locator: 'p. 1', claim: 'Fixture activity', excerpt: 'Fixture activity.' }] }] };
}
// Every card needs its name in its own script; fixtures are French-style Latin names.
function withNativeName(payload) {
    if (payload.cyrillic || payload.nativeName || !payload.name) return payload;
    return { ...payload, cyrillic: payload.name.en || payload.name.ko };
}
const admin = {
    ...store,
    createPersonAdmin: (payload, options) => store.createPersonAdmin(evidence(withActivity(withNativeName(payload))), { sources: [source], requireRevision: false, ...options }),
    updatePersonAdmin: (id, payload, options) => store.updatePersonAdmin(id, evidence(payload), { sources: [source], requireRevision: false, ...options }),
    deletePersonAdmin: (id, options) => store.deletePersonAdmin(id, { reviewed: true, requireRevision: false, ...options }),
};
const sections = {
    ...sectionStore,
    upsertPersonSectionAdmin: (id, slug, payload, options) => sectionStore.upsertPersonSectionAdmin(id, slug, evidence(payload), { sources: [source], requireRevision: false, ...options }),
    deletePersonSectionAdmin: (id, slug, options) => sectionStore.deletePersonSectionAdmin(id, slug, { reviewed: true, requireRevision: false, ...options }),
};
module.exports = { admin, sections };
