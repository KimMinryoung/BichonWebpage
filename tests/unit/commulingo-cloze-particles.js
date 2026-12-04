// The words beside a cloze blank must not tell which bank words fit
// (public/js/commulingo-cloze-particles.js): both forms while the blank is
// empty, the fitting form for the word the learner put in.
const assert = require('assert');
const { after, before, ending } = require('../../public/js/commulingo-cloze-particles.js');

// Empty blank: both forms, whichever the text was written with.
for (const [tail, shown] of [
    ['은 상품이다', '은/는 상품이다'], ['는 상품이다', '은/는 상품이다'],
    ['이 늘면', '이/가 늘면'], ['가 늘면', '이/가 늘면'], ['을, 그리고', '을/를, 그리고'], ['와의 관계', '과/와의 관계'],
    ['으로서의 자본', '(으)로서의 자본'], ['로 바뀐다', '(으)로 바뀐다'],
    ['이다. 다음', '(이)다. 다음'], ['다. 다음', '(이)다. 다음'], ['라는 말', '(이)라는 말'], ['이고, 또', '(이)고, 또'],
    ['였기 때문에', '이었/였기 때문에'], ['」가 나왔다', '」이/가 나왔다'], ['”을 말했다', '”을/를 말했다'],
]) assert.equal(after(tail, ''), shown);

// Not a particle as a whole: left as written.
for (const tail of ['의 가치', '에서', '도 있다', '파운드가 든다', '가치를 낳는다', '하는 것', '인 것', ' 은 따로', ', 그리고', '자와 자본가', '']) {
    assert.equal(after(tail, ''), tail);
    assert.equal(after(tail, '노동'), tail);
}

// Filled: the form for that word, right or wrong.
assert.equal(after('는 상품이다', '노동력'), '은 상품이다');
assert.equal(after('은 상품이다', '화폐'), '는 상품이다');
assert.equal(after('으로 바뀐다', '화폐'), '로 바뀐다');
assert.equal(after('로 바뀐다', '자본'), '으로 바뀐다');
assert.equal(after('으로 바뀐다', '잉여노동'), '으로 바뀐다');
assert.equal(after('으로 바뀐다', '쌀'), '로 바뀐다');
assert.equal(after('다.', '자본'), '이다.');
assert.equal(after('이다.', '화폐'), '이다.'); // a written 이 may stay after a vowel
assert.equal(after('다.', '화폐'), '다.');
assert.equal(after('였기 때문에', '자본'), '이었기 때문에');
assert.equal(after('」가 나왔다', '자본'), '」이 나왔다');
// Numbers and signs by their reading.
assert.equal(after('을 넘는다', '1,500'), '을 넘는다');
assert.equal(after('을 넘는다', '9'), '를 넘는다');
assert.equal(after('으로 오른다', '20%'), '로 오른다');
assert.equal(after('으로 오른다', '18'), '로 오른다');
assert.equal(after('으로 오른다', '23'), '으로 오른다');
assert.equal(after('으로 오른다', '66⅔'), '로 오른다');
// A reading we do not know keeps both forms.
assert.equal(ending('C′-M′'), null);
assert.equal(after('이다.', 'C′-M′'), '(이)다.');

// English: the article before the blank.
assert.equal(before('It is a ', ''), 'It is a(n) ');
assert.equal(before('An ', ''), 'A(n) ');
assert.equal(before('It is an “', 'alliance'), 'It is an “');
assert.equal(before('It is an ', 'bourgeois'), 'It is a ');
assert.equal(before('It is a ', 'hour'), 'It is an ');
assert.equal(before('It is an ', 'universal equivalent'), 'It is a ');
assert.equal(before('a banana and ', ''), 'a banana and ');
assert.equal(before('the area ', ''), 'the area ');

console.log('commulingo cloze particles: ok');
