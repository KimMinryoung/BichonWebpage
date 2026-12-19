const { checkNativeScript, familyFirstJoiner, fusesFamilyName, requiresSurname, isSingleNameNation, isRegnalNumber } = require('./native-script');
const { hasFlag, flagLabel } = require('./flag-icons');
const { citizenshipOnlyCodes } = require('./nationality-policy.json');
const { canonicalNationalityLabel } = require('./nationality-filter');
const { mergePatronymicPatch, patronymicProblem, nationalOriginInput } = require('./person-name-validation');
const { t, localized, badRequest } = require('./people-admin-fields');

// Name and nationality rules for person writes: native-script checks,
// family/given/patronymic composition per nationality, and the aliases a
// native name implies. Pure functions — no DB access.

function nationality(code, ko, en) {
    if (!code) return null;
    return { code, label: t(ko || flagLabel(code, 'ko'), en || flagLabel(code, 'en')) };
}

// citizenship / origin payload: { code, label? } — the label defaults to the
// flag table, and {} (or null) clears the field. An unknown code is rejected
// rather than stored, since the card would render no flag for it.
function normalizeNationality(node, field) {
    if (node === null) return { code: '', ko: '', en: '' };
    if (typeof node !== 'object') throw badRequest(`${field} must be an object { code, label }`);
    const code = typeof node.code === 'string' ? node.code.trim() : '';
    if (!code) return { code: '', ko: '', en: '' };
    if (!hasFlag(code)) {
        throw badRequest(
            `${field}.code '${code}' is not a known nationality code (no flag icon). `
            + 'See FLAG_NAMES in data/commulingo/flag-icons.js.'
        );
    }
    if (['nationalOrigin', 'origin'].includes(field) && citizenshipOnlyCodes.includes(code)) {
        throw badRequest(`${field}.code '${code}' is citizenship-only. Use a sourced national/ethnic background; do not infer it from birthplace or citizenship.`);
    }
    return {
        code,
        ko: canonicalNationalityLabel(field, code, localized(node.label, 'ko'), 'ko'),
        en: canonicalNationalityLabel(field, code, localized(node.label, 'en'), 'en'),
    };
}

function requireNationalOrigin(payload) {
    const resolved = nationalOriginInput(payload);
    if (resolved.invalid) throw badRequest(resolved.invalid);
    return resolved;
}

function requirePatronymicState(payload, before, nativeName) {
    const state = mergePatronymicPatch(payload, before);
    const problem = patronymicProblem(state, nativeName);
    if (problem) throw badRequest(problem);
    return state;
}

// The native-name line must be written in the person's own script. Rejecting the
// mismatch here is what keeps a Russian transliteration from being filed under a
// Korean, Hungarian or Chinese figure (see data/commulingo/native-script.js).
function assertNativeScript(payload, { citizenship, origin }) {
    // An empty value has no script to be wrong about, so checkNativeScript
    // passes it — and nine cards created 2026-09-16..18 went out with a blank
    // line under the display name. The line is required; the override below
    // only waives the script check.
    if (!String(payload.cyrillic ?? '').trim()) {
        throw badRequest('cyrillic (nativeName) is required: the person\'s name in their own script — for a Latin-script nationality usually the English name verbatim, diacritics included');
    }
    if (payload.nativeScriptOverride === true) return;
    const checks = [
        ['cyrillic', payload.cyrillic],
        ['cyrillicPatronymic', payload.cyrillicPatronymic],
    ];
    for (const [field, value] of checks) {
        if (value === undefined || value === null || value === '') continue;
        const problem = checkNativeScript(value, { citizenship, origin, field });
        if (problem) throw badRequest(problem.message);
    }
}

// `cyrillic` is the legacy column name for the native-script name; `nativeName`
// is the same field under a name that does not mislead. Accept both on input.
function withNativeNameAliases(payload) {
    const merged = { ...payload };
    if (merged.cyrillic === undefined && merged.nativeName !== undefined) merged.cyrillic = merged.nativeName;
    if (merged.cyrillicPatronymic === undefined && merged.nativePatronymic !== undefined) {
        merged.cyrillicPatronymic = merged.nativePatronymic;
    }
    return merged;
}

function collapseSpaces(value) {
    return (value || '').trim().replace(/\s+/g, ' ');
}

function splitFullName(full, lang, citizenshipCode) {
    const name = collapseSpaces(full);
    if (!name) return { given: '', family: '' };
    // Single-token names (mononyms, and fused East Asian names until
    // familyFirstPartsProblem rejects them) live in family.
    if (!name.includes(' ')) return { given: '', family: name };
    // No-surname nations keep the whole name in family (멩기스투 하일레 마리암).
    if (isSingleNameNation(citizenshipCode)) return { given: '', family: name };
    // Family-first nationalities lead with the family name (Kim Mu-chong,
    // 도쿠다 규이치); everyone else ends with it.
    if (familyFirstJoiner(citizenshipCode, lang) !== null) {
        const idx = name.indexOf(' ');
        return { given: name.slice(idx + 1), family: name.slice(0, idx) };
    }
    const idx = name.lastIndexOf(' ');
    return { given: name.slice(0, idx), family: name.slice(idx + 1) };
}

