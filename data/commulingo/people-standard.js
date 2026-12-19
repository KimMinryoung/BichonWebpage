const { displayActivities, affiliations } = require('./person-activities');
const { resolvePosition, collectionPosition, RED_LABELS, RED_COLLECTIONS } = require('./person-position');
const { hasFlag, flagLabel } = require('./flag-icons');
const { localize } = require('./localize');
const { sovietBoxTitle } = require('./party-bodies');
const { composeFromParts, personLabel } = require('./person-name');
const { parseLifeYears } = require('./person-life-years');
const { lifeDatesLabel } = require('./person-life-dates');

const SCHEMA_VERSION = 'commulingo.people.v1';

// Flatten a stored {code, label:{ko,en}} nationality into a localized card field,
// dropping codes we have no vendored flag for and falling back to the flag's
// default localized name when the row carries no explicit label.
function normalizeFlag(raw, lang) {
    const code = raw && typeof raw.code === 'string' ? raw.code : '';
    if (!hasFlag(code)) return null;
    const label = (raw.label && localize(raw.label, lang)) || flagLabel(code, lang);
    return { code, label };
}

// The order role sections take on the person list, by institutional weight.
// Deliberately NOT commulingo_offices.sort_order, which orders the office index
// chronologically — the two answer different questions, and
// scripts/check-commulingo-code-db-drift.js checks membership, not order.
const OFFICE_DISPLAY_ORDER = [
    'party-leadership',
    'party-secretariat-cadres',
    'head-of-government',
    'defence',
    'state-security',
    'control-commissions',
    'ideology-propaganda',
    'culture-literature',
    'state-head',
    'foreign-affairs',
    'nationalities-federal',
    'central-planning',
    'economic-management',
    'heavy-military-industry',
    'agriculture',
    'science-nuclear-space',
    'comintern',
    'france-leadership',
    'china-leadership',
    'south-korea-presidents',
    'dprk-leadership',
    'japan-leadership',
];

// FALLBACK ONLY — the office title a card shows comes from commulingo_offices
// (see the `officeTitles[officeId] ||` below); this copy is read only when the
// database is unreachable. Renaming an office means UPDATE commulingo_offices,
// which needs no deploy; editing the line here changes nothing on a healthy
// site and makes the two disagree during an outage. The drift check fails if
// they stop matching.
const ROLE_OFFICE_TITLES = {
    'party-leadership': { ko: '당 최고 지도자', en: 'Party leadership' },
    'party-secretariat-cadres': { ko: '당 서기국 · 조직인사', en: 'Party Secretariat and cadres' },
    'head-of-government': { ko: '정부 수반', en: 'Heads of government' },
    defence: { ko: '군사 · 국방', en: 'Military and defence' },
    'state-security': { ko: '국가보안 기관', en: 'State security agencies' },
    'control-commissions': { ko: '통제 · 감찰 기관', en: 'Control and inspection bodies' },
    'ideology-propaganda': { ko: '이념 · 선전', en: 'Ideology and propaganda' },
    'culture-literature': { ko: '문화 · 문학예술 통제', en: 'Culture and literary control' },
    'state-head': { ko: '국가원수', en: 'Formal heads of state' },
    'foreign-affairs': { ko: '외교', en: 'Foreign affairs' },
    'nationalities-federal': { ko: '민족문제 · 연방 관리', en: 'Nationalities and federal management' },
    'central-planning': { ko: '중앙계획 기관', en: 'Central planning agencies' },
    'economic-management': { ko: '경제 운영', en: 'Economic management' },
    'heavy-military-industry': { ko: '중공업 · 군수공업', en: 'Heavy industry and military industry' },
    agriculture: { ko: '농업', en: 'Agriculture' },
    'science-nuclear-space': { ko: '과학 · 원자력 · 우주 개발', en: 'Science, nuclear and space development' },
    comintern: { ko: '코민테른', en: 'Comintern' },
    'france-leadership': { ko: '프랑스 국가원수 · 정부 수반', en: 'Heads of state and government of France' },
    'china-leadership': { ko: '중국 국가원수 · 정부 수반 · 당 지도자', en: 'Heads of state, government and party of China' },
    'south-korea-presidents': { ko: '대한민국 대통령', en: 'Presidents of the Republic of Korea' },
    'dprk-leadership': { ko: '조선민주주의인민공화국 최고 지도자', en: 'Supreme leaders of the DPRK' },
    'japan-leadership': { ko: '일본 국가원수 · 정부 수반 · 공산당 지도자', en: 'Heads of state, government and Communist Party of Japan' },
};

