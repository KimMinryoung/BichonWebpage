// The words of the war games' screen (public/js/war/ui/game.js), kept as
// data: data/war/text.json, { key: text } with {0}, {1}… where the screen
// puts its values in ({0:name} carries a note for the editor; {{ and }} are
// braces). data/ is the host's own directory in production, so a change of
// the file is served at once, with no deploy: this module reads it again
// when its time stamp changes, and the page names the script by the text's
// hash. A file that does not parse leaves the last good text in place.
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const FILE = path.join(__dirname, '..', 'data', 'war', 'text.json');
let seen = null;      // the file's mtime at the last read
let current = null;   // { version, script }

function scriptOf(json) {
    const text = JSON.parse(json);
    if (!text || typeof text !== 'object' || Array.isArray(text)) throw new Error('not an object of texts');
    for (const [key, value] of Object.entries(text)) if (typeof value !== 'string') throw new Error(`${key} is not a text`);
    // </script> cannot close the tag from inside a text; U+2028/9 end a line in old engines.
    const body = JSON.stringify(text).replace(/</g, '\\u003c').replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029');
    return { version: crypto.createHash('sha1').update(json).digest('hex').slice(0, 12), script: `window.WarText=${body};\n` };
}

function read() {
    let mtime;
    try {
        mtime = fs.statSync(FILE).mtimeMs;
        if (mtime === seen && current) return current;
        current = scriptOf(fs.readFileSync(FILE, 'utf8'));
        seen = mtime;
    } catch (error) {
        if (!current) throw new Error(`war text (${FILE}): ${error.message}`);
        if (mtime !== seen) { seen = mtime; console.error(`[war text] kept the last good text: ${error.message}`); }
    }
    return current;
}

module.exports = { FILE, scriptOf, version: () => read().version, script: () => read().script };
