// CommuLingo registry rows that have no editorial screen: person position
// collections (정치적 입장 모음) and their members, the auto-link blocklist,
// the generic-alias guard list, per-event link exceptions (no_auto_link,
// term_links), per-page person links on events, terms and people
// (person_links), retired-id redirects, the glossary category registry, term category moves and the facts of a work (commulingo_works). Data batches used to write these with
// hand SQL under scripts/migrations/data/; this applies the same rows in one
// transaction with existence checks and a revision row per change, so the
// MCP tool (registry_edit) and any script share one path. The stores pick the
// rows up within a refresh (signature tables, ~60 s).
// Required lazily so the op list loads without a database (tests, tool listing).
function writeRevision(...args) {
    return require('./admin-tx').writeRevision(...args);
}

const ID = /^[a-z0-9][a-z0-9-]{0,199}$/;
const LANGS = ['ko', 'en'];
// Fields that take a checked_empty mark, each with "does it hold a value".
const CHECKED_EMPTY_FIELDS = {
    citizenship: row => Boolean(row.citizenship_code),
    nationalOrigin: row => Boolean(row.origin_code),
    wikidataId: row => Boolean(row.wikidata_id),
    birthDate: row => Boolean(row.birth_date),
    // A living person has no death date to look for.
    deathDate: row => Boolean(row.death_date) || row.death_year == null,
    career: row => row.career_rows > 0,
};
const BLOCK_KINDS = ['phrase', 'alias', 'term-phrase', 'term-alias', 'term-headword', 'event-phrase', 'event-alias'];
const REDIRECT_TYPES = ['person', 'office', 'role-category', 'term'];

function badRequest(message, status = 400) {
    return Object.assign(new Error(message), { status });
}

function id(value, what) {
    if (typeof value !== 'string' || !ID.test(value)) throw badRequest(`${what} must be a lowercase slug`);
    return value;
}

function text(value, what, max = 200) {
    if (typeof value !== 'string' || !value.trim() || value.length > max) throw badRequest(`${what} must be 1–${max} characters`);
    return value.trim();
}

function lang(value) {
    if (!LANGS.includes(value)) throw badRequest('lang must be ko or en');
    return value;
}

function localized(value, what, max) {
    if (!value || typeof value !== 'object') throw badRequest(`${what} must be {ko, en}`);
    return { ko: text(value.ko, `${what}.ko`, max), en: text(value.en, `${what}.en`, max) };
}

async function mustExist(client, table, value, what) {
    if (!(await client.query(`SELECT 1 FROM ${table} WHERE id = $1`, [value])).rowCount) throw badRequest(`${what} not found: ${value}`, 404);
}

async function termPair(client, op) {
    const pair = [id(op.termId, 'termId'), id(op.relatedId, 'relatedId')];
    if (pair[0] === pair[1]) throw badRequest('a term cannot be related to itself');
    for (const termId of pair) await mustExist(client, 'commulingo_terms', termId, 'term');
    return pair;
}

async function eventLinks(client, eventId) {
    const row = (await client.query(`SELECT no_auto_link, to_jsonb(e)->'term_links' AS term_links
        FROM commulingo_history_events e WHERE id = $1 FOR UPDATE`, [eventId])).rows[0];
    if (!row) throw badRequest(`event not found: ${eventId}`, 404);
    return row;
}

// table is one of three fixed names, never caller input. The whole list is
// replaced; a text the same page lists in no_auto_link is refused, and a page
// cannot map a word to itself (its own entry is never linked there).
// `target` says what the words link to: glossary entries (term_links,
// migrations 366 and 392) or events (event_links, migration 394).
const PAGE_LINK_TARGETS = {
    term: { column: 'term_links', field: 'termLinks', idField: 'termId', table: 'commulingo_terms', pageType: 'term' },
    event: { column: 'event_links', field: 'eventLinks', idField: 'eventId', table: 'commulingo_history_events', pageType: 'history_event' },
};
async function setPageEntryLinks(client, target, table, entityType, entityId, input) {
    const { column, field, idField } = PAGE_LINK_TARGETS[target];
    if (!Array.isArray(input)) throw badRequest(`${field} must be a list`);
    const row = (await client.query(`SELECT no_auto_link, to_jsonb(p)->'${column}' AS links FROM ${table} p WHERE id = $1 FOR UPDATE`, [entityId])).rows[0];
    if (!row) throw badRequest(`${entityType} not found: ${entityId}`, 404);
    const blocked = new Set(Array.isArray(row.no_auto_link) ? row.no_auto_link : []);
    const links = [];
    const seen = new Set();
    for (const [i, link] of input.entries()) {
        const targetId = id(link && link[idField], `${field}[${i}].${idField}`);
        await mustExist(client, PAGE_LINK_TARGETS[target].table, targetId, target);
        if (entityType === PAGE_LINK_TARGETS[target].pageType && targetId === entityId) throw badRequest(`${field}[${i}]: a page does not link to itself`);
        const entry = { lang: lang(link.lang), text: text(link.text, `${field}[${i}].text`), [idField]: targetId, reason: text(link.reason, `${field}[${i}].reason`, 2000) };
        if (blocked.has(entry.text)) throw badRequest(`${field}[${i}]: "${entry.text}" is in this page's no_auto_link`);
        if (seen.has(`${entry.lang}:${entry.text}`)) throw badRequest(`${field}[${i}]: "${entry.text}" is listed twice for ${entry.lang}`);
        seen.add(`${entry.lang}:${entry.text}`);
        links.push(entry);
    }
    const before = row.links || [];
    await client.query(`UPDATE ${table} SET ${column} = $2::jsonb, updated_at = now() WHERE id = $1`, [entityId, JSON.stringify(links)]);
    return { entityType, entityId, note: 'set ' + column, snapshot: { before, after: links },
        changed: JSON.stringify(before) !== JSON.stringify(links) };
}
const setPageTermLinks = (client, ...rest) => setPageEntryLinks(client, 'term', ...rest);
const setPageEventLinks = (client, ...rest) => setPageEntryLinks(client, 'event', ...rest);