// OFFICE_ICON seeds commulingo_offices.icon and is the last-resort icon
// fallback for office pages. (People carry no role row any more: a card's
// icon is its primary activity's function.) Changing which icon an office uses is an UPDATE on commulingo_offices.icon,
// not an edit here — only a NEW glyph needs code (role-icons.js holds the SVG
// paths, which are the one genuinely code-shaped thing in this area).
const OFFICE_ICON = {
    'state-security': 'eye',
    'control-commissions': 'scale',
    defence: 'star',
    'foreign-affairs': 'handshake',
    'ideology-propaganda': 'megaphone',
    'culture-literature': 'paintbrush',
    'heavy-military-industry': 'factory',
    'science-nuclear-space': 'atom',
    agriculture: 'corn',
    'state-head': 'landmark',
    'nationalities-federal': 'map',
    'party-leadership': 'flag',
    'party-secretariat-cadres': 'folder',
    'head-of-government': 'briefcase',
    'central-planning': 'chart',
    'economic-management': 'coins',
    comintern: 'globe',
    'france-leadership': 'landmark',
    'china-leadership': 'landmark',
    'south-korea-presidents': 'landmark',
    'dprk-leadership': 'landmark',
    'japan-leadership': 'landmark',
};

function composePersonName(name, patronymic) {
    if (!name || !patronymic) return name || '';
    const parts = name.split(' ');
    if (parts.length < 2) return name;
    // Legacy bad data guard: if the full name already embeds the patronymic,
    // inserting it again would double it (오토 율리예비치 율리예비치 시미트).
    // The last word is the surname, which may be the same word as the
    // patronymic (the pseudonym Вячеслав Александрович Александрович).
    if (parts.slice(0, -1).includes(patronymic)) return name;
    return [parts[0], patronymic, ...parts.slice(1)].join(' ');
}


// Fate labels carry the cause of death only — the death year already lives in
// `years` / deathYear, so it must not be repeated here. Political-event years
// (실각 1964) differ from the death year and are preserved; only the death-year
// token is stripped, then dangling separators / legacy "d." tails are tidied.
// See data/commulingo/people.js for the standard this enforces.
// An empty fate label shows the kind's default (자연사, 처형, 사인 미상…).
function fateLabelFor(fate, lang) {
    return localize(fate.label, lang) || require('./person-card-validation').fateDefaultLabel(fate.kind, lang);
}

function normalizeFateLabel(label, deathYear) {
    const text = typeof label === 'string' ? label.trim() : '';
    if (!text || !deathYear) return text;
    const y = String(deathYear);
    let out = text;
    // Parenthesized death year: "(1980)".
    out = out.replace(new RegExp('\\(\\s*' + y + '\\s*\\)', 'g'), '');
    // Korean date headed by the death year: "1956년 4월 20일", "1957년".
    out = out.replace(new RegExp(y + '\\s*년(?:\\s*\\d{1,2}\\s*월)?(?:\\s*\\d{1,2}\\s*일)?', 'g'), '');
    // English dates around the death year: "20 April 1956", "April 20, 1956".
    out = out.replace(new RegExp('\\d{1,2}\\s+[A-Z][a-z]+\\s+' + y, 'g'), '');
    out = out.replace(new RegExp('[A-Z][a-z]+\\s+\\d{1,2},?\\s+' + y, 'g'), '');
    // Bare death year token, and the legacy EN "d." that prefixed it.
    out = out.replace(new RegExp('\\b' + y + '\\b', 'g'), '');
    out = out.replace(/\bd\.\s*/g, '');
    // Artifacts left behind: empty parens, an orphaned Korean "년".
    out = out.replace(/\(\s*\)/g, '');
    out = out.replace(/(^|[\s·,])년(?=[\s·,]|$)/g, '$1');
    // Normalize separators and collapse runs left by the removals.
    out = out.replace(/\s*·\s*/g, ' · ');
    out = out.replace(/\s*,\s*/g, ', ');
    out = out.replace(/([·,])(?:\s*[·,])+/g, '$1');
    out = out.replace(/\s{2,}/g, ' ');
    out = out.replace(/^[\s·,]+|[\s·,]+$/g, '').trim();
    return out;
}

