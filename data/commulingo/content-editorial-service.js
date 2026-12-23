// Editorial writes for history events (card fields, body sections, linked
// people) and office holder rows: the targets agents edit besides people and
// terms. Same contract as person-editorial-service: every write is a
// commulingo_agent_suggestions row; it is applied at once (approved) unless the
// caller stages it (directApply === false) for review, and review applies the
// stored patch. Structural integrity is checked here, fail-closed; curator
// prose policy (length targets, terminology) stays with the writer.
const { withTransaction, writeRevision } = require('./admin-tx');
const { badRequest, requireId } = require('./people-admin-fields');
const offices = require('./people-offices-store');
const { canonicalPeriod } = require('./career-period');
const { normalizeKoreanQuotes } = require('./korean-quotes');
const { validGeo } = require('./event-map-svg');
const { FLAG_NAMES } = require('./flag-icons');
const { badSectionMarker } = require('./event-countries');
const { assertKnownIndicators } = require('./indicators');
const { blurbProblem } = require('./event-blurb');

const TARGETS = ['history_event', 'history_event_section', 'history_event_person', 'office_row'];
const RELATION_KINDS = ['leader', 'executor', 'participant', 'opponent', 'target', 'witness', 'historian'];
const PATCH_KEYS = {
    history_event: ['title', 'period', 'question', 'blurb', 'summary', 'outcome', 'timeline', 'sources', 'locations', 'countries', 'focus', 'sides', 'relations'],
    history_event_section: ['heading', 'body', 'after'],
    history_event_person: ['personId', 'sortOrder', 'relationKind', 'relation', 'note', 'side'],
    office_row: ['sortOrder', 'period', 'body', 'personId', 'name', 'note', 'trackId', 'seat'],
};
const ACTIONS = {
    history_event: ['update'],
    history_event_section: ['create', 'update', 'delete'],
    history_event_person: ['create', 'update', 'delete'],
    office_row: ['create', 'update', 'delete'],
};
const LOCALIZED_EVENT_KEYS = ['question', 'blurb', 'summary', 'outcome'];
const SIDE_ID = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const HEADING_LINE = /^## +(.+?)[ \t]*$/gm;
// Korean prose quotes follow the NIKL rules (korean-quotes.js) whoever writes.
const koQuotes = value => (isLocalized(value) && typeof value.ko === 'string' ? { ...value, ko: normalizeKoreanQuotes(value.ko) } : value);

function notFound(message) {
    return Object.assign(badRequest(message), { status: 404 });
}

function isLocalized(value) {
    return value && typeof value === 'object' && !Array.isArray(value);
}

function hasBoth(value) {
    return isLocalized(value) && typeof value.ko === 'string' && value.ko.trim() && typeof value.en === 'string' && value.en.trim();
}

// Heading identity for body sections: casefold, drop spacing and punctuation,
// so a topic that came back under a punctuation-only variant is the same one
// (leninbot's _dedup_key, which wrote these bodies until 2026-10-05).
function headingKey(heading) {
    return String(heading || '').toLowerCase().replace(/[^0-9a-z가-힣]+/g, '');
}

// [heading, block] parts; each block keeps its own `## ` line so joining the
// blocks reproduces the body. Text before the first heading is kept as-is.
function splitBody(body) {
    const text = String(body || '').replace(/^\n+|\n+$/g, '');
    if (!text) return [];
    const matches = [...text.matchAll(HEADING_LINE)];
    if (!matches.length) return [['', text]];
    const parts = [];
    const lead = text.slice(0, matches[0].index).replace(/^\n+|\n+$/g, '');
    if (lead) parts.push(['', lead]);
    matches.forEach((match, i) => {
        const end = i + 1 < matches.length ? matches[i + 1].index : text.length;
        parts.push([match[1].trim(), text.slice(match.index, end).replace(/^\n+|\n+$/g, '')]);
    });
    return parts;
}

function findSection(parts, heading) {
    const key = headingKey(heading);
    if (!key) return -1;
    return parts.findIndex(([existing]) => existing && headingKey(existing) === key);
}

