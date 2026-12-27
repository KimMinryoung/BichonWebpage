const { createHash, randomUUID } = require('crypto');
const db = require('../../config/database');
const { loadCommuLingoTerms } = require('./terms-store');
const { loadCommuLingoHistoryEvents } = require('./history-events-store');
const { termDescription } = require('./term-blurb');
const { listCommuLingoDocs, getCommuLingoDocContent, refreshCommuLingoDocs } = require('./docs-store');
const { loadCommuLingoPeople } = require('./people-store');
const { getLinkIndexes, topicStrings } = require('./linkify');
const { renderLinkedContent } = require('./render-links');
const { pageLinkOptions } = require('./page-person-links');
const { loadLinkReviews, refreshLinkReviews } = require('./link-reviews-store');
const { catalogue, personNameRows, validateDecision, builders, expressionSource } = require('./link-review-catalog');
const { writeRevision } = require('./admin-tx');
const { updateDocMeta } = require('./docs-import');
const { key, normalize, reviewMap } = require('./link-review-policy');
const { transaction } = require('../../utils/db-transaction');
const previews = new Map();
// Review writes serialize on one advisory lock, queueing up to 45 s for it (a
// save holds it for 5–10 s; with a 3 s wait, parallel applies failed with a
// lock timeout — 17 in the month to 2026-12-27), then wait at most 3 s for a row lock.
const REVIEW_TX = { pool: db, lockTimeout: '3s', lockWait: '45s', lock: 'commulingo-link-review' };
const hash = value => createHash('sha256').update(JSON.stringify(value)).digest('hex');
const fail = (message, status = 400, code) => { const error = new Error(message); error.status = status; if (code) error.code = code; throw error; };
// The corpus moved between a preview and its save (another write landed).
const REVISION_CHANGED = '미리보기 이후 데이터나 연결 정책이 변경됐습니다. 다시 확인하세요.';
const isRevisionChanged = err => err?.code === 'revision_changed';
// The corpus revision is a fingerprint the database computes (about 0.3 s):
// per table the row count and the sum of a 64-bit hash of every row, over
// every table the three dictionary stores are built from, the reviews, the
// small registries and the public reports. It replaced hashing the loaded
// state in this process (124 MB turned into a string, 1.3 s) and, being cheap,
// lets loadState keep the state it last built while the fingerprint stands:
// a save then reads nothing again when no write landed since its preview
// (2026-12-27; an apply was two 5.5 s loads). Documents come from the docs
// store's current copy, as before, and are hashed here.
// A save changes only the reviews, so the fingerprint is read in two parts:
// while the rest stands, the next load re-reads the reviews alone.
let revisionSql = null;
function revisionTables() {
    return [...new Set([
        ...require('./terms-store').signatureTables, ...require('./history-events-store').signatureTables,
        ...require('./people-store').signatureTables, 'commulingo_link_reviews', 'commulingo_link_blocklist',
        'commulingo_generic_aliases', 'commulingo_term_categories', 'commulingo_term_regions',
    ])].sort();
}
async function revisionParts(client = db) {
    revisionSql ||= `${revisionTables().map(table => `SELECT '${table}' AS t, count(*) AS n, COALESCE(sum(hashtextextended(x::text, 0)::numeric), 0)::text AS h FROM ${table} x`).join(' UNION ALL ')
    } UNION ALL SELECT 'research_documents', count(*), COALESCE(sum(hashtextextended(slug || chr(10) || markdown, 0)::numeric), 0)::text
        FROM research_documents WHERE status = 'public' ORDER BY 1`;
    const rows = (await client.query(revisionSql)).rows.map(row => [row.t, String(row.n), row.h]);
    const docs = listCommuLingoDocs().map(doc => [doc, doc.bodySha256]);
    return { reviews: hash(rows.filter(row => row[0] === 'commulingo_link_reviews')),
        rest: hash([rows.filter(row => row[0] !== 'commulingo_link_reviews'), docs]) };
}
async function corpusRevision(client = db) {
    const parts = await revisionParts(client);
    return hash([parts.rest, parts.reviews]);
}
// The state last built, kept while the fingerprint stands (ten minutes at
// most: what the stores compose from outside these tables).
const STATE_TTL_MS = 10 * 60000;
let kept = null;
async function loadState(client = db) {
    for (let attempt = 1; ; attempt++) {
        const before = await revisionParts(client);
        const fresh = kept && kept.rest === before.rest && Date.now() - kept.at < STATE_TTL_MS ? kept : null;
        if (fresh && fresh.reviews === before.reviews) return fresh.state;
        const state = await readState(client, hash([before.rest, before.reviews]), fresh && fresh.state);
        // A write that landed while reading: the state may hold it under the
        // old fingerprint, so read again (the label must name what was read).
        const after = await revisionParts(client);
        if (after.rest === before.rest && after.reviews === before.reviews) {
            kept = { ...before, at: fresh ? fresh.at : Date.now(), state };
            return state;
        }
        if (attempt >= 3) return { ...state, revision: hash([state.revision, 'moving', Date.now()]) };
    }
}
// base: a kept state whose dictionaries and reports still stand (only the reviews moved).
async function readReviews(client) {
    return reviewMap((await client.query('SELECT * FROM commulingo_link_reviews ORDER BY kind, entity_id, lang, expression')).rows);
}
async function readState(client, revision, base) {
    if (base) {
        const reviews = await readReviews(client);
        return { ...base, reviews, rows: catalogue(base.records, reviews), revision };
    }
    const [term, event] = await Promise.all([
        loadCommuLingoTerms({ fresh: true }), loadCommuLingoHistoryEvents({ fresh: true }),
    ]);
    // Include prose as well as names: a preview of an old body cannot approve a new one.
    const [people, reportsResult] = await Promise.all([loadCommuLingoPeople({ fresh: true }),
        client.query("SELECT slug, markdown FROM research_documents WHERE status = 'public' ORDER BY slug")]);
    const records = { term, event, doc: listCommuLingoDocs(), personNames: personNameRows(people.data) };
    const reviews = await readReviews(client);
    const rows = catalogue(records, reviews);
    return { records, reviews, rows, revision, people: people.data, reports: reportsResult.rows };
}
// The admin list runs on every search and page turn. loadState forces fresh
// pulls of every dictionary and hashes them with people and reports (about
// 0.6 s of DB time and as much blocking CPU), which the list never uses. It
// reads the stores' current copies instead (write-gated, at most a minute
// behind; a saved review refreshes the reviews store at once) and reuses the
// catalogue while they are unchanged. Preview and save still load fresh and
// compare revisions before writing.
let listing = null;
async function listingRows() {
    const [term, event, reviews, people] = await Promise.all([
        loadCommuLingoTerms(), loadCommuLingoHistoryEvents(), loadLinkReviews(), loadCommuLingoPeople(),
    ]);
    const doc = listCommuLingoDocs();
    if (!listing || listing.term !== term || listing.event !== event || listing.reviews !== reviews || listing.doc !== doc || listing.people !== people.data) {
        const records = { term, event, doc, personNames: personNameRows(people.data) };
        const rows = catalogue(records, reviews);
        listing = { term, event, reviews, doc, people: people.data, records, rows, pending: rows.filter(row => !row.reviewed).length };
    }
    return listing;
}
// A term's definition passage is its blurb and definition together, as the
// page links them with one linker (term-blurb.js).
function recordText(kind, record, field, lang) {
    if (kind === 'term' && field === 'definition') return termDescription(record)[lang];
    return record[field]?.[lang];
}
function about(state, row) {
    const record = state.records[row.kind].find(item => item.id === row.id);
    if (!record) return null;
    const pick = value => (typeof value === 'string' ? value : value && (value[row.lang] || value.ko || value.en)) || '';
    const text = pick(row.kind === 'term' ? termDescription(record) : row.kind === 'event' ? record.summary : record.description)
        .replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
    return { period: row.kind === 'doc' ? String(record.date || '') : pick(record.period),
        summary: text.length > 200 ? text.slice(0, 200) + '…' : text };
}
async function listReviews({ q = '', kind = '', pending = false, risk = false, offset = 0, limit = 60 } = {}) {
    const state = await listingRows();
    const needle = String(q).normalize('NFC').toLowerCase();
    const rows = state.rows.filter(row => (!kind || row.kind === kind) && (!pending || !row.reviewed)
        && (!risk || row.risks.length || row.collisions.length)
        && (!needle || [row.text, row.label, row.id].some(text => text.toLowerCase().includes(needle))));
    // Rows come grouped by entry (catalogue order); the page shows each
    // entry once with what it is, so a reviewer can tell look-alikes apart.
    const page = rows.slice(offset, offset + Math.min(limit, 100)).map(row => ({ ...row, about: about(state, row) }));
    return { total: rows.length, rows: page,
        pending: state.pending };
}
// Batches look up hundreds of inputs among ~10k rows: index each row list once.
const rowIndexes = new WeakMap(); // rows -> Map(key -> row)
function rowByKey(rows, item) {
    let index = rowIndexes.get(rows);
    if (!index) {
        index = new Map();
        for (const row of rows) {
            const rowKey = key(row.kind, row.id, row.lang, row.text);
            if (!index.has(rowKey)) index.set(rowKey, row); // the first, as find() did
        }
        rowIndexes.set(rows, index);
    }
    return index.get(key(item.kind, item.id, item.lang, item.text));
}
function selectRow(state, input) {
    const row = rowByKey(state.rows, input);
    if (!row) fail('표현이 삭제되거나 변경됐습니다. 목록을 다시 불러오세요.', 409);
    return row;
}
function reviewValue(row, input, actor) {
    return { kind: row.kind, entity_id: row.id, lang: row.lang, expression: row.text,
        source_signature: row.sourceSignature, role: input.role, policy: input.policy,
        note: input.note.trim(), reviewed_by: actor };
}
function buildIndexes(base, records, reviews, lang) {
    return { ...base, term: builders.term.buildTermLinkIndex(records.term, { lang, reviews, yieldTo: topicStrings(base.topic) }),
        event: builders.event.buildEventLinkIndex(records.event, { lang, reviews }),
        doc: builders.doc.buildDocLinkIndex(records.doc, { lang, reviews }) };
}
async function previewLinks(input) {
    const state = await loadState();
    const row = selectRow(state, input);
    validateDecision(row, input, state.rows);
    const value = reviewValue(row, input, 'preview');
    const afterReviews = new Map(state.reviews);
    afterReviews.set(key(row.kind, row.id, row.lang, row.text), value);
    const base = await getLinkIndexes(row.lang);
    const before = buildIndexes(base, state.records, state.reviews, row.lang);
    const after = buildIndexes(base, state.records, afterReviews, row.lang);
    const passages = [];
    function add(where, text, options, url) {
        if (text && normalize(text, row.lang).includes(normalize(row.text, row.lang))) passages.push({ where, text, options, url });
    }
    for (const kind of ['term', 'event']) for (const record of state.records[kind]) {
        const options = { surface: kind, exclude: { [kind]: record.id,
            ...(kind === 'term' && record.sameSubjectEvent ? { event: record.sameSubjectEvent.id } : {}) }, ...pageLinkOptions(record, row.lang) };
        const url = '/commulingo/' + (kind === 'term' ? 'terms/' : 'events/') + record.id;
        for (const field of ['definition', 'summary', 'question', 'outcome', 'body']) add(kind + ':' + record.id + '/' + field, recordText(kind, record, field, row.lang), options, url);
        for (const [i, item] of (record.timeline || []).entries()) add(kind + ':' + record.id + '/timeline/' + i, item.body?.[row.lang], options, url);
    }
    const people = state.people;
    for (const person of people.people || []) for (const field of ['epithet', 'moment', 'bio']) add('person:' + person.id + '/' + field, person[field]?.[row.lang], { surface: 'person', exclude: { person: person.id }, ...pageLinkOptions(person, row.lang) }, '/commulingo/people/' + person.id);
    for (const [id, sections] of Object.entries(people.sections || {})) for (const section of sections) add('person:' + id + '/' + section.slug, section.body?.[row.lang], { surface: 'person', exclude: { person: id }, ...pageLinkOptions((people.people || []).find(person => person.id === id), row.lang) }, '/commulingo/people/' + id);
    for (const doc of state.records.doc) {
        if ((doc.docLang || 'ko') !== row.lang) continue;
        add('doc:' + doc.id, getCommuLingoDocContent(doc)?.html, { surface: 'doc', doc, html: true, exclude: { doc: doc.id }, blockStrings: doc.noAutoLink }, '/commulingo/docs/' + doc.id);
    }
    const reports = state.reports;
    for (const report of reports) add('report:' + report.slug, report.markdown, { surface: 'report' }, '/reports/' + report.slug);
    // Bound rendering work, not silently the declared coverage. Every sample uses
    // the shipping renderer on the whole reading unit, with exclusions intact.
    const samples = passages.slice(0, 12).map(passage => {
        const oldLinks = renderLinkedContent(passage.text, before, passage.options).links;
        const newLinks = renderLinkedContent(passage.text, after, passage.options).links;
        const plain = passage.text.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
        const at = Math.max(0, plain.toLowerCase().indexOf(row.text.toLowerCase()));
        return { where: passage.where, url: passage.url, excerpt: plain.slice(Math.max(0, at - 120), at + row.text.length + 180),
            before: oldLinks, after: newLinks, changed: JSON.stringify(oldLinks) !== JSON.stringify(newLinks) };
    });
    // Drop expired previews; cap memory even when a client never saves.
    for (const [token, item] of previews) if (item.expires < Date.now()) previews.delete(token);
    if (previews.size >= 100) previews.delete(previews.keys().next().value);
    const token = randomUUID();
    previews.set(token, { input: { kind: row.kind, id: row.id, lang: row.lang, text: row.text, role: input.role, policy: input.policy, note: input.note }, revision: state.revision, expires: Date.now() + 15 * 60000 });
    return { token, row, samples, matchedPassages: passages.length, sampledPassages: samples.length,
        coverage: '용어·사건·인물·참고 문헌·공개 보고서. 최대 12개 본문 단위를 표본으로 표시하며 학습 콘텐츠는 포함하지 않습니다.' };
}
async function saveReview(token, actor) {
    const preview = previews.get(token);
    if (!preview || preview.expires < Date.now()) fail('미리보기가 만료됐습니다. 다시 확인하세요.', 409);
    const value = await transaction(async client => {
        const state = await loadState(client);
        if (state.revision !== preview.revision) fail(REVISION_CHANGED, 409, 'revision_changed');
        const row = selectRow(state, preview.input);
        validateDecision(row, preview.input, state.rows);
        const value = reviewValue(row, preview.input, actor);
        const old = state.reviews.get(key(row.kind, row.id, row.lang, row.text)) || null;
        await persistReview(client, row, old, value);
        return value;
    }, REVIEW_TX);
    previews.delete(token);
    await refreshLinkReviews();
    return value;
}
async function persistReview(client, row, old, value) {
        await client.query(`INSERT INTO commulingo_link_reviews (kind,entity_id,lang,expression,source_signature,role,policy,note,reviewed_by)
            VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9) ON CONFLICT (kind,entity_id,lang,expression) DO UPDATE
            SET source_signature=EXCLUDED.source_signature,role=EXCLUDED.role,policy=EXCLUDED.policy,note=EXCLUDED.note,reviewed_by=EXCLUDED.reviewed_by,updated_at=NOW()`,
        [value.kind, value.entity_id, value.lang, value.expression, value.source_signature, value.role, value.policy, value.note, value.reviewed_by]);
        await client.query('INSERT INTO commulingo_link_review_history (kind,entity_id,lang,expression,before_value,after_value) VALUES ($1,$2,$3,$4,$5::jsonb,$6::jsonb)',
            [row.kind, row.id, row.lang, row.text, JSON.stringify(old), JSON.stringify(value)]);
}
// A batch previews one final policy set and commits against the same corpus revision.
// Each expression retains the existing twelve-passage coverage; shared passages are
// rendered only once per language instead of once per overlapping expression.
// samples: false skips that corpus scan (the MCP tool never shows the samples;
// it was most of a 27 s apply); validation and the revision token are the same.
// state: a loadState() result the caller just read (saves one ~4 s load);
// saveReviews still compares the revision against the state it locks.
async function previewReviews(inputs, { samples = true, state: given } = {}) {
    if (!Array.isArray(inputs) || !inputs.length || inputs.length > 1000) fail('검토 항목은 1~1000개여야 합니다.');
    const state = given || await loadState();
    const selected = inputs.map(input => ({ row: selectRow(state, input), input }));
    if (new Set(selected.map(({ row }) => key(row.kind, row.id, row.lang, row.text))).size !== selected.length) fail('검토 표현이 중복됐습니다.');
    const afterReviews = new Map(state.reviews);
    for (const { row, input } of selected) afterReviews.set(key(row.kind, row.id, row.lang, row.text), reviewValue(row, input, 'preview'));
    const finalRows = catalogue(state.records, afterReviews);
    for (const { row, input } of selected) validateDecision(rowByKey(finalRows, row), input, finalRows);
    const results = selected.map(({ row }) => ({ row, samples: [], matchedPassages: 0, sampledPassages: 0 }));
    for (const lang of samples ? ['ko', 'en'] : []) {
        const candidates = results.filter(result => result.row.lang === lang).map(result => ({ result, needle: normalize(result.row.text, lang) }));
        if (!candidates.length) continue;
        const passages = [];
        function add(where, text, options, url) {
            if (!text) return;
            const normalized = normalize(text, lang);
            const matches = candidates.filter(c => normalized.includes(c.needle));
            if (matches.length) passages.push({ where, text, options, url, matches });
        }
        for (const kind of ['term', 'event']) for (const record of state.records[kind]) {
            const options = { surface: kind, exclude: { [kind]: record.id, ...(kind === 'term' && record.sameSubjectEvent ? { event: record.sameSubjectEvent.id } : {}) }, ...pageLinkOptions(record, lang) };
            const url = '/commulingo/' + (kind === 'term' ? 'terms/' : 'events/') + record.id;
            for (const field of ['definition', 'summary', 'question', 'outcome', 'body']) add(kind + ':' + record.id + '/' + field, recordText(kind, record, field, lang), options, url);
            for (const [i, item] of (record.timeline || []).entries()) add(kind + ':' + record.id + '/timeline/' + i, item.body?.[lang], options, url);
        }
        for (const person of state.people.people || []) for (const field of ['epithet', 'moment', 'bio']) add('person:' + person.id + '/' + field, person[field]?.[lang], { surface: 'person', exclude: { person: person.id }, ...pageLinkOptions(person, lang) }, '/commulingo/people/' + person.id);
        for (const [id, sections] of Object.entries(state.people.sections || {})) for (const section of sections) add('person:' + id + '/' + section.slug, section.body?.[lang], { surface: 'person', exclude: { person: id }, ...pageLinkOptions((state.people.people || []).find(person => person.id === id), lang) }, '/commulingo/people/' + id);
        for (const doc of state.records.doc) if ((doc.docLang || 'ko') === lang) add('doc:' + doc.id, getCommuLingoDocContent(doc)?.html, { surface: 'doc', doc, html: true, exclude: { doc: doc.id }, blockStrings: doc.noAutoLink }, '/commulingo/docs/' + doc.id);
        for (const report of state.reports) add('report:' + report.slug, report.markdown, { surface: 'report' }, '/reports/' + report.slug);
        const base = await getLinkIndexes(lang);
        const before = buildIndexes(base, state.records, state.reviews, lang);
        const after = buildIndexes(base, state.records, afterReviews, lang);
        for (const passage of passages) {
            for (const { result } of passage.matches) result.matchedPassages++;
            const sampled = passage.matches.filter(({ result }) => result.samples.length < 12);
            if (!sampled.length) continue;
            const oldLinks = renderLinkedContent(passage.text, before, passage.options).links;
            const newLinks = renderLinkedContent(passage.text, after, passage.options).links;
            const plain = passage.text.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
            for (const { result } of sampled) {
                const at = Math.max(0, plain.toLowerCase().indexOf(result.row.text.toLowerCase()));
                result.samples.push({ where: passage.where, url: passage.url, excerpt: plain.slice(Math.max(0, at - 120), at + result.row.text.length + 180), before: oldLinks, after: newLinks, changed: JSON.stringify(oldLinks) !== JSON.stringify(newLinks) });
                result.sampledPassages++;
            }
        }
    }
    for (const [token, item] of previews) if (item.expires < Date.now()) previews.delete(token);
    if (previews.size >= 100) previews.delete(previews.keys().next().value);
    const token = randomUUID();
    const cleanInputs = selected.map(({ row, input }) => ({ kind: row.kind, id: row.id, lang: row.lang, text: row.text, role: input.role, policy: input.policy, note: input.note }));
    previews.set(token, { inputs: cleanInputs, revision: state.revision, expires: Date.now() + 15 * 60000 });
    return { token, results, coverage: '용어·사건·인물·참고 문헌·공개 보고서. 표현별 최대 12개 본문 표본, 학습 콘텐츠 제외.' };
}
// withRows: also return the catalogue rows as saved, so a caller can verify
// the outcome without loading the whole state again.
async function saveReviews(token, actor, { withRows = false } = {}) {
    const preview = previews.get(token);
    if (!preview?.inputs || preview.expires < Date.now()) fail('일괄 미리보기가 만료됐습니다. 다시 확인하세요.', 409);
    const values = await transaction(async client => {
        const state = await loadState(client);
        if (state.revision !== preview.revision) fail(REVISION_CHANGED, 409, 'revision_changed');
        const selected = preview.inputs.map(input => ({ row: selectRow(state, input), input }));
        const afterReviews = new Map(state.reviews);
        for (const { row, input } of selected) afterReviews.set(key(row.kind, row.id, row.lang, row.text), reviewValue(row, input, actor));
        const finalRows = catalogue(state.records, afterReviews);
        for (const { row, input } of selected) validateDecision(rowByKey(finalRows, row), input, finalRows);
        const values = [];
        for (const { row, input } of selected) {
            const value = reviewValue(row, input, actor);
            const old = state.reviews.get(key(row.kind, row.id, row.lang, row.text)) || null;
            await persistReview(client, row, old, value);
            values.push(value);
        }
        return withRows ? { values, rows: finalRows } : values;
    }, REVIEW_TX);
    previews.delete(token);
    await refreshLinkReviews();
    return values;
}