function parseDateToken(token, fallbackYear) {
    if (!token) return null;
    const cleaned = token.trim();
    if (/^\d{1,2}$/.test(cleaned) && fallbackYear) {
        const n = Number.parseInt(cleaned, 10);
        // "1953.3–55": past 12 it can only be the abbreviated end year.
        if (n > 12) return { year: Math.floor(fallbackYear / 100) * 100 + n, month: null };
        return { year: fallbackYear, month: n };
    }
    const match = /^(\d{3,4})(?:\.(\d{1,2}))?$/.exec(cleaned);
    if (!match) return null;
    return {
        year: Number.parseInt(match[1], 10),
        month: match[2] ? Number.parseInt(match[2], 10) : null,
    };
}

function parsePeriod(label) {
    const value = label || '';
    const first = value.split(',')[0].trim();
    const parts = first.split(/[–-]/).map(part => part.trim()).filter(Boolean);
    if (!parts.length) return { label: value, start: null, end: null };
    const start = parseDateToken(parts[0], null);
    // A bare two-digit end is a month only after a month ("1918.07–09").
    // After a plain year it abbreviates the end year ("1917–18"), or, when
    // that would precede the start, names a month of it ("1918-11").
    if (start && start.month === null && /^\d{2}$/.test(parts[1] || '')) {
        const n = Number.parseInt(parts[1], 10);
        const year = Math.floor(start.year / 100) * 100 + n;
        if (year > start.year) return { label: value, start, end: { year, month: null } };
        if (n >= 1 && n <= 12) return { label: value, start: { year: start.year, month: n }, end: null };
        return { label: value, start, end: null };
    }
    const end = parseDateToken(parts[1], start ? start.year : null);
    return { label: value, start, end };
}

function buildSceneIndex(catalog, lang) {
    const sceneIndex = {};
    (catalog && catalog.collections || []).forEach(collection => {
        const timeline = collection.decisionTimeline;
        if (!timeline) return;
        (timeline.eras || []).forEach(era => {
            (era.episodes || []).forEach(episode => {
                sceneIndex[collection.id + '/' + episode.id] = {
                    bookId: collection.id,
                    episodeId: episode.id,
                    title: localize(episode.title, lang),
                    bookTitle: localize(collection.bookTitle || collection.title, lang),
                };
            });
        });
    });
    return sceneIndex;
}

// The affiliation the card and header show next to the years: the primary
// activity's, or — when the primary has none (탐보프 봉기를 이끈 안토노프) — the
// latest documented party membership among the other activities.
function badgeActivity(activities, primary) {
    if (!primary || primary.affiliationLabel) return primary || null;
    const year = a => a.endYear ?? a.startYear ?? -Infinity;
    return activities.filter(a => a !== primary && a.affiliationStatus === 'confirmed' && affiliations.get(a.affiliationId)?.kind === 'party')
        .reduce((best, a) => (!best || year(a) >= year(best) ? a : best), null) || primary;
}

