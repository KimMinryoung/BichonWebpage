const { loadLinkReviews } = require('./link-reviews-store');
const nameContext = require('../../public/js/commulingo-name-context');
// The one linking policy for every CommuLingo surface: the person, glossary,
// and history dictionaries, learning content, person cards, and research
// reports.
//
// Each surface used to carry its own pipeline. The person page linked
// documents, people, and terms; the glossary and history pages linked documents
// and terms only; learning content linked four kinds in a fourth order; reports
// linked events, terms, topics, and people and no documents at all. A reader met
// a different rule on every page, and adding an entry meant remembering four
// separate wirings — the Winter War entry went live linked from exactly one of
// them.
//
// What now holds everywhere:
//   * Passes retain KIND_ORDER for compatibility. This is not a semantic or
//     string-length ranking: expression policy and person context gate matches.
//     Later passes skip anchor contents, preserving explicit links.
//   * The first mention of an entry links and later ones stay plain, per linker.
//     One linker covers one reading unit: a person page's bio and all its
//     sections, a term's blurb, definition and body, an event's summary and timeline,
//     one lesson passage, one card, one report.
//   * Korean refuses a match glued to a preceding word character (no \b), the
//     guard the per-kind indexes were already built around.
//   * A page never links to itself, and never to the other half of a
//     same-subject pair it is already showing (exclude).
//   * Text inside <a>, <code>, <pre>, <script>, <style> is never touched.
//
// A surface may differ in four declared ways and nothing else — which kinds it
// links, whether links open in a new tab, whether first mentions carry a
// mention-anchor id, and whether linked entries are collected for a
// related-entries panel. Those differences live in SURFACES below, and adding a
// fifth kind of difference should feel like the mistake it is.

const {
    WORD_CHAR,
    escapeHtml,
    mapLinkableText,
    buildPersonLinkIndex,
    buildAliasPattern,
} = require('./people-linkify');
const { buildEventLinkIndex } = require('./event-linkify');
const { buildTermLinkIndex } = require('./term-linkify');
const { buildDocLinkIndex } = require('./doc-linkify');
const { buildTopicLinkIndex } = require('./topic-linkify');
const { isLinkHub } = require('./link-hubs');
const { resolveWithoutPageContext } = require('./person-page-links');
const { loadCommuLingoPeople } = require('./people-store');
const { loadCommuLingoTerms } = require('./terms-store');
const { loadCommuLingoHistoryEvents } = require('./history-events-store');
const { listCommuLingoDocs } = require('./docs-store');
const { loadCommuLingoCatalog } = require('./shards');
const { normalizeCommuLingoPeople } = require('./people-standard');
const { loadLinkBlocklist, blocklistRef, blockedPhrases } = require('./link-blocklist');
const { getDataDocument } = require('./data-documents');

// Historical pass order; cross-dictionary collisions still require review.
const KIND_ORDER = ['doc', 'event', 'term', 'topic', 'person'];

// How each kind renders one link, and the plural bucket its entries collect
// into. The entry shapes are whatever the per-kind index builders already hand
// out; this table is the only place that reads their fields.
const KIND_SPECS = {
    doc: {
        className: 'commu-doc-link',
        collect: 'docs',
        anchorKind: () => 'doc',
        href: entry => entry.href,
        title: entry => (entry.note ? entry.label + ' · ' + entry.note : entry.label),
    },
    event: {
        className: 'commu-event-link',
        collect: 'events',
        anchorKind: () => 'event',
        href: entry => '/commulingo/events/' + encodeURIComponent(entry.id),
        title: entry => (entry.period ? entry.period + ' · ' + entry.title : entry.title),
    },
    term: {
        className: 'commu-term-link',
        collect: 'terms',
        anchorKind: () => 'term',
        href: entry => entry.href,
        title: entry => (entry.original ? entry.label + ' · ' + entry.original : entry.label),
    },
    topic: {
        // Role categories and offices share one kind here and split by
        // entry.kind ('role' / 'office') in their anchor ids and hrefs.
        className: 'commu-topic-link',
        collect: 'topics',
        anchorKind: entry => entry.kind,
        href: entry => entry.href,
        title: entry => entry.label,
    },
    person: {
        className: 'commu-person-link',
        collect: 'people',
        // People carry the bare 'mention-<id>' anchor, the form
        // services/report-mentions.js has been deep-linking to since before the
        // other kinds had anchors at all.
        anchorKind: () => '',
        href: entry => '/commulingo/people/' + encodeURIComponent(entry.id),
        title: entry => {
            const label = entry.displayName || entry.name || '';
            return entry.epithet ? label + ': ' + entry.epithet : label;
        },
    },
};

