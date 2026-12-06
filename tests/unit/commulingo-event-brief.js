// Battle briefs (data/commulingo/event-brief.js): document shape, figures
// written out from numbers, and the page's view of a brief.
const assert = require('node:assert/strict');
const { eventBriefProblems, presentEventBrief, briefSections, formatFigure } = require('../../data/commulingo/event-brief');
const { validateDataDocument } = require('../../data/commulingo/data-documents');

const t = (ko, en) => ({ ko, en });
const doc = {
    eventId: 'battle',
    result: t('갑이 이겼다.', 'A won.'),
    sides: [
        { side: 'a', commanders: ['person-a', 'unlinked'], strength: [{ kind: 'personnel', min: 1300000, approx: true, scope: t('예비대 제외', 'Without reserves') }], losses: [{ kind: 'casualties', min: 177877 }] },
        { side: 'b', commanders: ['person-b'], strength: [{ kind: 'tanks', min: 2451 }, { kind: 'personnel', min: 780000, max: 900000 }] },
    ],
    fronts: [{ id: 'north', label: t('북면', 'North face') }],
    orderOfBattle: [{ side: 'a', formations: [
        { name: t('중부 전선군', 'Central Front'), commander: 'person-a', sector: t('북면', 'North face'), front: 'north', units: [t('제13군', '13th Army')] },
        { name: t('제9군', '9th Army'), commander: t('아무개', 'Someone') },
    ] }, { side: 'b', formations: [{ name: t('을군', 'B Army'), front: 'north' }] }],
    sections: [{ at: [1943, 7, 5] }, { kind: 'memoir' }, {}],
    plates: [{ id: 'plan', at: [1943, 7, 5], title: t('계획', 'The plan'), caption: t('두 집게', 'Two pincers'), frame: { south: 49, north: 54, west: 33, east: 39 },
        arrows: [{ variant: 'axis', planned: true, label: t('제9군', '9th Army'), points: [[52.7, 36], [51.9, 36.5]] }] }],
    sources: ['https://example.org/battle'],
};

assert.deepEqual(eventBriefProblems(doc, 'event-brief/battle'), []);
validateDataDocument('event-brief/battle', doc);
assert.throws(() => validateDataDocument('event-brief/other', doc), /eventId must be other/);