function normalizePerson(raw, data, lang, sceneIndex, officeTitles, officeRows) {
    const patronymic = localize((data.patronymics || {})[raw.id], lang);
    const cyrillicPatronymic = (data.cyrillicPatronymics || {})[raw.id] || '';
    const years = parseLifeYears(raw.years);
    // Full name with patronymic per language: from structured parts when the
    // snapshot has them, else composed from the legacy full-name string.
    // Parts are read strictly per language — localize()'s ko/en fallback would
    // splice the other language's parts into the name (Kim Il 김일성).
    const fullName = l => {
        const given = (raw.givenName && raw.givenName[l]) || '';
        const family = (raw.familyName && raw.familyName[l]) || '';
        const pat = localize((data.patronymics || {})[raw.id], l);
        const citizenshipCode = (raw.citizenship && raw.citizenship.code) || '';
        if (given || family) return composeFromParts(given, pat, family, l, citizenshipCode);
        return composePersonName(localize(raw.name, l), pat);
    };
    const career = ((data.careers || {})[raw.id] || []).map(entry => ({
        period: entry.period || null,
        y: localize(entry.y, lang),
        r: localize(entry.r, lang),
        role: localize(entry.r, lang),
    }));
    // Strictly per language, like the parts: the other language's qualifier
    // would label 오토 브라운 (Prussian premier).
    const qualifier = ((raw.qualifier && raw.qualifier[lang]) || '').trim();
    const activities = displayActivities(raw.activities, lang, officeTitles, officeRows);
    const primaryActivity = activities.find(a => a.primary);
    return {
        schemaVersion: SCHEMA_VERSION,
        id: raw.id,
        group: raw.group,
        groupId: raw.group,
        initial: raw.initial || '',
        names: {
            ko: fullName('ko'),
            en: fullName('en'),
            ru: composePersonName(raw.cyrillic, cyrillicPatronymic),
            display: fullName(lang),
            short: localize(raw.name, lang),
            qualifier,
            // Lists label by these; the page heading keeps display + qualifier apart.
            label: personLabel(fullName(lang), qualifier),
            shortLabel: personLabel(localize(raw.name, lang), qualifier),
            // The family name as its own part, read strictly per language. Prose
            // calls people by it (류시코프), and the last word of a display name
            // is not always it: 쿤 벨러 keeps the Hungarian order, and
            // 프라무디아 아난타 투르 has a two-word family name.
            given: (raw.givenName && raw.givenName[lang]) || '',
            givenEnglish: raw.givenName?.en || '',
            family: (raw.familyName && raw.familyName[lang]) || '',
            cyrillic: composePersonName(raw.cyrillic, cyrillicPatronymic),
            patronymic,
            cyrillicPatronymic,
        },
        years: years.label,
        yearsData: years,
        yearsLabel: years.label,
        // The person page only: exact dates where the source gives them.
        lifeDatesLabel: lifeDatesLabel(years.label, raw.lifeDates),
        // {birth, death}: [year, month] or [year, month, day]; for structured data.
        lifeDates: raw.lifeDates || null,
        name: fullName(lang),
        displayName: fullName(lang),
        qualifier,
        label: personLabel(fullName(lang), qualifier),
        cyrillic: composePersonName(raw.cyrillic, cyrillicPatronymic),
        epithet: localize(raw.epithet, lang),
        moment: localize(raw.moment, lang),
        bio: localize(raw.bio, lang),
        fate: !years.isLiving && raw.fate ? {
            kind: raw.fate.kind || '',
            label: fateLabelFor(raw.fate, lang),
        } : { kind: '', label: '' },
        fateKind: !years.isLiving && raw.fate ? raw.fate.kind || '' : '',
        fateLabel: !years.isLiving && raw.fate ? fateLabelFor(raw.fate, lang) : '',
        citizenship: normalizeFlag(raw.citizenship, lang),
        origin: normalizeFlag(raw.origin, lang),
        linkExpressions: raw.linkExpressions || [],
        noAutoLink: raw.noAutoLink || [],
        personLinks: raw.personLinks || [],
        termLinks: raw.termLinks || [],
        eventLinks: raw.eventLinks || [],
        aliases: {
            ko: raw.aliases && Array.isArray(raw.aliases.ko) ? raw.aliases.ko : [],
            en: raw.aliases && Array.isArray(raw.aliases.en) ? raw.aliases.en : [],
        },
        activities,
        primaryActivity: primaryActivity || null,
        badgeActivity: badgeActivity(activities, primaryActivity),
        // The card medal and tag: the primary activity (the legacy role table is gone).
        role: primaryActivity || { icon: 'circle-help', label: '' },
        hasDetail: !!((data.sectionCounts || {})[raw.id]),
        career,
        scenes: (raw.scenes || [])
            .map(scene => sceneIndex[scene[0] + '/' + scene[1]])
            .filter(Boolean),
    };
}

