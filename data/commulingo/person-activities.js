const { getDataDocument } = require('./data-documents');
const { localize } = require('./localize');
const badRequest = message => require('./people-admin-fields').badRequest(message);

// The catalog is a database document (commulingo_data_documents
// 'activity-catalog'), so an edit is live within a minute. The maps below are
// rebuilt when the catalog object changes and exported as stable read-only
// views, so modules that destructured them at load keep seeing the current one.
const EMPTY_CATALOG = { version: 0, functions: [], affiliations: [], legacy: {}, retired: {} };
let derived = { source: null };
function current() {
    const catalog = getDataDocument('activity-catalog') || EMPTY_CATALOG;
    if (derived.source !== catalog) {
        derived = {
            source: catalog,
            functions: new Map(catalog.functions.map(row => [row.id, row])),
            affiliations: new Map(catalog.affiliations.map(row => [row.id, row])),
            // The glossary entries that name an affiliation (사회혁명당 → russian-sr), so the
            // term page can open the people filed under it and the filter can name the term.
            affiliationByTerm: new Map(catalog.affiliations.flatMap(row => (row.termIds || []).map(termId => [termId, row]))),
        };
    }
    return derived;
}
function liveMap(name) {
    return {
        get: key => current()[name].get(key),
        has: key => current()[name].has(key),
        keys: () => current()[name].keys(),
        values: () => current()[name].values(),
        entries: () => current()[name].entries(),
        forEach: (fn, thisArg) => current()[name].forEach(fn, thisArg),
        get size() { return current()[name].size; },
        [Symbol.iterator]: () => current()[name][Symbol.iterator](),
    };
}
const functions = liveMap('functions');
const affiliations = liveMap('affiliations');
const affiliationByTerm = liveMap('affiliationByTerm');

// Affiliations with a bounded existence carry periods: [[start|null, end|null], ...].
// One year of slack on each side absorbs founding and dissolution years.
function periodsOverlap(periods, start, end) {
    if (!Array.isArray(periods) || !periods.length || (start == null && end == null)) return true;
    const from = start ?? end, to = end ?? start;
    return periods.some(([a, b]) => (a == null || a - 1 <= to) && (b == null || from <= b + 1));
}

// An activity may name the institution line (commulingo_offices) it was
// carried out in. Offices are Soviet party-state lines, so the activity's
// affiliation must be the Soviet state, its party or the Comintern.
const OFFICE_AFFILIATIONS = new Set(['state-soviet', 'soviet-party', 'comintern']);

// basis 'legacy-classification': an activity carried over from the retired
// role classification without cited evidence (migration 215, operator
// decision 2026-09-30). Writers cannot add one; they may keep an existing one
// (people-admin-store checks it against the stored row) or replace it with a
// documented activity.
const LEGACY_BASIS = 'legacy-classification';

function assertNoNewLegacyBasis(next, stored = []) {
    const kept = new Set((stored || []).filter(a => a?.basis === LEGACY_BASIS).map(a => JSON.stringify(a)));
    if ((next || []).some(a => a?.basis === LEGACY_BASIS && !kept.has(JSON.stringify(a)))) {
        throw badRequest('legacy-classification activities come only from the migration; add a documented activity with evidence instead');
    }
}

// Key-order independent identity, so a stored activity sent back untouched
// (the store re-reads jsonb with its own key order) still counts as kept.
function canonical(value) {
    if (Array.isArray(value)) return `[${value.map(canonical).join(',')}]`;
    if (value && typeof value === 'object') return `{${Object.keys(value).sort().map(k => `${JSON.stringify(k)}:${canonical(value[k])}`).join(',')}}`;
    return JSON.stringify(value);
}

