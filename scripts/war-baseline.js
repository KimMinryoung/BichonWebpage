#!/usr/bin/env node
// The battles' difficulty against a kept baseline: the ordinary player of
// scripts/war-balance.js fights every battle of both wars at every muster
// the season's plan can bring to it (war-balance.js --tiers: the units
// that join by the front's margin, from one who sent too few divisions to
// one who sent plenty, history's road's among them; each with and without
// the cards), and each win rate is set
// beside the one recorded in scripts/war-baseline.json, so a change to one
// board that moved another shows at once.
//
//   node scripts/war-baseline.js            measure and compare (minutes; `nice` on the production host)
//   node scripts/war-baseline.js --write    measure and keep as the new baseline (after a change that was meant)
//   node scripts/war-baseline.js --runs=300 battles per muster (default 200; the baseline's when comparing)
//   node scripts/war-baseline.js --history  history's road's musters alone (a third of the time; not with --write)
//   node scripts/war-baseline.js --jobs=2   worker threads (default: the cores less one; fewer on the production host)
//
// A rate is marked when it left the baseline by more than the lot can
// explain (three standard errors of the difference, and at least 8 points).
// Measuring only: not a test, not run by `npm test` or the deploy.
'use strict';

const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const FILE = path.join(__dirname, 'war-baseline.json');
const SCENARIOS = ['civil-war', 'great-patriotic-war'];
const args = process.argv.slice(2);
const HISTORY = args.includes('--history');
const WRITE = args.includes('--write') && !HISTORY;
const kept = fs.existsSync(FILE) ? JSON.parse(fs.readFileSync(FILE, 'utf8')) : null;
const runsArg = (args.find(a => a.startsWith('--runs=')) || '').slice(7);
const RUNS = Number(runsArg) || (!WRITE && kept ? kept.runs : 200);
const JOBS = args.filter(a => a.startsWith('--jobs='));

const now = { runs: RUNS, scenarios: {} };
for (const id of SCENARIOS) {
    const out = path.join(os.tmpdir(), `war-baseline-${process.pid}-${id}.json`);
    execFileSync(process.execPath, [path.join(__dirname, 'war-balance.js'), '--quick', `--runs=${RUNS}`, `--scenario=${id}`, `--json=${out}`, ...(HISTORY ? [] : ['--tiers']), ...JOBS], { stdio: ['ignore', 'ignore', 'inherit'] });
    now.scenarios[id] = JSON.parse(fs.readFileSync(out, 'utf8'));
    fs.rmSync(out);
}

const pct = r => Math.round(100 * r.wins / r.runs);
const label = r => `${r.battle} 여유 ${r.margin}${r.history ? ' (역사)' : ''}${r.cards.length ? ' +' + r.cards.join(',') : ''}`;
let moved = 0;
for (const id of SCENARIOS) {
    const cur = now.scenarios[id], old = kept && kept.scenarios[id];
    const stale = old && (old.rules !== cur.rules || old.edition !== cur.edition);
    console.log(`\n${id} · 판 r${cur.rules}e${cur.edition}${old ? ` · 기준 r${old.rules}e${old.edition}${stale ? ' (다른 판)' : ''}` : ' · 기준 없음'}`);
    console.log(`  ${'전투·여유·카드'.padEnd(44)} ${'기준'.padStart(5)} ${'지금'.padStart(5)} ${'차'.padStart(5)}  평균 턴`);
    for (const [key, r] of Object.entries(cur.results)) {
        const o = old && old.results[key];
        const p = r.wins / r.runs, q = o ? o.wins / o.runs : null;
        const se = o ? Math.sqrt(p * (1 - p) / r.runs + q * (1 - q) / o.runs) : 0;
        const diff = o ? pct(r) - pct(o) : null;
        const mark = o && Math.abs(p - q) > Math.max(3 * se, 0.08) ? '  ◀ 달라짐' : !o && old ? '  (새 판)' : '';
        if (mark.includes('달라짐')) moved++;
        console.log(`  ${label(r).padEnd(48)} ${(o ? pct(o) + '%' : '-').padStart(5)} ${(pct(r) + '%').padStart(5)} ${(diff === null ? '' : (diff > 0 ? '+' : '') + diff).padStart(5)}  ${r.turns === null ? '-' : r.turns}${mark}`);
    }
    if (!HISTORY) for (const key of Object.keys((old && old.results) || {})) if (!cur.results[key]) console.log(`  ${label(old.results[key]).padEnd(48)} ${(pct(old.results[key]) + '%').padStart(5)}     -        (없어진 판)`);
}
if (WRITE) {
    fs.writeFileSync(FILE, JSON.stringify(now, null, 1) + '\n');
    console.log(`\n기준으로 기록함: ${path.relative(process.cwd(), FILE)} (판마다 ${RUNS}판)`);
} else if (kept) {
    console.log(moved ? `\n기준에서 달라진 전투판 ${moved}곳. 뜻한 변경이면 --write로 기준을 다시 기록한다.` : '\n기준과 같다(제비의 오차 안).');
} else {
    console.log('\n기준이 없다: --write로 기록한다.');
}
