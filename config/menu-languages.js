// Which site menus exist in English, keyed like services/menu-views.js MENUS.
// Logic that should offer only English content in English (the integrated
// search, services/site-search.js; the menu entrances via res.locals.menuShown
// and data/commulingo/dict-tabs.js) reads this. Update it when a menu gains or
// loses its English version; tests/unit/korean-only-menus.js keeps the keys in
// step with MENUS.
//
//   'full'     every item has English (screen and content)
//   'per-item' English screen; each item's own translation decides, so lists
//              in English leave out the untranslated ones
//   'none'     Korean content only, even under /en/
//
// Surveyed 2026-10-11 against production (/en/ pages and the DB):
// reports 175/175 translated but static pages (/p, filed under reports) 3/14;
// curations 22/22; diary 532/533; posts 36/36; course lessons carry ko+en
// questions. Reference documents: since 2026-10-16 a document whose original-
// language text is published (commulingo_doc_originals) is offered in English
// as that original, with English title, summary and editor's note; the English
// list shows those only. The games are Korean-only, but for a war game whose
// English words are in place and published (services/war-text.js
// englishOffered, 2026-12-20): its own pages then have an /en/ form.
const { menuForPath } = require('../services/menu-views');
const { englishOffered, englishGames } = require('../services/war-text');

const MENU_ENGLISH = {
    home: 'full',
    chat: 'full',
    'commulingo.home': 'full',
    'commulingo.learn': 'full',
    'commulingo.drill': 'full',
    'commulingo.shorts': 'full',
    'commulingo.people': 'full',
    'commulingo.events': 'full',
    'commulingo.map': 'full',
    'commulingo.terms': 'full',
    'commulingo.genealogy': 'full',
    'commulingo.docs': 'per-item',
    reports: 'per-item',
    hub: 'per-item',
    diary: 'per-item',
    posts: 'per-item',
    games: 'none',
};

// Whether a menu has anything to show in English.
function menuHasEnglish(menu) {
    return MENU_ENGLISH[menu] === 'full' || MENU_ENGLISH[menu] === 'per-item';
}

// A Korean-only menu has no /en/ URL: /en/<path> redirects to <path>
// (middleware/language.js), English pages do not localize links into it
// (utils/seo.js), and its pages render in Korean with English disabled in the
// language menu. Takes an unprefixed path.
// A war game offered in English is the exception within the games menu:
// /games/<id>/ and its battle pages, and the list (/games/) while any game
// is offered (it lists those). The other games stay Korean.
const WAR_PAGE = /^\/games\/([a-z0-9-]+)(?:\/battle\/[a-z0-9-]+)?\/?$/;
function isKoreanOnlyPath(path) {
    const bare = String(path || '').split('?')[0];
    if (!inKoreanOnlyMenu(bare)) return false;
    if (/^\/games\/?$/.test(bare)) return !englishGames().length;
    // 「장갑열차」 and 「지하 인쇄소」 have their English in their own pages and scripts (views/public/armored-train.ejs, underground-press.ejs).
    if (/^\/games\/(armored-train|underground-press)\/?$/.test(bare)) return false;
    const war = WAR_PAGE.exec(bare);
    return !(war && englishOffered(war[1]));
}
// Whether a menu has anything in English right now: the games menu does while a war game is offered in English.
const menuShownInEnglish = menu => menuHasEnglish(menu) || (menu === 'games' && englishGames().length > 0);
// Whether a path is under a Korean-only menu at all (a war game offered in English included).
function inKoreanOnlyMenu(path) {
    const hit = menuForPath(String(path || '').split('?')[0]);
    return Boolean(hit) && !menuHasEnglish(hit.menu);
}

module.exports = { MENU_ENGLISH, menuHasEnglish, menuShownInEnglish, isKoreanOnlyPath, inKoreanOnlyMenu };