const problems = change => {
    const copy = JSON.parse(JSON.stringify(doc));
    change(copy);
    return eventBriefProblems(copy, 'event-brief/battle').join('\n');
};
assert.match(problems(d => { d.sides.pop(); }), /at least two sides/);
assert.match(problems(d => { d.sides[0].strength[0].min = '130만'; }), /min must be a whole number/);
assert.match(problems(d => { d.sides[1].strength[1].max = 1; }), /max must be a whole number above min/);
assert.match(problems(d => { d.sides[0].losses[0].kind = 'personnel'; }), /kind must be one of casualties/);
assert.match(problems(d => { d.sides[0].commanders = []; }), /commanders must list person ids/);
assert.match(problems(d => { d.result = { ko: '갑이 이겼다.' }; }), /result needs ko and en/);
assert.match(problems(d => { d.orderOfBattle[0].side = 'c'; }), /side must be one of the brief's sides/);
assert.match(problems(d => { d.sections[1].kind = 'aside'; }), /kind must be one of memoir/);
assert.match(problems(d => { d.sections[0].at = '1943-07-05'; }), /at must be \[year, month\?, day\?\]/);
assert.match(problems(d => { d.sources = []; }), /sources must list/);
assert.match(problems(d => { d.plates[0].arrows[0].variant = 'pink'; }), /variant must be one of red, axis, blue, purple, amber, green/);
assert.equal(problems(d => { d.plates[0].arrows[0].variant = 'purple'; }), '');
// A plate may mark positions held, with or without arrows.
const mark = { point: [52.23, 21.01], label: t('국내군', 'Home Army'), variant: 'purple' };
assert.equal(problems(d => { d.plates[0].marks = [mark]; }), '');
assert.equal(problems(d => { d.plates[0].marks = [mark]; delete d.plates[0].arrows; }), '');
assert.match(problems(d => { d.plates[0].marks = [{ ...mark, point: [52.23] }]; }), /marks\[0\]: point must be \[lat, lng\]/);
assert.match(problems(d => { d.plates[0].marks = [{ ...mark, label: { ko: '국내군' } }]; }), /marks\[0\]: label needs ko and en/);
assert.match(problems(d => { delete d.plates[0].arrows; }), /arrows or marks missing/);
assert.match(problems(d => { d.plates[0].arrows[0].points = [[52.7, 36]]; }), /points must be two or more/);
assert.match(problems(d => { d.plates[0].frame.north = 40; }), /frame needs south < north/);
assert.match(problems(d => { d.plates.push({ ...d.plates[0] }); }), /duplicate id plan/);
assert.match(problems(d => { delete d.plates[0].title; }), /title needs ko and en/);

// Numbers are written out per language; nothing is parsed back.
assert.equal(formatFigure({ kind: 'personnel', min: 1300000, approx: true }, 'ko').value, '약 130만 명');
assert.equal(formatFigure({ kind: 'personnel', min: 777000 }, 'ko').value, '77.7만 명');
assert.equal(formatFigure({ kind: 'casualties', min: 177877 }, 'ko').value, '177,877명');
assert.equal(formatFigure({ kind: 'tanks', min: 2451 }, 'ko').value, '2,451대');
assert.equal(formatFigure({ kind: 'personnel', min: 780000, max: 900000 }, 'ko').value, '78만~90만 명');
assert.equal(formatFigure({ kind: 'personnel', min: 1300000, approx: true }, 'en').value, 'c. 1,300,000');
assert.equal(formatFigure({ kind: 'guns', min: 7417 }, 'en').label, 'Guns and mortars');

// Names and posts come from the event's own people; a commander the event
// does not link is left out, and so is a side the event does not name.
const event = {
    sides: [{ id: 'a', label: t('갑', 'A') }, { id: 'b', label: t('을', 'B') }],
    people: [
        { id: 'person-a', name: t('갑 장군', 'General A'), relation: t('전선군 사령관', 'Front commander') },
        { id: 'person-b', name: t('을 장군', 'General B'), relation: t('군 사령관', 'Army commander') },
    ],
};
const brief = presentEventBrief(doc, event, 'ko');
assert.deepEqual(brief.sides.map(side => side.label), ['갑', '을']);
assert.deepEqual(brief.sides[0].commanders, [{ id: 'person-a', name: '갑 장군', relation: '전선군 사령관' }]);
assert.equal(brief.sides[0].strength[0].scope, '예비대 제외');
assert.equal(brief.hasLosses, true);
assert.deepEqual(brief.orderOfBattle[0].formations[0], { name: '중부 전선군', commander: { id: 'person-a', name: '갑 장군', relation: '전선군 사령관' }, sector: '북면', front: 'north', units: ['제13군'] });
// By front: who faced whom on one row; what has no front follows unlabelled.
assert.deepEqual(brief.matchups.map(row => [row.label, row.sides.map(list => list.map(f => f.name))]),
    [['북면', [['중부 전선군'], ['을군']]], ['', [['제9군'], []]]]);
assert.match(problems(d => { d.orderOfBattle[0].formations[0].front = 'south'; }), /front must be one of the brief's fronts/);
assert.match(problems(d => { d.fronts.push({ id: 'north', label: t('북', 'N') }); }), /duplicate id north/);
assert.deepEqual(brief.orderOfBattle[0].formations[1].commander, { name: '아무개' });
assert.equal(presentEventBrief(doc, { ...event, sides: [event.sides[0]] }, 'ko'), null);
assert.equal(presentEventBrief(null, event, 'ko'), null);

// The body's parts and the brief's sections must agree in number.
assert.equal(briefSections(doc, 3), doc.sections);
assert.equal(briefSections(doc, 4), null);

console.log('commulingo event brief: ok');
