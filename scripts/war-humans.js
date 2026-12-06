#!/usr/bin/env node
// The war games' measuring bots against the people who played: every battle
// a stored play fought is fought again by the ordinary player
// (scripts/war-balance.js) from the very board the person was handed
// (the divisions and cards of that person's own plan), on the version the
// play was played on, and the person's result is set beside the bot's win
// rate. So it shows whether the bot's rate says anything about people: the
// wins the rates foretell against the wins there were.
//
// The plays are read from an export, not from the database (the admin MCP's
// sql_read with outPath, into scripts/content/war-humans/):
//   war_game_plays.json    select run_id, attempt, scenario, rules, (stats->>'edition')::int edition,
//                          visitor, decisions, created_at, log from war_game_plays where decisions >= 5
//   war_battle_plays.json  select run_id, scenario, battle, rules, edition, visitor, decisions,
//                          ended, result, turn, created_at, moves from war_battle_plays
//
//   node scripts/war-humans.js                       every play whose version can still be played
//   node scripts/war-humans.js --owner=<visitor,…>   those visitors' plays are told apart (the designer knows the boards)
//   node scripts/war-humans.js --runs=200            the bot's battles per board (default 100)
//   node scripts/war-humans.js --dir=<folder>        where the exports are
//
// A play of the running version is replayed here; an older one on the tree
// of its kept copy's revision (config/war-frozen.json, `git archive` into a
// temporary folder); one whose version has no copy left is counted and left
// out. A person's tries at one battle with the same orders (a war sent again
// after a later season) count once. Measuring only; about a second a board,
// `nice` on the production host.
'use strict';
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync, spawnSync } = require('node:child_process');

const ROOT = path.join(__dirname, '..');
const args = process.argv.slice(2);
const opt = (name, fallback) => { const a = args.find(x => x.startsWith(`--${name}=`)); return a ? a.slice(name.length + 3) : fallback; };

// ── One version's plays, in a process of its own on that version's tree ──
//   --child <tree> <rows.json> <scenario> <runs>
if (args[0] === '--child') {
    const [, tree, file, scenario, runs] = args;
    process.argv = process.argv.slice(0, 2).concat(`--scenario=${scenario}`);
    const D = require(path.join(tree, 'public/js/war/scenarios', scenario + '.js'));
    const G = require(path.join(tree, 'public/js/war/engine.js')).create(D);
    const Balance = require(path.join(tree, 'scripts/war-balance.js'));
    const rate = b => {
        // (One seed for the board's battles, the lots running on from battle to battle as in the baseline's measure:
        // a seed of its own for each battle would make the first lots of every battle nearly the same.)
        let wins = 0;
        Balance.reseed(7);
        for (let i = 0; i < Number(runs); i++) if (Balance.ordinaryBattle(b).result === 'won') wins++;
        return wins / Number(runs);
    };
    const out = [];
    for (const r of JSON.parse(fs.readFileSync(file, 'utf8'))) {
        const who = { visitor: r.visitor || '', run: r.run_id.slice(0, 8), at: r.created_at };
        if (r.moves) {
            // A battle's own page: the rehearsal's board.
            const s = G.rehearse(r.battle);
            if (!s) continue;
            const board = s.battle;
            const p = rate(board);
            for (const m of r.moves) if (s.phase !== 'battle' || s.battle !== board || !G.act(s, ...m)) break;
            const f = s.battles[r.battle];
            out.push(Object.assign({ kind: 'page', battle: r.battle, units: board.units.filter(u => u.side === board.def.sides.player).length, bot: p, human: f && !f.assumed ? f.result : null, turns: f ? f.turns : null, orders: JSON.stringify(r.moves) }, who));
            continue;
        }
        const s = G.start();
        let open = null;
        const close = () => {
            if (!open) return;
            const f = s.battles[open.battle];
            open.human = f && !f.assumed ? f.result : null;
            open.turns = f ? f.turns : null;
            open.orders = JSON.stringify(open.orders);
            delete open.board;
            out.push(open);
            open = null;
        };
        for (const e of r.log) {
            const was = s.battle;
            if (!G.act(s, ...e)) break;
            if (open && s.battle === open.board && String(e[0]).startsWith('b:')) open.orders.push(e);
            if (s.phase === 'battle' && s.battle && s.battle !== was && (!open || open.board !== s.battle)) {
                close();
                const b = s.battle;
                open = Object.assign({ kind: 'war', battle: b.def.id, season: G.turnData(s).id, board: b, units: b.units.filter(u => u.side === b.def.sides.player).length, bot: rate(b), orders: [] }, who);
            } else if (open && s.battle !== open.board) close();
        }
        close();
        const lost = s.phase === 'done' && s.outcome && !s.outcome.stars;
        // The front that fell, as the lost season's plan left it: the divisions sent there and the margin its
        // battle's result left (a war that ends after a lost battle may have been lost by the plan: nothing sent).
        const last = s.records[s.records.length - 1];
        const fell = lost && last ? Object.entries(last.fronts).filter(([id, f]) => D.fronts[id].defeat && f.after <= D.fronts[id].defeat.at).map(([id, f]) => ({ id, divisions: f.divisions, margin: Math.round(f.margin * 10) / 10, before: f.before })) : [];
        const afterBattle = lost && Object.values(s.battles).some(b => b.result === 'lost' && !b.assumed) && G.canRetryBattle && G.canRetryBattle(s);
        out.push(Object.assign({ kind: 'end', attempt: r.attempt, seasons: s.records.length, of: D.turns.length, lost, how: lost ? (afterBattle ? 'battle' : 'plan') : null, fell, season: G.turnData(s).id }, who));
    }
    process.stdout.write(JSON.stringify(out));
    process.exit(0);
}

