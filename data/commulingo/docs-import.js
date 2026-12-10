const { assertLinkExpressions } = require('./link-expressions');
const { assertHeadword, assertAliases } = require('./headword-validation');

// Import/registry mutations for CommuLingo reference documents. Shared by
// scripts/import-commulingo-doc.js (CLI), scripts/commulingo-docs.js and the
// admin API, so all produce identical fragments and entries. They are stored
// in the database (docs-db.js); read-side serving lives in docs-store.js;
// format rules in data/commulingo/docs/README.md.
const { docRefId } = require('./docs-store');
const { sanitizeDocHtml } = require('./doc-sanitize');
const { writeDocs, readDocRow, checkStructure, loadKnownRefs, storedEntry } = require('./docs-db');
const { normalizeKoreanFields } = require('./korean-quotes');

function badRequest(message) {
    const err = new Error(message);
    err.status = 400;
    return err;
}

function stripTags(html) {
    return html.replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
}

// Pull the readable content out of a full HTML document: body inner if
// present, minus styles/scripts/head noise, unwrapped from <main>.
function extractFragment(raw) {
    const warnings = [];
    let html = String(raw).replace(/\r\n/g, '\n');

    const bodyMatch = html.match(/<body[^>]*>([\s\S]*?)<\/body>/i);
    if (bodyMatch) html = bodyMatch[1];

    const drops = [
        [/<style[\s\S]*?<\/style>/gi, 'style block'],
        [/<script[\s\S]*?<\/script>/gi, 'script block'],
        [/<link[^>]*>/gi, 'link tag'],
        [/<meta[^>]*>/gi, 'meta tag'],
    ];
    drops.forEach(([re, label]) => {
        const found = html.match(re);
        if (found) {
            warnings.push(`removed ${found.length} ${label}(s)`);
            html = html.replace(re, '');
        }
    });

    // Unwrap a single top-level <main> (the old static docs used one).
    const mainMatch = html.match(/^\s*<main[^>]*>([\s\S]*)<\/main>\s*$/i);
    if (mainMatch) html = mainMatch[1];

    ['nav', 'header', 'footer'].forEach(tag => {
        if (new RegExp(`<${tag}[\\s>]`, 'i').test(html)) {
            warnings.push(`contains a <${tag}> element — check it belongs to the document, not site chrome`);
        }
    });
    const active = html.match(/\son[a-z]+\s*=|javascript:|<(?:iframe|object|embed|form|input|button|svg|math)\b/gi);
    if (active) warnings.push(`removed ${active.length} active-content item(s) (event handlers, script URLs, embeds, forms)`);
    html = sanitizeDocHtml(html);

    const inlineStyles = html.match(/\sstyle="/g);
    if (inlineStyles) warnings.push(`contains ${inlineStyles.length} inline style attribute(s) — reader CSS may not apply cleanly`);

    html = html.trim();
    if (!/^<article[\s>]/i.test(html)) {
        html = `<article>\n${html}\n</article>`;
        warnings.push('content was not wrapped in <article> — wrapped it');
    }
    return { html: `${html}\n`, warnings };
}

// Preview of what docs-store's TOC builder will harvest (first h1 = title,
// excluded). Lets callers spot junk headings before publishing.
function harvestTocPreview(html) {
    const toc = [];
    let seenTitle = false;
    html.replace(/<h([12])[^>]*>([\s\S]*?)<\/h\1>/g, (match, level, inner) => {
        if (level === '1' && !seenTitle) {
            seenTitle = true;
            return match;
        }
        toc.push({ level: Number(level), text: stripTags(inner) });
        return match;
    });
    return toc;
}

function langPair(value, fallback) {
    const base = fallback || { ko: '', en: '' };
    if (!value || typeof value !== 'object') return { ko: base.ko || '', en: base.en || '' };
    return {
        ko: typeof value.ko === 'string' ? value.ko : base.ko || '',
        en: typeof value.en === 'string' ? value.en : base.en || '',
    };
}

// People, terms and events are stored as bare dictionary ids. A name sent along
// with one ({ id, name }) is accepted and dropped: the dictionaries own their
// headwords and the reader gets them from there (docs-refs.js), so a copy kept
// here could only ever go stale.
function normalizeRefs(refs, label) {
    if (!Array.isArray(refs)) return [];
    return refs.map(ref => {
        const id = docRefId(ref);
        if (!id || !/^[a-z0-9-]+$/.test(id)) {
            throw badRequest(`${label} entries need an id of lowercase letters, digits, hyphens`);
        }
        return id;
    });
}

// Canonical field order for manifest entries, applied on every write
// (doc-entry.js also lists the fields kept as they are).
const CANONICAL_FIELDS = new Set(require('./doc-entry').CANONICAL_FIELDS);
const { RETIRED_FIELDS } = require('./doc-entry');

// `defaults: false` leaves `addedAt` alone when the entry has none: an entry
// being re-stored is not being added today, and the updates feed reads that
// date (services/commulingo-updates.js).
function canonicalEntry(entry, { defaults = true } = {}) {
    const out = {
        id: entry.id,
        docLang: entry.docLang || 'ko',
        title: langPair(entry.title),
        description: langPair(entry.description),
        kind: langPair(entry.kind, { ko: '이론·논설', en: 'Theory & essays' }),
    };
    if (entry.summary !== undefined) {
        out.summary = langPair(entry.summary);
        for (const lang of ['ko', 'en']) {
            const limit = lang === 'ko' ? 160 : 360;
            if ([...out.summary[lang]].length > limit) throw badRequest(`summary.${lang} must be at most ${limit} characters`);
        }
    }
    normalizeKoreanFields(out, ['title', 'description', 'summary']);
    for (const lang of ['ko', 'en']) assertHeadword(out.title[lang], `title.${lang}`, { allowEmpty: lang === 'en' });
    if (entry.linkExpressions !== undefined) {
        assertLinkExpressions(entry.linkExpressions);
        out.linkExpressions = entry.linkExpressions;
    }
    if (entry.aliases !== undefined) {
        assertAliases(entry.aliases);
        out.aliases = entry.aliases;
    }
    if (entry.noAutoLink !== undefined) {
        require('./doc-entry').assertNoAutoLink(entry.noAutoLink);
        out.noAutoLink = entry.noAutoLink;
    }
    if (entry.personLinks !== undefined) {
        require('./doc-person-links').validatePersonLinks(entry.personLinks);
        out.personLinks = entry.personLinks;
    }
    // Words this document links to one glossary entry though the corpus
    // leaves them unlinked: [{text, termId, reason}] (page-person-links.js).
    if (entry.termLinks !== undefined) {
        require('./page-person-links').assertPageLinks(entry.termLinks, 'termLinks', 'termId', { withLang: false });
        const blocked = new Set(require('./doc-entry').noAutoLinkStrings(out.noAutoLink));
        for (const link of entry.termLinks) if (blocked.has(link.text)) throw Object.assign(new Error(`termLinks: "${link.text}" is in this document's noAutoLink`), { status: 400 });
        if (entry.termLinks.length) out.termLinks = entry.termLinks;
    }
    // The same for a name several events share: [{text, eventId, reason}].
    if (entry.eventLinks !== undefined) {
        require('./page-person-links').assertPageLinks(entry.eventLinks, 'eventLinks', 'eventId', { withLang: false });
        const blocked = new Set(require('./doc-entry').noAutoLinkStrings(out.noAutoLink));
        for (const link of entry.eventLinks) if (blocked.has(link.text)) throw Object.assign(new Error(`eventLinks: "${link.text}" is in this document's noAutoLink`), { status: 400 });
        if (entry.eventLinks.length) out.eventLinks = entry.eventLinks;
    }
    for (const field of ['date', 'updatedAt']) {
        if (entry[field] !== undefined) out[field] = entry[field];
    }
    // 번역·편집 정보 as fields (doc-bibliography.js); null drops it.
    if (entry.bibliography !== undefined && entry.bibliography !== null) {
        out.bibliography = require('./doc-bibliography').normalizeBibliography(entry.bibliography);
    }
    if (Array.isArray(entry.tocExclude) && entry.tocExclude.length) out.tocExclude = entry.tocExclude.map(String);
    // authors: person ids of who wrote the document, in byline order (the
    // byline in the body stays the displayed credit). An author is a person
    // the document belongs with, so people carries every author too.
    const authors = [...new Set(normalizeRefs(entry.authors, 'authors'))];
    if (authors.length) out.authors = authors;
    const people = normalizeRefs(entry.people, 'people');
    out.people = [...people, ...authors.filter(id => !people.includes(id))];
    const terms = normalizeRefs(entry.terms, 'terms');
    if (terms.length) out.terms = terms;
    const events = normalizeRefs(entry.events, 'events');
    if (events.length) out.events = events;
    if (entry.addedAt || defaults) out.addedAt = entry.addedAt || new Date().toISOString().slice(0, 10);
    return out;
}

// Convert raw HTML into a fragment + entry. Writes both unless dryRun.
// `overrides` may carry any entry fields (title, source, …).
async function importDoc({ rawHtml, id, dryRun, force, overrides = {}, actor = 'unknown', note, allowStructureIssues = false }) {
    if (typeof id !== 'string' || !/^[a-z0-9-]+$/.test(id)) throw badRequest('id must be lowercase letters, digits, hyphens');
    if (typeof rawHtml !== 'string' || !rawHtml.trim()) throw badRequest('html content is empty');

    const { html, warnings } = extractFragment(rawHtml);

    const titleTag = String(rawHtml).match(/<title[^>]*>([\s\S]*?)<\/title>/i);
    const firstH1 = html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/i);
    const fallbackTitle = titleTag ? stripTags(titleTag[1]) : firstH1 ? stripTags(firstH1[1]) : id;

    const existing = await readDocRow(id);
    if (existing && !force) {
        if (!dryRun) {
            const err = new Error(`doc "${id}" already exists (use force to overwrite)`);
            err.status = 409;
            throw err;
        }
        warnings.push(`doc "${id}" already exists — a real run needs force`);
    }

    const entry = canonicalEntry({
        ...overrides,
        id,
        title: langPair(overrides.title, { ko: fallbackTitle, en: '' }),
    });

    const toc = harvestTocPreview(html);
    const linkAudit = await require('./doc-person-links').inspectDocPersonLinks(html, entry);
    // A new document meets the full structure check; a dry run reports it.
    const structure = checkStructure(id, id, { body: html, entry, role: 'translation', known: await loadKnownRefs(),
        previousBody: existing ? existing.body : undefined, previousEntry: existing ? existing.entry : undefined });
    if (!dryRun) await writeDocs({ upserts: [{ id, entry, body: html }] }, { actor, note: note || 'import', allowStructureIssues });
    return { entry, warnings, structure, toc, linkAudit: { mentions: linkAudit.mentions, warnings: linkAudit.warnings, truncated: linkAudit.truncated }, fragmentBytes: Buffer.byteLength(html), overwrote: Boolean(existing) };
}

