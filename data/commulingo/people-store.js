const { personNames } = require('./person-name');
const { periodFromRow, formatBoth, PERIOD_COLUMNS } = require('./career-period');
const path = require('path');
const { readSnapshot } = require('./read-snapshot');
const { personLinksOf, termLinksOf, eventLinksOf } = require('./page-person-links');
const { createDictionarySnapshotStore } = require('./snapshot-store');

// The people dictionary is served from a pre-normalized in-memory copy (no
// per-request DB round-trip or re-normalization). The DB is only touched to
// (re)build that copy: on a background timer every REFRESH_MS, or synchronously
// the first time when no snapshot exists yet. The on-disk snapshot in the
// bind-mounted data dir gives instant warm starts and keeps pages up when the
// local leninbot-pg container is down or restarting. Refreshes that fetch
// identical data keep the previous object (so downstream memoization in
// linkify.js stays valid) and skip the disk write.

function t(ko, en) {
    return { ko: ko || '', en: en || '' };
}

function addLocalizedList(map, personId, lang, value) {
    if (!map[personId]) map[personId] = { ko: [], en: [] };
    map[personId][lang].push(value);
}

function addListItem(map, personId, value) {
    if (!map[personId]) map[personId] = [];
    map[personId].push(value);
}

function latestTimestamp(...values) {
    let latest = 0;
    values.flat().forEach(value => {
        const time = value ? new Date(value).getTime() : NaN;
        if (Number.isFinite(time) && time > latest) latest = time;
    });
    return latest ? new Date(latest).toISOString() : null;
}

async function fetchRows() {
    const [
        groups,
        people,
        patronymics,
        aliases,
        scenes,
        careers,
        offices,
        officeRows,
        sections,
        redirects,
        collections,
        collectionMembers,
        media,
    ] = await readSnapshot(client => Promise.all([
        client.query(
            `SELECT id, shelf, range_label, title_ko, title_en, blurb_ko, blurb_en, updated_at
             FROM commulingo_people_groups
             ORDER BY sort_order, id`
        ),
        client.query(
            `SELECT id, group_id, initial, cyrillic, years_label,
                    given_name_ko, given_name_en, family_name_ko, family_name_en,
                    name_qualifier_ko, name_qualifier_en,
                    epithet_ko, epithet_en, moment_ko, moment_en, bio_ko, bio_en,
                    fate_kind, fate_label_ko, fate_label_en,
                    citizenship_code, citizenship_label_ko, citizenship_label_en,
                    origin_code, origin_label_ko, origin_label_en, updated_at,
                    to_jsonb(commulingo_people)->'link_expressions' AS link_expressions,
                    COALESCE(to_jsonb(commulingo_people)->'no_auto_link', '[]'::jsonb) AS no_auto_link,
                    to_jsonb(commulingo_people)->'person_links' AS person_links,
                    to_jsonb(commulingo_people)->'term_links' AS term_links,
                    to_jsonb(commulingo_people)->'event_links' AS event_links,
                    to_jsonb(commulingo_people)->'birth_date' AS birth_date,
                    to_jsonb(commulingo_people)->'death_date' AS death_date,
                    COALESCE(to_jsonb(commulingo_people)->'activities', '[]'::jsonb) AS activities
             FROM commulingo_people
             ORDER BY sort_order, id`
        ),
        client.query(
            `SELECT person_id, patronymic_ko, patronymic_en, cyrillic_patronymic, updated_at
             FROM commulingo_person_patronymics`
        ),
        client.query(
            `SELECT person_id, lang, alias
             FROM commulingo_person_aliases
             ORDER BY person_id, lang, sort_order, alias`
        ),
        client.query(
            `SELECT person_id, collection_id, episode_id
             FROM commulingo_person_scenes
             ORDER BY person_id, sort_order, collection_id, episode_id`
        ),
        client.query(
            `SELECT person_id, ${PERIOD_COLUMNS.join(', ')}, role_ko, role_en, updated_at
             FROM commulingo_person_career_entries
             ORDER BY person_id,
                      COALESCE(start_year, end_year), COALESCE(start_month, 0), COALESCE(start_day, 0),
                      CASE WHEN ongoing THEN 9999 ELSE COALESCE(end_year, start_year) END,
                      COALESCE(end_month, 0), COALESCE(end_day, 0), sort_order, id`
        ),
        client.query(
            `SELECT id, section, country, range_label, title_ko, title_en, blurb_ko, blurb_en, icon, lineage, tracks, track_display, term_ids, updated_at
             FROM commulingo_offices
             ORDER BY sort_order, id`
        ),
        client.query(
            `SELECT office_id, track_id, seat, ${PERIOD_COLUMNS.join(', ')}, body_ko, body_en, person_id,
                    name_ko, name_en, note_ko, note_en, updated_at
             FROM commulingo_office_rows
             ORDER BY office_id, sort_order, id`
        ),
        client.query(
            `SELECT person_id, slug, sort_order, heading_ko, heading_en, body_ko, body_en, sources, updated_at
             FROM commulingo_person_sections
             ORDER BY person_id, sort_order, id`
        ),
        client.query(
            `SELECT entity_type, from_id, to_id
             FROM commulingo_id_redirects
             ORDER BY entity_type, from_id`
        ),
        client.query(
            `SELECT id, icon, title_ko, title_en, intro_ko, intro_en, term_ids, updated_at
             FROM commulingo_person_collections
             ORDER BY sort_order, id`
        ),
        client.query(
            `SELECT collection_id, person_id, updated_at
             FROM commulingo_person_collection_members
             ORDER BY collection_id, person_id`
        ),
        // Pictures put on the page (migration 399), in page order.
        client.query(
            `SELECT u.entity_id, m.id, m.file, m.width, m.height, m.caption_ko, m.caption_en, m.credit, m.source_url, m.license
             FROM commulingo_media_uses u
             JOIN commulingo_media m ON m.id = u.media_id
             WHERE u.entity_type = 'person'
             ORDER BY u.entity_id, u.sort_order, m.id`
        ),
    ]));

    return {
        groups: groups.rows,
        people: people.rows,
        patronymics: patronymics.rows,
        aliases: aliases.rows,
        scenes: scenes.rows,
        careers: careers.rows,
        offices: offices.rows,
        officeRows: officeRows.rows,
        sections: sections.rows,
        redirects: redirects.rows,
        collections: collections.rows,
        collectionMembers: collectionMembers.rows,
        media: media.rows,
    };
}