// ── The plays, by version ──
const DIR = path.resolve(opt('dir', path.join(__dirname, 'content', 'war-humans')));
const RUNS = Number(opt('runs', 100));
const OWNER = new Set(opt('owner', '').split(',').filter(Boolean));
const rowsOf = file => (fs.existsSync(path.join(DIR, file)) ? (r => (r.value ? r.value.rows : r.rows || r))(JSON.parse(fs.readFileSync(path.join(DIR, file), 'utf8'))) : []);
const plays = rowsOf('war_game_plays.json').concat(rowsOf('war_battle_plays.json'));
if (!plays.length) { console.error(`no plays in ${DIR}: export them first (the queries are at the head of this file)`); process.exit(1); }
const versionOf = r => `${r.scenario} r${r.rules}e${r.edition === null || r.edition === undefined ? 1 : r.edition}`;
const groups = new Map();
for (const r of plays) groups.set(versionOf(r), (groups.get(versionOf(r)) || []).concat(r));

const frozen = JSON.parse(fs.readFileSync(path.join(ROOT, 'config', 'war-frozen.json'), 'utf8')).snapshots;
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'war-humans-'));
const trees = new Map();
function treeOf(scenario, rules, edition) {
    const G = require('../public/js/war/engine.js').create(require(`../public/js/war/scenarios/${scenario}.js`));
    if (G.RULES === rules && G.EDITION === edition) return ROOT;
    const snap = frozen.find(x => x.scenarios[scenario] && x.scenarios[scenario].rules === rules && x.scenarios[scenario].edition === edition && !x.scenarios[scenario].older);
    if (!snap) return null;
    if (!trees.has(snap.rev)) {
        const dir = path.join(tmp, snap.rev);
        fs.mkdirSync(dir);
        // (The words became data on 2026-12-05: a tree before that has no data/war.)
        for (const paths of [['public/js/war', 'scripts/war-balance.js', 'services', 'data/war'], ['public/js/war', 'scripts/war-balance.js', 'services']]) {
            try { execFileSync('sh', ['-c', `git -C "${ROOT}" archive ${snap.rev} ${paths.join(' ')} 2>/dev/null | tar -x -C "${dir}" 2>/dev/null`]); } catch { continue; }
            if (fs.existsSync(path.join(dir, 'scripts/war-balance.js'))) break;
        }
        trees.set(snap.rev, dir);
    }
    return trees.get(snap.rev);
}

const fights = [], ends = [], left = [];
for (const [version, rows] of [...groups].sort()) {
    const { scenario, rules } = rows[0];
    const edition = rows[0].edition === null || rows[0].edition === undefined ? 1 : rows[0].edition;
    const tree = treeOf(scenario, rules, edition);
    if (!tree) { left.push(`${version} (${rows.length})`); continue; }
    const file = path.join(tmp, version.replace(/\W+/g, '-') + '.json');
    fs.writeFileSync(file, JSON.stringify(rows));
    const run = spawnSync(process.execPath, [__filename, '--child', tree, file, scenario, String(RUNS)], { encoding: 'utf8', maxBuffer: 1 << 28 });
    if (run.status !== 0) { console.error(`${version}: ${run.stderr.trim().split('\n').slice(-3).join(' | ')}`); left.push(`${version} (${rows.length}, 재생 실패)`); continue; }
    for (const x of JSON.parse(run.stdout)) (x.kind === 'end' ? ends : fights).push(Object.assign(x, { version }));
}
fs.rmSync(tmp, { recursive: true, force: true });

