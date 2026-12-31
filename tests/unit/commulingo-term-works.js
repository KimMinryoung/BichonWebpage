// A work's stored record is checked field by field, and the page gets it in
// one language with credits grouped by role.
const assert = require('node:assert/strict');
const { checkWork, presentWork, workKindsWithCounts, worksOfPerson } = require('../../data/commulingo/term-works');

const link = { provider: 'youtube', id: 'abcdefghijk', channel: 'Studio', official: true, checked: '2026-12-13' };
const work = checkWork({
    kind: 'film',
    creators: [{ role: 'director', personId: 'some-director' }, { role: 'screenwriter', name: { ko: '각본가', en: 'Writer' } }],
    parts: [{ title: { ko: '첫째 부', en: 'Part one' }, year: 1970, links: [link] }],
});
assert.deepEqual(work.links, []);
assert.equal(work.parts[0].links[0].id, 'abcdefghijk');

assert.throws(() => checkWork({ kind: 'opera' }), /work\.kind/);
assert.equal(presentWork(checkWork({ kind: 'game', creators: [{ role: 'developer', name: { ko: '가', en: 'A' } }] }), 'ko').kindLabel, '게임');
assert.throws(() => checkWork({ kind: 'film', studio: 'x' }), /unknown field studio/);
assert.throws(() => checkWork({ kind: 'film', creators: [{ role: 'director' }] }), /personId or name/);
assert.throws(() => checkWork({ kind: 'film', creators: [{ role: 'director', personId: 'a', name: { ko: '가', en: 'A' } }] }), /personId or name/);
assert.throws(() => checkWork({ kind: 'film', creators: [{ role: 'producer', personId: 'a' }] }), /role/);
assert.throws(() => checkWork({ kind: 'film', links: [{ ...link, id: 'https://youtu.be/abcdefghijk' }] }), /YouTube video id/);
assert.throws(() => checkWork({ kind: 'film', links: [{ ...link, provider: 'url', id: undefined, url: 'https://www.youtube.com/watch?v=abcdefghijk' }] }), /provider youtube/);
assert.throws(() => checkWork({ kind: 'music', links: [{ provider: 'url', url: 'http://example.org/a', channel: 'x', official: false, checked: '2026-12-13' }] }), /https/);
assert.throws(() => checkWork({ kind: 'film', links: [{ ...link, checked: 'today' }] }), /checked/);
assert.throws(() => checkWork({ kind: 'film', links: [{ ...link, official: 'yes' }] }), /official/);

// The store has put the card name on the credit by id.
const stored = { ...work, creators: [{ role: 'director', personId: 'some-director', name: { ko: '감독 이름', en: 'Director Name' } }, work.creators[1]] };
const ko = presentWork(stored, 'ko');
assert.equal(ko.kindLabel, '영화');
assert.deepEqual(ko.credits.map(credit => [credit.label, credit.people.map(person => person.name)]), [['감독', ['감독 이름']], ['각본', ['각본가']]]);
assert.equal(ko.credits[0].people[0].id, 'some-director');
assert.equal(ko.parts[0].links[0].href, 'https://www.youtube.com/watch?v=abcdefghijk');
assert.equal(ko.parts[0].links[0].channel, 'Studio 공식');
assert.equal(presentWork(stored, 'en').parts[0].links[0].channel, 'Studio (official)');
assert.equal(presentWork(null, 'ko'), null);

assert.deepEqual(workKindsWithCounts([{ work: { kind: 'film' } }, { work: null }, { work: { kind: 'film' } }, { work: { kind: 'music' } }], 'ko'),
    [{ id: 'film', label: '영화', count: 2 }, { id: 'music', label: '음악', count: 1 }]);
console.log('commulingo term works ok');
assert.throws(() => checkWork({ kind: 'film', links: [{ ...link, lang: 'xx' }] }), /lang/);
assert.equal(presentWork(checkWork({ kind: 'film', links: [{ ...link, lang: 'ru' }] }), 'ko').links[0].lang, '러시아어');

// Pictures: the stored row is checked, the page gets the public address.
const { checkMedia, presentMedia } = require('../../data/commulingo/media');
const picture = { id: 'some-poster', file: `${'0a'.repeat(16)}.jpg`, width: 800, height: 600, caption: { ko: '포스터', en: 'A poster' },
    credit: 'Someone, 1920', sourceUrl: 'https://commons.wikimedia.org/wiki/File:X.jpg', license: 'public-domain' };