// A new or changed activity carries its years (2026-10-23): the career row and
// the activity filters read them, and 1,472 stored rows had none. Stored rows
// sent back untouched pass, so an unrelated edit never fails on old data.
// yearsUnknown: true is the explicit, reviewable exception when the sources
// give no year at all.
function assertNewActivitiesDated(next, stored = []) {
    const kept = new Set((stored || []).map(canonical));
    const undated = (next || []).flatMap((a, i) => (!a || a.basis === LEGACY_BASIS || kept.has(canonical(a))
        || a.startYear != null || a.endYear != null || a.yearsUnknown === true) ? [] : [`activities[${i}] ${activityLabel(a)}`]);
    if (undated.length) {
        throw badRequest(`a new or changed activity needs startYear (or endYear); set yearsUnknown: true only when no source gives a year: ${undated.join('; ')}`);
    }
}

const TITLE_MAX = { ko: 40, en: 80 };

// Names an activity in an error, so a caller with 20 activities sees which one.
function activityLabel(a) {
    if (!a || typeof a !== 'object') return '';
    const years = a.startYear != null || a.endYear != null ? ` ${a.startYear ?? ''}–${a.endYear ?? ''}` : '';
    return `(${[a.functionId, a.affiliationId].filter(Boolean).join(' @ ')}${years})`;
}

const formatPeriods = periods => periods.map(([a, b]) => `${a ?? '?'}–${b ?? ''}`).join(', ');

// Every activity is checked and all problems are reported together.
function validateActivities(value, sources = [], { officeIds } = {}) {
    if (!Array.isArray(value) || !value.length || value.length > 30) throw badRequest('activities must contain 1–30 documented activities');
    const primaries = value.filter(a => a?.primary === true).length;
    const problems = primaries === 1 ? [] : [`activities requires exactly one primary activity (found ${primaries})`];
    const seen = new Set();
    value.forEach((a, i) => {
        try {
            checkActivity(a, sources, officeIds, seen);
        } catch (err) {
            if (!err.status) throw err;
            problems.push(`activities[${i}] ${activityLabel(a)}: ${err.message}`);
        }
    });
    if (problems.length) throw badRequest(problems.join('; '));
    return value;
}

