// Conflicting accounts: one scene told differently by the people who were
// there (two memoirs, a memoir and the documents), set side by side.
//
// The data document event-accounts/<eventId> holds
//   { eventId, accounts: [{ id, title: {ko, en}, voices: [{ who: {ko, en},
//     personId?, work?: {ko, en}, url?, points: [{ko, en}, ...] }, ...],
//     note?: {ko, en} }] }
// and a standalone [[accounts:<id>]] paragraph in the event body places one
// box where the prose reaches that scene. An id the document lacks drops the
// paragraph, so a token never shows as text.
const { localize } = require('./localize');
const { getDataDocument } = require('./data-documents');

const ID = /^[a-z0-9][a-z0-9-]*$/;

function loadEventAccounts(eventId) {
    if (typeof eventId !== 'string' || !ID.test(eventId)) return null;
    const doc = getDataDocument(`event-accounts/${eventId}`);
    return doc && Array.isArray(doc.accounts) && doc.accounts.length ? doc : null;
}

const hasText = value => Boolean(value && typeof value === 'object'
    && typeof value.ko === 'string' && value.ko.trim()
    && typeof value.en === 'string' && value.en.trim());

// Problems with a document's shape, for the data-document validator.
function eventAccountsProblems(doc, key) {
    const problems = [];
    const eventId = key.slice('event-accounts/'.length);
    if (doc.eventId !== eventId) problems.push(`${key}: eventId must be ${eventId}`);
    if (!Array.isArray(doc.accounts) || !doc.accounts.length) return [...problems, `${key}: accounts missing`];
    const seen = new Set();
    doc.accounts.forEach((account, i) => {
        const at = `${key} accounts[${i}]`;
        if (!account || typeof account.id !== 'string' || !ID.test(account.id)) { problems.push(`${at}: id missing or malformed`); return; }
        if (seen.has(account.id)) problems.push(`${at}: duplicate id ${account.id}`);
        seen.add(account.id);
        if (!hasText(account.title)) problems.push(`${at}: title needs ko and en`);
        if (account.note !== undefined && !hasText(account.note)) problems.push(`${at}: note needs ko and en`);
        if (!Array.isArray(account.voices) || account.voices.length < 2) { problems.push(`${at}: at least two voices`); return; }
        account.voices.forEach((voice, j) => {
            const vat = `${at} voices[${j}]`;
            if (!voice || !hasText(voice.who)) { problems.push(`${vat}: who needs ko and en`); return; }
            if (voice.personId !== undefined && (typeof voice.personId !== 'string' || !ID.test(voice.personId))) problems.push(`${vat}: bad personId`);
            if (voice.work !== undefined && !hasText(voice.work)) problems.push(`${vat}: work needs ko and en`);
            if (voice.url !== undefined && !/^https?:\/\//.test(String(voice.url))) problems.push(`${vat}: url must be http(s)`);
            if (!Array.isArray(voice.points) || !voice.points.length || !voice.points.every(hasText)) problems.push(`${vat}: points need ko and en`);
        });
    });
    return problems;
}

const esc = text => String(text).replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));

function renderAccount(account, lang) {
    const kicker = lang === 'en' ? 'Conflicting accounts' : '엇갈린 증언';
    const voices = account.voices.map(voice => {
        const who = esc(localize(voice.who, lang));
        const name = voice.personId ? `<a class="commu-person-link" href="/commulingo/people/${esc(voice.personId)}">${who}</a>` : who;
        const workText = voice.work ? esc(localize(voice.work, lang)) : '';
        const work = workText
            ? `<span class="commu-account-work">${voice.url ? `<a href="${esc(voice.url)}" target="_blank" rel="noopener noreferrer">${workText}</a>` : workText}</span>`
            : '';
        const points = voice.points.map(point => `<li>${esc(localize(point, lang))}</li>`).join('');
        return `<section class="commu-account"><h3 class="commu-account-who">${name}${work}</h3><ul>${points}</ul></section>`;
    }).join('');
    const note = account.note ? `<p class="commu-accounts-note">${esc(localize(account.note, lang))}</p>` : '';
    return `<aside class="commu-accounts" id="accounts-${esc(account.id)}" aria-label="${esc(kicker)}: ${esc(localize(account.title, lang))}">`
        + `<p class="commu-accounts-kicker">${esc(kicker)}</p>`
        + `<p class="commu-accounts-title">${esc(localize(account.title, lang))}</p>`
        + `<div class="commu-accounts-voices${account.voices.length > 2 ? ' is-three' : ''}">${voices}</div>${note}</aside>`;
}

// Replace each [[accounts:<id>]] paragraph of the rendered body.
function placeEventAccounts(bodyHtml, doc, lang) {
    if (!bodyHtml) return bodyHtml;
    const byId = new Map(((doc && doc.accounts) || []).map(account => [account.id, account]));
    return bodyHtml.replace(/<p>\s*\[\[accounts:([a-z0-9][a-z0-9-]*)\]\]\s*<\/p>/g,
        (match, id) => (byId.has(id) ? renderAccount(byId.get(id), lang) : ''));
}

module.exports = { loadEventAccounts, eventAccountsProblems, placeEventAccounts };
