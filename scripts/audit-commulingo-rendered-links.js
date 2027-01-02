#!/usr/bin/env node
// Inventory of the automatic links CommuLingo actually renders, read from a
// running server, so a change to the link engine or its data can be judged by
// what readers see rather than by regex estimates (audit-link-fires.js).
//
//   node scripts/audit-commulingo-rendered-links.js [--base URL] [--kinds people,terms,events,docs,lessons,books,reports]
//        [--lang ko|en|both] [--limit N] [--out file.json] [--exceptions file.json]
//        [--concurrency N] [--pace R] [--min-pause MS]
//   --pace R waits R times each response's own time (at least --min-pause ms)
//   before the next request, so the crawl takes at most 1/(1+R) of the
//   server's time and a slow cold page buys the readers a longer gap.
//   node scripts/audit-commulingo-rendered-links.js --diff before.json after.json [--json]
//   node scripts/audit-commulingo-rendered-links.js --suspects report.json [--json]
//   node scripts/audit-commulingo-rendered-links.js --dead report.json
//
// The page list comes from the server's sitemap. Paged reference documents are
// followed through ?p=. Course lessons come from catalog.json and each
// lesson's JSON, whose linked fields (…Html) are read as that lesson's page;
// a course's own page (books) carries its chapter summaries in the page's
// data script; research reports come from sitemap-reports.xml. A
// decision-history book links in the browser and is not covered. Only the engine's own anchors (class commu-*-link
// with a title) are collected; curated lists and the links a template writes
// itself (an event's commander table) are not automatic links.
//
// --exceptions takes the stored page exceptions
// (scripts/audit-commulingo-page-exceptions.js) and the crawl notes which of
// them no longer do anything; --dead lists those:
//   block-absent — a no_auto_link string the page's text no longer holds
//   pin-absent   — a mapped text the page no longer holds in that language
//   pin-unlinked — a mapped text the page holds, with no link to its target
//     (it may stand only where nothing links: a heading, a table label)
//
// --suspects hides what scripts/reviews/commulingo-link-suspects-reviewed.json
// lists as read and found right, so the daily list holds only new items.
'use strict';

const fs = require('fs');

const KINDS = ['people', 'terms', 'events', 'docs', 'lessons', 'books', 'reports'];
const ANCHOR_RE = /<a\b([^>]*\bclass="commu-(person|term|event|doc|topic)-link"[^>]*)>([\s\S]*?)<\/a>/g;
const CONTEXT = 40;

function arg(name, fallback) {
    const i = process.argv.indexOf(name);
    return i === -1 ? fallback : process.argv[i + 1];
}

function decode(text) {
    return text.replace(/&(amp|lt|gt|quot|#39|#x27|nbsp);/g, (m, e) => (
        { amp: '&', lt: '<', gt: '>', quot: '"', '#39': "'", '#x27': "'", nbsp: ' ' }[e]));
}

// Block tags end a passage for the linker (data/commulingo/html-fragments.js),
// so they show as ¶ here — a heading's last name is not followed by the next
// paragraph's first word; inline tags join words.
function plain(html) {
    return decode(html.replace(/<\/?(?:p|div|li|td|th|tr|h[1-6]|blockquote|section|article|br|hr)\b[^>]*>/gi, ' ¶ ')
        .replace(/<[^>]+>/g, '')).replace(/\s+/g, ' ');
}

// The body column only: navigation, footers and scripts are not prose.
function mainHtml(html) {
    const start = html.indexOf('<main');
    const end = html.lastIndexOf('</main>');
    const body = start === -1 ? html : html.slice(start, end === -1 ? undefined : end);
    return body.replace(/<(script|style)\b[\s\S]*?<\/\1>/g, '');
}

