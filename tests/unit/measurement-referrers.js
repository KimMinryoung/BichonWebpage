#!/usr/bin/env node
// The referrer host kept by the menu-view beacon (services/referrers.js) and
// the seen cookie that keeps fresh scraper browsers out of the counts
// (services/measurement-seen.js).
const assert = require('assert');
const { referrerHost } = require('../../services/referrers');
const { seenState, returning } = require('../../services/measurement-seen');

const hosts = {
    'https://www.google.com/': 'google.com',
    'https://WWW.Google.co.kr/search?q=lenin': 'google.co.kr',
    'http://m.search.naver.com/x': 'm.search.naver.com',
    'https://t.co/abc': 't.co',
    'https://cyber-lenin.com/commulingo': null,
    'https://www.cyber-lenin.com/': null,
    'https://admin.cyber-lenin.com/': null,
    'https://127.0.0.1/': null,
    'http://localhost:3000/': null,
    'android-app://com.google.android.gm/': null,
    'about:blank': null,
    '': null,
    'not a url': null,
};
for (const [raw, host] of Object.entries(hosts)) assert.strictEqual(referrerHost(raw), host, raw);
assert.strictEqual(referrerHost(null), null);
assert.strictEqual(referrerHost('https://' + 'a'.repeat(120) + '.com/'), null, 'over 100 characters');

assert.deepStrictEqual(seenState({}), { seen: false, next: '1' });
assert.deepStrictEqual(seenState({ site_seen: '1' }), { seen: true, next: '2' });
assert.deepStrictEqual(seenState({ site_seen: '2' }), { seen: true, next: null });
assert.deepStrictEqual(seenState({ menu_view_seen: '1' }), { seen: true, next: '2' });
assert.strictEqual(returning({}), false);
assert.strictEqual(returning({ site_seen: '1' }), false, 'the first page of a fresh browser');
assert.strictEqual(returning({ site_seen: '2' }), true);
console.log('ok: measurement referrers and seen cookie');
