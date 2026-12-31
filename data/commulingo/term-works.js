// Works (작품): glossary entries that are a film, a book, a play, a picture or
// a piece of music, with the facts of the work kept as fields (migration 398,
// commulingo_works) instead of only in the prose. One module holds the kinds,
// the credit roles, the check a stored row must pass and the shape a page
// prints, so the editing tool and the screen cannot disagree.

const WORK_KINDS = {
    film: { ko: '영화', en: 'Film' },
    series: { ko: 'TV 시리즈', en: 'TV series' },
    animation: { ko: '애니메이션', en: 'Animation' },
    documentary: { ko: '기록영화', en: 'Documentary' },
    literature: { ko: '문학', en: 'Literature' },
    stage: { ko: '공연', en: 'Stage work' },
    art: { ko: '미술', en: 'Visual art' },
    architecture: { ko: '건축', en: 'Architecture' },
    photo: { ko: '사진', en: 'Photograph' },
    music: { ko: '음악', en: 'Music' },
    song: { ko: '노래', en: 'Song' },
    game: { ko: '게임', en: 'Game' },
};

const WORK_ROLES = {
    author: { ko: '지은이', en: 'Author' },
    director: { ko: '감독', en: 'Director' },
    screenwriter: { ko: '각본', en: 'Screenplay' },
    composer: { ko: '작곡', en: 'Composer' },
    lyricist: { ko: '작사', en: 'Lyrics' },
    artist: { ko: '작가', en: 'Artist' },
    photographer: { ko: '촬영', en: 'Photographer' },
    choreographer: { ko: '안무', en: 'Choreography' },
    performer: { ko: '출연', en: 'Performer' },
    architect: { ko: '건축가', en: 'Architect' },
    developer: { ko: '개발', en: 'Developer' },
};

// The language of a copy a link leads to (a text's, or a film's speech).
const LINK_LANGS = {
    ko: { ko: '한국어', en: 'Korean' },
    en: { ko: '영어', en: 'English' },
    ru: { ko: '러시아어', en: 'Russian' },
    zh: { ko: '중국어', en: 'Chinese' },
    de: { ko: '독일어', en: 'German' },
    fr: { ko: '프랑스어', en: 'French' },
    ja: { ko: '일본어', en: 'Japanese' },
    ka: { ko: '조지아어', en: 'Georgian' },
    uk: { ko: '우크라이나어', en: 'Ukrainian' },
    lt: { ko: '리투아니아어', en: 'Lithuanian' },
    silent: { ko: '무성', en: 'Silent' },
};

const PERSON_ID = /^[a-z0-9][a-z0-9-]{0,199}$/;
const YOUTUBE_ID = /^[A-Za-z0-9_-]{11}$/;
const DAY = /^\d{4}-\d{2}-\d{2}$/;

function bad(message) {
    return Object.assign(new Error(message), { status: 400 });
}

function only(value, keys, what) {
    if (!value || typeof value !== 'object' || Array.isArray(value)) throw bad(`${what} must be an object`);
    const extra = Object.keys(value).filter(key => !keys.includes(key));
    if (extra.length) throw bad(`${what} has unknown field ${extra.join(', ')}`);
}

function line(value, what, max) {
    if (typeof value !== 'string' || !value.trim() || value.length > max || /[\r\n]/.test(value)) throw bad(`${what} must be one line of 1–${max} characters`);
    return value.trim();
}

function pair(value, what, max) {
    only(value, ['ko', 'en'], what);
    return { ko: line(value.ko, `${what}.ko`, max), en: line(value.en, `${what}.en`, max) };
}

function list(value, what, max) {
    if (value === undefined) return [];
    if (!Array.isArray(value) || value.length > max) throw bad(`${what} must be a list of at most ${max}`);
    return value;
}

// A person with a card is named by id, so the card's name and its link are
// never copied here; anyone else is written out in both languages.
function checkCreator(value, what) {
    only(value, ['role', 'personId', 'name'], what);
    if (!Object.hasOwn(WORK_ROLES, value.role)) throw bad(`${what}.role must be one of ${Object.keys(WORK_ROLES).join(', ')}`);
    if ((value.personId === undefined) === (value.name === undefined)) throw bad(`${what} takes personId or name, one of them`);
    if (value.personId !== undefined) {
        if (typeof value.personId !== 'string' || !PERSON_ID.test(value.personId)) throw bad(`${what}.personId must be a person id`);
        return { role: value.role, personId: value.personId };
    }
    return { role: value.role, name: pair(value.name, `${what}.name`, 120) };
}

