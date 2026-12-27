const { validateActivities, assertNoNewLegacyBasis, assertNewActivitiesDated } = require('./person-activities');
const { validateEditorial, reviewReasons, recordEvidence, assertIdentityEvidence } = require('./person-editorial-policy');
const { planCollectionEdits, applyCareerEdits } = require('./people-collection-edits');
const { personRevision, assertExpectedRevision } = require('./people-edit-version');
const { readSnapshot } = require('./read-snapshot');
const { mergePersonPatch } = require('./people-patch');
const { assertLinkExpressions } = require('./link-expressions');
const { assertAliases, assertPersonHeadwords } = require('./headword-validation');
const db = require('../../config/database');
const { normalizeFateLabel } = require('./people-standard');
const { composeFromParts, personName, personNames } = require('./person-name');
const { requiresSurname } = require('./native-script');
const { keptPersonAliases } = require('./person-alias-rules');
const { periodColumns, periodFromRow, formatBoth, PERIOD_COLUMNS, periodValues } = require('./career-period');
const { t, localized, contentLocalized, badRequest, parseLifeYears, requireId } = require('./people-admin-fields');
const { withTransaction, writeRevision } = require('./admin-tx');
const { careerRoleProblems, fateLabelProblems, nationalityLabelProblems } = require('./person-card-validation');
const { personLifeProblems, parseLifeYears: parsePersonLifeYearsFull } = require('./person-life-years');
const { resolveLifeDates } = require('./person-life-dates');
const { normalizeWikidataId } = require('./person-wikidata');
const { assertIdKeepsLetters, nationality, normalizeNationality, requireNationalOrigin, requirePatronymicState, assertNativeScript, withNativeNameAliases, collapseSpaces, splitFullName, composeFullName, resolveNameParts, assertSingleName, assertFamilyFirstParts, assertNoPatronymicForNameOrder, assertPatronymicHasGiven, assertPatronymicSeparate, normalizeNameQualifier } = require('./people-admin-validation');

// Office id -> country, for the activity officeId check.
async function officeIdSet(client) {
    const { rows } = await client.query('SELECT id, country FROM commulingo_offices');
    return new Map(rows.map(row => [row.id, row.country]));
}

// Person records for the CommuLingo admin API: list/get, create/update/
// delete with the child tables (aliases, scenes, patronymic, career).
// Offices and sections have their own stores; name/nationality rules are in
// people-admin-validation.js; field helpers and the transaction/revision
// primitives are shared with them.


// Card labels are short and never a place: the same rule the audit script
// checks after hand-run SQL (data/commulingo/person-card-validation.js).
function assertCardLabels({ fateKind, fateKo, fateEn, citizenship, origin }) {
    const problems = [
        ...fateLabelProblems({ kind: fateKind, ko: fateKo, en: fateEn }),
        ...nationalityLabelProblems({
            citizenshipCode: citizenship && citizenship.code,
            citizenshipKo: citizenship && citizenship.ko,
            citizenshipEn: citizenship && citizenship.en,
            originCode: origin && origin.code,
            originKo: origin && origin.ko,
            originEn: origin && origin.en,
        }),
    ];
    if (problems.length) throw badRequest(problems.join(' | '));
}

function rowToPerson(row) {
    const origin = nationality(row.origin_code, row.origin_label_ko, row.origin_label_en);
    return {
        id: row.id,
        activities: row.activities || [],
        group: row.group_id,
        groupId: row.group_id,
        initial: row.initial || '',
        cyrillic: row.cyrillic || '',
        nativeName: row.cyrillic || '',
        citizenship: nationality(row.citizenship_code, row.citizenship_label_ko, row.citizenship_label_en),
        origin,
        nationalOrigin: origin,
        years: row.years_label || '',
        birthYear: row.birth_year,
        deathYear: row.death_year,
        lifeDates: { birth: row.birth_date || null, death: row.death_date || null },
        wikidataId: row.wikidata_id || null,
        // Fields researched and found empty (registry person_checked_empty_set).
        checkedEmpty: row.checked_empty || {},
        name: personNames(row),
        givenName: t(row.given_name_ko, row.given_name_en),
        familyName: t(row.family_name_ko, row.family_name_en),
        nameQualifier: t(row.name_qualifier_ko, row.name_qualifier_en),
        epithet: t(row.epithet_ko, row.epithet_en),
        moment: t(row.moment_ko, row.moment_en),
        bio: t(row.bio_ko, row.bio_en),
        fate: {
            kind: row.fate_kind || '',
            label: t(row.fate_label_ko, row.fate_label_en),
        },
    };
}

