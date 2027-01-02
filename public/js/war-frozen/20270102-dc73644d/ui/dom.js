/* DOM helpers of the war games' screen (war/ui/game.js): elements and
   svg nodes from a tag and attributes, links that open beside the game, svg
   markup as a node, signed numbers, a label's rough width, and the grammar
   round a scenario's word: the Korean particle after it, and what an English
   screen (the page's lang; dev_docs/war-engine.md 「영어 화면」) does instead. */
(function (root) {
    'use strict';

    const SVG_NS = 'http://www.w3.org/2000/svg';

    function el(tag, attrs, ...children) {
        const node = document.createElement(tag);
        for (const [k, v] of Object.entries(attrs || {})) {
            if (v === null || v === undefined || v === false) continue;
            if (k === 'class') node.className = v;
            else if (k === 'text') node.textContent = v;
            else if (k.startsWith('on')) node.addEventListener(k.slice(2), v);
            else node.setAttribute(k, v === true ? '' : v);
        }
        for (const child of children.flat()) {
            if (child === null || child === undefined || child === false) continue;
            node.append(child.nodeType ? child : document.createTextNode(String(child)));
        }
        return node;
    }

    function svg(tag, attrs, text) {
        const node = document.createElementNS(SVG_NS, tag);
        for (const [k, v] of Object.entries(attrs || {})) if (v !== null && v !== undefined) node.setAttribute(k, v);
        if (text !== undefined) node.textContent = text;
        return node;
    }

    // Reference links open beside the game, so reading one never ends a
    // season in progress.
    const NEW_TAB = { target: '_blank', rel: 'noopener' };

    function link([label, href]) {
        return el('a', Object.assign({ href }, NEW_TAB), label);
    }

    // An svg string from war/art.js as a node.
    function picture(markup) {
        const t = document.createElement('template');
        t.innerHTML = markup;
        return t.content.firstChild;
    }

    const signed = n => (n > 0 ? '+' : n < 0 ? '−' : '±') + Math.abs(n);

    // Rough width of a label: Hangul at full size, Latin and digits at ~0.6.
    const textWidth = (t, size) => Array.from(t).reduce((w, ch) => w + (ch.charCodeAt(0) > 0x2e80 ? size : size * 0.6), 0);

    // A Korean particle after a word from the scenario: a for a final
    // consonant (사단이, 곡물이), b without one (장갑열차를, 봉기가).
    // Closing quotes and brackets are read past (「강철 사단」이), digits as
    // read aloud (제1군이, 제2군이 → 군; 2호가).
    // An English screen takes the word as it is: its texts carry their own
    // grammar round the value.
    const ENGLISH = document.documentElement.lang === 'en';
    const josa = (word, a, b) => {
        if (ENGLISH) return word;
        const last = word.replace(/[」』)\]"'’”\s]+$/, '').slice(-1);
        if (/\d/.test(last)) return word + ('013678'.includes(last) ? a : b);
        const code = last.charCodeAt(0) - 0xac00;
        return word + (code >= 0 && code < 11172 && code % 28 ? a : b);
    };

    // The names of a list before its last, as a text takes them ahead of the
    // last name: 「A과 B와 」 with the particles a and b, "A, B and " in English.
    const listLead = (names, a, b, word) => (ENGLISH
        ? (names.length > 1 ? `${names.slice(0, -1).join(', ')} ${word} ` : '')
        : names.slice(0, -1).map(n => josa(n, a, b) + ' ').join(''));
    // A whole list joined by one word: 「사건과 갈림길」, "Incident, Crossroads and Cards"
    // (the word comes between every pair in Korean, before the last in English).
    const joined = (names, word) => (ENGLISH && names.length > 2 ? `${names.slice(0, -1).join(', ')}${word}${names[names.length - 1]}` : names.join(word));
    // An object and what was done to it: 「도시를 되찾았다」, "retook the city".
    const objectThen = (object, verb) => (ENGLISH ? `${verb} ${object}` : `${josa(object, '을', '를')} ${verb}`);
    // A card's title without its owner: 「트로츠키의 열차」 → 열차, "Trotsky's Train" → Train.
    const ownerless = title => title.replace(ENGLISH ? /^.*(?:['’]s|s['’]) / : /^.*의 /, '');

    // English counts: a text is written with its unit in the plural ("{1}
    // divisions", "+{0} cities"), and one of them reads in the singular
    // ("1 division", "+1 city", "1 more army"). Only the counted words the
    // games use are turned; Korean has no such form.
    const ONE = { armies: 'army', divisions: 'division', cities: 'city', turns: 'turn', units: 'unit', cells: 'cell', cards: 'card', fronts: 'front', axes: 'axis', battles: 'battle', periods: 'period', points: 'point', sorties: 'sortie', enemies: 'enemy' };
    const ONE_RE = new RegExp(`(^|[^\\d.,/])([+−-]?1 (?:(?:more|fewer|enemy|Red|command|German) )?)(${Object.keys(ONE).join('|')})\\b`, 'g');
    const counted = text => (ENGLISH ? String(text).replace(ONE_RE, (m, a, n, w) => a + n + ONE[w]) : text);
    // A count beside its unit, as a label writes it: 「사단3」, "3 divisions".
    const tally = (unit, n) => (ENGLISH ? counted(`${n} ${unit}`) : `${unit}${n}`);

    // A spoken line with each sentence on its own row, so it reads at a
    // glance. `part` turns a sentence into nodes (a glossary's links); a
    // mark of omission (…) stays with the sentence it opens.
    function sentences(text, part) {
        const out = [];
        String(text).split(/(?<=[.!?])\s+/).forEach((s, i) => {
            if (i) out.push(el('br'));
            out.push(...(part ? part(s) : [s]));
        });
        return out;
    }

    root.WarDom = { el, svg, link, picture, signed, josa, listLead, objectThen, ownerless, joined, counted, tally, textWidth, sentences, NEW_TAB, ENGLISH };
})(window);
