// Where readers come from (migration 397): the menu-view beacon
// (public/js/nav.js) sends document.referrer, and only its host name is kept.
// Links within the site, non-web schemes and malformed values are dropped.

const OWN = /(^|\.)cyber-lenin\.com$/;
const DAILY_HOSTS = 300;

// 'https://www.Google.com/search?q=x' → 'google.com'; null for no referrer,
// the site itself, an address or anything that is not a plain http(s) host.
function referrerHost(raw) {
    if (typeof raw !== 'string' || !raw || raw.length > 2000) return null;
    let url;
    try { url = new URL(raw); } catch { return null; }
    if (url.protocol !== 'https:' && url.protocol !== 'http:') return null;
    const host = url.hostname.toLowerCase().replace(/\.$/, '').replace(/^www\./, '');
    if (!/^[a-z0-9][a-z0-9.-]{0,99}$/.test(host) || !host.includes('.')) return null;
    if (OWN.test(host) || /^[0-9.]+$/.test(host) || host === 'localhost') return null;
    return host;
}

module.exports = { DAILY_HOSTS, referrerHost };