// The per-surface differences, in full.
//
//   kinds   — which dictionaries this surface's prose points at.
//   newTab  — learning content, chat and history events. A reader who follows a
//             name out of a concept brief has to come back to the lesson they
//             were in, and the book is a single page whose quiz position and
//             answered state do not survive a navigation. An event page is long
//             reading the reader returns to after looking up a name (owner
//             request, 2026-10-02).
//   anchors — reports only. The first mention carries an id so a person or event
//             page can deep-link into the report at the spot that names it
//             (services/report-mentions.js).
//
// Every linker reports what it linked in `.found`, whether or not the caller
// reads it: the report page builds its related-entries panel from it, and the
// book page its dictionary chips. Neither has to re-parse the HTML it was just
// handed.
//
// Cards are the one surface that links a single kind: they are three-line
// snippets rendered a few hundred to a page, where a full pass would cost a
// grid of blue and the card's job is to move the reader between people anyway.
// `hubs`: surfaces whose prose leaves the link-hubs.js entries unlinked.
const SURFACES = {
    person: { kinds: KIND_ORDER, hubs: true },
    term: { kinds: KIND_ORDER, hubs: true },
    event: { kinds: KIND_ORDER, newTab: true, hubs: true },
    learning: { kinds: KIND_ORDER, newTab: true },
    // Reports and diaries: hubs stay plain as on the dictionary pages, and a
    // bare surname needs anyEra or an earlier full name (person-page-links.js).
    report: { kinds: KIND_ORDER, anchors: true, hubs: true, personPage: resolveWithoutPageContext },
    // Reference-library full texts. A reader meeting 체르보네츠 or 가위차 inside a
    // 1923 document needs the glossary exactly there, the same as on any other
    // prose surface — the topbar's curated list only covers what the manifest
    // declares. Signatory names the fragment links by hand are already inside
    // anchors, which every pass skips.
    doc: { kinds: KIND_ORDER, hubs: true },
    card: { kinds: ['person'] },
    // Web chat answers, linked in the browser after the answer is final
    // (routes/commulingo-chat-links.js). New tab for the same reason as
    // learning: the conversation lives on one page.
    chat: { kinds: KIND_ORDER, newTab: true },
};

// Anchor ids marking an entity's first mention: person 'mention-<id>', event
// 'mention-event-<id>', classification 'mention-<role|office>-<id>'.
function mentionAnchor(kind, id) {
    return 'mention-' + (kind ? kind + '-' : '') + id;
}

const ENTITY_ANCHOR_RE = /<a class="commu-(?:person|term|event|doc|topic)-link"/g;

function openEntityLinksInNewTab(html) {
    return String(html || '').replace(
        ENTITY_ANCHOR_RE, match => match.replace('<a ', '<a target="_blank" rel="noopener" '),
    );
}

// normalizeCommuLingoPeople (500+ people) and the person link index are pure
// functions of the people snapshot + catalog, which change only on the store's
// ~10-min refresh. Memoized by those object references so every caller — the
// dictionary routes, the report linker, this module's index builder — shares one
// copy and rebuilds at most once per refresh. A fresh snapshot (?fresh=1) is a
// new reference and invalidates the memo by itself.
let stdMemo = { dataRef: null, catalogRef: null, blocklistRef: null, byLang: {} };

// People only take the episode titles from the course catalog (person.scenes,
// people-standard.js buildSceneIndex). The catalog is a new object after any
// course write, so keying on it rebuilt every person and link index and
// dropped every render memo keyed on them for a change in a question. The
// catalog is reduced to those titles here and the same object is returned
// while they are unchanged.
let sceneMemo = { catalog: null, signature: '', scenes: null };
function sceneCatalog(catalog) {
    if (catalog && (catalog === sceneMemo.catalog || catalog === sceneMemo.scenes)) return sceneMemo.scenes;
    const collections = ((catalog && catalog.collections) || [])
        .filter(collection => collection.decisionTimeline)
        .map(collection => ({
            id: collection.id,
            title: collection.title,
            bookTitle: collection.bookTitle,
            decisionTimeline: {
                eras: (collection.decisionTimeline.eras || []).map(era => ({
                    episodes: ((era && era.episodes) || []).map(episode => ({ id: episode.id, title: episode.title })),
                })),
            },
        }));
    const signature = JSON.stringify(collections);
    const scenes = signature === sceneMemo.signature ? sceneMemo.scenes : { collections };
    sceneMemo = { catalog, signature, scenes };
    return scenes;
}