async function getPersonAdmin(personId, options = {}) {
    if (!options.client) return readSnapshot(client => getPersonAdmin(personId, { ...options, client }));
    const id = requireId(personId, 'person id');
    const client = options.client || db;
    const personResult = await client.query(
        `SELECT id, group_id, initial, cyrillic, years_label, birth_year, death_year,
                given_name_ko, given_name_en, family_name_ko, family_name_en,
                name_qualifier_ko, name_qualifier_en,
                epithet_ko, epithet_en, moment_ko, moment_en, bio_ko, bio_en,
                fate_kind, fate_label_ko, fate_label_en,
                citizenship_code, citizenship_label_ko, citizenship_label_en,
                origin_code, origin_label_ko, origin_label_en,
                to_jsonb(commulingo_people)->'link_expressions' AS link_expressions,
                to_jsonb(commulingo_people)->'birth_date' AS birth_date,
                to_jsonb(commulingo_people)->'death_date' AS death_date,
                to_jsonb(commulingo_people)->>'wikidata_id' AS wikidata_id,
                COALESCE(to_jsonb(commulingo_people)->'checked_empty', '{}'::jsonb) AS checked_empty,
                COALESCE(to_jsonb(commulingo_people)->'activities', '[]'::jsonb) AS activities
         FROM commulingo_people
         WHERE id = $1`,
        [id]
    );
    if (!personResult.rows.length) return null;

    const [
        patronymicResult,
        aliasResult,
        sceneResult,
        careerResult,
        officeRowResult,
    ] = await Promise.all([
        client.query(
            `SELECT patronymic_ko, patronymic_en, cyrillic_patronymic
             FROM commulingo_person_patronymics
             WHERE person_id = $1`,
            [id]
        ),
        client.query(
            `SELECT lang, alias
             FROM commulingo_person_aliases
             WHERE person_id = $1
             ORDER BY lang, sort_order, alias`,
            [id]
        ),
        client.query(
            `SELECT collection_id, episode_id
             FROM commulingo_person_scenes
             WHERE person_id = $1
             ORDER BY sort_order, collection_id, episode_id`,
            [id]
        ),
        client.query(
            `SELECT id, ${PERIOD_COLUMNS.join(', ')}, role_ko, role_en
             FROM commulingo_person_career_entries
             WHERE person_id = $1
             ORDER BY sort_order, id`,
            [id]
        ),
        client.query(
            `SELECT r.id, r.office_id, o.title_ko, o.title_en, ${PERIOD_COLUMNS.map(c => 'r.' + c).join(', ')},
                    r.body_ko, r.body_en, r.note_ko, r.note_en
             FROM commulingo_office_rows r
             JOIN commulingo_offices o ON o.id = r.office_id
             WHERE r.person_id = $1
             ORDER BY o.sort_order, r.sort_order, r.id`,
            [id]
        ),
    ]);

    const person = rowToPerson(personResult.rows[0]);
    const patronymic = patronymicResult.rows[0] || {};
    person.patronymic = t(patronymic.patronymic_ko, patronymic.patronymic_en);
    person.cyrillicPatronymic = patronymic.cyrillic_patronymic || '';
    person.linkExpressions = personResult.rows[0].link_expressions || [];
    person.aliases = { ko: [], en: [] };
    aliasResult.rows.forEach(row => {
        person.aliases[row.lang].push(row.alias);
    });
    person.scenes = sceneResult.rows.map(row => [row.collection_id, row.episode_id]);
    // `y` is the formatted display, read-only; writes send `period`.
    person.career = careerResult.rows.map(row => {
        const period = periodFromRow(row);
        return { id: row.id, period, y: formatBoth(period), r: t(row.role_ko, row.role_en) };
    });
    person.institutionRows = officeRowResult.rows.map(row => ({
        id: row.id,
        officeId: row.office_id,
        officeTitle: t(row.title_ko, row.title_en),
        period: periodFromRow(row),
        years: formatBoth(periodFromRow(row)),
        body: t(row.body_ko, row.body_en),
        note: t(row.note_ko, row.note_en),
    }));
    person.revision = await personRevision(client, id);
    return person;
}