function normalizeOfficeRow(row, office, peopleById, lang) {
    const person = row.personId ? peopleById[row.personId] : null;
    return {
        officeId: office.id,
        trackId: row.trackId || '',
        seat: row.seat || '',
        personId: row.personId || '',
        period: row.period || null,
        years: localize(row.years, lang),
        body: localize(row.body, lang),
        role: localize(row.body, lang),
        name: person ? person.names.shortLabel : localize(row.name, lang),
        displayName: person ? person.names.label : localize(row.name, lang),
        note: localize(row.note, lang),
    };
}

// The office page's sections: each listed track with its rows in time order,
// then any rows whose track the office does not list, in one untitled section.
function periodKey(period) {
    const start = period && period.start;
    return Array.isArray(start) ? [start[0] || 0, start[1] || 0, start[2] || 0] : [9999, 0, 0];
}

function byStart(a, b) {
    const ka = periodKey(a.period), kb = periodKey(b.period);
    for (let i = 0; i < 3; i += 1) if (ka[i] !== kb[i]) return ka[i] - kb[i];
    return 0;
}

// A point as a sortable number. A start without month/day sorts at the start
// of its year; an end without them at the end of it.
function pointKey(point, end) {
    if (!Array.isArray(point) || !point[0]) return null;
    return point[0] * 10000 + (point[1] || (end ? 12 : 0)) * 100 + (point[2] || (end ? 31 : 0));
}

// One column's rows as cells on the shared time axis. Rows starting the same
// day share a cell (co-acting heads); a row ends where its own end says, or
// where the next cell of the column starts, whichever comes first; an ongoing
// row runs to the bottom.
function seatCells(rows) {
    const clusters = [];
    rows.slice().sort(byStart).forEach(row => {
        const start = pointKey(row.period && row.period.start, false);
        const last = clusters[clusters.length - 1];
        if (last && last.start === start) last.rows.push(row);
        else clusters.push({ start, rows: [row] });
    });
    clusters.forEach((cluster, i) => {
        const next = clusters[i + 1] ? clusters[i + 1].start : Infinity;
        const ends = cluster.rows.map(row => (row.period && row.period.ongoing ? Infinity
            : pointKey(row.period && row.period.end, true) ?? next));
        cluster.end = Math.min(Math.max(...ends), next);
    });
    return clusters.filter(cluster => cluster.start != null);
}

// A track with head-of-government rows is laid out in two columns on one time
// axis: each cell spans the grid rows of its tenure, so a head of government
// who served under several heads of state sits beside all of them (Zhou Enlai
// beside Mao, Liu Shaoqi and the acting chairs), and a head of state beside
// every head of government of the tenure. Uncovered spans get empty cells; the
// rows with no seat, if any, stay in the single list above.
function seatColumns(rows) {
    if (!rows.some(row => row.seat === 'government')) return null;
    const columns = { state: seatCells(rows.filter(row => row.seat === 'state')), government: seatCells(rows.filter(row => row.seat === 'government')) };
    const all = [...columns.state, ...columns.government];
    const marks = [...new Set(all.flatMap(cell => [cell.start, cell.end]).filter(Number.isFinite))].sort((a, b) => a - b);
    const open = all.some(cell => cell.end === Infinity);
    const lineOf = key => (key === Infinity ? marks.length + 1 : marks.indexOf(key) + 1);
    const lastLine = open ? marks.length + 1 : marks.length;
    // A gap under a month (a death and the successor's oath the next day) is
    // absorbed by the cell before it; a longer one is a vacant cell.
    const days = key => Math.floor(key / 10000) * 365 + Math.floor(key / 100 % 100) * 30.5 + key % 100;
    const shortGap = (from, to) => days(marks[to - 1]) - days(marks[from - 1]) < 31;
    const cells = [];
    for (const seat of ['state', 'government']) {
        let line = 1;
        let previous = null;
        for (const cell of columns[seat]) {
            const from = lineOf(cell.start), to = Math.max(lineOf(cell.end), from + 1);
            if (from > line) {
                if (previous && shortGap(line, from)) previous.to = from;
                else cells.push({ seat, rows: [], from: line, to: from });
            }
            previous = { seat, rows: cell.rows, from, to };
            cells.push(previous);
            line = Math.max(line, to);
        }
        if (line < lastLine) cells.push({ seat, rows: [], from: line, to: lastLine });
    }
    // Table rows for the template: each cell sits in the row where it starts
    // and spans (rowspan) the rows of its tenure.
    const lines = Array.from({ length: lastLine - 1 }, () => ({ state: null, government: null }));
    for (const cell of cells) lines[cell.from - 1][cell.seat] = { rows: cell.rows, span: cell.to - cell.from };
    return { lines, loose: rows.filter(row => !row.seat) };
}

