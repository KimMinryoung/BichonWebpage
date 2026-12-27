// Reference documents, data documents, link reviews and the registries,
// through the stores the CLIs use (scripts/commulingo-docs, scripts/commulingo-data,
// scripts/review-commulingo-links.js, scripts/commulingo-carry-link-reviews.js) and
// data/commulingo/registry-edits.js. Writes default to a dry run that executes
// the whole write and rolls it back.
const { str, int, bool, obj, arr, object } = require('../schema');
const { specPathArg, readSpecFile, readSpecJson } = require('../spec');

const { badRequest, actorOf, changedBy, db } = require('../common');
const { BLURB_GUIDE } = require('../../data/commulingo/event-blurb');
const dryRunArg = bool('Validate and roll back (default true)');
const noteArg = str('Revision note', { maxLength: 500 });

// Learning courses (course/<id> data documents) are written only by the
// clients named in COMMULINGO_MCP_COURSE_WRITERS (default: operator). The
// leninbot worker has edit scope for its own data but no course work.
function assertCourseWriter(key, client) {
    if (!String(key || '').startsWith('course/')) return;
    const writers = String(process.env.COMMULINGO_MCP_COURSE_WRITERS || 'operator').split(',').map(name => name.trim()).filter(Boolean);
    if (!writers.includes(client)) throw badRequest(`client ${client} may not write learning courses (${key})`, 403);
}

// Runs fn(client) in a transaction that commits, or rolls back when dryRun.
function inTransaction(dryRun, fn) {
    return require('../../utils/db-transaction').transaction(fn, { dryRun, pool: db() });
}

// The write is committed by the time a store is reloaded. A reload that fails
// must not turn the saved write into an error (the caller's retry would meet a
// revision conflict); the store catches up at its own next refresh.
async function afterCommit(label, refresh) {
    try {
        await refresh();
    } catch (err) {
        console.error(`[mcp] ${label} reload after a committed write failed:`, err.message);
    }
}

function payload(inline, specPath, what) {
    if ((inline === undefined) === !specPath) throw badRequest(`pass ${what} or specPath, not both`);
    return specPath ? readSpecJson(specPath) : inline;
}

const LOOKUP_SQL = [
    ['person', `SELECT id, 'name' AS via FROM commulingo_people p WHERE NAME_MATCH`],
    ['person', 'SELECT person_id AS id, \'alias:\' || lang AS via FROM commulingo_person_aliases WHERE lower(alias) = lower($1)'],
    ['term', 'SELECT id, \'headword\' AS via FROM commulingo_terms WHERE lower(term_ko) = lower($1) OR lower(term_en) = lower($1) OR lower(original) = lower($1)'],
    ['term', 'SELECT term_id AS id, \'alias:\' || lang AS via FROM commulingo_term_aliases WHERE lower(alias) = lower($1)'],
    ['event', 'SELECT id, \'title\' AS via FROM commulingo_history_events WHERE lower(title_ko) = lower($1) OR lower(title_en) = lower($1)'],
    ['blocklist', 'SELECT kind || \':\' || lang AS id, note AS via FROM commulingo_link_blocklist WHERE lower(phrase) = lower($1)'],
    ['generic_alias', 'SELECT lang AS id, note AS via FROM commulingo_generic_aliases WHERE lower(phrase) = lower($1)'],
];

const REGISTRY_SQL = {
    collections: `SELECT c.id, c.sort_order, c.icon, c.title_ko, c.title_en, c.intro_ko, c.intro_en, c.term_ids,
            count(m.person_id)::int AS members
        FROM commulingo_person_collections c LEFT JOIN commulingo_person_collection_members m ON m.collection_id = c.id
        WHERE ($1 = '' OR c.id ILIKE '%' || $1 || '%' OR c.title_ko ILIKE '%' || $1 || '%' OR c.title_en ILIKE '%' || $1 || '%')
        GROUP BY c.id ORDER BY c.sort_order, c.id`,
    collection_members: `SELECT collection_id, person_id FROM commulingo_person_collection_members
        WHERE ($1 = '' OR collection_id = $1 OR person_id = $1) ORDER BY collection_id, person_id`,
    blocklist: `SELECT kind, lang, phrase, note FROM commulingo_link_blocklist
        WHERE ($1 = '' OR phrase ILIKE '%' || $1 || '%') ORDER BY kind, lang, phrase`,
    generic_aliases: `SELECT lang, phrase, note FROM commulingo_generic_aliases
        WHERE ($1 = '' OR phrase ILIKE '%' || $1 || '%') ORDER BY lang, phrase`,
    event_link_exceptions: `SELECT id, no_auto_link, to_jsonb(e)->'term_links' AS term_links,
            COALESCE(to_jsonb(e)->'person_links', '[]'::jsonb) AS person_links,
            COALESCE(to_jsonb(e)->'event_links', '[]'::jsonb) AS event_links FROM commulingo_history_events e
        WHERE ($1 = '' OR id = $1) AND (no_auto_link <> '[]'::jsonb OR to_jsonb(e)->'term_links' <> '[]'::jsonb
            OR COALESCE(to_jsonb(e)->'person_links', '[]'::jsonb) <> '[]'::jsonb
            OR COALESCE(to_jsonb(e)->'event_links', '[]'::jsonb) <> '[]'::jsonb) ORDER BY id`,
    page_link_exceptions: `SELECT * FROM (SELECT 'term' AS kind, id, no_auto_link, COALESCE(to_jsonb(t)->'person_links', '[]'::jsonb) AS person_links,
                COALESCE(to_jsonb(t)->'term_links', '[]'::jsonb) AS term_links,
                COALESCE(to_jsonb(t)->'event_links', '[]'::jsonb) AS event_links
            FROM commulingo_terms t
        UNION ALL SELECT 'person', id, no_auto_link, COALESCE(to_jsonb(h)->'person_links', '[]'::jsonb),
                COALESCE(to_jsonb(h)->'term_links', '[]'::jsonb),
                COALESCE(to_jsonb(h)->'event_links', '[]'::jsonb) FROM commulingo_people h) p
        WHERE ($1 = '' OR id = $1) AND (no_auto_link <> '[]'::jsonb OR person_links <> '[]'::jsonb OR term_links <> '[]'::jsonb
            OR event_links <> '[]'::jsonb) ORDER BY kind, id`,
};

