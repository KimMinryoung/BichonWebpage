// `read` scope: registry, existence and bulk views for agents and mirrors.
// dataset_rows publishes a fixed list of row sets (columns follow the table) for
// consumers that mirror CommuLingo, such as leninbot's knowledge-graph sync;
// that list is this repository's contract with them.
const { str, int, arr, object } = require('../schema');
const { viewArgs, VIEW_HINT, project } = require('../view');

const { badRequest, notFound, db } = require('../common');

function idList(ids) {
    if (!ids.every(id => typeof id === 'string' && id.length <= 200)) throw badRequest('ids must be strings');
    return [...new Set(ids)];
}

const EXIST_SQL = {
    person: 'SELECT id FROM commulingo_people WHERE id = ANY($1::text[])',
    term: 'SELECT id FROM commulingo_terms WHERE id = ANY($1::text[])',
    event: 'SELECT id FROM commulingo_history_events WHERE id = ANY($1::text[])',
    office: 'SELECT id FROM commulingo_offices WHERE id = ANY($1::text[])',
    office_row: "SELECT id::text AS id FROM commulingo_office_rows WHERE id::text = ANY($1::text[])",
    group: 'SELECT id FROM commulingo_people_groups WHERE id = ANY($1::text[])',
};

const DATASETS = {
    people: 'SELECT * FROM commulingo_people ORDER BY id',
    person_aliases: 'SELECT person_id, lang, alias, sort_order FROM commulingo_person_aliases ORDER BY person_id, sort_order, alias',
    career: 'SELECT * FROM commulingo_person_career_entries ORDER BY id',
    people_groups: 'SELECT * FROM commulingo_people_groups ORDER BY sort_order, id',
    offices: 'SELECT id, sort_order, range_label, title_ko, title_en, blurb_ko, blurb_en FROM commulingo_offices ORDER BY sort_order, id',
    office_rows: 'SELECT * FROM commulingo_office_rows ORDER BY id',
    events: `SELECT id, start_year, start_month, start_day, end_year, end_month, end_day, title_ko, title_en, summary_ko, summary_en, outcome_ko, outcome_en, timeline, locations,
        to_jsonb(e)->'focus' AS focus, to_jsonb(e)->'sides' AS sides, updated_at FROM commulingo_history_events e ORDER BY start_year NULLS LAST, start_month NULLS FIRST, start_day NULLS FIRST, end_year NULLS FIRST, end_month NULLS FIRST, end_day NULLS FIRST, id`,
    event_people: 'SELECT * FROM commulingo_history_event_people ORDER BY event_id, sort_order, person_id',
    terms: `SELECT id, term_ko, term_en, original, start_year, start_month, start_day, end_year, end_month, end_day, start_qual, end_qual, ongoing, period_label_ko, period_label_en, blurb_ko, blurb_en, definition_ko, definition_en, category, region, parent_id, updated_at
        FROM commulingo_terms ORDER BY sort_order, id`,
    term_aliases: 'SELECT term_id, lang, alias, sort_order FROM commulingo_term_aliases ORDER BY term_id, sort_order, alias',
    term_categories: 'SELECT * FROM commulingo_term_categories ORDER BY id',
    term_regions: 'SELECT * FROM commulingo_term_regions ORDER BY id',
    term_relations: 'SELECT term_id, related_id FROM commulingo_term_relations ORDER BY term_id, related_id',
    term_people: 'SELECT term_id, person_id, relation_ko, relation_en, note_ko, note_en, portrayed FROM commulingo_term_people ORDER BY term_id, person_id',
    term_events: 'SELECT term_id, event_id, same_subject FROM commulingo_term_events ORDER BY term_id, event_id',
    id_redirects: 'SELECT entity_type, from_id, to_id FROM commulingo_id_redirects ORDER BY entity_type, from_id',
};

const REVISION_KIND = {
    person: 'person', person_career_entry: 'person', person_section: 'person',
    history_event: 'event', history_event_person: 'event', term: 'term', office: 'office',
};