function standardizedFor(data, fullCatalog, lang) {
    const catalog = sceneCatalog(fullCatalog);
    // personIndex is built from the blocklist, so a changed blocklist is a
    // changed index — the same reason the data and catalog references are here.
    const blocklist = blocklistRef();
    // Activity and affiliation labels on every card come from the activity
    // catalog, a new object after each write to it.
    const activityCatalog = getDataDocument('activity-catalog');
    if (stdMemo.dataRef !== data || stdMemo.catalogRef !== catalog
        || stdMemo.blocklistRef !== blocklist || stdMemo.activityCatalogRef !== activityCatalog) {
        stdMemo = { dataRef: data, catalogRef: catalog, blocklistRef: blocklist, activityCatalogRef: activityCatalog, byLang: {} };
    }
    let entry = stdMemo.byLang[lang];
    if (!entry) {
        const standardized = normalizeCommuLingoPeople(data, { lang, catalog });
        let personIndex = null;
        entry = stdMemo.byLang[lang] = {
            standardized,
            get personIndexReady() { return personIndex !== null; },
            // One index over all people, with no excludeId: self-links are
            // dropped at replace time so the same index serves every person's
            // page. Built on first use: callers that only want the
            // standardized people never pay for it.
            get personIndex() { return personIndex || (personIndex = buildPersonLinkIndex(standardized.people, { lang })); },
        };
    }
    return entry;
}

// One index set per language, memoized against the five source references.
let indexMemo = {
    peopleRef: null, catalogRef: null, termsRef: null, eventsRef: null, docsRef: null,
    blocklistRef: null, byLang: {},
};

async function getLinkIndexes(lang) {
    const safeLang = lang === 'en' ? 'en' : 'ko';
    const catalog = sceneCatalog(loadCommuLingoCatalog());
    const docs = listCommuLingoDocs();
    const [loaded, terms, events, blocklist, reviews] = await Promise.all([
        loadCommuLingoPeople(),
        loadCommuLingoTerms(),
        loadCommuLingoHistoryEvents(),
        loadLinkBlocklist(),
        loadLinkReviews(),
    ]);
    if (indexMemo.peopleRef !== loaded.data || indexMemo.catalogRef !== catalog
        || indexMemo.termsRef !== terms || indexMemo.eventsRef !== events
        || indexMemo.docsRef !== docs || indexMemo.blocklistRef !== blocklist || indexMemo.reviewsRef !== reviews) {
        indexMemo = {
            peopleRef: loaded.data, catalogRef: catalog, termsRef: terms,
            eventsRef: events, docsRef: docs, blocklistRef: blocklist, reviewsRef: reviews, byLang: {},
        };
    }
    let entry = indexMemo.byLang[safeLang];
    if (!entry) {
        const memo = indexMemo;
        const people = standardizedFor(loaded.data, catalog, safeLang);
        // Normalizing the people, building their index and building the
        // other kinds each take 0.05-0.15 s of CPU; let waiting requests
        // through between them. Another caller may finish this language meanwhile.
        if (!people.personIndexReady) {
            await new Promise(resolve => setImmediate(resolve));
            if (memo.byLang[safeLang]) return memo.byLang[safeLang];
            void people.personIndex;
            await new Promise(resolve => setImmediate(resolve));
            if (memo.byLang[safeLang]) return memo.byLang[safeLang];
        }
        const { standardized, personIndex } = people;
        entry = memo.byLang[safeLang] = {
            lang: safeLang,
            standardized,
            // English text links only documents with a published original.
            doc: buildDocLinkIndex(safeLang === 'en' ? docs.filter(doc => doc.original) : docs, { lang: safeLang, reviews }),
            event: buildEventLinkIndex(events, { lang: safeLang, reviews }),
            ...(() => {
                const topic = buildTopicLinkIndex(standardized, { lang: safeLang });
                return { topic, term: buildTermLinkIndex(terms, { lang: safeLang, reviews, yieldTo: topicStrings(topic) }) };
            })(),
            person: personIndex,
        };
    }
    return entry;
}

// The strings the topic pass links; the term pass leaves them to it.
function topicStrings(topic) {
    return topic ? Object.keys(topic.byAlias).filter(alias => topic.byAlias[alias]) : [];
}

