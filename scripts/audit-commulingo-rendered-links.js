#!/usr/bin/env node
// Inventory of the automatic links CommuLingo actually renders, read from a
// running server, so a change to the link engine or its data can be judged by
// what readers see rather than by regex estimates (audit-link-fires.js).
//
//   node scripts/audit-commulingo-rendered-links.js [--base URL] [--kinds people,terms,events,docs,lessons]
//        [--lang ko|en|both] [--limit N] [--out file.json]
//   node scripts/audit-commulingo-rendered-links.js --diff before.json after.json [--json]
//   node scripts/audit-commulingo-rendered-links.js --suspects report.json [--json]
//
// The page list comes from the server's sitemap. Paged reference documents are
// followed through ?p=. Course lessons come from catalog.json and each
// lesson's JSON, whose linked fields (…Html) are read as that lesson's page;
// a decision-history book links in the browser and is not covered. Only the engine's own anchors (class commu-*-link
// with a title) are collected; curated lists and the links a template writes
// itself (an event's commander table) are not automatic links.
//
// --suspects hides what scripts/reviews/commulingo-link-suspects-reviewed.json
// lists as read and found right, so the daily list holds only new items.
'use strict';

const fs = require('fs');

const KINDS = ['people', 'terms', 'events', 'docs', 'lessons'];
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
    return out;
}

