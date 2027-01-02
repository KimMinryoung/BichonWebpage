#!/usr/bin/env node
'use strict';
// SessionStart hook: the daily link audit's totals at the start of a session,
// so its findings and its failures are seen without opening temp_dev/.
// The audit (scripts/audit-commulingo-links-daily) removes its summary when it
// starts and writes it when it ends, so a missing or old summary means the
// last run did not finish. Says nothing where there is no temp_dev/ (a cloud
// session or a lone clone).
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..', '..', 'temp_dev');
const file = path.join(root, 'commulingo-link-audit-summary.txt');
const STALE_HOURS = 36;

function message() {
    if (process.env.CLAUDE_CODE_REMOTE === 'true' || !fs.existsSync(root)) return null;
    let text, age;
    try {
        text = fs.readFileSync(file, 'utf8');
        age = (Date.now() - fs.statSync(file).mtimeMs) / 3600000;
    } catch {
        return 'CommuLingo 링크 일일 감사: 요약 없음. 마지막 실행이 끝나지 않았거나 지금 실행 중이다 '
            + '(journalctl -t audit-commulingo-links-daily --since yesterday).';
    }
    // Title, totals and the "확인할 것 N가지" line; the findings stay in the file.
    const lines = text.split('\n');
    const end = lines.findIndex(line => /^확인할 것/.test(line));
    const head = lines.slice(0, end === -1 ? 12 : end + 1).filter(line => line.trim());
    if (age > STALE_HOURS) head.push(`주의: ${Math.floor(age / 24)}일 전 결과다. 그 뒤 실행은 끝나지 않았다.`);
    head.push('자세히: temp_dev/commulingo-link-audit-summary.txt');
    return head.join('\n');
}

const text = message();
if (text) {
    process.stdout.write(JSON.stringify({
        systemMessage: text,
        hookSpecificOutput: { hookEventName: 'SessionStart', additionalContext: text },
    }) + '\n');
}
