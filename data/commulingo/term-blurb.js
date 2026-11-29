// A term's one-sentence definition (migration 390), kept apart from the rest
// of the definition: `blurb` says what the thing is, `definition` holds the
// summary that follows it. The two do not overlap, so the whole description is
// blurb + ' ' + definition, and composeTermText / termDescription are the one
// place that joins them; every reader that scans or quotes "the description"
// goes through them. While a term has no blurb both return the definition
// alone, exactly as before the column existed.
//
// The checks are the history events' (event-blurb.js blurbProblem: one line,
// one sentence, a statement, at most 100 ko / 220 en characters); only the
// writing guide differs, since a term blurb need not end in a noun.
const { blurbProblem, BLURB_MAX } = require('./event-blurb');

const TERM_BLURB_GUIDE = 'blurb {ko, en}: the one-sentence definition shown in bold at the top of the term page, in link previews, '
    + 'on the term list cards and as the page description. It says what the thing is; the definition field holds only the summary '
    + 'that follows it (the page shows blurb, then definition, and never repeats the sentence). Any sentence form '
    + '(…이다. is fine; English likewise). At most 100 (ko) / 220 (en) characters, one line, one sentence, no question.';

function composeTermText(blurb, definition) {
    return [blurb, definition].map(part => String(part || '').trim()).filter(Boolean).join(' ');
}

// The whole description of a stored term ({ko, en} pairs, as terms-store
// serves them) per language.
function termDescription(term) {
    const pair = (value, lang) => (value && typeof value === 'object' ? value[lang] : value) || '';
    return {
        ko: composeTermText(pair(term && term.blurb, 'ko'), pair(term && term.definition, 'ko')),
        en: composeTermText(pair(term && term.blurb, 'en'), pair(term && term.definition, 'en')),
    };
}

module.exports = { TERM_BLURB_GUIDE, BLURB_MAX, blurbProblem, composeTermText, termDescription };