// The person's own names per language, read after this transaction's name
// writes so a rename and its aliases are checked together.
async function ownNames(client, personId) {
    const { rows: [row] } = await client.query(
        `SELECT p.given_name_ko, p.given_name_en, p.family_name_ko, p.family_name_en, p.citizenship_code,
                t.patronymic_ko, t.patronymic_en
         FROM commulingo_people p LEFT JOIN commulingo_person_patronymics t ON t.person_id = p.id
         WHERE p.id = $1`, [personId]);
    if (!row) return {};
    return Object.fromEntries(['ko', 'en'].map(lang => {
        const given = row[`given_name_${lang}`] || '';
        const family = row[`family_name_${lang}`] || '';
        const patronymic = row[`patronymic_${lang}`] || '';
        const full = composeFromParts(given, patronymic, family, lang, row.citizenship_code || '');
        return [lang, { name: personName(row, lang), family, full, joinedGiven: requiresSurname(row.citizenship_code || '') }];
    }));
}

// An alias that repeats the person's own name is not stored; the caller hears
// of it through options.notices (the editorial service returns them).
async function replaceAliases(client, personId, given, options = {}) {
    assertAliases(given);
    const { aliases, dropped } = keptPersonAliases(given, await ownNames(client, personId));
    for (const { lang, alias } of dropped) {
        options.notices?.push(`aliases.${lang} '${alias}' left out: the headword and its bare family name are already searched and linked`);
    }
    await client.query('DELETE FROM commulingo_person_aliases WHERE person_id = $1', [personId]);
    for (const lang of ['ko', 'en']) {
        const values = Array.isArray(aliases[lang]) ? aliases[lang] : [];
        for (const [index, alias] of values.entries()) {
            const value = typeof alias === 'string' ? alias.trim() : '';
            if (!value) continue;
            await client.query(
                `INSERT INTO commulingo_person_aliases (person_id, lang, alias, sort_order)
                 VALUES ($1, $2, $3, $4)
                 ON CONFLICT (person_id, lang, alias)
                 DO UPDATE SET sort_order = EXCLUDED.sort_order`,
                [personId, lang, value, index]
            );
        }
    }
}

async function replaceScenes(client, personId, scenes) {
    if (!scenes) return;
    await client.query('DELETE FROM commulingo_person_scenes WHERE person_id = $1', [personId]);
    for (const [index, scene] of scenes.entries()) {
        if (!Array.isArray(scene) || scene.length < 2) continue;
        const collectionId = typeof scene[0] === 'string' ? scene[0].trim() : '';
        const episodeId = typeof scene[1] === 'string' ? scene[1].trim() : '';
        if (!collectionId || !episodeId) continue;
        await client.query(
            `INSERT INTO commulingo_person_scenes
                (person_id, collection_id, episode_id, sort_order)
             VALUES ($1, $2, $3, $4)`,
            [personId, collectionId, episodeId, index]
        );
    }
}

async function replacePatronymic(client, personId, state) {
    await client.query('DELETE FROM commulingo_person_patronymics WHERE person_id = $1', [personId]);
    if (!state.ko && !state.en && !state.native) return;
    await client.query(
        `INSERT INTO commulingo_person_patronymics
            (person_id, patronymic_ko, patronymic_en, cyrillic_patronymic, updated_at)
         VALUES ($1, $2, $3, $4, NOW())`,
        [personId, state.ko, state.en, state.native]
    );
}

// A full career list is checked row by row against careerRoleProblems, except
// rows sent back unchanged from `previous` (the stored list): old rows predate
// the 2026-11-22 row rules and stay until someone edits them.
function careerRowKey(entry) {
    const role = (entry && (entry.r || entry.role)) || {};
    return JSON.stringify([periodColumns(entry && entry.period), String(role.ko || '').trim(), String(role.en || '').trim()]);
}

function assertCareerRows(career, previous = []) {
    const kept = new Set(previous.map(careerRowKey));
    for (const [index, entry] of (career || []).entries()) {
        periodColumns(entry && entry.period, `career[${index}].period`);
        if (kept.has(careerRowKey(entry))) continue;
        const problems = careerRoleProblems(entry);
        if (problems.length) throw badRequest(problems.join(' | '));
    }
}

