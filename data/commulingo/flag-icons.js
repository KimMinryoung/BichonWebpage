// CommuLingo — nationality flags for the person cards.
//
// Real public-domain flag SVGs are vendored under public/flags/<code>.svg
// (sourced from Wikimedia Commons; korea.svg, the Korean peninsula used for
// the single Korean national background, is drawn from Natural Earth
// coastlines) and served statically, so the card markup
// only carries a small <img> tag — the browser caches each flag once no matter
// how many cards reuse it.
//
// A person shows up to two flags, citizenship first (the more important one),
// then documented national/ethnic background: e.g. Stalin → 🇸🇺 Soviet Union,
// then Georgia. The second flag must never be inferred from birthplace alone.
//
// This registry is still code, and knowingly so: the flag itself is an SVG file
// under public/, which is baked into the image, so a new nation needs a deploy
// no matter where the code list lives. Everything else about a person's
// nationality — which code they carry, the label shown — is DB. The leninbot
// repo keeps the same code list for the curator's schema
// (commulingo/people.py `_NATIONALITY_CODES`), so adding a nation
// means both repos plus the asset. The drift check verifies that every code in
// use by a person actually has a flag here.
//
// To add a nation: drop public/flags/<code>.svg in place and add the code to
// FLAG_NAMES below; the curator may then set citizenship_code / origin_code to
// that key. Codes not listed here render nothing (no broken image).

// code -> default localized label, used as the tooltip when the row carries no
// explicit label text of its own.
const FLAG_NAMES = {
    ...Object.fromEntries(require('./additional-countries.json').map(({ code, ko, en }) => [code, { ko, en }])),
    soviet: { ko: '소련', en: 'Soviet Union' },
    russia: { ko: '러시아', en: 'Russia' },
    ukraine: { ko: '우크라이나', en: 'Ukraine' },
    georgia: { ko: '그루지야', en: 'Georgia' },
    armenia: { ko: '아르메니아', en: 'Armenia' },
    azerbaijan: { ko: '아제르바이잔', en: 'Azerbaijan' },
    belarus: { ko: '벨라루스', en: 'Belarus' },
    kazakhstan: { ko: '카자흐스탄', en: 'Kazakhstan' },
    latvia: { ko: '라트비아', en: 'Latvia' },
    lithuania: { ko: '리투아니아', en: 'Lithuania' },
    estonia: { ko: '에스토니아', en: 'Estonia' },
    poland: { ko: '폴란드', en: 'Poland' },
    finland: { ko: '핀란드', en: 'Finland' },
    germany: { ko: '독일', en: 'Germany' },
    austria: { ko: '오스트리아', en: 'Austria' },
    hungary: { ko: '헝가리', en: 'Hungary' },
    france: { ko: '프랑스', en: 'France' },
    italy: { ko: '이탈리아', en: 'Italy' },
    uk: { ko: '영국', en: 'United Kingdom' },
    usa: { ko: '미국', en: 'United States' },
    china: { ko: '중국', en: 'China' },
    netherlands: { ko: '네덜란드', en: 'Netherlands' },
    belgium: { ko: '벨기에', en: 'Belgium' },
    bulgaria: { ko: '불가리아', en: 'Bulgaria' },
    cuba: { ko: '쿠바', en: 'Cuba' },
    spain: { ko: '스페인', en: 'Spain' },
    romania: { ko: '루마니아', en: 'Romania' },
    yugoslavia: { ko: '유고슬라비아', en: 'Yugoslavia' },
    'serbia': { ko: '세르비아', en: 'Serbia' },
    'croatia': { ko: '크로아티아', en: 'Croatia' },
    'slovenia': { ko: '슬로베니아', en: 'Slovenia' },
    'montenegro': { ko: '몬테네그로', en: 'Montenegro' },
    'bosnia-herzegovina': { ko: '보스니아 헤르체고비나', en: 'Bosnia and Herzegovina' },
    'switzerland': { ko: '스위스', en: 'Switzerland' },
    czechia: { ko: '체코', en: 'Czechia' },
    'east-germany': { ko: '동독', en: 'East Germany' },
    uzbekistan: { ko: '우즈베키스탄', en: 'Uzbekistan' },
    moldova: { ko: '몰도바', en: 'Moldova' },
    turkmenistan: { ko: '투르크메니스탄', en: 'Turkmenistan' },
    tajikistan: { ko: '타지키스탄', en: 'Tajikistan' },
    kyrgyzstan: { ko: '키르기스스탄', en: 'Kyrgyzstan' },
    japan: { ko: '일본', en: 'Japan' },
    india: { ko: '인도', en: 'India' },
    turkey: { ko: '튀르키예', en: 'Turkey' },
    greece: { ko: '그리스', en: 'Greece' },
    argentina: { ko: '아르헨티나', en: 'Argentina' },
    chile: { ko: '칠레', en: 'Chile' },
    'north-korea': { ko: '조선민주주의인민공화국', en: "Democratic People's Republic of Korea" },
    'south-korea': { ko: '대한민국', en: 'South Korea' },
    vietnam: { ko: '베트남', en: 'Vietnam' },
    albania: { ko: '알바니아', en: 'Albania' },
    angola: { ko: '앙골라', en: 'Angola' },
    'burkina-faso': { ko: '부르키나파소', en: 'Burkina Faso' },
    congo: { ko: '콩고민주공화국', en: 'DR Congo' },
    ghana: { ko: '가나', en: 'Ghana' },
    'guinea-bissau': { ko: '기니비사우', en: 'Guinea-Bissau' },
    indonesia: { ko: '인도네시아', en: 'Indonesia' },
    mozambique: { ko: '모잠비크', en: 'Mozambique' },
    peru: { ko: '페루', en: 'Peru' },
    trinidad: { ko: '트리니다드 토바고', en: 'Trinidad and Tobago' },
    portugal: { ko: '포르투갈', en: 'Portugal' },
    brazil: { ko: '브라질', en: 'Brazil' },
    'el-salvador': { ko: '엘살바도르', en: 'El Salvador' },
    grenada: { ko: '그레나다', en: 'Grenada' },
    guyana: { ko: '가이아나', en: 'Guyana' },
    nicaragua: { ko: '니카라과', en: 'Nicaragua' },
    'south-africa': { ko: '남아프리카 공화국', en: 'South Africa' },
    tanzania: { ko: '탄자니아', en: 'Tanzania' },
    ireland: { ko: '아일랜드', en: 'Ireland' },
    slovakia: { ko: '슬로바키아', en: 'Slovakia' },
    czechoslovakia: { ko: '체코슬로바키아', en: 'Czechoslovakia' },
    korea: { ko: '조선', en: 'Korea' },
    martinique: { ko: '마르티니크', en: 'Martinique' },
    israel: { ko: '이스라엘', en: 'Israel' },
    afghanistan: { ko: '아프가니스탄', en: 'Afghanistan' },
    // Peoples of Russia's republics, as a national background (origin) only:
    // citizenship stays russia/soviet (2026-12-24 Bichon decision). The flags are
    // those of the present republics.
    chechnya: { ko: '체첸', en: 'Chechnya' },
    ingushetia: { ko: '잉구셰티야', en: 'Ingushetia' },
};