function officeTracks(raw, rows, lang) {
    const listed = Array.isArray(raw && raw.tracks) ? raw.tracks : [];
    const known = new Set(listed.map(track => track.id));
    const sections = listed.map(track => {
        const own = rows.filter(row => row.trackId === track.id).sort(byStart);
        return {
            id: track.id,
            title: localize(track.title, lang),
            blurb: localize(track.blurb, lang),
            lead: track.lead === true,
            rows: own,
            columns: seatColumns(own),
        };
    }).filter(track => track.rows.length);
    const rest = rows.filter(row => !known.has(row.trackId));
    if (rest.length) sections.push({ id: '', title: '', blurb: '', lead: false, rows: rest, columns: null });
    return sections;
}

// Who held a track's post on a date: the covering row that started last (a
// successor appointed on the day of a reorganization wins over the outgoing
// head whose term ends that day).
function holderOn(rows, trackId, date) {
    const at = pointKey(date, false);
    if (!trackId || at == null) return null;
    const covering = rows.filter(row => row.trackId === trackId && row.period
        && pointKey(row.period.start, false) <= at
        && (row.period.ongoing || !row.period.end || pointKey(row.period.end, true) >= at));
    covering.sort(byStart);
    return covering[covering.length - 1] || null;
}

// A lineage node's snapshots of the whole organization at one date: each unit
// with what it did and who headed it then: its own `head` ({personId},
// {name} or {vacant: true}, optional note) for a unit outside the tracks, else the holder of its
// track on that date.
function unitHead(unit, date, rows, peopleById, lang) {
    if (unit.head && unit.head.vacant) return { vacant: true, name: '', personId: '', note: localize(unit.head.note, lang) };
    if (unit.head) {
        const person = unit.head.personId ? peopleById[unit.head.personId] : null;
        const name = person ? person.names.label : localize(unit.head.name, lang);
        if (!name) return null;
        return { name, personId: person ? person.id : '', note: localize(unit.head.note, lang) };
    }
    const holder = holderOn(rows, unit.trackId, date);
    return holder ? { name: holder.displayName || holder.name, personId: holder.personId, note: holder.note } : null;
}

function lineageStructures(step, rows, lang, peopleById = {}) {
    if (!Array.isArray(step.structures)) return [];
    return step.structures.map(structure => ({
        date: Array.isArray(structure.date) ? structure.date.map(part => String(part).padStart(2, '0')).join('.') : '',
        title: localize(structure.title, lang),
        source: structure.source || '',
        units: (structure.units || []).map(unit => ({
            name: localize(unit.name, lang),
            role: localize(unit.role, lang),
            holder: unitHead(unit, structure.date, rows, peopleById, lang),
        })),
    }));
}

