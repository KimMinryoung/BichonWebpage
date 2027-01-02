#!/usr/bin/env node
// The page-scoped link exceptions as stored, for the rendered-links audit
// (scripts/audit-commulingo-rendered-links.js --exceptions): each page's
// no_auto_link strings and the texts it maps to a person, term or event.
// Read-only; prints JSON [{ path, blocks: [text], pins: [{ lang, text, target }] }].
// Only the JSON goes to stdout: the pool's own start-up lines are dropped.
for (const method of ['log', 'info', 'debug']) console[method] = () => {};
const { db } = require('./lib/bootstrap');
const { noAutoLinkStrings } = require('../data/commulingo/doc-entry');

const PIN_COLUMNS = [['person_links', 'personId', 'people'], ['term_links', 'termId', 'terms'], ['event_links', 'eventId', 'events']];
const ENTRY_PINS = [['termLinks', 'termId', 'terms'], ['eventLinks', 'eventId', 'events']];

function pins(row, columns) {
    const out = [];
    for (const [column, idField, folder] of columns) {
        for (const link of Array.isArray(row[column]) ? row[column] : []) {
            if (link && link.text && link[idField]) out.push({ lang: link.lang || '', text: link.text, target: `${folder}/${link[idField]}` });
        }
    }
    return out;
}

(async () => {
    const rows = [];
    for (const [table, folder] of [['commulingo_people', 'people'], ['commulingo_terms', 'terms'], ['commulingo_history_events', 'events']]) {
        const found = await db.query(`SELECT id, no_auto_link, person_links, term_links, event_links FROM ${table}
            WHERE no_auto_link <> '[]'::jsonb OR person_links <> '[]'::jsonb OR term_links <> '[]'::jsonb OR event_links <> '[]'::jsonb ORDER BY id`);
        for (const row of found.rows) rows.push({ path: `/commulingo/${folder}/${row.id}`, blocks: row.no_auto_link || [], pins: pins(row, PIN_COLUMNS) });
    }
    const docs = await db.query(`SELECT id, entry FROM commulingo_docs
        WHERE entry ? 'noAutoLink' OR entry ? 'termLinks' OR entry ? 'eventLinks' ORDER BY id`);
    for (const { id, entry } of docs.rows) {
        const row = { path: `/commulingo/docs/${id}`, blocks: noAutoLinkStrings(entry.noAutoLink), pins: pins(entry, ENTRY_PINS) };
        if (row.blocks.length || row.pins.length) rows.push(row);
    }
    process.stdout.write(JSON.stringify(rows) + '\n');
})().then(() => db.end()).catch(error => { console.error(error); process.exitCode = 1; return db.end(); });
