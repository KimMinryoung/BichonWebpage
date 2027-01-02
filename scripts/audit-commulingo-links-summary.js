#!/usr/bin/env node
'use strict';
// One-screen summary of the daily link audit (scripts/audit-commulingo-links-daily),
// read from the files that run leaves in temp_dev/. Totals first, then only the
// checks that found something, each with its first lines and the file to open.
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..', 'temp_dev');
const rendered = path.join(root, 'commulingo-rendered-links');
const MAX_LINES = 15;

function read(file) {
    try { return fs.readFileSync(file, 'utf8'); } catch { return null; }
}
function counts(line) {
    const out = {};
    for (const m of String(line || '').matchAll(/([a-z-]+)=(\d+)/g)) out[m[1]] = Number(m[2]);
    return out;
}
function rel(file) {
    return path.relative(path.join(__dirname, '..'), file);
}

const lines = [`CommuLingo 링크 일일 감사 요약 — ${new Date().toISOString().slice(0, 16).replace('T', ' ')} UTC`, ''];
const findings = [];
function finding(title, body, file) {
    const shown = body.slice(0, MAX_LINES);
    if (body.length > MAX_LINES) shown.push(`… 외 ${body.length - MAX_LINES}줄`);
    findings.push([`■ ${title}  (${rel(file)})`, ...shown.map(l => '  ' + l.trim())]);
}
function detail(text) {
    return String(text || '').split('\n').slice(1).filter(l => l.trim());
}

// Ambiguity candidates: unreviewed new expressions vs real collisions/risks.
const ambFile = path.join(root, 'commulingo-link-audit.json');
const amb = JSON.parse(read(ambFile) || '[]');
const plain = r => !r.reviewed && !(r.risks || []).length && !(r.collisions || []).length;
const fresh = amb.filter(plain);
const hard = amb.filter(r => !plain(r));
lines.push(`모호한 링크 후보   ${amb.length}  (승인 안 된 새 표현 ${fresh.length}, 충돌·위험 ${hard.length})`);
if (fresh.length) {
    const byEntry = new Map();
    for (const r of fresh) {
        const key = `${r.kind}:${r.id}`;
        if (!byEntry.has(key)) byEntry.set(key, { label: r.label, texts: [] });
        byEntry.get(key).texts.push(r.text);
    }
    finding(`승인 안 된 새 표현 ${fresh.length}건 (${byEntry.size}개 항목)`,
        [...byEntry].map(([key, v]) => `${key} — ${v.texts.join(' / ')}`), ambFile);
}
if (hard.length) {
    finding(`충돌·위험 ${hard.length}건`, hard.map(r => {
        const why = [...(r.risks || []), ...(r.collisions || []).map(c => c.kind ? `${c.kind}:${c.id}` : JSON.stringify(c))];
        return `${r.kind}:${r.id} ${r.lang} 「${r.text}」 ← ${why.join(', ')}`;
    }), ambFile);
}

// Rendered links.
const latest = JSON.parse(read(path.join(rendered, 'latest.json')) || 'null');
if (latest) {
    const failed = (latest.failures || []).length;
    lines.push(`화면 링크          ${latest.links.length}  (${latest.pages}쪽, 실패 ${failed})`);
    if (failed) finding(`못 읽은 쪽 ${failed}`, latest.failures.map(f => typeof f === 'string' ? f : JSON.stringify(f)), path.join(rendered, 'latest.json'));
} else {
    lines.push('화면 링크          수집 결과 없음');
}

const diffFile = path.join(rendered, 'daily-diff.txt');
const diffText = read(diffFile);
if (diffText) {
    const c = counts(diffText.split('\n')[0]);
    lines.push(`어제와 달라진 링크  추가 ${c.added || 0}, 삭제 ${c.removed || 0}`);
    if (c.added || c.removed) finding(`달라진 링크 추가 ${c.added || 0}, 삭제 ${c.removed || 0}`, detail(diffText).filter(l => !/^(removed|added):$/.test(l.trim())), diffFile);
}

const suspFile = path.join(rendered, 'suspects.txt');
const suspText = read(suspFile);
if (suspText) {
    const c = counts(suspText.split('\n')[0]);
    const n = ['part-of-longer-word', 'named-after', 'followed-by-name', 'preceded-by-name', 'glued-tail'].reduce((s, k) => s + (c[k] || 0), 0);
    lines.push(`의심 인물 링크      ${n}  (확인해 숨긴 것 ${c['reviewed-hidden'] || 0})`);
    if (n) finding(`의심 인물 링크 ${n}`, detail(suspText), suspFile);
}

const deadFile = path.join(rendered, 'dead-exceptions.txt');
const deadText = read(deadFile);
if (deadText) {
    const c = counts(deadText.split('\n')[0]);
    const n = (c['block-absent'] || 0) + (c['pin-absent'] || 0) + (c['pin-unlinked'] || 0);
    lines.push(`효과 없는 예외      ${n}  (차단 ${c.blocks || 0}·지정 ${c.pins || 0} 가운데)`);
    if (n) finding(`효과 없는 예외 ${n}`, detail(deadText), deadFile);
}

// The works' outside links and the picture files (scripts/audit-work-links.js).
const workFile = path.join(root, 'commulingo-work-links.txt');
const workText = read(workFile);
if (workText) {
    // Anywhere in the text: a log line (the DB pool's) can come before the totals.
    const m = workText.match(/(\d+) checked, (\d+) gone, (\d+) unsure/) || [];
    lines.push(`작품 링크·그림      ${m[1] || '?'}  (끊김 ${m[2] || '?'}, 판단 못 함 ${m[3] || '?'})`);
    const gone = detail(workText).filter(l => l.startsWith('gone'));
    if (gone.length) finding(`끊긴 작품 링크 ${gone.length}`, gone, workFile);
} else {
    lines.push('작품 링크·그림      검사 결과 없음');
}

lines.push('');
lines.push(findings.length ? `확인할 것 ${findings.length}가지` : '확인할 것 없음');
for (const f of findings) lines.push('', ...f);
process.stdout.write(lines.join('\n') + '\n');
