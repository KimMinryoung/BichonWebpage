// The inline scripts the CSP allows, by hash. script-src has no
// 'unsafe-inline': an inline script runs only if its exact text is one found
// here, so markup injected into a page cannot run script.
//
// Every <script> without src that is not a JSON data block in the templates (views/) and the
// static pages (public/*.html) is read at startup and its SHA-256 goes into
// the header. Such a script must hold no template tag: a value that varies
// would change the hash from one response to the next. Its data goes beside
// it instead, in a <script type="application/json"> block, a <meta> or a
// data- attribute, which are not executed and need no hash. Inline event
// attributes (onclick="…") are never allowed; tests/unit/csp-inline.js checks
// both rules, and that no script is left out.
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const SCRIPT = /<script(\s[^>]*)?>([\s\S]*?)<\/script>/gi;
// Blocks a browser does not run as script. Speculation rules are not among
// them: a browser asks the CSP before applying an inline rule set, and not
// every one accepts the 'inline-speculation-rules' keyword alone, so those
// blocks are hashed like scripts.
const DATA_TYPE = /\btype\s*=\s*["']?application\/(?:ld\+)?json\b/i;

function filesUnder(dir, extension, out = []) {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) filesUnder(full, extension, out);
        else if (entry.name.endsWith(extension)) out.push(full);
    }
    return out;
}

// [{ file, line, text, templated }] for every inline executable script.
function inlineScripts() {
    const files = [...filesUnder(path.join(ROOT, 'views'), '.ejs'), ...filesUnder(path.join(ROOT, 'public'), '.html')];
    const found = [];
    for (const file of files) {
        const source = fs.readFileSync(file, 'utf8');
        for (const match of source.matchAll(SCRIPT)) {
            const attributes = match[1] || '';
            if (/\bsrc\s*=/i.test(attributes) || DATA_TYPE.test(attributes)) continue;
            found.push({
                file: path.relative(ROOT, file),
                line: source.slice(0, match.index).split('\n').length,
                text: match[2],
                templated: match[2].includes('<%'),
            });
        }
    }
    return found;
}

function hashOf(text) {
    return `'sha256-${crypto.createHash('sha256').update(text, 'utf8').digest('base64')}'`;
}

function inlineScriptHashes() {
    const hashes = new Set();
    for (const script of inlineScripts()) {
        if (script.templated) {
            // It could never match; the test refuses it before a deploy.
            console.error(`[csp] ${script.file}:${script.line} inline script holds a template tag and will be blocked`);
            continue;
        }
        hashes.add(hashOf(script.text));
    }
    return [...hashes];
}

module.exports = { inlineScripts, inlineScriptHashes, hashOf };
