'use strict';
// Build an editorial_batch spec for new/updated terms and the matching link-review manifest.
//   require('../../commulingo-dict-kit/build')({ kit, job, scope, note, terms, extraItems })
// Each term: { r: { id, ko, en, original, category, region, period, aliases:{ko,en}, people, events },
//              blurb: [ko, en],           // the one-sentence definition (bold on the page; any sentence form)
//              definition: [ko, en],      // the summary after it, without repeating the blurb (may be '' beside a blurb)
//              body: [ko, en], cites: [[field, sourceKey, excerpt, claim], ...],  // blurb is cited as field 'definition'
//              why: { ko, en }            // what the headword names, for the review notes
//              search: ['bare form', ...] // forms reviewed as search-only (ambiguous, generic)
//              special: { 'form': 'note' } // per-form review note overriding the default
//              skipReview: ['form']        // forms deliberately left unreviewed }
// Writes <job dir>/terms-batch.json and scripts/reviews/commulingo-links-<date>-<job>.json,
// pre-checking what the write gates refuse (see README "Write gates").
const fs = require('fs'), path = require('path');
const TERM = require('../../data/commulingo/term-editorial-contract.json');
const { blurbProblem, composeTermText } = require('../../data/commulingo/term-blurb');

module.exports = function build({ kit, dir, job, scope, note, terms = [], extraItems = [], reviewName }) {
    const items = [], decisions = [], seen = new Set();
    const fail = msg => { console.log('GATE', msg); kit.bad && kit.bad(); process.exitCode = 1; };
    for (const t of terms) {
        const { r, blurb, definition, body, cites = [] } = t;
        kit.lint(r.id, ...(blurb || []), ...(definition || []), ...(body || []));
        const evidence = kit.evs(cites);
        for (const f of TERM.factFields) {
            // The blurb has no evidence field: definition evidence covers it.
            const present = f === 'period' ? r.period != null : (f === 'definition' ? (blurb || definition) : body);
            if (present && !evidence.some(e => e.field === f)) fail(`${r.id}: evidence required for ${f}`);
        }
        // The blurb: event-blurb.js checks (one line, one sentence, no question, 100/220), both languages or neither.
        if (blurb) for (const [i, lang] of [[0, 'ko'], [1, 'en']]) {
            const problem = blurbProblem(blurb[i], lang);
            if (problem) fail(`${r.id}: blurb.${lang}: ${problem}`);
        }
        if (blurb && !blurb[0]?.trim() !== !blurb[1]?.trim()) fail(`${r.id}: blurb needs both languages or neither`);
        // limits.definition is [ko max, en max] in characters (term-editorial-service.js), not a range,
        // and caps blurb and definition together.
        if (blurb || definition) for (const [i, lang] of [[0, 'ko'], [1, 'en']]) {
            const n = [...composeTermText(blurb?.[i], definition?.[i])].length, max = TERM.limits.definition[i];
            if (n > max) fail(`${r.id}: definition.${lang} with the blurb ${n} exceeds ${max}`);
        }
        for (const e of evidence) if (/cyber-lenin\.com/.test(e.source)) fail(`${r.id}: cite external sources, not this dictionary`);
        const fields = { term: { ko: r.ko, en: r.en }, category: r.category, region: r.region ?? null, original: r.original,
            period: r.period, blurb: blurb && { ko: blurb[0], en: blurb[1] }, definition: definition && { ko: definition[0], en: definition[1] },
            body: body && { ko: body[0], en: body[1] }, aliases: r.aliases || { ko: [], en: [] },
            people: r.people || [], events: r.events || [], evidence };
        if (r.parentId !== undefined) fields.parentId = r.parentId;
        if (r.expectedRevision) fields.expectedRevision = r.expectedRevision;
        for (const k of Object.keys(fields)) if (fields[k] === undefined) delete fields[k];
        items.push({ command: 'submit', target: 'term', request: { action: r.action || 'create', id: r.id, directApply: true,
            sources: kit.sourcesOf(evidence), fields } });
        if (r.action === 'update' && !t.why) continue;
        const forms = [['ko', r.ko, 1], ['en', r.en, 1], ...(r.aliases?.ko || []).map(a => ['ko', a, 0]), ...(r.aliases?.en || []).map(a => ['en', a, 0])];
        for (const [lang, text, head] of forms) {
            if ((t.skipReview || []).includes(text)) continue;
            const key = `${r.id}|${lang}|${text}`; if (seen.has(key)) { console.log('DUP form', key); continue; } seen.add(key);
            const policy = (t.search || []).includes(text) ? 'search' : 'auto';
            const reason = t.special?.[text] || (lang === 'ko' ? `${head ? '표제어' : '별칭'}, ${t.why.ko}` : `${head ? 'headword' : 'alias'}, ${t.why.en}`);
            const n = (note?.[lang] || '') + reason;
            if (n.trim().length < 12) fail(`${key}: review note under 12 characters`);
            decisions.push({ kind: 'term', id: r.id, lang, text, role: 'identity', policy, note: n });
        }
        console.log(r.id, 'blurb', blurb?.map(s => s.length).join('/'), 'def', definition?.map(s => s.length).join('/'), 'body', body?.map(s => s.length).join('/'), 'ev', evidence.length);
    }
    items.push(...extraItems);
    fs.writeFileSync(path.join(dir, 'terms-batch.json'), JSON.stringify({ items }, null, 1) + '\n');
    const date = job.match(/(\d{8})/)?.[1] || new Date().toISOString().slice(0, 10).replace(/-/g, '');
    const name = reviewName || `commulingo-links-${date}-${job.replace(/-?\d{8}-?/, '')}.json`;
    const reviewPath = path.join(__dirname, '..', 'reviews', name);
    fs.writeFileSync(reviewPath, JSON.stringify({ scope, references: [path.relative(path.join(__dirname, '..', '..'), dir) + '/'], decisions }, null, 1) + '\n');
    console.log('items', items.length, 'decisions', decisions.length, '->', 'content/' + path.relative(path.join(__dirname, '..', 'content'), dir) + '/terms-batch.json', 'reviews/' + name);
    return { items, decisions, reviewPath };
};
