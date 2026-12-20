/* global module */
/* The war games' words are data (data/war/, services/war-text.js;
   dev_docs/war-engine.md 「화면 문구」). WarWords.of(words) is how a script
   or a template asks for one: of(words)(key, …values) is the text of key
   with {0}, {1}… filled in ({0:note} reads the same; {{ and }} are braces).
   A key the words do not have reads as the key. show: what a value is
   written as (the pages escape theirs). */
(function (root) {
    'use strict';

    const of = (words, show = String) => (key, ...values) => (words[key] === undefined ? key
        : words[key].replace(/\{\{|\}\}|\{(\d+)(?::[^}]*)?\}/g, (m, i) => (m === '{{' ? '{' : m === '}}' ? '}' : show(values[i]))));

    // A date's first day as the games' words write it, { y, m, d } (or null):
    // Korean 「1920년 2월 25일–3월 2일」, 「1919년 8월 말」, 「1918년 9–12월」;
    // English "25 February – 2 March 1920", "February 25 – March 2, 1920",
    // "late August 1919", "September–December 1918". A month's 초·중순·말
    // (early, mid, late) is its 5th, 15th, 28th; a month alone its 1st. An
    // English date also says how its month is written short (mon: "Feb").
    const PART = { 초: 5, 중순: 15, 말: 28, early: 5, mid: 15, late: 28 };
    const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
    const KO_DATE = /(\d{4})년\s*(\d{1,2})(?:[–-]\d{1,2})?월(?:\s*(\d{1,2})일|\s*(초|중순|말))?/;
    const EN_DATE = new RegExp(`(?:\\b(early|mid|late)[- ]+|\\b(\\d{1,2})(?:st|nd|rd|th)?(?:\\s*[–-]\\s*\\d{1,2}(?:st|nd|rd|th)?)?\\s+)?\\b(${MONTHS.join('|')})[a-z]*\\.?(?:\\s+(\\d{1,2})(?!\\d))?`, 'i');
    function dateOf(text) {
        const date = String(text || '');
        const ko = KO_DATE.exec(date);
        if (ko) return { y: Number(ko[1]), m: Number(ko[2]), d: ko[3] ? Number(ko[3]) : PART[ko[4]] || 1 };
        const en = EN_DATE.exec(date);
        const year = en && /\b(\d{4})\b/.exec(date.slice(en.index));
        if (!year) return null;
        const m = MONTHS.indexOf(en[3].toLowerCase()) + 1;
        return { y: Number(year[1]), m, d: en[1] ? PART[en[1].toLowerCase()] : Number(en[2] || en[4] || 1), mon: en[3][0].toUpperCase() + en[3].slice(1).toLowerCase() };
    }
    // The same as one number to sort by (a date that cannot be read sorts last).
    const dayOf = text => { const at = dateOf(text); return at ? at.y * 10000 + at.m * 100 + at.d : Infinity; };

    const api = { of, dateOf, dayOf };
    if (typeof module === 'object' && module.exports) module.exports = api;
    else root.WarWords = api;
})(typeof window !== 'undefined' ? window : globalThis);