// Retired ids -> the id serving them now, as { entity_type: { from: to } }.
// Chains are flattened here (A merged into B, B later merged into C, so A must
// land on C in one hop) and a cycle just drops the entry rather than looping a
// request forever.
function rowsToRedirects(rows) {
    const direct = {};
    (rows || []).forEach(row => {
        if (!row.entity_type || !row.from_id || !row.to_id) return;
        if (!direct[row.entity_type]) direct[row.entity_type] = {};
        direct[row.entity_type][row.from_id] = row.to_id;
    });

    const resolved = {};
    Object.entries(direct).forEach(([type, map]) => {
        resolved[type] = {};
        Object.keys(map).forEach(from => {
            const seen = new Set([from]);
            let to = map[from];
            while (map[to] && !seen.has(to)) {
                seen.add(to);
                to = map[to];
            }
            if (map[to] && seen.has(map[to])) {
                console.error(`[commulingo redirects] cycle at ${type}:${from}, entry dropped`);
                return;
            }
            resolved[type][from] = to;
        });
    });
    return resolved;
}

function rowsToPeopleData(rows) {
    const personUpdatedAt = {};
    const markPersonUpdated = (personId, value) => {
        if (!personId || !value) return;
        personUpdatedAt[personId] = latestTimestamp(personUpdatedAt[personId], value);
    };
    rows.people.forEach(row => markPersonUpdated(row.id, row.updated_at));

    const aliasesByPerson = {};
    rows.aliases.forEach(row => addLocalizedList(aliasesByPerson, row.person_id, row.lang, row.alias));

    const scenesByPerson = {};
    rows.scenes.forEach(row => {
        addListItem(scenesByPerson, row.person_id, [row.collection_id, row.episode_id]);
    });

    const careers = {};
    rows.careers.forEach(row => {
        markPersonUpdated(row.person_id, row.updated_at);
        const period = periodFromRow(row);
        addListItem(careers, row.person_id, {
            period,
            y: formatBoth(period),
            r: t(row.role_ko, row.role_en),
        });
    });

    const patronymics = {};
    const cyrillicPatronymics = {};
    rows.patronymics.forEach(row => {
        markPersonUpdated(row.person_id, row.updated_at);
        if (row.patronymic_ko || row.patronymic_en) {
            patronymics[row.person_id] = t(row.patronymic_ko, row.patronymic_en);
        }
        if (row.cyrillic_patronymic) {
            cyrillicPatronymics[row.person_id] = row.cyrillic_patronymic;
        }
    });

    const officeRowsByOffice = {};
    rows.officeRows.forEach(row => {
        const period = periodFromRow(row);
        addListItem(officeRowsByOffice, row.office_id, {
            trackId: row.track_id || '',
            seat: row.seat || '',
            period,
            years: formatBoth(period),
            body: t(row.body_ko, row.body_en),
            personId: row.person_id || '',
            name: t(row.name_ko, row.name_en),
            note: t(row.note_ko, row.note_en),
            updatedAt: latestTimestamp(row.updated_at),
        });
    });

    // Full detail-page sections, snapshotted so /commulingo/people/<id> renders
    // them locally instead of a per-request DB query. sectionCounts (used for the
    // card's hasDetail flag) is derived from the same rows.
    const sectionsByPerson = {};
    const sectionCounts = {};
    rows.sections.forEach(row => {
        markPersonUpdated(row.person_id, row.updated_at);
        addListItem(sectionsByPerson, row.person_id, {
            slug: row.slug || '',
            sortOrder: row.sort_order || 0,
            heading: t(row.heading_ko, row.heading_en),
            body: t(row.body_ko, row.body_en),
            sources: Array.isArray(row.sources) ? row.sources : [],
        });
        sectionCounts[row.person_id] = (sectionCounts[row.person_id] || 0) + 1;
    });

    // Curated lists for political positions (migration 213); a person may be in several.
    const collectionMembers = {};
    (rows.collectionMembers || []).forEach(row => {
        markPersonUpdated(row.person_id, row.updated_at);
        addListItem(collectionMembers, row.collection_id, row.person_id);
    });
    const collections = (rows.collections || []).map(row => ({
        id: row.id,
        icon: row.icon || '',
        title: t(row.title_ko, row.title_en),
        intro: t(row.intro_ko, row.intro_en),
        termIds: row.term_ids || [],
        personIds: collectionMembers[row.id] || [],
        updatedAt: latestTimestamp(row.updated_at),
    }));

    return {
        groups: rows.groups.map(row => ({
            id: row.id,
            shelf: row.shelf || 'soviet',
            range: row.range_label || '',
            title: t(row.title_ko, row.title_en),
            blurb: t(row.blurb_ko, row.blurb_en),
            updatedAt: latestTimestamp(row.updated_at),
        })),
        offices: rows.offices.map(row => ({
            id: row.id,
            section: row.section || 'state',
            country: row.country || 'soviet',
            range: row.range_label || '',
            title: t(row.title_ko, row.title_en),
            blurb: t(row.blurb_ko, row.blurb_en),
            icon: row.icon || '',
            lineage: Array.isArray(row.lineage) ? row.lineage : [],
            tracks: Array.isArray(row.tracks) ? row.tracks : [],
            trackDisplay: row.track_display || 'auto',
            termIds: Array.isArray(row.term_ids) ? row.term_ids : [],
            rows: officeRowsByOffice[row.id] || [],
            updatedAt: latestTimestamp(
                row.updated_at,
                ...(officeRowsByOffice[row.id] || []).map(item => item.updatedAt),
            ),
        })),
        people: rows.people.map(row => ({
            id: row.id,
            group: row.group_id,
            activities: row.activities || [],
            initial: row.initial || '',
            cyrillic: row.cyrillic || '',
            name: personNames(row),
            givenName: t(row.given_name_ko, row.given_name_en),
            familyName: t(row.family_name_ko, row.family_name_en),
            qualifier: t(row.name_qualifier_ko, row.name_qualifier_en),
            years: row.years_label || '',
            lifeDates: { birth: row.birth_date || null, death: row.death_date || null },
            epithet: t(row.epithet_ko, row.epithet_en),
            moment: t(row.moment_ko, row.moment_en),
            bio: t(row.bio_ko, row.bio_en),
            fate: {
                kind: row.fate_kind || '',
                label: t(row.fate_label_ko, row.fate_label_en),
            },
            citizenship: {
                code: row.citizenship_code || '',
                label: t(row.citizenship_label_ko, row.citizenship_label_en),
            },
            origin: {
                code: row.origin_code || '',
                label: t(row.origin_label_ko, row.origin_label_en),
            },
            linkExpressions: row.link_expressions || [],
            // Strings this page's prose does not auto-link (migration 356).
            noAutoLink: Array.isArray(row.no_auto_link) ? row.no_auto_link : [],
            // Names this page's prose links to one person card (migration 379).
            personLinks: personLinksOf(row.person_links),
            // Words this page's prose links to one glossary entry (migration 392).
            termLinks: termLinksOf(row.term_links),
            // Names this page's prose links to one event (migration 394).
            eventLinks: eventLinksOf(row.event_links),
            aliases: aliasesByPerson[row.id] || { ko: [], en: [] },
            scenes: scenesByPerson[row.id] || [],
            updatedAt: personUpdatedAt[row.id] || latestTimestamp(row.updated_at),
        })),
        careers,
        patronymics,
        cyrillicPatronymics,
        sectionCounts,
        sections: sectionsByPerson,
        redirects: rowsToRedirects(rows.redirects),
        collections,
        // Pictures of person pages (media.js), rows carrying entity_id.
        media: rows.media || [],
    };
}

