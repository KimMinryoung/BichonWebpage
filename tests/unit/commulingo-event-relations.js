const assert = require('node:assert/strict');
const { eventRelationsFor } = require('../../data/commulingo/event-relations');
const event = (id, relations = {}) => ({ id, title: { ko: `한글 ${id}`, en: `English ${id}` }, period: '1918–1922', relations });
const events = [event('overview'), event('first', { parent: 'overview', related: ['second', 'missing', 'first', 'other'] }), event('second', { parent: 'overview' }), event('other')];
assert.deepEqual(eventRelationsFor(events, 'overview', 'ko').map(e => [e.id, e.kind]), [['first', 'child'], ['second', 'child']]);
assert.deepEqual(eventRelationsFor(events, 'first', 'en').map(e => [e.id, e.kind]), [['overview', 'top'], ['first', 'self'], ['second', 'sibling'], ['other', 'related']]);
assert.equal(eventRelationsFor(events, 'first', 'en')[0].title, 'English overview');
assert.equal(eventRelationsFor(events, 'first', 'ko')[0].title, '한글 overview');
assert.deepEqual(eventRelationsFor(events, 'missing', 'ko'), []);
assert.deepEqual(eventRelationsFor([event('orphan', { parent: 'draft', related: null })], 'orphan', 'ko'), []);
assert.deepEqual(eventRelationsFor([{ id: 'old-snapshot', title: {} }], 'old-snapshot', 'en'), []);
assert.deepEqual(eventRelationsFor([event('self', { parent: 'self', related: ['self'] })], 'self', 'en'), []);
// A family three deep: the page under its own parent, among its siblings, and
// the top of the family as the bar; the parent's siblings stay in the list.
const deep = [event('war'), event('siege', { parent: 'war' }), event('moscow', { parent: 'war' }),
    event('tikhvin', { parent: 'siege' }), event('lyuban', { parent: 'siege' }), event('raid', { parent: 'tikhvin' })];
const rows = id => eventRelationsFor(deep, id, 'ko').map(e => [e.id, e.kind, e.depth === undefined ? (e.direct ? 'direct' : 'far') : e.depth]);
assert.deepEqual(rows('tikhvin'), [['war', 'top', 'far'], ['siege', 'parent', 0], ['tikhvin', 'self', 1], ['raid', 'child', 2], ['lyuban', 'sibling', 1], ['moscow', 'branch', 0]]);
assert.deepEqual(rows('siege'), [['war', 'top', 'direct'], ['siege', 'self', 0], ['tikhvin', 'child', 1], ['lyuban', 'child', 1], ['moscow', 'sibling', 0]]);
assert.deepEqual(rows('raid'), [['war', 'top', 'far'], ['siege', 'ancestor', 0], ['tikhvin', 'parent', 1], ['raid', 'self', 2], ['lyuban', 'branch', 1], ['moscow', 'branch', 0]]);
assert.deepEqual(rows('war'), [['siege', 'child', 0], ['moscow', 'child', 0]]);
// A long family opens short: the page, the sibling on either side and the way
// down to it stay, the rest folds; fewer than three distant rows stay as they are.
const long = [event('war'), ...['a', 'b', 'c', 'd', 'e', 'f', 'g'].map(id => event(id, { parent: 'war' })), event('d1', { parent: 'd' })];
const foldedOf = id => eventRelationsFor(long, id, 'ko').filter(e => e.folded).map(e => e.id);
assert.deepEqual(foldedOf('d'), ['a', 'b', 'f', 'g']);
assert.deepEqual(foldedOf('d1'), ['a', 'b', 'c', 'e', 'f', 'g']);
assert.deepEqual(foldedOf('war'), []);
assert.deepEqual(foldedOf('b'), ['d', 'e', 'f', 'g']);
assert.deepEqual(eventRelationsFor(deep, 'tikhvin', 'ko').filter(e => e.folded), []);
// A loop in the data ends the walk instead of hanging it.
assert.doesNotThrow(() => eventRelationsFor([event('a', { parent: 'b' }), event('b', { parent: 'a' })], 'a', 'ko'));
console.log('event relations: parent, children, self-in-siblings, localization, missing/draft ids and old snapshots OK');
