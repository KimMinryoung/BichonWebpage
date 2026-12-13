#!/usr/bin/env node
// Do the watch/read links of the works (commulingo_works, migration 398) and
// the picture files (commulingo_media) still answer? Read-only: prints one
// summary line, then a line per link that is gone or could not be judged.
//   node scripts/audit-work-links.js [--all]      (--all lists the live ones too)
// A YouTube video is asked through oEmbed (404/401/403: removed or private);
// any other address is fetched. 404, 410 and a failed name lookup count as
// gone; a refusal to automatic clients (403, 429, 5xx, timeout) is "unsure",
// not gone. One request a second. scripts/audit-commulingo-links-daily runs it.
const db = require('../config/database');
const { mediaUrl } = require('../data/commulingo/media');

const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

async function probe(url, { goneOn = [404, 410] } = {}) {
    try {
        const res = await fetch(url, { redirect: 'follow', signal: AbortSignal.timeout(20000) });
        if (res.body) await res.body.cancel().catch(() => {});
        if (res.ok) return { state: 'live', detail: String(res.status) };
        return { state: goneOn.includes(res.status) ? 'gone' : 'unsure', detail: `HTTP ${res.status}` };
    } catch (err) {
        const code = err.cause && err.cause.code;
        return { state: code === 'ENOTFOUND' ? 'gone' : 'unsure', detail: code || err.name };
    }
}

const check = link => link.provider === 'youtube'
    ? probe(`https://www.youtube.com/oembed?format=json&url=${encodeURIComponent(`https://www.youtube.com/watch?v=${link.id}`)}`, { goneOn: [400, 401, 403, 404] })
    : probe(link.url);

async function main() {
    const all = process.argv.includes('--all');
    const works = (await db.query('SELECT term_id, links, parts FROM commulingo_works ORDER BY term_id')).rows;
    const media = (await db.query('SELECT id, file FROM commulingo_media ORDER BY id')).rows;
    const targets = [];
    for (const work of works) {
        (work.links || []).forEach(link => targets.push({ where: `term ${work.term_id}`, link }));
        (work.parts || []).forEach((part, i) => (part.links || []).forEach(link => targets.push({ where: `term ${work.term_id} part ${i + 1}`, link })));
    }
    media.forEach(row => targets.push({ where: `picture ${row.id}`, link: { provider: 'url', url: mediaUrl(row.file) } }));
    const lines = [];
    const count = { live: 0, gone: 0, unsure: 0 };
    for (const { where, link } of targets) {
        const result = await check(link);
        count[result.state] += 1;
        if (all || result.state !== 'live') {
            lines.push(`${result.state}\t${where}\t${link.provider === 'youtube' ? `youtube ${link.id}` : link.url}\t${result.detail}\tchecked ${link.checked || '-'}`);
        }
        await sleep(1000);
    }
    console.log(`Work links: ${targets.length} checked, ${count.gone} gone, ${count.unsure} unsure, ${count.live} live`);
    lines.sort().forEach(line => console.log(line));
}

main().then(() => process.exit(0), err => { console.error(err); process.exit(1); });