// A person's same battle with the same orders, sent again: once.
const seen = new Set();
const distinct = fights.filter(f => { const k = `${f.run}:${f.battle}:${f.orders}`; if (seen.has(k)) return false; seen.add(k); return true; });
const whoOf = f => (OWNER.has(f.visitor) ? '소유자' : '방문객');
const pct = p => `${Math.round(100 * p)}%`.padStart(4);

console.log(`사람이 둔 전투와 같은 판의 보통 봇 승률 (봇 ${RUNS}판씩)\n`);
console.log(`  ${'누구'.padEnd(5)} ${'방문자'.padEnd(7)} ${'판'.padEnd(28)} ${'전투'.padEnd(11)} 부대 시도  보통 봇  사람`);
// (Plays in the order they were begun, a war's battles in the order they were fought.)
const sorted = distinct.map((f, i) => ({ f, i })).sort((a, b) => (a.f.at < b.f.at ? -1 : a.f.at > b.f.at ? 1 : a.i - b.i)).map(x => x.f);
// Which try at that battle it was for that person: a person learns a board.
const tries = new Map();
for (const f of sorted) { const k = `${f.visitor}:${f.battle}`; tries.set(k, (tries.get(k) || 0) + 1); f.nth = tries.get(k); }
for (const f of sorted) {
    console.log(`  ${whoOf(f).padEnd(5)} ${f.visitor.slice(0, 6).padEnd(7)} ${f.version.padEnd(28)} ${f.battle.padEnd(11)} ${String(f.units).padStart(3)} ${String(f.nth).padStart(3)}    ${pct(f.bot)}   ${f.human === 'won' ? `승 ${f.turns}턴` : f.human === 'lost' ? `패 ${f.turns}턴` : '끝내지 않음'}${f.kind === 'page' ? ' (전투 페이지)' : ''}`);
}
console.log('\n끝까지 둔 전투: 사람이 이긴 수와, 봇 승률이 사람의 승률이었다면 나왔을 수');
for (const who of ['방문객', '소유자']) {
    const done = distinct.filter(f => whoOf(f) === who && f.human);
    if (!done.length) continue;
    const won = done.filter(f => f.human === 'won').length;
    const expected = done.reduce((a, f) => a + f.bot, 0);
    // How far the rates sort the person's wins from the losses: the share of (won, lost) pairs in which the won battle had the higher rate (0.5: no better than a coin).
    let pairs = 0, hit = 0;
    for (const w of done.filter(f => f.human === 'won')) for (const l of done.filter(f => f.human === 'lost')) { pairs++; hit += w.bot > l.bot ? 1 : w.bot === l.bot ? 0.5 : 0; }
    const first = done.filter(f => f.nth === 1), later = done.filter(f => f.nth > 1);
    const part = list => `${list.length}판 ${list.filter(f => f.human === 'won').length}승(봇이라면 ${list.reduce((a, f) => a + f.bot, 0).toFixed(1)})`;
    console.log(`  ${who}: ${done.length}판 중 ${won}승 · 봇 승률대로라면 ${expected.toFixed(1)}승 · 첫 시도 ${part(first)}, 다시 한 시도 ${part(later)} · 이긴 판을 진 판보다 높게 매긴 비율 ${pairs ? (hit / pairs).toFixed(2) : '-'} (0.5면 동전)`);
}
const wars = new Map();
for (const e of ends) { const k = e.run; if (!wars.has(k) || wars.get(k).seasons < e.seasons) wars.set(k, e); }
console.log('\n전쟁 (같은 전쟁의 다시 하기는 가장 멀리 간 것 하나)');
for (const who of ['방문객', '소유자']) {
    const list = [...wars.values()].filter(e => whoOf(e) === who);
    if (!list.length) continue;
    const lost = list.filter(e => e.lost);
    console.log(`  ${who}: ${list.length}판 · 패배 ${lost.length} (결산에서 ${lost.filter(e => e.how === 'plan').length}, 전투를 진 뒤 ${lost.filter(e => e.how === 'battle').length}) · 보낸 시기 ${list.map(e => `${e.seasons}/${e.of}`).join(', ')}`);
    const tries = ends.filter(e => whoOf(e) === who && e.lost);
    for (const e of tries) console.log(`    ${e.run}#${e.attempt} ${e.season}에서 패배(${e.how === 'battle' ? '전투를 진 뒤' : '결산에서'}): ${e.fell.map(f => `무너진 전선 ${f.id}에 보낸 사단 ${f.divisions}, 여유 ${f.margin}, 선 ${f.before}→0`).join(' / ') || '-'}`);
}
if (left.length) console.log(`\n재생할 판이 남아 있지 않아 뺀 기록: ${left.join(', ')}`);
