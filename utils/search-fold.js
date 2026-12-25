// Folding shared by the dictionary and people searches, applied alike to the
// indexed text and to the visitor's words.
//
// foldHan: a traditional Chinese character becomes its simplified form, so
// 毛澤東 finds the entry stored as 毛泽东 and 蒋介石 the one stored as 蔣介石.
// The table (han-simplified.json) is OpenCC's character list; a character
// with several simplified forms takes the first, which is enough for matching
// because both sides fold the same way.
//
// joinedLatin: a Latin-script name with its spaces and hyphens removed, so a
// name typed without spaces (boxilai, yejianying) finds Bo Xilai, Ye Jianying.
const table = require('./han-simplified.json');

const SIMPLIFIED = new Map();
for (let i = 0; i < table.from.length; i++) SIMPLIFIED.set(table.from[i], table.to[i]);
const HAN = /[\u3400-\u9fff\uf900-\ufaff]/;

function foldHan(text) {
    if (!text || !HAN.test(text)) return text || '';
    let out = '';
    for (const ch of text) out += SIMPLIFIED.get(ch) || ch;
    return out;
}

const LATIN_NAME = /^[\p{Script=Latin}\s\-'’.]+$/u;
function joinedLatin(name) {
    if (!name || !LATIN_NAME.test(name)) return '';
    const joined = name.replace(/[\s\-'’.]+/g, '');
    return joined.length !== name.length && joined.length >= 4 ? joined : '';
}

module.exports = { foldHan, joinedLatin };
