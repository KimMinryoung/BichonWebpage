const { pageLinkOptions } = require('./page-person-links');
const { searchableAliases } = require('./link-expressions');
const { renderMarkdown } = require('../../utils/markdown');
const { loadCommuLingoTerms } = require('./terms-store');
const { findUrl } = require('../../utils/url-in-text');
const { relatedDocsFor, docExcerptsFor, presentSitePathSource, isSitePathSource } = require('./docs-refs');
const { renderAppView } = require('../../utils/render-app-view');
const { getReportsForTerm } = require('../../services/report-mentions');
const { loadTermCategories, termCategoriesRef, termCategoriesWithCounts, termRegionsWithCounts, termCategoryLabel, termRegionLabel } = require('./term-categories');
const { getLinkIndexes, createLinker } = require('./linkify');
const { createPersonPageResolver, pagePeriod } = require('./person-page-links');
const { genealogyLinksForEntry } = require('./genealogy-links');
const { localize } = require('./localize');
const { expandIndicators, indicatorsRef } = require('./indicators');
const { composeTermText } = require('./term-blurb');
const { presentWork, workKindsWithCounts } = require('./term-works');
const { presentMedia } = require('./media');

function presentTerm(raw, lang) {
    // {{indicator:…}} tokens become the figure in force (indicators.js).
    const blurb = expandIndicators(localize(raw.blurb, lang), lang);
    const definition = expandIndicators(localize(raw.definition, lang), lang);
    return {
        ...raw,
        aliasSearchText: aliasSearchText(raw),
        // Blank for an entry whose category has not been set yet; the card
        // simply omits the pill rather than showing 'Uncategorized'.
        categoryLabel: raw.category ? termCategoryLabel(raw.category, lang) : '',
        regionLabel: raw.region ? termRegionLabel(raw.region, lang) : '',
        term: localize(raw.term, lang),
        termOther: lang === 'en' ? localize(raw.term, 'ko') : localize(raw.term, 'en'),
        period: localize(raw.period, lang),
        // The one-sentence definition (migration 390) and the summary after
        // it; description is the two joined, for search and anything that
        // wants the whole text.
        blurb,
        definition,
        description: composeTermText(blurb, definition),
        body: expandIndicators(localize(raw.body, lang), lang),
        people: (raw.people || []).map(person => ({ ...person, name: localize(person.name, lang) })),
        // The paired event is a whole panel of its own on this page.
        events: (raw.events || [])
            .filter(event => !(raw.sameSubjectEvent && event.id === raw.sameSubjectEvent.id))
            .map(event => ({ ...event, title: localize(event.title, lang) })),
        related: (raw.related || []).map(entry => ({ id: entry.id, term: localize(entry.term, lang) })),
        parent: raw.parent ? { id: raw.parent.id, term: localize(raw.parent.term, lang) } : null,
        sameSubjectEvent: raw.sameSubjectEvent
            ? { id: raw.sameSubjectEvent.id, title: localize(raw.sameSubjectEvent.title, lang) }
            : null,
        children: (raw.children || []).map(entry => ({
            id: entry.id,
            term: localize(entry.term, lang),
            period: localize(entry.period, lang),
        })),
        work: presentWork(raw.work, lang),
        media: (raw.media || []).map(row => presentMedia(row, lang)),
    };
}

// Both languages' aliases feed the server search index: readers look terms
// up by the spelling they already know ('쿨락', 'prodrazverstka', 'kolkhozy'),
// which is exactly what the alias lists hold.
function aliasSearchText(raw) {
    const aliases = searchableAliases(raw, raw.aliases);
    return [...(aliases.ko || []), ...(aliases.en || [])].join(' ');
}

// ── Sources ────────────────────────────────────────────────────────────

// Sources are stored as one string per citation, in three shapes:
//   'https://host/path — note'
//   'Publisher, "Title" (https://host/path) — note'
//   'plain text with no URL'
// The old view only linked the first shape and printed the rest verbatim, URL
// and all, under the label 'reference 1'. Pull each apart instead so the list
// says where the claim comes from.
const SOURCE_HOST_LABELS = {
    'en.wikipedia.org': { ko: '위키백과 (영문)', en: 'Wikipedia (EN)' },
    'ru.wikipedia.org': { ko: '위키백과 (러시아어)', en: 'Wikipedia (RU)' },
    'ko.wikipedia.org': { ko: '위키백과 (한국어)', en: 'Wikipedia (KO)' },
    'marxists.org': { ko: '마르크스주의 인터넷 아카이브', en: 'Marxists Internet Archive' },
    'www.marxists.org': { ko: '마르크스주의 인터넷 아카이브', en: 'Marxists Internet Archive' },
    'cyber-lenin.com': { ko: '사이버 레닌', en: 'Cyber-Lenin' },
};

