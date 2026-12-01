const { pagePeopleFor } = require('./page-person-links');
const { loadCommuLingoHistoryEvents } = require('./history-events-store');
const { loadCommuLingoTerms } = require('./terms-store');
const { relatedDocsFor, docExcerptsFor, presentSitePathSource, isSitePathSource } = require('./docs-refs');
const { getReportsForEvent } = require('../../services/report-mentions');
const { getLinkIndexes, createLinker } = require('./linkify');
const { createPersonPageResolver, pagePeriod } = require('./person-page-links');
const { renderEventMapSvg, renderPlateSvg, timelineGeos, numberedGeos, isCityScale } = require('./event-map-svg');
const { loadEventControl, phaseIndexForPeriod, phaseIndexForPoint, presentEventControl } = require('./event-control');
const { formatPeriod } = require('./career-period');
const { expandIndicators, indicatorsRef } = require('./indicators');
const { eventRelationsFor } = require('./event-relations');
const { decode: decodeEntities } = require('./html-fragments');
const { timelineCountries, countryFilter, flagsHtml, splitSectionCountries } = require('./event-countries');
const { localize } = require('./localize');
const { renderMarkdown } = require('../../utils/markdown');
const { citationMarkers } = require('./event-citations');
const { genealogyLinksFor } = require('./genealogy-links');
const { placeEventDocExcerpts } = require('./event-doc-excerpts');
const { loadEventAccounts, placeEventAccounts } = require('./event-accounts');
const { loadEventBrief, presentEventBrief, briefSections } = require('./event-brief');

// Both scans below walk every glossary term; they are pure functions of the
// terms snapshot, so cache per snapshot instead of re-scanning per request.
// Keys stay bounded: callers only reach here with ids of events that exist.
const termScanMemo = new WeakMap(); // terms -> { pairedByEvent: Map|null, relatedByKey: Map }

async function eventTermScans() {
    const terms = await loadCommuLingoTerms();
    let memo = termScanMemo.get(terms);
    if (!memo) {
        memo = { pairedByEvent: null, relatedByKey: new Map() };
        termScanMemo.set(terms, memo);
    }
    return { terms, memo };
}

// Glossary entries that name this event. The term page has always listed its
// events; the event page listed nothing back, so a reader on 대숙청 had no way
// through to 예조프시나 or 모스크바 재판. Children are folded under their
// parent so one campaign does not spread across six sibling chips.
async function pairedTermIdFor(eventId) {
    try {
        const { terms, memo } = await eventTermScans();
        if (!memo.pairedByEvent) {
            memo.pairedByEvent = new Map();
            terms.forEach(term => {
                if (term.sameSubjectEvent) memo.pairedByEvent.set(term.sameSubjectEvent.id, term.id);
            });
        }
        return memo.pairedByEvent.get(eventId) || null;
    } catch (e) {
        console.error('commulingo event paired term:', e);
        return null;
    }
}

async function relatedTermsForEvent(eventId, lang) {
    try {
        const { terms, memo } = await eventTermScans();
        const key = eventId + ':' + lang;
        if (memo.relatedByKey.has(key)) return memo.relatedByKey.get(key);
        const linked = terms.filter(term => (term.events || []).some(event => event.id === eventId));
        const linkedIds = new Set(linked.map(term => term.id));
        const related = linked
            // The paired term is a whole panel of its own on this page, and
            // its nested entries ride along inside it.
            .filter(term => !(term.sameSubjectEvent && term.sameSubjectEvent.id === eventId))
            .filter(term => !(term.parent && linkedIds.has(term.parent.id)))
            .map(term => ({
                id: term.id,
                term: localize(term.term, lang),
                children: (term.children || [])
                    .filter(child => linkedIds.has(child.id))
                    .map(child => ({ id: child.id, term: localize(child.term, lang) })),
            }));
        memo.relatedByKey.set(key, related);
        return related;
    } catch (e) {
        console.error('commulingo event related terms:', e);
        return [];
    }
}

