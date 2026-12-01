// Walk trusted/rendered fragments without rewriting their HTML. Quoted '>' and
// comments are tokens, never prose. Keep paragraph context across inline tags.
const TOKEN = /<!--[\s\S]*?-->|<\/?[A-Za-z][^>"']*(?:(?:"[^"]*"|'[^']*')[^>"']*)*>|<![^>]*>|[^<]+|</g;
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
    for (const m of String(html).matchAll(TOKEN)) {
        const value = m[0], tag = tagInfo(value);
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
    for (const m of String(html).matchAll(TOKEN)) {
        const value = m[0], tag = tagInfo(value);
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

module.exports = { walk, attributes, decode, tableCells };