// Where the work can be watched, heard or seen. A YouTube video is its id, not
// a pasted address; `channel` is who put it up, `official` whether that is the
// rights holder (a studio's own channel, an archive), `checked` the day the
// link was last seen working, `lang` (optional) the language of that copy.
function checkLink(value, what) {
    only(value, ['provider', 'id', 'url', 'channel', 'official', 'checked', 'lang'], what);
    const out = { provider: value.provider };
    if (value.provider === 'youtube') {
        if (typeof value.id !== 'string' || !YOUTUBE_ID.test(value.id)) throw bad(`${what}.id must be an 11-character YouTube video id`);
        if (value.url !== undefined) throw bad(`${what}: a youtube link takes id, not url`);
        out.id = value.id;
    } else if (value.provider === 'url') {
        let parsed = null;
        try { parsed = new URL(value.url); } catch { /* refused below */ }
        if (typeof value.url !== 'string' || value.url.length > 500 || !parsed || parsed.protocol !== 'https:') throw bad(`${what}.url must be an https address`);
        if (/(^|\.)(youtube\.com|youtu\.be)$/.test(parsed.hostname)) throw bad(`${what}: write a YouTube video as provider youtube with its id`);
        if (value.id !== undefined) throw bad(`${what}: a url link takes url, not id`);
        out.url = value.url;
    } else {
        throw bad(`${what}.provider must be youtube or url`);
    }
    out.channel = line(value.channel, `${what}.channel`, 80);
    if (typeof value.official !== 'boolean') throw bad(`${what}.official must be true or false`);
    out.official = value.official;
    if (typeof value.checked !== 'string' || !DAY.test(value.checked) || Number.isNaN(Date.parse(value.checked))) throw bad(`${what}.checked must be a date, YYYY-MM-DD`);
    out.checked = value.checked;
    if (value.lang !== undefined) {
        if (!Object.hasOwn(LINK_LANGS, value.lang)) throw bad(`${what}.lang must be one of ${Object.keys(LINK_LANGS).join(', ')}`);
        out.lang = value.lang;
    }
    return out;
}

function checkPart(value, what) {
    only(value, ['title', 'original', 'year', 'links'], what);
    const out = { title: pair(value.title, `${what}.title`, 200) };
    if (value.original !== undefined) out.original = line(value.original, `${what}.original`, 200);
    if (value.year !== undefined) {
        if (!Number.isInteger(value.year) || value.year < 1 || value.year > 2100) throw bad(`${what}.year must be a year`);
        out.year = value.year;
    }
    out.links = list(value.links, `${what}.links`, 10).map((link, i) => checkLink(link, `${what}.links[${i}]`));
    return out;
}

// A plot summary in one language: paragraphs parted by a blank line.
function prose(value, what, max) {
    if (typeof value !== 'string' || !value.trim() || value.length > max || value.includes('\r')) throw bad(`${what} must be 1–${max} characters of text`);
    return value.trim().replace(/\n{2,}/g, '\n\n');
}

// One stretch of the plot, in story order. A series tells it by episode
// (`part`, the 1-based place of an entry of `parts`, each at most once); a
// work without parts names the stretch itself (`title`: a game's day, a
// novel's book). The page prints every stretch folded (presentWork).
function checkPlot(value, what, parts, seen) {
    only(value, ['part', 'title', 'summary'], what);
    if ((value.part === undefined) === (value.title === undefined)) throw bad(`${what} takes part or title, one of them`);
    only(value.summary, ['ko', 'en'], `${what}.summary`);
    const summary = { ko: prose(value.summary.ko, `${what}.summary.ko`, 2000), en: prose(value.summary.en, `${what}.summary.en`, 4500) };
    if (value.part === undefined) return { title: pair(value.title, `${what}.title`, 200), summary };
    if (!Number.isInteger(value.part) || value.part < 1 || value.part > parts.length) throw bad(`${what}.part must be the number of one of the work's ${parts.length} parts`);
    if (seen.has(value.part)) throw bad(`${what}.part ${value.part} already has a summary`);
    seen.add(value.part);
    return { part: value.part, summary };
}

// The stored form of a work, or an error that says which field is wrong.
function checkWork(value) {
    only(value, ['kind', 'creators', 'parts', 'links', 'plot'], 'work');
    if (!Object.hasOwn(WORK_KINDS, value.kind)) throw bad(`work.kind must be one of ${Object.keys(WORK_KINDS).join(', ')}`);
    const parts = list(value.parts, 'work.parts', 60).map((part, i) => checkPart(part, `work.parts[${i}]`));
    const seen = new Set();
    return {
        kind: value.kind,
        creators: list(value.creators, 'work.creators', 40).map((creator, i) => checkCreator(creator, `work.creators[${i}]`)),
        parts,
        links: list(value.links, 'work.links', 10).map((link, i) => checkLink(link, `work.links[${i}]`)),
        plot: list(value.plot, 'work.plot', 80).map((entry, i) => checkPlot(entry, `work.plot[${i}]`, parts, seen)),
    };
}