// Related people are grouped by manner of involvement instead of one arbitrary
// list. Order runs leadership → implementers and commanders → participants →
// opposition → targets → contemporary witnesses → later historians →
// unclassified; unknown kinds fall through to the end. The definitions each
// label stands for live in leninbot commulingo/people.py
// (HISTORY_RELATION_KIND_DEFINITIONS, revised 2026-09-29): executor used to be
// labelled "주도 · 집행" and was read as "drivers" by some content and as
// "carried out orders" by the linking prompts, and witness mixed eyewitnesses
// with historians writing decades later.
// 'unclassified' is the neutral bucket for auto-linked people whose role has not
// been classified yet — never silently treat a missing kind as a victim.
const KIND_ORDER = ['leader', 'executor', 'participant', 'opponent', 'target', 'witness', 'historian', 'unclassified'];
const KIND_LABELS = {
    leader: { ko: '지도부', en: 'Leadership' },
    executor: { ko: '집행 · 지휘', en: 'Implementers & commanders' },
    participant: { ko: '참여', en: 'Participants' },
    opponent: { ko: '반대 · 저항', en: 'Opposition & resistance' },
    target: { ko: '대상 · 피해', en: 'Targets & victims' },
    witness: { ko: '목격 · 기록', en: 'Witnesses & chroniclers' },
    historian: { ko: '연구 · 해석', en: 'Historians & interpreters' },
    unclassified: { ko: '관련 · 미분류', en: 'Involved · unclassified' },
};

function groupEventPeople(people, lang) {
    const buckets = {};
    people.forEach(person => {
        const kind = person.kind || 'unclassified';
        (buckets[kind] || (buckets[kind] = [])).push(person);
    });
    const groups = [];
    const seen = new Set();
    KIND_ORDER.forEach(kind => {
        if (buckets[kind] && buckets[kind].length) {
            groups.push({ kind, label: localize(KIND_LABELS[kind], lang), people: buckets[kind] });
            seen.add(kind);
        }
    });
    Object.keys(buckets).forEach(kind => {
        if (seen.has(kind)) return;
        groups.push({ kind, label: KIND_LABELS[kind] ? localize(KIND_LABELS[kind], lang) : kind, people: buckets[kind] });
    });
    return groups;
}

// Events with no single focus name their sides (migration 193). The page then
// shows one block per side, each grouped by kind as above, followed by the
// people on no side (witnesses, historians). A person whose side is not one of
// the event's sides is shown with the sideless people rather than dropped.
function groupEventPeopleBySide(people, sides, lang) {
    if (!Array.isArray(sides) || sides.length < 2) return null;
    const known = new Set(sides.map(side => side.id));
    const blocks = sides.map(side => {
        const members = people.filter(person => person.side === side.id);
        return { id: side.id, label: localize(side.label, lang), count: members.length, groups: groupEventPeople(members, lang) };
    }).filter(block => block.count);
    const rest = people.filter(person => !known.has(person.side));
    return { sides: blocks, rest: groupEventPeople(rest, lang) };
}

function presentEvent(raw, lang) {
    const people = (raw.people || []).map(person => ({
        ...person,
        name: localize(person.name, lang), relation: localize(person.relation, lang), note: localize(person.note, lang),
    }));
    return {
        ...raw,
        title: localize(raw.title, lang),
        searchExpressions: (raw.linkExpressions || []).map(item => item.text).join(' '),
        // {{indicator:…}} tokens become the figure in force (indicators.js).
        question: expandIndicators(localize(raw.question, lang), lang),
        blurb: expandIndicators(localize(raw.blurb, lang), lang),
        summary: expandIndicators(localize(raw.summary, lang), lang),
        body: expandIndicators(localize(raw.body, lang), lang),
        outcome: expandIndicators(localize(raw.outcome, lang), lang),
        timeline: (raw.timeline || []).map(item => ({
            date: formatPeriod(item.period, lang), period: item.period,
            title: localize(item.title, lang), body: expandIndicators(localize(item.body, lang), lang),
            // Country tags (event-countries.js): flags beside the date, and
            // the chip row when the timeline spans more than one country.
            countries: timelineCountries(item.country),
        })),
        countryFilter: countryFilter(raw.timeline, lang),
        people,
        peopleGroups: groupEventPeople(people, lang),
        peopleBySide: groupEventPeopleBySide(people, raw.sides, lang),
    };
}