// table is one of two fixed names, never caller input.
async function setPageNoAutoLink(client, table, entityType, entityId, input) {
    if (!Array.isArray(input)) throw badRequest('phrases must be a list');
    const phrases = [...new Set(input.map(phrase => text(phrase, 'phrases[]')))];
    const row = (await client.query(`SELECT no_auto_link FROM ${table} WHERE id = $1 FOR UPDATE`, [entityId])).rows[0];
    if (!row) throw badRequest(`${entityType} not found: ${entityId}`, 404);
    const before = row.no_auto_link || [];
    await client.query(`UPDATE ${table} SET no_auto_link = $2::jsonb, updated_at = now() WHERE id = $1`, [entityId, JSON.stringify(phrases)]);
    return { entityType, entityId, note: 'set no_auto_link', snapshot: { before, after: phrases },
        changed: JSON.stringify(before) !== JSON.stringify(phrases) };
}

// table is one of three fixed names, never caller input. Replaces the page's
// whole person_links list ([{lang, text, personId, reason}], migration 379).
// A text the same page lists in no_auto_link is refused: the page cannot both
// keep it plain and link it (the renderer would keep it plain).
async function setPagePersonLinks(client, table, entityType, entityId, input) {
    if (!Array.isArray(input)) throw badRequest('personLinks must be a list');
    const row = (await client.query(`SELECT no_auto_link, to_jsonb(p)->'person_links' AS person_links
        FROM ${table} p WHERE id = $1 FOR UPDATE`, [entityId])).rows[0];
    if (!row) throw badRequest(`${entityType} not found: ${entityId}`, 404);
    const blocked = new Set(row.no_auto_link || []);
    const links = [];
    const seen = new Set();
    for (const [i, link] of input.entries()) {
        const personId = id(link && link.personId, `personLinks[${i}].personId`);
        await mustExist(client, 'commulingo_people', personId, 'person');
        const linkLang = lang(link.lang);
        const linkText = text(link.text, `personLinks[${i}].text`);
        if (linkText.length < 2) throw badRequest(`personLinks[${i}].text must be at least 2 characters`);
        if (seen.has(linkLang + '\0' + linkText)) throw badRequest(`personLinks[${i}]: ${linkLang} 「${linkText}」 is listed twice`);
        if (blocked.has(linkText)) throw badRequest(`personLinks[${i}]: 「${linkText}」 is in this page's no_auto_link; remove it there first`);
        seen.add(linkLang + '\0' + linkText);
        links.push({ lang: linkLang, text: linkText, personId, reason: text(link.reason, `personLinks[${i}].reason`, 2000) });
    }
    const before = row.person_links || [];
    await client.query(`UPDATE ${table} SET person_links = $2::jsonb, updated_at = now() WHERE id = $1`, [entityId, JSON.stringify(links)]);
    return { entityType, entityId, note: 'set person_links', snapshot: { before, after: links },
        changed: JSON.stringify(before) !== JSON.stringify(links) };
}