function pick(value, lang) {
    return value ? (lang === 'en' ? value.en : value.ko) || '' : '';
}

function presentLink(link, lang) {
    const en = lang === 'en';
    const youtube = link.provider === 'youtube';
    let host = '';
    if (!youtube) {
        try { host = new URL(link.url).hostname.replace(/^www\./, ''); } catch { host = ''; }
    }
    return {
        href: youtube ? `https://www.youtube.com/watch?v=${link.id}` : link.url,
        site: youtube ? (en ? 'YouTube' : '유튜브') : host,
        channel: link.official ? (en ? `${link.channel} (official)` : `${link.channel} 공식`) : link.channel,
        lang: pick(LINK_LANGS[link.lang], lang),
    };
}

// The work as one language's page prints it: `raw` is the store's shape, whose
// creators already carry the card name for a personId (terms-store.js).
function presentWork(raw, lang) {
    if (!raw || !WORK_KINDS[raw.kind]) return null;
    // Credits grouped by role in the order the roles first appear.
    const credits = [];
    (raw.creators || []).forEach(creator => {
        const role = WORK_ROLES[creator.role];
        if (!role) return;
        let group = credits.find(item => item.role === creator.role);
        if (!group) {
            group = { role: creator.role, label: pick(role, lang), people: [] };
            credits.push(group);
        }
        group.people.push({ id: creator.personId || '', name: pick(creator.name, lang) });
    });
    return {
        kind: raw.kind,
        kindLabel: pick(WORK_KINDS[raw.kind], lang),
        credits,
        parts: (raw.parts || []).map(part => ({
            title: pick(part.title, lang),
            original: part.original || '',
            year: part.year || null,
            links: (part.links || []).map(link => presentLink(link, lang)),
        })),
        links: (raw.links || []).map(link => presentLink(link, lang)),
        // Each stretch of the plot: `part` (0 for a titled stretch) numbers the
        // row, `paragraphs` is the summary as the page folds it away.
        plot: (raw.plot || []).map(entry => {
            const part = entry.part ? (raw.parts || [])[entry.part - 1] : null;
            if (entry.part && !part) return null;
            return {
                part: entry.part || 0,
                title: pick(part ? part.title : entry.title, lang),
                paragraphs: pick(entry.summary, lang).split(/\n{2,}/).map(text => text.trim()).filter(Boolean),
            };
        }).filter(entry => entry && entry.paragraphs.length),
    };
}

// The 작품 filter of the glossary list: every work, then each kind that has one.
function workKindsWithCounts(terms, lang) {
    const counts = {};
    (terms || []).forEach(term => { if (term.work) counts[term.work.kind] = (counts[term.work.kind] || 0) + 1; });
    return Object.keys(WORK_KINDS).filter(kind => counts[kind])
        .map(kind => ({ id: kind, label: pick(WORK_KINDS[kind], lang), count: counts[kind] }));
}

// The works of one person, oldest first, for the person page: every glossary
// entry whose work record names the person id among its creators, and every
// work whose entry links the person without crediting them (a person the work
// shows). Nothing is stored on the card: crediting or linking a person on a
// work is what lists it.
const PORTRAYED = { ko: '등장인물', en: 'Portrayed' };

function worksOfPerson(terms, personId, lang) {
    const rows = [];
    (terms || []).forEach(term => {
        const work = term.work;
        if (!work || !WORK_KINDS[work.kind]) return;
        const roles = [];
        (work.creators || []).forEach(creator => {
            if (creator.personId === personId && WORK_ROLES[creator.role] && !roles.includes(creator.role)) roles.push(creator.role);
        });
        // A person the work's entry links (its people) without crediting is someone
        // the work shows: a character of the musical, a figure of the memoir.
        const portrayed = !roles.length && (term.people || []).some(person => person && person.id === personId);
        if (!roles.length && !portrayed) return;
        rows.push({
            id: term.id,
            title: pick(term.term, lang),
            year: term.startYear || null,
            kindLabel: pick(WORK_KINDS[work.kind], lang),
            roles: portrayed ? [pick(PORTRAYED, lang)] : roles.map(role => pick(WORK_ROLES[role], lang)),
            blurb: pick(term.blurb, lang),
        });
    });
    return rows.sort((a, b) => (a.year || 9999) - (b.year || 9999) || a.title.localeCompare(b.title, lang === 'en' ? 'en' : 'ko'));
}

module.exports = { WORK_KINDS, WORK_ROLES, checkWork, presentWork, workKindsWithCounts, worksOfPerson };