function extractLinks(page, html, fragment) {
    const body = fragment ? html : mainHtml(html);
    const out = [];
    for (const m of body.matchAll(ANCHOR_RE)) {
        const href = (m[1].match(/\bhref="([^"]+)"/) || [])[1] || '';
        const target = href.replace(/^\/en(?=\/)/, '').replace(/^\/commulingo\//, '');
        const before = plain(body.slice(Math.max(0, m.index - 400), m.index)).slice(-CONTEXT);
        const after = plain(body.slice(m.index + m[0].length, m.index + m[0].length + 400)).slice(0, CONTEXT);
        // The engine always writes a title; a template's own anchor has none.
        if (!/\btitle="/.test(m[1])) continue;
        const title = decode((m[1].match(/\btitle="([^"]*)"/) || [])[1] || '');
        out.push({ page, kind: m[2], target, text: plain(m[3]), title, before, after });
    }
    // Copied through JSON: a regex capture or a slice is a view that keeps
    // the whole page's HTML in memory, and a crawl holds every link to the
    // end, so it would hold every page it read (heap limit at ~2 GB).
    return JSON.parse(JSON.stringify(out));
}

const pacing = { ratio: 0, minPause: 0 };
const sleep = ms => new Promise(r => setTimeout(r, ms));
async function paced(started) {
    const wait = Math.max(pacing.minPause, pacing.ratio * (Date.now() - started));
    if (wait > 0) await sleep(wait);
}

async function fetchText(url) {
    for (let attempt = 0; attempt < 3; attempt++) {
        const started = Date.now();
        try {
            const res = await fetch(url, { redirect: 'manual' });
            if (res.status !== 200) { await paced(started); return { status: res.status, text: '' }; }
            const text = await res.text();
            await paced(started);
            return { status: 200, text };
        } catch (err) {
            if (attempt === 2) return { status: 0, text: '', error: err.message };
            await new Promise(r => setTimeout(r, 500));
        }
    }
    return { status: 0, text: '' };
}

async function pageList(base, kinds, langs) {
    const { text } = await fetchText(base + '/sitemap-commulingo.xml');
    const paths = new Set();
    for (const m of text.matchAll(/<loc>https?:\/\/[^/<]+(\/[^<]*)<\/loc>/g)) {
        const match = m[1].match(/^(\/en)?\/commulingo\/(people|terms|events|docs)\/[^/?#]+$/);
        if (!match || !kinds.includes(match[2])) continue;
        if (!langs.includes(match[1] ? 'en' : 'ko')) continue;
        paths.add(m[1]);
    }
    return [...paths].sort();
}

// Every linked string of a lesson payload, by language: the key path says
// which (…Html.ko, conceptBrief.en[…].textHtml).
function lessonFragments(value, lang, out) {
    if (typeof value === 'string') {
        if (lang && value.includes('class="commu-')) out.push({ lang, html: value });
    } else if (Array.isArray(value)) {
        value.forEach(item => lessonFragments(item, lang, out));
    } else if (value && typeof value === 'object') {
        for (const [key, item] of Object.entries(value)) lessonFragments(item, key === 'ko' || key === 'en' ? key : lang, out);
    }
    return out;
}

async function lessonList(base, kinds) {
    const { text } = await fetchText(base + '/commulingo/catalog.json');
    const lessons = [], books = [];
    try {
        for (const collection of JSON.parse(text).collections || []) {
            if (collection.id) books.push(collection.id);
            for (const chapter of collection.chapters || []) for (const lesson of chapter.lessons || []) if (lesson.id) lessons.push(lesson.id);
        }
    } catch { /* no catalog: no lessons */ }
    const paths = (ids, folder) => [...new Set(ids)].sort().map(id => '/commulingo/' + folder + '/' + encodeURIComponent(id));
    return (kinds.includes('lessons') ? paths(lessons, 'lesson') : []).concat(kinds.includes('books') ? paths(books, 'book') : []);
}

async function reportList(base, langs) {
    const { text } = await fetchText(base + '/sitemap-reports.xml');
    const paths = new Set();
    for (const m of text.matchAll(/<loc>https?:\/\/[^/<]+((\/en)?\/reports\/[^<?#]+)<\/loc>/g)) {
        if (langs.includes(m[2] ? 'en' : 'ko')) paths.add(m[1]);
    }
    return [...paths].sort();
}

async function crawl() {
    const base = arg('--base', 'http://127.0.0.1:3000').replace(/\/$/, '');
    const kinds = arg('--kinds', KINDS.join(',')).split(',');
    const langArg = arg('--lang', 'both');
    const langs = langArg === 'both' ? ['ko', 'en'] : [langArg];
    const limit = Number(arg('--limit', 0));
    const concurrency = Number(arg('--concurrency', 4));
    pacing.ratio = Number(arg('--pace', 0));
    pacing.minPause = Number(arg('--min-pause', 0));
    const outFile = arg('--out', '');
    let paths = await pageList(base, kinds, langs);
    if (kinds.includes('lessons') || kinds.includes('books')) paths = paths.concat(await lessonList(base, kinds));
    if (kinds.includes('reports')) paths = paths.concat(await reportList(base, langs));
    if (limit) paths = paths.slice(0, limit);
    const links = [];
    const failures = [];
    let next = 0, done = 0;
    // Page exceptions by Korean path; `seen` gathers each page's text by
    // language (a paged document's pages together).
    const exceptionFile = arg('--exceptions', '');
    const exceptions = new Map((exceptionFile ? JSON.parse(fs.readFileSync(exceptionFile, 'utf8')) : []).map(row => [row.path, row]));
    const seen = new Map();
    const note = (path, text) => {
        const key = path.replace(/^\/en(?=\/)/, '').replace(/\?.*$/, '');
        if (!exceptions.has(key)) return;
        const lang = path.startsWith('/en/') ? 'en' : 'ko';
        const entry = seen.get(key) || seen.set(key, {}).get(key);
        entry[lang] = (entry[lang] || '') + ' ' + plain(mainHtml(text));
    };
    async function visit(path) {
        const first = await fetchText(base + path);
        if (first.status !== 200) { failures.push({ path, status: first.status }); return; }
        if (/^\/commulingo\/(?:lesson|book)\//.test(path)) {
            // A lesson is JSON; a book page carries its data in a script.
            const book = path.startsWith('/commulingo/book/');
            const source = book ? (first.text.match(/<script id="commulingo-data"[^>]*>([\s\S]*?)<\/script>/) || [])[1] : first.text;
            // A decision-history book has no data script: nothing to read.
            if (book && !source) return;
            let payload = null;
            try { payload = JSON.parse(source); } catch { failures.push({ path, status: 'not json' }); return; }
            for (const { lang, html } of lessonFragments(payload, '', [])) {
                if (langs.includes(lang)) links.push(...extractLinks((lang === 'en' ? '/en' : '') + path, html, true));
            }
            return;
        }
        links.push(...extractLinks(path, first.text));
        note(path, first.text);
        // Paged documents: the pager carries ?p=N links up to the last page.
        // Only documents page; a ?p= inside another page's prose (a cited
        // URL) is not a pager.
        const pages = /\/docs\//.test(path) ? [...first.text.matchAll(/[?&]p=(\d+)/g)].map(m => Number(m[1])) : [];
        const total = pages.length ? Math.max(...pages) : 1;
        for (let p = 2; p <= total; p++) {
            const res = await fetchText(base + path + '?p=' + p);
            if (res.status !== 200) { failures.push({ path: path + '?p=' + p, status: res.status }); continue; }
            links.push(...extractLinks(path + '?p=' + p, res.text));
            note(path, res.text);
        }
    }
    async function worker() {
        while (next < paths.length) {
            const path = paths[next++];
            await visit(path);
            // Progress only on a terminal: the daily timer's journal keeps the totals line.
            if (++done % 500 === 0 && process.stderr.isTTY) process.stderr.write(`${done}/${paths.length}\n`);
        }
    }
    await Promise.all(Array.from({ length: concurrency }, worker));
    links.sort((a, b) => a.page.localeCompare(b.page) || a.target.localeCompare(b.target) || a.text.localeCompare(b.text));
    const report = { base, generatedAt: new Date().toISOString(), pages: paths.length, failures, links };
    if (exceptionFile) report.exceptions = { pages: seen.size, ...deadExceptions(exceptions, seen, links) };
    const json = JSON.stringify(report);
    if (outFile) fs.writeFileSync(outFile + '.tmp', json), fs.renameSync(outFile + '.tmp', outFile);
    else process.stdout.write(json + '\n');
    process.stderr.write(`pages=${paths.length} links=${links.length} failures=${failures.length}\n`);
}

// The exceptions of the crawled pages that do nothing there now. A block is
// read against every crawled language of the page, a mapping against its own
// (a document's has none: any).
function deadExceptions(exceptions, seen, links) {
    const linked = new Set(links.map(link => link.page.replace(/\?.*$/, '') + ' ' + link.target));
    const { isLinkHub } = require('../data/commulingo/link-hubs');
    // As a word of its own: Bund is not in Bundist, nor 주의 in 사회주의.
    const holds = (page, text) => {
        for (let at = page.indexOf(text); at !== -1; at = page.indexOf(text, at + 1)) {
            if (!/[\p{L}\p{N}]/u.test(page.charAt(at - 1)) && !/[A-Za-z0-9]/.test(page.charAt(at + text.length))) return true;
        }
        return false;
    };
    const dead = [];
    let blocks = 0, pins = 0;
    for (const [path, texts] of seen) {
        const row = exceptions.get(path);
        const langs = Object.keys(texts);
        for (const text of row.blocks || []) {
            blocks++;
            if (!langs.some(lang => holds(texts[lang], text))) dead.push({ page: path, state: 'block-absent', text });
        }
        for (const pin of row.pins || []) {
            const own = pin.lang ? langs.filter(lang => lang === pin.lang) : langs;
            if (!own.length) continue;
            pins++;
            // A hub stays plain by design; the mapping still keeps the word
            // from another entry.
            const [folder, id] = pin.target.split('/');
            const hub = folder === 'terms' && isLinkHub('term', id);
            const held = own.filter(lang => holds(texts[lang], pin.text));
            if (!held.length) dead.push({ page: path, state: 'pin-absent', lang: pin.lang, text: pin.text, target: pin.target });
            else if (!hub && !held.some(lang => linked.has((lang === 'en' ? '/en' : '') + path + ' ' + pin.target))) {
                dead.push({ page: path, state: 'pin-unlinked', lang: pin.lang, text: pin.text, target: pin.target });
            }
        }
    }
    dead.sort((a, b) => a.state.localeCompare(b.state) || a.page.localeCompare(b.page) || a.text.localeCompare(b.text));
    return { blocks, pins, dead };
}

function dead(file) {
    const found = JSON.parse(fs.readFileSync(file, 'utf8')).exceptions;
    if (!found) { console.log('no exceptions in this report (crawl with --exceptions)'); return; }
    const states = ['block-absent', 'pin-absent', 'pin-unlinked'];
    console.log(`pages=${found.pages} blocks=${found.blocks} pins=${found.pins} ` + states.map(state => state + '=' + found.dead.filter(d => d.state === state).length).join(' '));
    for (const state of states) {
        const rows = found.dead.filter(d => d.state === state);
        if (!rows.length) continue;
        console.log(state + ':');
        rows.forEach(d => console.log(`  ${d.page}  ${d.lang ? d.lang + ' ' : ''}[${d.text}${d.target ? ' → ' + d.target : ''}]`));
    }
}

// A link is identified by where it is and what it points at; its context only
// helps the reviewer.
function diff(beforeFile, afterFile) {
    const load = file => JSON.parse(fs.readFileSync(file, 'utf8'));
    const key = l => [l.page, l.target, l.text].join('\t');
    const before = load(beforeFile), after = load(afterFile);
    // Repeated links (one per document section) are told apart by their order.
    const keyed = links => {
        const count = new Map();
        return new Map(links.map(l => {
            const k = key(l), n = (count.get(k) || 0) + 1;
            count.set(k, n);
            return [k + '\t' + n, l];
        }));
    };
    const a = keyed(before.links), b = keyed(after.links);
    const removed = [...a].filter(([k]) => !b.has(k)).map(([, l]) => l);
    const added = [...b].filter(([k]) => !a.has(k)).map(([, l]) => l);
    if (process.argv.includes('--json')) {
        process.stdout.write(JSON.stringify({ removed, added }) + '\n');
        return;
    }
    const show = l => `  ${l.page}  [${l.text} → ${l.target}]  …${l.before}⟨${l.text}⟩${l.after}…`;
    console.log(`before=${before.links.length} after=${after.links.length} removed=${removed.length} added=${added.length}`);
    console.log('removed:'); removed.forEach(l => console.log(show(l)));
    console.log('added:'); added.forEach(l => console.log(show(l)));
}

// Links that read like a mislink, from a collected report. For people the
// shared name rules (public/js/commulingo-name-context.js) refuse the first
// three on every surface, so any hit there is a regression or a surface that
// bypasses them. The other two are review lists, not errors:
//   preceded-by-name — an English given name the dictionary does not know
//     (Gregory Grossman, Joan Malleson) in front of a surname it links.
//     A roman numeral or the last word of a linked title is not one.
//     Correct spelling variants (Lev Trotsky) show up there too.
//   glued-tail — a Korean term, event or document name running on into more
//     letters that are no particle (뉴레프트|리뷰, 프랑스 혁명|력). Ordinary
//     derivations (무정부주의|자, 집단화|된) are not listed.
// What a reviewer has read and found right is kept in REVIEWED and hidden.
const REVIEWED = require('path').join(__dirname, 'reviews', 'commulingo-link-suspects-reviewed.json');
// What may follow a term without changing what it names: a derivational
// suffix (then only particles), a verb made from it, or a copula ending the
// name rules do not list.
const DERIVED_SUFFIX = /^(?:주의자|주의|론자|자|원|장|론|사|화|파|계|식|군|기|적|상|직|권|법|령|안|량|율|률)/;
const DERIVED_VERB = /^(?:하|한|할|함|했|해|된|되|됐|돼|될|됨|시키|시킨|시켰|당하|당한|당했|받|라|임|이냐|냐|이니|이지|이거나|이어야|입니|이었는지|였지|끼리|면)/;
function derivedTail(tail, koreanTail) {
    if (DERIVED_VERB.test(tail)) return true;
    const suffix = (tail.match(DERIVED_SUFFIX) || [''])[0];
    const rest = tail.slice(suffix.length);
    return Boolean(suffix) && (!rest || koreanTail(rest) || DERIVED_VERB.test(rest));
}

function reviewedSuspects() {
    let stored = {};
    try { stored = JSON.parse(fs.readFileSync(REVIEWED, 'utf8')); } catch { /* none yet */ }
    return {
        words: new Set(stored.notNames || []),
        keys: new Set(['preceded-by-name', 'followed-by-name', 'glued-tail'].flatMap(kind => stored[kind] || [])),
    };
}

function suspects(file) {
    const nameContext = require('../public/js/commulingo-name-context');
    const { precededByName } = require('../data/commulingo/person-page-links');
    const report = JSON.parse(fs.readFileSync(file, 'utf8'));
    const reviewed = reviewedSuspects();
    // Words the report itself shows to be no given name: the last word of
    // something a term, event or document link names (… Notebooks, …
    // Programme). A roman numeral (chapter II, Volume III) is none either.
    const named = new Set();
    for (const link of report.links) {
        if (link.kind === 'person' || !/^\/en\//.test(link.page)) continue;
        const last = (link.text.match(/(\p{Lu}[\p{L}'’-]*)[^\p{L}]*$/u) || [])[1];
        if (last) named.add(last);
    }
    const noGivenName = word => /^[IVXLC]+$/.test(word) || named.has(word) || reviewed.words.has(word);
    const found = [];
    let hidden = 0;
    for (const link of report.links) {
        const en = /^\/en\//.test(link.page);
        let kind = '', key = '';
        if (link.kind !== 'person') {
            if (en) continue;
            const tail = (link.after.match(/^[가-힣]+/) || [''])[0];
            // A closing quotation mark ends the name whatever follows it.
            if (!tail || /[』」》〉”’"']$/.test(link.text) || nameContext.koreanTail(tail) || derivedTail(tail, nameContext.koreanTail)) continue;
            kind = 'glued-tail';
            key = link.text + '|' + tail + ' → ' + link.target;
        } else {
            const text = link.before + link.text + link.after;
            const start = link.before.length, end = start + link.text.length;
            const single = !/\s/.test(link.text.trim());
            const fold = word => nameContext.normalize(word).normalize('NFD').replace(/\p{M}/gu, '');
            const own = { x: new Set((link.title || '').split(':')[0].split(/\s+/).map(fold).filter(Boolean)) };
            if (!nameContext.boundary(text, start, end, en)) kind = 'part-of-longer-word';
            else if (single && nameContext.namedAfter(text, end)) kind = 'named-after';
            // The report does not know the dictionary, so a hyphenated second
            // name (Molotov-Ribbentrop) counts as known here, as the linker
            // keeps it when the dictionary has that person.
            else if (!nameContext.standsAlone(text, start, end, { en, own, shortWords: { has: () => true } }, ['x'])) {
                // A page pin or an identity expression links on purpose; once
                // read, the link and the word after it go in the reviewed list.
                kind = 'followed-by-name';
                key = link.text + ' ' + ((link.after.match(/^\s*([\p{L}'’-]+)/u) || [])[1] || '') + ' → ' + link.target;
            }
            else if (en && single) {
                const word = (link.before.match(/(\p{Lu}[\p{L}.'’-]*)\s+$/u) || [])[1] || '';
                if (word && !/(?:['’]s|\.|['’”"])$/u.test(word) && precededByName(link.before) && !own.x.has(fold(word))) {
                    if (noGivenName(word)) { hidden++; continue; }
                    kind = 'preceded-by-name';
                    key = word + ' ' + link.text + ' → ' + link.target;
                }
            }
        }
        if (!kind) continue;
        if (key && reviewed.keys.has(key)) { hidden++; continue; }
        found.push({ ...link, suspect: kind, ...(key ? { key } : {}) });
    }
    if (process.argv.includes('--json')) {
        process.stdout.write(JSON.stringify(found) + '\n');
        return;
    }
    const kinds = ['part-of-longer-word', 'named-after', 'followed-by-name', 'preceded-by-name', 'glued-tail'];
    console.log('person links=' + report.links.filter(l => l.kind === 'person').length + ' '
        + kinds.map(kind => kind + '=' + found.filter(f => f.suspect === kind).length).join(' ')
        + ' reviewed-hidden=' + hidden);
    for (const kind of kinds) {
        const rows = found.filter(f => f.suspect === kind);
        if (!rows.length) continue;
        console.log(kind + ':');
        rows.forEach(l => console.log(`  ${l.page}  [${l.text} → ${l.target}]  …${l.before}⟨${l.text}⟩${l.after}…`));
    }
}

if (process.argv.includes('--dead')) {
    dead(process.argv[process.argv.indexOf('--dead') + 1]);
} else if (process.argv.includes('--suspects')) {
    suspects(process.argv[process.argv.indexOf('--suspects') + 1]);
} else if (process.argv.includes('--diff')) {
    const i = process.argv.indexOf('--diff');
    diff(process.argv[i + 1], process.argv[i + 2]);
} else {
    crawl().catch(err => { console.error(err); process.exit(1); });
}
