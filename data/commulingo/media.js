// Pictures on CommuLingo pages (migration 399). The file is in the public R2
// bucket under MEDIA_PREFIX, named by its content hash, and this module holds
// the check a stored row must pass and the shape a page prints.

const MEDIA_HOST = 'https://assets.cyber-lenin.com';
const MEDIA_PREFIX = 'commulingo/media/';
const FILE = /^[0-9a-f]{32}\.(jpg|png|webp)$/;
const ID = /^[a-z0-9][a-z0-9-]{0,199}$/;
const LICENSES = {
    'public-domain': { ko: '퍼블릭 도메인', en: 'Public domain' },
    cc0: { ko: 'CC0', en: 'CC0' },
    'cc-by': { ko: 'CC BY', en: 'CC BY' },
    'cc-by-sa': { ko: 'CC BY-SA', en: 'CC BY-SA' },
    // Art the site commissioned and paid for; sourceUrl is the artist's page.
    commissioned: { ko: '의뢰 작품', en: 'Commissioned work' },
};

function bad(message) {
    return Object.assign(new Error(message), { status: 400 });
}

function line(value, what, max) {
    if (typeof value !== 'string' || !value.trim() || value.length > max || /[\r\n]/.test(value)) throw bad(`${what} must be one line of 1–${max} characters`);
    return value.trim();
}

function mediaUrl(file) {
    return `${MEDIA_HOST}/${MEDIA_PREFIX}${file}`;
}

// The stored form of a picture, or an error that says which field is wrong.
function checkMedia(value) {
    if (!value || typeof value !== 'object' || Array.isArray(value)) throw bad('media must be an object');
    const keys = ['id', 'file', 'width', 'height', 'caption', 'credit', 'sourceUrl', 'license'];
    const extra = Object.keys(value).filter(key => !keys.includes(key));
    if (extra.length) throw bad(`media has unknown field ${extra.join(', ')}`);
    if (typeof value.id !== 'string' || !ID.test(value.id)) throw bad('media.id must be a lowercase slug');
    if (typeof value.file !== 'string' || !FILE.test(value.file)) throw bad('media.file must be <32 hex of the sha256>.<jpg|png|webp>');
    for (const side of ['width', 'height']) {
        if (!Number.isInteger(value[side]) || value[side] < 1 || value[side] > 20000) throw bad(`media.${side} must be the picture's ${side} in pixels`);
    }
    if (!value.caption || typeof value.caption !== 'object') throw bad('media.caption must be {ko, en}');
    let source = null;
    try { source = new URL(value.sourceUrl); } catch { /* refused below */ }
    if (typeof value.sourceUrl !== 'string' || value.sourceUrl.length > 500 || !source || source.protocol !== 'https:') throw bad('media.sourceUrl must be an https address');
    if (!Object.hasOwn(LICENSES, value.license)) throw bad(`media.license must be one of ${Object.keys(LICENSES).join(', ')}`);
    return {
        id: value.id,
        file: value.file,
        width: value.width,
        height: value.height,
        caption: { ko: line(value.caption.ko, 'media.caption.ko', 300), en: line(value.caption.en, 'media.caption.en', 300) },
        credit: line(value.credit, 'media.credit', 200),
        sourceUrl: value.sourceUrl,
        license: value.license,
    };
}

// One picture as a page prints it; `row` is a commulingo_media row.
function presentMedia(row, lang) {
    const en = lang === 'en';
    return {
        id: row.id,
        src: mediaUrl(row.file),
        width: row.width,
        height: row.height,
        caption: en ? row.caption_en : row.caption_ko,
        credit: row.credit,
        license: (LICENSES[row.license] || {})[en ? 'en' : 'ko'] || '',
        sourceUrl: row.source_url,
    };
}

module.exports = { MEDIA_HOST, MEDIA_PREFIX, LICENSES, checkMedia, presentMedia, mediaUrl };
