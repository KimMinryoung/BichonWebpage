const fs = require('fs');
const path = require('path');
const { readSnapshot } = require('./read-snapshot');
const { personLinksOf, termLinksOf, eventLinksOf } = require('./page-person-links');
const { createDictionarySnapshotStore } = require('./snapshot-store');
const { personLabels, nameColumns } = require('./person-name');
const { periodFromRow, formatPeriod } = require('./career-period');

// History events are served from an in-memory copy, mirroring people-store:
// the hot path never awaits the DB. Serving (snapshot, background refresh,
// reference-stable unchanged refreshes) comes from the shared snapshot-store
// scaffold.
//
// (The serve-stale design predates the DB migration to the local leninbot-pg
// container — it was built when a cache miss paid a ~2.5s Supabase round trip.
// Local queries cost ~1ms, but keeping the hot path DB-free is still the
// simplest way to make person pages immune to DB restarts.)
//
// A row with no summary is a hand-seeded skeleton the events lane has not
// written yet (its workflow: a human inserts id/title/period, the lane's
// skeleton pass fills the card). It is a draft, not a page — the WHERE below
// keeps it out of the index, the detail route and person pages until the card
// exists.

function t(ko, en) {
    return { ko: ko || '', en: en || '' };
}

async function fetchEvents() {
    const [events, people, media] = await readSnapshot(client => Promise.all([
        client.query(
            `SELECT id, start_year, start_month, start_day, end_year, end_month, end_day,
                    title_ko, title_en, question_ko, question_en, blurb_ko, blurb_en,
                    summary_ko, summary_en, body_ko, body_en, outcome_ko, outcome_en,
                    timeline, sources, locations, no_auto_link, updated_at,
                    to_jsonb(commulingo_history_events)->'countries' AS countries,
                    to_jsonb(commulingo_history_events)->'relations' AS relations,
                    to_jsonb(commulingo_history_events)->'link_expressions' AS link_expressions,
                    to_jsonb(commulingo_history_events)->'sides' AS sides,
                    to_jsonb(commulingo_history_events)->'term_links' AS term_links,
                    to_jsonb(commulingo_history_events)->'person_links' AS person_links,
                    to_jsonb(commulingo_history_events)->'event_links' AS event_links
             FROM commulingo_history_events
             WHERE COALESCE(summary_ko, '') <> ''
             ORDER BY id`
        ),
        client.query(
            `SELECT ep.event_id, ep.person_id, ep.relation_kind, ep.relation_ko, ep.relation_en, ep.note_ko, ep.note_en,
                    to_jsonb(ep)->>'side' AS side,
                    ${nameColumns('p')}, p.cyrillic, p.years_label
             FROM commulingo_history_event_people ep
             JOIN commulingo_people p ON p.id = ep.person_id
             ORDER BY ep.event_id, ep.sort_order, ep.person_id`
        ),
        // Pictures put on the page (migration 399), in page order.
        client.query(
            `SELECT u.entity_id, m.id, m.file, m.width, m.height, m.caption_ko, m.caption_en, m.credit, m.source_url, m.license
             FROM commulingo_media_uses u
             JOIN commulingo_media m ON m.id = u.media_id
             WHERE u.entity_type = 'event'
             ORDER BY u.entity_id, u.sort_order, m.id`
        ),
    ]));
    const mediaByEvent = {};
    media.rows.forEach(({ entity_id: eventId, ...row }) => { (mediaByEvent[eventId] || (mediaByEvent[eventId] = [])).push(row); });
    const peopleByEvent = {};
    people.rows.forEach(row => {
        if (!peopleByEvent[row.event_id]) peopleByEvent[row.event_id] = [];
        peopleByEvent[row.event_id].push({
            id: row.person_id,
            kind: row.relation_kind || "unclassified",
            // The camp this person acted for, one of the event's sides
            // (migration 193); null for witnesses, historians, no side.
            side: row.side || null,
            name: personLabels(row),
            cyrillic: row.cyrillic || '',
            years: row.years_label || '',
            relation: t(row.relation_ko, row.relation_en),
            note: t(row.note_ko, row.note_en),
        });
    });
    return sortEventsByDate(events.rows.map(row => ({
        id: row.id,
        linkExpressions: row.link_expressions || [],
        // Year/month/day columns (migration 362), formatted the way career
        // periods are; event periods carry no qualifier or label, so the
        // string is the same in both languages.
        period: formatPeriod(periodFromRow(row)),
        // [year, month, day] with 0 for an unknown part, for chronological
        // sorting; null when the event is undated.
        startDate: row.start_year == null ? null : [row.start_year, row.start_month || 0, row.start_day || 0],
        endDate: row.end_year == null ? null : [row.end_year, row.end_month || 0, row.end_day || 0],
        startYear: row.start_year ?? null,
        endYear: row.end_year ?? row.start_year ?? null,
        title: t(row.title_ko, row.title_en),
        question: t(row.question_ko, row.question_en),
        // One-sentence introduction (migration 389); empty until written.
        blurb: t(row.blurb_ko, row.blurb_en),
        summary: t(row.summary_ko, row.summary_en),
        // Markdown, like a glossary term's body. Empty on most events.
        body: t(row.body_ko, row.body_en),
        outcome: t(row.outcome_ko, row.outcome_en),
        timeline: Array.isArray(row.timeline) ? row.timeline : [],
        sources: Array.isArray(row.sources) ? row.sources : [],
        // Map markers (migration 144); snapshots written before it lack the key.
        locations: Array.isArray(row.locations) ? row.locations : [],
        // Direct state/polity parties to the event. This is curated metadata,
        // never inferred from the event's location markers.
        countries: Array.isArray(row.countries) ? row.countries : [],
        // Strings this event's prose refuses to auto-link (migration 154) —
        // words whose dictionary sense is right elsewhere but wrong here
        // (임시정부 on a French event is the GPRF, not the Russian one).
        noAutoLink: Array.isArray(row.no_auto_link) ? row.no_auto_link : [],
        // Words this event's prose links to a glossary entry though the
        // corpus at large leaves them unlinked (migration 366): bare 백군 is
        // the Russian Whites here and the Finnish Whites elsewhere.
        termLinks: termLinksOf(row.term_links),
        // Names this event's prose links to one person card (migration 379).
        personLinks: personLinksOf(row.person_links),
        // Names this event's prose links to another event (migration 394).
        eventLinks: eventLinksOf(row.event_links),
        relations: row.relations && typeof row.relations === 'object' && !Array.isArray(row.relations) ? row.relations : {},
        // Named camps for events with no single focus (migration 193); the
        // page groups people by side, then by relation kind.
        sides: Array.isArray(row.sides) ? row.sides : [],
        people: peopleByEvent[row.id] || [],
        // Pictures shown under the summary (media.js).
        media: mediaByEvent[row.id] || [],
        updatedAt: row.updated_at ? new Date(row.updated_at).toISOString() : null,
    })));
}

