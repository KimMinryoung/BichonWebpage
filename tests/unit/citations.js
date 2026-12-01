const assert = require('node:assert/strict');
const { renderMarkdown } = require('../../utils/markdown');
const { sanitizeRich } = require('../../utils/sanitize');
const { citationMarkers } = require('../../utils/citations');

// An event's run of numbered source links becomes one superscript attached
// to the sentence, each number bracketed; the address shows decoded on hover.
const event = renderMarkdown('냈다. [3](https://en.wikipedia.org/wiki/Case_Blue) [1](https://ru.wikipedia.org/wiki/%D0%91%D0%B8%D1%82%D0%B2%D0%B0_(1942))');
assert.match(event, /냈다\.<sup class="site-cite"><a class="site-cite-ref" href="https:\/\/en\.wikipedia\.org\/wiki\/Case_Blue"[^>]*>\[3\]<\/a><a class="site-cite-ref"[^>]*title="https:\/\/ru\.wikipedia\.org\/wiki\/Битва_\(1942\)"[^>]*>\[1\]<\/a><\/sup><\/p>/);
// A report's bracketed reference marker reads the same.
const report = renderMarkdown('발견됐다.[1]\n\n[1]: https://example.org/a');
assert.match(report, /발견됐다\.<sup class="site-cite"><a class="site-cite-ref" href="https:\/\/example\.org\/a"[^>]*>\[1\]<\/a><\/sup>/);
// It survives the rich sanitizer, and a second pass changes nothing.
assert.match(sanitizeRich(event), /<sup class="site-cite"><a class="site-cite-ref"/);
assert.equal(citationMarkers(event), event);
// A link whose label is words is not a source marker.
assert.doesNotMatch(renderMarkdown('[이 글](https://a.org)'), /site-cite/);
