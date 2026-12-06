// Battle brief: what a reader of a war event needs before the prose, and what
// ties the prose to the map.
//
// The data document event-brief/<eventId> holds
//   { eventId,
//     result: {ko, en},                       one line: who won, what changed
//     sides: [{ side,                         an id from the event's sides
//       commanders: [personId, ...],          people linked to the event
//       strength: [figure, ...], losses: [figure, ...] }],
//     figuresNote?: {ko, en},                 scope or dispute of the numbers
//     fronts?: [{ id, label: {ko, en} }, ...],   where the two sides met
//     orderOfBattle?: [{ side, formations: [{ name: {ko, en},
//       commander?: personId | {ko, en}, sector?: {ko, en}, front?: id,
//       units?: [{ko, en}, ...] }] }],
//     sections?: [{ at?: [y, m?, d?], kind?: 'memoir' }, ...],
//     plates?: [{ id, at: [y, m?, d?], title: {ko, en}, caption?: {ko, en},
//       frame?: { south, north, west, east },
//       arrows: [{ variant, points: [[lat, lng], ...],
//         label?: {ko, en}, planned?: true }],
//       marks?: [{ point: [lat, lng], label: {ko, en}, variant? }] }],
//     sources: [url, ...] }
// A figure is { kind, min, max?, approx?, scope?: {ko, en} }: numbers stay
// numbers and formatFigure writes them out, so no label is parsed back.
// sections[i] belongs to the i-th `## ` heading of the event body: `at` is the
// date the map shows for that part, `kind: 'memoir'` folds a part that retells
// the events from one participant's memoirs. The list must be as long as the
// body's heading list, or the page ignores it (event-presentation.js).
//
// A plate is a decision map: the front on the date `at` with the moves the
// decision turned on (`planned` for a move that was ordered or proposed, not
// yet made). A standalone [[map:<id>]] paragraph of the event body places it;
// event-map-svg.js renderPlateSvg draws it from the event's control phases,
// so no image file is stored.
// variant is the colour of a side: 'red' (the Red Army and its allies),
// 'axis' (dark: Germany and its allies), or 'blue', 'purple', 'amber',
// 'green' for any further side (a rising, a third army), matching the map's
// side tones. A mark is a position held, not a move (insurgent districts, a
// besieged garrison): a square in the variant's colour with its name.
//
// `fronts` lays the forces out by where they fought: one row per front, each
// side's formations with that `front` side by side, so a reader sees who
// faced whom. Formations without a front follow in a last row.
//
// An event with a brief gets the war layout: narrative and map as two tabs on
// a phone, side by side on a wide screen.
const { localize } = require('./localize');
const { getDataDocument } = require('./data-documents');

const ID = /^[a-z0-9][a-z0-9-]*$/;

const FIGURE_KINDS = {
    personnel: { ko: '병력', en: 'Personnel', unit: { ko: '명', en: '' } },
    tanks: { ko: '전차·자주포', en: 'Tanks and assault guns', unit: { ko: '대', en: '' } },
    guns: { ko: '포·박격포', en: 'Guns and mortars', unit: { ko: '문', en: '' } },
    aircraft: { ko: '항공기', en: 'Aircraft', unit: { ko: '대', en: '' } },
    casualties: { ko: '사상자', en: 'Casualties', unit: { ko: '명', en: '' } },
    irrecoverable: { ko: '전사·실종·포로', en: 'Killed, missing and captured', unit: { ko: '명', en: '' } },
    prisoners: { ko: '포로', en: 'Prisoners', unit: { ko: '명', en: '' } },
};
const STRENGTH_KINDS = ['personnel', 'tanks', 'guns', 'aircraft'];
const LOSS_KINDS = ['casualties', 'irrecoverable', 'prisoners', 'tanks', 'guns', 'aircraft'];
const SECTION_KINDS = ['memoir'];
const isPoint = p => Array.isArray(p) && p.length === 2 && Number.isFinite(p[0]) && Number.isFinite(p[1])
    && Math.abs(p[0]) <= 85 && Math.abs(p[1]) <= 180;
const PLATE_VARIANTS = ['red', 'axis', 'blue', 'purple', 'amber', 'green'];

function loadEventBrief(eventId) {
    if (typeof eventId !== 'string' || !ID.test(eventId)) return null;
    const doc = getDataDocument(`event-brief/${eventId}`);
    return doc && Array.isArray(doc.sides) && doc.sides.length ? doc : null;
}

