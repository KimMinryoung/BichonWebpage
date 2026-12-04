/* global module */
/* The words around a cloze blank that would give its answer away. A Korean
 * particle right after a blank is written for the answer (「[[노동력]]은」), so
 * it tells which words of the bank end in a consonant; an English "a"/"an"
 * before a blank does the same. While the blank is empty both forms are shown
 * (은/는, 이/가, (으)로, (이)다, a(n)); once the learner puts a word in, the
 * form that fits that word (a graded blank shows the text as written). Only a tail that is a particle as a whole is touched: a suffix
 * such as 「[[120]]파운드가」 or a compound stays as written. */
(function (root) {
    'use strict';
    var CLOSERS = '」』’”"\'\\)\\]';
    // [after a consonant, after a vowel], then what may follow the particle.
    var PAIRS = [
        ['은', '는', ''],
        ['이', '가', ''],
        ['을', '를', ''],
        ['과', '와', '(?:의|는|도|만)?'],
    ];
    var RO_TAIL = '(?:서|써)?(?:의|는|도|만)?|부터';
    // Endings of the copula 이다, whose 이 drops after a vowel.
    var COPULA = ['다', '고', '며', '면', '지', '나', '냐', '든', '란', '라', '라는', '라고', '라서', '라면', '라도',
        '지만', '므로', '면서', '면서도', '기도', '기는', '기에', '거나', '든지', '야말로'];
    var RULES = PAIRS.map(function (pair) {
        return {
            pattern: new RegExp('^(' + pair[0] + '|' + pair[1] + ')(' + pair[2] + ')$'),
            forms: function (rest) {
                return { consonant: pair[0] + rest, rieul: pair[0] + rest, vowel: pair[1] + rest, open: pair[0] + '/' + pair[1] + rest };
            },
        };
    }).concat([{
        pattern: new RegExp('^(으로|로)(' + RO_TAIL + ')$'),
        forms: function (rest) {
            return { consonant: '으로' + rest, rieul: '로' + rest, vowel: '로' + rest, open: '(으)로' + rest };
        },
    }, {
        // After a vowel the 이 may stay (「50%이다」), so a text that wrote it keeps it.
        pattern: new RegExp('^(이?)(' + COPULA.join('|') + ')$'),
        forms: function (rest, had) {
            return { consonant: '이' + rest, rieul: '이' + rest, vowel: had + rest, open: '(이)' + rest };
        },
    }, {
        pattern: /^(이었|였)([가-힣]*)$/,
        forms: function (rest, had) {
            return { consonant: '이었' + rest, rieul: '이었' + rest, vowel: had + rest, open: '이었/였' + rest };
        },
    }]);
    // How the digits and signs a word may end in are read aloud.
    var DIGITS = { 1: 'rieul', 7: 'rieul', 8: 'rieul', 3: 'consonant', 6: 'consonant', 0: 'consonant', 2: 'vowel', 4: 'vowel', 5: 'vowel', 9: 'vowel' };
    var SIGNS = { '%': 'vowel', '½': 'rieul', '⅓': 'rieul', '¼': 'rieul', '⅔': 'vowel', '¾': 'consonant' };

    // 'vowel', 'rieul', 'consonant', or null when the reading is not known
    // (a word in Latin letters).
    function ending(word) {
        var bare = String(word || '').replace(new RegExp('[\\s' + CLOSERS + ']+$'), '');
        var last = bare.charAt(bare.length - 1);
        var code = last.charCodeAt(0) - 0xac00;
        if (code >= 0 && code <= 11171) return code % 28 === 0 ? 'vowel' : code % 28 === 8 ? 'rieul' : 'consonant';
        return DIGITS[last] || SIGNS[last] || null;
    }

    // The text right after a blank, its particle fitted to `word` (the word in
    // the blank, or none while it is empty).
    function after(tail, word) {
        var match = new RegExp('^([' + CLOSERS + ']*)([가-힣]+)').exec(String(tail));
        if (!match) return tail;
        for (var i = 0; i < RULES.length; i += 1) {
            var hit = RULES[i].pattern.exec(match[2]);
            if (hit) return match[1] + RULES[i].forms(hit[2], hit[1])[(word && ending(word)) || 'open'] + String(tail).slice(match[0].length);
        }
        return tail;
    }

    var AN_SOUND = /^(?:[aeio]|u(?!ni|s[aeiu]|til|[rt]o)|hour|hono|heir|8|11\b|18)/i;
    var A_SOUND = /^(?:eu|one\b|once\b)/i;

    // The text right before a blank, its closing "a"/"an" fitted the same way.
    function before(lead, word) {
        return String(lead).replace(/(^|[^A-Za-z])(a)n?(\s+[“"‘'(]*)$/i, function (_, pre, a, gap) {
            var bare = String(word || '').replace(/^[^A-Za-z0-9]+/, '');
            return pre + a + (!bare ? '(n)' : AN_SOUND.test(bare) && !A_SOUND.test(bare) ? 'n' : '') + gap;
        });
    }

    var api = { after: after, before: before, ending: ending };
    if (typeof module !== 'undefined' && module.exports) module.exports = api;
    else root.CommuClozeParticles = api;
})(typeof window !== 'undefined' ? window : this);