// The tables this store is built from (the refresh gate; link-review-service.js
// fingerprints them for the corpus revision).
const SIGNATURE_TABLES = ['commulingo_id_redirects', 'commulingo_media', 'commulingo_media_uses', 'commulingo_office_rows', 'commulingo_offices', 'commulingo_people', 'commulingo_people_groups', 'commulingo_person_aliases', 'commulingo_person_collection_members', 'commulingo_person_collections', 'commulingo_person_career_entries', 'commulingo_person_patronymics', 'commulingo_person_scenes', 'commulingo_person_sections'];
const store = createDictionarySnapshotStore({
    label: 'commulingo people',
    refreshMs: Number.parseInt(process.env.COMMULINGO_PEOPLE_REFRESH_MS || '60000', 10),
    snapshotPath: process.env.COMMULINGO_PEOPLE_SNAPSHOT
        || path.join(__dirname, 'people-snapshot.json'),
    fetchData: async () => rowsToPeopleData(await fetchRows()),
    signatureTables: SIGNATURE_TABLES,
    isEmpty: data => !data.people.length,
    emptyErrorMessage: 'commulingo_people has no rows',
    emptyErrorCode: 'COMMULINGO_PEOPLE_EMPTY',
    validateSnapshot: data => Boolean(data) && Array.isArray(data.people) && data.people.length > 0,
    emptyFallback: { groups: [], people: [] },
});

