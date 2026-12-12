// Searches that found nothing (routes/site-metrics.js, migration 396): what a
// reader looked for and the site does not have. normalizeMiss turns a beacon
// into the stored key, or null for one that is not kept.
const SCOPES = { all: '/search', commulingo: '/commulingo/search' };
// New queries a day; one already counted today still adds to its count.
const DAILY_QUERIES = 300;

function normalizeMiss(body) {
    if (!body || typeof body.q !== 'string' || body.q.length > 200) return null;
    const query = body.q.normalize('NFC').replace(/\s+/g, ' ').trim().toLowerCase();
    if (query.length < 2 || query.length > 60) return null;
    if (!Object.hasOwn(SCOPES, body.scope) || !['ko', 'en'].includes(body.lang)) return null;
    return { query, lang: body.lang, scope: body.scope };
}

module.exports = { SCOPES, DAILY_QUERIES, normalizeMiss };
