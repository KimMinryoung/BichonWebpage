const path = require('path');
const { readSnapshot } = require('./read-snapshot');
const { personLinksOf, termLinksOf, eventLinksOf } = require('./page-person-links');
const { createDictionarySnapshotStore } = require('./snapshot-store');
const { personLabels, nameColumns } = require('./person-name');
const { periodFromRow, periodOrNull, formatPeriod } = require('./career-period');

// Glossary terms served from an in-memory copy, mirroring people-store: the
// hot path never awaits the DB. Serving (snapshot, background refresh,
// reference-stable unchanged refreshes) comes from the shared snapshot-store
// scaffold.

function t(ko, en) {
    return { ko: ko || '', en: en || '' };
}

// Headwords are compared case-insensitively and without the article the event
// titles carry — the glossary writes 'Great Purge', the history dictionary
// 'The Great Purge', and they are the same name.
function normalizeHeadword(value) {
    return String(value || '').trim().toLowerCase().replace(/^the\s+/, '');
}

function termPeriodText(row) {
    const period = periodOrNull(row);
    const text = lang => (period ? formatPeriod(period, lang) : '');
    return t(text('ko'), text('en'));
}

async function fetchTerms() {
    const [terms, aliases, people, events, relations, works, workPeople, media] = await readSnapshot(client => Promise.all([
        client.query(
            `SELECT id, term_ko, term_en, original, start_year, start_month, start_day, end_year, end_month, end_day, start_qual, end_qual, ongoing, period_label_ko, period_label_en, category, region,
                    blurb_ko, blurb_en, definition_ko, definition_en, body_ko, body_en, sources,
                    parent_id, updated_at, to_jsonb(commulingo_terms)->'link_expressions' AS link_expressions,
                    COALESCE(to_jsonb(commulingo_terms)->'no_auto_link', '[]'::jsonb) AS no_auto_link,
                    to_jsonb(commulingo_terms)->'person_links' AS person_links,
                    to_jsonb(commulingo_terms)->'term_links' AS term_links,
                    to_jsonb(commulingo_terms)->'event_links' AS event_links
             FROM commulingo_terms
             ORDER BY sort_order, id`
        ),
        client.query(
            `SELECT term_id, lang, alias
             FROM commulingo_term_aliases
             ORDER BY term_id, lang, sort_order, alias`
        ),
        client.query(
            `SELECT tp.term_id, tp.person_id, tp.portrayed, ${nameColumns('p')}
             FROM commulingo_term_people tp
             JOIN commulingo_people p ON p.id = tp.person_id
             ORDER BY tp.term_id, tp.sort_order, tp.person_id`
        ),
        client.query(
            `SELECT te.term_id, te.event_id, te.same_subject,
                    e.start_year, e.start_month, e.start_day, e.end_year, e.end_month, e.end_day, e.title_ko, e.title_en
             FROM commulingo_term_events te
             JOIN commulingo_history_events e ON e.id = te.event_id
             ORDER BY te.term_id, te.sort_order, te.event_id`
        ),
        client.query(
            `SELECT term_id, related_id
             FROM commulingo_term_relations
             ORDER BY term_id, sort_order, related_id`
        ),
        // Works (migration 398) and the cards of the people they credit by id.
        client.query('SELECT term_id, kind, creators, parts, links, plot FROM commulingo_works'),
        client.query(
            `SELECT p.id, ${nameColumns('p')}
             FROM commulingo_people p
             WHERE p.id IN (SELECT creator->>'personId' FROM commulingo_works w, jsonb_array_elements(w.creators) creator)`
        ),
        // Pictures put on a glossary page (migration 399), in page order.
        client.query(
            `SELECT u.entity_id, m.id, m.file, m.width, m.height, m.caption_ko, m.caption_en, m.credit, m.source_url, m.license
             FROM commulingo_media_uses u
             JOIN commulingo_media m ON m.id = u.media_id
             WHERE u.entity_type = 'term'
             ORDER BY u.entity_id, u.sort_order, m.id`
        ),
    ]));
    // A credit by id takes the card's name; one whose card is gone is dropped
    // rather than printed as a bare id.
    const workPersonNames = {};
    workPeople.rows.forEach(row => { workPersonNames[row.id] = personLabels(row); });
    const mediaByTerm = {};
    media.rows.forEach(({ entity_id: termId, ...row }) => { (mediaByTerm[termId] || (mediaByTerm[termId] = [])).push(row); });
    const workByTerm = {};
    works.rows.forEach(row => {
        workByTerm[row.term_id] = {
            kind: row.kind,
            creators: (Array.isArray(row.creators) ? row.creators : [])
                .map(creator => (creator.personId ? { ...creator, name: workPersonNames[creator.personId] } : creator))
                .filter(creator => creator.name),
            parts: Array.isArray(row.parts) ? row.parts : [],
            links: Array.isArray(row.links) ? row.links : [],
            plot: Array.isArray(row.plot) ? row.plot : [],
        };
    });
    const aliasesByTerm = {};
    aliases.rows.forEach(row => {
        const entry = aliasesByTerm[row.term_id] || (aliasesByTerm[row.term_id] = { ko: [], en: [] });
        if (entry[row.lang]) entry[row.lang].push(row.alias);
    });
    const peopleByTerm = {};
    people.rows.forEach(row => {
        (peopleByTerm[row.term_id] || (peopleByTerm[row.term_id] = [])).push({
            id: row.person_id,
            name: personLabels(row),
            // The work shows this person (migration 407): the person page
            // lists the work among theirs (term-works.js worksOfPerson).
            ...(row.portrayed ? { portrayed: true } : {}),
        });
    });
    const eventsByTerm = {};
    // The one event that is the same subject as the term rather than merely
    // related to it, which is what puts the two entries behind tabs on one page.
    //
    // Decided by name: the two dictionaries printing the same headword is the
    // statement that they are writing up the same thing, so it does not need a
    // second statement in a flag column. Only an entry already linked to the
    // event is considered, so two pages cannot be joined by a coincidence of
    // wording. same_subject overrides in both directions when the names are
    // wrong about it — TRUE pairs anyway, FALSE never pairs.
    const sameSubjectByTerm = {};
    const headwords = {};
    terms.rows.forEach(row => {
        headwords[row.id] = [row.term_ko, row.term_en].map(normalizeHeadword).filter(Boolean);
    });
    events.rows.forEach(row => {
        const entry = {
            id: row.event_id,
            period: formatPeriod(periodFromRow(row)),
            title: t(row.title_ko, row.title_en),
        };
        (eventsByTerm[row.term_id] || (eventsByTerm[row.term_id] = [])).push(entry);
        if (row.same_subject === false) return;
        const named = (headwords[row.term_id] || []).some(word =>
            word === normalizeHeadword(row.title_ko) || word === normalizeHeadword(row.title_en));
        if (row.same_subject === true || named) sameSubjectByTerm[row.term_id] = entry;
    });
    // Relations are stored one way round and mirrored here, so a single
    // ('nep','nepman') row shows up on both entries.
    const termLabels = {};
    terms.rows.forEach(row => {
        termLabels[row.id] = { id: row.id, term: t(row.term_ko, row.term_en) };
    });
    const relatedByTerm = {};
    const addRelation = (from, to) => {
        const label = termLabels[to];
        if (!label || from === to) return;
        const list = relatedByTerm[from] || (relatedByTerm[from] = []);
        if (!list.some(entry => entry.id === to)) list.push(label);
    };
    relations.rows.forEach(row => {
        addRelation(row.term_id, row.related_id);
        addRelation(row.related_id, row.term_id);
    });

    // parent_id nests one level (예조프시나 under 대숙청). Both directions are
    // resolved here so a page renders from the term alone: the child carries its
    // parent, the parent carries its children in chronological order.
    const childrenByTerm = {};
    terms.rows.forEach(row => {
        if (!row.parent_id || !termLabels[row.parent_id] || row.parent_id === row.id) return;
        (childrenByTerm[row.parent_id] || (childrenByTerm[row.parent_id] = [])).push({
            id: row.id,
            term: t(row.term_ko, row.term_en),
            period: termPeriodText(row),
            startYear: Number.isInteger(row.start_year) ? row.start_year : null,
        });
    });
    Object.values(childrenByTerm).forEach(list => list.sort((a, b) => {
        const ay = a.startYear, by = b.startYear;
        if (ay !== by) return (ay === null) - (by === null) || (ay || 0) - (by || 0);
        return a.id.localeCompare(b.id);
    }));

    return terms.rows.map(row => ({
        id: row.id,
        term: t(row.term_ko, row.term_en),
        original: row.original || '',
        // Period columns (migration 364), formatted per language, with the
        // note that qualifies them ("1917–1921 (전성기)").
        period: termPeriodText(row),
        startYear: Number.isInteger(row.start_year) ? row.start_year : null,
        endYear: Number.isInteger(row.end_year) ? row.end_year : null,
        category: row.category || '',
        region: row.region || '',
        // One-sentence definition (migration 390), then the summary that
        // follows it; whole text: term-blurb.js termDescription. Empty blurb
        // until written.
        blurb: t(row.blurb_ko, row.blurb_en),
        definition: t(row.definition_ko, row.definition_en),
        body: t(row.body_ko, row.body_en),
        sources: Array.isArray(row.sources) ? row.sources : [],
        linkExpressions: row.link_expressions || [],
        // Strings this page's prose does not auto-link (migration 356).
        noAutoLink: Array.isArray(row.no_auto_link) ? row.no_auto_link : [],
        // Names this page's prose links to one person card (migration 379).
        personLinks: personLinksOf(row.person_links),
        // Words this page's prose links to one glossary entry (migration 392).
        termLinks: termLinksOf(row.term_links),
        // Names this page's prose links to one event (migration 394).
        eventLinks: eventLinksOf(row.event_links),
        aliases: aliasesByTerm[row.id] || { ko: [], en: [] },
        people: peopleByTerm[row.id] || [],
        events: eventsByTerm[row.id] || [],
        sameSubjectEvent: sameSubjectByTerm[row.id] || null,
        related: relatedByTerm[row.id] || [],
        updatedAt: row.updated_at ? new Date(row.updated_at).toISOString() : null,
        parent: (row.parent_id && termLabels[row.parent_id] && row.parent_id !== row.id)
            ? termLabels[row.parent_id]
            : null,
        children: childrenByTerm[row.id] || [],
        // The facts of a film, book, play, picture or piece of music (term-works.js).
        work: workByTerm[row.id] || null,
        // Pictures shown on the page (media.js).
        media: mediaByTerm[row.id] || [],
    }));
}