async function replaceCareer(client, personId, career, previous) {
    if (!career) return;
    assertCareerRows(career, previous);
    await client.query('DELETE FROM commulingo_person_career_entries WHERE person_id = $1', [personId]);
    for (const [index, entry] of career.entries()) {
        const cols = periodColumns(entry && entry.period, `career[${index}].period`);
        const role = entry.r || entry.role || {};
        const values = periodValues(cols);
        await client.query(
            `INSERT INTO commulingo_person_career_entries
                (person_id, sort_order, ${PERIOD_COLUMNS.join(', ')}, role_ko, role_en, updated_at)
             VALUES (${[...Array(values.length + 4).keys()].map(i => '$' + (i + 1)).join(', ')}, NOW())`,
            [personId, index, ...values, contentLocalized(role, 'ko'), localized(role, 'en')]
        );
    }
}

// One card per Wikidata item: name the card that already holds it instead of
// surfacing the unique-index error.
async function uniqueWikidataId(client, value, personId) {
    const qid = normalizeWikidataId(value);
    if (!qid) return null;
    const { rows } = await client.query('SELECT id FROM commulingo_people WHERE wikidata_id = $1 AND id <> $2', [qid, personId]);
    if (rows.length) throw badRequest(`wikidataId ${qid} already belongs to ${rows[0].id}; compare identities (duplicate card?)`);
    return qid;
}

