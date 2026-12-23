#!/usr/bin/env node
// The CSP names the pages' inline scripts by hash (config/csp-inline.js). That
// only holds while every inline script is fixed text, no markup carries an
// inline event attribute or a javascript: address, and the header really has
// no 'unsafe-inline' for scripts.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { inlineScripts, inlineScriptHashes, hashOf } = require('../../config/csp-inline');

const scripts = inlineScripts();
assert.ok(scripts.length > 0, 'the templates still hold inline scripts (theme, section)');
for (const script of scripts) {
    assert.ok(!script.templated, `${script.file}:${script.line}: an inline script holds a template tag; move the value to a JSON block, a <meta> or a data- attribute`);
}
const hashes = inlineScriptHashes();
for (const script of scripts) assert.ok(hashes.includes(hashOf(script.text)), `${script.file}:${script.line} is in the header`);

const root = path.join(__dirname, '..', '..');
const walk = (dir, extension, out = []) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) walk(full, extension, out);
        else if (entry.name.endsWith(extension)) out.push(full);
    }
    return out;
};
// An attribute named on… inside a tag, or a javascript: address. Template
// tags are taken out first so their own code (a => b, x.onclick) is not read
// as markup.
const HANDLER = /<[a-z][^<>]*\son[a-z]+\s*=/i;
const SCRIPT_URL = /(?:href|src|action)\s*=\s*["']?\s*javascript:/i;
for (const file of [...walk(path.join(root, 'views'), '.ejs'), ...walk(path.join(root, 'public'), '.html')]) {
    const markup = fs.readFileSync(file, 'utf8').replace(/<%[\s\S]*?%>/g, '');
    const name = path.relative(root, file);
    assert.ok(!HANDLER.test(markup), `${name}: inline event attribute (the CSP blocks it); use a listener`);
    assert.ok(!SCRIPT_URL.test(markup), `${name}: javascript: address (the CSP blocks it)`);
}

// The header itself, as helmet sends it.
const { securityHeaders } = require('../../config/security');
const headers = {};
const res = { setHeader: (key, value) => { headers[key.toLowerCase()] = value; }, getHeader: key => headers[key.toLowerCase()], removeHeader() {} };
securityHeaders({ headers: {} }, res, () => {});
const scriptSrc = headers['content-security-policy'].split(';').map(part => part.trim()).find(part => part.startsWith('script-src '));
assert.ok(scriptSrc, 'script-src is set');
assert.ok(!scriptSrc.includes("'unsafe-inline'"), "script-src has no 'unsafe-inline'");
assert.ok(!/https:\/\/cdn/.test(scriptSrc), 'script-src names no library CDN');
for (const hash of hashes) assert.ok(scriptSrc.includes(hash), `${hash} is sent`);
console.log(`csp inline: ${scripts.length} inline scripts, ${hashes.length} hashes, no inline handlers`);
