#!/usr/bin/env node
const assert = require('assert');
const {
    mergePatronymicPatch,
    patronymicProblem,
    nationalOriginInput,
} = require('../../data/commulingo/person-name-validation');

const before = { ko: '이바노비치', en: 'Ivanovich', native: 'Иванович' };

let state = mergePatronymicPatch({ cyrillicPatronymic: 'Петрович' }, before);
assert.deepStrictEqual(
    { ko: state.ko, en: state.en, native: state.native },
    { ko: '이바노비치', en: 'Ivanovich', native: 'Петрович' }
);

state = mergePatronymicPatch({ patronymic: { ko: '페트로비치' } }, before);
assert.deepStrictEqual(
    { ko: state.ko, en: state.en, native: state.native },
    { ko: '페트로비치', en: 'Ivanovich', native: 'Иванович' }
);

assert.match(
    patronymicProblem({ ko: '이바노비치', en: '', native: '', invalid: '' }, 'Иван Иванов'),
    /supplied together/
);
assert.match(
    patronymicProblem({ ko: '이바노비치', en: 'Ivanovich', native: '', invalid: '' }, 'Иван Иванов'),
    /requires cyrillicPatronymic/
);
assert.strictEqual(
    patronymicProblem({ ko: '이바노비치', en: 'Ivanovich', native: '', invalid: '' }, 'Jānis Bērziņš'),
    null
);
assert.match(
    patronymicProblem({ ko: '', en: '', native: 'Иванович', invalid: '' }, 'Иван Иванов'),
    /requires both/
);
assert.match(
    patronymicProblem(
        { ko: '이바노비치', en: 'Ivanovich', native: 'Иванович', invalid: '' },
        'Иван Иванович Иванов'
    ),
    /already embeds/
);
assert.strictEqual(
    patronymicProblem(
        { ko: '알렉산드로비치', en: 'Aleksandrovich', native: 'Александрович', invalid: '' },
        'Вячеслав Александрович'
    ),
    null
);

assert.deepStrictEqual(nationalOriginInput({ nationalOrigin: { code: 'poland' } }), {
    touched: true, value: { code: 'poland' }, invalid: '',
});
assert.match(
    nationalOriginInput({ origin: { code: 'ukraine' }, nationalOrigin: { code: 'poland' } }).invalid,
    /disagree/
);

// The native-name line is required; the script override does not waive it.
{
    const { assertNativeScript } = require('../../data/commulingo/people-admin-validation');
    for (const cyrillic of [undefined, '', '  ']) {
        assert.throws(() => assertNativeScript({ cyrillic }, { citizenship: 'finland' }), /required/);
        assert.throws(() => assertNativeScript({ cyrillic, nativeScriptOverride: true }, { citizenship: 'finland' }), /required/);
    }
    assert.doesNotThrow(() => assertNativeScript({ cyrillic: 'Susanne Dahlgren' }, { citizenship: 'finland' }));
    // Korean native names are Hangul only (2026-11-28): no Hanja, bare or in parentheses.
    assert.doesNotThrow(() => assertNativeScript({ cyrillic: '최창익' }, { citizenship: 'north-korea' }));
    assert.throws(() => assertNativeScript({ cyrillic: '최창익 (崔昌益)' }, { citizenship: 'north-korea' }));
    assert.throws(() => assertNativeScript({ cyrillic: '朴正熙' }, { citizenship: 'south-korea' }));
}

console.log('OK — CommuLingo person name validation smoke passed.');

{
    const { composePersonName } = require('../../data/commulingo/people-standard');
    assert.strictEqual(composePersonName('뱌체슬라프 알렉산드로비치', '알렉산드로비치'), '뱌체슬라프 알렉산드로비치 알렉산드로비치');
    assert.strictEqual(composePersonName('오토 율리예비치 시미트', '율리예비치'), '오토 율리예비치 시미트');
    assert.strictEqual(composePersonName('Вячеслав Александрович', 'Александрович'), 'Вячеслав Александрович Александрович');
}