const escHtml = text => String(text).replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));

function placeEventPlates(bodyHtml, brief, control, event, lang, svgs) {
    if (!bodyHtml) return bodyHtml;
    const mentions = JSON.stringify([event, brief && brief.plates]);
    const plates = new Map(((brief && brief.plates) || []).map(plate => [plate.id, plate]));
    const en = lang === 'en';
    return bodyHtml.replace(/<p>\s*\[\[map:([a-z0-9][a-z0-9-]*)\]\]\s*<\/p>/g, (match, id) => {
        const plate = plates.get(id);
        if (!plate) return '';
        const phase = control ? phaseIndexForPoint(control.phases, plate.at) : null;
        const drawn = renderPlateSvg(event.locations, lang,
            control ? { ...control, phases: [control.phases[phase]] } : null, plate, `${event.id}-${id}`, mentions);
        if (!drawn) return '';
        svgs[id] = drawn.svg;
        const src = `${en ? '/en' : ''}/commulingo/events/${event.id}/map?plate=${id}`;
        const caption = plate.caption ? `<span>${escHtml(localize(plate.caption, lang))}</span>` : '';
        const legend = control ? `<ul class="commu-event-control-legend">${(presentEventControl(control, lang).sides).map(side =>
            `<li><i class="is-${side.tone}${side.overlay ? ' is-hatch' : ''}" aria-hidden="true"></i>${escHtml(side.label)}</li>`).join('')}</ul>` : '';
        return `<figure class="commu-event-plate" id="plate-${id}">`
            + `<div class="commu-event-map commu-event-plate-map" data-plate-src="${src}" style="aspect-ratio:${drawn.width} / ${drawn.height}">`
            + `<div class="site-loading"><span aria-hidden="true" class="is-head"></span><span aria-hidden="true"></span><span aria-hidden="true" class="is-short"></span>`
            + `<p class="visually-hidden" role="status">${en ? 'Loading the map…' : '지도를 불러오는 중…'}</p></div></div>`
            + `<figcaption><strong>${escHtml(formatPeriod({ start: plate.at }, lang))} · ${escHtml(localize(plate.title, lang))}</strong>${caption}${legend}</figcaption></figure>`;
    });
}

// The war layout's body: each `<h2 id="body-N">` part becomes a block of its
// own. A part with a map date carries the phase and a 「지도」 button (the
// client moves the map there, commulingo-event-war.js); a memoir part is a
// folded <details> whose heading row opens it; a list straight under the
// heading is the part's key points. A memoir part shows no key points: the
// box holds only the telling itself (owner, 2026-12-01: the summary
// sentences made the box too long).
function wrapWarSections(bodyHtml, sections, lang) {
    const en = lang === 'en';
    const chunks = bodyHtml.split(/(?=<h2 id="body-\d+">)/);
    const lead = /^<h2 id="body-\d+">/.test(chunks[0]) ? '' : chunks.shift();
    return lead + chunks.map((chunk, i) => {
        const section = sections[i] || {};
        const end = chunk.indexOf('</h2>') + '</h2>'.length;
        const heading = chunk.slice(0, end);
        const rest = chunk.slice(end).replace(/^\s*<ul>/, '<ul class="commu-event-sec-points">');
        const phase = section.phase === undefined ? '' : ` data-control-phase="${section.phase}"`;
        if (section.kind === 'memoir') {
            const tag = `<span class="commu-event-sec-tag">${en ? 'Memoir' : '회고'}</span>`;
            const telling = rest.replace(/^<ul class="commu-event-sec-points">[\s\S]*?<\/ul>\s*/, '');
            return `<details class="commu-event-sec is-memoir" data-sec="${section.id}"${phase}>`
                + `<summary class="commu-event-sec-head">${heading}${tag}</summary>${telling}`
                + `<button type="button" class="commu-event-sec-fold" data-sec-fold hidden>${en ? 'Fold' : '접기'}</button></details>`;
        }
        const button = phase
            ? `<button type="button" class="commu-event-sec-map" data-sec-map hidden>${en ? 'Map' : '지도'}</button>` : '';
        return `<section class="commu-event-sec" data-sec="${section.id}"${phase}>`
            + `<div class="commu-event-sec-head">${heading}${button}</div>${rest}</section>`;
    }).join('');
}