// One linker = one reading unit. `exclude` is keyed by kind
// ({ person: 'stalin', term: 'nep', event: 'new-economic-policy' }): the entry
// the page is already showing, and the same-subject twin it is showing beside
// it.
//
// `blockStrings` is an array of exact strings this reading unit refuses to
// auto-link in any pass — the per-page escape hatch for words that are right
// almost everywhere but wrong here. 임시정부 fires 199 times in this corpus and
// is the Russian Provisional Government in essentially all of them, so it stays
// in the index; the one French document where it means the GPRF declares
// `noAutoLink: ["임시정부"]` in its manifest entry (commulingo_docs.entry) instead of the corpus losing
// the alias. (Strings that are wrong almost everywhere belong in
// commulingo_link_blocklist, not here.)
//
// `seen` lets several linkers share one first-mention set: a reference
// document links an entry once across all its sections and pages.
//
// `pageTerms` ([{text, termId}]) links words to a glossary entry in this
// reading unit only: bare 백군 means the Russian Whites on the civil-war
// events and the Finnish Whites on the Finland event, so the corpus keeps it
// search-only and each event that means one of them says so (migration 366).
// It runs right after the term pass, so a longer phrase the glossary already
// links (러시아 백군) is linked first and the bare word inside it is skipped.
// A mapped text the glossary itself links is left to this pass: the page's
// choice wins over the corpus-wide entry for that exact text.
//
// `pageEvents` ([{text, eventId}]) is the same for events (migration 394),
// run right after the event pass.
//
// `pagePeople` ([{text, personId}]) is the same for people (migration 379):
// a bare name two cards share (알렉세이 이사예프) that the page's related
// people do not settle links on this page to the card it names. The texts
// join the person pass's own alternation, so a longer name still wins and a
// mapped text is decided in that pass ahead of the namesake, shared-surname
// and surname-only rules and the page resolver. It must still stand alone;
// `blockStrings`, `exclude` (the page's own person) and first mention apply
// as to any person link, so the page's no_auto_link beats its person_links.
//
// `personPage` is the person resolver (person-page-links.js), set per page on
// the dictionary pages and by the surface on reports and diaries: it may
// refuse a surname the page's years rule out, or settle a shared surname on
// the one bearer the page lists.
// True when the match is all of its table cell, or all but a parenthesis
// after it: 「프랑스 공산당」, 「독일 공산당(KPD)」.
function headsCell(cell, at, length) {
    return !cell.slice(0, at).trim() && /^\s*(?:\([^()]*\))?\s*$/.test(cell.slice(at + length));
}