// Patches read against revision `from` while other writes moved the document
// on (a catalog edited twice in a row, or by two jobs): they go onto the
// current revision when nothing written since touched their paths.
async function rebasePatches(key, row, from, patches) {
    if (from > row.revision) throw badRequest(`${key}: expected revision ${from}, found ${row.revision}`, 409);
    const old = (await db().query('SELECT content::text AS content_text FROM commulingo_data_document_revisions WHERE key = $1 AND revision = $2',
        [key, from])).rows[0];
    if (!old) throw badRequest(`${key}: expected revision ${from}, found ${row.revision}, and revision ${from} is not kept; read the document again`, 409);
    const { changedPaths, patchConflicts } = require('../pointer');
    const changes = changedPaths(JSON.parse(old.content_text), JSON.parse(row.content_text));
    const conflicts = patchConflicts(patches.filter(p => p && typeof p.path === 'string'), changes);
    if (conflicts.length) {
        throw Object.assign(badRequest(`${key}: expected revision ${from}, found ${row.revision}; writes since then changed paths these patches touch: `
            + conflicts.map(c => `${c.patch} (changed ${c.changed || '/'})`).join(', ') + '; read the document again', 409), { currentRevision: row.revision });
    }
    return { from, to: row.revision, changedSince: changes.map(c => c.path).slice(0, 50) };
}