async function createPersonAdmin(rawPayload, options = {}) {
    const payload = withNativeNameAliases(rawPayload || {});
    if (['aliasEdits', 'careerEdits', 'sceneEdits', 'expectedRevision'].some(key => payload[key] !== undefined)) {
        throw badRequest('collection edits and expectedRevision are update-only fields');
    }
    validateEditorial(payload, options);
    const lifeProblems = personLifeProblems(payload.years ?? '', payload.fate);
    if (lifeProblems.length) throw badRequest(lifeProblems.join(' | '));
    assertPersonHeadwords(payload);
    if (payload.linkExpressions !== undefined) assertLinkExpressions(payload.linkExpressions);
    // A new person is registered with documented activities (function,
    // affiliation, evidence — activity-schema.json); the card, filters and
    // icon come from them. A legacy `role` key is ignored (the table is gone).
    if (!Array.isArray(payload.activities) || !payload.activities.length) {
        throw badRequest('activities are required on create: at least one documented activity with exactly one primary (functionId, affiliationId/affiliationStatus, relation, evidence)');
    }
    return withTransaction(options, async client => {
        const id = requireId(payload.id, 'person id');
        await client.query("SELECT pg_advisory_xact_lock(hashtext('commulingo-person-create'))");
        const citizenship = normalizeNationality(payload.citizenship || null, 'citizenship');
        const originInput = requireNationalOrigin(payload);
        const origin = normalizeNationality(originInput.touched ? originInput.value : null, 'nationalOrigin');
        const patronymicState = requirePatronymicState(payload, {}, payload.cyrillic || '');
        assertNativeScript(payload, { citizenship: citizenship.code, origin: origin.code });
        const groupId = requireId(payload.groupId || payload.group, 'group id');
        const partsKo = resolveNameParts(payload, 'ko', citizenship.code);
        const partsEn = resolveNameParts(payload, 'en', citizenship.code);
        if (!partsKo.full || !partsEn.full) {
            throw badRequest('name.ko and name.en (or givenName/familyName per language) are required');
        }
        assertSingleName(partsKo, 'ko', citizenship.code);
        assertSingleName(partsEn, 'en', citizenship.code);
        assertFamilyFirstParts(partsKo, partsEn, citizenship.code);
        assertNoPatronymicForNameOrder(patronymicState, citizenship.code);
        assertPatronymicHasGiven(partsKo, patronymicState.ko, 'ko');
        assertPatronymicHasGiven(partsEn, patronymicState.en, 'en');
        assertPatronymicSeparate(partsKo, patronymicState.ko, 'ko');
        assertPatronymicSeparate(partsEn, patronymicState.en, 'en');
        const nameKo = partsKo.full;
        const nameEn = partsEn.full;
        const qualifier = normalizeNameQualifier(payload.nameQualifier === undefined ? null : payload.nameQualifier);
        assertIdKeepsLetters(id, nameEn);
        assertIdentityEvidence(payload, [partsKo, partsEn]);
        const fold = text => text.normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
        const { rows: people } = await client.query(`SELECT id, given_name_ko, given_name_en, family_name_ko, family_name_en,
                citizenship_code, name_qualifier_ko FROM commulingo_people`);
        const { rows: aliasRows } = await client.query('SELECT person_id, lang, alias FROM commulingo_person_aliases');
        const candidates = [
            ...people.map(row => ({ id: row.id, name_ko: personName(row, 'ko'), name_en: personName(row, 'en'), qualifier: row.name_qualifier_ko })),
            ...aliasRows.map(row => ({ id: row.person_id, name_ko: row.lang === 'ko' ? row.alias : '', name_en: row.lang === 'en' ? row.alias : '', qualifier: null })),
        ];
        // A namesake that already carries a different qualifier is a known
        // distinct person (the second 오토 브라운); everything else is a suspect.
        const duplicate = candidates.find(row => !(qualifier.ko && row.qualifier && row.qualifier !== qualifier.ko)
            && ((row.name_ko && fold(row.name_ko) === fold(nameKo)) || (row.name_en && fold(row.name_en) === fold(nameEn))));
        if (duplicate && !(options.reviewed && payload.reviewFlags?.includes('identity_uncertain'))) {
            throw badRequest(`possible duplicate person ${duplicate.id}; compare identities before registering`);
        }

        const sortResult = await client.query(
            'SELECT COALESCE(MAX(sort_order), -1) + 1 AS next_sort FROM commulingo_people'
        );
        const years = parseLifeYears(payload.years || '');
        const fateKo = payload.fate ? normalizeFateLabel(contentLocalized(payload.fate.label, 'ko'), years.deathYear) : '';
        const fateEn = payload.fate ? normalizeFateLabel(localized(payload.fate.label, 'en'), years.deathYear) : '';
        assertCardLabels({ fateKind: payload.fate ? payload.fate.kind || '' : '', fateKo, fateEn, citizenship, origin });
        await client.query(
            `INSERT INTO commulingo_people
                (id, group_id, sort_order, initial, cyrillic, years_label, birth_year, death_year,
                 given_name_ko, given_name_en, family_name_ko, family_name_en,
                 epithet_ko, epithet_en, moment_ko, moment_en, bio_ko, bio_en,
                 fate_kind, fate_label_ko, fate_label_en,
                 citizenship_code, citizenship_label_ko, citizenship_label_en,
                 origin_code, origin_label_ko, origin_label_en, name_qualifier_ko, name_qualifier_en, updated_at)
             VALUES
                ($1, $2, $3, $4, $5, $6, $7, $8,
                 $9, $10, $11, $12, $13, $14, $15, $16, $17, $18,
                 $19, $20, $21,
                 $22, $23, $24,
                 $25, $26, $27, $28, $29, NOW())`,
            [
                id,
                groupId,
                Number.isInteger(payload.sortOrder) ? payload.sortOrder : sortResult.rows[0].next_sort,
                payload.initial || '',
                payload.cyrillic || '',
                payload.years || '',
                years.birthYear,
                years.deathYear,
                partsKo.given,
                partsEn.given,
                partsKo.family,
                partsEn.family,
                contentLocalized(payload.epithet, 'ko'),
                localized(payload.epithet, 'en'),
                contentLocalized(payload.moment, 'ko'),
                localized(payload.moment, 'en'),
                contentLocalized(payload.bio, 'ko'),
                localized(payload.bio, 'en'),
                payload.fate ? payload.fate.kind || '' : '',
                fateKo,
                fateEn,
                citizenship.code,
                citizenship.ko,
                citizenship.en,
                origin.code,
                origin.ko,
                origin.en,
                qualifier.ko,
                qualifier.en,
            ]
        );
        if (payload.linkExpressions !== undefined) {
            await client.query('UPDATE commulingo_people SET link_expressions = $1::jsonb WHERE id = $2', [JSON.stringify(payload.linkExpressions), id]);
        }
        if (payload.lifeDates) {
            const dates = resolveLifeDates(payload.lifeDates, null, parsePersonLifeYearsFull(payload.years || ''));
            await client.query('UPDATE commulingo_people SET birth_date = $2, death_date = $3 WHERE id = $1', [id, dates.birth, dates.death]);
        }
        if (payload.wikidataId !== undefined) {
            await client.query('UPDATE commulingo_people SET wikidata_id = $2 WHERE id = $1', [id, await uniqueWikidataId(client, payload.wikidataId, id)]);
        }
        await replacePatronymic(client, id, patronymicState);
        await replaceAliases(client, id, payload.aliases || { ko: [], en: [] }, options);
        await replaceScenes(client, id, payload.scenes || []);
        await replaceCareer(client, id, payload.career || []);
        if (payload.activities !== undefined) {
            assertNoNewLegacyBasis(payload.activities);
            assertNewActivitiesDated(payload.activities);
            validateActivities(payload.activities, payload.sources || options.sources || [], { officeIds: await officeIdSet(client) });
            await client.query('UPDATE commulingo_people SET activities=$2::jsonb, updated_at=NOW() WHERE id=$1', [id, JSON.stringify(payload.activities)]);
        }
        const person = await getPersonAdmin(id, { client });
        await recordEvidence(client, id, '', payload, options, person.revision);
        await writeRevision(client, 'person', id, 'create person', person, options.changedBy);
        return person;
    });
}

