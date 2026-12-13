// Whether a browser has been here before, for the anonymous counters.
// Scrapers open every page in a fresh, cookie-less browser (2026-10-09; in
// December 2026 thousands of desktop web-vitals samples a day, matching the
// menus' first_views), so a count that should reflect readers needs a browser
// that already held the cookie when the page was opened.
//
// The menu-view beacon (routes/menu-views.js), sent first on every page, moves
// the cookie on: absent → '1' (first page), '1' → '2' (a later page). A page's
// view counts when the cookie was there at all; its web vitals, sent when the
// page is hidden and so after this page's own menu-view, count only at '2',
// which a fresh browser never reaches. The cookie holds no identifier.
// menu_view_seen (path /metrics/menu-view, until 2026-12-13) means '2'.

const SEEN_COOKIE = 'site_seen';
const LEGACY_COOKIE = 'menu_view_seen';

// For the menu-view beacon: { seen (count as a view), next (value to set, or
// null to leave the cookie as it is) }.
function seenState(cookies = {}) {
    const value = cookies[SEEN_COOKIE];
    if (value === '2') return { seen: true, next: null };
    if (value === '1') return { seen: true, next: '2' };
    if (cookies[LEGACY_COOKIE] === '1') return { seen: true, next: '2' };
    return { seen: false, next: '1' };
}

// For counters sent later in the page (web vitals): a returning browser.
function returning(cookies = {}) {
    return cookies[SEEN_COOKIE] === '2';
}

module.exports = { SEEN_COOKIE, LEGACY_COOKIE, seenState, returning };