const tools = [
    {
        name: 'groups_list',
        description: 'People groups (era shelves) with title, range, the blurb that defines membership, and people counts.',
        inputSchema: object({}),
        async handler() {
            const { rows } = await db().query(`SELECT g.id, g.shelf, g.range_label, g.title_ko, g.title_en, g.blurb_ko, g.blurb_en,
                    count(p.id)::int AS people_count
                FROM commulingo_people_groups g LEFT JOIN commulingo_people p ON p.group_id = g.id
                GROUP BY g.id ORDER BY g.sort_order, g.id`);
            return { groups: rows };
        },
    },
    {
        name: 'entries_exist',
        description: 'Which of these ids exist. kind: person, term, event, office, office_row, group. For terms also each '
            + 'existing term\'s parentId and whether it has children.',
        inputSchema: object({
            kind: str('Entry kind', { enum: Object.keys(EXIST_SQL) }),
            ids: arr('Ids to check', 500),
        }, ['kind', 'ids']),
        async handler({ kind, ids }) {
            const wanted = idList(ids);
            const existing = (await db().query(EXIST_SQL[kind], [wanted])).rows.map(r => r.id);
            if (kind !== 'term') return { existing };
            const { rows } = await db().query(`SELECT t.id, t.parent_id, EXISTS (SELECT 1 FROM commulingo_terms c WHERE c.parent_id = t.id) AS has_children
                FROM commulingo_terms t WHERE t.id = ANY($1::text[])`, [wanted]);
            return { existing, terms: rows.map(r => ({ id: r.id, parentId: r.parent_id, hasChildren: r.has_children })) };
        },
    },
    {
        name: 'event_raw',
        description: 'One history event as stored (also unpublished skeletons): card fields, full ko/en bodies, timeline, sources, '
            + 'focus, sides and linked people with relation, note and side. updated_at is what an event edit passes as '
            + 'request.expectedUpdatedAt to refuse overwriting a change made since this read.' + VIEW_HINT,
        inputSchema: object({ id: str('Event id'), ...viewArgs }, ['id']),
        async handler({ id, ...view }) {
            const event = (await db().query(`SELECT id, start_year, start_month, start_day, end_year, end_month, end_day, title_ko, title_en, question_ko, question_en, blurb_ko, blurb_en, summary_ko, summary_en,
                    outcome_ko, outcome_en, body_ko, body_en, timeline, sources, to_jsonb(e)->'focus' AS focus, to_jsonb(e)->'sides' AS sides, updated_at
                FROM commulingo_history_events e WHERE id = $1`, [id])).rows[0];
            if (!event) throw notFound('event', id);
            event.people = (await db().query(`SELECT person_id, sort_order, relation_kind, side, relation_ko, relation_en, note_ko, note_en
                FROM commulingo_history_event_people WHERE event_id = $1 ORDER BY sort_order, person_id`, [id])).rows;
            return { event: project(event, view) };
        },
    },
    {
        name: 'dataset_rows',
        description: `Raw rows of a published dataset, for mirrors (columns follow the table; people rows also carry name_ko/name_en composed from the name parts, without patronymic or qualifier). Datasets: ${Object.keys(DATASETS).join(', ')}.`,
        inputSchema: object({
            dataset: str('Dataset name', { enum: Object.keys(DATASETS) }),
            limit: int('Max rows (default 2000)', 1, 5000, { default: 2000 }),
            offset: int('Rows to skip', 0, 10000000, { default: 0 }),
        }, ['dataset']),
        async handler({ dataset, limit, offset }) {
            const { rows } = await db().query(`SELECT * FROM (${DATASETS[dataset]}) d LIMIT $1 OFFSET $2`, [limit, offset]);
            // The full name is not stored (migration 361); mirrors get it composed
            // by the site's one assembler, under the columns they always read.
            if (dataset === 'people') {
                const { personName } = require('../../data/commulingo/person-name');
                for (const row of rows) Object.assign(row, { name_ko: personName(row, 'ko'), name_en: personName(row, 'en') });
            }
            return { dataset, offset, rows, done: rows.length < limit };
        },
    },
    {
        name: 'changes_since',
        description: 'Ids of people, events, terms and offices changed after an ISO timestamp (updated_at columns and the revision log; '
            + 'office rows count for their office and person, career entries for their person). At most limit ids per kind (default 5000); '
            + 'truncated: true means some kind had more (ids are cut in id order), so call again with a higher limit.',
        inputSchema: object({
            since: str('ISO timestamp', { maxLength: 40 }),
            limit: int('Max ids per kind (default 5000)', 1, 50000, { default: 5000 }),
        }, ['since']),
        async handler({ since, limit = 5000 }) {
            if (Number.isNaN(Date.parse(since))) throw badRequest('since must be an ISO timestamp');
            const changed = { person: new Set(), event: new Set(), term: new Set(), office: new Set() };
            let truncated = false;
            // Each source is capped in SQL (one row past the cap tells that it was cut).
            const add = (kind, rows) => {
                if (rows.length > limit) truncated = true;
                for (const row of rows.slice(0, limit)) if (row.id) changed[kind].add(String(row.id));
            };
            for (const [kind, sql] of [
                ['person', 'SELECT id FROM commulingo_people WHERE updated_at > $1'],
                ['event', 'SELECT id FROM commulingo_history_events WHERE updated_at > $1'],
                ['term', 'SELECT id FROM commulingo_terms WHERE updated_at > $1'],
                ['office', 'SELECT id FROM commulingo_offices WHERE updated_at > $1'],
                ['office', 'SELECT DISTINCT office_id AS id FROM commulingo_office_rows WHERE updated_at > $1'],
                ['person', 'SELECT DISTINCT person_id AS id FROM commulingo_office_rows WHERE updated_at > $1 AND person_id IS NOT NULL'],
                ['person', 'SELECT DISTINCT person_id AS id FROM commulingo_person_career_entries WHERE updated_at > $1'],
            ]) {
                add(kind, (await db().query(`${sql} ORDER BY 1 LIMIT $2`, [since, limit + 1])).rows);
            }
            const revisions = (await db().query(`SELECT DISTINCT entity_type, split_part(entity_id, '/', 1) AS id
                FROM commulingo_people_revisions WHERE created_at > $1 AND entity_type = ANY($2::text[]) ORDER BY 1, 2 LIMIT $3`,
            [since, Object.keys(REVISION_KIND), limit * Object.keys(changed).length + 1])).rows;
            if (revisions.length > limit * Object.keys(changed).length) truncated = true;
            for (const row of revisions) {
                const kind = REVISION_KIND[row.entity_type];
                if (kind && row.id) changed[kind].add(String(row.id));
            }
            for (const kind of Object.keys(changed)) {
                if (changed[kind].size > limit) {
                    truncated = true;
                    changed[kind] = new Set([...changed[kind]].sort().slice(0, limit));
                }
            }
            const latest = (await db().query('SELECT max(created_at) AS at FROM commulingo_people_revisions')).rows[0].at;
            return { ...Object.fromEntries(Object.entries(changed).map(([k, v]) => [k, [...v].sort()])), latestRevisionAt: latest, truncated };
        },
    },
];

module.exports = tools.map(tool => ({ ...tool, scope: 'read' }));