assert.equal(checkMedia(picture).file, picture.file);
assert.throws(() => checkMedia({ ...picture, file: 'poster.jpg' }), /sha256/);
assert.throws(() => checkMedia({ ...picture, license: 'fair-use' }), /license/);
assert.throws(() => checkMedia({ ...picture, sourceUrl: 'http://x.org/a' }), /https/);
assert.equal(presentMedia({ ...picture, caption_ko: '포스터', caption_en: 'A poster', source_url: picture.sourceUrl }, 'ko').src,
    `https://assets.cyber-lenin.com/commulingo/media/${picture.file}`);

// The person page lists every work whose record credits the person, oldest first.
const credited = [
    { id: 'b', term: { ko: '나', en: 'B' }, startYear: 1970, blurb: { ko: '둘', en: 'two' }, work: { kind: 'film', creators: [{ role: 'performer', personId: 'p1' }, { role: 'director', name: { ko: '가', en: 'A' } }] } },
    { id: 'a', term: { ko: '가', en: 'A' }, startYear: 1968, blurb: { ko: '하나', en: 'one' }, work: { kind: 'film', creators: [{ role: 'author', personId: 'p1' }, { role: 'screenwriter', personId: 'p1' }, { role: 'performer', personId: 'p2' }] } },
    { id: 'c', term: { ko: '다', en: 'C' }, startYear: 1950, work: null },
];
const listed = worksOfPerson(credited, 'p1', 'ko');
assert.deepEqual(listed.map(row => row.id), ['a', 'b']);
assert.equal(listed[0].roles.length, 2);
assert.equal(listed[1].kindLabel, '영화');
assert.deepEqual(worksOfPerson(credited, 'nobody', 'ko'), []);
// A work whose link to a person is marked portrayed lists as one that shows them;
// an unmarked link (a critic, a censor) lists nothing, and a credit wins over the mark.
const shown = [{ id: 'm', term: { ko: '라', en: 'M' }, startYear: 2025, people: [{ id: 'p3', portrayed: true }, { id: 'p4' }, { id: 'p1', portrayed: true }],
    work: { kind: 'stage', creators: [{ role: 'composer', personId: 'p1' }] } },
    { id: 'n', term: { ko: '마', en: 'N' }, people: [{ id: 'p3', portrayed: true }], work: null }];
assert.deepEqual(worksOfPerson(shown, 'p3', 'ko').map(row => [row.id, row.roles]), [['m', ['등장인물']]]);
assert.deepEqual(worksOfPerson(shown, 'p4', 'ko'), []);
assert.deepEqual(worksOfPerson(shown, 'p1', 'en')[0].roles, ['Composer']);

// A song is a kind of its own (migration 404).
assert.equal(presentWork(checkWork({ kind: 'song', creators: [{ role: 'lyricist', name: { ko: '가', en: 'A' } }] }), 'ko').kindLabel, '노래');

// The plot is told by episode (part) or by a named stretch, never both, and
// the page gets each stretch with its title and paragraphs (migration 405).
const told = checkWork({
    kind: 'series',
    parts: [{ title: { ko: '제1화', en: 'Episode 1' } }, { title: { ko: '제2화', en: 'Episode 2' } }],
    plot: [{ part: 2, summary: { ko: '첫 문단.\n\n\n둘째 문단.', en: 'One.\n\nTwo.' } }],
});
assert.deepEqual(presentWork(told, 'ko').plot, [{ part: 2, title: '제2화', paragraphs: ['첫 문단.', '둘째 문단.'] }]);
const game = checkWork({ kind: 'game', plot: [{ title: { ko: '첫째 날', en: 'Day one' }, summary: { ko: '가', en: 'A' } }] });
assert.deepEqual(presentWork(game, 'en').plot, [{ part: 0, title: 'Day one', paragraphs: ['A'] }]);
assert.deepEqual(presentWork(work, 'ko').plot, []);
const summary = { ko: '가', en: 'A' };
assert.throws(() => checkWork({ kind: 'series', parts: told.parts, plot: [{ part: 3, summary }] }), /one of the work's 2 parts/);
assert.throws(() => checkWork({ kind: 'series', parts: told.parts, plot: [{ part: 1, summary }, { part: 1, summary }] }), /already has a summary/);
assert.throws(() => checkWork({ kind: 'game', plot: [{ summary }] }), /part or title/);
assert.throws(() => checkWork({ kind: 'game', plot: [{ part: 1, title: summary, summary }] }), /part or title/);
assert.throws(() => checkWork({ kind: 'game', plot: [{ title: summary, summary: { ko: '가' } }] }), /summary\.en/);