function checkActivity(a, sources, officeIds, seen) {
    if (!a || typeof a !== 'object' || Array.isArray(a)) throw badRequest('invalid activity');
    for (const key of Object.keys(a)) if (!['functionId','affiliationId','affiliationStatus','relation','officeId','title','startYear','endYear','yearsUnknown','primary','evidence','basis'].includes(key)) throw badRequest(`unknown activity field ${key}`);
    if (!functions.has(a.functionId)) throw badRequest(`unknown activity functionId ${JSON.stringify(a.functionId)}`);
    if (!['confirmed','independent','unresolved'].includes(a.affiliationStatus)) throw badRequest('activity affiliationStatus is required');
    if (a.affiliationStatus === 'confirmed' ? !affiliations.has(a.affiliationId) : a.affiliationId != null) {
        throw badRequest(a.affiliationStatus === 'confirmed'
            ? `activity affiliationId ${JSON.stringify(a.affiliationId)} is not in the activity catalog (confirmed needs a catalog affiliation)`
            : `activity affiliationId must be null when affiliationStatus is ${a.affiliationStatus}`);
    }
    if (affiliations.get(a.affiliationId)?.kind === 'state' && a.relation === 'membership') throw badRequest('state affiliation is service or employment, not party membership');
    if (!['service','membership','employment','independent','unresolved'].includes(a.relation)) throw badRequest('invalid activity relation');
    if ((a.affiliationStatus === 'independent') !== (a.relation === 'independent') || (a.affiliationStatus === 'unresolved') !== (a.relation === 'unresolved')) {
        throw badRequest(`activity relation ${a.relation} contradicts affiliationStatus ${a.affiliationStatus} (independent and unresolved go with the same relation, confirmed with service, membership or employment)`);
    }
    if (a.officeId != null) {
        if (typeof a.officeId !== 'string' || (officeIds && !officeIds.has(a.officeId))) throw badRequest('unknown activity officeId');
        // officeIds maps an office to its country (commulingo_offices.country):
        // a Soviet office takes a Soviet state, party or Comintern
        // affiliation, any other one an affiliation of its own country.
        const country = officeIds instanceof Map ? officeIds.get(a.officeId) : 'soviet';
        if (country === 'soviet' ? !OFFICE_AFFILIATIONS.has(a.affiliationId) : affiliations.get(a.affiliationId)?.countryCode !== country) {
            throw badRequest(country === 'soviet'
                ? 'activity officeId requires a Soviet state, Soviet party or Comintern affiliation'
                : `activity officeId ${a.officeId} requires an affiliation of ${country}`);
        }
    }
    // The post held (바이에른 총리 겸 외무장관): a display name, never parsed.
    // Offices with their own page are officeId; this names any other post.
    if (a.title != null) {
        const t = a.title;
        // A party member's own party post (중앙위원회 위원장) goes on the membership
        // row, as the party-activity rule files it (owner decision 2026-11-14,
        // after 34 refusals in three weeks); independent and unresolved rows hold no post.
        if (!['service','employment','membership'].includes(a.relation)) throw badRequest(`activity title names a post: only for service, employment or membership, not ${a.relation}`);
        if (!t || typeof t !== 'object' || Array.isArray(t) || Object.keys(t).some(k => !['ko','en'].includes(k))
            || !['ko','en'].every(k => typeof t[k] === 'string' && t[k].trim() && t[k] === t[k].trim())
            || [...t.ko].length > TITLE_MAX.ko || [...t.en].length > TITLE_MAX.en) {
            const lengths = t && typeof t === 'object' ? ` (now ${[...String(t.ko ?? '')].length}/${[...String(t.en ?? '')].length})` : '';
            throw badRequest(`activity title must be trimmed {ko, en}, at most ${TITLE_MAX.ko}/${TITLE_MAX.en} characters${lengths}`);
        }
    }
    if (typeof a.primary !== 'boolean') throw badRequest('activity primary must be boolean');
    for (const key of ['startYear','endYear']) if (a[key] != null && (!Number.isInteger(a[key]) || a[key] < -3000 || a[key] > 2200)) throw badRequest('invalid activity year');
    if (a.startYear != null && a.endYear != null && a.endYear < a.startYear) throw badRequest('activity endYear precedes startYear');
    if (a.yearsUnknown != null && (a.yearsUnknown !== true || a.startYear != null || a.endYear != null)) {
        throw badRequest('activity yearsUnknown is true, and only on an activity without startYear and endYear');
    }
    if (a.affiliationId && !periodsOverlap(affiliations.get(a.affiliationId)?.periods, a.startYear, a.endYear)) {
        throw badRequest(`activity years ${a.startYear ?? ''}–${a.endYear ?? ''} fall outside the existence of ${a.affiliationId} (${formatPeriods(affiliations.get(a.affiliationId).periods)}, ±1 year); pick the affiliation of that period or correct the years`);
    }
    if (a.basis != null && a.basis !== LEGACY_BASIS) throw badRequest('unknown activity basis');
    const evidence = a.basis === LEGACY_BASIS && a.evidence == null ? [] : a.evidence;
    if (!Array.isArray(evidence) || (!evidence.length && a.basis !== LEGACY_BASIS)) throw badRequest('activity requires evidence');
    for (const e of evidence) {
        if (!e || typeof e !== 'object') throw badRequest('activity evidence must be {source, locator, claim, excerpt}');
        const missing = ['source','locator','claim','excerpt'].filter(k => !(typeof e[k] === 'string' && e[k].trim()));
        if (missing.length) throw badRequest(`activity evidence is missing ${missing.join(', ')}`);
        if (!sources.includes(e.source)) throw badRequest(`activity evidence source ${e.source} is not in the person's sources`);
        if (Object.keys(e).some(k => !['source','locator','claim','excerpt'].includes(k))) throw badRequest('unknown activity evidence field');
    }
    const key = JSON.stringify([a.functionId,a.affiliationId || null,a.officeId || null,a.startYear ?? null,a.endYear ?? null]);
    if (seen.has(key)) throw badRequest('duplicate activity (same function, affiliation, office and years as an earlier one)');
    seen.add(key);
}

