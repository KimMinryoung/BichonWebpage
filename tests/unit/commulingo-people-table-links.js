#!/usr/bin/env node
// A table that lists people (a film's cast, a roster) links every row's name,
// even one the prose above already linked: the table keeps its own
// first-mention set for people (linkify.js findPeopleTables). A table whose
// columns are not mostly names keeps the page's first-mention rule.
const assert = require('assert');
const { buildPersonLinkIndex } = require('../../data/commulingo/people-linkify');
const { createLinker } = require('../../data/commulingo/linkify');
const { tableCells } = require('../../data/commulingo/html-fragments');

const person = (id, given, family) => ({ id, years: '1890–1970', displayName: `${given} ${family}`, names: { given, family, short: `${given} ${family}`, display: `${given} ${family}` } });
const ko = buildPersonLinkIndex([
    person('stalin', '이오시프', '스탈린'),
    person('zhukov', '게오르기', '주코프'),
    person('rokossovsky', '콘스탄틴', '로코솝스키'),
    person('telegin', '콘스탄틴', '텔레긴'),
], { lang: 'ko' });
const render = html => createLinker({ person: ko }, { surface: 'term' }).html(html);
const count = (html, id) => (html.match(new RegExp(`href="/commulingo/people/${id}"`, 'g')) || []).length;

const prose = '<p>이오시프 스탈린과 게오르기 주코프가 나온다.</p>';
const cast = '<table><thead><tr><th>인물</th><th>배우</th></tr></thead><tbody>'
    + '<tr><td>이오시프 스탈린</td><td>갑</td></tr><tr><td>게오르기 주코프</td><td>을</td></tr>'
    + '<tr><td>콘스탄틴 로코솝스키</td><td>병</td></tr><tr><td>무명 병사</td><td>정</td></tr></tbody></table>';

// The cast table links each row although the prose linked the name first.
const out = render(prose + cast);
assert.strictEqual(count(out, 'stalin'), 2);
assert.strictEqual(count(out, 'zhukov'), 2);
assert.strictEqual(count(out, 'rokossovsky'), 1);
// Within the table a name still links once.
assert.strictEqual(count(render(cast.replace('무명 병사', '이오시프 스탈린')), 'stalin'), 1);
// A single row, or names only inside sentences: or names only inside sentences: first mention rules.
const notes = '<table><tbody><tr><td>이오시프 스탈린이 말했다.</td></tr><tr><td>게오르기 주코프가 답했다.</td></tr>'
    + '<tr><td>콘스탄틴 텔레긴이 적었다.</td></tr></tbody></table>';
assert.strictEqual(count(render(prose + notes), 'stalin'), 1);
const small = '<table><tbody><tr><td>이오시프 스탈린</td></tr></tbody></table>';
// Two named rows are a list.
const pair = '<table><tbody><tr><td>이오시프 스탈린</td></tr><tr><td>게오르기 주코프</td></tr></tbody></table>';
assert.strictEqual(count(render(prose + pair), 'stalin'), 2);
assert.strictEqual(count(render(prose + small), 'stalin'), 1);

// tableCells skips header rows and numbers nested tables in document order; an inner table's text is its own.
assert.deepStrictEqual(tableCells('<table><tr><th>a</th></tr><tr><td> x &amp; y </td><td><table><tr><td>in</td></tr></table></td></tr></table>'),
    [[['x & y', '']], [['in']]]);

console.log('commulingo-people-table-links: ok');