// The tables this store is built from (the refresh gate; link-review-service.js
// fingerprints them for the corpus revision).
const SIGNATURE_TABLES = ['commulingo_history_events', 'commulingo_people', 'commulingo_term_aliases', 'commulingo_term_events', 'commulingo_term_people', 'commulingo_term_relations', 'commulingo_terms', 'commulingo_works', 'commulingo_media', 'commulingo_media_uses'];
const store = createDictionarySnapshotStore({
    label: 'commulingo terms',
    refreshMs: Number.parseInt(process.env.COMMULINGO_TERMS_CACHE_MS || '60000', 10),
    snapshotPath: process.env.COMMULINGO_TERMS_SNAPSHOT
        || path.join(__dirname, 'terms-snapshot.json'),
    fetchData: fetchTerms,
    signatureTables: SIGNATURE_TABLES,
    isEmpty: data => !data.length,
    emptyErrorMessage: 'commulingo_terms has no rows',
    emptyErrorCode: 'COMMULINGO_TERMS_EMPTY',
    validateSnapshot: data => Array.isArray(data) && data.length > 0,
    emptyFallback: [],
});

async function loadCommuLingoTerms(options = {}) {
    return (await store.load(options)).data;
}

module.exports = {
    signatureTables: SIGNATURE_TABLES,
    loadCommuLingoTerms,
    SNAPSHOT_PATH: store.snapshotPath,
};