function activityHref(a) {
    const query = new URLSearchParams();
    if (a.functionId) query.set('function', a.functionId);
    if (a.affiliationId) query.set('affiliation', a.affiliationId);
    if (a.officeId) query.set('office', a.officeId);
    return `/commulingo/people?${query}`;
}

// A function marked affiliationOptional (scholarship, arts) is usually done
// without serving a state or party, so an unresolved affiliation there is not
// a research gap. It stays 'unresolved' in the data: nobody has shown the work
// was independent either. Other unresolved rows are the research queue
// (scripts/report-person-unresolved-affiliations.js); readers see no label for
// any unresolved affiliation, only a confirmed one or 독립 활동.
function isUnresolvedGap(a) {
    return a?.affiliationStatus === 'unresolved' && !functions.get(a.functionId)?.affiliationOptional;
}

// A membership and the posts held in the same organisation (same affiliation,
// overlapping years; service or employment, whatever the function) render as
// one row: the membership's span in the year column — joining is where the
// row starts — and each post's years on a line under it (`posts`). A post's
// function may differ from the membership's (SPD 당원 → 『포어베르츠』 편집인,
// 이념·선전); the post line then carries its own function tag. A bare post
// covering the whole span with the membership's function adds nothing and is
// folded away; a membership that does not overlap any post (rejoining after a
// gap) stays its own row.
function spansTouch(a, b) {
    const aFrom = a.startYear ?? a.endYear, aTo = a.endYear ?? a.startYear;
    const bFrom = b.startYear ?? b.endYear, bTo = b.endYear ?? b.startYear;
    if (aFrom == null || bFrom == null) return true;
    return aFrom <= bTo && bFrom <= aTo;
}

const POST_RELATIONS = new Set(['service', 'employment']);

function mergeMemberships(rows) {
    const merged = new Map(), used = new Set();
    for (const m of rows) {
        if (used.has(m) || m.relation !== 'membership') continue;
        const posts = rows.filter(s => !used.has(s) && POST_RELATIONS.has(s.relation)
            && s.affiliationId != null && s.affiliationId === m.affiliationId && spansTouch(m, s));
        if (!posts.length) continue;
        [m, ...posts].forEach(a => used.add(a));
        const all = [m, ...posts];
        const starts = all.map(a => a.startYear ?? a.endYear).filter(y => y != null);
        const ends = all.map(a => a.endYear ?? a.startYear).filter(y => y != null);
        const startYear = starts.length ? Math.min(...starts) : null;
        // An open membership stays open; otherwise the row ends with its last year.
        const endYear = m.endYear == null && m.startYear != null ? null : ends.length ? Math.max(...ends) : null;
        merged.set(m, { ...m, primary: all.some(a => a.primary), startYear, endYear,
            posts: posts.filter(s => s.officeId || s.title || s.functionId !== m.functionId
                || s.startYear !== startYear || s.endYear !== endYear) });
    }
    return rows.flatMap(a => merged.has(a) ? [merged.get(a)] : used.has(a) ? [] : [a]);
}

