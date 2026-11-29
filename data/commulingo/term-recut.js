// "Same facts, sentence recut" (owner, 2026-11-29): a term update that sends
// the blurb and only re-cuts sentences between blurb and definition needs no
// new definition evidence. Checked mechanically, per language: every token
// of the new blurb + definition that can carry a fact must already be in the
// term's stored text (blurb + definition + body). recutProblems returns the
// tokens that are not; an empty list means the edit is a recut.
//
// What counts as a fact-carrying token:
// - numbers (digits, "2,400" = "2400", "1.44"): must occur as numbers in the
//   stored text;
// - {{…}} tokens, URLs and quoted spans (「…」 『…』 “…” "…" «…» 《…》): verbatim;
// - Latin, Cyrillic and CJK (Han, kana) words: case-folded; English words
//   also match across a plain inflection (-s, -es, -ed, -d, -ing) or an
//   irregular past form (came / come, held / hold), since a
//   recut turns "founded …, it" into "was founded. It"; function words and
//   pronouns that start a split-off sentence (It, They, This, Its …) are
//   ignored;
// - Korean words (eojeol): splitting a sentence changes the particles and the
//   verb ending at the end of a word (체제로, → 체제이다. / 형성된 → 형성되었다),
//   never the stem. So the particles and endings in KO_ENDINGS are stripped
//   off the end (up to three in a row: 담론이기도 → 담론이기 → 담론) and the word
//   passes when one of the stems so left occurs in the stored text; a stem of
//   one syllable must start a word there. A word that is nothing but endings
//   (이다, 했다, 그런) passes, as it says nothing, and so does a particle
//   glued to a checked token (CIA를, 『자본』을, 1987년을). A verb whose
//   ending fused into its last syllable (세웠다 / 세운, 넘겼다 / 넘긴,
//   이루어졌다 / 이루어진) passes when the stored text has the same beginning
//   followed by a syllable with the same initial consonant; for the past form
//   (a syllable ending in ㅆ, which nouns do not) the beginning may be one
//   syllable; for the ㄴ form it must be two, since nouns end in ㄴ too
//   (공간), unless the stored match is itself a past form (생긴 / 생겼다).
//   A new name or noun fails because no stem of it is stored. Character n-grams were the other choice; they
//   let a new word through whenever its pieces occur elsewhere in a long body.
const KO_ENDINGS = [
    // particles
    '은', '는', '이', '가', '을', '를', '의', '에', '에서', '에게', '께', '로', '으로', '와', '과', '도', '만', '까지', '부터', '처럼', '보다',
    '만큼', '에는', '에서는', '으로는', '로는', '와는', '과는', '로서', '으로서', '로써', '으로써', '이나', '나', '이라는', '라는', '이란', '란',
    '이라', '라', '이며', '며', '이고', '고', '이자', '자', '들', '마다', '조차', '뿐', '대로', '이든', '든',
    // copula and verb endings, fused forms included (한/된/했/됐 …)
    '다', '이다', '였다', '이었다', '었다', '았다', '였', '었', '았', '인', '일', '임', '이던', '던', '한', '할', '함', '해', '했', '하', '하고',
    '하며', '하여', '하는', '한다', '했다', '하였다', '하였', '했으며', '하였으며', '된', '될', '됨', '돼', '됐', '되', '되는', '된다', '됐다',
    '되었다', '되었', '되어', '되며', '됐으며', '되었으며', '으며', '였으며', '이었으며', '었으며', '는데', '은데', '지만', '으나', '어', '아',
    '여', '서', '어서', '아서', '여서', '면', '으면', '기', '기도', '음', '것', '것이다', '적',
];
const KO_SORTED = [...new Set(KO_ENDINGS)].sort((a, b) => b.length - a.length);
// With empty: also the empty stem, for a word made only of endings.
function koStems(word, depth = 3, empty = false) {
    const stems = new Set([word]);
    let frontier = [word];
    for (let i = 0; i < depth; i++) {
        const next = [];
        for (const w of frontier) for (const end of KO_SORTED) {
            if ((w.length > end.length || (empty && w === end)) && w.endsWith(end)) { const stem = w.slice(0, -end.length); if (!stems.has(stem)) { stems.add(stem); next.push(stem); } }
        }
        frontier = next;
    }
    return [...stems];
}
const EN_IGNORE = new Set(('a an the and or but nor of in on at to for from by with as into onto over under about after before between during '
    + 'while when where which who whom whose that this these those it its it\'s they them their theirs he him his she her hers we our us i '
    + 'is are was were be been being has have had do does did also not no than then there here so such both either neither each '
    + 'one ones other others same own very more most much many some any all only just even still yet though although because since '
    + 'until upon within without against through throughout among along across toward towards via per what how why whether if '
    + 'can could may might must shall should will would itself themselves himself herself').split(/\s+/));

