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

    const api = { of };
    if (typeof module === 'object' && module.exports) module.exports = api;
    else root.WarWords = api;
})(typeof window !== 'undefined' ? window : globalThis);