function presentSource(raw, lang) {
    const text = String(raw || '').trim();
    if (isSitePathSource(text)) return presentSitePathSource(text, lang);
    const match = findUrl(text);
    const url = match ? match.url : '';
    const head = (match ? text.slice(0, match.index) : text).replace(/[\s(]+$/, '').trim();
    const note = (match ? text.slice(match.index + url.length) : '')
        .replace(/^[).,;:\s]*[—–-]?\s*/, '').trim();
    let host = '';
    if (url) {
        try { host = new URL(url).hostname; } catch (e) { host = ''; }
    }
    const known = SOURCE_HOST_LABELS[host];
    const fallback = known ? known[lang === 'en' ? 'en' : 'ko'] : host.replace(/^www\./, '');
    return {
        url,
        label: head || fallback || (lang === 'en' ? 'Reference' : '참고 자료'),
        note,
        internal: /(^|\.)cyber-lenin\.com$/.test(host),
    };
}

// Report hrefs arrive relative ('/reports/research/x#mention-term-y') and
// self-citations absolute, so both need a base to compare paths.
function urlPath(url) {
    try {
        return new URL(url, 'https://cyber-lenin.com').pathname.replace(/\/$/, '');
    } catch (e) {
        return '';
    }
}

// Self-citations that the related-reports or reference-documents panel already
// lists are dropped: the same page should not appear twice on one page, once as
// a link and once as its own evidence.
function presentSources(raw, lang, relatedReports, relatedDocs) {
    const shown = new Set((relatedReports || []).map(report => urlPath(report.href || '')));
    (relatedDocs || []).forEach(doc => shown.add(`/commulingo/docs/${doc.id}`));
    return (raw || [])
        .map(source => presentSource(source, lang))
        .filter(source => !(source.internal && source.url && shown.has(urlPath(source.url))));
}

// ── List ordering and grouping ─────────────────────────────────────────

const HANGUL_INITIALS = ['ㄱ', 'ㄲ', 'ㄴ', 'ㄷ', 'ㄸ', 'ㄹ', 'ㅁ', 'ㅂ', 'ㅃ', 'ㅅ',
    'ㅆ', 'ㅇ', 'ㅈ', 'ㅉ', 'ㅊ', 'ㅋ', 'ㅌ', 'ㅍ', 'ㅎ'];
// Korean dictionaries file the doubled consonants under the plain one.
const INITIAL_GROUP = { 'ㄲ': 'ㄱ', 'ㄸ': 'ㄷ', 'ㅃ': 'ㅂ', 'ㅆ': 'ㅅ', 'ㅉ': 'ㅈ' };

// Opening quotes and brackets (‘두 흐름’ 이론, 《종》, 「…」) are not a term's
// first letter: the index files and sorts it under the word it starts with.
const LEADING_MARKS = /^[\s\p{P}\p{S}]+/u;
function indexLabel(label) {
    const text = String(label || '').trim();
    return text.replace(LEADING_MARKS, '') || text;
}

// Index-bar key for a display term: Hangul initial consonant, Latin letter
// (accents folded, so É files under E), or '#' for anything else (digits, as
// in '1987년 체제', and other scripts).
function initialKey(label) {
    const ch = indexLabel(label).charAt(0);
    if (!ch) return '#';
    const code = ch.charCodeAt(0);
    if (code >= 0xac00 && code <= 0xd7a3) {
        const initial = HANGUL_INITIALS[Math.floor((code - 0xac00) / 588)];
        return INITIAL_GROUP[initial] || initial;
    }
    const base = ch.normalize('NFD').charAt(0);
    if (/[a-zA-Z]/.test(base)) return base.toUpperCase();
    return '#';
}

function decadeKey(startYear) {
    if (!Number.isInteger(startYear)) return null;
    return Math.floor(startYear / 10) * 10;
}