const NUMBER = /\d+(?:[.,]\d+)*/g;
const QUOTED = /「([^」]+)」|『([^』]+)』|“([^”]+)”|"([^"]+)"|«([^»]+)»|《([^》]+)》/g;
const SPECIAL = /\{\{[^}]*\}\}|https?:\/\/[^\s)\]」>]+/g;
const FOREIGN_WORD = /[A-Za-zÀ-ÖØ-öø-ɏЀ-ӿ][A-Za-zÀ-ÖØ-öø-ɏЀ-ӿ'’-]*|[぀-ヿ㐀-鿿]+/g;
const KO_WORD = /(\d[\d,.]*)?([가-힣]+)/g;
// Words that say nothing on their own and appear when a sentence is split.
const KO_FUNCTION_WORDS = new Set(['이다', '하다', '되다', '했다', '한다', '된다', '였다', '이었다', '있다', '있었다', '그', '이', '그는', '이는',
    '그들은', '이를', '이에', '이것은', '그것은', '또', '또한', '및', '곧', '즉', '이후', '이때', '당시', '그런', '이런', '이러한', '그러한',
    '것이다', '것이었다', '것으로', '것을', '것은', '데', '수', '때', '때문이다', '때문에']);
const CHO = ch => Math.floor((ch.charCodeAt(0) - 0xac00) / 588);
const JONG = ch => (ch.charCodeAt(0) - 0xac00) % 28;
const JONG_SS = 20, JONG_N = 4;
// A fused verb ending: the stored text has `head` followed by a syllable with
// the same initial consonant as `syllable`.
// pastOnly: that stored syllable must be a past form (final ㅆ).
function fusedMatch(stored, head, syllable, pastOnly = false) {
    const cho = CHO(syllable);
    let at = stored.indexOf(head);
    while (at >= 0) {
        const next = stored[at + head.length];
        if (next && next >= '가' && next <= '힣' && CHO(next) === cho && (!pastOnly || JONG(next) === JONG_SS)) return true;
        at = stored.indexOf(head, at + 1);
    }
    return false;
}
function fusedVerb(stored, word) {
    for (let i = 1; i < word.length; i++) {
        const syllable = word[i], head = word.slice(0, i);
        if (JONG(syllable) === JONG_SS && fusedMatch(stored, head, syllable)) return true;
        if (JONG(syllable) === JONG_N && fusedMatch(stored, head, syllable, head.length < 2)) return true;
    }
    return false;
}

const squash = s => String(s || '').replace(/\s+/g, ' ').trim();
const numberKey = n => n.replace(/,(?=\d{3}\b)/g, '').replace(/[.,]$/, '');
// Irregular past forms a recut may switch between (was founded … / it came).
const EN_IRREGULAR = { came: 'come', held: 'hold', took: 'take', taken: 'take', made: 'make', found: 'find', arose: 'arise', arisen: 'arise',
    began: 'begin', begun: 'begin', became: 'become', led: 'lead', left: 'leave', fought: 'fight', won: 'win', lost: 'lose', went: 'go',
    gone: 'go', gave: 'give', given: 'give', wrote: 'write', written: 'write', brought: 'bring', built: 'build', saw: 'see', seen: 'see',
    spread: 'spread', sent: 'send', kept: 'keep', ran: 'run', stood: 'stand', drew: 'draw', drawn: 'draw', grew: 'grow', grown: 'grow',
    fell: 'fall', fallen: 'fall', rose: 'rise', risen: 'rise', broke: 'break', broken: 'break', chose: 'choose', chosen: 'choose',
    told: 'tell', said: 'say', meant: 'mean', paid: 'pay', laid: 'lay', lay: 'lie', bore: 'bear', borne: 'bear', struck: 'strike',
    sought: 'seek', taught: 'teach', thought: 'think', caught: 'catch', bought: 'buy', sold: 'sell', felt: 'feel', met: 'meet', got: 'get' };
function enStem(word) {
    let w = word.toLowerCase().replace(/[-'’]+$/, '').replace(/['’]s$/, '');
    // The base of an irregular form as is; otherwise drop a plain suffix.
    // A final e goes either way, so come / comes / coming meet at "com".
    const base = EN_IRREGULAR[w] || w.replace(/ies$/, 'y').replace(/(?:ing|ed|es|s|d)$/, '') || w;
    return base.length > 3 ? base.replace(/e$/, '') : base;
}

function recutProblems(storedText, newText, lang) {
    const stored = squash(storedText);
    const next = squash(newText);
    const problems = new Set();
    // Verbatim spans first, then their content is checked as words too.
    for (const m of next.matchAll(SPECIAL)) if (!stored.includes(m[0])) problems.add(m[0]);
    for (const m of next.matchAll(QUOTED)) {
        // A full stop or comma inside the closing quote is punctuation, not the name.
        const inner = squash(m.slice(1).find(Boolean)).replace(/[.,;:!]+$/, '');
        if (!stored.includes(inner)) problems.add(m[0]);
    }
    const storedNumbers = new Set([...stored.matchAll(NUMBER)].map(m => numberKey(m[0])));
    for (const m of next.matchAll(NUMBER)) if (!storedNumbers.has(numberKey(m[0]))) problems.add(m[0]);
    const storedWords = [...stored.matchAll(FOREIGN_WORD)].map(m => m[0].toLowerCase().replace(/[-'’]+$/, ''));
    const storedSet = new Set(storedWords), storedStems = new Set(storedWords.map(enStem));
    for (const m of next.matchAll(FOREIGN_WORD)) {
        const word = m[0].toLowerCase().replace(/[-'’]+$/, '');
        if (!word || storedSet.has(word)) continue;
        if (lang === 'en' && EN_IGNORE.has(word.replace(/['’]s$/, ''))) continue;
        if (/^[a-zà-ɏ'’-]+$/.test(word) && storedStems.has(enStem(word))) continue;
        problems.add(m[0]);
    }
    if (lang === 'ko') {
        const startsWord = syllable => new RegExp(`(^|[\\s(「『“"'‘·])${syllable}`).test(stored);
        for (const m of next.matchAll(KO_WORD)) {
            const [, number, word] = m;
            if (KO_FUNCTION_WORDS.has(word)) continue;
            // Glued to a checked token before it (CIA를, 』을, 「…」라는).
            const before = next[m.index - 1];
            if (!number && before && !/[\s가-힣]/.test(before) && koStems(word, 3, true).includes('')) continue;
            // A counter after a number (1987년, 300명) is checked with its number.
            const ok = number
                ? koStems(word).some(stem => stored.includes(number + stem))
                : koStems(word).some(stem => (stem.length > 1 ? stored.includes(stem) : stem && startsWord(stem))) || fusedVerb(stored, word);
            if (!ok) problems.add((number || '') + word);
        }
    }
    return [...problems];
}

// Per language for a term: stored {blurb, definition, body} pairs against the
// new {blurb, definition}. Returns {ko: [...], en: [...]}.
function termRecutProblems(stored, next) {
    const text = (value, lang) => (value && typeof value === 'object' ? value[lang] : value) || '';
    const out = {};
    for (const lang of ['ko', 'en']) {
        const before = ['blurb', 'definition', 'body'].map(k => text(stored && stored[k], lang)).join('\n');
        const after = ['blurb', 'definition'].map(k => text(next && next[k], lang)).join('\n');
        out[lang] = recutProblems(before, after, lang);
    }
    return out;
}

module.exports = { recutProblems, termRecutProblems, koStems };