// The person page's office rows for the office pages a person is listed on,
// one per office in display order: the posts in time order, the row opening
// the office page at the section of the earliest post. Same shape as the
// Central Committee body rows (politburo-store.js bodyCareersFor).
function officeCareersFor(person, lang) {
    const byOffice = new Map();
    (person.institutionRoles || []).forEach(role => {
        if (!byOffice.has(role.officeId)) byOffice.set(role.officeId, []);
        byOffice.get(role.officeId).push(role);
    });
    return [...byOffice].map(([officeId, roles]) => {
        const ordered = roles.map((role, index) => [role, index])
            .sort(([a, i], [b, j]) => periodKey(a.period).reduce((d, part, k) => d || part - periodKey(b.period)[k], 0) || i - j)
            .map(([role]) => role);
        return {
            bodyId: `office-${officeId}`,
            // The person's own posts, so the heading names the office, not the
            // lineage. Soviet office titles carry no country (국가원수, 외교);
            // the others do (대한민국 대통령), and the Comintern was no Soviet body.
            title: ordered[0].officeCountry !== 'soviet' || officeId === 'comintern' ? ordered[0].officeTitle
                : sovietBoxTitle(ordered[0].officeTitle, lang),
            href: `/commulingo/offices/${officeId}${ordered[0].trackAnchor ? '#' + ordered[0].trackAnchor : ''}`,
            // A title may wrap on a narrow screen; its dates stay on one line.
            parts: ordered.map(role => ({ label: role.role, years: role.years })),
            note: '',
        };
    });
}

