#!/usr/bin/env node
// The words of the war games' screen are data (data/war/text.json, served
// live by services/war-text.js): every text the screen asks for is there
// with the values it fills in, no Korean is written in the screen's script
// but particles and names looked up in a scenario, and a kept version's
// pages can be pointed at their own copy (scripts/war-freeze.js).
// @group game
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
// The parser ESLint brings (not a dependency of its own here).
const acorn = require(require.resolve('acorn', { paths: [require.resolve('eslint')] }));
const warText = require('../../services/war-text');

const ROOT = path.join(__dirname, '../..');
const src = fs.readFileSync(path.join(ROOT, 'public/js/war/ui/game.js'), 'utf8');
const text = JSON.parse(fs.readFileSync(warText.FILE, 'utf8'));
const HAN = /[가-힣ㄱ-ㅎ]/;

// Every txt('key', …) names a text, and the text asks for no value the call does not give.
const used = new Set();
const korean = [];
(function walk(node, parent, key) {
    if (!node || typeof node.type !== 'string') return;
    if (node.type === 'CallExpression' && node.callee.type === 'Identifier' && node.callee.name === 'txt') {
        const [first, ...values] = node.arguments;
        assert.ok(first && first.type === 'Literal' && typeof first.value === 'string', `txt's key is written out (line ${node.loc.start.line})`);
        assert.ok(Object.hasOwn(text, first.value), `data/war/text.json has ${first.value} (line ${node.loc.start.line})`);
        used.add(first.value);
        const asked = [...text[first.value].matchAll(/\{(\d+)(?::[^}]*)?\}/g)].map(m => Number(m[1]));
        assert.ok(asked.every(i => i < values.length), `${first.value} asks for value ${Math.max(-1, ...asked)}, the screen gives ${values.length}`);
    }
    const written = node.type === 'Literal' && typeof node.value === 'string' ? node.value : node.type === 'TemplateLiteral' ? node.quasis.map(q => q.value.cooked).join('') : null;
    if (written !== null && HAN.test(written)) {
        const particle = parent.type === 'CallExpression' && parent.callee.name === 'josa' && parent.arguments[0] !== node;
        const looked = parent.type === 'BinaryExpression' && key === 'right' && /\.term$/.test(src.slice(parent.left.start, parent.left.end));
        if (!particle && !looked) korean.push(`line ${node.loc.start.line}: ${written.slice(0, 40)}`);
    }
    for (const k of Object.keys(node)) {
        const v = node[k];
        if (Array.isArray(v)) v.forEach(c => c && typeof c.type === 'string' && walk(c, node, k));
        else if (v && typeof v.type === 'string') walk(v, node, k);
    }
})(acorn.parse(src, { ecmaVersion: 'latest', sourceType: 'script', locations: true }), null, null);
assert.deepEqual(korean, [], 'the screen\'s words are in data/war/text.json, not in game.js');
assert.deepEqual(Object.keys(text).filter(k => !used.has(k)), [], 'no text the screen does not ask for');

// Two texts are cut by another's words: they hold what is cut.
assert.ok(text['g.1'].includes(text['foeMarker.anchor']), 'g.1 holds foeMarker.anchor (the enemy marker\'s label is written in before it)');
assert.ok(text['ORDER_WORDS.4'].startsWith(text['undo.strip']), 'ORDER_WORDS.4 opens with undo.strip (the take-back button drops it)');

// The script the pages load: the texts as one assignment, named by their hash.
const made = warText.scriptOf('{"a":"</script>{0}"}');
assert.equal(made.script, 'window.WarText={"a":"\\u003c/script>{0}"};\n');
assert.match(made.version, /^[0-9a-f]{12}$/);
assert.notEqual(made.version, warText.scriptOf('{"a":"b"}').version);
assert.throws(() => warText.scriptOf('{"a":1}'), /not a text/);
assert.throws(() => warText.scriptOf('[]'), /not an object/);
assert.equal(warText.script(), warText.scriptOf(fs.readFileSync(warText.FILE, 'utf8')).script);

// The pages name the words as scripts/war-freeze.js looks for them.
const freeze = fs.readFileSync(path.join(ROOT, 'scripts/war-freeze.js'), 'utf8');
const named = /const TEXT_SRC = '(.*)';/.exec(freeze)[1].replace(/\\'/g, '\'');
assert.ok(fs.readFileSync(path.join(ROOT, 'views/public/war/scripts.ejs'), 'utf8').includes(`src=${named}`), 'views/public/war/scripts.ejs names the words as war-freeze.js expects');

console.log('war text: ok');