async function updatePersonAdmin(personId, rawPayload, options = {}) {
    let payload = withNativeNameAliases(rawPayload || {});
    assertPersonHeadwords(payload);
    if (payload.linkExpressions !== undefined) assertLinkExpressions(payload.linkExpressions);
    return withTransaction(options, async client => {
        const id = requireId(personId, 'person id');
        await client.query('SELECT id FROM commulingo_people WHERE id = $1 FOR UPDATE', [id]);
        const before = await getPersonAdmin(id, { client });
        if (!before) {
            const err = new Error('person not found');
            err.status = 404;
            throw err;
        }
        assertExpectedRevision(payload.expectedRevision, before.revision, options.requireRevision !== false);
        validateEditorial(payload, options);
        if (!options.reviewed && reviewReasons('person', 'update', payload, before).length) {
            const error = badRequest('edit requires review; submit through the shared editorial service'); error.status = 422; throw error;
        }
        const collections = planCollectionEdits(before, payload);
        payload = mergePersonPatch(before, payload);
        if (payload.years !== undefined || payload.fate !== undefined) {
            const lifeProblems = personLifeProblems(
                payload.years !== undefined ? payload.years : before.years,
                payload.fate !== undefined ? payload.fate : before.fate
            );
            if (lifeProblems.length) throw badRequest(lifeProblems.join(' | '));
        }
        // The script check runs against the nationality the record will HAVE
        // after this patch, so fixing a wrong citizenship and the native name in
        // one call is accepted while either alone is still checked.
        const citizenship = payload.citizenship !== undefined
            ? normalizeNationality(payload.citizenship, 'citizenship')
            : { code: before.citizenship ? before.citizenship.code : '' };
        const originInput = requireNationalOrigin(payload);
        const origin = originInput.touched
            ? normalizeNationality(originInput.value, 'nationalOrigin')
            : { code: before.origin ? before.origin.code : '' };
        const patronymicState = requirePatronymicState(
            payload,
            {
                ko: localized(before.patronymic, 'ko'),
                en: localized(before.patronymic, 'en'),
                native: before.cyrillicPatronymic,
            },
            payload.cyrillic !== undefined ? payload.cyrillic : before.cyrillic
        );
        assertNativeScript(
            {
                ...payload,
                cyrillic: payload.cyrillic !== undefined ? payload.cyrillic : before.cyrillic,
                cyrillicPatronymic: patronymicState.native,
            },
            { citizenship: citizenship.code, origin: origin.code }
        );
        const sets = [];
        const values = [];
        function set(column, value) {
            values.push(value);
            sets.push(`${column} = $${values.length}`);
        }
        if (payload.group !== undefined || payload.groupId !== undefined) set('group_id', requireId(payload.groupId || payload.group, 'group id'));
        if (payload.sortOrder !== undefined) set('sort_order', payload.sortOrder);
        if (payload.initial !== undefined) set('initial', payload.initial || '');
        if (payload.cyrillic !== undefined) set('cyrillic', payload.cyrillic || '');
        if (payload.years !== undefined) {
            const years = parseLifeYears(payload.years || '');
            set('years_label', payload.years || '');
            set('birth_year', years.birthYear);
            set('death_year', years.deathYear);
        }
        if (payload.years !== undefined || payload.lifeDates !== undefined) {
            // A stored date must keep matching the years: changing a year
            // without lifeDates is refused when it would orphan the date.
            const years = parsePersonLifeYearsFull(payload.years !== undefined ? payload.years || '' : before.years);
            const dates = resolveLifeDates(payload.lifeDates, before.lifeDates, years);
            set('birth_date', dates.birth);
            set('death_date', dates.death);
        }
        if (payload.wikidataId !== undefined) set('wikidata_id', await uniqueWikidataId(client, payload.wikidataId, id));
        // Name parts: any of name / givenName / familyName recomputes all six
        // name columns so parts and the derived full name never diverge.
        const nameChanged = payload.name !== undefined
            || payload.givenName !== undefined
            || payload.familyName !== undefined
            || (payload.citizenship !== undefined && citizenship.code !== (before.citizenship?.code || ''));
        const storedParts = lang => ({
            given: collapseSpaces(localized(before.givenName, lang)),
            family: collapseSpaces(localized(before.familyName, lang)),
        });
        const effectiveParts = lang => {
            if (payload.givenName !== undefined || payload.familyName !== undefined) {
                const stored = storedParts(lang);
                const given = payload.givenName !== undefined
                    ? collapseSpaces(localized(payload.givenName, lang)) : stored.given;
                const family = payload.familyName !== undefined
                    ? collapseSpaces(localized(payload.familyName, lang)) : stored.family;
                return { given, family, full: composeFullName(given, family, lang, citizenship.code) };
            }
            const hasNameLanguage = typeof payload.name === 'string'
                ? lang === 'ko' : payload.name?.[lang] !== undefined;
            if (!hasNameLanguage) {
                const stored = storedParts(lang);
                return { ...stored, full: composeFullName(stored.given, stored.family, lang, citizenship.code) };
            }
            const full = collapseSpaces(localized(payload.name, lang));
            return { ...splitFullName(full, lang, citizenship.code), full };
        };
        let newPartsKo = null;
        let newPartsEn = null;
        if (nameChanged) {
            newPartsKo = effectiveParts('ko');
            newPartsEn = effectiveParts('en');
            if (!newPartsKo.full || !newPartsEn.full) {
                throw badRequest('name.ko and name.en (or givenName/familyName per language) are required');
            }
            assertSingleName(newPartsKo, 'ko', citizenship.code);
            assertSingleName(newPartsEn, 'en', citizenship.code);
            assertFamilyFirstParts(newPartsKo, newPartsEn, citizenship.code);
            set('given_name_ko', newPartsKo.given);
            set('given_name_en', newPartsEn.given);
            set('family_name_ko', newPartsKo.family);
            set('family_name_en', newPartsEn.family);
        }
        // Guard against embedding whenever the record's name or patronymic is
        // touched, checked against what the record will hold AFTER the patch.
        if (nameChanged || patronymicState.touched) {
            assertPatronymicSeparate(newPartsKo || storedParts('ko'), patronymicState.ko, 'ko');
            assertPatronymicSeparate(newPartsEn || storedParts('en'), patronymicState.en, 'en');
            assertNoPatronymicForNameOrder(patronymicState, citizenship.code);
            assertPatronymicHasGiven(newPartsKo || storedParts('ko'), patronymicState.ko, 'ko');
            assertPatronymicHasGiven(newPartsEn || storedParts('en'), patronymicState.en, 'en');
        }
        if (payload.nameQualifier !== undefined) {
            const qualifier = normalizeNameQualifier(payload.nameQualifier);
            set('name_qualifier_ko', qualifier.ko);
            set('name_qualifier_en', qualifier.en);
        }
        if (payload.linkExpressions !== undefined) set('link_expressions', JSON.stringify(payload.linkExpressions));
        if (payload.epithet !== undefined) {
            set('epithet_ko', contentLocalized(payload.epithet, 'ko'));
            set('epithet_en', localized(payload.epithet, 'en'));
        }
        if (payload.moment !== undefined) {
            set('moment_ko', contentLocalized(payload.moment, 'ko'));
            set('moment_en', localized(payload.moment, 'en'));
        }
        if (payload.bio !== undefined) {
            set('bio_ko', contentLocalized(payload.bio, 'ko'));
            set('bio_en', localized(payload.bio, 'en'));
        }
        let citizenshipLabels = null;
        let originLabels = null;
        if (payload.citizenship !== undefined) {
            const value = normalizeNationality(payload.citizenship, 'citizenship');
            citizenshipLabels = value;
            set('citizenship_code', value.code);
            set('citizenship_label_ko', value.ko);
            set('citizenship_label_en', value.en);
        }
        if (originInput.touched) {
            const value = normalizeNationality(originInput.value, 'nationalOrigin');
            originLabels = value;
            set('origin_code', value.code);
            set('origin_label_ko', value.ko);
            set('origin_label_en', value.en);
        }
        let fateKo = null;
        let fateEn = null;
        if (payload.fate !== undefined) {
            // Death year comes from an incoming years payload if present, else the
            // stored record — so the fate label is stripped against the right year.
            const deathYear = payload.years !== undefined
                ? parseLifeYears(payload.years || '').deathYear
                : before.deathYear;
            fateKo = payload.fate ? normalizeFateLabel(contentLocalized(payload.fate.label, 'ko'), deathYear) : '';
            fateEn = payload.fate ? normalizeFateLabel(localized(payload.fate.label, 'en'), deathYear) : '';
            set('fate_kind', payload.fate ? payload.fate.kind || '' : '');
            set('fate_label_ko', fateKo);
            set('fate_label_en', fateEn);
        }
        // Only the fields this patch touches are checked (existing rows may
        // carry tolerated legacy labels).
        assertCardLabels({ fateKind: payload.fate === undefined ? undefined : (payload.fate ? payload.fate.kind || '' : ''), fateKo, fateEn, citizenship: citizenshipLabels, origin: originLabels });
        if (sets.length) {
            set('updated_at', new Date());
            values.push(id);
            await client.query(
                `UPDATE commulingo_people SET ${sets.join(', ')} WHERE id = $${values.length}`,
                values
            );
        }
        if (patronymicState.touched) await replacePatronymic(client, id, patronymicState);
        if (payload.aliases !== undefined) await replaceAliases(client, id, payload.aliases, options);
        if (payload.scenes !== undefined) await replaceScenes(client, id, payload.scenes);
        if (payload.career !== undefined) await replaceCareer(client, id, payload.career, before.career);
        if (payload.activities !== undefined) {
            assertNoNewLegacyBasis(payload.activities, before.activities);
            assertNewActivitiesDated(payload.activities, before.activities);
            validateActivities(payload.activities, payload.sources || options.sources || [], { officeIds: await officeIdSet(client) });
            await client.query('UPDATE commulingo_people SET activities=$2::jsonb, updated_at=NOW() WHERE id=$1', [id, JSON.stringify(payload.activities)]);
        }
        if (collections.aliases !== undefined) await replaceAliases(client, id, collections.aliases, options);
        if (collections.scenes !== undefined) await replaceScenes(client, id, collections.scenes);
        await applyCareerEdits(client, id, collections.career);
        const after = await getPersonAdmin(id, { client });
        await recordEvidence(client, id, '', payload, options, after.revision);
        await writeRevision(client, 'person', id, 'update person', { before, after }, options.changedBy);
        return after;
    });
}

async function deletePersonAdmin(personId, options = {}) {
    return withTransaction(options, async client => {
        const id = requireId(personId, 'person id');
        await client.query('SELECT id FROM commulingo_people WHERE id = $1 FOR UPDATE', [id]);
        const before = await getPersonAdmin(id, { client });
        if (!before) {
            const err = new Error('person not found');
            err.status = 404;
            throw err;
        }
        assertExpectedRevision(options.expectedRevision, before.revision, options.requireRevision !== false);
        if (!options.reviewed) { const error = badRequest('deletion requires reviewed approval'); error.status = 422; throw error; }
        before.sections = (await client.query('SELECT * FROM commulingo_person_sections WHERE person_id=$1 ORDER BY sort_order,id', [id])).rows;
        await client.query('DELETE FROM commulingo_people WHERE id = $1', [id]);
        await writeRevision(client, 'person', id, 'delete person', before, options.changedBy);
        return { deleted: true, person: before };
    });
}

module.exports = { getPersonAdmin, createPersonAdmin, updatePersonAdmin, deletePersonAdmin };
