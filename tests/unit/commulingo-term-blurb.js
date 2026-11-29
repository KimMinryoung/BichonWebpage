// A term's one-sentence definition (migration 390): the store check it shares
// with events, the one composing function, and how the editorial validator
// treats a blurb (both languages, the 400/900 cap on the joined text, evidence).
const assert = require('node:assert/strict');
// The validator is pure; fail if it attempts database access.
const dbPath = require.resolve('../../config/database');
require.cache[dbPath] = { id: dbPath, filename: dbPath, loaded: true, exports: {
    query() { throw new Error('unexpected database access'); },
    connect() { throw new Error('unexpected database access'); },
} };
const { blurbProblem, composeTermText, termDescription, TERM_BLURB_GUIDE } = require('../../data/commulingo/term-blurb');
const { validateFields } = require('../../data/commulingo/term-editorial-service');
const { termJsonLd } = require('../../data/commulingo/structured-data');

// Same check as events, but a term blurb may end in a verb.
assert.equal(blurbProblem('소비에트는 노동자·병사 대표로 이루어진 평의회이다.', 'ko'), '');
assert.equal(blurbProblem('A soviet is a council of workers\' and soldiers\' deputies.', 'en'), '');
assert.match(blurbProblem('평의회이다. 1905년에 처음 생겼다.', 'ko'), /one sentence/);
assert.match(blurbProblem('가'.repeat(101), 'ko'), /at most 100/);
assert.match(TERM_BLURB_GUIDE, /100 \(ko\) \/ 220 \(en\)/);

// The one join: no blurb leaves the definition exactly as it was.
assert.equal(composeTermText('', '평의회. 1905년에 생겼다.'), '평의회. 1905년에 생겼다.');
assert.equal(composeTermText(' 평의회이다. ', '1905년에 생겼다.'), '평의회이다. 1905년에 생겼다.');
assert.equal(composeTermText('평의회이다.', ''), '평의회이다.');
assert.deepEqual(termDescription({ definition: { ko: '정의', en: 'Def' } }), { ko: '정의', en: 'Def' });
assert.deepEqual(termDescription({ blurb: { ko: '한 줄.', en: 'One.' }, definition: { ko: '요약', en: 'Summary' } }),
    { ko: '한 줄. 요약', en: 'One. Summary' });
assert.equal(termJsonLd({ id: 's', term: '소비에트', blurb: '평의회이다.', definition: '1905년에 생겼다.' }, { lang: 'ko', urlLang: 'ko' }).description,
    '평의회이다. 1905년에 생겼다.');

const source = 'https://example.org/archive';
const evidence = [{ field: 'definition', claim: 'c', source, locator: 'p. 1' }];
const current = { term: { ko: '소비에트', en: 'Soviet' }, blurb: { ko: '', en: '' },
    definition: { ko: '평의회이다. 1905년에 처음 생겼다.', en: 'A council. It first arose in 1905.' }, category: 'concept' };

// Moving the first sentence into the blurb: no evidence.
const moved = validateFields({ blurb: { ko: '평의회이다.', en: 'A council.' },
    definition: { ko: '1905년에 처음 생겼다.', en: 'It first arose in 1905.' } }, current, 'update', [source]);
assert.equal(moved.blurb.ko, '평의회이다.');
// A one-sentence term: the blurb alone, definition empty.
validateFields({ blurb: { ko: '평의회이다. 1905년에 처음 생겼다.'.replace('. ', ', '), en: 'A council, first in 1905.' }, definition: { ko: '', en: '' },
    evidence }, current, 'update', [source]);
// An update that sends the blurb needs no evidence even when the text changes; evidence is still allowed.
validateFields({ blurb: { ko: '혁명 기관이다.', en: 'A revolutionary body.' } }, current, 'update', [source]);
validateFields({ blurb: { ko: '혁명 기관이다.', en: 'A revolutionary body.' }, evidence }, current, 'update', [source]);
// Without a blurb, a changed definition needs evidence as before.
assert.throws(() => validateFields({ definition: { ko: '혁명 기관이다.', en: 'A revolutionary body.' } }, current, 'update', [source]), /evidence required for definition/);
// Both languages or neither; the event checks apply.
assert.throws(() => validateFields({ blurb: { ko: '평의회이다.', en: '' }, evidence }, current, 'update', [source]), /both languages or neither/);
assert.throws(() => validateFields({ blurb: { ko: '평의회이다?', en: 'A council?' }, evidence }, current, 'update', [source]), /question/);
// The 400/900 cap is on blurb and definition together.
assert.throws(() => validateFields({ blurb: { ko: '가'.repeat(90) + '이다.', en: 'A council.' },
    definition: { ko: '나'.repeat(320), en: 'x' }, evidence }, current, 'update', [source]), /with the blurb\) is 414 characters/);
// Nothing at all is still refused.
assert.throws(() => validateFields({ blurb: { ko: '', en: '' }, definition: { ko: '', en: '' }, evidence }, current, 'update', [source]), /definition requires both languages/);
console.log('commulingo-term-blurb: ok');
