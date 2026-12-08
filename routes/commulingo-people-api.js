const express = require('express');
const { setShortPublicCache } = require('../data/commulingo/page-helpers');
const { redirectTarget } = require('../data/commulingo/people-store');
const { loadStandardizedPeople, localizedPersonSections } = require('../data/commulingo/people-view');
const { peopleApiBody } = require('../data/commulingo/people-presentation');
const { termDescription } = require('../data/commulingo/term-blurb');

// JSON API over the people dictionary (people, offices). Same snapshot and
// standardization as the pages; thirty-second public cache.

const router = express.Router();
router.get('/api/activity-catalog', (req, res) => {
    setShortPublicCache(res);
    res.json(require('../data/commulingo/person-activities').catalog);
});

router.get('/api/people', async (req, res) => {
    try {
        const { loaded, standardized } = await loadStandardizedPeople(res.locals.lang);
        setShortPublicCache(res);
        res.type('application/json').send(peopleApiBody(loaded, standardized));
    } catch (err) {
        console.error('commulingo people api:', err);
        res.status(500).json({ error: 'failed to load people data' });
    }
});

// The API's sections are the plain rendered markdown (the page's personBody
// links them as well), rendered once per snapshot and language.
const apiSectionsMemo = new WeakMap(); // snapshot -> Map(lang \0 personId -> sections)
function apiPersonSections(data, personId, lang) {
    let byPerson = apiSectionsMemo.get(data);
    if (!byPerson) {
        byPerson = new Map();
        apiSectionsMemo.set(data, byPerson);
    }
    const key = `${lang}\0${personId}`;
    let sections = byPerson.get(key);
    if (!sections) {
        sections = localizedPersonSections((data.sections || {})[personId] || [], lang);
        byPerson.set(key, sections);
    }
    return sections;
}

router.get('/api/people/:personId', async (req, res) => {
    try {
        const personId = typeof req.params.personId === 'string' ? req.params.personId.trim() : '';
        const { loaded, standardized } = await loadStandardizedPeople(res.locals.lang);
        const person = standardized.peopleById[personId];
        if (!person) {
            const merged = redirectTarget(loaded.data, 'person', personId);
            if (merged) return res.redirect(301, `/commulingo/api/people/${merged}`);
            return res.status(404).json({ error: 'person not found' });
        }
        const sections = apiPersonSections(loaded.data, personId, standardized.lang);
        setShortPublicCache(res);
        res.json({ schemaVersion: standardized.schemaVersion, source: loaded.source, lang: standardized.lang, person, sections });
    } catch (err) {
        console.error('commulingo person api:', err);
        res.status(500).json({ error: 'failed to load person data' });
    }
});

