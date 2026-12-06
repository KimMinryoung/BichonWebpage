const { applyReviews } = require('./link-review-policy');
const { expressionCandidates } = require('./link-expressions');
const { registerAlias } = require('./alias-registry');
// The history-event alias index: which strings belong to which event. Index
// shape ({ pattern, byAlias, en }) matches the other indexes so linkify.js can
// run them all through one replacer.

const { buildAliasPattern } = require('./people-linkify');

// What links beyond the stored titles is data, not this file (migration 393):
// an event's alternate names (10월혁명, Russian Civil War, NEP) are its
// link_expressions, approved through the link review like any other; compounds
// that contain an event name but never mean it (대테러 작전 holds 대테러, the
// Great Terror's former title) are `event-phrase` rows of
// commulingo_link_blocklist, consumed ahead of the name; a string that must
// never be indexed for any event (네프: also the head of 네프테신디카트 and
// 네프스키) is an `event-alias` row.
const { linkBlocklist } = require('./link-blocklist');

// '신경제정책(네프)' → ['신경제정책(네프)', '신경제정책'];
// 'The New Economic Policy (NEP)' additionally drops the leading article.
function titleVariants(title, en) {
    const variants = new Set();
    const raw = typeof title === 'string' ? title.trim() : '';
    if (!raw) return [];
    variants.add(raw);
    const paren = raw.match(/^(.+?)\s*[(（]([^)）]+)[)）]$/);
    if (paren) {
        variants.add(paren[1].trim());
        // Parentheses may contain dates or explanations, not another name.
        // Abbreviations that really identify this event are its link_expressions.
    }
    if (en) {
        Array.from(variants).forEach(value => {
            if (/^The\s+/i.test(value)) variants.add(value.replace(/^The\s+/i, ''));
        });
    }
    return Array.from(variants);
}

// Builds an alias→event index and a matching regex from the raw history-events
// list ({ id, period, title: {ko,en}, ... }).
function sourceExpressions(event, lang) {
    const title = event.title && (event.title[lang] || event.title.ko || event.title.en) || '';
    return expressionCandidates(event, lang, titleVariants(title, lang === 'en'));
}

function buildEventLinkIndex(events, options = {}) {
    const lang = options.lang || 'ko';
    const en = lang === 'en';
    const byAlias = Object.create(null);
    const tokens = [];
    const expressions = Object.create(null);
    const identityAliases = Object.create(null);
    const entries = Object.create(null);
    const neverAlias = new Set(linkBlocklist('event-alias', lang));
    (events || []).forEach(event => {
        if (!event || !event.id) return;
        const title = event.title && (event.title[lang] || event.title.ko || event.title.en) || '';
        const candidates = sourceExpressions(event, lang);
        const entry = { id: event.id, period: event.period || '', title };
        entries[event.id] = entry;
        applyReviews('event', event, candidates, options).forEach(expression => {
            const raw = expression.text;
            const alias = typeof raw === 'string' ? raw.trim() : '';
            if (alias.length < 2) return;
            if (neverAlias.has(alias)) return;
            expressions[event.id + ':' + alias] = expression;
            if (expression.policy === 'search') return;
            if (expression.role === 'identity' || (expression.role === 'legacy' && alias === title)) identityAliases[alias] = event.id;
            registerAlias(byAlias, tokens, alias, entry);
        });
    });

    const pattern = buildAliasPattern(tokens, linkBlocklist('event-phrase', lang), en);
    return { pattern, byAlias, byId: entries, expressions, identityAliases, en };
}

module.exports = {
    sourceExpressions,
    buildEventLinkIndex,
};
