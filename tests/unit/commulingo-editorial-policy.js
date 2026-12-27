const assert = require('node:assert/strict');
const { validateEditorial, reviewReasons, recordEvidence } = require('../../data/commulingo/person-editorial-policy');
const sources = ['Archive, volume 1'];
const evidence = [{ field: 'bio', claim: 'Documented event', source: sources[0], locator: 'p. 15' }];
validateEditorial({ bio: { ko: '확인한 사실' }, sources, evidence });
assert.throws(() => validateEditorial({ bio: { ko: '주장' }, sources }), /evidence/);
assert.throws(() => validateEditorial({ sources: [] }), /sources/);
assert.doesNotThrow(() => validateEditorial({ role: null, sources }), 'a legacy role key is ignored now that people carry activities');
assert.throws(() => validateEditorial({ fate: { label: { ko: '가'.repeat(23) } }, sources }), /22/);
assert.throws(() => validateEditorial({ bio: { en: 'x'.repeat(901) }, sources, evidence }), /900/);
assert.throws(() => validateEditorial({ sources, evidence: [{ ...evidence[0], locator: '' }] }), /locator/);
assert.deepEqual(reviewReasons('person', 'update', { bio: { ko: '축약' } }, { bio: { ko: '가'.repeat(120) } }), ['large_deletion']);
assert.deepEqual(reviewReasons('person', 'update', { evidence: [{ ...evidence[0], stance: 'disputes' }] }, {}), ['source_conflict']);
(async () => {
    const queries = [];
    await recordEvidence({ query: async (sql, params) => { queries.push({ sql, params }); } }, 'test', '', { evidence }, {}, 'revision');
    assert(queries[0].params[1].includes('bio'), 'new evidence alone reopens its topic');
    console.log('editorial contract: required provenance, shared limits, review gates and new evidence reopening OK');
})().catch(error => { console.error(error); process.exitCode = 1; });

// The wording exception: text fields of an update, with a stated reason, in place of sources and evidence.
{
    const assert = require('node:assert/strict');
    const { wordingOnly, validateEditorial } = require('../../data/commulingo/person-editorial-policy');
    assert.equal(wordingOnly({ bio: { ko: '가' } }, 'person', 'update'), null);
    assert.equal(wordingOnly({ bio: { ko: '가' }, wordingOnly: ' 맞춤법 ', expectedRevision: 'x', sources: [] }, 'person', 'update'), '맞춤법');
    assert.throws(() => wordingOnly({ bio: { ko: '가' }, wordingOnly: '맞춤법' }, 'person', 'create'), /updates only/);
    assert.throws(() => wordingOnly({ bio: { ko: '가' }, wordingOnly: '' }, 'person', 'update'), /must say/);
    assert.throws(() => wordingOnly({ years: '1900–1950', wordingOnly: '맞춤법' }, 'person', 'update'), /years go in an edit of their own/);
    assert.throws(() => wordingOnly({ body: { ko: '가' }, sources: ['a book'], wordingOnly: '맞춤법' }, 'term', 'update'), /sources go in an edit/);
    assert.deepEqual(validateEditorial({ bio: { ko: '고친 글' }, wordingOnly: '맞춤법', sources: [] }).sources, []);
    assert.throws(() => validateEditorial({ bio: { ko: '고친 글' } }), /sources must be a non-empty list/);
    assert.deepEqual(validateEditorial({ slug: 's', body: { ko: '고친 글' }, wordingOnly: '띄어쓰기' }, {}, true).evidence, []);
    console.log('wording exception OK');
}