function hasFlag(code) {
    return typeof code === 'string' && Object.prototype.hasOwnProperty.call(FLAG_NAMES, code);
}

function escapeAttr(value) {
    return String(value == null ? '' : value)
        .replace(/&/g, '&amp;')
        .replace(/"/g, '&quot;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;');
}

// Localized default label for a code, or '' when unknown.
function flagLabel(code, lang) {
    const entry = hasFlag(code) ? FLAG_NAMES[code] : null;
    if (!entry) return '';
    return (lang === 'en' ? entry.en : entry.ko) || entry.en || entry.ko || '';
}

// /flags/*.svg is served as immutable for 30 days, so a redrawn flag must get a
// new URL: the query carries a short hash of the file, read once per code.
const flagVersions = new Map();
function flagSrc(code) {
    if (!flagVersions.has(code)) {
        let version = '';
        try {
            const body = require('fs').readFileSync(require('path').join(__dirname, '../../public/flags', `${code}.svg`));
            version = require('crypto').createHash('sha1').update(body).digest('hex').slice(0, 8);
        } catch { /* missing file: plain URL, the drift check reports it */ }
        flagVersions.set(code, version);
    }
    const version = flagVersions.get(code);
    return `/flags/${code}.svg${version ? `?v=${version}` : ''}`;
}

// One flag <img>, optionally wrapped in a link to its people filter page.
// `label` overrides the default tooltip text; `kindLabel` prefixes the tooltip.
function flagImg(code, label, kindLabel, href) {
    if (!hasFlag(code)) return '';
    const name = label || FLAG_NAMES[code].ko;
    const title = kindLabel ? `${kindLabel}: ${name}` : name;
    const img = (
        `<img class="commu-flag" src="${flagSrc(code)}" ` +
        `alt="${escapeAttr(name)}" title="${escapeAttr(title)}" loading="lazy" decoding="async" width="20" height="14">`
    );
    if (!href) return img;
    return (
        `<a class="commu-flag-link" href="${escapeAttr(href)}" ` +
        `aria-label="${escapeAttr(title)}">${img}</a>`
    );
}

module.exports = { FLAG_NAMES, hasFlag, flagLabel, flagImg, flagSrc };
