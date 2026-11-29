// "Same facts, sentence recut" (term-recut.js): a blurb update whose new
// blurb + definition adds no fact-carrying word to the stored text needs no
// new definition evidence; anything that does is still asked for evidence.
const assert = require('node:assert/strict');
const dbPath = require.resolve('../../config/database');
require.cache[dbPath] = { id: dbPath, filename: dbPath, loaded: true, exports: {
    query() { throw new Error('unexpected database access'); },
    connect() { throw new Error('unexpected database access'); },
} };
const { recutProblems, termRecutProblems } = require('../../data/commulingo/term-recut');
const { validateFields } = require('../../data/commulingo/term-editorial-service');

// Korean: particles and endings change at a split, stems do not.
const ko = '1987년 6월 민주항쟁을 계기로 형성된 한국의 노동체제로, 권위주의체제의 종식 이후 정치변동을 통칭하는 담론이다. 박정희가 세운 체제를 넘긴 뒤 이루어진 변화를 CIA가 지켜봤다.';
assert.deepEqual(recutProblems(ko, '1987년 6월 민주항쟁을 계기로 형성된 한국의 노동체제이다. 권위주의체제의 종식 이후 정치변동을 통칭하는 담론이기도 하다.', 'ko'), []);
assert.deepEqual(recutProblems(ko, '박정희가 체제를 세웠다. 그런 체제를 넘겼다. 변화가 이루어졌다. CIA는 이를 지켜봤다.', 'ko'), []);
// New names, nouns, numbers and counters are facts.
assert.deepEqual(recutProblems(ko, '1988년 독일의 도시 체제이다. 노동체제는 1987명이 만들었다.', 'ko').sort(),
    ['1988', '1988년', '1987명이', '도시', '독일의', '만들었다'].sort());
// A noun ending in ㄴ is not mistaken for a verb form after a one-syllable head.
assert.deepEqual(recutProblems('공산당', '공간이다.', 'ko'), ['공간이다']);

// English: function words and pronouns that open a split-off sentence are
// ignored, plain and irregular inflections meet, names and numbers do not.
const en = 'A British fascist party founded by Oswald Mosley in 1932, renamed the British Union in 1937; its name comes from the mid-1930s.';
assert.deepEqual(recutProblems(en, 'A British fascist party Mosley founded in 1932. It was renamed the British Union in 1937, and the name came from the mid-1930s.', 'en'), []);
assert.deepEqual(recutProblems(en, 'A British fascist party founded by Oswald Mosley in 1933. It was banned by Parliament.', 'en').sort(),
    ['1933', 'Parliament', 'banned'].sort());
// Quoted names and {{…}} tokens verbatim; a full stop inside the closing quote is punctuation.
assert.deepEqual(recutProblems('the essay "Rocket Devices" and {{indicator:kr-base-rate}}', 'The essay "Rocket Devices." And {{indicator:kr-base-rate}}.', 'en'), []);
assert.deepEqual(recutProblems('the essay "Rocket Devices"', 'The essay "Rocket Engines".', 'en'), ['"Rocket Engines"', 'Engines']);

// The stored body counts as stored text.
assert.deepEqual(termRecutProblems({ blurb: { ko: '', en: '' }, definition: { ko: '평의회이다.', en: 'A council.' }, body: { ko: '1905년에 생겼다.', en: 'It arose in 1905.' } },
    { blurb: { ko: '1905년에 생긴 평의회이다.', en: 'A council that arose in 1905.' }, definition: { ko: '', en: '' } }), { ko: [], en: [] });

// The editorial validator: a recut passes without evidence, an added fact does not.
const source = 'https://example.org/archive';
const current = { term: { ko: '소비에트', en: 'Soviet' }, blurb: { ko: '', en: '' }, category: 'concept',
    definition: { ko: '노동자 대표로 이루어진 평의회로, 1905년 페테르부르크에서 처음 생겼다. 1917년에 다시 세워졌다.', en: 'A council of workers\' deputies, which first arose in Petersburg in 1905. It was formed again in 1917.' },
    body: { ko: '', en: '' } };
validateFields({ blurb: { ko: '노동자 대표로 이루어진 평의회이다.', en: 'A council of workers\' deputies.' },
    definition: { ko: '1905년 페테르부르크에서 처음 생겼고, 1917년에 다시 세워졌다.', en: 'It first arose in Petersburg in 1905 and was formed again in 1917.' } }, current, 'update', [source]);
assert.throws(() => validateFields({ blurb: { ko: '노동자 대표로 이루어진 혁명 평의회이다.', en: 'A council of workers\' deputies.' },
    definition: { ko: '1905년 페테르부르크에서 처음 생겼다.', en: 'It first arose in Petersburg in 1905.' } }, current, 'update', [source]),
err => /evidence required for definition/.test(err.message) && /not a sentence recut.*ko: 혁명/.test(err.message));
// Without a blurb in the edit, a changed definition needs evidence as before.
assert.throws(() => validateFields({ definition: { ko: '1905년 페테르부르크에서 처음 생겼다.', en: 'It first arose in Petersburg in 1905.' } }, current, 'update', [source]),
    /evidence required for definition/);
console.log('commulingo-term-recut: ok');
