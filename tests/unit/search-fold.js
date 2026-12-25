#!/usr/bin/env node
// Search folding: traditional Chinese characters match simplified ones in
// both directions, and a Latin name typed without spaces finds the person.
const assert = require('assert');
const { foldHan, joinedLatin } = require('../../utils/search-fold');
const { searchPeople } = require('../../utils/people-search');
const { searchDictionary } = require('../../utils/dictionary-search');

assert.strictEqual(foldHan('毛澤東'), '毛泽东');
assert.strictEqual(foldHan('毛泽东'), '毛泽东');
assert.strictEqual(foldHan('레닌 Lenin'), '레닌 Lenin');
assert.strictEqual(joinedLatin('Bo Xilai'), 'BoXilai');
assert.strictEqual(joinedLatin('Lenin'), '');
assert.strictEqual(joinedLatin('보 시라이'), '');

const person = (id, en, native) => ({ id, names: { ko: id, en }, displayName: id, cyrillic: native });
const standardized = { groups: [{ people: [person('mao', 'Mao Zedong', '毛泽东'), person('chiang', 'Chiang Kai-shek', '蔣介石')] }] };
const names = query => searchPeople(standardized, query, people => people).name.map(p => p.id);
assert.deepStrictEqual(names('毛澤東'), ['mao']);
assert.deepStrictEqual(names('毛泽东'), ['mao']);
assert.deepStrictEqual(names('蒋介石'), ['chiang']);
assert.deepStrictEqual(names('maozedong'), ['mao']);
assert.deepStrictEqual(names('chiangkaishek'), ['chiang']);

const terms = [{ id: 'maoism', term: '마오주의', original: '毛泽东思想', category: 'x' }];
assert.deepStrictEqual(searchDictionary(terms, 'terms', '毛澤東思想').map(t => t.id), ['maoism']);
console.log('ok: search fold');