// The posts a person holds on an office page (commulingo_office_rows) are
// composed into the activity rows here, so the office page stays the one
// record (2026-10-31: 611 of 762 rows had no activity naming them, and the
// person page showed only 군사·국방 1919– for a two-time navy commissar). A
// row goes under the activity of the same office whose years touch it, else
// any activity of that office, else a Soviet party-state activity of those
// years; it shows its own office link only when the host names another one.
// A post the card already writes out (same office and title, or same office
// and years) is not repeated. The person page also lists them per office
// in its office boxes (people-standard.js officeCareersFor).
function attachOfficeRows(rows, officeRows) {
    if (!officeRows || !officeRows.length) return rows;
    // An activity with a start and no end is still running (군사·국방 1919–).
    const covers = (a, r) => spansTouch(a.startYear != null && a.endYear == null ? { ...a, endYear: Infinity } : a, r);
    const titleKey = t => ((t && (t.ko || t.en)) || '').trim();
    const written = rows.flatMap(a => [a, ...(a.posts || [])]).filter(a => a.officeId);
    const extra = new Map();
    for (const r of officeRows) {
        if (written.some(a => a.officeId === r.officeId && ((a.title && titleKey(a.title) === titleKey(r.title))
            || (a.title && a.startYear === r.startYear && a.endYear === r.endYear)))) continue;
        const sameOffice = rows.filter(a => a.officeId === r.officeId || (a.posts || []).some(p => p.officeId === r.officeId));
        const host = sameOffice.find(a => covers(a, r)) || sameOffice[0]
            || rows.find(a => OFFICE_AFFILIATIONS.has(a.affiliationId) && POST_RELATIONS.has(a.relation) && covers(a, r))
            || rows.find(a => OFFICE_AFFILIATIONS.has(a.affiliationId) && covers(a, r));
        if (!host) continue;
        if (!extra.has(host)) extra.set(host, []);
        extra.get(host).push({ functionId: host.functionId, officeId: host.officeId === r.officeId ? null : r.officeId,
            title: r.title, startYear: r.startYear, endYear: r.endYear });
    }
    const start = p => p.startYear ?? p.endYear ?? Infinity;
    return rows.map(a => extra.has(a)
        ? { ...a, posts: [...(a.posts || []), ...extra.get(a)].map((p, i) => [p, i]).sort(([p, i], [q, j]) => start(p) - start(q) || i - j).map(([p]) => p) }
        : a);
}

// officeTitles: { [officeId]: { ko, en } } from commulingo_offices.
// officeRows: [{ officeId, title { ko, en }, startYear, endYear }] — the
// person's rows on office pages (attachOfficeRows).
function displayActivities(raw, lang, officeTitles = {}, officeRows = []) {
    const office = a => ({ officeLabel: a.officeId ? localize(officeTitles[a.officeId], lang) || '' : '',
        officeHref: a.officeId ? `/commulingo/offices/${a.officeId}` : '',
        titleLabel: a.title ? localize(a.title, lang) : '' });
    return attachOfficeRows(mergeMemberships((raw || []).filter(a => functions.has(a.functionId))), officeRows).map(a => {
        const f = functions.get(a.functionId), affiliation = affiliations.get(a.affiliationId);
        return { ...a, label: localize(f.label, lang), icon: f.icon,
            affiliationLabel: affiliation ? localize(affiliation.label, lang) : a.affiliationStatus === 'independent' ? (lang === 'en' ? 'Independent activity' : '독립 활동') : '',
            ...office(a),
            years: activityYears(a),
            // A post line is named by its title or office; failing both, by its
            // function. Its function tag shows only when it differs from the row's.
            posts: (a.posts || []).map(s => {
                const sf = functions.get(s.functionId), names = office(s);
                const own = s.functionId !== a.functionId;
                return { functionId: s.functionId, officeId: s.officeId || null, startYear: s.startYear, endYear: s.endYear, years: activityYears(s), ...names,
                    functionLabel: !names.titleLabel && !names.officeLabel ? '' : own ? localize(sf.label, lang) : '',
                    functionIcon: own ? sf.icon : '',
                    nameLabel: names.titleLabel || names.officeLabel ? '' : localize(sf.label, lang) };
            }),
            href: activityHref(a) };
    });
}

// Year label of an activity or post: 1917, 1917–1920, –1917, 1917–.
function activityYears(a) {
    if (a.startYear && a.startYear === a.endYear) return String(a.startYear);
    if (!a.startYear && !a.endYear) return '';
    return (a.startYear || '') + '–' + (a.endYear || '');
}

