// Korean-only menus (config/menu-languages.js 'none') have no English URL:
// /en/<path> redirects to the Korean path, English pages leave their links
// unlocalized, and the dictionary tabs drop them in English. All of it is
// derived from MENU_ENGLISH, so a menu that gains English loses this handling.
const assert = require('node:assert');
const { MENU_ENGLISH, isKoreanOnlyPath } = require('../../config/menu-languages');
const { localizeHtmlLinks } = require('../../utils/seo');
const { stripEnglishPrefix } = require('../../middleware/language');
const { dictTabs } = require('../../data/commulingo/dict-tabs');

// (A war game offered in English is the exception: tests/unit/war-text.js.)
assert.strictEqual(MENU_ENGLISH.games, 'none');
// A war game published in English (data/war/en/public.json) has its /en/ page, and then so does the list.
const { englishOffered, englishGames } = require('../../services/war-text');
const open = englishGames().length > 0;
for (const path of ['/games/strike/', '/nonogram/']) assert.ok(isKoreanOnlyPath(path), path);
for (const id of ['civil-war', 'great-patriotic-war']) assert.strictEqual(isKoreanOnlyPath(`/games/${id}/`), !englishOffered(id), id);
assert.strictEqual(isKoreanOnlyPath('/games/'), !open, '/games/');
assert.strictEqual(isKoreanOnlyPath('/games/armored-train/'), false, 'the armored train has an English page');
assert.strictEqual(isKoreanOnlyPath('/games/underground-press/'), false, 'the underground press has an English page');
// Reference documents left 'none' on 2026-10-16: a published original is their English page.
assert.strictEqual(MENU_ENGLISH['commulingo.docs'], 'per-item');
for (const path of ['/', '/commulingo', '/commulingo/people/stalin', '/reports', '/search', '/commulingo/docs', '/commulingo/docs/manifesto?p=2']) {
    assert.ok(!isKoreanOnlyPath(path), path);
}

function strip(url) {
    const req = { method: 'GET', url };
    let result = null;
    stripEnglishPrefix(req, { redirect: (status, location) => { result = { status, location }; } },
        () => { result = { next: req.url }; });
    return result;
}
assert.deepStrictEqual(strip('/en/games/'), open ? { next: '/games/' } : { status: 302, location: '/games/' });
assert.deepStrictEqual(strip('/en/games/strike/'), { status: 302, location: '/games/strike/' });
assert.deepStrictEqual(strip('/en/nonogram/?n=3'), { status: 302, location: '/nonogram/?n=3' });
assert.deepStrictEqual(strip('/en/reports'), { next: '/reports' });

assert.strictEqual(
    localizeHtmlLinks('<a href="/games/strike/">g</a><a href="/commulingo/terms/y">t</a>', 'en'),
    '<a href="/games/strike/">g</a><a href="/en/commulingo/terms/y">t</a>');

assert.ok(dictTabs(true).some(tab => tab.key === 'docs'));
assert.ok(dictTabs(false).some(tab => tab.key === 'docs'));

console.log('korean-only menus ok');