function createLinker(indexes, options = {}) {
    const surface = SURFACES[options.surface];
    if (!surface) throw new Error('linkify: unknown surface ' + options.surface);
    const exclude = options.exclude || {};
    const blockStrings = new Set(options.blockStrings || []);
    const seen = options.seen || new Set();
    const personPage = options.personPage || surface.personPage;
    const found = { docs: [], events: [], terms: [], topics: [], people: [] };
    const foundKeys = new Set();
    const links = [];
    let lastPersonText, lastPersonContext;
    const passes = surface.kinds
        .map(kind => ({ kind, spec: KIND_SPECS[kind], index: indexes && indexes[kind] }))
        .filter(pass => pass.index);
    // A text the page maps is the page's to decide: the term pass leaves that
    // exact text alone even when the glossary links it, so bare 백색테러 on a
    // Taiwan page reaches the Taiwan entry instead of the Russian one. The
    // same for events (`pageEvents`): 2월 혁명 on an 1848 page is France's.
    // Every other pass leaves it alone too, whatever its kind: 대숙청 mapped to
    // the Mongolian entry is not the event of that name either.
    const pagePasses = [];
    const pageTexts = new Set();
    for (const [kind, list, idField] of [['event', options.pageEvents, 'eventId'], ['term', options.pageTerms, 'termId']]) {
        const pass = pageEntryPass(indexes, kind, list, idField);
        if (!pass || !passes.some(other => other.kind === kind)) continue;
        passes.splice(passes.findIndex(other => other.kind === kind) + 1, 0, pass);
        pagePasses.push(pass);
        for (const text of Object.keys(pass.index.byAlias)) pageTexts.add(text);
    }
    // Nor a shorter word inside it: 총파업 in a mapped 9월 총파업 is not the
    // glossary's to link (or to fence as a hub) before the page's pass.
    const withinPageText = (source, offset, match) => {
        for (const text of pageTexts) {
            if (text.length <= match.length) continue;
            for (let at = text.indexOf(match); at !== -1; at = text.indexOf(match, at + 1)) {
                if (offset >= at && source.startsWith(text, offset - at)) return true;
            }
        }
        return false;
    };
    const pinned = pagePeopleOf(indexes, options.pagePeople);
    if (pinned) {
        const personPass = passes.find(pass => pass.kind === 'person');
        if (personPass) Object.assign(personPass, pinned);
    }
    // A longer expression a later pass links is not this pass's to cut into:
    // 헝가리 혁명 노농 정부 is the glossary's, not the event 헝가리 혁명 plus
    // three loose words.
    passes.forEach((pass, i) => {
        if (pagePasses.includes(pass) || pass.pattern) return;
        const later = passes.slice(i + 1).filter(other => !pagePasses.includes(other)).map(other => other.index);
        const pattern = yieldingPattern(pass.index, later);
        if (pattern) pass.pattern = pattern;
    });
    // An entry this unit will not link here — its own page's subject, or a
    // later mention — still owns its words: fenced like a hub, so a later
    // pass does not link 브레즈네프 inside the second 브레즈네프 독트린.
    // The fence splits the text a later pass reads, which would hide a
    // blocked compound from it (칼리닌 전선군 with 전선군 fenced), so it goes
    // up only where a later pass would otherwise link something inside.
    const keptMemo = new Map();
    const kept = (match, pass) => {
        const key = pass.kind + ':' + match;
        let fence = keptMemo.get(key);
        if (fence === undefined) {
            fence = passes.slice(passes.indexOf(pass) + 1).some(later => {
                const index = later.index;
                const shorts = index.contextData?.shorts || {};
                for (const m of match.matchAll(later.pattern || index.pattern)) {
                    if (m[0].length < match.length && (index.byAlias[m[0]] || shorts[m[0]] || later.byText?.[m[0]])) return true;
                }
                return false;
            });
            keptMemo.set(key, fence);
        }
        return fence ? '<cmplain>' + match + '</cmplain>' : match;
    };

    function replacerFor(pass, context, extraContext) {
        const { kind, spec, index } = pass;
        // A card's wider context (epithet + moment + bio) only helps when the
        // text being linked is part of it; otherwise its offsets would point
        // the name rules at the wrong characters.
        const localOffset = extraContext ? extraContext.indexOf(context.text) : 0;
        const contextText = extraContext && localOffset >= 0 ? extraContext : context.text;
        if (kind === 'person' && index.context && contextText !== lastPersonText) {
            lastPersonText = contextText;
            lastPersonContext = nameContext.analyze(contextText, index.context);
        }
        const personContext = kind === 'person' && index.context
            ? lastPersonContext : null;
        const identities = new Set();
        if (index.identityAliases) {
            contextText.replace(index.pattern, (match, _token, offset) => {
                const id = index.identityAliases[match];
                const expression = id && index.expressions?.[id + ':' + match];
                if (id && index.byAlias[match]?.id === id && expression?.policy !== 'context' && nameContext.boundary(contextText, offset, offset + match.length, index.en)) identities.add(id);
                return match;
            });
        }
        return function replacer(match, _token, offset, source) {
            // No \b in Korean: refuse a match glued to a preceding word char, so
            // 블라디미르 does not link its trailing …미르.
            if (!index.en) {
                const prev = offset > 0 ? source.charAt(offset - 1) : '';
                if (WORD_CHAR.test(prev)) return match;
            }
            if (insideTitle(context.text, context.offset + offset, match.length)) return match;
            if (!pagePasses.includes(pass) && (pageTexts.has(match) || withinPageText(source, offset, match))) return match;
            const chosen = pass.byText && Object.hasOwn(pass.byText, match) ? pass.byText[match] : null;
            // Whatever kind of expression matched — a full name, a one-word
            // name, a representative surname, a document's own mapping — it
            // must stand alone: not the front of a longer word (판푸성, 미하일
            // 롬니체아누, 고리키호) and not a place or institution named after
            // the person (돈스코이 수도원, Frunze Academy, Clay Blair).
            // A reference document's guard still sees the refused mention, so
            // its audit can say why (doc-person-links.js).
            let alone = true;
            if (kind === 'person') {
                const data = index.context || index.contextData || { en: index.en };
                const at = context.offset + offset;
                const owner = index.byAlias[match];
                const ids = [owner && owner.id, chosen && chosen.id].concat(data.shorts?.[match] || [], data.namesakes?.[match] || []).filter(Boolean);
                alone = nameContext.standsAlone(context.text, at, at + match.length, data, ids);
                if (!alone && !options.personGuard) return match;
            }
            let entry = index.byAlias[match];
            let expression = entry && index.expressions?.[entry.id + ':' + match];
            if (chosen) {
                // The page named this text's bearer: no rule reassigns it.
                entry = chosen;
                expression = null;
            } else if (personContext) {
                const start = Math.max(0, localOffset) + context.offset + offset;
                const id = nameContext.resolve(match, entry && entry.id, start, contextText,
                    index.context, personContext, expression?.policy);
                entry = id && index.byId[id];
                expression = entry && index.expressions?.[entry.id + ':' + match];
            } else if (expression?.policy === 'context' && !identities.has(entry.id)) return match;
            if (kind === 'person' && personPage && !chosen) {
                entry = personPage({
                    match, entry, expression, index, context: personContext,
                    start: Math.max(0, localOffset) + context.offset + offset, text: contextText,
                });
                expression = entry && index.expressions?.[entry.id + ':' + match];
            }
            if (kind === 'person' && options.personGuard && !options.personGuard({
                match, entry, expression, start: context.offset + offset, text: context.text, index,
                alreadyLinked: Boolean(entry && seen.has('person:' + entry.id)), notAlone: !alone,
            })) return match;
            if (!alone) return match;
            if (!entry || expression?.policy === 'search') return match;
            if (blockStrings.has(match)) return match;
            if (exclude[kind] && exclude[kind] === entry.id) return kept(match, pass);
            // A hub stays plain, and fenced so a later pass cannot link a word
            // inside it (중앙위원회 in 소련공산당 중앙위원회). The fence is
            // removed once every pass has run.
            if (surface.hubs && isLinkHub(kind, entry.id)) return '<cmplain>' + match + '</cmplain>';
            // An anchored doc alias is its own first mention: 4조 and 5조 of one
            // treaty both link, each to its article.
            const key = kind + ':' + (kind === 'topic' ? entry.kind + ':' : '') + entry.id
                + (entry.anchor ? '#' + entry.anchor : '');
            // A list of people in a table (a cast, a roster) links every row:
            // the table keeps its own first-mention set for people, so a name
            // linked in the prose above still links in its row.
            const rowSeen = kind === 'person' && context.table !== undefined && peopleTables && peopleTables.get(context.table);
            // A table cell that is the entry's name (its own row in a list of
            // parties, sections or works) always links, whatever kind it is:
            // a note in a row above that mentioned it first does not take the
            // link away from the row a reader looks for.
            if (context.table !== undefined && headsCell(context.text, context.offset + offset, match.length)) {
                if (rowSeen) rowSeen.add(key);
                seen.add(key);
            } else if (rowSeen) {
                if (rowSeen.has(key)) return kept(match, pass);
                rowSeen.add(key);
                seen.add(key);
            } else {
                if (seen.has(key)) return kept(match, pass);
                seen.add(key);
            }
            return '<a class="' + spec.className + '"'
                + ' href="' + spec.href(entry)
                + '" title="' + escapeHtml(spec.title(entry)) + '">' + match + '</a>';
        };
    }

    // Tables a column of which is mostly people's names (each cell one name
    // the person index knows): their person links ignore earlier mentions.
    let peopleTables = null;
    function findPeopleTables(html) {
        const personPass = passes.find(pass => pass.kind === 'person');
        if (!personPass || !html.includes('<table')) return null;
        const knows = text => Boolean(personPass.byText && Object.hasOwn(personPass.byText, text))
            || Boolean(personPass.index.byAlias && Object.hasOwn(personPass.index.byAlias, text) && personPass.index.byAlias[text]);
        const found = new Map();
        require('./html-fragments').tableCells(html).forEach((rows, number) => {
            if (rows.length < 2) return;
            const width = Math.max(...rows.map(row => row.length));
            for (let col = 0; col < width; col++) {
                const named = rows.filter(row => row[col] && knows(row[col])).length;
                if (named >= 2 && named * 2 >= rows.length) { found.set(number, new Set()); return; }
            }
        });
        return found.size ? found : null;
    }

    function run(html, textOptions = {}) {
        let out = html;
        peopleTables = findPeopleTables(html);
        passes.forEach(pass => {
            out = mapLinkableText(out, (text, context) => text.replace(pass.pattern || pass.index.pattern,
                replacerFor(pass, context, textOptions.contextText && escapeHtml(textOptions.contextText))),
            pass.kind === 'person' ? options.personTag : undefined,
            pass.kind === 'person' ? options.personAfterContext : undefined);
        });
        out = out.replace(/<\/?cmplain>/g, '');
        const collected = require('./linked-entities').collectLinkedEntities(out, indexes, { anchors: surface.anchors });
        for (const bucket of Object.keys(found)) {
            for (const entry of collected[bucket]) {
                const key = bucket + ':' + (bucket === 'topics' ? entry.kind + ':' : '') + entry.id;
                if (!foundKeys.has(key)) { foundKeys.add(key); found[bucket].push(entry); }
            }
        }
        links.push(...collected.links);
        return surface.newTab ? openEntityLinksInNewTab(collected.html) : collected.html;
    }

    return {
        // Raw prose in, linked HTML out: escapes first, so the passes never see
        // markup they did not create.
        plain(text, textOptions) {
            return run(escapeHtml(text || ''), textOptions);
        },
        // Already-rendered HTML in (a markdown body, a report), linked HTML out.
        html(value) {
            return value ? run(String(value)) : '';
        },
        found,
        links,
    };
}

