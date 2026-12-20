#!/usr/bin/env node
// How much of the war games' words is in English (data/war/en/, dev_docs/
// war-engine.md 「영어 화면」): for each file, the names translated, the names
// still read in Korean, and the names the English file should not have.
//   node scripts/war-text-coverage.js            the counts
//   node scripts/war-text-coverage.js --missing  and every name still in Korean
const fs = require('fs');
const warText = require('../services/war-text');

const FILES = [['text.json'], ['pages.json'], ['scenarios', 'civil-war.json'], ['scenarios', 'great-patriotic-war.json']];
const all = process.argv.includes('--missing');
for (const parts of FILES) {
    const name = parts.join('/');
    const ko = JSON.parse(fs.readFileSync(warText.fileOf('ko', ...parts), 'utf8'));
    const file = warText.fileOf('en', ...parts);
    if (!fs.existsSync(file)) { console.log(`${name}: no English file (0/${Object.keys(ko).length})`); continue; }
    const en = JSON.parse(fs.readFileSync(file, 'utf8'));
    const missing = Object.keys(ko).filter(k => !Object.hasOwn(en, k));
    const stray = Object.keys(en).filter(k => !Object.hasOwn(ko, k));
    console.log(`${name}: ${Object.keys(ko).length - missing.length}/${Object.keys(ko).length} in English, ${missing.length} still Korean${stray.length ? `, ${stray.length} unknown: ${stray.join(', ')}` : ''}`);
    if (all) for (const k of missing) console.log(`  ${k}`);
}
let listed = [];
try { listed = JSON.parse(fs.readFileSync(warText.PUBLIC_FILE, 'utf8')); } catch (error) { /* none published */ }
const path = require('path');
const { SCENARIOS } = require('../services/war-map');
for (const id of ['civil-war', 'great-patriotic-war']) {
    // The share images drawn in English (python3 scripts/war-og-images.py --en).
    const dir = path.join(__dirname, '..', 'public', SCENARIOS[id].pictureDir);
    const drawn = fs.readdirSync(dir).filter(f => /^og-.*\.jpg$/.test(f) && !f.endsWith('.en.jpg'));
    const lacking = drawn.filter(f => !fs.existsSync(path.join(dir, f.replace(/\.jpg$/, '.en.jpg'))));
    console.log(`${id}: ${drawn.length - lacking.length}/${drawn.length} share images in English`);
    console.log(`${id}: ${warText.englishInPlace(id) ? 'files in place' : 'files missing'}, ${listed.includes(id) ? 'published' : 'not published'} (data/war/en/public.json)`);
}
