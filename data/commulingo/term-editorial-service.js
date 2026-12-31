const { createHash } = require('node:crypto');
const { withTransaction, writeRevision } = require('./admin-tx');
const { readSnapshot } = require('./read-snapshot');
const { badRequest, requireId } = require('./people-admin-fields');
const { sourcesFor, wordingOnly } = require('./person-editorial-policy');
const { assertExpectedRevision } = require('./people-edit-version');
const contract = require('./term-editorial-contract.json');
const { listEditorialNotes, saveEditorialNote } = require('./editorial-notes');
const { carryLinkReviews } = require('./link-review-carry');
const { periodColumns, periodOrNull, periodValues, PERIOD_COLUMNS } = require('./career-period');
const { normalizeKoreanQuotes } = require('./korean-quotes');
const { assertKnownIndicators } = require('./indicators');
const { termPeriodLabelProblems } = require('./term-period-label');
const { blurbProblem, termDescription } = require('./term-blurb');
const { PEOPLE_RELATIONS_GUIDE, peopleRelationsOf } = require('./term-person-relation');

const columns = {
    original: 'original', category: 'category', region: 'region', parentId: 'parent_id', sortOrder: 'sort_order',
};
// The period is the career-period shape, stored as columns (migration 364);
// a label replaces the numbers only where they cannot say it. The free-text
// remark beside the years (periodNote) was removed on 2026-11-27 (owner's
// decision, migration 386): a fact about the dates goes in the body.
// blurb (migration 390) is the one-sentence definition, definition the
// summary after it; the two never overlap (term-blurb.js).
const localized = { term: 'term', blurb: 'blurb', definition: 'definition', body: 'body' };
const allowed = new Set([...Object.keys(columns), ...Object.keys(localized), 'period',
    'id', 'sources', 'removeSources', 'aliases', 'people', 'peopleRelations', 'events', 'evidence', 'expectedRevision', 'carryLinkReviews', 'wordingOnly']);

async function readTermEditorial(id, options = {}) {
    if (!options.client) return readSnapshot(client => readTermEditorial(id, { client }));
    const client = options.client;
    const { rows } = await client.query('SELECT * FROM commulingo_terms WHERE id=$1', [id]);
    if (!rows.length) return null;
    const raw = rows[0], result = { id, sources: raw.sources || [] };
    const state = { row: raw };
    for (const [field, column] of Object.entries(columns)) result[field] = raw[column];
    for (const [field, prefix] of Object.entries(localized)) result[field] = { ko: raw[`${prefix}_ko`] || '', en: raw[`${prefix}_en`] || '' };
    result.period = periodOrNull(raw);
    result.aliases = { ko: [], en: [] };
    state.aliases = (await client.query('SELECT * FROM commulingo_term_aliases WHERE term_id=$1 ORDER BY lang,alias', [id])).rows;
    for (const row of state.aliases) result.aliases[row.lang]?.push(row.alias);
    for (const [field, table, column] of [['people','commulingo_term_people','person_id'], ['events','commulingo_term_events','event_id']]) {
        state[field] = (await client.query(`SELECT * FROM ${table} WHERE term_id=$1 ORDER BY ${column}`, [id])).rows;
        result[field] = state[field].map(row => row[column]);
    }
    // What each person has to do with the entry (migration 403); written with
    // registry_edit term_person_relation_set, outside the revision.
    result.peopleRelations = state.people.filter(row => row.relation_ko).map(row => ({
        personId: row.person_id, relation: { ko: row.relation_ko, en: row.relation_en },
        ...(row.note_ko ? { note: { ko: row.note_ko, en: row.note_en } } : {}),
        ...(row.portrayed ? { portrayed: true } : {}),
    }));
    // The people a work shows (migration 407), with or without a relation line.
    result.portrayedPeople = state.people.filter(row => row.portrayed).map(row => row.person_id);
    state.people = state.people.map(({ term_id, person_id, sort_order }) => ({ term_id, person_id, sort_order }));
    state.relations = (await client.query('SELECT * FROM commulingo_term_relations WHERE term_id=$1 OR related_id=$1 ORDER BY term_id,related_id', [id])).rows;
    // Undirected; written with registry_edit term_relation_add/remove.
    result.related = state.relations.map(row => row.term_id === id ? row.related_id : row.term_id);
    result.revision = `v1-${createHash('sha256').update(JSON.stringify(state)).digest('hex')}`;
    // The facts of a work (migration 398); written with registry_edit term_work_set, outside the revision.
    result.work = (await client.query('SELECT kind, creators, parts, links, plot FROM commulingo_works WHERE term_id=$1', [id])).rows[0] || null;
    result.evidence = (await client.query('SELECT * FROM commulingo_term_evidence WHERE term_id=$1 ORDER BY id', [id])).rows;
    result.enrichment = (await client.query('SELECT * FROM commulingo_term_enrichment WHERE term_id=$1 ORDER BY topic', [id])).rows;
    result.notes = await listEditorialNotes(client, 'term', id);
    return result;
}