// The derived full name honors the nationality's name order: 김+무정 → 김무정,
// Peng+Dehuai → Peng Dehuai, everyone else given-first with a space.
function composeFullName(given, family, lang, citizenshipCode) {
    const joiner = familyFirstJoiner(citizenshipCode, lang);
    if (joiner !== null && given && family) return `${family}${joiner}${given}`;
    return [given, family].filter(Boolean).join(' ');
}

// A fused Korean-text name (마오쩌둥) cannot be split from the string, so it
// arrives whole in family while its English parts split (Mao + Zedong): the
// two languages must agree on whether there is a given part. A Korean name
// always has one (허 + 가이, not 허가이 / "Ho Ka-i" whole). Returns '' or the
// problem; the audit reuses it for stored rows.
function familyFirstPartsProblem(partsKo, partsEn, citizenshipCode) {
    if (!fusesFamilyName(citizenshipCode)) return '';
    if (!!partsKo.given !== !!partsEn.given) {
        return `'${citizenshipCode}' name parts disagree: given "${partsKo.given}" / "${partsEn.given}" `
            + `(family "${partsKo.family}" / "${partsEn.family}") — send givenName and familyName for both `
            + 'languages (마오쩌둥: familyName {ko: "마오", en: "Mao"}, givenName {ko: "쩌둥", en: "Zedong"}); '
            + 'a mononym or pen name with no surname (푸이, 또흐우) leaves givenName empty in both';
    }
    if (requiresSurname(citizenshipCode) && !partsKo.given) {
        return `'${citizenshipCode}' names have a surname: "${partsKo.family}" / "${partsEn.family}" has no `
            + 'given part — send givenName and familyName for both languages '
            + '(허가이: familyName {ko: "허", en: "Ho"}, givenName {ko: "가이", en: "Kai"})';
    }
    // Korean given names are written joined in English (owner, 2026-11-25). A
    // space stays where the Korean name has one too (a baptismal name).
    if (requiresSurname(citizenshipCode) && /\p{L}[-‐–— ]\p{L}/u.test(partsEn.given) && !/\s/.test(partsKo.given)) {
        return `givenName.en "${partsEn.given}": Korean given names are written joined, without hyphen or space `
            + '(Park Chunghee, Kim Ilsung); do not add the separated form as an alias, the linker and search compute it';
    }
    return '';
}

function assertFamilyFirstParts(partsKo, partsEn, citizenshipCode) {
    const problem = familyFirstPartsProblem(partsKo, partsEn, citizenshipCode);
    if (problem) throw badRequest(problem);
}

// A no-surname nation (Mongolia, Ethiopia, Eritrea, Somalia) keeps the name
// whole in family; a given part means a father's name was split off as if it
// were a surname (수흐바타르 수흐바타르, 아트나푸 + 아바테). Monarchs keep the
// regnal shape (하일레 셀라시에 + 1세).
function assertSingleName(parts, lang, citizenshipCode) {
    // The name is only ever the composition of the parts (person-name.js; the
    // qualifier has its own field), so nothing in brackets may ride along in them.
    if (/[()（）]/.test(`${parts.given} ${parts.family} ${parts.full}`)) {
        throw badRequest(`name.${lang} "${parts.full}" carries parentheses: the name parts hold the name only — `
            + 'put a disambiguator in nameQualifier ({ko: "프로이센 총리", en: "Prussian premier"}) and other names in aliases');
    }
    if (!isSingleNameNation(citizenshipCode) || !parts.given || isRegnalNumber(parts.family)) return;
    throw badRequest(`'${citizenshipCode}' names have no surname: put the name as people call it in `
        + `familyName.${lang} and leave givenName.${lang} empty ("${parts.given}" given) — `
        + 'Mongolian: the own name alone (체렌도르지; the genitive form 발링기인 체렌도르지 goes to aliases); '
        + 'Ethiopian/Eritrean/Somali: the whole chain (멩기스투 하일레 마리암).');
}

// Patronymics render between given and family in Western order, so a
// family-first or no-surname nation cannot hold one: 호른 줄러 with János filed
// as a patronymic rendered as 줄러 야노시 호른, 장쭤린 with his courtesy name as
// 위팅 장쭤린. A second given name, a courtesy name or a Mongolian genitive
// patronymic goes to the aliases instead.
function assertNoPatronymicForNameOrder(state, citizenshipCode) {
    const ordered = familyFirstJoiner(citizenshipCode, 'ko') !== null
        || familyFirstJoiner(citizenshipCode, 'en') !== null
        || isSingleNameNation(citizenshipCode);
    if (!ordered || !(state.ko || state.en || state.native)) return;
    throw badRequest(`'${citizenshipCode}' names take no patronymic ("${state.ko || state.en || state.native}" given): `
        + 'the page would compose it Western-style between given and family name. Put a second given name, '
        + 'courtesy name or genitive patronymic form in aliases and send patronymic: null.');
}

