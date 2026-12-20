const assert = require('node:assert/strict');
const { renderMarkdown } = require('../../utils/markdown');
const { localizedPersonSections } = require('../../data/commulingo/people-view');

// A person section already renders its heading as <h2>; sub-headings the
// writer puts in the body ("## 생애") must nest under it, not sit beside it.
const [section] = localizedPersonSections([{ slug: 'life', heading: { ko: '생애', en: 'Life' },
    body: { ko: '## 어린 시절\n문단.\n### 학교\n문단.', en: 'x' } }], 'ko');
assert.match(section.bodyHtml, /<h3>어린 시절<\/h3>/);
assert.match(section.bodyHtml, /<h4>학교<\/h4>/);
assert.doesNotMatch(section.bodyHtml, /<h2>/);
assert.equal(renderMarkdown('###### 끝', { headingShift: 1 }), '<h6>끝</h6>');
assert.equal(renderMarkdown('## 그대로'), '<h2>그대로</h2>');
// Source links to Wikipedia titles with parentheses keep the whole address,
// and text after the link keeps its own closing parenthesis.
// (Word labels: a numbered label becomes a source marker, tests/unit/citations.js.)
assert.equal(renderMarkdown('본문 [조약](https://en.wikipedia.org/wiki/Treaty_of_Moscow_(1920)).'),
    '<p>본문 <a href="https://en.wikipedia.org/wiki/Treaty_of_Moscow_(1920)" target="_blank" rel="noopener noreferrer">조약</a>.</p>');
assert.equal(renderMarkdown('(참고 [출처](https://example.org/a))'),
    '<p>(참고 <a href="https://example.org/a" target="_blank" rel="noopener noreferrer">출처</a>)</p>');
// A line ending in a backslash breaks there; other lines of a paragraph join.
assert.equal(renderMarkdown('첫 줄,\\\n둘째 줄\\\n셋째 줄\n이어짐'), '<p>첫 줄,<br>\n둘째 줄<br>\n셋째 줄 이어짐</p>');
assert.equal(renderMarkdown('한 줄\n두 줄'), '<p>한 줄 두 줄</p>');
console.log('section markdown: body headings nest under the section heading; link targets keep balanced parentheses');