function spliceSection(body, heading, sectionBody, after, action) {
    const parts = splitBody(body);
    const title = String(heading || '').trim();
    const block = `## ${title}\n\n${String(sectionBody || '').trim()}`;
    if (action === 'delete') {
        parts.splice(findSection(parts, title), 1);
    } else if (action === 'update') {
        parts[findSection(parts, title)] = [title, block];
    } else {
        const anchor = after ? findSection(parts, after) : -1;
        parts.splice(anchor >= 0 ? anchor + 1 : parts.length, 0, [title, block]);
    }
    return parts.map(([, text]) => text).filter(text => text.trim()).join('\n\n');
}

async function eventRow(client, id, lock = false) {
    const { rows } = await client.query(
        `SELECT id, start_year, start_month, start_day, end_year, end_month, end_day, title_ko, title_en, question_ko, question_en, blurb_ko, blurb_en, summary_ko, summary_en,
                outcome_ko, outcome_en, body_ko, body_en, timeline, sources, locations, countries, to_jsonb(e)->'relations' AS relations,
                to_jsonb(e)->'focus' AS focus, to_jsonb(e)->'sides' AS sides, updated_at
         FROM commulingo_history_events e WHERE id = $1${lock ? ' FOR UPDATE' : ''}`, [id]);
    return rows[0] || null;
}

function snapshot(row) {
    if (!row) return null;
    const rest = { ...row };
    delete rest.sides;
    delete rest.updated_at;
    return rest;
}

// Optional optimistic check for event writes: request.expectedUpdatedAt is the
// updated_at the caller read (event_raw). The event row is already locked by
// validate, so a stale value means another write landed since that read and
// this one would overwrite it.
function assertEventFresh(event, expectedUpdatedAt) {
    if (expectedUpdatedAt === undefined || expectedUpdatedAt === null || !event) return;
    const expected = Date.parse(expectedUpdatedAt);
    if (typeof expectedUpdatedAt !== 'string' || Number.isNaN(expected)) throw badRequest('expectedUpdatedAt must be the ISO timestamp event_raw returned as updated_at');
    const current = event.updated_at ? new Date(event.updated_at) : null;
    // pg hands timestamptz back as a Date at millisecond precision, as event_raw returns it.
    if (!current || current.getTime() !== expected) {
        throw Object.assign(badRequest(`history event '${event.id}' changed since it was read (updated_at ${current ? current.toISOString() : 'unknown'}, `
            + `not ${expectedUpdatedAt}); read it again`), { status: 409, code: 'revision_conflict', currentRevision: current ? current.toISOString() : undefined });
    }
}

function checkKeys(target, fields) {
    const unknown = Object.keys(fields).filter(key => !PATCH_KEYS[target].includes(key));
    if (unknown.length) throw badRequest(`unknown ${target} field(s): ${unknown.join(', ')}; allowed: ${PATCH_KEYS[target].join(', ')}`);
}

