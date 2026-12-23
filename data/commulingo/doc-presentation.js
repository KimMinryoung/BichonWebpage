const { searchableAliases } = require('./link-expressions');
const { getLinkIndexes } = require('./linkify');
const { prepareDocPersonLinks, renderDocPersonLinks, docRelatedPeople } = require('./doc-person-links');
const { localize } = require('./localize');
const { docKindId } = require('./doc-kinds');

// Dictionary links inside a document body, memoized. A full text is far too big
// to run the passes over per request (the Yezhov biography is 1.4MB), so the
// result is cached against the content object the store hands back — a new
// object exactly when the fragment's mtime changes — and then against the link
// index set, which is itself a fresh reference on every dictionary refresh.
// Paginated documents cache per page, so only what is actually read is linked.
const linkedMemo = new WeakMap(); // content entry -> { [lang]: { indexes, byKey: Map } }
// How often a linked page came from the memo, and how many pages had to be
// linked (a paged miss links every page before it too). Per process, since
// start; the admin dashboard shows them (R8).
const linkStats = { hits: 0, misses: 0, pagesLinked: 0, since: new Date().toISOString() };

// Dictionary links inside a reference document open in a new tab. These are
// long-form reads — following a name mid-paragraph should not cost the reader
// their place and scroll position in a 60,000-character document. Only entity
// links are rewritten: the table of contents, the pager and the back link are
// navigation within the read and stay in the tab. The attribute order varies
// (the linker emits class before href, the topbar emits href alone), so this
// matches the whole opening tag rather than a fixed prefix.
const ENTITY_LINK_RE =
    /<a\b([^>]*\bhref="\/commulingo\/(?:people|terms|events|docs)\/[^"]*"[^>]*)>/g;

function openEntityLinksInNewTab(html) {
    return html.replace(ENTITY_LINK_RE, (match, attrs) =>
        /\btarget=/.test(attrs) ? match : `<a${attrs} target="_blank" rel="noopener">`);
}

// The reader's link vocabulary (commulingo-doc.css) keys on the classes
// linkify.js emits, so an entity link the fragment writes by hand carried no
// class, missed the rule and fell through to the global green `a` colour —
// unreadable on the dark canvas, and a second link look inside one document.
// Stamp the kind's class on any classless entity link so a name linked by hand
// and the same name linked automatically are indistinguishable. Anything that
// already carries a class (the linker's own output, the footnote markers, the
// back links) is left alone.
const ENTITY_KIND_CLASS = {
    people: 'commu-person-link',
    terms: 'commu-term-link',
    events: 'commu-event-link',
    docs: 'commu-doc-link',
    book: 'commu-book-link',
};

const BARE_ENTITY_LINK_RE =
    /<a\b((?![^>]*\bclass=)[^>]*\bhref="\/commulingo\/(people|terms|events|docs|book)\/[^"]*"[^>]*)>/g;

function classifyEntityLinks(html) {
    return html.replace(BARE_ENTITY_LINK_RE, (match, attrs, kind) =>
        `<a class="${ENTITY_KIND_CLASS[kind]}"${attrs}>`);
}

async function linkDocHtml(content, raw, lang, key, html) {
    if (!html) return html;
    const indexes = await getLinkIndexes(lang);
    // One entry per language: the two languages have their own index objects,
    // and a shared entry was thrown away whenever a reader of the other came.
    let byLang = linkedMemo.get(content);
    if (!byLang) linkedMemo.set(content, byLang = {});
    let entry = byLang[lang];
    if (!entry || entry.indexes !== indexes) entry = byLang[lang] = { indexes, byKey: new Map() };
    const memoKey = lang + '\0' + key;
    let out = entry.byKey.get(memoKey);
    if (out === undefined) linkStats.misses += 1; else linkStats.hits += 1;
    // A paged document links each entry once in the whole document, so a page
    // depends on the pages before it: render forward from the last page done,
    // in order, up to the one asked for (page 1 costs one page, not the book).
    if (out === undefined && content.paged && /^p\d+$/.test(key)) {
        const target = Number(key.slice(1));
        const relatedPeople = await docRelatedPeople(raw);
        const paging = entry.paging?.[lang] || ((entry.paging ||= {})[lang] = { state: { seen: new Set(), introduced: new Set() }, done: 0 });
        // The document-wide part of the person linking is built once for all
        // its pages; per page it was most of a page's cost (undefined: each
        // page prepares its own, as when there is no whole text to check against).
        paging.prepared ||= { value: content.html ? prepareDocPersonLinks(raw, indexes, content.html) : undefined };
        const last = Math.min(target, content.paged.pages.length);
        for (let step = 0; paging.done < last; step += 1) {
            // Other requests run between pages. A page is read, counted and
            // stored without an await in between, so a concurrent request for
            // the same document continues the same walk.
            if (step > 0) {
                await new Promise(resolve => setImmediate(resolve));
                if (paging.done >= last) break;
            }
            const page = content.paged.pages[paging.done];
            paging.done += 1;
            linkStats.pagesLinked += 1;
            entry.byKey.set(lang + '\0p' + paging.done, classifyEntityLinks(openEntityLinksInNewTab(renderDocPersonLinks(page.html, raw, indexes,
                { sourceHtml: content.html || page.html, relatedPeople, state: paging.state, prepared: paging.prepared.value }).html)));
        }
        out = entry.byKey.get(memoKey);
        if (out !== undefined) return out;
    }
    if (out === undefined) {
        // One first-mention set per document: the first mention of an entry
        // links and later ones, in any section, stay plain. A document never links to itself, and skips
        // the strings its manifest entry declares in `noAutoLink` — words whose
        // dictionary sense is right elsewhere but wrong in this document's
        // context (임시정부 in a French text is not the Russian one). Editing
        // noAutoLink is data-only: the manifest mtime refreshes the doc list,
        // which refreshes the link indexes, which invalidates this memo.
        linkStats.pagesLinked += 1;
        out = classifyEntityLinks(openEntityLinksInNewTab(renderDocPersonLinks(html, raw, indexes,
            { sourceHtml: content.html || html, relatedPeople: await docRelatedPeople(raw) }).html));
        entry.byKey.set(memoKey, out);
    }
    return out;
}