// Merge metadata into an entry. {ko,en} fields merge per-language;
// people/tocExclude replace wholesale when provided. Pure: callers persist.
function mergeDocMeta(current, patch = {}, options = {}) {
    // Both moved into entry.bibliography (2026-11-20, doc-bibliography.js):
    // the source citation into its 번역 저본 line, the notes into 번역.
    for (const gone of RETIRED_FIELDS) {
        if (patch[gone] !== undefined) throw badRequest(`entry.${gone} is retired; write it into entry.bibliography`);
    }
    const merged = canonicalEntry({
        ...current,
        linkExpressions: patch.linkExpressions !== undefined ? patch.linkExpressions : current.linkExpressions,
        aliases: patch.aliases !== undefined ? patch.aliases : current.aliases,
        noAutoLink: patch.noAutoLink !== undefined ? patch.noAutoLink : current.noAutoLink,
        personLinks: patch.personLinks !== undefined ? patch.personLinks : current.personLinks,
        termLinks: patch.termLinks !== undefined ? patch.termLinks : current.termLinks,
        eventLinks: patch.eventLinks !== undefined ? patch.eventLinks : current.eventLinks,
        date: patch.date !== undefined ? patch.date : current.date,
        updatedAt: patch.updatedAt !== undefined ? patch.updatedAt : current.updatedAt,
        docLang: patch.docLang !== undefined ? patch.docLang : current.docLang,
        title: langPair(patch.title, current.title),
        description: langPair(patch.description, current.description),
        summary: patch.summary !== undefined ? langPair(patch.summary, current.summary) : current.summary,
        kind: langPair(patch.kind, current.kind),
        tocExclude: patch.tocExclude !== undefined ? patch.tocExclude : current.tocExclude,
        bibliography: patch.bibliography !== undefined ? patch.bibliography : current.bibliography,
        authors: patch.authors !== undefined ? patch.authors : current.authors,
        people: patch.people !== undefined ? patch.people : current.people,
        terms: patch.terms !== undefined ? patch.terms : current.terms,
        events: patch.events !== undefined ? patch.events : current.events,
        addedAt: patch.addedAt !== undefined ? patch.addedAt : current.addedAt,
    }, options);
    // canonicalEntry rebuilds only the fields it knows. Keep everything else
    // (excerpts, anchors, members, …) and the entry's key order, so a patch
    // changes exactly what it names; a known field it dropped stays dropped.
    const entry = {};
    for (const key of Object.keys(current)) {
        if (Object.hasOwn(merged, key)) entry[key] = merged[key];
        else if (!CANONICAL_FIELDS.has(key) && !RETIRED_FIELDS.includes(key) && key !== 'file') entry[key] = current[key];
    }
    for (const key of Object.keys(merged)) if (!Object.hasOwn(entry, key)) entry[key] = merged[key];
    return entry;
}

// The stored form of an entry whatever path wrote it (docs-db.js writeDocs):
// known fields validated and normalized (Korean quotes, canonical ids), the
// others and the key order kept, nothing added that was not there, and the
// served fields (id, original, revision, …) left out.
function canonicalizeStoredEntry(id, entry) {
    const out = mergeDocMeta({ id, ...storedEntry(entry) }, {}, { defaults: false });
    delete out.id;
    return out;
}

// Pass `client` to write inside the caller's transaction (link reviews).
async function updateDocMeta(id, patch = {}, { actor = 'unknown', note, client } = {}) {
    const row = await readDocRow(id, client ? { client, forUpdate: true } : {});
    if (!row) {
        const err = new Error(`doc "${id}" not found`);
        err.status = 404;
        throw err;
    }
    const entry = mergeDocMeta({ id, ...row.entry }, patch);
    await writeDocs({ upserts: [{ id, entry, expectedRevision: row.revision }] }, { actor, note: note || 'metadata', client });
    return entry;
}

module.exports = { canonicalEntry, canonicalizeStoredEntry, extractFragment, harvestTocPreview, importDoc, mergeDocMeta, updateDocMeta };
