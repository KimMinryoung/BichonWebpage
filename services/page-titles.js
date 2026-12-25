// Titles for the page paths the visit statistics list (services/visit-stats.js):
// a CommuLingo person, term, event, reference document or course by its id.
// A path of another kind, or one whose entry is gone, has no title.
const KIND = /^\/commulingo\/(people|terms|events|docs|book)\/([^/]+)(?:\/original)?$/;

function localized(value, lang) {
    if (!value) return '';
    if (typeof value === 'string') return value;
    return value[lang] || value.ko || value.en || '';
}

async function loaders() {
    const people = require('../data/commulingo/people-store');
    const terms = require('../data/commulingo/terms-store');
    const events = require('../data/commulingo/history-events-store');
    const docs = require('../data/commulingo/docs-store');
    const { loadCommuLingoCatalog } = require('../data/commulingo/shards');
    const byId = rows => new Map((rows || []).map(row => [row.id, row]));
    const safe = async load => { try { return await load(); } catch { return []; } };
    return {
        people: byId(await safe(async () => (await people.loadCommuLingoPeople()).data.people)),
        terms: byId(await safe(() => terms.loadCommuLingoTerms())),
        events: byId(await safe(() => events.loadCommuLingoHistoryEvents())),
        docs: byId(await safe(async () => { await docs.loadCommuLingoDocs(); return docs.listCommuLingoDocs(); })),
        book: byId(await safe(async () => loadCommuLingoCatalog().collections)),
    };
}

// [path] → Map(path → title) for the paths that name an entry.
async function titlesFor(paths, lang = 'ko') {
    const out = new Map();
    const wanted = paths.map(path => [path, KIND.exec(path)]).filter(([, hit]) => hit);
    if (!wanted.length) return out;
    const stores = await loaders();
    for (const [path, [, kind, id]] of wanted) {
        const row = stores[kind].get(decodeURIComponent(id));
        const title = row && localized(row.name || row.title || row.term, lang);
        if (title) out.set(path, title);
    }
    return out;
}

module.exports = { titlesFor, localized };