// A patronymic renders between given and family, so with no given part it
// leads the name: 카모 + 아르샤코비치 read 아르샤코비치 카모, 방 빠오 + his
// father's name read 넹추 방 방 빠오. A nickname or mononym takes no patronymic.
function assertPatronymicHasGiven(parts, patronymic, lang) {
    if (!patronymic || parts.given) return;
    throw badRequest(`patronymic.${lang} "${patronymic}" needs a given name: with givenName.${lang} empty `
        + 'it would render in front of the family name. Put the full form in aliases and send patronymic: null.');
}

// Name parts for one language from a payload: structured givenName/familyName
// win; the legacy full `name` is split per the nationality's name order.
function resolveNameParts(payload, lang, citizenshipCode) {
    const given = collapseSpaces(localized(payload.givenName, lang));
    const family = collapseSpaces(localized(payload.familyName, lang));
    if (given || family) {
        return { given, family, full: composeFullName(given, family, lang, citizenshipCode) };
    }
    const full = collapseSpaces(localized(payload.name, lang));
    return { ...splitFullName(full, lang, citizenshipCode), full };
}

// The disambiguator of a shared name (migration 360): 「프로이센 총리」 for one
// of the two 오토 브라운 cards. Both languages or neither, the text inside the
// parentheses only, short enough for a list line. null clears it.
function normalizeNameQualifier(value) {
    if (value === null) return { ko: '', en: '' };
    if (!value || typeof value !== 'object' || Array.isArray(value)) throw badRequest('nameQualifier must be {ko, en} or null');
    const out = { ko: collapseSpaces(value.ko || ''), en: collapseSpaces(value.en || '') };
    if (!out.ko !== !out.en) throw badRequest('nameQualifier needs both ko and en, or neither');
    for (const [lang, max] of [['ko', 24], ['en', 50]]) {
        if (/[()（）]/.test(out[lang])) throw badRequest(`nameQualifier.${lang} is the text inside the parentheses; leave the parentheses out`);
        if ([...out[lang]].length > max) throw badRequest(`nameQualifier.${lang} exceeds ${max} characters`);
    }
    return out;
}

// The patronymic lives only in commulingo_person_patronymics; a name that
// embeds it doubles on display (오토 율리예비치 율리예비치 시미트). Reject at
// the API instead of storing the duplication.
function assertPatronymicSeparate(parts, patronymic, lang) {
    const pat = collapseSpaces(patronymic);
    if (!pat) return;
    // The final word is the surname, which a pseudonym may share with the
    // patronymic (Вячеслав Александрович Александрович); only the words before
    // it can hide a patronymic.
    const tokens = `${parts.given} ${parts.family}`.split(' ').filter(Boolean).slice(0, -1);
    const embedded = lang === 'en'
        ? tokens.some(token => token.toLowerCase() === pat.toLowerCase())
        : tokens.includes(pat);
    if (embedded) {
        throw badRequest(
            `name (${lang}) embeds the patronymic '${pat}' — keep given/family names and the patronymic in separate fields`
        );
    }
}

// Letters NFKD cannot decompose to ASCII (same table as leninbot's _fold_slug).
const FOLD_LETTERS = { ł: 'l', Ł: 'l', ø: 'o', Ø: 'o', đ: 'd', Đ: 'd', ß: 'ss', æ: 'ae', Æ: 'ae', œ: 'oe', Œ: 'oe', þ: 'th', Þ: 'th', ð: 'd', Ð: 'd', ı: 'i' };
const slugOf = text => text.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
function foldSlug(text) {
    const folded = [...String(text || '')].map(ch => FOLD_LETTERS[ch] ?? ch).join('')
        .normalize('NFKD').replace(/\p{M}/gu, '').replace(/['’ʼ]/g, '');
    return slugOf(folded);
}

// A person id must romanize the name, not lose its letters: 2026-08 slugs
// dropped every non-ASCII letter (Lech Wałęsa -> lech-wa-sa, Edvard Beneš ->
// edvard-bene) and 24 cards had to be renamed with redirects. Reject an id that
// carries a name word with those letters dropped or turned into dashes.
function assertIdKeepsLetters(id, nameEn) {
    for (const word of String(nameEn || '').split(/\s+/)) {
        if (!/[^\x00-\x7f]/.test(word)) continue;
        const good = foldSlug(word);
        const cut = [word.replace(/[^\x00-\x7f]/g, ''), word.replace(/[^\x00-\x7f]/g, '-')].map(slugOf);
        for (const bad of cut) {
            if (bad && bad !== good && `-${id}-`.includes(`-${bad}-`)) {
                throw badRequest(`person id "${id}" drops letters of "${word}"; romanize it as "${good}"`);
            }
        }
    }
}

module.exports = { normalizeNameQualifier, foldSlug, assertIdKeepsLetters, nationality, normalizeNationality, requireNationalOrigin, requirePatronymicState, assertNativeScript, withNativeNameAliases, collapseSpaces, splitFullName, composeFullName, resolveNameParts, assertSingleName, familyFirstPartsProblem, assertFamilyFirstParts, assertNoPatronymicForNameOrder, assertPatronymicHasGiven, assertPatronymicSeparate };
