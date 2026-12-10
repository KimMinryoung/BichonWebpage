#!/usr/bin/env node
// A longer expression keeps its words whichever pass links it (linkify.js):
// an earlier pass does not cut a shorter name out of it, and a mention the
// unit leaves plain (the page's own subject, a later mention) is not opened
// up to a later pass.
const assert = require('assert');
const { buildTermLinkIndex } = require('../../data/commulingo/term-linkify');
const { buildEventLinkIndex } = require('../../data/commulingo/event-linkify');
const { buildPersonLinkIndex } = require('../../data/commulingo/people-linkify');
const { createLinker } = require('../../data/commulingo/linkify');
const { installLinkBlocklist } = require('../../data/commulingo/link-blocklist');

installLinkBlocklist([]);
const term = buildTermLinkIndex([
    { id: 'worker-peasant-government', term: { ko: '헝가리 혁명 노농 정부' }, aliases: { ko: [] } },
    { id: 'brezhnev-doctrine', term: { ko: '브레즈네프 독트린' }, aliases: { ko: [] } },
], { lang: 'ko', legacyReview: true });
const event = buildEventLinkIndex([
    { id: 'hungarian-revolution', title: { ko: '헝가리 혁명' } },
], { lang: 'ko', legacyReview: true });
const person = buildPersonLinkIndex([
    { id: 'brezhnev', displayName: '레오니트 브레즈네프', names: { display: '레오니트 브레즈네프', short: '브레즈네프' }, aliases: { ko: ['브레즈네프'] } },
], { lang: 'ko' });
const linker = options => createLinker({ event, term, person }, { surface: 'learning', ...options });

// The event pass runs first and leaves the glossary's longer name whole.
const longer = linker().plain('헝가리 혁명 노농 정부가 섰다. 헝가리 혁명은 진압되었다.');
assert.match(longer, /terms\/worker-peasant-government[^>]*>헝가리 혁명 노농 정부<\/a>/);
assert.match(longer, /events\/hungarian-revolution[^>]*>헝가리 혁명<\/a>은/);

// A later mention of the doctrine stays plain: its 브레즈네프 is not the
// person's first mention. The name outside it still links.
const later = linker().plain('브레즈네프 독트린이 나왔다. 브레즈네프 독트린은 1968년에 쓰였다. 브레즈네프가 말했다.');
assert.strictEqual((later.match(/terms\/brezhnev-doctrine/g) || []).length, 1);
assert.match(later, /<\/a>이 나왔다\. 브레즈네프 독트린은 1968년에 쓰였다\. <a [^>]*people\/brezhnev/);

// The page's own subject is not opened up either.
const own = linker({ exclude: { term: 'brezhnev-doctrine' } }).plain('브레즈네프 독트린은 1968년에 나왔다.');
assert.doesNotMatch(own, /<a |cmplain/);

// pageEvents — a page's own name→event mapping (migration 394): 2월 혁명 is
// Russia's in the corpus and France's on an 1848 page; a longer event name
// still links first, and the page's no_auto_link wins.
const events = buildEventLinkIndex([
    { id: 'february-revolution', title: { ko: '2월 혁명' } },
    { id: 'french-revolution-1848', title: { ko: '1848년 프랑스 혁명' } },
], { lang: 'ko', legacyReview: true });
const pageEvents = [{ text: '2월 혁명', eventId: 'french-revolution-1848' }, { text: '없는말', eventId: 'no-such-event' }];
const page = options => createLinker({ event: events }, { surface: 'event', ...options });
assert.match(page().plain('2월 혁명이 일어났다'), /events\/february-revolution/);
assert.match(page({ pageEvents }).plain('2월 혁명이 일어났다'), /events\/french-revolution-1848[^>]*>2월 혁명<\/a>/);
assert.doesNotMatch(page({ pageEvents }).plain('2월 혁명이 일어났다'), /february-revolution/);
assert.doesNotMatch(page({ pageEvents, blockStrings: ['2월 혁명'] }).plain('2월 혁명'), /<a /);
assert.doesNotMatch(page({ pageEvents }).plain('없는말'), /<a /);

// A text the page maps to a term is not the event of that name either.
const purge = createLinker({
    event: buildEventLinkIndex([{ id: 'great-terror', title: { ko: '대숙청' } }], { lang: 'ko', legacyReview: true }),
    term: buildTermLinkIndex([{ id: 'great-repression-mongolia', term: { ko: '몽골 대숙청' }, aliases: { ko: [] } }], { lang: 'ko', legacyReview: true }),
}, { surface: 'person', pageTerms: [{ text: '대숙청', termId: 'great-repression-mongolia' }] }).plain('대숙청 때 체포되었다');
assert.match(purge, /terms\/great-repression-mongolia[^>]*>대숙청<\/a>/);
assert.doesNotMatch(purge, /great-terror/);

// Nor does a glossary word inside the mapped text link first.
const strike = createLinker({
    term: buildTermLinkIndex([
        { id: 'strike', term: { ko: '총파업' }, aliases: { ko: [] } },
        { id: 'september-strike', term: { ko: '9월 총파업 (1946)' }, aliases: { ko: [] } },
    ], { lang: 'ko', legacyReview: true }),
}, { surface: 'event', pageTerms: [{ text: '9월 총파업', termId: 'september-strike' }] }).plain('전평이 이끈 9월 총파업이다. 총파업은 번졌다.');
assert.match(strike, /terms\/september-strike[^>]*>9월 총파업<\/a>/);
assert.match(strike, /terms\/strike"[^>]*>총파업<\/a>은/);

console.log('smoke-commulingo-link-longer-expression: ok');