async function validateEvent(client, id, fields) {
    const event = await eventRow(client, id, true);
    if (!event) throw notFound(`history event '${id}' not found`);
    if (!String(event.summary_ko || '').trim()) {
        // A row without a summary is a hand-seeded skeleton; the store keys
        // visibility on summary, so a partial first fill would publish blanks.
        const missing = ['question', 'summary', 'outcome', 'timeline', 'sources'].filter(key => !fields[key] || (Array.isArray(fields[key]) && !fields[key].length));
        if (missing.length) throw badRequest(`event '${id}' is a skeleton; its first write must carry the whole card (missing: ${missing.join(', ')})`);
    }
    for (const key of LOCALIZED_EVENT_KEYS) {
        if (fields[key] !== undefined && fields[key] !== null && !isLocalized(fields[key])) throw badRequest(`${key} must be an object {ko, en}`);
        assertKnownIndicators(key, fields[key]);
    }
    if (isLocalized(fields.blurb)) {
        for (const lang of ['ko', 'en']) {
            const problem = blurbProblem(fields.blurb[lang], lang);
            if (problem) throw badRequest(`blurb.${lang}: ${problem}`);
        }
    }
    if (fields.timeline !== undefined && fields.timeline !== null) {
        if (!Array.isArray(fields.timeline) || !fields.timeline.length) throw badRequest('timeline must be a non-empty list');
        fields.timeline.forEach((item, i) => {
            // geo and country ride along: a rewrite that dropped them would
            // silently erase the row's map number and flags.
            if (!isLocalized(item) || Object.keys(item).some(key => !['period', 'title', 'body', 'geo', 'country'].includes(key))) {
                throw badRequest(`timeline[${i}] must be {period, title {ko,en}, body {ko,en}, geo?, country?}`);
            }
            if (item.geo !== undefined && (!validGeo(item.geo)
                || ['label', 'actor'].some(key => item.geo[key] !== undefined && !hasBoth(item.geo[key])))) {
                throw badRequest(`timeline[${i}].geo must be {kind: point, lat, lng} or {kind: arrow, points: [[lat, lng], ...]}, with label/actor as {ko, en}`);
            }
            if (item.country !== undefined) {
                // Older rows store one code as a bare string; the readers take both.
                const codes = typeof item.country === 'string' ? [item.country] : item.country;
                if (!Array.isArray(codes) || !codes.length || codes.some(code => !FLAG_NAMES[code])) {
                    throw badRequest(`timeline[${i}].country must be a non-empty list of known country codes`);
                }
                item.country = codes;
            }
            // The row's date in the career-entry period shape ([year, month, day]);
            // the page formats it, and the map's phases match on it.
            item.period = canonicalPeriod(item.period, `timeline[${i}].period`);
            for (const key of ['title', 'body']) if (!hasBoth(item[key])) throw badRequest(`timeline[${i}].${key} needs ko and en`);
            assertKnownIndicators(`timeline[${i}].body`, item.body);
        });
    }
    if (fields.sources !== undefined && fields.sources !== null
        && (!Array.isArray(fields.sources) || !fields.sources.length || fields.sources.some(s => typeof s !== 'string' || !s.trim()))) {
        throw badRequest('sources must be a non-empty list of reference strings (it replaces the stored list)');
    }
    if (fields.countries !== undefined) {
        const codes = fields.countries;
        if (!Array.isArray(codes) || !codes.length || codes.some(code => !FLAG_NAMES[code]) || new Set(codes).size !== codes.length) {
            throw badRequest('countries must be a non-empty list of distinct known country codes (it replaces the stored list)');
        }
    }
    // A timeline row's flags are a subset of the event's countries (the world map
    // files the event under them), whichever of the two this write changes.
    if (fields.countries !== undefined || fields.timeline) {
        const allowed = new Set(fields.countries || event.countries || []);
        (fields.timeline || event.timeline || []).forEach((item, i) => {
            const codes = typeof item.country === 'string' ? [item.country] : (item.country || []);
            const extra = codes.filter(code => !allowed.has(code));
            if (allowed.size && extra.length) throw badRequest(`timeline[${i}].country ${extra.join(', ')} is not in the event's countries; add it to countries in the same write`);
        });
    }
    await validateEventFrame(client, id, event, fields);
    return event;
}

