// services/search-misses.js: which no-result searches are kept, and under what key.
const assert = require('node:assert/strict');
const { normalizeMiss, SCOPES } = require('../../services/search-misses');

assert.deepEqual(normalizeMiss({ q: '  Rosa   LUXEMBURG ', scope: 'all', lang: 'en' }), { query: 'rosa luxemburg', lang: 'en', scope: 'all' });
assert.deepEqual(normalizeMiss({ q: '카네이션 혁명', scope: 'commulingo', lang: 'ko' }), { query: '카네이션 혁명', lang: 'ko', scope: 'commulingo' });
for (const body of [null, {}, { q: 5, scope: 'all', lang: 'ko' }, { q: 'ㄱ', scope: 'all', lang: 'ko' }, { q: 'x'.repeat(61), scope: 'all', lang: 'ko' },
    { q: '레닌', scope: 'toString', lang: 'ko' }, { q: '레닌', scope: 'all', lang: 'ja' }, { q: '   ', scope: 'all', lang: 'ko' }]) {
    assert.equal(normalizeMiss(body), null, JSON.stringify(body));
}
assert.deepEqual(Object.keys(SCOPES), ['all', 'commulingo']);
console.log('search misses: normalization passed');
