// A page's own name→person choices (migration 379): `person_links` on an
// event, term or person row, [{lang, text, personId, reason}]. A bare name two
// cards share (알렉세이 이사예프) links on a page only when its related people
// settle it; where they do not, the page names its bearer. The stores keep the
// well-formed entries without the reason (that stays in the row for whoever
// edits it); the page's linker reads them as `pagePeople` (linkify.js).
function personLinksOf(value) {
    if (!Array.isArray(value)) return [];
    return value.filter(link => link && ['ko', 'en'].includes(link.lang)
        && typeof link.text === 'string' && link.text.trim().length >= 2
        && typeof link.personId === 'string' && /^[a-z0-9-]+$/.test(link.personId))
        .map(link => ({ lang: link.lang, text: link.text.trim(), personId: link.personId }));
}

// The entries for one screen language, as the linker takes them.
function pagePeopleFor(personLinks, lang) {
    return (personLinks || []).filter(link => link.lang === lang);
}

// A page's own word→term choices (migrations 366 and 392): `term_links` on an
// event, term or person row, [{lang, text, termId, reason}]. A word that is no
// proper name (분트, 백군) stays search-only in the corpus and links only on
// the pages that say which entry it means; the linker reads them as
// `pageTerms`.
function termLinksOf(value) {
    if (!Array.isArray(value)) return [];
    return value.filter(link => link && ['ko', 'en'].includes(link.lang)
        && typeof link.text === 'string' && link.text.trim().length >= 2
        && typeof link.termId === 'string' && /^[a-z0-9-]+$/.test(link.termId))
        .map(link => ({ lang: link.lang, text: link.text.trim(), termId: link.termId }));
}

// A page's own name→event choices (migration 394): `event_links` on an
// event, term or person row, [{lang, text, eventId, reason}]. A name several
// events share (2월 혁명) links on a page to the event that page means; the
// linker reads them as `pageEvents`.
function eventLinksOf(value) {
    if (!Array.isArray(value)) return [];
    return value.filter(link => link && ['ko', 'en'].includes(link.lang)
        && typeof link.text === 'string' && link.text.trim().length >= 2
        && typeof link.eventId === 'string' && /^[a-z0-9-]+$/.test(link.eventId))
        .map(link => ({ lang: link.lang, text: link.text.trim(), eventId: link.eventId }));
}

function pageTermsFor(termLinks, lang) {
    return (termLinks || []).filter(link => link.lang === lang);
}

// Every reading unit takes its own link exceptions the same way: the linker
// options for a record that carries noAutoLink, personLinks, termLinks and eventLinks
// (event, term, person, course). A reference document's personLinks is its
// own cast policy (doc-person-links.js), so a document gives only the other
// three; its termLinks and eventLinks rows carry no lang (a document has one
// language).
function pageLinkOptions(record, lang) {
    const own = record || {};
    return {
        blockStrings: Array.isArray(own.noAutoLink) ? own.noAutoLink : [],
        pagePeople: Array.isArray(own.personLinks) ? pagePeopleFor(own.personLinks, lang) : [],
        pageTerms: (Array.isArray(own.termLinks) ? own.termLinks : []).filter(link => link && (!link.lang || link.lang === lang)),
        pageEvents: (Array.isArray(own.eventLinks) ? own.eventLinks : []).filter(link => link && (!link.lang || link.lang === lang)),
    };
}

// Shape check for a list stored outside the registry tables (a course's
// personLinks/termLinks/eventLinks, a document's termLinks/eventLinks).
// idField is termId, eventId or personId; withLang false for a document.
function assertPageLinks(list, field, idField, { withLang = true } = {}) {
    const fail = message => { const err = new Error(`${field}: ${message}`); err.status = 400; throw err; };
    if (!Array.isArray(list)) fail('array required');
    const keys = new Set([...(withLang ? ['lang'] : []), 'text', idField, 'reason']);
    const seen = new Set();
    list.forEach((link, i) => {
        if (!link || typeof link !== 'object' || Array.isArray(link)) fail(`[${i}] must be an object`);
        const extra = Object.keys(link).filter(key => !keys.has(key));
        if (extra.length) fail(`[${i}] has unknown fields ${extra.join(', ')}`);
        if (withLang && !['ko', 'en'].includes(link.lang)) fail(`[${i}].lang must be ko or en`);
        if (typeof link.text !== 'string' || link.text.trim().length < 2 || link.text !== link.text.trim()) fail(`[${i}].text must be a trimmed string of two or more characters`);
        if (typeof link[idField] !== 'string' || !/^[a-z0-9-]+$/.test(link[idField])) fail(`[${i}].${idField} must be an id`);
        if (typeof link.reason !== 'string' || !link.reason.trim()) fail(`[${i}].reason is required`);
        const key = `${withLang ? link.lang : ''}:${link.text}`;
        if (seen.has(key)) fail(`[${i}]: "${link.text}" is listed twice`);
        seen.add(key);
    });
}

module.exports = { personLinksOf, pagePeopleFor, termLinksOf, eventLinksOf, pageTermsFor, pageLinkOptions, assertPageLinks };
