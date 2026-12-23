// Walk trusted/rendered fragments without rewriting their HTML. Quoted '>' and
// comments are tokens, never prose. Keep paragraph context across inline tags.
//
// tokens(html) yields what this expression matched, in order:
//   /<!--[\s\S]*?-->|<\/?[A-Za-z][^>"']*(?:(?:"[^"]*"|'[^']*')[^>"']*)*>|<![^>]*>|[^<]+|</g
// The expression rescanned to the end of the text for every tag or comment
// that never closes, so its time grew with the square of the length, and the
// chat-link route feeds it text an anonymous client wrote. This scanner is
// linear: a tag scan that fails marks every position it passed outside a
// quote, and a later scan that reaches a marked position fails there at once.
function* tokens(html) {
    const s = String(html), n = s.length;
    const lastGt = s.lastIndexOf('>'), lastDq = s.lastIndexOf('"'), lastSq = s.lastIndexOf("'");
    let commentsEnd = false, dead = null;
    const tagEnd = (from) => {
        const passed = [];
        let k = from, ok = false;
        while (k < n && k <= lastGt) {
            if (dead && dead[k]) break;
            const c = s.charCodeAt(k);
            if (c === 62) { ok = true; break; }
            passed.push(k);
            if (c === 34 || c === 39) {
                if (k >= (c === 34 ? lastDq : lastSq)) break;
                k = s.indexOf(c === 34 ? '"' : "'", k + 1) + 1;
            } else k++;
        }
        if (ok) return k + 1;
        if (!dead) dead = new Uint8Array(n);
        for (const at of passed) dead[at] = 1;
        return -1;
    };
    let i = 0;
    while (i < n) {
        if (s.charCodeAt(i) !== 60) {
            const next = s.indexOf('<', i);
            const end = next < 0 ? n : next;
            yield s.slice(i, end);
            i = end;
            continue;
        }
        let end = -1;
        if (!commentsEnd && s.startsWith('<!--', i)) {
            const close = s.indexOf('-->', i + 4);
            if (close < 0) commentsEnd = true; else end = close + 3;
        }
        if (end < 0) {
            const at = s.charCodeAt(i + 1) === 47 ? i + 2 : i + 1;
            const c = s.charCodeAt(at) | 32;
            if (c >= 97 && c <= 122 && s.charCodeAt(at) < 128) end = tagEnd(at + 1);
        }
        if (end < 0 && s.charCodeAt(i + 1) === 33 && i < lastGt) end = s.indexOf('>', i) + 1;
        if (end < 0) end = i + 1;
        yield s.slice(i, end);
        i = end;
    }
}
const BLOCK = /^(?:p|div|li|td|th|tr|h[1-6]|blockquote|section|article|br|hr)$/;
const LITERAL = new Set(['code', 'pre', 'script', 'style', 'textarea']);

function tagInfo(token) {
    const match = token.match(/^<\s*(\/?)\s*([a-zA-Z0-9]+)/);
    return match ? { name: match[2].toLowerCase(), close: Boolean(match[1]), self: /\/\s*>$/.test(token) } : null;
}
function attributes(tag) {
    const out = Object.create(null);
    const rest = tag.replace(/^<\/?[\w-]+/, '').replace(/\/?\s*>$/, '');
    for (const m of rest.matchAll(/([^\s=<>/]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+)))?/g)) {
        out[m[1].toLowerCase()] = decode(m[2] ?? m[3] ?? m[4] ?? '');
    }
    return out;
}
function decode(text) {
    return text.replace(/&(?:amp|quot|apos|lt|gt|nbsp|#\d+|#x[\da-f]+);/gi, entity => {
        const named = { '&amp;': '&', '&quot;': '"', '&apos;': "'", '&lt;': '<', '&gt;': '>', '&nbsp;': ' ' };
        if (named[entity.toLowerCase()]) return named[entity.toLowerCase()];
        const n = entity[2].toLowerCase() === 'x' ? parseInt(entity.slice(3, -1), 16) : parseInt(entity.slice(2, -1), 10);
        return n > 0 && n <= 0x10ffff ? String.fromCodePoint(n) : entity;
    });
}
function walk(html, onText, onTag, afterContext) {
    const output = [];
    let group = { text: '', nodes: [] };
    let literals = 0, anchors = 0;
    // Tables are numbered in document order; a text inside one carries the
    // number of the innermost table (see tableCells below).
    let tables = 0;
    const tableStack = [];
    const flush = () => {
        for (const node of group.nodes) {
            if (!node.skip) output[node.index] = onText(node.text, { text: group.text, offset: node.offset, table: node.table });
        }
        if (group.text && afterContext) afterContext(group.text);
        group = { text: '', nodes: [] };
    };
    for (const value of tokens(html)) {
        const tag = tagInfo(value);
        const index = output.length;
        output.push(value);
        if (tag) {
            if (BLOCK.test(tag.name) || LITERAL.has(tag.name)) flush();
            if (onTag) output[index] = onTag(value, tag, { literal: literals > 0 });
            if (tag.name === 'table' && !tag.self && !literals) {
                if (tag.close) tableStack.pop(); else tableStack.push(tables++);
            }
            if (LITERAL.has(tag.name)) literals = Math.max(0, literals + (tag.close ? -1 : tag.self ? 0 : 1));
            // <cmplain> fences a hub name the linker left plain (linkify.js).
            if (tag.name === 'a' || tag.name === 'cmplain') anchors = Math.max(0, anchors + (tag.close ? -1 : tag.self ? 0 : 1));
        } else if (!value.startsWith('<') && !literals) {
            // Blank lines are paragraph boundaries in raw prose too.
            if (/\n\s*\n/.test(value)) {
                flush();
                output[index] = value.split(/(\n\s*\n)/).map(part => {
                    if (/\n\s*\n/.test(part)) return part;
                    const out = anchors ? part : onText(part, { text: part, offset: 0, table: tableStack[tableStack.length - 1] });
                    if (part && afterContext) afterContext(part);
                    return out;
                }).join('');
            } else {
                group.nodes.push({ index, text: value, offset: group.text.length, skip: anchors > 0, table: tableStack[tableStack.length - 1] });
                group.text += value;
            }
        }
    }
    flush();
    return output.join('');
}

// The body cells of every table, in the order walk() numbers the tables:
// [[row cells as plain text]] per table. A nested table is its own entry.
function tableCells(html) {
    const tables = [];
    const stack = [];
    let literals = 0;
    for (const value of tokens(html)) {
        const tag = tagInfo(value);
        const top = stack[stack.length - 1];
        if (tag) {
            if (LITERAL.has(tag.name)) literals = Math.max(0, literals + (tag.close ? -1 : tag.self ? 0 : 1));
            if (literals || tag.self) continue;
            if (tag.name === 'table') {
                if (tag.close) stack.pop();
                else { const t = { rows: [] }; tables.push(t); stack.push(t); }
            } else if (top && tag.name === 'tr' && !tag.close) top.rows.push(top.row = []);
            else if (top && top.row && (tag.name === 'td' || tag.name === 'th')) {
                if (tag.close) top.cell = null;
                else top.row.push(top.cell = { text: '', header: tag.name === 'th' });
            }
        } else if (top && top.cell && !value.startsWith('<') && !literals) top.cell.text += decode(value);
    }
    return tables.map(t => t.rows.filter(row => row.length && !row.every(cell => cell.header))
        .map(row => row.map(cell => cell.text.replace(/\s+/g, ' ').trim())));
}

module.exports = { walk, attributes, decode, tableCells, tokens };