// The person page lists activities as a timeline: by start year (end year
// when only that is known), then end year; undated rows keep their stored
// order after the dated ones. The primary activity is marked, not hoisted.
function chronologicalActivities(rows) {
    const start = a => a.startYear ?? a.endYear ?? Infinity;
    const end = a => a.endYear ?? Infinity;
    return (rows || []).map((a, i) => [a, i])
        .sort(([a, i], [b, j]) => start(a) - start(b) || end(a) - end(b) || i - j)
        .map(([a]) => a);
}

// With an activity, a faction also counts inside the party it was part of
// until a year (factionOf: 볼셰비키·멘셰비키 → 러시아 사회민주노동당 until 1912)
// when the activity began by then.
function affiliationMatches(actual, wanted, activity) {
    const seen = new Set();
    while (actual && !seen.has(actual)) {
        if (actual === wanted) return true;
        seen.add(actual);
        const row = affiliations.get(actual);
        const began = activity ? activity.startYear ?? activity.endYear : null;
        if (row?.factionOf && began != null && began <= row.factionOf.until
            && affiliationMatches(row.factionOf.id, wanted)) return true;
        actual = row?.parentId;
    }
    return false;
}

// Every affiliation id affiliationMatches(actual, id, activity) accepts: the
// parent chain, plus a faction's party chain when the activity began in time.
function matchedAffiliations(actual, activity, out = new Set()) {
    const seen = new Set();
    while (actual && !seen.has(actual)) {
        out.add(actual);
        seen.add(actual);
        const row = affiliations.get(actual);
        const began = activity ? activity.startYear ?? activity.endYear : null;
        if (row?.factionOf && began != null && began <= row.factionOf.until) matchedAffiliations(row.factionOf.id, null, out);
        actual = row?.parentId;
    }
    return out;
}

// A person's activities flattened for counting: one key per activity and per
// merged post, { functionId, officeId, affiliations }, such that
// matchesActivities(person, filter) is keys.some(k => keyMatches(k, filter)).
// Kept per person object until the catalog changes.
const keyMemo = new WeakMap();
function activityKeys(person) {
    const source = current().source;
    const memo = keyMemo.get(person);
    if (memo && memo.source === source) return memo.keys;
    const keys = [];
    for (const a of person.activities || []) {
        const affs = matchedAffiliations(a.affiliationId, a);
        for (const own of [a, ...(a.posts || [])]) keys.push({ functionId: own.functionId, officeId: own.officeId, affiliations: affs });
    }
    keyMemo.set(person, { source, keys });
    return keys;
}

function keyMatches(key, filter) {
    return (!filter.functionId || key.functionId === filter.functionId)
        && (!filter.affiliationId || key.affiliations.has(filter.affiliationId))
        && (!filter.officeId || key.officeId === filter.officeId);
}

function matchesActivities(person, filter) {
    if (!filter.functionId && !filter.affiliationId && !filter.officeId) return true;
    // A post merged into its party membership (mergeMemberships) still counts:
    // it keeps its own function and office, under the membership's affiliation.
    const hit = (a, own) => (!filter.functionId || own.functionId === filter.functionId)
        && (!filter.affiliationId || affiliationMatches(a.affiliationId, filter.affiliationId, a))
        && (!filter.officeId || own.officeId === filter.officeId);
    return (person.activities || []).some(a => hit(a, a) || (a.posts || []).some(post => hit(a, post)));
}

module.exports = { affiliationByTerm, LEGACY_BASIS, assertNoNewLegacyBasis, assertNewActivitiesDated, isUnresolvedGap, OFFICE_AFFILIATIONS, functions, affiliations, periodsOverlap, validateActivities, displayActivities, chronologicalActivities, activityYears, activityHref, affiliationMatches, matchesActivities, activityKeys, keyMatches };
// The whole catalog object; read it through the module (activities.catalog), not by destructuring.
Object.defineProperty(module.exports, 'catalog', { enumerable: true, get: () => current().source });