// Title, period, map markers and focus/sides: the frame a batch script used to
// write with raw SQL. A retitled event needs its link reviews carried or
// re-approved (link_reviews_carry), or its title stops linking.
async function validateEventFrame(client, id, event, fields) {
    if (fields.title !== undefined) {
        if (!hasBoth(fields.title)) throw badRequest('title must be {ko, en}, both non-empty');
        const { rows } = await client.query('SELECT id FROM commulingo_history_events WHERE id <> $1 AND (title_ko = $2 OR lower(title_en) = lower($3))',
            [id, fields.title.ko.trim(), fields.title.en.trim()]);
        if (rows.length) throw badRequest(`title already used by event '${rows[0].id}'`);
    }
    if (fields.period !== undefined) {
        fields.period = canonicalPeriod(fields.period, 'period');
        if (!fields.period || !fields.period.start) throw badRequest('period needs at least a start year');
        // Events store only the year/month/day columns; a qualifier or label would be dropped.
        if (Object.keys(fields.period).some(key => !['start', 'end'].includes(key))) throw badRequest('an event period is {start: [y, m?, d?], end?} only');
    }
    if (fields.locations !== undefined) {
        if (!Array.isArray(fields.locations)) throw badRequest('locations must be a list (empty for an event without a map)');
        fields.locations.forEach((loc, i) => {
            if (!loc || !Number.isFinite(loc.lat) || !Number.isFinite(loc.lng) || Math.abs(loc.lat) > 85 || Math.abs(loc.lng) > 180) {
                throw badRequest(`locations[${i}] needs lat (±85) and lng (±180)`);
            }
            if (!hasBoth(loc.label)) throw badRequest(`locations[${i}].label needs ko and en`);
            if (loc.kind !== undefined && !['main', 'place', 'geo'].includes(loc.kind)) throw badRequest(`locations[${i}].kind must be main, place or geo`);
            if (Object.keys(loc).some(key => !['lat', 'lng', 'label', 'kind'].includes(key))) throw badRequest(`locations[${i}] takes lat, lng, label, kind only`);
        });
        const mains = fields.locations.filter(loc => loc.kind === 'main').length;
        if (fields.locations.length && mains !== 1) throw badRequest(`locations need exactly one kind 'main' marker (found ${mains})`);
    }
    const focus = fields.focus !== undefined ? fields.focus : event.focus;
    const sides = fields.sides !== undefined ? fields.sides : event.sides;
    if (fields.focus !== undefined && fields.focus !== null && !hasBoth(fields.focus)) throw badRequest('focus must be {ko, en} or null');
    if (fields.sides !== undefined && fields.sides !== null) {
        if (!Array.isArray(fields.sides) || fields.sides.length < 2) throw badRequest('sides must list two or more sides, or be null');
        for (const side of fields.sides) {
            if (!side || !SIDE_ID.test(side.id || '') || !hasBoth(side.label)) throw badRequest(`bad side: ${JSON.stringify(side)}`);
        }
        if (new Set(fields.sides.map(side => side.id)).size !== fields.sides.length) throw badRequest('duplicate side id');
    }
    if (focus && Array.isArray(sides) && sides.length) throw badRequest('an event has focus or sides, not both');
    if (fields.relations !== undefined) await validateRelations(client, id, fields.relations);
    if (fields.sides !== undefined) {
        const ids = new Set((fields.sides || []).map(side => side.id));
        const { rows } = await client.query('SELECT person_id, side FROM commulingo_history_event_people WHERE event_id = $1 AND side IS NOT NULL', [id]);
        const orphaned = rows.filter(row => !ids.has(row.side));
        if (orphaned.length) throw badRequest(`people still on removed sides: ${orphaned.map(row => `${row.person_id}(${row.side})`).join(', ')}; move them first`);
    }
}

// Relations are {parent?: id, related?: [ids]}; the page derives children and
// siblings from parents, so only these two keys are stored. The whole object
// is replaced, so send back the ids already there.
async function validateRelations(client, id, relations) {
    if (!relations || typeof relations !== 'object' || Array.isArray(relations)) throw badRequest('relations must be {parent?, related?}');
    const unknown = Object.keys(relations).filter(key => !['parent', 'related'].includes(key));
    if (unknown.length) throw badRequest(`relations take parent and related only (got ${unknown.join(', ')})`);
    const ids = [];
    if (relations.parent !== undefined) {
        if (typeof relations.parent !== 'string' || !relations.parent.trim()) throw badRequest('relations.parent must be an event id');
        ids.push(relations.parent);
    }
    if (relations.related !== undefined) {
        if (!Array.isArray(relations.related) || relations.related.some(item => typeof item !== 'string' || !item.trim())) throw badRequest('relations.related must be a list of event ids');
        if (new Set(relations.related).size !== relations.related.length) throw badRequest('relations.related lists an event twice');
        ids.push(...relations.related);
    }
    if (ids.includes(id)) throw badRequest('an event cannot relate to itself');
    if (!ids.length) return;
    const { rows } = await client.query('SELECT id FROM commulingo_history_events WHERE id = ANY($1::text[])', [ids]);
    const found = new Set(rows.map(row => row.id));
    const missing = ids.filter(item => !found.has(item));
    if (missing.length) throw badRequest(`unknown event id(s) in relations: ${missing.join(', ')}`);
}

