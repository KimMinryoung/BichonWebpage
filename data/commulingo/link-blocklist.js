// Phrases that contain a dictionary alias but must never link to it, read from
// commulingo_link_blocklist (migration 116).
//
// The linking policy is stable; this list is not. Korean has no word boundary,
// so 레닌그라드 contains 레닌 and 비테프스크 contains 비테, and every new card
// can collide with a name already in the dictionary — the list grows with the
// content, which is why it belongs with the content instead of in code.
//
// Serving (memory → disk snapshot → DB, background refresh) comes from the
// shared snapshot-store scaffold, so a leninbot-pg restart cannot suddenly
// start linking 레닌그라드 to Lenin.
const db = require('../../config/database');
const path = require('path');
const { createRegistrySnapshotStore } = require('./snapshot-store');

// One bucket per kind and lang — also the identity callers memoize against.
// `phrase`/`alias` act on the person pass, the `term-*` kinds on the term pass
// (migration 154 moved term-linkify's three arrays here): `*-phrase` strings
// are consumed ahead of the alias inside them; `term-alias` strings are
// dropped from the index unless they are the entry's own headword, which is
// the only thing that works when the collision is exact (전세 戰勢 vs jeonse);
// `term-headword` strings are dropped even as the headword. The `event-*`
// kinds act on the event pass (migration 393 moved event-linkify's lists
// here): `event-phrase` is consumed ahead of the event name inside it,
// `event-alias` is never indexed for any event.
const KINDS = ['phrase', 'alias', 'term-phrase', 'term-alias', 'term-headword', 'event-phrase', 'event-alias'];

function install(rows) {
    const next = {};
    KINDS.forEach(kind => { next[kind] = { ko: [], en: [] }; });
    rows.forEach(row => {
        const kind = next[row.kind || 'phrase'];
        if (!kind || !kind[row.lang] || !row.phrase) return;
        // English never-link aliases are matched lowercased (neverLinkAliases), so a
        // capitalized row ('King') would silently never match.
        kind[row.lang].push(row.kind === 'alias' && row.lang === 'en' ? row.phrase.toLowerCase() : row.phrase);
    });
    return next;
}

const store = createRegistrySnapshotStore({
    label: 'commulingo link blocklist',
    refreshMs: Number.parseInt(process.env.COMMULINGO_LINK_BLOCKLIST_CACHE_MS || '60000', 10),
    snapshotPath: process.env.COMMULINGO_LINK_BLOCKLIST_SNAPSHOT
        || path.join(__dirname, 'link-blocklist-snapshot.json'),
    fetchRows: async () => (await db.query(
        `SELECT kind, lang, phrase FROM commulingo_link_blocklist ORDER BY kind, lang, phrase`
    )).rows,
    install,
    signatureTables: ['commulingo_link_blocklist'],
    // A file written before `kind` existed would install every never-link
    // alias as a phrase, which silently re-links 리보프 and 톨스토이; one from
    // before the term kinds (migration 154) would silently re-link 전세계 and
    // 휴전협정 during a DB outage; one from before the event kinds (migration
    // 393) would link 대테러 작전 to the Great Purge. Treat any as absent and
    // go to the DB.
    validateSnapshot: rows => Array.isArray(rows) && rows.length > 0
        && rows.every(row => row && row.kind)
        && rows.some(row => String(row.kind).startsWith('term-'))
        && rows.some(row => String(row.kind).startsWith('event-')),
});

// Await before building any link index. Memory → disk snapshot → DB.
function loadLinkBlocklist() {
    return store.load();
}

// Identity of the loaded list, for callers memoizing built indexes: when this
// object changes, an index built from it is stale.
function blocklistRef() {
    return store.getMemory();
}

function blockedPhrases(lang) {
    const memory = store.getMemory();
    if (!memory) return [];
    return memory.phrase[lang === 'en' ? 'en' : 'ko'];
}

// One-word aliases that must never be indexed at all. English is matched
// case-insensitively, as the array it replaces was.
function neverLinkAliases(lang) {
    const memory = store.getMemory();
    if (!memory) return [];
    return memory.alias[lang === 'en' ? 'en' : 'ko'];
}

// The term pass's three lists and the event pass's two. Unlike the person
// aliases, English strings here match case-sensitively (blocking
// 'acceleration' must not block the uskoreniye slogan's 'Acceleration'), so
// callers compare exactly.
function linkBlocklist(kind, lang) {
    const memory = store.getMemory();
    if (!memory || !memory[kind]) return [];
    return memory[kind][lang === 'en' ? 'en' : 'ko'];
}

// Test seam: install a list directly, so the linkify smoke tests keep running
// on synthetic indexes with no database and no snapshot.
function installLinkBlocklist(rows) {
    return store.setMemory(install(rows || []));
}

module.exports = {
    loadLinkBlocklist,
    refreshLinkBlocklist: () => store.refresh(),
    installLinkBlocklist,
    blocklistRef,
    blockedPhrases,
    neverLinkAliases,
    linkBlocklist,
    SNAPSHOT_PATH: store.snapshotPath,
};
