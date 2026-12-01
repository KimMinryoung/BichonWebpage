const assert = require('node:assert/strict');
const { renderMarkdown } = require('../../utils/markdown');
const { eventAccountsProblems, placeEventAccounts } = require('../../data/commulingo/event-accounts');
const { validateDataDocument } = require('../../data/commulingo/data-documents');

const t = (ko, en) => ({ ko, en });
const doc = {
    eventId: 'battle',
    accounts: [{
        id: 'retreat',
        title: t('물러날 것인가', 'Fall back?'),
        voices: [
            { who: t('갑', 'A'), personId: 'person-a', work: t('회고록', 'memoir'), url: 'https://example.org/a', points: [t('물러나자 <했다>', 'Asked to fall back')] },
            { who: t('을', 'B'), points: [t('다루지 않는다', 'Silent')] },
        ],
        note: t('주로 갑의 회고로 알려져 있다.', 'Known mainly from A.'),
    }],
};

assert.deepEqual(eventAccountsProblems(doc, 'event-accounts/battle'), []);
validateDataDocument('event-accounts/battle', doc);
assert.throws(() => validateDataDocument('event-accounts/other', doc), /eventId must be other/);
const oneVoice = { ...doc, accounts: [{ ...doc.accounts[0], voices: [doc.accounts[0].voices[0]] }] };
assert.match(eventAccountsProblems(oneVoice, 'event-accounts/battle').join('\n'), /at least two voices/);
const noEnglish = { ...doc, accounts: [{ ...doc.accounts[0], title: { ko: '제목' } }] };
assert.match(eventAccountsProblems(noEnglish, 'event-accounts/battle').join('\n'), /title needs ko and en/);
const dup = { ...doc, accounts: [doc.accounts[0], doc.accounts[0]] };
assert.match(eventAccountsProblems(dup, 'event-accounts/battle').join('\n'), /duplicate id retreat/);

// A standalone token paragraph becomes the box; an unknown id leaves nothing.
const body = renderMarkdown('Before.\n\n[[accounts:retreat]]\n\n[[accounts:missing]]\n\nAfter.');
const ko = placeEventAccounts(body, doc, 'ko');
assert.match(ko, /<aside class="commu-accounts" id="accounts-retreat"/);
assert.match(ko, /엇갈린 증언/);
assert.match(ko, /<a class="commu-person-link" href="\/commulingo\/people\/person-a">갑<\/a>/);
assert.match(ko, /물러나자 &lt;했다&gt;/);
assert.doesNotMatch(ko, /\[\[accounts:/);
assert.match(ko, /Before\.[\s\S]*<aside[\s\S]*After\./);
assert.match(placeEventAccounts(body, doc, 'en'), /Conflicting accounts[\s\S]*Fall back\?/);
// Without a document every token paragraph is dropped.
assert.doesNotMatch(placeEventAccounts(body, null, 'ko'), /\[\[accounts:/);
// A token inside running text or code is left alone.
assert.match(placeEventAccounts(renderMarkdown('`[[accounts:retreat]]`'), doc, 'ko'), /\[\[accounts:retreat\]\]/);