// Rejecting an expression removes it from the entry: a wrong or non-standard
// alias should neither link nor be searchable. Only aliases and explicit link
// expressions are data that can go; a headword or title has to be renamed in
// the entry itself. The review row goes too, and the history keeps the reason.
async function rejectExpression(input, actor) {
    const { kind, id, lang, text } = input || {};
    if (!['term', 'event', 'doc'].includes(kind) || !['ko', 'en'].includes(lang)
        || typeof id !== 'string' || typeof text !== 'string' || !text) fail('반려할 표현이 올바르지 않습니다.');
    const note = typeof input.note === 'string' ? input.note.trim() : '';
    if (note.length < 12 || note.length > 2000) fail('반려 근거를 12~2000자로 작성하세요.');
    const keep = list => (list || []).filter(value => value !== text);
    const keepExpressions = list => (list || []).filter(value => !(value.lang === lang && value.text === text));
    await transaction(async client => {
        let docPatch = null;
        if (kind === 'term') {
            const term = (await client.query('SELECT term_ko, term_en, link_expressions FROM commulingo_terms WHERE id=$1 FOR UPDATE', [id])).rows[0];
            if (!term) fail('용어를 찾을 수 없습니다.', 404);
            const aliases = (await client.query('SELECT alias FROM commulingo_term_aliases WHERE term_id=$1 AND lang=$2', [id, lang])).rows.map(row => row.alias);
            const record = { term: { ko: term.term_ko, en: term.term_en }, aliases: { [lang]: aliases }, linkExpressions: term.link_expressions || [] };
            if (!['alias', 'expression'].includes(expressionSource('term', record, lang, text))) fail('표제어는 반려할 수 없습니다. 용어의 표제어를 고치세요.');
            await client.query('DELETE FROM commulingo_term_aliases WHERE term_id=$1 AND lang=$2 AND alias=$3', [id, lang, text]);
            const expressions = keepExpressions(term.link_expressions);
            if (expressions.length !== (term.link_expressions || []).length) {
                await client.query('UPDATE commulingo_terms SET link_expressions=$2::jsonb WHERE id=$1', [id, JSON.stringify(expressions)]);
            }
            await writeRevision(client, 'term', id, 'reject link expression', { lang, expression: text, note }, actor);
        } else if (kind === 'event') {
            const event = (await client.query('SELECT link_expressions FROM commulingo_history_events WHERE id=$1 FOR UPDATE', [id])).rows[0];
            if (!event) fail('사건을 찾을 수 없습니다.', 404);
            const expressions = keepExpressions(event.link_expressions);
            if (expressions.length === (event.link_expressions || []).length) fail('사건 제목에서 나온 표현은 반려할 수 없습니다. 사건 제목을 고치세요.');
            await client.query('UPDATE commulingo_history_events SET link_expressions=$2::jsonb WHERE id=$1', [id, JSON.stringify(expressions)]);
            await writeRevision(client, 'history_event', id, 'reject link expression', { lang, expression: text, note }, actor);
        } else {
            // From the row itself, locked: the in-memory list may be a minute
            // old, and the patch below replaces these lists whole.
            const row = await require('./docs-db').readDocRow(id, { client, forUpdate: true });
            if (!row) fail('문헌을 찾을 수 없습니다.', 404);
            const doc = row.entry || {};
            const aliases = { ...(doc.aliases || {}), [lang]: keep(doc.aliases?.[lang]) };
            const expressions = keepExpressions(doc.linkExpressions);
            if (aliases[lang].length === (doc.aliases?.[lang] || []).length && expressions.length === (doc.linkExpressions || []).length) {
                fail('문헌 제목에서 나온 표현은 반려할 수 없습니다.');
            }
            docPatch = { aliases, ...(expressions.length !== (doc.linkExpressions || []).length ? { linkExpressions: expressions } : {}) };
        }
        const old = (await client.query('DELETE FROM commulingo_link_reviews WHERE kind=$1 AND entity_id=$2 AND lang=$3 AND expression=$4 RETURNING *',
            [kind, id, lang, text])).rows[0] || null;
        await client.query('INSERT INTO commulingo_link_review_history (kind,entity_id,lang,expression,before_value,after_value) VALUES ($1,$2,$3,$4,$5::jsonb,$6::jsonb)',
            [kind, id, lang, text, JSON.stringify(old), JSON.stringify({ rejected: true, note, reviewed_by: actor })]);
        if (docPatch) await updateDocMeta(id, docPatch, { actor, client, note: `reject link expression ${lang}:${text}` });
    }, { ...REVIEW_TX, lock: ['commulingo-link-review', 'commulingo-editorial-write'] });
    if (kind === 'term') await loadCommuLingoTerms({ fresh: true });
    if (kind === 'event') await loadCommuLingoHistoryEvents({ fresh: true });
    if (kind === 'doc') await refreshCommuLingoDocs();
    await refreshLinkReviews();
    return { kind, id, lang, text, removed: true };
}

module.exports = { isRevisionChanged, loadState, corpusRevision, revisionTables, listReviews, rejectExpression, previewLinks, saveReview, previewReviews, saveReviews, buildIndexes };