// Group the flat heading list into parts (h1) with their chapters (h2).
// Chapters appearing before any part heading get a titleless leading group.
function nestToc(flat) {
    const parts = [];
    let current = null;
    (flat || []).forEach(item => {
        if (item.level === 1) {
            current = { id: item.id, text: item.text, chapters: [] };
            parts.push(current);
        } else {
            if (!current) {
                current = { id: null, text: '', chapters: [] };
                parts.push(current);
            }
            current.chapters.push(item);
        }
    });
    return parts;
}

// The manifest owns what belongs to the document (title, source, aliases) and
// the dictionaries own their own headwords, so the topbar labels come from
// resolveDocRefs rather than from anything written here.
// Haystacks for the list search, mirroring the glossary's: the reader looks a
// document up by whichever title they know it under, so both languages' titles
// and the manifest's aliases go in alongside what the card shows. The title
// haystack is indexed separately so the shared search can rank
// a title hit above a card that only mentions the words in its description.
function docTitleText(raw) {
    const aliases = searchableAliases(raw, raw.aliases);
    return [
        localize(raw.title, 'ko'),
        localize(raw.title, 'en'),
        ...(aliases.ko || []),
        ...(aliases.en || []),
    ].filter(Boolean).join(' ');
}

function docSearchText(raw, lang) {
    return [
        docTitleText(raw),
        localize(raw.kind, lang),
        localize(raw.summary, lang),
        localize(raw.description, lang),
    ].filter(Boolean).join(' ');
}

function presentDoc(raw, lang, resolveDocRefs) {
    return {
        ...raw,
        title: localize(raw.title, lang),
        description: localize(raw.description, lang),
        summary: localize(raw.summary, lang) || '',
        kind: localize(raw.kind, lang),
        searchText: docSearchText(raw, lang),
        searchTitleText: docTitleText(raw),
        ...resolveDocRefs(raw),
    };
}

// The list page is filtered by the manifest's `kind` (chips, real links so the
// page works without script) and cut into pages (list-pagination.js). A kind's
// id comes from the kinds table (doc-kinds.js); a label outside it keeps the
// slug the page always derived, under its own chip, until the entry is fixed.
function kindId(raw) {
    return docKindId(raw.kind);
}

function kindFacets(docs, lang) {
    const facets = new Map();
    docs.forEach(doc => {
        const id = doc.kindId;
        const facet = facets.get(id) || { id, label: localize(doc.kind, lang), count: 0 };
        facet.count++;
        facets.set(id, facet);
    });
    return [...facets.values()].sort((a, b) => b.count - a.count || a.label.localeCompare(b.label));
}

// The presented list and its facets are a pure function of the manifest, the
// language, and the ref resolver (itself memoized per dictionary generation),
// so they render once per data refresh per language. Pagination reads the
// shared records without mutating them.
const docListMemo = new WeakMap(); // manifest docs -> Map(lang -> { resolverRef, docs, facets })

function presentedDocList(manifest, lang, resolveDocRefs) {
    let byLang = docListMemo.get(manifest);
    if (!byLang) {
        byLang = new Map();
        docListMemo.set(manifest, byLang);
    }
    let entry = byLang.get(lang);
    if (!entry || entry.resolverRef !== resolveDocRefs) {
        const docs = manifest.map(doc => ({
            ...presentDoc(doc, lang, resolveDocRefs),
            kindId: kindId(doc),
        }));
        entry = { resolverRef: resolveDocRefs, docs, facets: kindFacets(docs, lang) };
        byLang.set(lang, entry);
    }
    return entry;
}


module.exports = { linkStats, linkDocHtml, nestToc, presentDoc, presentedDocList };