// A word inside 『…』 is part of a title, not a mention: the newspaper
// 『일 리소르지멘토』 is not the movement, and linking it there also spent the
// movement's first mention. Only a match that is the whole title links.
function insideTitle(text, start, length) {
    const open = start > 0 ? text.lastIndexOf('『', start - 1) : -1;
    if (open < 0 ||text.lastIndexOf('』', start - 1) > open) return false;
    const close = text.indexOf('』', open);
    if (close < 0) return false;
    return !(start === open + 1 && start + length === close);
}

// A pass's pattern with the longer expressions of later passes added as
// tokens it consumes and leaves plain, the way a blocked compound is: the
// later pass then links the whole expression. Only expressions that hold one
// of this pass's own linking tokens are added. Memoized per index, since the
// alternations run to thousands of tokens.
const yieldingPatterns = new WeakMap(); // index -> { later: [indexes], pattern }

function linkingTokens(index) {
    const tokens = index && index.pattern && index.pattern.linkTokens;
    if (!Array.isArray(tokens)) return null;
    const shorts = index.contextData?.shorts || {};
    const namesakes = index.contextData?.namesakes || {};
    return tokens.filter(token => index.byAlias[token] || shorts[token] || namesakes[token]);
}

function yieldingPattern(index, later) {
    const own = index.pattern && index.pattern.linkTokens;
    if (!Array.isArray(own) || !own.length || !later.length) return null;
    const memo = yieldingPatterns.get(index);
    if (memo && memo.later.length === later.length && memo.later.every((other, i) => other === later[i])) return memo.pattern;
    const ownSet = new Set(own);
    const longer = new Set();
    for (const other of later) {
        for (const token of linkingTokens(other) || []) {
            if (ownSet.has(token) || longer.has(token)) continue;
            for (const m of token.matchAll(index.pattern)) {
                if (m[0].length >= token.length || !index.byAlias[m[0]]) continue;
                if (!index.en && m.index > 0 && WORD_CHAR.test(token.charAt(m.index - 1))) continue;
                longer.add(token);
                break;
            }
        }
    }
    const pattern = longer.size ? buildAliasPattern(own, [...longer], index.en) : null;
    yieldingPatterns.set(index, { later, pattern });
    return pattern;
}

