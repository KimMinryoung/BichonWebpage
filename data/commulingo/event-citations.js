// Source markers in event bodies.
//
// Event bodies cite their sources as a run of numbered links after a sentence,
// stored as markdown: `…냈다. [3](https://…) [1](https://…)`. Rendered as they
// stand, that reads `…냈다. 3 1`: bare digits set off by spaces and underlined
// like any other link, easily taken for part of the text. The run becomes one
// superscript instead, attached to the sentence, each number bracketed: `냈다.[3][1]`
// (owner, 2026-12-01). The stored text is left alone; only the rendered HTML
// changes, and only for links whose whole label is a number, which is how the
// event pipeline writes its markers and nothing else in a body does.

const MARKER = '<a href="(https?://[^"]+)" target="_blank" rel="noopener noreferrer">(\\d{1,3})</a>';
const RUN = new RegExp(`(?:\\s*${MARKER})+`, 'g');
const ONE = new RegExp(MARKER, 'g');

function readableAddress(href) {
    let text = href.replace(/&amp;/g, '&');
    try { text = decodeURI(text); } catch { /* keep the encoded form */ }
    return text.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
}

function citationMarkers(html) {
    return String(html || '').replace(RUN, run => {
        const refs = [...run.matchAll(ONE)].map(([, href, n]) =>
            `<a class="commu-cite-ref" href="${href}" title="${readableAddress(href)}" target="_blank" rel="noopener noreferrer">[${n}]</a>`);
        return `<sup class="commu-cite">${refs.join('')}</sup>`;
    });
}

module.exports = { citationMarkers };