// Each handler returns { entityType, entityId, note, snapshot, changed }.
const OPS = {
    async collection_upsert(client, op) {
        const collectionId = id(op.id, 'id');
        const current = (await client.query('SELECT * FROM commulingo_person_collections WHERE id = $1 FOR UPDATE', [collectionId])).rows[0];
        const f = op.fields || {};
        const title = f.title !== undefined ? localized(f.title, 'title', 200) : current ? { ko: current.title_ko, en: current.title_en } : null;
        const intro = f.intro !== undefined ? localized(f.intro, 'intro', 4000) : current ? { ko: current.intro_ko, en: current.intro_en } : null;
        const icon = f.icon !== undefined ? text(f.icon, 'icon', 40) : current?.icon;
        const sortOrder = f.sortOrder !== undefined ? f.sortOrder : current ? current.sort_order : 0;
        const termIds = f.termIds !== undefined ? f.termIds : current ? current.term_ids : [];
        if (!title || !intro || !icon) throw badRequest('a new collection needs fields.title, fields.intro and fields.icon');
        if (!Number.isInteger(sortOrder)) throw badRequest('fields.sortOrder must be an integer');
        if (!Array.isArray(termIds)) throw badRequest('fields.termIds must be a list');
        for (const termId of termIds) await mustExist(client, 'commulingo_terms', id(termId, 'termIds[]'), 'term');
        await client.query(`INSERT INTO commulingo_person_collections (id, sort_order, icon, title_ko, title_en, intro_ko, intro_en, term_ids)
            VALUES ($1, $2, $3, $4, $5, $6, $7, $8::text[])
            ON CONFLICT (id) DO UPDATE SET sort_order = EXCLUDED.sort_order, icon = EXCLUDED.icon, title_ko = EXCLUDED.title_ko,
                title_en = EXCLUDED.title_en, intro_ko = EXCLUDED.intro_ko, intro_en = EXCLUDED.intro_en, term_ids = EXCLUDED.term_ids, updated_at = now()`,
        [collectionId, sortOrder, icon, title.ko, title.en, intro.ko, intro.en, termIds]);
        return { entityType: 'person_collection', entityId: collectionId, note: current ? 'update collection' : 'create collection',
            snapshot: { before: current || null, after: { sortOrder, icon, title, intro, termIds } }, changed: true };
    },
    // The office page's own text and one line's (track's) text; holder rows are
    // office_row edits.
    async office_blurb_set(client, op) {
        const officeId = id(op.officeId, 'officeId');
        const blurb = localized(op.blurb, 'blurb', 8000);
        const row = (await client.query('SELECT blurb_ko, blurb_en, tracks FROM commulingo_offices WHERE id = $1 FOR UPDATE', [officeId])).rows[0];
        if (!row) throw badRequest(`office not found: ${officeId}`, 404);
        let before;
        if (op.trackId !== undefined) {
            const tracks = row.tracks || [];
            const track = tracks.find(value => value.id === op.trackId);
            if (!track) throw badRequest(`track not found in ${officeId}: ${op.trackId}`, 404);
            before = track.blurb || null;
            await client.query('UPDATE commulingo_offices SET tracks = $2::jsonb, updated_at = now() WHERE id = $1',
                [officeId, JSON.stringify(tracks.map(value => value === track ? { ...value, blurb } : value))]);
        } else {
            before = { ko: row.blurb_ko, en: row.blurb_en };
            await client.query('UPDATE commulingo_offices SET blurb_ko = $2, blurb_en = $3, updated_at = now() WHERE id = $1',
                [officeId, blurb.ko, blurb.en]);
        }
        return { entityType: 'office', entityId: officeId, note: op.trackId ? `set blurb of track ${op.trackId}` : 'set blurb',
            snapshot: { before, after: blurb }, changed: !before || before.ko !== blurb.ko || before.en !== blurb.en };
    },
    // Term relations are undirected: one row per pair, whichever way round.
    async term_relation_add(client, op) {
        const [termId, relatedId] = await termPair(client, op);
        const { rowCount } = await client.query(`INSERT INTO commulingo_term_relations (term_id, related_id, sort_order)
            VALUES ($1, $2, (SELECT COALESCE(MAX(sort_order) + 1, 0) FROM commulingo_term_relations WHERE term_id = $1))
            ON CONFLICT DO NOTHING`, [termId, relatedId]);
        return { entityType: 'term', entityId: termId, note: `relate to term ${relatedId}`, snapshot: { termId, relatedId }, changed: rowCount > 0 };
    },
    async term_relation_remove(client, op) {
        const [termId, relatedId] = await termPair(client, op);
        const { rows } = await client.query(`DELETE FROM commulingo_term_relations
            WHERE (term_id = $1 AND related_id = $2) OR (term_id = $2 AND related_id = $1) RETURNING *`, [termId, relatedId]);
        return { entityType: 'term', entityId: termId, note: `remove relation to term ${relatedId}`, snapshot: { before: rows[0] || null }, changed: rows.length > 0 };
    },
    async collection_member_add(client, op) {
        const collectionId = id(op.collectionId, 'collectionId');
        const personId = id(op.personId, 'personId');
        await mustExist(client, 'commulingo_person_collections', collectionId, 'collection');
        await mustExist(client, 'commulingo_people', personId, 'person');
        const { rowCount } = await client.query(`INSERT INTO commulingo_person_collection_members (collection_id, person_id)
            VALUES ($1, $2) ON CONFLICT DO NOTHING`, [collectionId, personId]);
        return { entityType: 'person_collection', entityId: collectionId, note: `add member ${personId}`, snapshot: { personId }, changed: rowCount > 0 };
    },
    async collection_member_remove(client, op) {
        const collectionId = id(op.collectionId, 'collectionId');
        const personId = id(op.personId, 'personId');
        const { rowCount } = await client.query('DELETE FROM commulingo_person_collection_members WHERE collection_id = $1 AND person_id = $2',
            [collectionId, personId]);
        if (!rowCount) throw badRequest(`${personId} is not in ${collectionId}`, 404);
        return { entityType: 'person_collection', entityId: collectionId, note: `remove member ${personId}`, snapshot: { personId }, changed: true };
    },
    // "Reviewed: holds no political position", as against not yet classified.
    // The two exclude each other: joining a collection clears the mark (DB
    // trigger), so a member cannot be given it.
    async person_no_political_position_set(client, op) {
        const personId = id(op.personId, 'personId');
        if (typeof op.value !== 'boolean') throw badRequest('value must be true or false');
        const row = (await client.query('SELECT no_political_position FROM commulingo_people WHERE id = $1 FOR UPDATE', [personId])).rows[0];
        if (!row) throw badRequest(`person not found: ${personId}`, 404);
        if (op.value) {
            const member = await client.query('SELECT collection_id FROM commulingo_person_collection_members WHERE person_id = $1 LIMIT 1', [personId]);
            if (member.rowCount) throw badRequest(`${personId} is in ${member.rows[0].collection_id}; remove the membership first`, 409);
        }
        await client.query('UPDATE commulingo_people SET no_political_position = $2, updated_at = now() WHERE id = $1', [personId, op.value]);
        return { entityType: 'person', entityId: personId, note: 'set no_political_position',
            snapshot: { before: row.no_political_position, after: op.value }, changed: row.no_political_position !== op.value };
    },
    // "Researched, nothing to record" (2026-11-22): a field with no value of
    // its own for "unknown" can be marked so it is not researched again.
    // Only an empty field takes the mark; filling the field drops it (DB
    // triggers, migration 385). value false removes the mark.
    async person_checked_empty_set(client, op) {
        const personId = id(op.personId, 'personId');
        const field = String(op.field || '');
        if (!Object.hasOwn(CHECKED_EMPTY_FIELDS, field)) throw badRequest(`field must be one of ${Object.keys(CHECKED_EMPTY_FIELDS).join(', ')}`);
        if (typeof op.value !== 'boolean') throw badRequest('value must be true or false');
        const note = String(op.note || '').trim();
        if (op.value && !note) throw badRequest('note is required: what was searched (sources) and what was missing');
        if (note.length > 500) throw badRequest('note must be at most 500 characters');
        const row = (await client.query(`SELECT checked_empty, citizenship_code, origin_code, wikidata_id, birth_date, death_date, death_year,
            (SELECT count(*)::int FROM commulingo_person_career_entries c WHERE c.person_id = p.id) AS career_rows
            FROM commulingo_people p WHERE id = $1 FOR UPDATE`, [personId])).rows[0];
        if (!row) throw badRequest(`person not found: ${personId}`, 404);
        if (op.value && CHECKED_EMPTY_FIELDS[field](row)) throw badRequest(`${personId} already has ${field} (or, for deathDate, no death year); a mark is only for an empty field`, 409);
        const before = row.checked_empty || {};
        const after = { ...before };
        if (op.value) after[field] = { at: new Date().toISOString().slice(0, 10), note };
        else delete after[field];
        await client.query('UPDATE commulingo_people SET checked_empty = $2, updated_at = now() WHERE id = $1', [personId, after]);
        return { entityType: 'person', entityId: personId, note: `checked_empty ${field} ${op.value ? 'set' : 'cleared'}`,
            snapshot: { before: before[field] || null, after: after[field] || null }, changed: JSON.stringify(before) !== JSON.stringify(after) };
    },
    async blocklist_add(client, op) {
        if (!BLOCK_KINDS.includes(op.kind)) throw badRequest(`kind must be one of ${BLOCK_KINDS.join(', ')}`);
        const row = [op.kind, lang(op.lang), text(op.phrase, 'phrase'), String(op.note || '').slice(0, 2000)];
        const { rowCount } = await client.query(`INSERT INTO commulingo_link_blocklist (kind, lang, phrase, note) VALUES ($1, $2, $3, $4)
            ON CONFLICT (kind, lang, phrase) DO UPDATE SET note = EXCLUDED.note WHERE commulingo_link_blocklist.note IS DISTINCT FROM EXCLUDED.note`, row);
        return { entityType: 'link_blocklist', entityId: `${row[0]}:${row[1]}:${row[2]}`, note: 'block', snapshot: { note: row[3] }, changed: rowCount > 0 };
    },
    async blocklist_remove(client, op) {
        const { rowCount } = await client.query('DELETE FROM commulingo_link_blocklist WHERE kind = $1 AND lang = $2 AND phrase = $3',
            [op.kind, lang(op.lang), text(op.phrase, 'phrase')]);
        if (!rowCount) throw badRequest(`no blocklist row ${op.kind}:${op.lang}:${op.phrase}`, 404);
        return { entityType: 'link_blocklist', entityId: `${op.kind}:${op.lang}:${op.phrase}`, note: 'unblock', snapshot: {}, changed: true };
    },
    async generic_alias_add(client, op) {
        const row = [lang(op.lang), text(op.phrase, 'phrase'), String(op.note || '').slice(0, 2000)];
        const { rowCount } = await client.query(`INSERT INTO commulingo_generic_aliases (lang, phrase, note) VALUES ($1, $2, $3)
            ON CONFLICT (lang, phrase) DO NOTHING`, row);
        return { entityType: 'generic_alias', entityId: `${row[0]}:${row[1]}`, note: 'add generic alias', snapshot: { note: row[2] }, changed: rowCount > 0 };
    },
    async generic_alias_remove(client, op) {
        const { rowCount } = await client.query('DELETE FROM commulingo_generic_aliases WHERE lang = $1 AND phrase = $2', [lang(op.lang), text(op.phrase, 'phrase')]);
        if (!rowCount) throw badRequest(`no generic alias ${op.lang}:${op.phrase}`, 404);
        return { entityType: 'generic_alias', entityId: `${op.lang}:${op.phrase}`, note: 'remove generic alias', snapshot: {}, changed: true };
    },
    // The whole list is replaced, like a timeline update: read it with
    // event_raw or registry_get first and send back every row.
    async event_no_auto_link_set(client, op) {
        const eventId = id(op.eventId, 'eventId');
        if (!Array.isArray(op.phrases)) throw badRequest('phrases must be a list');
        const phrases = [...new Set(op.phrases.map(phrase => text(phrase, 'phrases[]')))];
        const before = (await eventLinks(client, eventId)).no_auto_link || [];
        await client.query('UPDATE commulingo_history_events SET no_auto_link = $2::jsonb, updated_at = now() WHERE id = $1', [eventId, JSON.stringify(phrases)]);
        return { entityType: 'history_event', entityId: eventId, note: 'set no_auto_link', snapshot: { before, after: phrases },
            changed: JSON.stringify(before) !== JSON.stringify(phrases) };
    },
    // Same per-page exception on a term or person page: strings that must not
    // auto-link there (the page's own text names another person or sense).
    async term_no_auto_link_set(client, op) {
        return setPageNoAutoLink(client, 'commulingo_terms', 'term', id(op.termId, 'termId'), op.phrases);
    },
    async person_no_auto_link_set(client, op) {
        return setPageNoAutoLink(client, 'commulingo_people', 'person', id(op.personId, 'personId'), op.phrases);
    },
    async event_term_links_set(client, op) {
        return setPageTermLinks(client, 'commulingo_history_events', 'history_event', id(op.eventId, 'eventId'), op.termLinks);
    },
    // The same on a term or person page (migration 392): a word that is no
    // proper name links only where the page says which entry it means.
    async term_term_links_set(client, op) {
        return setPageTermLinks(client, 'commulingo_terms', 'term', id(op.termId, 'termId'), op.termLinks);
    },
    async person_term_links_set(client, op) {
        return setPageTermLinks(client, 'commulingo_people', 'person', id(op.personId, 'personId'), op.termLinks);
    },
    // A name several events share (2월 혁명) links on a page to the event
    // that page means (migration 394).
    async event_event_links_set(client, op) {
        return setPageEventLinks(client, 'commulingo_history_events', 'history_event', id(op.eventId, 'eventId'), op.eventLinks);
    },
    async term_event_links_set(client, op) {
        return setPageEventLinks(client, 'commulingo_terms', 'term', id(op.termId, 'termId'), op.eventLinks);
    },
    async person_event_links_set(client, op) {
        return setPageEventLinks(client, 'commulingo_people', 'person', id(op.personId, 'personId'), op.eventLinks);
    },
    // Names a page links to one person card though the namesake or
    // shared-surname rules leave them unlinked there (migration 379).
    async event_person_links_set(client, op) {
        return setPagePersonLinks(client, 'commulingo_history_events', 'history_event', id(op.eventId, 'eventId'), op.personLinks);
    },
    async term_person_links_set(client, op) {
        return setPagePersonLinks(client, 'commulingo_terms', 'term', id(op.termId, 'termId'), op.personLinks);
    },
    async person_person_links_set(client, op) {
        return setPagePersonLinks(client, 'commulingo_people', 'person', id(op.personId, 'personId'), op.personLinks);
    },
    // Glossary kind categories (first chip row). Reordering means upserting
    // each moved category with its new sortOrder in the same batch.
    async term_category_upsert(client, op) {
        const categoryId = id(op.id, 'id');
        const current = (await client.query('SELECT * FROM commulingo_term_categories WHERE id = $1 FOR UPDATE', [categoryId])).rows[0];
        const label = op.label !== undefined ? localized(op.label, 'label', 80) : current ? { ko: current.label_ko, en: current.label_en } : null;
        const sortOrder = op.sortOrder !== undefined ? op.sortOrder : current ? current.sort_order : null;
        if (!label || sortOrder === null) throw badRequest('a new category needs label and sortOrder');
        if (!Number.isInteger(sortOrder)) throw badRequest('sortOrder must be an integer');
        await client.query(`INSERT INTO commulingo_term_categories (id, sort_order, label_ko, label_en) VALUES ($1, $2, $3, $4)
            ON CONFLICT (id) DO UPDATE SET sort_order = EXCLUDED.sort_order, label_ko = EXCLUDED.label_ko, label_en = EXCLUDED.label_en, updated_at = now()`,
        [categoryId, sortOrder, label.ko, label.en]);
        const changed = !current || current.sort_order !== sortOrder || current.label_ko !== label.ko || current.label_en !== label.en;
        return { entityType: 'term_category', entityId: categoryId, note: current ? 'update category' : 'create category',
            snapshot: { before: current || null, after: { sortOrder, label } }, changed };
    },
    // Moves terms into a category (a split or a misfiled entry). Only the
    // category column changes, so the terms keep their editorial revision and
    // enrichment state; the revision row records each term's old category.
    async term_category_assign(client, op) {
        const categoryId = id(op.category, 'category');
        await mustExist(client, 'commulingo_term_categories', categoryId, 'category');
        if (!Array.isArray(op.termIds) || !op.termIds.length || op.termIds.length > 1000) throw badRequest('termIds must list 1–1000 terms');
        const termIds = [...new Set(op.termIds.map(termId => id(termId, 'termIds[]')))];
        const rows = (await client.query('SELECT id, category FROM commulingo_terms WHERE id = ANY($1) FOR UPDATE', [termIds])).rows;
        const missing = termIds.filter(termId => !rows.some(row => row.id === termId));
        if (missing.length) throw badRequest(`unknown terms: ${missing.join(', ')}`);
        const moved = rows.filter(row => row.category !== categoryId);
        if (moved.length) {
            await client.query('UPDATE commulingo_terms SET category = $2, updated_at = now() WHERE id = ANY($1)', [moved.map(row => row.id), categoryId]);
        }
        return { entityType: 'term_category', entityId: categoryId, note: `assign ${moved.length} terms`,
            snapshot: { before: Object.fromEntries(moved.map(row => [row.id, row.category])), after: categoryId }, changed: moved.length > 0 };
    },
    // The facts of a work — film, book, play, picture, music (migration 398,
    // term-works.js). The whole record is replaced; the term's own revision
    // and enrichment state do not move.
    async term_work_set(client, op) {
        const termId = id(op.termId, 'termId');
        await mustExist(client, 'commulingo_terms', termId, 'term');
        const work = require('./term-works').checkWork(op.work);
        for (const creator of work.creators) if (creator.personId) await mustExist(client, 'commulingo_people', creator.personId, 'person');
        const current = (await client.query('SELECT kind, creators, parts, links, plot FROM commulingo_works WHERE term_id = $1 FOR UPDATE', [termId])).rows[0] || null;
        await client.query(`INSERT INTO commulingo_works (term_id, kind, creators, parts, links, plot) VALUES ($1, $2, $3, $4, $5, $6)
            ON CONFLICT (term_id) DO UPDATE SET kind = EXCLUDED.kind, creators = EXCLUDED.creators, parts = EXCLUDED.parts,
                links = EXCLUDED.links, plot = EXCLUDED.plot, updated_at = now()`,
        [termId, work.kind, JSON.stringify(work.creators), JSON.stringify(work.parts), JSON.stringify(work.links), JSON.stringify(work.plot)]);
        const stored = (await client.query('SELECT kind, creators, parts, links, plot FROM commulingo_works WHERE term_id = $1', [termId])).rows[0];
        return { entityType: 'term_work', entityId: termId, note: current ? 'update work' : 'create work',
            snapshot: { before: current, after: stored }, changed: JSON.stringify(current) !== JSON.stringify(stored) };
    },
    // What a linked person has to do with a glossary entry (migration 403):
    // relation is one short line, note an optional sentence. The pair must
    // already be linked (the term's people list); relation: null clears both.
    // The term's own revision and enrichment state do not move.
    async term_person_relation_set(client, op) {
        const termId = id(op.termId, 'termId');
        const personId = id(op.personId, 'personId');
        const relation = op.relation == null ? null : localized(op.relation, 'relation', 120);
        const note = op.note == null ? null : localized(op.note, 'note', 600);
        if (note && !relation) throw badRequest('a note needs a relation');
        for (const value of relation ? [relation.ko, relation.en] : []) if (/[\n\r]/.test(value)) throw badRequest('relation is one line');
        const current = (await client.query(`SELECT relation_ko, relation_en, note_ko, note_en FROM commulingo_term_people
            WHERE term_id = $1 AND person_id = $2 FOR UPDATE`, [termId, personId])).rows[0];
        if (!current) throw badRequest(`${personId} is not linked to term ${termId}: add the person to the term's people first`, 404);
        const after = { relation_ko: relation?.ko ?? null, relation_en: relation?.en ?? null, note_ko: note?.ko ?? null, note_en: note?.en ?? null };
        await client.query(`UPDATE commulingo_term_people SET relation_ko = $3, relation_en = $4, note_ko = $5, note_en = $6
            WHERE term_id = $1 AND person_id = $2`, [termId, personId, after.relation_ko, after.relation_en, after.note_ko, after.note_en]);
        return { entityType: 'term_person', entityId: `${termId}/${personId}`, note: relation ? 'set relation' : 'clear relation',
            snapshot: { before: current, after }, changed: JSON.stringify(current) !== JSON.stringify(after) };
    },
    // A work shows a person (migration 407): the mark on the link is what lists
    // the work on the person's page (term-works.js worksOfPerson). The pair
    // must already be linked and the entry must be a work.
    async term_person_portrayed_set(client, op) {
        const termId = id(op.termId, 'termId');
        const personId = id(op.personId, 'personId');
        if (typeof op.value !== 'boolean') throw badRequest('value must be true or false');
        const current = (await client.query(`SELECT portrayed FROM commulingo_term_people
            WHERE term_id = $1 AND person_id = $2 FOR UPDATE`, [termId, personId])).rows[0];
        if (!current) throw badRequest(`${personId} is not linked to term ${termId}: add the person to the term's people first`, 404);
        if (op.value && !(await client.query('SELECT 1 FROM commulingo_works WHERE term_id = $1', [termId])).rows[0]) {
            throw badRequest(`term ${termId} is not a work: only a work shows a person (term_work_set first)`);
        }
        await client.query('UPDATE commulingo_term_people SET portrayed = $3 WHERE term_id = $1 AND person_id = $2', [termId, personId, op.value]);
        return { entityType: 'term_person', entityId: `${termId}/${personId}`, note: op.value ? 'mark portrayed' : 'clear portrayed',
            snapshot: { before: current, after: { portrayed: op.value } }, changed: current.portrayed !== op.value };
    },
    // The entry stays in the glossary as an ordinary term.
    async term_work_remove(client, op) {
        const termId = id(op.termId, 'termId');
        const removed = (await client.query('DELETE FROM commulingo_works WHERE term_id = $1 RETURNING kind, creators, parts, links, plot', [termId])).rows[0] || null;
        return { entityType: 'term_work', entityId: termId, note: 'remove work', snapshot: { before: removed, after: null }, changed: Boolean(removed) };
    },
    // A picture (migration 399, media.js). The file must already be public at
    // its address — scripts/sync-media-r2 uploads it — so a page never shows a
    // broken image.
    async media_upsert(client, op) {
        const { checkMedia, mediaUrl } = require('./media');
        const media = checkMedia(op.media);
        // Bounded: this runs inside the editorial write lock, and a stalled
        // asset host must not hold every other write behind it.
        const live = await fetch(mediaUrl(media.file), { method: 'HEAD', signal: AbortSignal.timeout(8000) }).catch(() => null);
        if (!live || !live.ok || !/^image\//.test(live.headers.get('content-type') || '')) throw badRequest(`${mediaUrl(media.file)} is not public yet: upload the file first (scripts/sync-media-r2)`);
        const current = (await client.query('SELECT * FROM commulingo_media WHERE id = $1 FOR UPDATE', [media.id])).rows[0] || null;
        await client.query(`INSERT INTO commulingo_media (id, file, width, height, caption_ko, caption_en, credit, source_url, license)
            VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
            ON CONFLICT (id) DO UPDATE SET file = EXCLUDED.file, width = EXCLUDED.width, height = EXCLUDED.height, caption_ko = EXCLUDED.caption_ko,
                caption_en = EXCLUDED.caption_en, credit = EXCLUDED.credit, source_url = EXCLUDED.source_url, license = EXCLUDED.license, updated_at = now()`,
        [media.id, media.file, media.width, media.height, media.caption.ko, media.caption.en, media.credit, media.sourceUrl, media.license]);
        const before = current && { ...current, updated_at: undefined };
        const same = current && ['file', 'width', 'height', 'credit', 'license'].every(key => current[key] === media[key])
            && current.caption_ko === media.caption.ko && current.caption_en === media.caption.en && current.source_url === media.sourceUrl;
        return { entityType: 'media', entityId: media.id, note: current ? 'update picture' : 'create picture', snapshot: { before, after: media }, changed: !same };
    },
    // Takes the picture off every page too; the file stays in the bucket.
    async media_remove(client, op) {
        const mediaId = id(op.id, 'id');
        const removed = (await client.query('DELETE FROM commulingo_media WHERE id = $1 RETURNING *', [mediaId])).rows[0] || null;
        return { entityType: 'media', entityId: mediaId, note: 'remove picture', snapshot: { before: removed, after: null }, changed: Boolean(removed) };
    },
    // The pictures of one page, in order; replaces the whole list.
    async media_use_set(client, op) {
        const tables = { term: 'commulingo_terms', event: 'commulingo_history_events', person: 'commulingo_people' };
        const entityType = op.entityType;
        if (!Object.hasOwn(tables, entityType)) throw badRequest('entityType must be term, event or person');
        const entityId = id(op.entityId, 'entityId');
        await mustExist(client, tables[entityType], entityId, entityType);
        if (!Array.isArray(op.mediaIds) || op.mediaIds.length > 40) throw badRequest('mediaIds must list at most 40 pictures');
        const mediaIds = [...new Set(op.mediaIds.map(mediaId => id(mediaId, 'mediaIds[]')))];
        for (const mediaId of mediaIds) await mustExist(client, 'commulingo_media', mediaId, 'picture');
        const before = (await client.query(`SELECT media_id FROM commulingo_media_uses WHERE entity_type = $2 AND entity_id = $1 ORDER BY sort_order, media_id`, [entityId, entityType])).rows.map(row => row.media_id);
        await client.query(`DELETE FROM commulingo_media_uses WHERE entity_type = $2 AND entity_id = $1`, [entityId, entityType]);
        for (const [i, mediaId] of mediaIds.entries()) {
            await client.query(`INSERT INTO commulingo_media_uses (entity_type, entity_id, media_id, sort_order) VALUES ($4, $1, $2, $3)`, [entityId, mediaId, i, entityType]);
        }
        return { entityType: 'media_use', entityId: `${entityType}:${entityId}`, note: `set ${mediaIds.length} pictures`, snapshot: { before, after: mediaIds },
            changed: JSON.stringify(before) !== JSON.stringify(mediaIds) };
    },
    async id_redirect_add(client, op) {
        if (!REDIRECT_TYPES.includes(op.entityType)) throw badRequest(`entityType must be one of ${REDIRECT_TYPES.join(', ')}`);
        const fromId = id(op.fromId, 'fromId');
        // A term may point at an event or person card instead (`event:<id>`, `person:<id>`).
        const toId = op.entityType === 'term' && /^(event|person):/.test(String(op.toId || ''))
            ? `${op.toId.split(':')[0]}:${id(op.toId.slice(op.toId.indexOf(':') + 1), 'toId')}`
            : id(op.toId, 'toId');
        if (op.entityType === 'person') {
            if ((await client.query('SELECT 1 FROM commulingo_people WHERE id = $1', [fromId])).rowCount) throw badRequest(`${fromId} is still a live person; merge it first`);
            await mustExist(client, 'commulingo_people', toId, 'person');
        }
        if (op.entityType === 'term') {
            // A term redirect is set by the term delete (editorial_store); here only
            // to re-point one, so the old id must already be gone.
            if ((await client.query('SELECT 1 FROM commulingo_terms WHERE id = $1', [fromId])).rowCount) throw badRequest(`${fromId} is still a live term; delete it with editorial_store`);
        }
        const note = text(op.note, 'note', 2000);
        await client.query(`INSERT INTO commulingo_id_redirects (entity_type, from_id, to_id, note) VALUES ($1, $2, $3, $4)
            ON CONFLICT (entity_type, from_id) DO UPDATE SET to_id = EXCLUDED.to_id, note = EXCLUDED.note`, [op.entityType, fromId, toId, note]);
        return { entityType: 'id_redirect', entityId: `${op.entityType}:${fromId}`, note: `redirect to ${toId}`, snapshot: { toId, note }, changed: true };
    },
};

// ops: [{ op, ...fields }], applied in order in one transaction. dryRun runs
// every write and rolls back, so it fails where the real run would.
async function applyRegistryEdits(ops, { actor, dryRun = true } = {}) {
    if (!Array.isArray(ops) || !ops.length || ops.length > 500) throw badRequest('ops must list 1–500 edits');
    if (!actor) throw badRequest('applyRegistryEdits needs an actor');
    return require('../../utils/db-transaction').transaction(async client => {
        const results = [];
        for (const [i, op] of ops.entries()) {
            const handler = op && Object.hasOwn(OPS, op.op) ? OPS[op.op] : null;
            if (!handler) throw badRequest(`ops[${i}].op must be one of ${Object.keys(OPS).join(', ')}`);
            let done;
            try {
                done = await handler(client, op);
            } catch (err) {
                err.message = `ops[${i}] ${op.op}: ${err.message}`;
                throw err;
            }
            if (done.changed) await writeRevision(client, done.entityType, done.entityId, done.note, done.snapshot, actor);
            results.push({ op: op.op, target: done.entityId, changed: done.changed });
        }
        return { dryRun, changed: results.filter(r => r.changed).length, results };
    }, { dryRun, lockTimeout: '3s', lock: 'commulingo-editorial-write' });
}

module.exports = { applyRegistryEdits, REGISTRY_OPS: Object.keys(OPS), BLOCK_KINDS };
