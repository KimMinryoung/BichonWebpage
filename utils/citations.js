// Source markers: the site's one way of showing a sentence's sources.
//
// Bodies cite their sources as numbered links after a sentence. Events write
// a run of them set off by spaces (`…냈다. [3](https://…) [1](https://…)`),
// reports attach a bracketed one (`…발견됐다.[1](https://…)` or a `[1]` with a
// reference definition). Rendered as written, the two read differently, and
// an event's `3 1` reads as bare words. Every run becomes one superscript
// attached to the sentence, each number bracketed and linked, the address
// shown decoded on hover: `냈다.[3][1]` (owner, 2026-12-01).
//
// A marker is an external link whose whole label is a number, bracketed or
// not, and which carries no class yet; nothing else in a body is written that
// way. Already-converted markers carry a class, so a second pass leaves them
// alone (renderMarkdown applies this, and a prerendered report body passes
// through it again).

const MARKER = '<a href="(https?://[^"]+)"((?:\\s+(?:target|rel|title)="[^"]*")*)>\\[?(\\d{1,3})\\]?</a>';
const RUN = new RegExp(`(?:\\s*${MARKER})+`, 'g');
const ONE = new RegExp(MARKER, 'g');

function readableAddress(href) {
    let text = href.replace(/&amp;/g, '&');
    try { text = decodeURI(text); } catch { /* keep the encoded form */ }
    return text.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
}

function citationMarkers(html) {
    return String(html || '').replace(RUN, run => {
        const refs = [...run.matchAll(ONE)].map(([, href, , n]) =>
            `<a class="site-cite-ref" href="${href}" title="${readableAddress(href)}" target="_blank" rel="noopener noreferrer">[${n}]</a>`);
        return `<sup class="site-cite">${refs.join('')}</sup>`;
    });
}

module.exports = { citationMarkers };
