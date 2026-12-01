const assert = require('node:assert/strict');
const { renderMarkdown } = require('../../utils/markdown');
const { citationMarkers } = require('../../data/commulingo/event-citations');

// A run of numbered source links after a sentence becomes one superscript
// attached to it, each number bracketed; the address shows decoded on hover.
const html = citationMarkers(renderMarkdown('냈다. [3](https://en.wikipedia.org/wiki/Case_Blue) [1](https://ru.wikipedia.org/wiki/%D0%91%D0%B8%D1%82%D0%B2%D0%B0_(1942))'));
assert.match(html, /냈다\.<sup class="commu-cite"><a class="commu-cite-ref" href="https:\/\/en\.wikipedia\.org\/wiki\/Case_Blue"[^>]*>\[3\]<\/a><a class="commu-cite-ref"[^>]*title="https:\/\/ru\.wikipedia\.org\/wiki\/Битва_\(1942\)"[^>]*>\[1\]<\/a><\/sup><\/p>/);
// A link whose label is words is not a source marker.
assert.equal(citationMarkers(renderMarkdown('[이 글](https://a.org)')), renderMarkdown('[이 글](https://a.org)'));