// Pure half of the event panel (presented event with linkified prose +
// prev/next neighbors): a function of the events snapshot, the terms snapshot
// (same-subject exclusion), the data documents (map phases) and the link
// indexes, so it renders once per data
// refresh per language — mirroring personBodyMemo in commulingo.js. Related
// terms/docs/genealogies/reports refresh on their own cadences and stay
// per-request.
const eventPanelMemo = new WeakMap(); // indexes -> { eventsRef, termsRef, figuresRef, byId: Map }

// Everything the event half of a page needs. Exported so the glossary route can
// render this panel beside its own when the two entries are the same subject:
// the reader switches between concept and narrative without leaving the page,
// and nothing has to be copied from one record into the other.
async function buildEventPanel(eventId, lang) {
    const events = await loadCommuLingoHistoryEvents();
    const terms = await loadCommuLingoTerms();
    const indexes = await getLinkIndexes(lang);
    // Prose expands {{indicator:…}} tokens, so a new figure in force
    // rebuilds every panel. The map's control phases are the data document
    // event-control/<id>: an unchanged document keeps its content object, so
    // each panel checks only its own and other document writes (courses,
    // genealogy) leave it cached.
    const figures = indicatorsRef();
    let memo = eventPanelMemo.get(indexes);
    if (!memo || memo.eventsRef !== events || memo.termsRef !== terms || memo.figuresRef !== figures) {
        memo = { eventsRef: events, termsRef: terms, figuresRef: figures, byId: new Map() };
        eventPanelMemo.set(indexes, memo);
    }
    const control = loadEventControl(eventId);
    const accounts = loadEventAccounts(eventId);
    const brief = loadEventBrief(eventId);
    let pure = memo.byId.get(eventId);
    if (pure && (pure.control !== control || pure.accounts !== accounts || pure.brief !== brief)) pure = null;
    if (!pure) {
        const index = events.findIndex(event => event.id === eventId);
        if (index === -1) return null; // unknown ids stay uncached — crawler noise must not grow the map
        const paired = terms.find(item => item.sameSubjectEvent && item.sameSubjectEvent.id === eventId);
        // Dictionary links inside the event's own prose, on the shared policy
        // (linkify.js). One linker for the article, so a term named in the
        // body and again in four timeline entries is a link once, at its
        // first mention. The summary gets a linker of its own:
        // a person met in the summary and again halfway down the body would
        // otherwise be linked only up top, and a reader who reaches the name
        // mid-article would have to scroll back to find who it is. The event
        // itself is excluded, and so is the glossary entry that is the same
        // subject: that entry's panel is the other half of this page, so
        // linking its name would point the reader at the tab they are
        // already on.
        const linkerOptions = {
            surface: 'event',
            exclude: { event: eventId, term: paired ? paired.id : '' },
            blockStrings: events[index].noAutoLink,
            pageTerms: (events[index].termLinks || []).filter(link => link.lang === lang),
            pagePeople: pagePeopleFor(events[index].personLinks, lang),
            personPage: createPersonPageResolver({
                period: pagePeriod(events[index].startYear, events[index].endYear),
                related: events[index].people.map(person => person.id),
            }),
        };
        const ledeLinker = createLinker(indexes, linkerOptions);
        const linker = createLinker(indexes, linkerOptions);
        const link = text => linker.plain(text);
        const event = presentEvent(events[index], lang);
        // Campaign-map numbering: the row keeps the same ①②… number its
        // geometry wears on the map (numberedGeos is the one numbering pass).
        const { locations, timeline } = events[index];
        const geoNums = new Map(numberedGeos(locations, timeline).map(g => [g.index, g.num]));
        // A city-scale event has no numbers; its rows name their sites
        // (Lubyanka, the Kremlin) in words instead.
        const places = new Map(isCityScale(locations, timeline)
            ? timelineGeos(timeline).map(g => [g.index, localize(g.geo.label, lang)]).filter(([, name]) => name)
            : []);
        // Territorial-control phases, when the event has them: each row
        // carries the phase in force at its date, so the map can follow it.
        event.timeline = event.timeline.map((item, i) => ({
            ...item,
            ...(geoNums.has(i) ? { geoNum: geoNums.get(i) } : {}),
            ...(places.has(i) ? { place: places.get(i) } : {}),
            ...(control ? { controlPhase: phaseIndexForPeriod(control.phases, item.period) } : {}),
            flagsHtml: flagsHtml(item.countries, lang, { linked: true }),
        }));
        event.hasCountryFilter = event.countryFilter.length > 0;
        // Reading order, so the first mention that links is the first one a
        // reader reaches. The panel lays the page out two ways, and this must
        // follow it: with a body, article then consequences then timeline;
        // without one, the timeline leads and consequences close.
        // These carry the rendered prose the panel prints with <%- %>. The
        // panel has no escaped fallback on purpose: a caller that forgets them
        // should show 'undefined', not print the raw text unescaped.
        // A source given as a site path links to that page under its title;
        // the rest keep the template's own handling (URL or plain citation).
        event.sourceItems = event.sources.map(source => (isSitePathSource(source)
            ? presentSitePathSource(String(source).trim(), lang) : { raw: source }));
        // The stored question (question_ko/en) is kept but no longer shown
        // (owner, 2026-11-28): the summary is the event's introduction, and a
        // question line had grown in places into a list of the body's own
        // headings. Linking it would spend first mentions the summary needs.
        event.summaryHtml = ledeLinker.plain(event.summary);
        const linkTimeline = () => {
            event.timeline = event.timeline.map(item => ({ ...item, bodyHtml: link(item.body) }));
        };
        if (!event.body) linkTimeline();
        // Markdown in, linked HTML out — the glossary body path (commulingo-terms.js).
        // Events written before the curator lane have none, and then the panel
        // skips the section entirely.
        // Section country markers come off the headings before rendering
        // (event-countries.js) and rejoin them as flags in the h2 pass below.
        const split = splitSectionCountries(event.body);
        event.bodyHtml = event.body ? linker.html(citationMarkers(renderMarkdown(split.markdown))) : '';
        // Anchor every `## ` part of the body and collect the contents list from
        // the same pass, so the two can never disagree about what is on the page.
        event.bodySections = [];
        if (event.bodyHtml) {
            event.bodyHtml = event.bodyHtml.replace(/<h2>([\s\S]*?)<\/h2>/g, (match, inner) => {
                const id = `body-${event.bodySections.length + 1}`;
                const codes = split.sections[event.bodySections.length];
                const flags = flagsHtml(codes, lang);
                const flagsSpan = flags ? `<span class="commu-section-flags">${flags}</span>` : '';
                const linkedFlags = flags ? `<span class="commu-section-flags">${flagsHtml(codes, lang, { linked: true })}</span>` : '';
                // The heading may already hold dictionary links from linkify;
                // the contents entry takes the text and leaves the markup behind,
                // because a link inside a link does not nest. The text is still
                // HTML-escaped from the markdown pass, and the template escapes
                // again, so decode it here or a quoted heading reads &quot;.
                event.bodySections.push({ id, label: decodeEntities(inner.replace(/<[^>]+>/g, '')).trim(), flagsHtml: flagsSpan });
                return `<h2 id="${id}">${linkedFlags}${inner}</h2>`;
            });
        }
        // Conflicting-accounts boxes ([[accounts:<id>]], event-accounts.js).
        event.bodyHtml = placeEventAccounts(event.bodyHtml, accounts, lang);
        event.outcomeHtml = link(event.outcome);
        if (event.body) linkTimeline();
        // The one map of the page, at the head of the 연표와 지도 section:
        // location markers, and the numbered campaign when the timeline
        // carries geometry. Rendered here so it rides the same per-snapshot
        // memo as the prose. hasCampaign gates the highlight script.
        const map = renderEventMapSvg(events[index].locations, lang, event.title, events[index].timeline, control, JSON.stringify(events[index]));
        event.mapSvg = map ? map.svg : '';
        event.control = map && control ? presentEventControl(control, lang) : null;
        event.hasCampaign = Boolean(event.mapSvg) && geoNums.size > 0;
        // A battle brief (event-brief.js) heads the page with the sides'
        // commanders and numbers, and with a map turns the page into the war
        // layout: the body's parts know the map date they belong to, and a
        // part retold from one memoir folds.
        // Decision plates ([[map:<id>]], event-brief.js): the figure goes
        // into the body with its caption, the drawing is kept for the map
        // route (routes/commulingo-events.js ?plate=) and fetched when the
        // reader reaches it. A token without a plate is dropped.
        event.plateSvgs = {};
        event.bodyHtml = placeEventPlates(event.bodyHtml, brief, control, events[index], lang, event.plateSvgs);
        event.brief = presentEventBrief(brief, events[index], lang);
        event.war = Boolean(event.brief && event.mapSvg && event.bodySections.length);
        if (event.war) {
            const parts = briefSections(brief, event.bodySections.length) || [];
            event.bodySections = event.bodySections.map((section, i) => {
                const part = parts[i] || {};
                const phase = control && part.at ? phaseIndexForPoint(control.phases, part.at) : null;
                return { ...section, kind: part.kind || '', ...(phase === null ? {} : { phase }) };
            });
            event.bodyHtml = wrapWarSections(event.bodyHtml, event.bodySections, lang);
        }
        const neighbor = offset => {
            const item = events[index + offset];
            return item ? { id: item.id, period: item.period, title: localize(item.title, lang) } : null;
        };
        event.relatedEvents = eventRelationsFor(events, eventId, lang);
        pure = { event, prevEvent: neighbor(-1), nextEvent: neighbor(1), control, accounts, brief };
        memo.byId.set(eventId, pure);
    }
    let relatedReports = [];
    try {
        relatedReports = await getReportsForEvent(eventId, lang);
    } catch (e) {
        console.error('commulingo event related reports:', e);
    }
    // Documents refresh independently of the event snapshot. Place readers
    // outside the event memo so edits to their text/visibility take effect too.
    const excerpts = docExcerptsFor('events', eventId, lang);
    return {
        event: { ...pure.event, docExcerptPlacement: placeEventDocExcerpts(pure.event.bodyHtml, excerpts, lang) },
        relatedTerms: await relatedTermsForEvent(eventId, lang),
        relatedDocs: relatedDocsFor('events', eventId, lang),
        excerpts,
        genealogies: genealogyLinksFor('event', eventId, lang),
        relatedReports,
        prevEvent: pure.prevEvent,
        nextEvent: pure.nextEvent,
    };
}

// The list page's presented events are a pure function of the snapshot and
// the language (the detail page has eventPanelMemo for the same reason).
// Pagination reads these records without mutating them.
const eventListMemo = new WeakMap(); // events snapshot -> Map(lang -> presented[]), with the figures it used

function presentedEventList(raw, lang) {
    let byLang = eventListMemo.get(raw);
    if (!byLang || byLang.figuresRef !== indicatorsRef()) {
        byLang = new Map();
        byLang.figuresRef = indicatorsRef();
        eventListMemo.set(raw, byLang);
    }
    let presented = byLang.get(lang);
    if (!presented) {
        presented = raw.map(event => presentEvent(event, lang));
        byLang.set(lang, presented);
    }
    return presented;
}


module.exports = { buildEventPanel, pairedTermIdFor, presentedEventList, groupEventPeopleBySide };
