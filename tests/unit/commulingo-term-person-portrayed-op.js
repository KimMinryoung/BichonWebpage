// registry_edit term_person_portrayed_set (migration 407): the mark that a work
// shows a person, on an existing link of an entry that is a work.
const assert = require('node:assert/strict');
const txPath = require.resolve('../../data/commulingo/admin-tx');
const dbTxPath = require.resolve('../../utils/db-transaction');
const links = { 'saint-anna/albanov': { portrayed: false }, 'soviet/lenin': { portrayed: false } };
const works = new Set(['saint-anna']);
const revisions = [];
const client = { query: async (sql, params) => {
    if (/FROM commulingo_works/.test(sql)) return { rows: works.has(params[0]) ? [{}] : [] };
    const key = `${params[0]}/${params[1]}`;
    if (/^SELECT/.test(sql)) return { rows: links[key] ? [{ ...links[key] }] : [] };
    links[key] = { portrayed: params[2] };
    return { rowCount: 1, rows: [] };
} };
require.cache[txPath] = { id: txPath, filename: txPath, loaded: true, exports: { writeRevision: async (...args) => { revisions.push(args.slice(1, 4)); } } };
require.cache[dbTxPath] = { id: dbTxPath, filename: dbTxPath, loaded: true, exports: { transaction: fn => fn(client) } };
const { applyRegistryEdits, REGISTRY_OPS } = require('../../data/commulingo/registry-edits');
(async () => {
    assert.ok(REGISTRY_OPS.includes('term_person_portrayed_set'));
    const run = fields => applyRegistryEdits([{ op: 'term_person_portrayed_set', termId: 'saint-anna', personId: 'albanov', ...fields }], { actor: 'test' });
    assert.equal((await run({ value: true })).changed, 1);
    assert.equal(links['saint-anna/albanov'].portrayed, true);
    assert.equal((await run({ value: true })).changed, 0);
    assert.equal((await run({ value: false })).changed, 1);
    await assert.rejects(run({ value: 'yes' }), /true or false/);
    await assert.rejects(run({ personId: 'stranger', value: true }), /not linked/);
    await assert.rejects(applyRegistryEdits([{ op: 'term_person_portrayed_set', termId: 'soviet', personId: 'lenin', value: true }], { actor: 'test' }), /not a work/);
    console.log('term person portrayed op ok');
})();