// Primary loader. Serves the local snapshot (memory → disk); the DB is hit only
// when no snapshot exists yet, or explicitly via options.fresh. Returns
// { data, source } where source is 'db' | 'snapshot' | 'empty'.
function loadCommuLingoPeople(options = {}) {
    return store.load(options);
}

// Rebuild the snapshot from the DB now (used by scripts/deploy and by the admin
// store after an edit so operator changes surface without waiting for the timer).
async function snapshotCommuLingoPeople() {
    const data = await store.refresh();
    return { path: store.snapshotPath, people: data.people.length };
}

function clearCommuLingoPeopleCache() {
    // Frontend admin edits call this; rebuild promptly so the change shows.
    store.refresh().catch(err =>
        console.error('[commulingo people] refresh after edit failed:', err.message));
}

// Where a retired id should send the request, or '' if it is simply unknown.
// Takes the loaded data object so callers read the same snapshot they rendered
// from — and tolerates a snapshot file written before redirects existed.
function redirectTarget(data, entityType, id) {
    if (!data || !id) return '';
    const map = (data.redirects || {})[entityType];
    // Own keys only: a URL id like `constructor` must not find Object's.
    return (map && Object.hasOwn(map, id) && typeof map[id] === 'string' && map[id]) || '';
}

module.exports = {
    signatureTables: SIGNATURE_TABLES,
    loadCommuLingoPeople,
    snapshotCommuLingoPeople,
    clearCommuLingoPeopleCache,
    redirectTarget,
    SNAPSHOT_PATH: store.snapshotPath,
};