// The tables this store is built from (the refresh gate; link-review-service.js
// fingerprints them for the corpus revision).
const SIGNATURE_TABLES = ['commulingo_history_event_people', 'commulingo_history_events', 'commulingo_media', 'commulingo_media_uses', 'commulingo_people'];
const store = createDictionarySnapshotStore({
    label: 'commulingo events',
    refreshMs: Number.parseInt(process.env.COMMULINGO_HISTORY_EVENTS_CACHE_MS || '60000', 10),
    snapshotPath: process.env.COMMULINGO_HISTORY_EVENTS_SNAPSHOT
        || path.join(__dirname, 'history-events-snapshot.json'),
    fetchData: fetchEvents,
    signatureTables: SIGNATURE_TABLES,
    isEmpty: data => !data.length,
    emptyErrorMessage: 'commulingo_history_events has no rows',
    emptyErrorCode: 'COMMULINGO_EVENTS_EMPTY',
    validateSnapshot: data => Array.isArray(data) && data.length > 0,
    emptyFallback: [],
});

// Drafts for the dev preview: with COMMULINGO_PREVIEW_DIR set, the fields of
// <dir>/events/<event id>.json replace the stored ones, so a rewritten body
// can be read on the page before it is written to the database (data
// documents have the same under <dir>/documents, data-documents.js).
// Production never sets the variable. Applied to what the store hands out,
// never to the snapshot it saves (data/ is shared with production).
let previewDrafts = null; // { events, stamp, result }: redone when the snapshot or a draft file changes
function withPreviewDrafts(events) {
    const dir = process.env.COMMULINGO_PREVIEW_DIR;
    if (!dir || !Array.isArray(events)) return events;
    let files = [];
    try {
        const folder = path.join(dir, 'events');
        files = fs.readdirSync(folder).filter(name => name.endsWith('.json'))
            .map(name => ({ id: name.slice(0, -5), file: path.join(folder, name) }));
    } catch (err) {
        return events;
    }
    const stamp = files.map(({ file }) => `${file}:${fs.statSync(file).mtimeMs}`).join('|');
    if (!previewDrafts || previewDrafts.events !== events || previewDrafts.stamp !== stamp) {
        const drafts = new Map();
        files.forEach(({ id, file }) => {
            try {
                drafts.set(id, JSON.parse(fs.readFileSync(file, 'utf8')));
            } catch (err) {
                console.error('commulingo event preview draft:', id, err.message);
            }
        });
        previewDrafts = { events, stamp, result: events.map(event => (drafts.has(event.id) ? { ...event, ...drafts.get(event.id) } : event)) };
    }
    return previewDrafts.result;
}

async function loadCommuLingoHistoryEvents(options = {}) {
    return withPreviewDrafts((await store.load(options)).data);
}

// Events are listed by date everywhere (the dictionary list, prev/next on an
// event page, a person's related events): start, then end, undated last, the
// id breaking ties (rows arrive ordered by id and Array#sort is stable).
// Migration 369 dropped the hand-kept sort_order that used to set the order.
// Snapshots written before startDate existed fall back to the year.
function sortEventsByDate(events) {
    const key = (date, year) => date || (year == null ? null : [year, 0, 0]);
    const compare = (a, b) => {
        if (!a || !b) return (a ? 0 : 1) - (b ? 0 : 1);
        for (let i = 0; i < 3; i++) if (a[i] !== b[i]) return a[i] - b[i];
        return 0;
    };
    return [...events].sort((x, y) => compare(key(x.startDate, x.startYear), key(y.startDate, y.startYear))
        || compare(key(x.endDate, x.endYear), key(y.endDate, y.endYear)));
}

async function loadCommuLingoPersonHistoryEvents(personId, options = {}) {
    const id = typeof personId === 'string' ? personId.trim() : '';
    if (!id) return [];
    const events = await loadCommuLingoHistoryEvents(options);
    return events.flatMap(event => {
        const relation = event.people.find(person => person.id === id);
        return relation ? [{
            id: event.id,
            kind: relation.kind,
            side: relation.side || null,
            period: event.period,
            title: event.title,
            relation: relation.relation,
            note: relation.note,
        }] : [];
    });
}

module.exports = {
    signatureTables: SIGNATURE_TABLES,
    loadCommuLingoHistoryEvents,
    loadCommuLingoPersonHistoryEvents,
    sortEventsByDate,
    SNAPSHOT_PATH: store.snapshotPath,
};