// Groups the sorted list into the sections the index bar jumps to: initial
// letters when sorted by name, decades when sorted chronologically. Ids are
// positional so Hangul never has to survive a round trip through an anchor.
// A key the collation scatters (digits sort first, Cyrillic after Z) still gets
// one group, at its first position, so the index bar never repeats a label.
function groupTerms(terms, sort, lang) {
    const en = lang === 'en';
    const groups = [];
    const byKey = new Map();
    terms.forEach(term => {
        let key;
        let label;
        if (sort === 'chrono') {
            const decade = decadeKey(term.startYear);
            key = decade === null ? 'undated' : String(decade);
            label = decade === null
                ? (en ? 'Undated' : '연대 미상')
                : (en ? decade + 's' : decade + '년대');
        } else {
            key = initialKey(term.term);
            label = key;
        }
        let group = byKey.get(key);
        if (!group) {
            group = { key, label, id: 'commu-term-group-' + groups.length, terms: [] };
            byKey.set(key, group);
            groups.push(group);
        }
        group.terms.push(term);
    });
    // By name the list opens on ㄱ (or A): the '#' group (digits, as in
    // '1·21 사태', and other scripts) collates first but goes last, so the
    // first screen is not a hundred and sixty dated incidents.
    if (sort !== 'chrono' && groups.length > 1) {
        const at = groups.findIndex(group => group.key === '#');
        if (at >= 0) groups.push(groups.splice(at, 1)[0]);
    }
    return groups;
}

function sortTerms(terms, sort, lang) {
    const locale = lang === 'en' ? 'en' : 'ko';
    const byName = (a, b) => indexLabel(a.term).localeCompare(indexLabel(b.term), locale);
    if (sort !== 'chrono') return terms.slice().sort(byName);
    return terms.slice().sort((a, b) => {
        const aYear = Number.isInteger(a.startYear) ? a.startYear : Infinity;
        const bYear = Number.isInteger(b.startYear) ? b.startYear : Infinity;
        if (aYear !== bYear) return aYear - bYear;
        return byName(a, b);
    });
}

// Presented, sorted, grouped list data and the rendered per-group card
// fragments are pure functions of (terms ref, lang, sort); both are memoized
// against the terms-store reference, so they rebuild only when the glossary
// actually changes. The listing ships as a light shell (toolbar, search,
// chips, jump index, group headings + the first group's cards); the other
// groups' cards are fetched from /commulingo/terms/cards as the reader
// scrolls. Search uses a separate paginated endpoint.
const termListMemo = new WeakMap(); // termsRaw -> Map(`${lang}:${sort}` -> { terms, groups, categories })
const termCardsMemo = new WeakMap(); // termsRaw -> Map(`${lang}:${sort}:${groupId}` -> html)

async function termListData(lang, sort) {
    const raw = await loadCommuLingoTerms();
    await loadTermCategories();
    let byKey = termListMemo.get(raw);
    if (!byKey) {
        byKey = new Map();
        termListMemo.set(raw, byKey);
    }
    const key = `${lang === 'en' ? 'en' : 'ko'}:${sort}`;
    let data = byKey.get(key);
    // The memo is keyed on the terms object, but the category labels rendered
    // into it come from their own registry: a relabelled category must not wait
    // for the next terms refresh to appear.
    const categoriesRef = termCategoriesRef();
    const figuresRef = indicatorsRef();
    if (data && (data.categoriesRef !== categoriesRef || data.figuresRef !== figuresRef)) data = undefined;
    if (!data) {
        const terms = sortTerms(raw.map(term => presentTerm(term, lang)), sort, lang);
        data = {
            raw,
            terms,
            groups: groupTerms(terms, sort, lang),
            categories: termCategoriesWithCounts(terms, lang),
            regions: termRegionsWithCounts(terms, lang),
            workKinds: workKindsWithCounts(terms, lang),
            categoriesRef,
            figuresRef,
        };
        byKey.set(key, data);
    }
    return data;
}