async function fetchText(url) {
    for (let attempt = 0; attempt < 3; attempt++) {
        try {
            const res = await fetch(url, { redirect: 'manual' });
            if (res.status !== 200) return { status: res.status, text: '' };
            return { status: 200, text: await res.text() };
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

async function lessonList(base) {
    const { text } = await fetchText(base + '/commulingo/catalog.json');
    const ids = [];
    try {
        for (const collection of JSON.parse(text).collections || []) {
            for (const chapter of collection.chapters || []) for (const lesson of chapter.lessons || []) if (lesson.id) ids.push(lesson.id);
        }
    } catch { /* no catalog: no lessons */ }
    return [...new Set(ids)].sort().map(id => '/commulingo/lesson/' + encodeURIComponent(id));
}

async function crawl() {
    const base = arg('--base', 'http://127.0.0.1:3000').replace(/\/$/, '');
    const kinds = arg('--kinds', KINDS.join(',')).split(',');
    const langArg = arg('--lang', 'both');
    const langs = langArg === 'both' ? ['ko', 'en'] : [langArg];
    const limit = Number(arg('--limit', 0));
    const concurrency = Number(arg('--concurrency', 4));
    const outFile = arg('--out', '');
    let paths = await pageList(base, kinds, langs);
    if (kinds.includes('lessons')) paths = paths.concat(await lessonList(base));
    if (limit) paths = paths.slice(0, limit);
    const links = [];
    const failures = [];
    let next = 0, done = 0;
    async function visit(path) {
        const first = await fetchText(base + path);
        if (first.status !== 200) { failures.push({ path, status: first.status }); return; }
        if (path.startsWith('/commulingo/lesson/')) {
            let payload = null;
            try { payload = JSON.parse(first.text); } catch { failures.push({ path, status: 'not json' }); return; }
            for (const { lang, html } of lessonFragments(payload, '', [])) {
                if (langs.includes(lang)) links.push(...extractLinks((lang === 'en' ? '/en' : '') + path, html, true));
            }
            return;
        }
        links.push(...extractLinks(path, first.text));
        // Paged documents: the pager carries ?p=N links up to the last page.
        // Only documents page; a ?p= inside another page's prose (a cited
        // URL) is not a pager.
        const pages = /\/docs\//.test(path) ? [...first.text.matchAll(/[?&]p=(\d+)/g)].map(m => Number(m[1])) : [];
        const total = pages.length ? Math.max(...pages) : 1;
        for (let p = 2; p <= total; p++) {
            const res = await fetchText(base + path + '?p=' + p);
            if (res.status !== 200) { failures.push({ path: path + '?p=' + p, status: res.status }); continue; }
            links.push(...extractLinks(path + '?p=' + p, res.text));
        }
    }
    async function worker() {
        while (next < paths.length) {
            const path = paths[next++];
            await visit(path);
            if (++done % 500 === 0) process.stderr.write(`${done}/${paths.length}\n`);
        }
    }
    await Promise.all(Array.from({ length: concurrency }, worker));
    links.sort((a, b) => a.page.localeCompare(b.page) || a.target.localeCompare(b.target) || a.text.localeCompare(b.text));
    const report = { base, generatedAt: new Date().toISOString(), pages: paths.length, failures, links };
    const json = JSON.stringify(report);
    if (outFile) fs.writeFileSync(outFile + '.tmp', json), fs.renameSync(outFile + '.tmp', outFile);
    else process.stdout.write(json + '\n');
    process.stderr.write(`pages=${paths.length} links=${links.length} failures=${failures.length}\n`);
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
//     Correct spelling variants (Lev Trotsky) show up there too.
//   glued-tail — a Korean term, event or document name running on into more
//     letters that are no particle (뉴레프트|리뷰, 프랑스 혁명|력). Ordinary
//     derivations (무정부주의|자, 집단화|된) are not listed.
// What a reviewer has read and found right is kept in REVIEWED and hidden.
const REVIEWED = require('path').join(__dirname, 'reviews', 'commulingo-link-suspects-reviewed.json');
// What may follow a term without changing what it names: a derivational
// suffix (then only particles), a verb made from it, or a copula ending the
// name rules do not list.
const DERIVED_SUFFIX = /^(?:주의자|주의|론자|자|원|장|론|사|화|파|계|식|군|기|적|상|직|권|법|령|안)/;
const DERIVED_VERB = /^(?:하|한|할|함|했|해|된|되|됐|돼|될|됨|시키|시킨|시켰|당하|당한|당했|받|라|임|이냐|냐|이니|이지|이거나|이어야|입니|이었는지|였지|끼리)/;
function derivedTail(tail, koreanTail) {
    if (DERIVED_VERB.test(tail)) return true;
    const suffix = (tail.match(DERIVED_SUFFIX) || [''])[0];
    return Boolean(suffix) && (tail.length === suffix.length || koreanTail(tail.slice(suffix.length)));
}

function reviewedSuspects() {
    let stored = {};
    try { stored = JSON.parse(fs.readFileSync(REVIEWED, 'utf8')); } catch { /* none yet */ }
    return {
        words: new Set(stored.notNames || []),
        keys: new Set([...(stored['preceded-by-name'] || []), ...(stored['glued-tail'] || [])]),
    };
}

function suspects(file) {
    const nameContext = require('../public/js/commulingo-name-context');
    const { precededByName } = require('../data/commulingo/person-page-links');
    const report = JSON.parse(fs.readFileSync(file, 'utf8'));
    const reviewed = reviewedSuspects();
    const found = [];
    let hidden = 0;
    for (const link of report.links) {
        const en = /^\/en\//.test(link.page);
        let kind = '', key = '';
        if (link.kind !== 'person') {
            if (en) continue;
            const tail = (link.after.match(/^[가-힣]+/) || [''])[0];
            if (!tail || nameContext.koreanTail(tail) || derivedTail(tail, nameContext.koreanTail)) continue;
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
            else if (!nameContext.standsAlone(text, start, end, { en, own, shortWords: { has: () => true } }, ['x'])) kind = 'followed-by-name';
            else if (en && single) {
                const word = (link.before.match(/(\p{Lu}[\p{L}.'’-]*)\s+$/u) || [])[1] || '';
                if (word && !/(?:['’]s|\.)$/u.test(word) && precededByName(link.before) && !own.x.has(fold(word))) {
                    if (reviewed.words.has(word)) { hidden++; continue; }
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

if (process.argv.includes('--suspects')) {
    suspects(process.argv[process.argv.indexOf('--suspects') + 1]);
} else if (process.argv.includes('--diff')) {
    const i = process.argv.indexOf('--diff');
    diff(process.argv[i + 1], process.argv[i + 2]);
} else {
    crawl().catch(err => { console.error(err); process.exit(1); });
}