// A hover preview of the person, event, term or reference document a link points at
// (public/js/commulingo-link-preview.js): name, years and one line. Person:
// the card's epithet. Event: its one-sentence blurb, else its summary's first sentence. Term: its
// one-sentence blurb, else its definition's first sentence, the original name and years beside the name.
// Document: its summary's first sentence, the year and kind beside the title.
// Course: its description, or a chapter's title and summary.
const firstSentence = (text, max = 200) => {
    const plain = String(text || '').replace(/\[([^\]]+)\]\([^)]*\)/g, '$1').replace(/[*_`#>]/g, '').replace(/\s+/g, ' ').trim();
    // A sentence ends at . ! ? or 。 before a space, but not after a lone
    // capital initial ("존 F. 케네디", "테오도어 W. 아도르노"). A first sentence
    // under 25 characters ("알제리의 공산당.") takes the next one with it.
    const ends = [];
    const re = /[.!?。](?=\s|$)/g;
    let hit;
    while ((hit = re.exec(plain))) {
        if (hit[0] === '.' && /(^|[\s(‘'“"])[A-Z]$/.test(plain.slice(Math.max(0, hit.index - 2), hit.index))) continue;
        ends.push(hit.index + 1);
    }
    const end = ends.find(i => i >= 25) || ends[ends.length - 1] || plain.length;
    const one = plain.slice(0, end).trim();
    return [...one].length > max ? [...one].slice(0, max - 1).join('') + '…' : one;
};

// One link's preview box: { title, meta, text }, or null when the id names
// nothing. `lesson` picks a course chapter (book links only).
async function previewFor(kind, id, lang, lessonParam) {
    let preview = null;
    if (kind === 'person') {
        const { loaded, standardized } = await loadStandardizedPeople(lang);
        const person = standardized.peopleById[id] || standardized.peopleById[redirectTarget(loaded.data, 'person', id)];
        if (person) preview = { title: person.displayName, meta: person.yearsLabel || '', text: person.epithet || firstSentence(person.bio) };
    } else if (kind === 'event') {
        const events = await require('../data/commulingo/history-events-store').loadCommuLingoHistoryEvents();
        const event = events.find(item => item.id === id);
        if (event) preview = { title: event.title[lang] || event.title.ko, meta: event.period || '',
            text: (event.blurb && (event.blurb[lang] || event.blurb.ko)) || firstSentence(event.summary[lang] || event.summary.ko) };
    } else if (kind === 'term') {
        const terms = await require('../data/commulingo/terms-store').loadCommuLingoTerms();
        const term = terms.find(item => item.id === id);
        if (term) {
            const description = termDescription(term);
            const period = term.period?.[lang] || term.period?.ko || '';
            preview = { title: term.term[lang] || term.term.ko, meta: [term.original, period].filter(Boolean).join(' · '),
                text: (term.blurb && term.blurb[lang]) || firstSentence(description[lang] || description.ko) };
        }
    } else if (kind === 'doc') {
        const docs = require('../data/commulingo/docs-store');
        const doc = docs.getCommuLingoDoc(id) || docs.getCommuLingoDocRedirect(id)?.doc;
        if (doc) {
            const year = (String(doc.date || '').match(/^-?\d{1,4}/) || [''])[0];
            preview = { title: doc.title?.[lang] || doc.title?.ko || id, meta: [year, doc.kind?.[lang] || doc.kind?.ko].filter(Boolean).join(' · '),
                text: firstSentence(doc.summary?.[lang] || doc.summary?.ko) };
        }
    } else if (kind === 'book') {
        // A course, or one chapter of it when the link names a lesson
        // (/commulingo/book/<id>#lesson=<lesson>; the script sends the
        // lesson as ?lesson=, a hash never reaches the server).
        const { loadCommuLingoCatalog } = require('../data/commulingo/shards');
        const collection = ((loadCommuLingoCatalog() || {}).collections || []).find(item => item.id === id);
        if (collection) {
            const pick = value => (value && (value[lang] || value.ko)) || '';
            const lesson = typeof lessonParam === 'string' ? lessonParam : '';
            const chapter = lesson && (collection.chapters || []).find(item => (item.lessons || []).some(l => l.id === lesson));
            preview = chapter
                ? { title: pick(chapter.title), meta: [pick(collection.title), chapter.chapterNumber ? (lang === 'en' ? 'Ch. ' + chapter.chapterNumber : chapter.chapterNumber + '장') : ''].filter(Boolean).join(' · '),
                    text: firstSentence(pick(chapter.summary)) }
                : { title: pick(collection.title), meta: lang === 'en' ? 'Course' : '강좌', text: firstSentence(pick(collection.description)) };
        }
    }
    return preview;
}

router.get('/api/preview/:kind/:id', async (req, res) => {
    try {
        const id = typeof req.params.id === 'string' ? req.params.id.trim() : '';
        const lang = res.locals.lang === 'en' ? 'en' : 'ko';
        const preview = await previewFor(req.params.kind, id, lang, req.query.lesson);
        if (!preview) return res.status(404).json({ error: 'not found' });
        setShortPublicCache(res);
        res.json(preview);
    } catch (err) {
        console.error('commulingo preview api:', err);
        res.status(500).json({ error: 'failed to load preview' });
    }
});

// Many boxes in one request (public/js/commulingo-link-preview.js asks for
// the links a phone scrolls past, so a tap finds its box already loaded):
// ?keys=<key>,<key>… with each key as the single route spells it
// (person/lenin, book/<id>?lesson=<lesson>), URI-encoded. Answers
// { <key>: preview | null }; at most PREVIEW_BATCH_MAX keys.
const PREVIEW_BATCH_MAX = 60;
router.get('/api/previews', async (req, res) => {
    try {
        const lang = res.locals.lang === 'en' ? 'en' : 'ko';
        const raw = typeof req.query.keys === 'string' ? req.query.keys : '';
        const keys = [...new Set(raw.split(',').filter(Boolean))].slice(0, PREVIEW_BATCH_MAX);
        const out = {};
        for (const encoded of keys) {
            let key;
            try { key = decodeURIComponent(encoded); } catch (_) { continue; }
            const m = key.match(/^(person|event|term|doc|book)\/([a-z0-9-]+)(?:\?lesson=(.+))?$/);
            if (!m) continue;
            let lesson = m[3];
            if (lesson) { try { lesson = decodeURIComponent(lesson); } catch (_) { continue; } }
            out[key] = await previewFor(m[1], m[2], lang, lesson);
        }
        setShortPublicCache(res);
        res.json(out);
    } catch (err) {
        console.error('commulingo previews api:', err);
        res.status(500).json({ error: 'failed to load previews' });
    }
});

router.get('/api/offices', async (req, res) => {
    try {
        const { loaded, standardized } = await loadStandardizedPeople(res.locals.lang);
        setShortPublicCache(res);
        res.json({
            schemaVersion: standardized.schemaVersion,
            source: loaded.source,
            lang: standardized.lang,
            offices: standardized.offices,
        });
    } catch (err) {
        console.error('commulingo offices api:', err);
        res.status(500).json({ error: 'failed to load offices data' });
    }
});

router.get('/api/offices/:officeId', async (req, res) => {
    try {
        const officeId = typeof req.params.officeId === 'string' ? req.params.officeId.trim() : '';
        const { loaded, standardized } = await loadStandardizedPeople(res.locals.lang);
        const office = standardized.offices.find(item => item.id === officeId);
        if (!office) return res.status(404).json({ error: 'office not found' });
        setShortPublicCache(res);
        res.json({ schemaVersion: standardized.schemaVersion, source: loaded.source, lang: standardized.lang, office });
    } catch (err) {
        console.error('commulingo office api:', err);
        res.status(500).json({ error: 'failed to load office data' });
    }
});

module.exports = router;