async function termGroupCardsHtml(req, lang, sort, groupId) {
    const data = await termListData(lang, sort);
    const group = data.groups.find(item => item.id === groupId);
    if (!group) return null;
    // Keyed on the list data rather than the raw terms: the rendered cards
    // carry category labels, and termListData builds a fresh object whenever
    // either the terms or the category registry changes.
    let byKey = termCardsMemo.get(data);
    if (!byKey) {
        byKey = new Map();
        termCardsMemo.set(data, byKey);
    }
    const key = `${lang === 'en' ? 'en' : 'ko'}:${sort}:${groupId}`;
    let html = byKey.get(key);
    if (!html) {
        html = await renderAppView(req, 'partials/commulingo-term-cards', { terms: group.terms });
        byKey.set(key, html);
    }
    return html;
}

// Pure half of the term panel (presented term + linkified blurb/definition/body):
// a function of the terms snapshot, the category registry, and the link
// indexes, so it renders once per data refresh per language — mirroring
// personBodyMemo in commulingo.js. relatedReports/relatedDocs/genealogies
// refresh on their own cadences and stay per-request.
const termPanelMemo = new WeakMap(); // indexes -> { termsRef, categoriesRef, byId: Map }

// Everything the glossary half of a page needs. Exported so the events route
// can render this panel beside its own when the two entries are the same
// subject. Returns null when the id is unknown.
async function buildTermPanel(termId, lang) {
    const allTerms = await loadCommuLingoTerms();
    await loadTermCategories();
    const indexes = await getLinkIndexes(lang);
    let memo = termPanelMemo.get(indexes);
    if (!memo || memo.termsRef !== allTerms || memo.categoriesRef !== termCategoriesRef() || memo.figuresRef !== indicatorsRef()) {
        memo = { termsRef: allTerms, categoriesRef: termCategoriesRef(), figuresRef: indicatorsRef(), byId: new Map() };
        termPanelMemo.set(indexes, memo);
    }
    let pure = memo.byId.get(termId);
    if (!pure) {
        const raw = allTerms.find(item => item.id === termId);
        if (!raw) return null; // unknown ids stay uncached — crawler noise must not grow the map
        const term = presentTerm(raw, lang);
        // One linker across blurb, definition and body, in reading order: the first mention of an entry
        // links, later ones stay plain. The entry itself is excluded, and so is the
        // history event that is the same subject — the event panel is the other half
        // of this page, so linking its title would point at the tab the reader is
        // already on.
        const link = createLinker(indexes, {
            surface: 'term',
            exclude: { term: term.id, event: term.sameSubjectEvent ? term.sameSubjectEvent.id : '' },
            ...pageLinkOptions(raw, lang),
            personPage: createPersonPageResolver({
                period: pagePeriod(raw.startYear, raw.endYear ?? (raw.startYear === null ? null : 9999)),
                related: (raw.people || []).map(person => person.id),
            }),
        });
        // The blurb goes through the linker first so a name it mentions links
        // there and stays plain further down.
        const blurbHtml = term.blurb ? link.plain(term.blurb) : '';
        pure = {
            term,
            blurbHtml,
            definitionHtml: link.plain(term.definition),
            bodyHtml: term.body ? link.html(renderMarkdown(term.body)) : '',
            // The plot of a work, stretch by stretch, linked after the body it
            // follows on the page; the page keeps every stretch folded.
            plotHtml: term.work ? term.work.plot.map(entry => entry.paragraphs.map(text => link.plain(text))) : [],
        };
        memo.byId.set(termId, pure);
    }
    const { term, blurbHtml, definitionHtml, bodyHtml, plotHtml } = pure;
    // Public research reports that mention this term. Failure only costs the
    // section, never the page.
    let relatedReports = [];
    try {
        relatedReports = await getReportsForTerm(termId, lang);
    } catch (e) {
        console.error('commulingo term related reports:', e);
    }
    // The documents come first: the 계보도 section reaches charts through them
    // as well as through the entry's own nodes.
    const relatedDocs = relatedDocsFor('terms', termId, lang);
    return {
        term,
        blurbHtml,
        definitionHtml,
        bodyHtml,
        plotHtml,
        sources: presentSources(term.sources, lang, relatedReports, relatedDocs),
        relatedReports,
        relatedDocs,
        excerpts: docExcerptsFor('terms', termId, lang),
        genealogies: genealogyLinksForEntry('term', termId, relatedDocs, lang),
    };
}


module.exports = { termListData, termGroupCardsHtml, buildTermPanel };