// The pass for a reading unit's own word→term or name→event mappings: the
// same replacer as that kind's pass, over an index of just those words.
function pageEntryPass(indexes, kind, links, idField) {
    const entries = indexes && indexes[kind];
    if (!entries || !Array.isArray(links) || !links.length) return null;
    const byAlias = Object.create(null);
    const tokens = [];
    for (const link of links) {
        const entry = entries.byId[link[idField]];
        if (!entry || !link.text || Object.hasOwn(byAlias, link.text)) continue;
        byAlias[link.text] = entry;
        tokens.push(link.text);
    }
    if (!tokens.length) return null;
    return { kind, spec: KIND_SPECS[kind], index: { pattern: buildAliasPattern(tokens, [], entries.en), byAlias, en: entries.en } };
}

// The person pass's additions for a reading unit's own name→person mappings:
// the mapped entries by text, and the person pattern with those texts added to
// its alternation (longest first, as everywhere). Patterns are memoized per
// index and text set: a page with mappings is rendered once per refresh, but
// the person alternation is thousands of names long.
const pagePeoplePatterns = new WeakMap(); // person index -> Map(texts key -> RegExp)

function pagePeopleOf(indexes, pagePeople) {
    const people = indexes && indexes.person;
    if (!people || !Array.isArray(pagePeople) || !pagePeople.length) return null;
    const byText = Object.create(null);
    for (const { text, personId } of pagePeople) {
        const entry = people.byId && people.byId[personId];
        if (!entry || !text || Object.hasOwn(byText, text)) continue;
        byText[text] = entry;
    }
    const texts = Object.keys(byText).sort();
    if (!texts.length) return null;
    // An index without its literal list (a hand-built test index) keeps its
    // own pattern: mapped texts it already matches are still decided here.
    if (!Array.isArray(people.pattern?.linkTokens)) return { byText };
    let byKey = pagePeoplePatterns.get(people);
    if (!byKey) pagePeoplePatterns.set(people, byKey = new Map());
    const key = texts.join('\0');
    let pattern = byKey.get(key);
    if (!pattern) {
        const current = people.pattern.linkTokens;
        const known = new Set(current);
        pattern = buildAliasPattern(texts.filter(text => !known.has(text)), current, people.en);
        byKey.set(key, pattern);
    }
    return { pattern, byText };
}

