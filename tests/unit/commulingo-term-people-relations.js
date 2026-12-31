const assert = require('node:assert/strict');
const { peopleRelationsOf } = require('../../data/commulingo/term-person-relation');
const { validateFields } = require('../../data/commulingo/term-editorial-service');

const relation = { ko: '초대 의장', en: 'First chairman' };
const current = { people: ['gorky'] };
assert.deepEqual(peopleRelationsOf({}, current), []);
assert.deepEqual(peopleRelationsOf({ peopleRelations: [{ personId: 'gorky', relation: { ko: ' 초대 의장 ', en: 'First chairman' } }] }, current),
    [{ personId: 'gorky', relation, note: null }]);
assert.deepEqual(peopleRelationsOf({ people: ['fadeev'], peopleRelations: [{ personId: 'fadeev', relation, note: { ko: '1946년에 다시 맡았다.', en: 'He took it again in 1946.' } }] }, current)[0].note.ko,
    '1946년에 다시 맡았다.');
assert.throws(() => peopleRelationsOf({ peopleRelations: [{ personId: 'stalin', relation }] }, current), /not in this term's people/);
// portrayed (migration 407) is carried only when sent, and only as a boolean.
assert.equal(peopleRelationsOf({ peopleRelations: [{ personId: 'gorky', relation, portrayed: true }] }, current)[0].portrayed, true);
assert.equal(peopleRelationsOf({ peopleRelations: [{ personId: 'gorky', relation, portrayed: false }] }, current)[0].portrayed, false);
assert.throws(() => peopleRelationsOf({ peopleRelations: [{ personId: 'gorky', relation, portrayed: 'yes' }] }, current), /portrayed/);
assert.throws(() => peopleRelationsOf({ peopleRelations: [{ personId: 'gorky', relation: { ko: '초대 의장' } }] }, current), /relation\.en/);
assert.throws(() => peopleRelationsOf({ peopleRelations: [{ personId: 'gorky', relation: { ko: '관련 인물', en: 'Related' } }] }, current), /what the person did/);
assert.throws(() => peopleRelationsOf({ peopleRelations: [{ personId: 'gorky', relation }, { personId: 'gorky', relation }] }, current), /twice/);
assert.throws(() => peopleRelationsOf({ peopleRelations: [{ personId: 'gorky', relation: { ko: '두\n줄', en: 'two' } }] }, current), /one line/);

// A term edit must say what each person it newly links had to do with the entry.
const stored = { id: 'soviet', term: { ko: '소비에트', en: 'Soviet' }, blurb: { ko: '평의회이다.', en: 'A council.' }, definition: { ko: '', en: '' },
    category: 'state', sources: ['https://example.org/a'], people: ['gorky'] };
const edit = fields => validateFields(fields, stored, 'update', ['https://example.org/a']);
assert.throws(() => edit({ people: ['gorky', 'fadeev'] }), /peopleRelations required for the people this edit adds \(fadeev\)/);
assert.equal(edit({ people: ['gorky', 'fadeev'], peopleRelations: [{ personId: 'fadeev', relation }] }).peopleRelations.length, 1);
edit({ people: ['gorky'] });   // a reorder or removal needs none
edit({ people: [] });
assert.equal(edit({ peopleRelations: [{ personId: 'gorky', relation }] }).peopleRelations[0].personId, 'gorky');
console.log('term people relations ok');