const hasText = value => Boolean(value && typeof value === 'object'
    && typeof value.ko === 'string' && value.ko.trim()
    && typeof value.en === 'string' && value.en.trim());
const isCount = value => Number.isInteger(value) && value >= 0;
const isDate = value => Array.isArray(value) && value.length >= 1 && value.length <= 3
    && Number.isInteger(value[0]) && value.slice(1).every(n => Number.isInteger(n) && n >= 1 && n <= 31);

function figureProblems(figure, kinds, at) {
    if (!figure || !kinds.includes(figure.kind)) return [`${at}: kind must be one of ${kinds.join(', ')}`];
    const problems = [];
    if (!isCount(figure.min)) problems.push(`${at}: min must be a whole number`);
    if (figure.max !== undefined && !(isCount(figure.max) && figure.max > figure.min)) problems.push(`${at}: max must be a whole number above min`);
    if (figure.approx !== undefined && typeof figure.approx !== 'boolean') problems.push(`${at}: approx must be true or false`);
    if (figure.scope !== undefined && !hasText(figure.scope)) problems.push(`${at}: scope needs ko and en`);
    return problems;
}

// Problems with a document's shape, for the data-document validator.
function eventBriefProblems(doc, key) {
    const problems = [];
    const eventId = key.slice('event-brief/'.length);
    if (doc.eventId !== eventId) problems.push(`${key}: eventId must be ${eventId}`);
    if (!hasText(doc.result)) problems.push(`${key}: result needs ko and en`);
    if (doc.figuresNote !== undefined && !hasText(doc.figuresNote)) problems.push(`${key}: figuresNote needs ko and en`);
    if (!Array.isArray(doc.sources) || !doc.sources.length || !doc.sources.every(url => /^https?:\/\//.test(String(url)))) {
        problems.push(`${key}: sources must list http(s) URLs`);
    }
    if (!Array.isArray(doc.sides) || doc.sides.length < 2) return [...problems, `${key}: at least two sides`];
    const sideIds = new Set();
    doc.sides.forEach((side, i) => {
        const at = `${key} sides[${i}]`;
        if (!side || typeof side.side !== 'string' || !ID.test(side.side)) { problems.push(`${at}: side id missing or malformed`); return; }
        if (sideIds.has(side.side)) problems.push(`${at}: duplicate side ${side.side}`);
        sideIds.add(side.side);
        if (!Array.isArray(side.commanders) || !side.commanders.length || !side.commanders.every(id => typeof id === 'string' && ID.test(id))) {
            problems.push(`${at}: commanders must list person ids`);
        }
        ['strength', 'losses'].forEach(field => {
            if (side[field] === undefined) return;
            if (!Array.isArray(side[field])) { problems.push(`${at}: ${field} must be a list`); return; }
            side[field].forEach((figure, j) => problems.push(
                ...figureProblems(figure, field === 'strength' ? STRENGTH_KINDS : LOSS_KINDS, `${at} ${field}[${j}]`)));
        });
    });
    const frontIds = new Set();
    if (doc.fronts !== undefined) {
        if (!Array.isArray(doc.fronts) || !doc.fronts.length) problems.push(`${key}: fronts must be a non-empty list`);
        else doc.fronts.forEach((front, i) => {
            const at = `${key} fronts[${i}]`;
            if (!front || typeof front.id !== 'string' || !ID.test(front.id)) { problems.push(`${at}: id missing or malformed`); return; }
            if (frontIds.has(front.id)) problems.push(`${at}: duplicate id ${front.id}`);
            frontIds.add(front.id);
            if (!hasText(front.label)) problems.push(`${at}: label needs ko and en`);
        });
    }
    if (doc.orderOfBattle !== undefined) {
        if (!Array.isArray(doc.orderOfBattle) || !doc.orderOfBattle.length) problems.push(`${key}: orderOfBattle must be a non-empty list`);
        else doc.orderOfBattle.forEach((block, i) => {
            const at = `${key} orderOfBattle[${i}]`;
            if (!block || !sideIds.has(block.side)) { problems.push(`${at}: side must be one of the brief's sides`); return; }
            if (!Array.isArray(block.formations) || !block.formations.length) { problems.push(`${at}: formations missing`); return; }
            block.formations.forEach((formation, j) => {
                const fat = `${at} formations[${j}]`;
                if (!formation || !hasText(formation.name)) { problems.push(`${fat}: name needs ko and en`); return; }
                const commander = formation.commander;
                if (commander !== undefined && !(typeof commander === 'string' ? ID.test(commander) : hasText(commander))) {
                    problems.push(`${fat}: commander is a person id or a ko/en name`);
                }
                if (formation.sector !== undefined && !hasText(formation.sector)) problems.push(`${fat}: sector needs ko and en`);
                if (formation.front !== undefined && !frontIds.has(formation.front)) problems.push(`${fat}: front must be one of the brief's fronts`);
                if (formation.units !== undefined && !(Array.isArray(formation.units) && formation.units.length && formation.units.every(hasText))) {
                    problems.push(`${fat}: units need ko and en`);
                }
            });
        });
    }
    if (doc.sections !== undefined) {
        if (!Array.isArray(doc.sections) || !doc.sections.length) problems.push(`${key}: sections must be a non-empty list`);
        else doc.sections.forEach((section, i) => {
            const at = `${key} sections[${i}]`;
            if (!section || typeof section !== 'object') { problems.push(`${at}: must be an object`); return; }
            if (section.at !== undefined && !isDate(section.at)) problems.push(`${at}: at must be [year, month?, day?]`);
            if (section.kind !== undefined && !SECTION_KINDS.includes(section.kind)) problems.push(`${at}: kind must be one of ${SECTION_KINDS.join(', ')}`);
        });
    }
    if (doc.plates !== undefined) {
        if (!Array.isArray(doc.plates) || !doc.plates.length) problems.push(`${key}: plates must be a non-empty list`);
        else {
            const plateIds = new Set();
            doc.plates.forEach((plate, i) => {
                const at = `${key} plates[${i}]`;
                if (!plate || typeof plate.id !== 'string' || !ID.test(plate.id)) { problems.push(`${at}: id missing or malformed`); return; }
                if (plateIds.has(plate.id)) problems.push(`${at}: duplicate id ${plate.id}`);
                plateIds.add(plate.id);
                if (!isDate(plate.at)) problems.push(`${at}: at must be [year, month?, day?]`);
                if (!hasText(plate.title)) problems.push(`${at}: title needs ko and en`);
                if (plate.caption !== undefined && !hasText(plate.caption)) problems.push(`${at}: caption needs ko and en`);
                if (plate.frame !== undefined) {
                    const f = plate.frame || {};
                    const ok = ['south', 'north', 'west', 'east'].every(side => Number.isFinite(f[side]))
                        && f.south < f.north && f.west < f.east && f.south >= -85 && f.north <= 85;
                    if (!ok) problems.push(`${at}: frame needs south < north and west < east in degrees`);
                }
                const marks = plate.marks === undefined ? [] : plate.marks;
                if (!Array.isArray(marks)) problems.push(`${at}: marks must be a list`);
                else marks.forEach((mark, j) => {
                    const mat = `${at} marks[${j}]`;
                    if (!mark || !isPoint(mark.point)) problems.push(`${mat}: point must be [lat, lng]`);
                    if (!mark || !hasText(mark.label)) problems.push(`${mat}: label needs ko and en`);
                    if (mark && mark.variant !== undefined && !PLATE_VARIANTS.includes(mark.variant)) problems.push(`${mat}: variant must be one of ${PLATE_VARIANTS.join(', ')}`);
                });
                if ((!Array.isArray(plate.arrows) || !plate.arrows.length) && !(Array.isArray(marks) && marks.length)) { problems.push(`${at}: arrows or marks missing`); return; }
                (plate.arrows || []).forEach((arrow, j) => {
                    const aat = `${at} arrows[${j}]`;
                    if (!arrow || !PLATE_VARIANTS.includes(arrow.variant)) problems.push(`${aat}: variant must be one of ${PLATE_VARIANTS.join(', ')}`);
                    const points = arrow && arrow.points;
                    if (!Array.isArray(points) || points.length < 2 || !points.every(isPoint)) {
                        problems.push(`${aat}: points must be two or more [lat, lng]`);
                    }
                    if (arrow && arrow.label !== undefined && !hasText(arrow.label)) problems.push(`${aat}: label needs ko and en`);
                    if (arrow && arrow.planned !== undefined && typeof arrow.planned !== 'boolean') problems.push(`${aat}: planned must be true or false`);
                });
            });
        }
    }
    return problems;
}

// 1,300,000 → 「130만」 and 777,000 → 「77.7만」 in Korean when the number is
// round to the thousand, otherwise with thousands separators; English always
// uses separators.
function formatCount(value, lang) {
    if (lang !== 'en' && value >= 10000 && value % 1000 === 0) return `${(value / 10000).toLocaleString('en-US')}만`;
    return value.toLocaleString('en-US');
}

function formatFigure(figure, lang) {
    const kind = FIGURE_KINDS[figure.kind];
    const range = figure.max !== undefined
        ? `${formatCount(figure.min, lang)}${lang === 'en' ? '–' : '~'}${formatCount(figure.max, lang)}`
        : formatCount(figure.min, lang);
    // English counts carry no unit word (an empty string must not fall back to Korean).
    const unit = lang === 'en' ? kind.unit.en : kind.unit.ko;
    const approx = figure.approx ? (lang === 'en' ? 'c. ' : '약 ') : '';
    // 「130만 명」 but 「3,600대」.
    const gap = unit && (lang === 'en' || range.endsWith('만')) ? ' ' : '';
    return {
        label: localize(kind, lang),
        value: `${approx}${range}${gap}${unit}`,
        scope: figure.scope ? localize(figure.scope, lang) : '',
    };
}

// The brief for the page. `event` is the stored event (sides, people); names
// and posts come from its people, so nothing about a person is kept twice.
function presentEventBrief(doc, event, lang) {
    if (!doc) return null;
    const sideLabels = new Map((event.sides || []).map(side => [side.id, localize(side.label, lang)]));
    const people = new Map((event.people || []).map(person => [person.id, person]));
    const person = id => {
        const found = people.get(id);
        return found ? { id, name: localize(found.name, lang), relation: localize(found.relation, lang) } : null;
    };
    const sides = doc.sides.filter(side => sideLabels.has(side.side)).map(side => ({
        id: side.side,
        label: sideLabels.get(side.side),
        commanders: side.commanders.map(person).filter(Boolean),
        strength: (side.strength || []).map(figure => formatFigure(figure, lang)),
        losses: (side.losses || []).map(figure => formatFigure(figure, lang)),
    }));
    if (sides.length < 2) return null;
    const orderOfBattle = (doc.orderOfBattle || []).filter(block => sideLabels.has(block.side)).map(block => ({
        id: block.side,
        label: sideLabels.get(block.side),
        formations: block.formations.map(formation => {
            const commander = typeof formation.commander === 'string'
                ? person(formation.commander)
                : (formation.commander ? { name: localize(formation.commander, lang) } : null);
            return {
                name: localize(formation.name, lang),
                commander,
                sector: formation.sector ? localize(formation.sector, lang) : '',
                front: formation.front || '',
                units: (formation.units || []).map(unit => localize(unit, lang)),
            };
        }),
    }));
    // The same forces by front: [{ label, sides: [[formation, ...] per side] }],
    // the brief's sides in order; what has no front comes last, unlabelled.
    const known = new Set((doc.fronts || []).map(front => front.id));
    const cell = (sideId, test) => (orderOfBattle.find(block => block.id === sideId) || { formations: [] }).formations.filter(test);
    const matchups = (doc.fronts || []).map(front => ({
        label: localize(front.label, lang),
        sides: sides.map(side => cell(side.id, formation => formation.front === front.id)),
    })).filter(row => row.sides.some(list => list.length));
    const rest = sides.map(side => cell(side.id, formation => !known.has(formation.front)));
    if (matchups.length && rest.some(list => list.length)) matchups.push({ label: '', sides: rest });
    return {
        result: localize(doc.result, lang),
        sides,
        figuresNote: doc.figuresNote ? localize(doc.figuresNote, lang) : '',
        orderOfBattle,
        matchups,
        hasStrength: sides.some(side => side.strength.length),
        hasLosses: sides.some(side => side.losses.length),
    };
}

// sections[i] for the i-th body heading, or null when the list and the body
// disagree about how many parts there are (an edit added or removed one).
function briefSections(doc, headingCount) {
    const sections = doc && doc.sections;
    return Array.isArray(sections) && sections.length === headingCount ? sections : null;
}

module.exports = { loadEventBrief, eventBriefProblems, presentEventBrief, briefSections, formatFigure, formatCount };