function normalizeCommuLingoPeople(data, options = {}) {
    const lang = options.lang || 'ko';
    const sceneIndex = buildSceneIndex(options.catalog, lang);
    const officeTitles = (data.offices || []).reduce((index, office) => {
        index[office.id] = office.title || {};
        return index;
    }, { ...ROLE_OFFICE_TITLES });
    // Each person's posts on the office pages, for the activities section.
    const officeRowsByPerson = {};
    (data.offices || []).forEach(office => (office.rows || []).forEach(row => {
        if (!row.personId) return;
        (officeRowsByPerson[row.personId] = officeRowsByPerson[row.personId] || []).push({
            officeId: office.id, title: row.body || {},
            startYear: row.period?.start?.[0] ?? null, endYear: row.period?.end?.[0] ?? null,
        });
    }));
    const people = (data.people || []).map(person => normalizePerson(person, data, lang, sceneIndex, officeTitles, officeRowsByPerson[person.id]));
    const peopleById = people.reduce((index, person) => {
        index[person.id] = person;
        return index;
    }, Object.create(null)); // ids come from URLs: no inherited `constructor` or `__proto__`
    const offices = (data.offices || []).map(office => ({
        schemaVersion: SCHEMA_VERSION,
        id: office.id,
        section: office.section || 'state',
        country: office.country || 'soviet',
        icon: office.icon || OFFICE_ICON[office.id] || 'circle-help',
        title: localize(office.title, lang),
        titleI18n: office.title || {},
        range: office.range || '',
        period: parsePeriod(office.range || ''),
        blurb: localize(office.blurb, lang),
        termIds: Array.isArray(office.termIds) ? office.termIds : [],
        trackDisplay: office.trackDisplay || 'auto',
        lineage: Array.isArray(office.lineage) ? office.lineage.map(step => ({
            period: step.period || '',
            name: localize(step.name, lang),
            body: localize(step.body, lang),
            termHref: step.termId ? `/commulingo/terms/${step.termId}` : '',
            rawStructures: step.structures,
        })) : [],
        rows: (office.rows || []).map(row => normalizeOfficeRow(row, office, peopleById, lang)),
    })).map(office => ({
        ...office,
        lineage: office.lineage.map(({ rawStructures, ...step }) => ({ ...step, structures: lineageStructures({ structures: rawStructures }, office.rows, lang, peopleById) })),
        tracks:officeTracks(data.offices.find(raw => raw.id === office.id), office.rows, lang) })).filter(office => office.rows.length).sort((a, b) => {
        const aIndex = OFFICE_DISPLAY_ORDER.indexOf(a.id);
        const bIndex = OFFICE_DISPLAY_ORDER.indexOf(b.id);
        return (aIndex === -1 ? 999 : aIndex) - (bIndex === -1 ? 999 : bIndex);
    });
    const rolesByPersonId = {};
    // The office page's section of each row (#track-<id>, or its index when
    // the track has no id), so a person page can open the right one.
    const trackAnchors = {};
    offices.forEach(office => {
        trackAnchors[office.id] = new Map(office.tracks.flatMap((track, index) => track.rows.map(row => [row, `track-${track.id || index}`])));
    });
    offices.forEach(office => {
        office.rows.forEach(row => {
            if (!row.personId) return;
            if (!rolesByPersonId[row.personId]) rolesByPersonId[row.personId] = [];
            rolesByPersonId[row.personId].push({
                officeId: office.id,
                officeTitle: office.title,
                officeCountry: office.country,
                trackAnchor: trackAnchors[office.id].get(row) || '',
                period: row.period,
                years: row.years,
                role: row.role,
                note: row.note,
            });
        });
    });
    people.forEach(person => {
        person.institutionRoles = rolesByPersonId[person.id] || [];
    });
    const collections = (data.collections || []).map(collection => ({
        id: collection.id,
        icon: collection.icon || '',
        title: localize(collection.title, lang),
        intro: localize(collection.intro, lang),
        href: `/commulingo/people?position=${encodeURIComponent(collection.id)}`,
        termIds: collection.termIds || [],
        personIds: (collection.personIds || []).filter(id => peopleById[id]),
    }));
    people.forEach(person => { person.collections = []; });
    collections.forEach(collection => collection.personIds.forEach(id => {
        peopleById[id].collections.push({ id: collection.id, icon: collection.icon, title: collection.title, intro: collection.intro, href: collection.href });
    }));
    // A red read from the activities names no collection; its chip names the
    // person's communist current (maoism, marxism-leninism …) and opens that
    // filter, falling back to Marxism–Leninism.
    const fallbackRed = collections.find(c => c.id === 'marxism-leninism') || {};
    const redIcon = fallbackRed.icon || 'hammer-sickle';
    people.forEach(person => {
        const resolved = resolvePosition(person.activities, person.collections.map(c => c.id));
        const { position } = resolved;
        let { collectionId } = resolved;
        if (/^red(-|$)/.test(position) && !collectionId) {
            collectionId = RED_COLLECTIONS.find(id => person.collections.some(c => c.id === id)) || '';
        }
        const collection = collectionId && person.collections.find(c => c.id === collectionId);
        person.position = position;
        person.positionTag = !position ? null
            : collection ? { label: collection.title, href: collection.href, icon: collection.icon, intro: collection.intro }
            : { label: fallbackRed.title || localize(RED_LABELS[position], lang), href: fallbackRed.href || '', icon: redIcon, intro: fallbackRed.intro || '' };
        // The collections the position chip does not name, for the detail head.
        // A red collection under a red chip (the communist collection under
        // Soviet communism) only repeats it.
        const isRed = key => /^red(-|$)/.test(key);
        person.otherPositions = person.collections.filter(c => c.id !== collectionId)
            .map(c => ({ ...c, position: collectionPosition(c.id) }))
            .filter(c => !(isRed(position) && isRed(c.position)));
    });
    const groups = (data.groups || []).map(group => ({
        id: group.id,
        shelf: group.shelf || '',
        range: group.range || '',
        period: parsePeriod(group.range || ''),
        title: localize(group.title, lang),
        blurb: localize(group.blurb, lang),
        people: people.filter(person => person.groupId === group.id),
    })).filter(group => group.people.length);
    return {
        schemaVersion: SCHEMA_VERSION,
        lang,
        groups,
        offices,
        // commulingo_offices.sort_order (chronological), for the office index page.
        officeOrder: (data.offices || []).map(office => office.id),
        collections,
        people,
        peopleById,
        officeDisplayOrder: OFFICE_DISPLAY_ORDER.slice(),
    };
}

module.exports = {
    composeFromParts,
    personLabel,
    SCHEMA_VERSION,
    OFFICE_DISPLAY_ORDER,
    ROLE_OFFICE_TITLES,
    OFFICE_ICON,
    localize,
    composePersonName,
    parseLifeYears,
    parsePeriod,
    normalizeFateLabel,
    normalizeCommuLingoPeople,
    officeCareersFor,
};