const tools = [
    // ── reads ──────────────────────────────────────────────────────────────
    {
        scope: 'read',
        name: 'aliases_lookup',
        description: 'Who already owns this exact string (case-insensitive): person names and aliases, term headwords/original/aliases, '
            + 'event titles, document titles and aliases, link-blocklist rows and the generic-alias guard list. Use before adding an alias or a name.',
        inputSchema: object({ text: str('The exact expression') }, ['text']),
        async handler({ text }) {
            const { nameMatchSql } = require('../../data/commulingo/person-name');
            const owners = [];
            for (const [kind, sql] of LOOKUP_SQL) {
                const { rows } = await db().query(sql.replace('NAME_MATCH', nameMatchSql('p', '$1')), [text]);
                for (const row of rows) owners.push({ kind, id: row.id, via: row.via });
            }
            const { listCommuLingoDocs } = require('../../data/commulingo/docs-store');
            const needle = text.normalize('NFC').toLowerCase();
            for (const doc of listCommuLingoDocs()) {
                for (const [via, values] of [['title', Object.values(doc.title || {})], ['alias:ko', doc.aliases?.ko || []], ['alias:en', doc.aliases?.en || []]]) {
                    if (values.some(value => typeof value === 'string' && value.normalize('NFC').toLowerCase() === needle)) owners.push({ kind: 'doc', id: doc.id, via });
                }
            }
            return { text, owners };
        },
    },
    {
        scope: 'read',
        name: 'registry_get',
        description: 'Registry rows without an Admin screen: collections (정치적 입장 모음 with member counts), collection_members '
            + '(q = a collection id or a person id), blocklist (auto-link exceptions; q = substring), generic_aliases (q = substring), '
            + 'event_link_exceptions (events with no_auto_link, term_links, person_links or event_links; q = event id), '
            + 'page_link_exceptions (terms and people with no_auto_link, person_links, term_links or event_links; q = term or person id). Edit them with registry_edit.',
        inputSchema: object({
            table: str('Registry', { enum: Object.keys(REGISTRY_SQL) }),
            q: str('Filter (see description)'),
            limit: int('Max rows (default 200)', 1, 2000, { default: 200 }),
            offset: int('Rows to skip', 0, 1000000, { default: 0 }),
        }, ['table']),
        async handler({ table, q = '', limit, offset }) {
            const { rows } = await db().query(`SELECT *, count(*) OVER () AS total FROM (${REGISTRY_SQL[table]}) r LIMIT $2 OFFSET $3`, [q.trim(), limit, offset]);
            return { table, total: rows.length ? Number(rows[0].total) : 0, offset, rows: rows.map(({ total, ...row }) => row) };
        },
    },
    {
        scope: 'read',
        name: 'doc_revisions',
        description: 'Superseded revisions of one reference document, newest first (restore one with doc_restore).',
        inputSchema: object({ id: str('Document id') }, ['id']),
        async handler({ id }) {
            const { listDocRevisions } = require('../../data/commulingo/docs-db');
            return { id, revisions: await listDocRevisions(id) };
        },
    },
    {
        scope: 'read',
        name: 'data_documents_list',
        description: 'Data documents (activity-catalog, politburo/secretariat/orgburo rosters, event-control/<event id>, event-accounts/<event id> conflicting-accounts boxes, event-brief/<event id> battle briefs, genealogy/<chart id>, '
            + 'course/<course id> learning courses, indicator/<id> dated figures such as policy rates, shorts/<course id> the Shorts feed\'s short scenes) with revision, last writer and size; prefix narrows the keys.',
        inputSchema: object({ prefix: str('Key prefix, e.g. genealogy/, event-control/ or course/') }),
        async handler({ prefix = '' }) {
            const { listDataDocumentSizes } = require('../../data/commulingo/data-documents');
            return { documents: (await listDataDocumentSizes({ prefix })).map(row => ({ key: row.key, revision: row.revision,
                updatedAt: row.updated_at, updatedBy: row.updated_by, chars: Number(row.chars) })) };
        },
    },
    {
        scope: 'read',
        name: 'data_document_get',
        description: 'One data document, or the part at a JSON Pointer (RFC 6901, e.g. /affiliations/12), with the revision data_document_put '
            + 'expects. keysOnly lists an object\'s keys or an array\'s length instead of the value (the activity catalog and the courses are large: '
            + 'a course question is /chapters/<i>/lessons/<j>/questions/<k>).',
        inputSchema: object({
            key: str('Document key'),
            pointer: str('JSON Pointer into the document (default whole document)', { maxLength: 400 }),
            keysOnly: bool('Return keys/length only'),
        }, ['key']),
        async handler({ key, pointer = '', keysOnly }) {
            const { readDataDocumentRows } = require('../../data/commulingo/data-documents');
            const { getPointer } = require('../pointer');
            const row = (await readDataDocumentRows({ key }))[0];
            if (!row) throw badRequest(`data document not found: ${key}`, 404);
            const value = getPointer(JSON.parse(row.content_text), pointer);
            const shape = Array.isArray(value) ? { length: value.length } : value && typeof value === 'object' ? { keys: Object.keys(value) } : { value };
            return { key, revision: row.revision, pointer, ...(keysOnly ? shape : { value }) };
        },
    },
    {
        scope: 'read',
        name: 'data_document_revisions',
        description: 'Superseded revisions of one data document, newest first (restore one with data_document_restore).',
        inputSchema: object({ key: str('Document key') }, ['key']),
        async handler({ key }) {
            const { listDataDocumentRevisions } = require('../../data/commulingo/data-documents');
            return { key, revisions: await listDataDocumentRevisions(key) };
        },
    },
    // ── writes ─────────────────────────────────────────────────────────────
    {
        scope: 'edit',
        name: 'doc_put',
        description: 'Create or change one reference document (the store scripts/commulingo-docs put uses): entry replaces the manifest '
            + 'entry (the stored fields only: title, kind, date, summary, aliases, people, terms, events, excerpts, anchors, noAutoLink, termLinks ([{text, termId, reason}]: a word linked to one glossary entry in this document only), eventLinks ([{text, eventId, reason}]: the same for an event), bibliography (the 번역·편집 정보 as fields, data/commulingo/docs/README.md), …; '
            + 'not the served id/original/revision), entryPatch changes top-level entry keys (null removes one; on top of entry when both are sent, and by itself the whole entry of a new document), body or bodyPath (an .html '
            + 'under content/) replaces the HTML, which is sanitized like an import. An existing document needs expectedRevision from doc_get. Returns the written revision and '
            + 'the person-link audit (mentions, warnings) to check before applying. original sets the source-language text the translation '
            + 'was made from (stored beside it, served at /docs/<id>/original only when public); removeOriginal drops it. dryRun defaults to '
            + 'true. A body, entry or original that adds a structural error its stored version did not have (missing byline or 해제 box, '
            + 'notes list without notes-list, dangling footnote, duplicate id, excerpt or anchor naming a missing heading, unknown entry key, '
            + 'kind outside the README list, missing date or summary.ko, people/terms/events id not in the dictionaries) is refused; the result\'s '
            + '`structure` lists errors and warnings. Authoring rules: data/commulingo/docs/README.md.',
        inputSchema: object({
            id: str('Document id'),
            entry: obj('Whole manifest entry (title, kind, date, summary, aliases, people, terms, events, noAutoLink, …)'),
            entryPatch: obj('Top-level entry keys to set (null removes the key)'),
            entryPatchPath: { ...specPathArg, description: 'Read entryPatch from this JSON file instead (content/<path> or reviews/<path>)' },
            body: str('HTML body', { maxLength: 20000000 }),
            bodyPath: specPathArg,
            expectedRevision: int('Revision from doc_get (required for an existing document)', 0, 100000000),
            original: obj('The original: { lang (2-3 letters), public (needs bibliography ko/en parts[0].rights with status), body | bodyPath (content/<path>.html), '
                + 'bibliography | bibliographyPath ({ko, en} bibliographies for the 원문·편집 정보 box; omitted keeps the stored one, null removes it), '
                + 'expectedRevision (doc_get originalRevision; required when one is stored) }'),
            removeOriginal: bool('Delete the stored original'),
            fullAudit: bool('Return every person mention of the link audit (default: counts and warned links only)'),
            allowStructureIssues: bool('Store even when the structure check finds a new error (say why in note)'),
            dryRun: dryRunArg,
            note: noteArg,
            changedBy,
        }, ['id']),
        audit: ({ id, dryRun, changedBy: actor }, client) => ({ command: dryRun === false ? 'apply' : 'dry-run', targetType: 'doc', targetId: id, actor: actor || `mcp:${client}` }),
        async handler({ id, entry, entryPatch: givenPatch, entryPatchPath, body, bodyPath, expectedRevision, original, removeOriginal, fullAudit, allowStructureIssues, dryRun = true, note, changedBy: given }, { client }) {
            if (givenPatch && entryPatchPath) throw badRequest('pass entryPatch or entryPatchPath, not both');
            const entryPatch = entryPatchPath ? readSpecJson(entryPatchPath) : givenPatch;
            if (body !== undefined && bodyPath) throw badRequest('pass body or bodyPath, not both');
            if (original && removeOriginal) throw badRequest('pass original or removeOriginal, not both');
            if (original && original.body !== undefined && original.bodyPath) throw badRequest('pass original.body or original.bodyPath, not both');
            const { readDocRow, readOriginalRow, writeDocs, storedEntry, sha256 } = require('../../data/commulingo/docs-db');
            const { canonicalEntry } = require('../../data/commulingo/docs-import');
            const row = await readDocRow(id);
            if (row && expectedRevision === undefined) throw badRequest('expectedRevision is required for an existing document (doc_get returns it)');
            // The patch goes on top of entry, else of the stored entry; for a
            // new document a patch alone is the whole entry.
            let next = entry || (row ? row.entry : entryPatch ? {} : null);
            if (!next) throw badRequest(`document ${id} is not stored (docs_list has the ids); a new document needs entry (or entryPatch/entryPatchPath holding the whole entry) and body`);
            if (entryPatch) {
                next = { ...next };
                for (const [key, value] of Object.entries(entryPatch)) {
                    if (value === null) delete next[key];
                    else next[key] = value;
                }
            }
            canonicalEntry({ id, ...next });
            const html = bodyPath ? readSpecFile(bodyPath) : body;
            if (!row && html === undefined) throw badRequest(`document ${id} is not stored (docs_list has the ids); a new document needs a body (body or bodyPath)`);
            // writeDocs sanitizes a changed body and canonicalizes the entry.
            const upsert = { id, entry: storedEntry(next), expectedRevision: row ? expectedRevision : 0,
                body: html !== undefined && (!row || sha256(html) !== row.body_sha256) ? html : undefined };
            // Like scripts/commulingo-docs put: an existing original is guarded
            // by its own revision.
            const originals = { set: [], remove: removeOriginal ? [id] : [] };
            if (original) {
                const stored = await readOriginalRow(id);
                if (stored && original.expectedRevision === undefined) throw badRequest('original.expectedRevision is required for a stored original (doc_get returns originalRevision)');
                const originalHtml = original.bodyPath ? readSpecFile(original.bodyPath) : original.body;
                if (typeof originalHtml !== 'string' || !originalHtml.trim()) throw badRequest('original needs body or bodyPath');
                if (original.bibliography !== undefined && original.bibliographyPath) throw badRequest('pass original.bibliography or original.bibliographyPath, not both');
                const originalBibliography = original.bibliographyPath ? readSpecJson(original.bibliographyPath) : original.bibliography;
                if (original.source !== undefined) throw badRequest('original.source is retired: write the source line into original.bibliography (sourceText)');
                if (original.rights !== undefined || original.rightsPath !== undefined) throw badRequest('original.rights is retired: state it in original.bibliography (parts[0].rights { text, status })');
                originals.set.push({ docId: id, lang: original.lang, body: originalHtml, public: original.public === true,
                    bibliography: originalBibliography,
                    expectedRevision: stored ? original.expectedRevision : 0 });
            }
            const actor = actorOf(given, client);
            const result = await inTransaction(dryRun, c => writeDocs({ upserts: [upsert], originals }, { actor, note: note || 'mcp doc_put', client: c, allowStructureIssues: allowStructureIssues === true }));
            if (!dryRun) await afterCommit('docs', () => require('../../data/commulingo/docs-store').refreshCommuLingoDocs());
            // The audit lists every person mention (hundreds in a long text);
            // unless fullAudit, keep the counts and the links that carry a warning.
            if (!fullAudit) result.linkAudits = (result.linkAudits || []).map(audit => {
                const mentions = audit.mentions || [];
                const decisions = {};
                for (const mention of mentions) decisions[mention.decision] = (decisions[mention.decision] || 0) + 1;
                const review = mentions.filter(mention => (mention.warnings || []).length && String(mention.decision).startsWith('linked'));
                return { id: audit.id, mentions: mentions.length, decisions, warnings: (audit.warnings || []).length, truncated: audit.truncated,
                    linkedWithWarnings: review.slice(0, 100).map(({ text, personId, decision, warnings, context }) => ({ text, personId, decision, warnings, context })) };
            });
            return { dryRun, ...result };
        },
        summarize: value => ({ dryRun: value.dryRun, written: value.written, originals: value.originals }),
    },
    {
        scope: 'edit',
        name: 'doc_entries_patch',
        description: 'Change top-level manifest entry keys, and/or the published original\'s bibliography, of many reference documents in one transaction (all or none), bodies untouched. '
            + 'patchesPath is a JSON file { "<docId>": { "revision": <doc_get revision>, "patch": { key: value | null }, '
            + '"original": { "revision": <doc_get originalRevision>, "bibliography": { ko, en } } } } (patch and original each optional, one needed); null removes a key. '
            + 'Each document passes the same entry validation and structure check as doc_put. dryRun defaults to true. Returns written '
            + 'revisions and, per document, the person-link audit counts (an id added to people can link new mentions in the body).',
        inputSchema: object({
            patchesPath: { ...specPathArg, description: 'JSON file of { docId: { revision, patch } } (content/<path> or reviews/<path>)' },
            allowStructureIssues: bool('Store even when the structure check finds a new error (say why in note)'),
            dryRun: dryRunArg,
            note: noteArg,
            changedBy,
        }, ['patchesPath']),
        audit: ({ dryRun, changedBy: actor }, client) => ({ command: dryRun === false ? 'apply' : 'dry-run', targetType: 'doc', targetId: 'entries-patch', actor: actor || `mcp:${client}` }),
        async handler({ patchesPath, allowStructureIssues, dryRun = true, note, changedBy: given }, { client }) {
            const patches = readSpecJson(patchesPath);
            if (!patches || typeof patches !== 'object' || Array.isArray(patches) || !Object.keys(patches).length) {
                throw badRequest('patchesPath must hold { docId: { revision, patch } } with at least one document');
            }
            if (Object.keys(patches).length > 500) throw badRequest('at most 500 documents per call');
            const { readDocRow, writeDocs, storedEntry } = require('../../data/commulingo/docs-db');
            const { canonicalEntry } = require('../../data/commulingo/docs-import');
            const { readOriginalRow } = require('../../data/commulingo/docs-db');
            const upserts = [];
            const originals = { set: [], remove: [] };
            for (const [id, item] of Object.entries(patches)) {
                const isPlain = value => value && typeof value === 'object' && !Array.isArray(value);
                if (!isPlain(item) || (!item.patch && !item.original)) throw badRequest(`${id}: needs patch and/or original`);
                if (item.original) {
                    if (!isPlain(item.original) || !Number.isInteger(item.original.revision) || !isPlain(item.original.bibliography)) {
                        throw badRequest(`${id}: original needs { revision: integer, bibliography: { ko, en } }`);
                    }
                    const stored = await readOriginalRow(id);
                    if (!stored) throw badRequest(`${id}: has no stored original`);
                    // Same body, language and visibility: only the bibliography changes.
                    originals.set.push({ docId: id, lang: stored.lang, body: stored.body, public: stored.public,
                        bibliography: item.original.bibliography, expectedRevision: item.original.revision });
                }
                if (!item.patch) continue;
                if (!Number.isInteger(item.revision) || !isPlain(item.patch)) throw badRequest(`${id}: needs { revision: integer, patch: { … } }`);
                const row = await readDocRow(id);
                if (!row) throw badRequest(`${id}: no such document`);
                const next = { ...row.entry };
                for (const [key, value] of Object.entries(item.patch)) {
                    if (value === null) delete next[key];
                    else next[key] = value;
                }
                canonicalEntry({ id, ...next });
                upserts.push({ id, entry: storedEntry(next), expectedRevision: item.revision });
            }
            const actor = actorOf(given, client);
            const result = await inTransaction(dryRun, c => writeDocs({ upserts, originals },
                { actor, note: note || 'mcp doc_entries_patch', client: c, allowStructureIssues: allowStructureIssues === true }));
            if (!dryRun) await afterCommit('docs', () => require('../../data/commulingo/docs-store').refreshCommuLingoDocs());
            result.linkAudits = (result.linkAudits || []).map(audit => ({ id: audit.id, mentions: (audit.mentions || []).length,
                warnings: (audit.warnings || []).length }));
            return { dryRun, ...result };
        },
        summarize: value => ({ dryRun: value.dryRun, written: value.written, originals: value.originals }),
    },
    {
        scope: 'edit',
        name: 'docs_freeze_ids',
        description: 'Give stored reference documents (translations and their originals) the ids a write now stores — h1-h3 sec-N/sub-N and '
            + 'paragraph p-N on p, li and blockquote outside footnote lists — by re-saving their bodies unchanged otherwise. Picks up to limit '
            + 'documents that still lack them (or the given ids), in one transaction. dryRun defaults to true. Returns what was written and how many remain.',
        inputSchema: object({
            ids: arr('Document ids to do (default: the next ones that still lack paragraph ids)', 40),
            limit: int('How many documents per call (default 20)', 1, 40),
            dryRun: dryRunArg,
            note: noteArg,
            changedBy,
        }, []),
        audit: ({ dryRun, changedBy: actor }, client) => ({ command: dryRun === false ? 'apply' : 'dry-run', targetType: 'doc', targetId: 'freeze-ids', actor: actor || `mcp:${client}` }),
        async handler({ ids, limit = 20, dryRun = true, note, changedBy: given }, { client }) {
            const { writeDocs, storedEntry } = require('../../data/commulingo/docs-db');
            const { freezeIds } = require('../../data/commulingo/doc-structure');
            // A body that has no p-N yet; one that has nothing to number stays
            // a candidate but is skipped below.
            const lacking = "body !~ 'id=\"p-[0-9]+\"'";
            // Candidate ids only (no bodies); bodies are then read a page at a
            // time until limit documents have something to number, so a call
            // never loads every stored body.
            const candidates = ids?.length ? [...new Set(ids)].sort()
                : (await db().query(`SELECT id FROM commulingo_docs WHERE ${lacking}
                    UNION SELECT doc_id FROM commulingo_doc_originals WHERE ${lacking} ORDER BY 1`)).rows.map(row => row.id);
            const upserts = [];
            const originals = { set: [], remove: [] };
            const take = new Set();
            for (let at = 0; at < candidates.length && take.size < limit; at += limit) {
                const page = candidates.slice(at, at + limit);
                const docRows = (await db().query('SELECT id, entry, body, revision FROM commulingo_docs WHERE id = ANY($1) ORDER BY id', [page])).rows;
                const originalRows = (await db().query('SELECT * FROM commulingo_doc_originals WHERE doc_id = ANY($1) ORDER BY doc_id', [page])).rows;
                for (const row of docRows) {
                    if (take.size >= limit && !take.has(row.id)) continue;
                    if (freezeIds(row.body) === row.body) continue;
                    take.add(row.id);
                    upserts.push({ id: row.id, entry: storedEntry(row.entry), body: row.body, expectedRevision: row.revision });
                }
                for (const row of originalRows) {
                    if (take.size >= limit && !take.has(row.doc_id)) continue;
                    if (freezeIds(row.body) === row.body) continue;
                    take.add(row.doc_id);
                    originals.set.push({ docId: row.doc_id, lang: row.lang, body: row.body, public: row.public,
                        bibliography: row.bibliography, expectedRevision: row.revision });
                }
            }
            const pending = new Set(candidates);
            if (!upserts.length && !originals.set.length) return { dryRun, written: { docs: [], originals: [] }, remaining: 0 };
            const actor = actorOf(given, client);
            const result = await inTransaction(dryRun, c => writeDocs({ upserts, originals },
                { actor, note: note || 'mcp docs_freeze_ids', client: c }));
            if (!dryRun) await afterCommit('docs', () => require('../../data/commulingo/docs-store').refreshCommuLingoDocs());
            const bytes = upserts.reduce((sum, item) => sum + Buffer.byteLength(freezeIds(item.body)) - Buffer.byteLength(item.body), 0)
                + originals.set.reduce((sum, item) => sum + Buffer.byteLength(freezeIds(item.body)) - Buffer.byteLength(item.body), 0);
            const refused = (result.structure || []).filter(report => report.errors?.length);
            return { dryRun, written: result.written, addedBytes: bytes, refused, remaining: Math.max(0, pending.size - take.size) };
        },
        summarize: value => ({ dryRun: value.dryRun, written: value.written, remaining: value.remaining }),
    },
    {
        scope: 'edit',
        name: 'doc_delete',
        description: 'Delete one reference document (its revisions stay, so doc_restore can bring it back). Needs expectedRevision from '
            + 'doc_get. dryRun defaults to true.',
        inputSchema: object({ id: str('Document id'), expectedRevision: int('Revision from doc_get', 0, 100000000),
            dryRun: dryRunArg, note: noteArg, changedBy }, ['id', 'expectedRevision']),
        audit: ({ id, dryRun, changedBy: actor }, client) => ({ command: dryRun === false ? 'delete' : 'dry-run', targetType: 'doc', targetId: id, actor: actor || `mcp:${client}` }),
        async handler({ id, expectedRevision, dryRun = true, note, changedBy: given }, { client }) {
            const { readDocRow, writeDocs } = require('../../data/commulingo/docs-db');
            const row = await readDocRow(id);
            if (!row) throw badRequest(`document ${id} not found`, 404);
            if (Number(row.revision) !== expectedRevision) throw Object.assign(badRequest(`document ${id} is at revision ${row.revision}, not ${expectedRevision}`, 409), { currentRevision: Number(row.revision) });
            const result = await inTransaction(dryRun, c => writeDocs({ deletes: [id] }, { actor: actorOf(given, client), note: note || 'mcp doc_delete', client: c }));
            if (!dryRun) await afterCommit('docs', () => require('../../data/commulingo/docs-store').refreshCommuLingoDocs());
            return { dryRun, id, title: row.entry.title, ...result };
        },
        summarize: value => ({ dryRun: value.dryRun, id: value.id }),
    },
    {
        scope: 'edit',
        name: 'doc_restore',
        description: 'Restore a reference document to a superseded revision from doc_revisions (itself recorded as a new revision). '
            + 'Applies at once (no dry run); expectedRevision is the live revision from doc_get (0 for a deleted document), and the '
            + 'restore is refused when the document has moved on since.',
        inputSchema: object({ id: str('Document id'), revision: int('Revision to restore', 1, 100000000),
            expectedRevision: int('Live revision from doc_get (0 when deleted)', 0, 100000000), note: noteArg, changedBy }, ['id', 'revision', 'expectedRevision']),
        audit: ({ id, revision, changedBy: actor }, client) => ({ command: `restore ${revision}`, targetType: 'doc', targetId: id, actor: actor || `mcp:${client}` }),
        async handler({ id, revision, expectedRevision, note, changedBy: given }, { client }) {
            if (!Number.isInteger(expectedRevision)) throw badRequest('expectedRevision (the live revision from doc_get) is required');
            const { restoreDocRevision } = require('../../data/commulingo/docs-db');
            return restoreDocRevision(id, revision, { actor: actorOf(given, client), note, expectedRevision });
        },
    },
    {
        scope: 'edit',
        name: 'data_document_put',
        description: 'Change one data document (validated like scripts/commulingo-data put): content replaces it, or patches '
            + '[{op: set|remove, path: JSON Pointer, value?}] edit parts ("-" appends to an array); specPath reads either from a file '
            + '(a JSON object = content, a JSON array = patches). expectedRevision from data_document_get is required for an existing '
            + 'document. Patches built on an older revision are re-applied to the current one when no write since then touched the '
            + 'same paths (the result says rebased); otherwise the conflicting paths are named. A learning course is course/<id>: the write must pass '
            + 'the course rules (no new rule failure, Korean excerpts verbatim in the site documents, a replaced question gets a new id) '
            + 'and the result reports what changed; publicChapterLimit sets how many chapters are public. Courses are written only by the operator '
            + 'client (COMMULINGO_MCP_COURSE_WRITERS). dryRun defaults to true.',
        inputSchema: object({
            key: str('Document key'),
            content: obj('Whole document'),
            patches: arr('Pointer patches', 500),
            specPath: specPathArg,
            expectedRevision: int('Revision from data_document_get', 0, 100000000),
            dryRun: dryRunArg,
            note: noteArg,
            changedBy,
        }, ['key']),
        audit: ({ key, dryRun, changedBy: actor }, client) => ({ command: dryRun === false ? 'apply' : 'dry-run', targetType: 'data_document', targetId: key, actor: actor || `mcp:${client}` }),
        async handler({ key, content, patches, specPath, expectedRevision, dryRun = true, note, changedBy: given }, { client }) {
            if ([content, patches, specPath].filter(value => value !== undefined).length !== 1) throw badRequest('pass content or patches (or specPath), exactly one');
            assertCourseWriter(key, client);
            if (specPath) {
                const spec = readSpecJson(specPath);
                if (Array.isArray(spec)) patches = spec;
                else if (spec && typeof spec === 'object') content = spec;
                else throw badRequest('specPath must hold a JSON object (content) or array (patches)');
            }
            const { readDataDocumentRows, writeDataDocuments, refreshDataDocuments } = require('../../data/commulingo/data-documents');
            const row = (await readDataDocumentRows({ key }))[0];
            if (row && expectedRevision === undefined) throw badRequest('expectedRevision is required for an existing document (data_document_get returns it)');
            if (patches && !row) throw badRequest(`data document not found: ${key}`, 404);
            let revision = row ? expectedRevision : 0, rebased;
            if (patches && row.revision !== expectedRevision) {
                rebased = await rebasePatches(key, row, expectedRevision, patches);
                revision = row.revision;
            }
            const next = patches ? require('../pointer').applyPatches(JSON.parse(row.content_text), patches) : content;
            const actor = actorOf(given, client);
            const result = await inTransaction(dryRun, c => writeDataDocuments({ upserts: [{ key, content: next, expectedRevision: revision }] },
                { actor, note: note || 'mcp data_document_put', client: c }));
            if (!dryRun) await afterCommit('data documents', refreshDataDocuments);
            return { dryRun, ...(rebased ? { rebased } : {}), ...result };
        },
        summarize: value => ({ dryRun: value.dryRun, written: value.written }),
    },
    {
        scope: 'edit',
        name: 'data_document_restore',
        description: 'Restore a data document to a superseded revision from data_document_revisions. Applies at once (no dry run); '
            + 'expectedRevision is the live revision from data_document_get, and the restore is refused when the document has moved on since.',
        inputSchema: object({ key: str('Document key'), revision: int('Revision to restore', 1, 100000000),
            expectedRevision: int('Live revision from data_document_get', 0, 100000000), note: noteArg, changedBy }, ['key', 'revision', 'expectedRevision']),
        audit: ({ key, revision, changedBy: actor }, client) => ({ command: `restore ${revision}`, targetType: 'data_document', targetId: key, actor: actor || `mcp:${client}` }),
        async handler({ key, revision, expectedRevision, note, changedBy: given }, { client }) {
            assertCourseWriter(key, client);
            if (!Number.isInteger(expectedRevision)) throw badRequest('expectedRevision (the live revision from data_document_get) is required');
            const { restoreDataDocumentRevision } = require('../../data/commulingo/data-documents');
            return restoreDataDocumentRevision(key, revision, { actor: actorOf(given, client), note, expectedRevision });
        },
    },
    {
        scope: 'edit',
        name: 'link_reviews_apply',
        description: 'Check and apply a link-review manifest {decisions: [{kind, id, lang, text, role, policy, note, sourceSignature?, added?}]} '
            + '(the scripts/reviews/ format, same checks as scripts/review-commulingo-links.js: projected catalogue, renderer regressions, '
            + 'qualified and context expressions). apply: false (default) is the preflight; true writes added expressions and saves the reviews. '
            + 'New glossary terms and renamed event titles need this in the same job, or they never auto-link. The result lists under '
            + 'unreviewed (with a warning) every other expression of the same entries still unreviewed after the manifest, such as the '
            + 'generated forms of a title; decide those in the same job.',
        inputSchema: object({
            manifest: obj('Manifest with decisions'),
            specPath: specPathArg,
            apply: bool('Write (default false: preflight only)'),
            changedBy,
        }),
        audit: ({ specPath, apply, changedBy: actor }, client) => ({ command: apply ? 'apply' : 'preflight', targetType: 'link_review',
            targetId: specPath || 'inline', actor: actor || `mcp:${client}` }),
        async handler({ manifest, specPath, apply = false, changedBy: given }, { client }) {
            const spec = payload(manifest, specPath, 'manifest');
            const actor = actorOf(given, client);
            const { runLinkReviewManifest } = require('../../data/commulingo/link-review-manifest');
            const result = await runLinkReviewManifest(spec, { apply, actor });
            if (result.samples) result.samples = result.samples.slice(0, 50);
            return result;
        },
        summarize: value => ({ applied: value.applied, total: value.total, saved: value.saved, unreviewed: (value.unreviewed || []).length }),
    },
    {
        scope: 'edit',
        name: 'link_expression_reject',
        description: 'Remove a wrong alias or link expression from a term, event or document (it neither links nor is searchable afterwards); '
            + 'the review row goes and the history keeps the reason. Headwords and titles cannot be rejected: rename the entry instead.',
        inputSchema: object({
            kind: str('Entry kind', { enum: ['term', 'event', 'doc'] }),
            id: str('Entry id'),
            lang: str('Language', { enum: ['ko', 'en'] }),
            text: str('The expression'),
            note: str('Reason, 12–2000 characters', { maxLength: 2000 }),
            changedBy,
        }, ['kind', 'id', 'lang', 'text', 'note']),
        audit: ({ kind, id, lang, changedBy: actor }, client) => ({ command: `reject ${lang}`, targetType: kind, targetId: id, actor: actor || `mcp:${client}` }),
        async handler({ changedBy: given, ...input }, { client }) {
            const { rejectExpression } = require('../../data/commulingo/link-review-service');
            return rejectExpression(input, actorOf(given, client));
        },
    },
    {
        scope: 'edit',
        name: 'link_reviews_carry',
        description: 'After an event or document title changed only in spelling (same subject), carry the old name\'s link reviews to the new '
            + 'one; otherwise every review of that language falls back to search-only and body links disappear. Terms carry inside the edit '
            + '(fields.carryLinkReviews: true). apply: false (default) lists what would carry. A narrowed or changed subject needs a new review instead.',
        inputSchema: object({
            kind: str('Entry kind', { enum: ['term', 'event', 'doc'] }),
            id: str('Entry id'),
            lang: str('Language', { enum: ['ko', 'en'] }),
            oldName: str('The previous title'),
            apply: bool('Write (default false)'),
            changedBy,
        }, ['kind', 'id', 'lang', 'oldName']),
        audit: ({ kind, id, apply, changedBy: actor }, client) => ({ command: apply ? 'carry' : 'carry-preview', targetType: kind, targetId: id, actor: actor || `mcp:${client}` }),
        async handler({ kind, id, lang, oldName, apply = false, changedBy: given }, { client }) {
            const { carryLinkReviews } = require('../../data/commulingo/link-review-carry');
            const records = kind === 'term' ? await require('../../data/commulingo/terms-store').loadCommuLingoTerms({ fresh: true })
                : kind === 'event' ? await require('../../data/commulingo/history-events-store').loadCommuLingoHistoryEvents({ fresh: true })
                    : require('../../data/commulingo/docs-store').listCommuLingoDocs();
            const record = records.find(item => item.id === id);
            if (!record) throw badRequest(`${kind} not found: ${id}`, 404);
            const actor = actorOf(given, client);
            const carried = await inTransaction(!apply, async c => {
                await c.query("SELECT pg_advisory_xact_lock(hashtext('commulingo-link-review'))");
                return carryLinkReviews(c, kind, record, { [lang]: oldName }, actor);
            });
            if (apply) await afterCommit('link reviews', () => require('../../data/commulingo/link-reviews-store').refreshLinkReviews());
            return { apply, carried };
        },
        summarize: value => ({ apply: value.apply }),
    },
    {
        scope: 'edit',
        name: 'history_events_create',
        description: 'Create new history events from a batch spec (scripts/apply-history-events.js format: {id: <topic>-YYYYMMDD, events: [{id, '
            + 'expected: null, fields: {title_ko, title_en, start_year…end_day, blurb_ko, blurb_en, summary_*, outcome_*, body_*, timeline, sources, locations, countries, relations, no_auto_link, link_expressions, focus, sides}, '
            + 'sections, people}]}), with that script\'s checks (body_ko/body_en equal to the rendered sections, ≥10 https sources, ≥12 timeline rows, one main marker, '
            + '≥6 sections, people exist, no duplicate title, and the editorial_store event checks; question_ko/en optional, blurb_ko/blurb_en required: ' + BLURB_GUIDE + ') apply: false (default) '
            + 'runs every insert and rolls back, so it fails where the real run would. Each new event and event-person row leaves a revision row recorded as changedBy. An id that already exists must match the spec '
            + 'exactly (reported unchanged) and is never overwritten; change existing events with editorial_store. People cards go first (people_upsert); approve the new titles with link_reviews_apply.',
        inputSchema: object({ spec: obj('Batch spec'), specPath: specPathArg, apply: bool('Write (default false: preflight)'), changedBy }),
        audit: ({ specPath, apply, changedBy: actor }, client) => ({ command: apply ? 'apply' : 'preflight', targetType: 'history_event',
            targetId: specPath || 'inline', actor: actor || `mcp:${client}` }),
        async handler({ spec, specPath, apply = false, changedBy: given }, { client }) {
            const batch = payload(spec, specPath, 'spec');
            const { applyBatch } = require('../../scripts/apply-history-events');
            return applyBatch(db(), batch, { apply, actor: actorOf(given, client) });
        },
        summarize: value => ({ committed: value.committed, events: (value.events || []).map(e => `${e.id}:${e.status}`) }),
    },
    {
        scope: 'edit',
        name: 'registry_edit',
        description: 'Registry rows without an Admin screen, in one transaction (replaces hand SQL under scripts/migrations/data/). ops, in order: '
            + 'collection_upsert {id, fields {title {ko,en}, intro {ko,en}, icon, sortOrder, termIds}} (a new collection needs title, intro, icon); '
            + 'office_blurb_set {officeId, trackId?, blurb {ko,en}} (the text of an office, or of one of its lines); '
            + 'term_relation_add / term_relation_remove {termId, relatedId} (the related terms shown on both pages; undirected, one row per pair; '
            + 'read them with term_get related); '
            + 'collection_member_add / collection_member_remove {collectionId, personId}; '
            + 'person_no_political_position_set {personId, value} (true: reviewed, holds no political position; refused while the person is in a collection, '
            + 'and joining one clears it); person_checked_empty_set {personId, field: citizenship|nationalOrigin|wikidataId|birthDate|deathDate|career, value, note} '
            + '(true: researched, nothing to record — note says what was searched; only an empty field; filling the field clears it); blocklist_add {kind: phrase|alias|term-phrase|term-alias|term-headword|event-phrase|event-alias, lang, phrase, note} / blocklist_remove {kind, lang, phrase}; '
            + 'generic_alias_add {lang, phrase, note} / generic_alias_remove {lang, phrase}; '
            + 'event_no_auto_link_set {eventId, phrases[]} and event_term_links_set {eventId, termLinks [{lang, text, termId, reason}]} (each replaces the '
            + 'whole list: read it with registry_get event_link_exceptions first); term_term_links_set {termId, termLinks} and person_term_links_set {personId, termLinks} '
            + '(the same on a term or person page: a word that is no proper name, kept search-only in the corpus, links on that page to the entry it means there; '
            + 'replace the whole list: read it with registry_get page_link_exceptions first); event_event_links_set {eventId, eventLinks [{lang, text, eventId, reason}]}, '
            + 'term_event_links_set {termId, eventLinks} and person_event_links_set {personId, eventLinks} (the same for a name several events share: on that page exactly `text` '
            + 'links to that event; each replaces the whole list); term_no_auto_link_set {termId, phrases[]} and '
            + 'person_no_auto_link_set {personId, phrases[]} (strings that must not auto-link on that term or person page, both languages; '
            + 'replace the whole list: read it with registry_get page_link_exceptions first); '
            + 'event_person_links_set {eventId, personLinks [{lang, text, personId, reason}]}, term_person_links_set {termId, personLinks} and '
            + 'person_person_links_set {personId, personLinks} (on that page exactly `text` links to personId ahead of the namesake, shared-surname '
            + 'and surname-only rules — e.g. a bare name two qualified cards share; the page\'s own no_auto_link still wins and a text listed there is refused; '
            + 'each replaces the whole list: read it with registry_get event_link_exceptions / page_link_exceptions first); id_redirect_add {entityType: person|office|role-category|term, fromId, toId, note} (a term toId may be event:<id> or person:<id>; a term redirect is normally set by the term delete); '
            + 'term_category_upsert {id, label {ko,en}, sortOrder} (glossary kind chips; a new one needs both, reorder by upserting each moved row; '
            + 'current rows: dataset_rows term_categories); term_category_assign {category, termIds[]} (moves terms into an existing category; only the category column changes). '
            + 'term_person_relation_set {termId, personId, relation {ko,en} | null, note? {ko,en}} (what a person already in the term\'s people has to do with the entry: '
            + 'relation is one short line naming the person\'s part — "제1서기로 창립을 주도" — not "관련 인물"; note one optional sentence of detail; null clears both; '
            + 'read them with term_get peopleRelations; only what the entry\'s own text or a cited source says); '
            + 'term_work_set (work.plot [{part: n (1-based place in parts) | title {ko, en}, summary {ko, en}}] is the plot by episode or stretch, printed folded on the page; summaries may run to paragraphs parted by a blank line) {termId, work: {kind: film|series|animation|documentary|literature|stage|art|architecture|photo|music|song|game, creators [{role: author|director|screenwriter|composer|lyricist|artist|photographer|choreographer|performer|architect|developer, '
            + 'personId} or {role, name {ko,en}}], parts [{title {ko,en}, original?, year?, links[]}], links [{provider: "youtube", id, channel, official, checked: "YYYY-MM-DD"} or '
            + '{provider: "url", url, channel, official, checked}; either takes lang?: ko|en|ru|zh|de|fr|ja|ka|uk|lt|silent, the language of that copy]}} (makes a glossary entry a work and replaces its whole record: read it with term_get work first; a person with a card is credited by personId, '
            + 'channel is who published the copy and official whether that is the rights holder) / term_work_remove {termId} (the entry stays an ordinary term). '
            + 'media_upsert {media: {id, file: "<32 hex of sha256>.<jpg|png|webp>", width, height, caption {ko,en}, credit, sourceUrl, license: public-domain|cc0|cc-by|cc-by-sa}} '
            + '(a picture; the file must already be public under https://assets.cyber-lenin.com/commulingo/media/ — put it in scripts/content/media/files/ and scripts/sync-media-r2 uploads it) / '
            + 'media_remove {id} / media_use_set {entityType: term|event|person, entityId, mediaIds[]} (the pictures of one glossary, event or person page in order; replaces the whole list). '
            + 'Each change leaves a revision row. Pass ops inline or specPath to a file with {ops: [...]} or the list. dryRun defaults to true.',
        inputSchema: object({
            ops: arr('Registry edits', 500),
            specPath: specPathArg,
            dryRun: dryRunArg,
            changedBy,
        }),
        audit: ({ ops, specPath, dryRun, changedBy: actor }, client) => ({ command: dryRun === false ? 'apply' : 'dry-run', targetType: 'registry',
            targetId: specPath || `${(ops || []).length} ops`, actor: actor || `mcp:${client}` }),
        async handler({ ops, specPath, dryRun = true, changedBy: given }, { client }) {
            const spec = payload(ops, specPath, 'ops');
            const { applyRegistryEdits } = require('../../data/commulingo/registry-edits');
            return applyRegistryEdits(Array.isArray(spec) ? spec : spec && spec.ops, { actor: actorOf(given, client), dryRun });
        },
        summarize: value => ({ dryRun: value.dryRun, changed: value.changed }),
    },
];

module.exports = tools;