function validateFields(fields, current, action, sources) {
    if (Object.hasOwn(fields, 'periodNote')) throw badRequest('periodNote was removed (2026-11-27): write a fact about the dates in the body; period.label only replaces numbers that cannot say it');
    const unknown = Object.keys(fields).filter(key => !allowed.has(key));
    if (unknown.length) throw badRequest(`unknown term field ${unknown.join(', ')}; allowed: ${[...allowed].join(', ')}`);
    const merged = { ...(current || {}), ...fields };
    for (const field of contract.localized) {
        const value = fields[field];
        if (value !== undefined) {
            if (!value || typeof value !== 'object' || Array.isArray(value)
                || Object.keys(value).some(k => !['ko','en'].includes(k) || typeof value[k] !== 'string')) throw badRequest(`${field} must contain ko/en text`);
            // [P12] is a pipeline passage id, not a citation readers can follow (migration 290).
            for (const lang of Object.keys(value)) if (/\[P\d+/.test(value[lang])) throw badRequest(`${field}.${lang} contains source markers like [P12]; remove them`);
            // Korean prose quotes follow the NIKL rules (korean-quotes.js); the headword is not prose.
            if (field !== 'term' && typeof value.ko === 'string') value.ko = normalizeKoreanQuotes(value.ko);
            // {{indicator:<id>}} must name a stored series or a derived figure (indicators.js).
            assertKnownIndicators(field, value);
            merged[field] = { ...(current?.[field] || {}), ...value };
        }
    }
    // The blurb: one line, one sentence, a statement, 100 ko / 220 en
    // characters (the history events' check, event-blurb.js), in both languages
    // or neither.
    if (fields.blurb !== undefined) for (const lang of ['ko','en']) {
        const problem = blurbProblem(merged.blurb?.[lang], lang);
        if (problem) throw badRequest(`blurb.${lang}: ${problem}`);
    }
    if (!merged.blurb?.ko?.trim() !== !merged.blurb?.en?.trim()) throw badRequest('blurb needs both languages or neither');
    // limits.definition caps the whole description, blurb and definition
    // together, so moving the first sentence into the blurb neither frees nor
    // costs room; a definition may then be short, or empty beside a blurb.
    const description = termDescription(merged);
    ['ko','en'].forEach((lang,index) => {
        const max = contract.limits.definition[index], length = [...description[lang]].length;
        if (length > max) throw badRequest(`definition.${lang} (with the blurb) is ${length} characters, over the ${max} limit by ${length - max}`);
    });
    if (!merged.term?.ko?.trim() || !merged.term?.en?.trim()) throw badRequest('term requires both languages');
    if (!description.ko.trim() || !description.en.trim()) throw badRequest('definition requires both languages (a blurb alone counts)');
    // The period is columns, never text: null for an undated term.
    if (fields.period !== undefined && fields.period !== null) {
        merged.periodColumns = periodColumns(fields.period, 'period');
        const labelProblems = fields.period.label ? termPeriodLabelProblems(fields.period.label) : [];
        if (labelProblems.length) throw badRequest(`period.label replaces only numbers that cannot say the period (several spans, centuries, 개념, 냉전기); these words are a remark, so put the fact in the body and the dates in start/end: ${labelProblems.join(', ')}`);
    }
    if (merged.sortOrder != null && !Number.isInteger(merged.sortOrder)) throw badRequest('sortOrder must be integer or null');
    if (!merged.category || typeof merged.category !== 'string') throw badRequest('category required');
    if (merged.region != null && (typeof merged.region !== 'string' || !merged.region)) throw badRequest('region must be a region id or null');
    if (fields.id !== undefined && fields.id !== merged.id) throw badRequest('id mismatch');
    if (fields.original !== undefined && typeof fields.original !== 'string') throw badRequest('original must be text');
    if (fields.carryLinkReviews !== undefined && typeof fields.carryLinkReviews !== 'boolean') throw badRequest('carryLinkReviews must be boolean');
    if (fields.aliases !== undefined && (!fields.aliases || typeof fields.aliases !== 'object'
        || Array.isArray(fields.aliases) || Object.entries(fields.aliases).some(([lang,values]) =>
            !['ko','en'].includes(lang) || !Array.isArray(values) || values.some(v => typeof v !== 'string' || !v.trim())))) throw badRequest('invalid aliases');
    for (const field of ['people','events']) if (fields[field] !== undefined &&
        (!Array.isArray(fields[field]) || fields[field].some(v => typeof v !== 'string' || !v))) throw badRequest(`invalid ${field}`);
    merged.peopleRelations = peopleRelationsOf(fields, current);
    if (fields.people !== undefined) {
        const described = new Set(merged.peopleRelations.map(entry => entry.personId));
        const known = new Set(current?.people || []);
        const bare = [...new Set(fields.people)].filter(personId => !known.has(personId) && !described.has(personId));
        if (bare.length) throw badRequest(`peopleRelations required for the people this edit adds (${bare.join(', ')}): ${PEOPLE_RELATIONS_GUIDE}`);
    }
    const evidence = fields.evidence || [];
    const edited = Object.keys(fields).filter(key => !['evidence', 'expectedRevision', 'removeSources', 'carryLinkReviews'].includes(key));
    // The blurb has no evidence field of its own: definition evidence covers
    // it, and an update that sends the blurb needs none, whatever it changes
    // (owner, 2026-11-29). Without a blurb in the edit, and on create, the
    // definition needs evidence as before.
    const touchesDescription = Object.hasOwn(fields, 'blurb') || Object.hasOwn(fields, 'definition');
    const blurbUpdate = action === 'update' && Object.hasOwn(fields, 'blurb');
    const descriptionChanged = touchesDescription && !blurbUpdate;
    const sends = field => Object.hasOwn(fields, field) || (field === 'definition' && Object.hasOwn(fields, 'blurb'));
    // A wording fix states no new fact (person-editorial-policy.js wordingOnly).
    const required = wordingOnly(fields, 'term', action) ? []
        : contract.factFields.filter(field => (field === 'definition' ? descriptionChanged : Object.hasOwn(fields, field)));
    require('./evidence-check').assertEvidence(evidence, { sources, required,
        allowed: sends, allowedLabel: `only the fields this edit sends (${edited.concat(sends('definition') && !edited.includes('definition') ? ['definition'] : []).join(', ') || 'none'})` },
    missing => (missing ? `evidence required for ${missing}` : 'invalid field evidence'));
    // Sources otherwise only accumulate, so a wrong URL added by mistake (a
    // 404, another subject's page) could never leave the term. removeSources
    // names stored URLs to drop; one this edit cites again, or one still quoted
    // in the text, stays and refuses the edit instead.
    if (fields.removeSources !== undefined) {
        const remove = fields.removeSources;
        if (action !== 'update') throw badRequest('removeSources applies to updates only');
        if (!Array.isArray(remove) || !remove.length || remove.some(v => typeof v !== 'string' || !v)) throw badRequest('removeSources must list source URLs');
        for (const url of remove) {
            if (!(current?.sources || []).includes(url)) throw badRequest(`removeSources: ${url} is not a stored source`);
            if (sources.includes(url)) throw badRequest(`removeSources: ${url} is also cited by this edit`);
            for (const field of ['blurb','definition','body']) for (const lang of ['ko','en'])
                if ((merged[field]?.[lang] || '').includes(url)) throw badRequest(`removeSources: ${url} is still cited in ${field}.${lang}`);
        }
        if (!(current.sources || []).some(url => !remove.includes(url)) && !sources.length) throw badRequest('removeSources would leave the term without sources');
    }
    return merged;
}

async function save(client, id, fields, current, action, actor, sources) {
    if (fields.id !== undefined && fields.id !== id) throw badRequest('id mismatch');
    const value = validateFields({ ...fields, id }, current, action, sources);
    const category = await client.query('SELECT id FROM commulingo_term_categories WHERE id=$1', [value.category]);
    if (!category.rows.length) throw badRequest('unknown category');
    if (value.region) {
        const region = await client.query('SELECT id FROM commulingo_term_regions WHERE id=$1', [value.region]);
        if (!region.rows.length) throw badRequest('unknown region');
    }
    if (value.parentId) {
        const parent = (await client.query('SELECT parent_id FROM commulingo_terms WHERE id=$1', [value.parentId])).rows[0];
        const children = (await client.query('SELECT id FROM commulingo_terms WHERE parent_id=$1 LIMIT 1', [id])).rows;
        if (value.parentId===id || !parent || parent.parent_id || children.length) throw badRequest('terms support one nesting level');
    }
    const names = [value.term.ko,value.term.en,...Object.values(value.aliases || {}).flat()];
    const collision = await client.query(`SELECT id FROM commulingo_terms WHERE id!=$1 AND
        (lower(btrim(term_ko))=ANY($2) OR lower(btrim(term_en))=ANY($2))
        UNION SELECT term_id FROM commulingo_term_aliases WHERE term_id!=$1 AND lower(btrim(alias))=ANY($2)`,
        [id,names.map(n => n.trim().toLowerCase())]);
    if (collision.rows.length) throw badRequest('term name or alias already belongs to another entry');
    if (action==='create') await client.query(`INSERT INTO commulingo_terms
        (id,term_ko,term_en,blurb_ko,blurb_en,definition_ko,definition_en,category,sort_order)
        VALUES ($1,$2,$3,$4,$5,$6,$7,$8,(SELECT COALESCE(max(sort_order),0)+10 FROM commulingo_terms))`,
        [id,value.term.ko,value.term.en,value.blurb?.ko || '',value.blurb?.en || '',value.definition?.ko || '',value.definition?.en || '',value.category]);
    const sets = [], params = [id];
    const set = (column,v) => { params.push(v); sets.push(`${column}=$${params.length}`); };
    for (const [field,column] of Object.entries(columns)) if (Object.hasOwn(fields,field)) set(column,fields[field]);
    for (const [field,prefix] of Object.entries(localized)) if (Object.hasOwn(fields,field)) {
        set(`${prefix}_ko`,value[field].ko); set(`${prefix}_en`,value[field].en);
    }
    if (Object.hasOwn(fields,'period')) {
        const vals = value.periodColumns ? periodValues(value.periodColumns) : PERIOD_COLUMNS.map(column => (column === 'ongoing' ? false : null));
        PERIOD_COLUMNS.forEach((column, i) => set(column, vals[i]));
    }
    if (fields.removeSources !== undefined) {
        const cited = await client.query('SELECT DISTINCT source FROM commulingo_term_evidence WHERE term_id=$1 AND source=ANY($2)',[id,fields.removeSources]);
        if (cited.rows.length) throw badRequest(`removeSources: ${cited.rows.map(r => r.source).join(', ')} backs recorded evidence`);
    }
    const kept = (current?.sources || []).filter(url => !(fields.removeSources || []).includes(url));
    set('sources',JSON.stringify([...new Set([...kept,...sources])]));
    await client.query(`UPDATE commulingo_terms SET ${sets.join(',')},updated_at=now() WHERE id=$1`,params);
    if (fields.aliases !== undefined || action==='create') {
        await client.query('DELETE FROM commulingo_term_aliases WHERE term_id=$1',[id]);
        for (const [lang,values] of Object.entries(fields.aliases || { ko:[value.term.ko], en:[value.term.en] })) {
            for (const [index,alias] of [...new Set(values)].entries()) await client.query(
                'INSERT INTO commulingo_term_aliases(term_id,lang,alias,sort_order) VALUES ($1,$2,$3,$4)',[id,lang,alias,index]);
        }
    }
    for (const [field,table,column] of [['people','commulingo_term_people','person_id'],['events','commulingo_term_events','event_id']]) {
        if (fields[field]===undefined) continue;
        const others = [...new Set(fields[field])];
        // An id that does not exist is the caller's to fix (it used to surface
        // as a foreign-key failure, a 500 that stopped a batch at that item).
        const source = field === 'people' ? 'commulingo_people' : 'commulingo_history_events';
        const known = new Set((await client.query(`SELECT id FROM ${source} WHERE id = ANY($1::text[])`, [others])).rows.map(row => row.id));
        const absent = others.filter(other => !known.has(other));
        if (absent.length) throw badRequest(`${field}: no such ${field === 'people' ? 'person' : 'event'} id ${absent.join(', ')}`);
        // A person who stays keeps the row: the relation text (migration 403)
        // is not part of this list and must survive a reorder.
        const keep = field === 'people';
        await client.query(`DELETE FROM ${table} WHERE term_id=$1${keep ? ` AND NOT (${column} = ANY($2::text[]))` : ''}`, keep ? [id,others] : [id]);
        for (const [index,other] of others.entries()) await client.query(
            `INSERT INTO ${table}(term_id,${column},sort_order) VALUES ($1,$2,$3)${keep
                ? ` ON CONFLICT (term_id,${column}) DO UPDATE SET sort_order=EXCLUDED.sort_order` : ''}`,[id,other,index]);
    }
    for (const entry of value.peopleRelations) await client.query(
        `UPDATE commulingo_term_people SET relation_ko=$3, relation_en=$4, note_ko=$5, note_en=$6, portrayed=COALESCE($7::boolean, portrayed)
            WHERE term_id=$1 AND person_id=$2`,
        [id, entry.personId, entry.relation.ko, entry.relation.en, entry.note?.ko ?? null, entry.note?.en ?? null, entry.portrayed ?? null]);
    const after = await readTermEditorial(id,{client});
    // carryLinkReviews: the headword was respelled, not repurposed, so link
    // reviews valid under the old headword stay valid (link-review-carry.js).
    if (fields.carryLinkReviews && current) {
        const renames = Object.fromEntries(['ko','en'].filter(lang => current.term[lang] !== after.term[lang]).map(lang => [lang, current.term[lang]]));
        const linkExpressions = (await client.query('SELECT link_expressions FROM commulingo_terms WHERE id=$1',[id])).rows[0].link_expressions || [];
        await carryLinkReviews(client,'term',{ id, term: after.term, aliases: after.aliases, linkExpressions },renames,actor);
    }
    for (const e of fields.evidence || []) await client.query(`INSERT INTO commulingo_term_evidence
        (term_id,field,claim,source,locator,excerpt,stance,revision,changed_by) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)`,
        [id,e.field,e.claim,e.source,e.locator,e.excerpt || '',e.stance || 'supports',after.revision,actor]);
    await client.query("UPDATE commulingo_term_enrichment SET status='open',review_after=now(),updated_at=now() WHERE term_id=$1",[id]);
    await writeRevision(client,'term',id,`${action} term`,{before:current,after},actor);
    return after;
}

// Where a retired glossary id now points: another term id, `event:<id>` or
// `person:<id>` (routes/commulingo-terms.js follows all three).
async function assertRedirectTarget(client, target, id) {
    const text = String(target || '').trim();
    const [, kind, toId] = text.match(/^(?:(event|person):)?([a-z0-9][a-z0-9-]*)$/) || [];
    if (!toId || toId === id) throw badRequest('redirectTo must be a term id, event:<id> or person:<id>, not the deleted term');
    const table = { event: 'commulingo_history_events', person: 'commulingo_people' }[kind] || 'commulingo_terms';
    if (!(await client.query(`SELECT 1 FROM ${table} WHERE id=$1`, [toId])).rowCount) throw badRequest(`redirectTo ${text} does not exist`);
    return text;
}

// Everything that still names the term and is not removed with its row. A
// delete is refused while any is left, so a merge moves them first.
async function termReferences(client, id) {
    const href = `%/commulingo/terms/${id}"%`;
    const checks = [
        ['child term', 'SELECT id FROM commulingo_terms WHERE parent_id=$1', [id]],
        ['event term_links', "SELECT id FROM commulingo_history_events WHERE term_links::text LIKE '%\"'||$1||'\"%'", [id]],
        ['term page term_links', "SELECT id FROM commulingo_terms WHERE id<>$1 AND term_links::text LIKE '%\"'||$1||'\"%'", [id]],
        ['person page term_links', "SELECT id FROM commulingo_people WHERE term_links::text LIKE '%\"'||$1||'\"%'", [id]],
        ['office term_ids', 'SELECT id FROM commulingo_offices WHERE $1 = ANY(term_ids)', [id]],
        ['position collection term_ids', 'SELECT id FROM commulingo_person_collections WHERE $1 = ANY(term_ids)', [id]],
        ['document entry', "SELECT id FROM commulingo_docs WHERE entry->'terms' ? $1", [id]],
        ['document termLinks', "SELECT id FROM commulingo_docs WHERE (entry->'termLinks')::text LIKE '%\"'||$1||'\"%'", [id]],
        ['course termLinks', "SELECT key AS id FROM commulingo_data_documents WHERE key LIKE 'course/%' AND (content->'termLinks')::text LIKE '%\"'||$1||'\"%'", [id]],
        ['link in a term', 'SELECT id FROM commulingo_terms WHERE id<>$2 AND (body_ko LIKE $1 OR body_en LIKE $1 OR blurb_ko LIKE $1 OR blurb_en LIKE $1 OR definition_ko LIKE $1 OR definition_en LIKE $1)', [href, id]],
        ['link in an event', 'SELECT id FROM commulingo_history_events WHERE body_ko LIKE $1 OR body_en LIKE $1 OR timeline::text LIKE $1', [href]],
        ['link in a document', 'SELECT id FROM commulingo_docs WHERE body LIKE $1', [href]],
        ['data document', 'SELECT key AS id FROM commulingo_data_documents WHERE content::text LIKE $1', [`%/commulingo/terms/${id}%`]],
    ];
    const found = [];
    for (const [label, sql, params] of checks) {
        const rows = (await client.query(sql, params)).rows;
        if (rows.length) found.push(`${label}: ${rows.map(row => row.id).join(', ')}`);
    }
    return found;
}

// fields {expectedRevision, reason, redirectTo?}. The row's aliases, people,
// events, relations, evidence and enrichment go with it (ON DELETE CASCADE);
// its link approvals are dropped (their history stays); redirects that pointed
// at it follow it to redirectTo.
async function deleteTerm(client, id, fields, current, actor) {
    for (const key of Object.keys(fields)) if (!['expectedRevision','reason','redirectTo'].includes(key)) throw badRequest(`a term delete takes expectedRevision, reason and redirectTo only, not ${key}`);
    const reason = String(fields.reason || '').trim();
    if (!reason) throw badRequest('a term delete needs fields.reason');
    const redirectTo = fields.redirectTo ? await assertRedirectTarget(client, fields.redirectTo, id) : '';
    const references = await termReferences(client, id);
    if (references.length) throw badRequest(`term ${id} is still referenced; move these first: ${references.join('; ')}`);
    const inbound = (await client.query("SELECT from_id FROM commulingo_id_redirects WHERE entity_type='term' AND to_id=$1", [id])).rows;
    if (inbound.length && !redirectTo) throw badRequest(`redirects point at ${id} (${inbound.map(row => row.from_id).join(', ')}); give redirectTo`);
    await client.query("DELETE FROM commulingo_link_reviews WHERE kind='term' AND entity_id=$1", [id]);
    await client.query('DELETE FROM commulingo_terms WHERE id=$1', [id]);
    if (redirectTo) {
        await client.query("UPDATE commulingo_id_redirects SET to_id=$2 WHERE entity_type='term' AND to_id=$1", [id, redirectTo]);
        await client.query(`INSERT INTO commulingo_id_redirects (entity_type, from_id, to_id, note) VALUES ('term', $1, $2, $3)
            ON CONFLICT (entity_type, from_id) DO UPDATE SET to_id = EXCLUDED.to_id, note = EXCLUDED.note`, [id, redirectTo, reason]);
    }
    await writeRevision(client,'term',id,`delete term: ${reason}`,{before:current,after:null,redirectTo:redirectTo || null},actor);
    return {id,deleted:true,redirectTo:redirectTo || null};
}

async function submitTermEdit(request, options = {}) {
    const id = requireId(request.id,'term id');
    if (!['create','update','delete'].includes(request.action)) throw badRequest('term action must be create/update/delete');
    const fields = request.fields || {};
    // A delete removes text instead of asserting it, so it cites nothing.
    const sources = request.action==='delete' || wordingOnly(fields, 'term', request.action) ? [] : sourcesFor({ sources:request.sources });
    const actor = request.changedBy || options.changedBy || 'commulingo-editorial';
    return withTransaction(options,async client => {
        const current = await readTermEditorial(id,{client});
        if (request.action==='create' && current) throw badRequest('term already exists');
        if (request.action!=='create') {
            if (!current) throw badRequest('term not found');
            assertExpectedRevision(fields.expectedRevision,current.revision,true);
        }
        await client.query('SAVEPOINT term_validation');
        const value = request.action==='delete'
            ? await deleteTerm(client,id,fields,current,actor)
            : await save(client,id,fields,current,request.action,actor,sources);
        const pending = !options.reviewed;
        if (pending || request.dryRun) await client.query('ROLLBACK TO SAVEPOINT term_validation');
        await client.query('RELEASE SAVEPOINT term_validation');
        if (request.dryRun) return {status:'validated',wouldStage:true};
        let suggestionId = options.suggestionId;
        if (!suggestionId) {
            suggestionId = (await client.query(`INSERT INTO commulingo_agent_suggestions
                (target_type,target_id,action,patch_json,source_refs,status,suggested_by)
                VALUES ('term',$1,$2,$3,$4,'pending',$5) RETURNING id`,
                [id,request.action,JSON.stringify(fields),JSON.stringify(sources),actor])).rows[0].id;
        } else await client.query(`UPDATE commulingo_agent_suggestions SET status='approved',reviewer=$2,
            review_note=$3,reviewed_at=now() WHERE id=$1`,[suggestionId,actor,options.note]);
        return {status:pending?'pending':'approved',suggestionId,...(pending?{}:{value})};
    });
}

async function reviewTermSuggestion(id, approve, note, options = {}) {
    if (typeof approve!=='boolean') throw badRequest('approve must be boolean');
    if (typeof note !== 'string' || !note.trim()) throw badRequest('review note required');
    return withTransaction(options,async client => {
        const row = (await client.query('SELECT * FROM commulingo_agent_suggestions WHERE id=$1 FOR UPDATE',[id])).rows[0];
        if (!row || row.target_type!=='term' || row.status!=='pending') throw badRequest('pending term suggestion not found');
        if (!approve) {
            await client.query("UPDATE commulingo_agent_suggestions SET status='rejected',reviewer=$2,review_note=$3,reviewed_at=now() WHERE id=$1",[id,options.changedBy || 'term-review',note]);
            return {status:'rejected',suggestionId:id};
        }
        return submitTermEdit({id:row.target_id,action:row.action,fields:row.patch_json,sources:row.source_refs},
            {client,reviewed:true,suggestionId:id,note,changedBy:options.changedBy});
    });
}

async function saveEnrichment(request, options = {}) {
    if (!contract.topics.includes(request.topic) || !['open','complete','not_applicable','sources_unavailable'].includes(request.status)
        || typeof request.reason!=='string' || !request.reason.trim()
        || !Array.isArray(request.sources) || request.sources.some(s => typeof s!=='string')) throw badRequest('invalid term enrichment judgment');
    return withTransaction(options,async client => {
        const current = await readTermEditorial(request.id,{client});
        if (!current) throw badRequest('term not found');
        assertExpectedRevision(request.expectedRevision,current.revision,true);
        const days = request.status==='sources_unavailable' ? 90 : request.status==='open' ? 0 : 180;
        await client.query(`INSERT INTO commulingo_term_enrichment
            (term_id,topic,status,reason,sources,revision,review_after) VALUES ($1,$2,$3,$4,$5,$6,now()+$7*interval '1 day')
            ON CONFLICT(term_id,topic) DO UPDATE SET status=EXCLUDED.status,reason=EXCLUDED.reason,
            sources=EXCLUDED.sources,revision=EXCLUDED.revision,review_after=EXCLUDED.review_after,updated_at=now()`,
            [request.id,request.topic,request.status,request.reason,JSON.stringify(request.sources),current.revision,days]);
        return {status:request.status,topic:request.topic,reviewDays:days};
    });
}

async function saveNote(request, options = {}) {
    return withTransaction(options, client => saveEditorialNote(client, {...request, target:'term'}, options));
}

module.exports = {readTermEditorial,submitTermEdit,reviewTermSuggestion,saveEnrichment,saveNote,validateFields};