async function validateSection(client, id, action, fields) {
    const event = await eventRow(client, id, true);
    if (!event) throw notFound(`history event '${id}' not found`);
    // delete names the section by its heading and takes nothing else.
    if (action === 'delete' && Object.keys(fields).some(key => key !== 'heading')) throw badRequest('a section delete takes heading only');
    for (const key of action === 'delete' ? ['heading'] : ['heading', 'body']) if (!hasBoth(fields[key])) throw badRequest(`${key} must be {ko, en}, both non-empty`);
    for (const lang of action === 'delete' ? [] : ['ko', 'en']) {
        if (/(^|\n)\s*#{1,6} /.test(fields.body[lang])) throw badRequest(`body.${lang} contains a markdown heading line; one call is one section`);
    }
    if (action !== 'delete') assertKnownIndicators('body', fields.body);
    for (const lang of action === 'delete' ? [] : ['ko', 'en']) {
        if (badSectionMarker(fields.heading[lang])) throw badRequest(`heading.${lang}: the country marker is one group at the end, {japan usa}, not one brace per country`);
    }
    if (fields.after !== undefined && fields.after !== null && !isLocalized(fields.after)) throw badRequest('after must be {ko, en} headings, or omitted');
    for (const lang of ['ko', 'en']) {
        const parts = splitBody(event[`body_${lang}`]);
        const at = findSection(parts, fields.heading[lang]);
        if (action === 'create' && at >= 0) throw badRequest(`'${id}' already has a ${lang} section '${parts[at][0]}' on this topic; update it`);
        if (action !== 'create' && at < 0) {
            const headings = parts.map(part => part[0]).filter(Boolean).map(h => `'${h}'`).join(', ');
            throw badRequest(`'${id}' has no ${lang} section '${fields.heading[lang]}'; create it, or name one of: ${headings || '(no sections)'}`);
        }
        const anchor = String((fields.after || {})[lang] || '').trim();
        if (action === 'create' && anchor && findSection(parts, anchor) < 0) {
            throw badRequest(`after.${lang} '${anchor}' is not a heading of the ${lang} body; headings: ${parts.map(part => part[0]).filter(Boolean).map(h => `'${h}'`).join(', ')}`);
        }
    }
    return event;
}

async function validateEventPerson(client, id, fields, action) {
    const event = await eventRow(client, id, true);
    if (!event) throw notFound(`history event '${id}' not found`);
    // delete names the row by its person and takes nothing else (a wrong
    // person linked to the event: the namesake of the one meant).
    if (action === 'delete') {
        if (Object.keys(fields).some(key => key !== 'personId')) throw badRequest('an event person delete takes personId only');
        const linked = String(fields.personId || '').trim();
        if (!linked) throw badRequest('personId is required');
        if (!(await client.query('SELECT 1 FROM commulingo_history_event_people WHERE event_id = $1 AND person_id = $2', [id, linked])).rows.length) {
            throw notFound(`person '${linked}' is not linked to history event '${id}'`);
        }
        return event;
    }
    const sideIds = (Array.isArray(event.sides) ? event.sides : []).map(side => side && side.id).filter(Boolean);
    if (fields.side !== undefined && fields.side !== null) {
        if (typeof fields.side !== 'string' || !SIDE_ID.test(fields.side) || !sideIds.includes(fields.side)) {
            throw badRequest(sideIds.length ? `side must be one of ${sideIds.join(', ')}` : 'this event names no sides; omit side');
        }
    }
    const personId = String(fields.personId || '').trim();
    if (!personId) throw badRequest('personId is required');
    if (!(await client.query('SELECT 1 FROM commulingo_people WHERE id = $1', [personId])).rows.length) throw notFound(`person '${personId}' not found`);
    if (!RELATION_KINDS.includes(fields.relationKind)) throw badRequest(`relationKind must be one of ${RELATION_KINDS.join(', ')}`);
    if (sideIds.length && fields.relationKind === 'opponent') throw badRequest(`this event names its sides (${sideIds.join(', ')}); give the person's side instead of opponent`);
    if (!hasBoth(fields.relation)) throw badRequest('relation needs ko and en');
    // The caption under the person is optional for operator backfills; the
    // curator's own policy requires it before calling.
    if (fields.note !== undefined && fields.note !== null && !isLocalized(fields.note)) throw badRequest('note must be {ko, en}');
    if (fields.sortOrder !== undefined && fields.sortOrder !== null && !Number.isInteger(fields.sortOrder)) throw badRequest('sortOrder must be an integer, or null to append');
    return event;
}

async function applyEvent(client, id, fields, actor) {
    fields = { ...fields };
    for (const key of LOCALIZED_EVENT_KEYS) if (Object.hasOwn(fields, key)) fields[key] = koQuotes(fields[key]);
    if (Array.isArray(fields.timeline)) fields.timeline = fields.timeline.map(item => ({ ...item, title: koQuotes(item.title), body: koQuotes(item.body) }));
    const before = snapshot(await eventRow(client, id));
    const sets = [], values = [];
    for (const key of LOCALIZED_EVENT_KEYS) {
        if (isLocalized(fields[key])) {
            values.push(fields[key].ko || '', fields[key].en || '');
            sets.push(`${key}_ko = $${values.length - 1}`, `${key}_en = $${values.length}`);
        }
    }
    for (const key of ['timeline', 'sources', 'locations', 'countries', 'relations']) {
        if (fields[key] !== undefined && fields[key] !== null) {
            values.push(JSON.stringify(fields[key]));
            sets.push(`${key} = $${values.length}::jsonb`);
        }
    }
    if (isLocalized(fields.title)) {
        values.push(normalizeKoreanQuotes(fields.title.ko.trim()), fields.title.en.trim());
        sets.push(`title_ko = $${values.length - 1}`, `title_en = $${values.length}`);
    }
    if (fields.period) {
        const [sy, sm, sd] = fields.period.start;
        const [ey, em, ed] = fields.period.end || [];
        values.push(sy, sm ?? null, sd ?? null, ey ?? null, em ?? null, ed ?? null);
        sets.push(...['start_year', 'start_month', 'start_day', 'end_year', 'end_month', 'end_day'].map((column, i) => `${column} = $${values.length - 5 + i}`));
    }
    // focus and sides are nullable jsonb: null clears them (SQL NULL, never JSON null).
    for (const key of ['focus', 'sides']) {
        if (fields[key] !== undefined) {
            values.push(fields[key] === null ? null : JSON.stringify(key === 'focus' ? koQuotes(fields[key]) : fields[key].map(side => ({ ...side, label: koQuotes(side.label) }))));
            sets.push(`${key} = $${values.length}::jsonb`);
        }
    }
    if (sets.length) {
        values.push(id);
        await client.query(`UPDATE commulingo_history_events SET ${sets.join(', ')}, updated_at = NOW() WHERE id = $${values.length}`, values);
    }
    await writeRevision(client, 'history_event', id, 'update event', { before, after: snapshot(await eventRow(client, id)) }, actor);
    return { summary: `updated event '${id}' (${Object.keys(fields).sort().join(', ') || 'no fields'})` };
}

async function applySection(client, id, action, fields, actor) {
    fields = { ...fields, heading: koQuotes(fields.heading), body: action === 'delete' ? {} : koQuotes(fields.body) };
    const row = await eventRow(client, id);
    const after = fields.after || {};
    const body = lang => spliceSection(row[`body_${lang}`], fields.heading[lang], fields.body[lang], after[lang], action);
    await client.query('UPDATE commulingo_history_events SET body_ko = $1, body_en = $2, updated_at = NOW() WHERE id = $3', [body('ko'), body('en'), id]);
    const heading = fields.heading.ko || fields.heading.en;
    await writeRevision(client, 'history_event', id, `${action} body section '${heading}'`, { before: snapshot(row), after: snapshot(await eventRow(client, id)) }, actor);
    return { summary: `${{ create: 'added', update: 'rewrote', delete: 'removed' }[action]} body section '${heading}' of event '${id}'` };
}

async function applyEventPerson(client, id, fields, actor, action) {
    if (action === 'delete') {
        const linked = String(fields.personId).trim();
        const { rows: gone } = await client.query(
            `DELETE FROM commulingo_history_event_people WHERE event_id = $1 AND person_id = $2
             RETURNING event_id, person_id, sort_order, relation_kind, relation_ko, relation_en, note_ko, note_en, side`, [id, linked]);
        await writeRevision(client, 'history_event_person', `${id}/${linked}`, 'remove history event person',
            { before: gone[0] || null, after: null }, actor);
        return { summary: `unlinked person '${linked}' from history event '${id}'` };
    }
    // Only a note the patch carries is normalized: adding the key would turn
    // "keep the caption" into "clear it".
    fields = { ...fields, relation: koQuotes(fields.relation), ...(Object.hasOwn(fields, 'note') ? { note: koQuotes(fields.note) } : {}) };
    const personId = String(fields.personId).trim();
    const { rows } = await client.query(
        `SELECT event_id, person_id, sort_order, relation_kind, relation_ko, relation_en, note_ko, note_en, side
         FROM commulingo_history_event_people WHERE event_id = $1 AND person_id = $2`, [id, personId]);
    const before = rows[0] || null;
    const sortOrder = Number.isInteger(fields.sortOrder) ? fields.sortOrder
        : before ? before.sort_order
            : (await client.query('SELECT COALESCE(MAX(sort_order), -1) + 1 AS next FROM commulingo_history_event_people WHERE event_id = $1', [id])).rows[0].next;
    // A patch without "side" keeps the stored side; "side": null clears it.
    // Without "note" an existing caption is kept too.
    const note = isLocalized(fields.note) ? fields.note : {};
    await client.query(
        `INSERT INTO commulingo_history_event_people
            (event_id, person_id, sort_order, relation_kind, relation_ko, relation_en, note_ko, note_en, side)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
         ON CONFLICT (event_id, person_id) DO UPDATE SET
            sort_order = EXCLUDED.sort_order, relation_kind = EXCLUDED.relation_kind,
            relation_ko = EXCLUDED.relation_ko, relation_en = EXCLUDED.relation_en,
            note_ko = CASE WHEN $11 THEN EXCLUDED.note_ko ELSE commulingo_history_event_people.note_ko END,
            note_en = CASE WHEN $11 THEN EXCLUDED.note_en ELSE commulingo_history_event_people.note_en END,
            side = CASE WHEN $10 THEN EXCLUDED.side ELSE commulingo_history_event_people.side END`,
        [id, personId, sortOrder, fields.relationKind, fields.relation.ko, fields.relation.en,
            note.ko || '', note.en || '', fields.side ?? null, Object.hasOwn(fields, 'side'), Object.hasOwn(fields, 'note')]);
    await writeRevision(client, 'history_event_person', `${id}/${personId}`, 'upsert history event person',
        { before, after: { ...fields, eventId: id, sortOrder } }, actor);
    return { summary: `linked person '${personId}' to history event '${id}'` };
}

async function applyOfficeRow(client, id, action, fields, actor) {
    const options = { client, changedBy: actor };
    if (action === 'create') {
        const row = await offices.createOfficeRowAdmin(id, fields, options);
        return { summary: `created office row #${row.id} in '${id}'`, rowId: row.id };
    }
    if (action === 'update') {
        await offices.updateOfficeRowAdmin(id, fields, options);
        return { summary: `updated office row #${id}` };
    }
    await offices.deleteOfficeRowAdmin(id, options);
    return { summary: `deleted office row #${id}` };
}

async function validate(client, target, action, id, fields) {
    if (target === 'history_event') return validateEvent(client, id, fields);
    if (target === 'history_event_section') return validateSection(client, id, action, fields);
    if (target === 'history_event_person') return validateEventPerson(client, id, fields, action);
    // Office rows are validated by the office store when applied (savepoint below).
    if (fields.personId && !(await client.query('SELECT 1 FROM commulingo_people WHERE id = $1', [fields.personId])).rows.length) {
        throw notFound(`personId '${fields.personId}' does not exist`);
    }
    return null;
}

async function apply(client, target, action, id, fields, actor) {
    if (target === 'history_event') return applyEvent(client, id, fields, actor);
    if (target === 'history_event_section') return applySection(client, id, action, fields, actor);
    if (target === 'history_event_person') return applyEventPerson(client, id, fields, actor, action);
    return applyOfficeRow(client, id, action, fields, actor);
}

function rowIdOf(value) {
    const id = String(value ?? '').trim();
    if (!/^[1-9][0-9]{0,17}$/.test(id)) throw badRequest('office row update/delete targets a numeric row id');
    return id;
}

function checkRequest(target, action, fields) {
    if (!TARGETS.includes(target)) throw badRequest(`invalid content target '${target}'`);
    if (!ACTIONS[target].includes(action)) throw badRequest(`${target} supports ${ACTIONS[target].join('/')} only`);
    if (!fields || typeof fields !== 'object' || Array.isArray(fields)) throw badRequest('fields must be an object');
    checkKeys(target, fields);
}

// request: {target, action, id, fields, sources, confidence?, directApply?, dryRun?, changedBy, expectedUpdatedAt?}
async function submitContentEdit(request, options = {}) {
    const { target, action } = request;
    const fields = request.fields || {};
    checkRequest(target, action, fields);
    // Office row update/delete target a numeric row id; everything else a slug.
    const id = target === 'office_row' && action !== 'create' ? rowIdOf(request.id) : requireId(String(request.id ?? ''), `${target} id`);
    const sources = Array.isArray(request.sources) ? request.sources.filter(s => typeof s === 'string' && s.trim()) : [];
    const actor = options.changedBy || request.changedBy || 'commulingo-editorial';
    return withTransaction(options, async client => {
        const event = await validate(client, target, action, id, fields);
        if (target !== 'office_row') assertEventFresh(event, request.expectedUpdatedAt);
        else if (request.expectedUpdatedAt !== undefined) throw badRequest('expectedUpdatedAt applies to history event targets');
        const pending = !options.reviewed && request.directApply === false;
        await client.query('SAVEPOINT content_validation');
        const applied = await apply(client, target, action, id, fields, actor);
        if (pending || request.dryRun) await client.query('ROLLBACK TO SAVEPOINT content_validation');
        await client.query('RELEASE SAVEPOINT content_validation');
        if (request.dryRun) return { status: 'validated', wouldStage: pending };
        let suggestionId = options.suggestionId;
        if (!suggestionId) {
            suggestionId = (await client.query(
                `INSERT INTO commulingo_agent_suggestions
                    (target_type, target_id, action, patch_json, source_refs, confidence, status, suggested_by, reviewer, review_note, reviewed_at)
                 VALUES ($1, $2, $3, $4::jsonb, $5::jsonb, $6, $7, $8, $9, $10, CASE WHEN $7 = 'approved' THEN NOW() ELSE NULL END)
                 RETURNING id`,
                [target, id, action, JSON.stringify(fields), JSON.stringify(sources), request.confidence ?? null,
                    pending ? 'pending' : 'approved', actor, pending ? '' : 'auto:direct_apply', pending ? '' : 'applied directly'])).rows[0].id;
        } else {
            await client.query(`UPDATE commulingo_agent_suggestions SET status = 'approved', reviewer = $2, review_note = $3, reviewed_at = NOW() WHERE id = $1`,
                [suggestionId, actor, options.note || 'reviewed through shared store']);
        }
        return pending ? { status: 'pending', suggestionId } : { status: 'approved', suggestionId, ...applied };
    });
}

async function reviewContentSuggestion(id, approve, note, options = {}) {
    return withTransaction(options, async client => {
        const row = (await client.query('SELECT * FROM commulingo_agent_suggestions WHERE id = $1 FOR UPDATE', [id])).rows[0];
        if (!row || !TARGETS.includes(row.target_type)) throw notFound('content suggestion not found');
        if (row.status !== 'pending') throw Object.assign(badRequest(`suggestion already ${row.status}`), { status: 409 });
        if (!approve) {
            await client.query("UPDATE commulingo_agent_suggestions SET status = 'rejected', reviewer = $2, review_note = $3, reviewed_at = NOW() WHERE id = $1",
                [id, options.changedBy || 'admin-review', note || 'rejected']);
            return { status: 'rejected', suggestionId: id };
        }
        if (!String(note || '').trim()) throw badRequest('approval requires a review note');
        return submitContentEdit({ target: row.target_type, action: row.action, id: row.target_id, fields: row.patch_json,
            sources: row.source_refs, confidence: row.confidence },
        { client, reviewed: true, suggestionId: id, note, changedBy: options.changedBy || `agent-suggestion:${id}` });
    });
}

module.exports = { submitContentEdit, reviewContentSuggestion, validateEvent, validateEventPerson, assertEventFresh, splitBody, findSection, spliceSection, headingKey, TARGETS, RELATION_KINDS };
