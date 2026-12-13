#!/usr/bin/env node
// Upload CommuLingo pictures to the public R2 bucket (cyber-lenin-assets,
// served at https://assets.cyber-lenin.com). Every file in
// scripts/content/media/files/ named <32 hex of its sha256>.<jpg|png|webp>
// goes to commulingo/media/<name>; one already there is skipped, and nothing
// is ever deleted or overwritten (the name is the content). A file whose name
// does not match its content is refused. Run through scripts/sync-media-r2,
// which loads the R2 credentials; ops/systemd/commulingo-media-sync.{service,
// timer} runs it every five minutes.
//
//   scripts/sync-media-r2 [--dry-run]
//
// To stage a picture: scripts/sync-media-r2.js --stage <file> copies it into
// the folder under its content name and prints that name (needs no
// credentials).

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { MEDIA_PREFIX } = require('../data/commulingo/media');

const DIR = path.resolve(__dirname, 'content/media/files');
const TYPES = { '.jpg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp' };
const NAME = /^[0-9a-f]{32}\.(jpg|png|webp)$/;
const contentName = (body, ext) => crypto.createHash('sha256').update(body).digest('hex').slice(0, 32) + ext;

async function main() {
    const args = process.argv.slice(2);
    if (args[0] === '--stage') {
        const source = args[1];
        const ext = path.extname(source || '').toLowerCase().replace('.jpeg', '.jpg');
        if (!source || !TYPES[ext]) throw new Error('usage: --stage <file.jpg|png|webp>');
        const body = fs.readFileSync(source);
        const name = contentName(body, ext);
        fs.mkdirSync(DIR, { recursive: true });
        fs.writeFileSync(path.join(DIR, name), body);
        console.log(name);
        return;
    }
    const dryRun = args.includes('--dry-run');
    const files = fs.existsSync(DIR) ? fs.readdirSync(DIR).filter(name => NAME.test(name)).sort() : [];
    if (!files.length) { console.log('no pictures staged'); return; }
    const r2 = require('../services/r2').createR2Client();
    const remote = await r2.list(MEDIA_PREFIX);
    let uploaded = 0;
    for (const name of files) {
        if (remote.has(MEDIA_PREFIX + name)) continue;
        const body = fs.readFileSync(path.join(DIR, name));
        const ext = path.extname(name);
        if (contentName(body, ext) !== name) throw new Error(`${name} is not named by its content`);
        if (!dryRun) await r2.put(MEDIA_PREFIX + name, body, TYPES[ext]);
        console.log(`${dryRun ? 'would upload' : 'uploaded'} ${name} (${body.length} bytes)`);
        uploaded += 1;
    }
    console.log(`${uploaded} new of ${files.length} staged, bucket ${r2.bucket}`);
}

main().catch(err => { console.error(err.message); process.exit(1); });