// Cards share one seen-set per person, so a name used in the epithet and again
// in the bio below it links once. Returns the (text, personId) => html callback
// the card partial calls.
// Card prose links identically on every card surface (people list, office,
// role, and nationality pages) and only changes when the dictionaries do, so
// the rendered HTML is memoized per (indexes, personId, text) — built once
// per data refresh instead of ~3600 regex passes per request.
const cardTextMemo = new WeakMap(); // indexes -> Map('personId\0text' -> html)

function createCardTextLinker(indexes) {
    let rendered = cardTextMemo.get(indexes);
    if (!rendered) {
        rendered = new Map();
        cardTextMemo.set(indexes, rendered);
    }
    const byPerson = new Map();
    return function linkCardText(text, personId) {
        const key = personId + '\0' + (text || '');
        let html = rendered.get(key);
        if (html === undefined) {
            let linker = byPerson.get(personId);
            if (!linker) {
                linker = createLinker(indexes, { surface: 'card', exclude: { person: personId } });
                byPerson.set(personId, linker);
            }
            const person = indexes.person?.byId?.[personId];
            const contextText = person && [person.epithet, person.moment, person.bio].filter(Boolean).join(' ');
            html = linker.plain(text, { contextText });
            rendered.set(key, html);
        }
        return html;
    };
}

// The decision-history book renders its episodes in the browser
// (public/js/commulingo-decision.js), so it cannot call a linker — it gets the
// index shipped to it instead. Aliases here have already been through
// buildPersonLinkIndex, so the client applies this policy rather than keeping a
// hand-synced copy of it; `blocked` is the Korean compound list the client's
// alternation still has to consume first.
const clientPayloadMemo = new WeakMap(); // indexes -> payload

function clientPersonLinkPayload(indexes) {
    const index = indexes && indexes.person;
    if (!index) return { blocked: [], people: [] };
    const cached = clientPayloadMemo.get(indexes);
    if (cached) return cached;
    const byId = new Map();
    Object.keys(index.byAlias).forEach(alias => {
        const entry = index.byAlias[alias];
        if (!entry) return;
        let person = byId.get(entry.id);
        if (!person) {
            person = {
                id: entry.id,
                name: entry.displayName || entry.name || '',
                epithet: entry.epithet || '',
                aliases: [],
            };
            byId.set(entry.id, person);
        }
        person.aliases.push(alias);
    });
    Object.values(index.contextData?.shorts || {}).flat().forEach(id => {
        if (byId.has(id) || !index.byId[id]) return;
        const entry = index.byId[id];
        byId.set(id, { id, name: entry.displayName || entry.name || '', epithet: entry.epithet || '', aliases: [] });
    });
    const payload = { blocked: index.en ? [] : blockedPhrases('ko'), people: [...byId.values()], contextData: index.contextData, expressions: index.expressions };
    clientPayloadMemo.set(indexes, payload);
    return payload;
}


module.exports = {
    topicStrings,
    KIND_ORDER,
    KIND_SPECS,
    SURFACES,
    mentionAnchor,
    openEntityLinksInNewTab,
    standardizedFor,
    getLinkIndexes,
    createLinker,
    createCardTextLinker,
    clientPersonLinkPayload,
};
