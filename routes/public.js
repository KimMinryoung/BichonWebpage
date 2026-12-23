const express = require('express');
const { cachedResearchList, cachedPagesList, cachedHubCurations } = require('../services/public-lists');
const { asyncHandler } = require('../utils/async-handler');
const path = require('path');
const fs = require('fs');
const router = express.Router();
const db = require('../config/database');
const redis = require('../config/redis');
const seo = require('../utils/seo');
const errorPage = require('../utils/error-page');
const { setNoStore } = require('../utils/http');
const { sanitizePost } = require('../utils/sanitize');
const { escapeHtml } = require('../utils/markdown');
const { loadRecentCommuLingoItems } = require('../services/commulingo-updates');
const { loadCommuLingoPeople } = require('../data/commulingo/people-store');
const { loadCommuLingoTerms } = require('../data/commulingo/terms-store');
const { loadCommuLingoHistoryEvents } = require('../data/commulingo/history-events-store');
const { loadCommuLingoDrills } = require('../data/commulingo/drills');
const { countryCodes: commuLingoCountryCodes } = require('../data/commulingo/country-geography');
const { listCommuLingoDocs } = require('../data/commulingo/docs-store');
const { isKoreanOnlyPath } = require('../config/menu-languages');
const { menuHidden } = require('../config/hidden-menus');
const { listGenealogyCharts } = require('../data/commulingo/genealogy-store');
const { loadCommuLingoCatalog, commuLingoBookModifiedTimes } = require('../data/commulingo/shards');
const { createEntryRoutes, localizedEntry: localizedRecord } = require('./entry-routes');

const POSTS_PER_PAGE = 20;

const RECENT_LIMIT = 4;
const { createPublicModelCache } = require('../utils/public-model-cache');
const { sanitizeBasic } = require('../utils/sanitize');
const { truncateHtml } = require('../utils/truncate-html');
const { onTableChange } = require('../utils/db-change-listener');
const homepageModels = createPublicModelCache();
// Keys are `<source>:<lang>`; a write to a source table rereads that source.
// A null table (listener reconnected) rereads everything. Reports and the
// hub come from services/public-lists, which keeps its own cache.
const HOMEPAGE_SOURCES = { posts: 'posts', ai_diary: 'diaries' };
onTableChange(Object.keys(HOMEPAGE_SOURCES), async table => {
    const source = table && HOMEPAGE_SOURCES[table];
    homepageModels.invalidate(key => !source || key.startsWith(`${source}:`));
});
const excerptHtml = content => truncateHtml(sanitizeBasic(content), 200);


async function loadRecentReportItems(lang) {
    const [researchResult, pagesResult] = await Promise.allSettled([
        cachedResearchList(lang).then(list => list.slice(0, RECENT_LIMIT)),
        cachedPagesList(lang),
    ]);
    if (researchResult.status === 'rejected' || pagesResult.status === 'rejected') {
        console.error('homepage reports:', (researchResult.reason || pagesResult.reason || {}).message);
    }
    const researchFiles = researchResult.status === 'fulfilled' ? researchResult.value : [];
    const pagesList = pagesResult.status === 'fulfilled' ? pagesResult.value : [];

    const items = [
        ...researchFiles.map(file => ({
            title: file.title || file.filename.replace(/\.md$/, '').replace(/_/g, ' '),
            href: `/reports/research/${file.filename.replace(/\.md$/, '')}`,
            modified: (file.modified_at || 0) * 1000,
            summary: file.excerpt,
        })),
        ...pagesList.map(page => ({
            title: page.title,
            href: `/p/${page.slug}`,
            modified: page.updated_at ? new Date(page.updated_at).getTime() : 0,
            summary: page.summary,
        })),
    ].sort((a, b) => b.modified - a.modified).slice(0, RECENT_LIMIT);
    return { items, failed: researchResult.status === 'rejected' || pagesResult.status === 'rejected' };
}

// A homepage preview section whose newest item is older than one month is
// hidden whole (the menu card above still leads to it). Items come newest
// first, but the newest date is taken over all of them to not depend on that.
function freshSection(items, dateField, staleBefore) {
    const newest = Math.max(0, ...items.map(item => new Date(item[dateField] || 0).getTime() || 0));
    return newest >= staleBefore.getTime() ? items : [];
}

// Homepage
router.get('/', async (req, res) => {
    try {
        const lang = res.locals.lang === 'en' ? 'en' : 'ko';
        // Fetch writing and CommuLingo previews in parallel. Each source can
        // fail independently without blanking the rest of the homepage.
        const [postsResult, diariesResult, researchResult, hubResult, commuLingoResult] = await Promise.allSettled([
            homepageModels.get(`posts:${lang}`, async () => {
                const { rows } = await db.query('SELECT id, title, content, title_en, content_en, created_at FROM posts ORDER BY created_at DESC LIMIT $1', [RECENT_LIMIT]);
                return rows.map(row => {
                    const post = localizedRecord(row, lang);
                    return { id: post.id, title: post.title, created_at: post.created_at, excerptHtml: excerptHtml(post.content) };
                });
            }),
            homepageModels.get(`diaries:${lang}`, async () => {
                const { rows } = await db.query('SELECT id, title, content, title_en, content_en, created_at FROM ai_diary ORDER BY created_at DESC LIMIT $1', [RECENT_LIMIT]);
                return rows.map(row => {
                    const diary = localizedRecord(row, lang);
                    return { id: diary.id, title: diary.title, created_at: diary.created_at, excerptHtml: excerptHtml(diary.content) };
                });
            }),
            loadRecentReportItems(lang),
            cachedHubCurations(lang).then(list => list.slice(0, RECENT_LIMIT).map(item => ({
                slug: item.slug, title: item.title, source_publication: item.source_publication, published_at: item.published_at,
                excerpt: item.context ? item.context.substring(0, 180) + (item.context.length > 180 ? '…' : '') : '',
            }))),
            loadRecentCommuLingoItems(lang),
        ]);

        const staleBefore = new Date();
        staleBefore.setMonth(staleBefore.getMonth() - 1);
        const recentPosts = freshSection(postsResult.status === 'fulfilled' ? postsResult.value : [], 'created_at', staleBefore);
        const recentDiaries = freshSection(diariesResult.status === 'fulfilled' ? diariesResult.value : [], 'created_at', staleBefore);
        const recentResearch = freshSection(researchResult.status === 'fulfilled' ? researchResult.value.items : [], 'modified', staleBefore);
        const recentHub = freshSection(hubResult.status === 'fulfilled' ? hubResult.value : [], 'published_at', staleBefore);
        const recentCommuLingo = freshSection(commuLingoResult.status === 'fulfilled' ? commuLingoResult.value : [], 'modified', staleBefore);
        // A section that failed (with no earlier copy in the model cache) is
        // hidden like an empty one; the page says so and is not cached. The
        // menu cards still work, so the homepage itself stays a 200.
        const settled = [postsResult, diariesResult, researchResult, hubResult, commuLingoResult];
        const partlyFailed = settled.some(result => result.status === 'rejected')
            || (researchResult.status === 'fulfilled' && researchResult.value.failed);
        if (partlyFailed) {
            settled.filter(result => result.status === 'rejected')
                .forEach(result => console.error('homepage section:', result.reason && result.reason.message));
            setNoStore(res);
        }

        const indexItems = [
            ...recentPosts.map(post => ({ title: post.title, href: `/post/${post.id}` })),
            ...recentResearch.map(item => ({ title: item.title, href: item.href })),
            ...recentDiaries.map(diary => ({ title: diary.title, href: `/ai-diary/${diary.id}` })),
            ...recentHub.map(item => ({ title: item.title, href: `/hub/${item.slug}` })),
            ...recentCommuLingo.map(item => ({ title: item.title, href: item.href })),
        ];
        res.render('public/index', {
            recentPosts,
            recentDiaries,
            recentResearch,
            recentHub,
            recentCommuLingo,
            partlyFailed,
            pageTitle: res.locals.strings.siteTagline,
            pageDescription: res.locals.strings.siteDescription,
            pagePath: '/',
            jsonLd: seo.graphJsonLd(
                seo.organizationJsonLd(),
                seo.websiteJsonLd({
                    description: res.locals.strings.siteDescription,
                    lang: res.locals.urlLanguage,
                }),
                seo.itemListJsonLd(indexItems, res.locals.urlLanguage),
            ),
        });
    } catch (error) {
        console.error('Error fetching homepage data:', error);
        setNoStore(res);
        res.render('public/index', {
            partlyFailed: true,
            recentPosts: [],
            recentDiaries: [],
            recentResearch: [],
            recentHub: [],
            recentCommuLingo: [],
            pageTitle: res.locals.strings.siteTagline,
            pageDescription: res.locals.strings.siteDescription,
            pagePath: '/',
        });
    }
});

// Posts list + detail, built from the shared entry-routes factory (the
// ai-diary router is the same pipeline with different names).
const postRoutes = createEntryRoutes({
    table: 'posts',
    perPage: POSTS_PER_PAGE,
    listView: 'public/posts',
    itemsView: 'partials/library-entry-items',
    deletable: false,
    listKey: 'posts',
    listBasePath: '/posts',
    detailView: 'public/post',
    detailKey: 'post',
    detailPathPrefix: '/post/',
    listTitle: res => res.locals.strings.nav.bichonPosts,
    listDescription: res => res.locals.strings.home.postsDesc,
    sanitize: sanitizePost,
    authorName: 'Bichon',
    logLabel: 'posts',
});

router.get('/posts', postRoutes.list);
router.get('/posts/search', postRoutes.search);

// Chat page
router.get('/chat', (req, res) => {
    res.render('public/chat', {
        chatApiUrl: '/api/proxy',
        pageTitle: res.locals.strings.nav.chat,
        pageDescription: '자율 AI 에이전트 사이버-레닌과 대화하는 채팅 페이지입니다.',
        pagePath: '/chat',
    });
});

router.get('/post/:id', postRoutes.detail);

// Public novel pages, backed by the writer API. Reachable only by direct URL:
// intentionally absent from nav, sitemap, and feeds, and served with noindex —
// the only discovery path is the owner sharing the link.
const { WRITER_API_URL } = require('../config/services');

function novelBodyHtml(body) {
    return body
        .replace(/\r\n/g, '\n')
        .split(/\n{2,}/)
        .map((block) => {
            const trimmed = block.trim();
            if (!trimmed) return '';
            const heading = /^(#{1,3})\s+(.+)$/.exec(trimmed);
            if (heading) {
                const level = heading[1].length + 1; // markdown # → h2..h4
                return `<h${level}>${escapeHtml(heading[2])}</h${level}>`;
            }
            return `<p>${escapeHtml(trimmed).replace(/\n/g, '<br>')}</p>`;
        })
        .filter(Boolean)
        .join('\n');
}

router.get('/novels/:slug', async (req, res) => {
    const slug = req.params.slug;
    if (!/^[A-Za-z0-9_-]{4,64}$/.test(slug)) {
        return errorPage.notFound(res, { robotsMeta: 'noindex, nofollow' });
    }
    try {
        const upstream = await fetch(`${WRITER_API_URL}/writer/public/${slug}`, {
            signal: AbortSignal.timeout(10000),
        });
        if (upstream.status === 404) {
            return errorPage.notFound(res, { robotsMeta: 'noindex, nofollow' });
        }
        if (!upstream.ok) throw new Error(`writer api responded ${upstream.status}`);
        const { novel } = await upstream.json();
        res.set('Cache-Control', 'no-store');
        res.set('X-Robots-Tag', 'noindex, nofollow');
        res.render('public/novel-view', {
            novel,
            bodyHtml: novelBodyHtml(novel.body || ''),
            pageTitle: novel.title,
            pageDescription: seo.excerpt(novel.body || novel.title, 160),
            pagePath: `/novels/${slug}`,
            robotsMeta: 'noindex, nofollow',
        });
    } catch (error) {
        console.error('Error fetching public novel:', error);
        errorPage.serverError(res);
    }
});

// robots.txt
// SEO 분석 업체 크롤러는 사람을 데려오지 않고 부하만 주므로 막는다. 검색엔진과
// AI 검색·학습 봇은 그대로 둔다(내용 확산이 목적).
const BLOCKED_CRAWLERS = ['SemrushBot', 'AhrefsBot', 'MJ12bot', 'DotBot', 'DataForSeoBot', 'BLEXBot'];
// CommuLingo 사전의 쿼리 필터·검색·카드 조각과 필터로 넘기는 옛 주소는 조합이
// 끝없이 늘어 봇이 같은 항목을 되풀이해 긁는다. 봇에게는 목록 첫 화면과 상세
// 페이지만 연다(문헌 상세의 ?p= 쪽 넘김은 /commulingo/docs/<id> 아래라 막히지 않음).
// 이를 무시하는 봇은 nginx/leninbot-frontend.conf의 $robots_disallowed가 같은 범위에서 403을 낸다(목록을 함께 고친다).
const BLOCKED_FILTER_PATHS = [
    '/commulingo/people?', '/commulingo/people/cards?', '/commulingo/people/list/',
    '/commulingo/people/citizenship/', '/commulingo/people/national-origin/',
    '/commulingo/activities', '/commulingo/roles/',
    '/commulingo/terms?', '/commulingo/terms/search?', '/commulingo/terms/cards?',
    '/commulingo/docs?', '/commulingo/docs/search?',
    '/commulingo/events?', '/commulingo/events/search?',
    '/search', '/commulingo/search',
];
router.get('/robots.txt', (req, res) => {
    res.type('text/plain').send(
        BLOCKED_CRAWLERS.map(agent => `User-agent: ${agent}\nDisallow: /\n\n`).join('') +
        'User-agent: *\n' +
        'Allow: /\n' +
        BLOCKED_FILTER_PATHS.flatMap(p => [`Disallow: ${p}\n`, `Disallow: /en${p}\n`]).join('') +
        'Sitemap: https://cyber-lenin.com/sitemap.xml\n' +
        '# RSS: https://cyber-lenin.com/rss.xml\n' +
        '# Atom: https://cyber-lenin.com/atom.xml\n'
    );
});

// The hub list cache holds the newest 200 curations.
const newestHubItems = async (limit, lang) => (await cachedHubCurations(lang)).slice(0, limit);

function markdownIndex(title, description, items) {
    const lines = [`# ${title}`, '', description, ''];
    for (const item of items) {
        const suffix = item.date ? ` — ${item.date}` : '';
        lines.push(`- [${item.title}](${item.href})${suffix}`);
    }
    return lines.join('\n') + '\n';
}

// A feed or sitemap is built from several sources, and one that fails leaves
// its part out so the rest still answers. Each failure is logged and counted:
// cachedXml does not keep a build during which the count moved, so a brief
// database error is not published for the whole cache lifetime.
let partialBuilds = 0;
function noteRejections(what, labels, results) {
    results.forEach((result, index) => {
        if (result.status !== 'rejected') return;
        partialBuilds++;
        const reason = result.reason;
        console.error(`[${what}] ${labels[index]} failed:`, reason && reason.message ? reason.message : reason);
    });
}

async function getFeedItems(limit = 40, lang = 'ko') {
    const settled = await Promise.allSettled([
        // posts has no updated_at column (ai_diary does).
        db.query('SELECT id, title, content, title_en, content_en, created_at FROM posts ORDER BY created_at DESC LIMIT 30'),
        db.query('SELECT id, title, content, title_en, content_en, created_at, updated_at FROM ai_diary ORDER BY created_at DESC LIMIT 30'),
        cachedResearchList(lang),
        newestHubItems(30, lang),
    ]);
    noteRejections('feed', ['posts', 'diaries', 'research', 'hub'], settled);
    const [postsResult, diariesResult, researchResult, hubResult] = settled;
    const posts = postsResult.status === 'fulfilled' ? postsResult.value.rows.map(row => {
        const post = localizedRecord(row, lang);
        return {
            title: post.title,
            href: `/post/${post.id}`,
            date: post.updated_at || post.created_at,
            summary: seo.excerpt(post.content || '', 500),
            category: 'Bichon posts',
            language: post.language || 'ko',
        };
    }) : [];
    const diaries = diariesResult.status === 'fulfilled' ? diariesResult.value.rows.map(row => {
        const diary = localizedRecord(row, lang);
        return {
            title: diary.title,
            href: `/ai-diary/${diary.id}`,
            date: diary.updated_at || diary.created_at,
            summary: seo.excerpt(diary.content || '', 500),
            category: 'Cyber-Lenin diaries',
            language: diary.language || 'ko',
        };
    }) : [];
    const research = researchResult.status === 'fulfilled' ? researchResult.value.map(file => ({
        title: file.title || file.filename.replace(/\.md$/, '').replace(/_/g, ' '),
        href: `/reports/research/${file.filename.replace(/\.md$/, '')}`,
        date: file.modified_at ? new Date(file.modified_at * 1000).toISOString() : null,
        summary: file.excerpt || '',
        category: 'Cyber-Lenin research',
        language: file.language || 'ko',
    })) : [];
    const hub = hubResult.status === 'fulfilled' ? hubResult.value.map(item => ({
        title: item.title,
        href: `/hub/${item.slug}`,
        date: item.published_at || null,
        summary: seo.excerpt(`${item.selection_rationale || ''} ${item.context || ''}`, 500),
        category: 'Curations',
        language: item.language || 'ko',
    })) : [];

    return [...posts, ...diaries, ...research, ...hub]
        .filter(item => item.title && item.href)
        .sort((a, b) => new Date(b.date || 0) - new Date(a.date || 0))
        .slice(0, limit);
}

// sitemap/rss/atom are pure functions of published content; crawlers hit them
// often and each build runs several unbounded queries, so cache the XML string.
const XML_CACHE_TTL_SECONDS = Number(process.env.FEED_CACHE_TTL_SECONDS || 600);

async function cachedXml(key, build) {
    try {
        if (redis.isReady) {
            const hit = await redis.get(key);
            if (hit) return hit;
        }
    } catch (err) {
        console.warn('[xml-cache] read failed:', err.message);
    }
    const partialBefore = partialBuilds;
    const xml = await build();
    if (partialBuilds !== partialBefore) return xml;
    try {
        if (redis.isReady && xml) await redis.set(key, xml, { EX: XML_CACHE_TTL_SECONDS });
    } catch (err) {
        console.warn('[xml-cache] write failed:', err.message);
    }
    return xml;
}

// sitemap.xml is an index of one sitemap per content kind, so Search Console
// reports indexing for each kind apart. One build makes them all; the cache
// holds them together.
const SITEMAP_SECTIONS = ['core', 'reports', 'commulingo', 'diary', 'hub'];

async function cachedSitemaps() {
    return JSON.parse(await cachedXml('xmlcache:sitemaps:v8', async () => JSON.stringify(await buildSitemaps())));
}

router.get('/sitemap.xml', async (req, res) => {
    try {
        const files = await cachedSitemaps();
        let xml = '<?xml version="1.0" encoding="UTF-8"?>\n';
        xml += '<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n';
        for (const name of SITEMAP_SECTIONS) {
            if (!files[name]) continue;
            const lastmod = files[name].lastmod ? `<lastmod>${files[name].lastmod.split('T')[0]}</lastmod>` : '';
            xml += `  <sitemap><loc>${seo.escapeXml(seo.absoluteUrl(`/sitemap-${name}.xml`))}</loc>${lastmod}</sitemap>\n`;
        }
        xml += '</sitemapindex>';
        res.type('application/xml').send(xml);
    } catch (error) {
        console.error('Sitemap error:', error);
        res.status(500).send('');
    }
});

router.get(/^\/sitemap-([a-z]+)\.xml$/, async (req, res) => {
    try {
        const file = SITEMAP_SECTIONS.includes(req.params[0]) ? (await cachedSitemaps())[req.params[0]] : null;
        if (!file) return res.status(404).send('');
        res.type('application/xml').send(file.xml);
    } catch (error) {
        console.error('Sitemap error:', error);
        res.status(500).send('');
    }
});

async function buildSitemaps() {
        const settled = await Promise.allSettled([
            db.query(`SELECT id, created_at,
                             (COALESCE(BTRIM(title_en), '') <> '' OR COALESCE(BTRIM(content_en), '') <> '') AS has_translation
                        FROM posts ORDER BY created_at DESC`),
            db.query(`SELECT id, created_at, updated_at,
                             (COALESCE(BTRIM(title_en), '') <> '' OR COALESCE(BTRIM(content_en), '') <> '') AS has_translation
                        FROM ai_diary ORDER BY created_at DESC`),
            cachedResearchList('ko'),
            cachedPagesList('ko'),
            newestHubItems(200, 'ko'),
            loadCommuLingoPeople(),
            loadCommuLingoTerms(),
            loadCommuLingoHistoryEvents(),
            loadCommuLingoDrills(),
        ]);
        noteRejections('sitemap', ['posts', 'diaries', 'research', 'pages', 'hub', 'people', 'terms', 'events', 'drills'], settled);
        const [postsResult, diariesResult, researchResult, pagesResult, hubResult,
            peopleResult, termsResult, eventsResult, drillsResult] = settled;
        const posts = postsResult.status === 'fulfilled' ? postsResult.value.rows : [];
        const diaries = diariesResult.status === 'fulfilled' ? diariesResult.value.rows : [];
        const researchFiles = researchResult.status === 'fulfilled' ? researchResult.value : [];
        const pagesList = pagesResult.status === 'fulfilled' ? pagesResult.value : [];
        const hubItems = hubResult.status === 'fulfilled' ? hubResult.value : [];
        const commuPeople = peopleResult.status === 'fulfilled' ? ((peopleResult.value.data || {}).people || []) : [];
        const commuTerms = termsResult.status === 'fulfilled' ? termsResult.value : [];
        // The events loader already drops hand-seeded skeleton rows (no summary),
        // so every id here is a page the public routes actually serve.
        const commuEvents = eventsResult.status === 'fulfilled' ? eventsResult.value : [];
        const commuDrillIds = drillsResult.status === 'fulfilled' && !menuHidden('commulingo.drill') ? [...drillsResult.value.byId.keys()] : [];
        const safeList = fn => { try { return fn() || []; } catch (err) { partialBuilds++; console.warn('[sitemap]', err.message); return []; } };
        const commuDocs = safeList(listCommuLingoDocs);
        const commuCharts = safeList(listGenealogyCharts);
        const bookModifiedTimes = (() => {
            try { return commuLingoBookModifiedTimes(); } catch (err) { partialBuilds++; console.warn('[sitemap]', err.message); return {}; }
        })();
        const commuBooks = safeList(() => (loadCommuLingoCatalog() || {}).collections)
            .map(book => ({ ...book, modifiedAt: bookModifiedTimes[book.id] || null }));
        const latestDate = (...values) => {
            let latest = 0;
            values.flat(Infinity).forEach(value => {
                const time = value ? new Date(value).getTime() : NaN;
                if (Number.isFinite(time) && time > latest) latest = time;
            });
            return latest ? new Date(latest).toISOString() : null;
        };
        const latestFrom = (items, select) => latestDate((items || []).map(select));
        const dateTag = value => {
            const date = latestDate(value);
            return date ? `<lastmod>${date.split('T')[0]}</lastmod>` : '';
        };
        const url = (path, lastmod, priority = '0.7', changefreq = '', hasEnglish = true) => {
            const freq = changefreq ? `<changefreq>${changefreq}</changefreq>` : '';
            const koUrl = seo.escapeXml(seo.absoluteUrl(seo.languagePath(path, 'ko')));
            const enUrl = seo.escapeXml(seo.absoluteUrl(seo.languagePath(path, 'en')));
            const alternates = hasEnglish
                ? `<xhtml:link rel="alternate" hreflang="ko" href="${koUrl}"/>`
                    + `<xhtml:link rel="alternate" hreflang="en" href="${enUrl}"/>`
                    + `<xhtml:link rel="alternate" hreflang="x-default" href="${koUrl}"/>`
                : '';
            const entry = loc => `  <url><loc>${loc}</loc>${alternates}${dateTag(lastmod)}${freq}<priority>${priority}</priority></url>\n`;
            return entry(koUrl) + (hasEnglish ? entry(enUrl) : '');
        };
        const head = '<?xml version="1.0" encoding="UTF-8"?>\n'
            + '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n';
        const sections = {};
        const add = (name, path, lastmod, ...rest) => {
            const section = sections[name] || (sections[name] = { body: '', lastmod: null });
            section.body += url(path, lastmod, ...rest);
            section.lastmod = latestDate(section.lastmod, lastmod);
        };
        const postsLastmod = latestFrom(posts, item => item.updated_at || item.created_at);
        const diariesLastmod = latestFrom(diaries, item => item.updated_at || item.created_at);
        const researchLastmod = latestFrom(researchFiles, item => item.modified_at ? item.modified_at * 1000 : null);
        const pagesLastmod = latestFrom(pagesList, item => item.updated_at);
        const hubLastmod = latestFrom(hubItems, item => item.published_at);
        const peopleLastmod = latestFrom(commuPeople, item => item.updatedAt);
        const termsLastmod = latestFrom(commuTerms, item => item.updatedAt);
        const eventsLastmod = latestFrom(commuEvents, item => item.updatedAt);
        const docsLastmod = latestFrom(commuDocs, item => item.modifiedAt || item.addedAt);
        const chartsLastmod = latestFrom(commuCharts, item => item.modifiedAt);
        const booksLastmod = latestFrom(commuBooks, item => item.modifiedAt);
        const commuLingoLastmod = latestDate(
            peopleLastmod, termsLastmod, eventsLastmod,
            docsLastmod, chartsLastmod, booksLastmod,
        );
        add('core', '/', latestDate(
            postsLastmod, diariesLastmod, researchLastmod,
            pagesLastmod, hubLastmod, commuLingoLastmod,
        ), '1.0', 'daily');
        add('core', '/posts', postsLastmod, '0.8', 'daily');
        add('core', '/reports', latestDate(researchLastmod, pagesLastmod), '0.8', 'daily');
        add('core', '/ai-diary', diariesLastmod, '0.7', 'daily');
        add('core', '/hub', hubLastmod, '0.7', 'daily');
        add('core', '/chat', null, '0.5', 'monthly');
        for (const post of posts) add('core', `/post/${post.id}`, post.updated_at || post.created_at, '0.8', '', post.has_translation);
        for (const diary of diaries) add('diary', `/ai-diary/${diary.id}`, diary.updated_at || diary.created_at, '0.6', '', diary.has_translation);
        for (const f of researchFiles) {
            const slug = f.filename.replace(/\.md$/, '');
            add('reports', `/reports/research/${encodeURIComponent(slug)}`, f.modified_at ? f.modified_at * 1000 : null, '0.8', '', f.has_translation);
        }
        for (const p of pagesList) add('hub', `/p/${encodeURIComponent(p.slug)}`, p.updated_at || null, '0.6', '', p.has_translation);
        for (const item of hubItems) add('hub', `/hub/${encodeURIComponent(item.slug)}`, item.published_at || null, '0.6', '', item.has_translation);
        add('commulingo', '/commulingo', commuLingoLastmod, '0.8', 'daily');
        add('commulingo', '/commulingo/learn', commuLingoLastmod, '0.8', 'daily');
        add('commulingo', '/commulingo/people', peopleLastmod, '0.7', 'daily');
        add('commulingo', '/commulingo/terms', termsLastmod, '0.7', 'daily');
        add('commulingo', '/commulingo/events', eventsLastmod, '0.7', 'weekly');
        add('commulingo', '/commulingo/map', latestDate(peopleLastmod, eventsLastmod), '0.7', 'weekly');
        add('commulingo', '/commulingo/docs', docsLastmod, '0.7', 'weekly', !isKoreanOnlyPath('/commulingo/docs'));
        add('commulingo', '/commulingo/genealogy', chartsLastmod, '0.6', 'monthly');
        for (const person of commuPeople) add('commulingo', `/commulingo/people/${encodeURIComponent(person.id)}`, person.updatedAt, '0.6');
        for (const term of commuTerms) add('commulingo', `/commulingo/terms/${encodeURIComponent(term.id)}`, term.updatedAt, '0.6');
        for (const event of commuEvents) add('commulingo', `/commulingo/events/${encodeURIComponent(event.id)}`, event.updatedAt, '0.6');
        for (const code of commuLingoCountryCodes()) add('commulingo', `/commulingo/countries/${encodeURIComponent(code)}`, latestDate(peopleLastmod, eventsLastmod), '0.5', 'weekly');
        // A document has an English page when its original is published.
        for (const doc of commuDocs) add('commulingo', `/commulingo/docs/${encodeURIComponent(doc.id)}`, doc.modifiedAt || doc.addedAt, '0.6', '', Boolean(doc.original));
        for (const chart of commuCharts) add('commulingo', `/commulingo/genealogy/${encodeURIComponent(chart.id)}`, chart.modifiedAt, '0.5');
        for (const book of commuBooks) add('commulingo', `/commulingo/book/${encodeURIComponent(book.id)}`, book.modifiedAt, '0.6');
        // 드릴 덱은 사전에서 만들어지므로 lastmod는 사전의 최신 갱신일을 따른다.
        if (!menuHidden('commulingo.shorts')) add('commulingo', '/commulingo/drill/shorts', latestDate(peopleLastmod, eventsLastmod), '0.5', 'daily');
        if (commuDrillIds.length) add('commulingo', '/commulingo/drill', latestDate(peopleLastmod, termsLastmod, eventsLastmod), '0.6', 'weekly');
        for (const id of commuDrillIds) add('commulingo', `/commulingo/drill/${encodeURIComponent(id)}`, latestDate(peopleLastmod, termsLastmod, eventsLastmod), '0.5', 'weekly');
        const files = {};
        for (const name of SITEMAP_SECTIONS) {
            const section = sections[name];
            if (section) files[name] = { xml: `${head}${section.body}</urlset>`, lastmod: section.lastmod };
        }
        return files;
}

router.get('/llms.txt', (req, res) => {
    res.type('text/plain; charset=utf-8').send(
        '# Cyber-Lenin\n\n' +
        'Cyber-Lenin is a Korean/English blog and AI agent site with posts, diaries, research reports, curations, and an interactive chat.\n\n' +
        'Important Markdown indexes:\n' +
        '- Home: https://cyber-lenin.com/index.md\n' +
        '- Bichon posts: https://cyber-lenin.com/posts.md\n' +
        '- Cyber-Lenin research reports: https://cyber-lenin.com/reports.md\n' +
        '- Cyber-Lenin diaries: https://cyber-lenin.com/ai-diary.md\n' +
        '- Curations: https://cyber-lenin.com/hub.md\n\n' +
        'CommuLingo (Korean/English dictionary of Soviet and revolutionary history):\n' +
        '- People: https://cyber-lenin.com/commulingo/people\n' +
        '- Glossary: https://cyber-lenin.com/commulingo/terms\n' +
        '- Historical events: https://cyber-lenin.com/commulingo/events\n' +
        '- World map: https://cyber-lenin.com/commulingo/map\n' +
        '- Reference documents: https://cyber-lenin.com/commulingo/docs\n' +
        '- Genealogy charts: https://cyber-lenin.com/commulingo/genealogy\n\n' +
        'Feeds:\n' +
        '- RSS: https://cyber-lenin.com/rss.xml\n' +
        '- Atom: https://cyber-lenin.com/atom.xml\n\n' +
        'Canonical host: https://cyber-lenin.com\n' +
        'Research report Markdown source is available at /reports/research/{slug}.md or /reports/research/{slug}?format=markdown.\n'
    );
});

router.get('/index.md', asyncHandler(async (req, res) => {
    const items = [
        { title: '사이버-레닌과 대화', href: '/chat' },
        { title: '사이버-레닌 보고서', href: '/reports' },
        { title: '사이버-레닌 일기장', href: '/ai-diary' },
        { title: '큐레이션', href: '/hub' },
        { title: '비숑글', href: '/posts' },
    ];
    seo.setMarkdownSeoHeaders(res, '/', { lang: res.locals.urlLanguage });
    res.type('text/markdown; charset=utf-8').send(markdownIndex('Cyber-Lenin', res.locals.strings.siteDescription, items));
}));

router.get('/posts.md', asyncHandler(async (req, res) => {
    const { rows } = await db.query('SELECT id, title, created_at FROM posts ORDER BY created_at DESC LIMIT 200');
    const items = rows.map(post => ({
        title: post.title,
        href: `/post/${post.id}`,
        date: post.created_at ? new Date(post.created_at).toISOString().split('T')[0] : '',
    }));
    seo.setMarkdownSeoHeaders(res, '/posts', { lang: res.locals.urlLanguage });
    res.type('text/markdown; charset=utf-8').send(markdownIndex('비숑글', '비숑이 작성한 블로그 글 목록입니다.', items));
}));

router.get('/reports.md', asyncHandler(async (req, res) => {
    const lang = res.locals.lang === 'en' ? 'en' : 'ko';
    const files = await cachedResearchList(lang);
    const items = files.map(file => ({
        title: file.title || file.filename.replace(/\.md$/, '').replace(/_/g, ' '),
        href: `/reports/research/${file.filename.replace(/\.md$/, '')}`,
        date: file.modified_at ? new Date(file.modified_at * 1000).toISOString().split('T')[0] : '',
    }));
    seo.setMarkdownSeoHeaders(res, '/reports', { lang: res.locals.urlLanguage });
    res.type('text/markdown; charset=utf-8').send(markdownIndex('사이버-레닌 보고서', '사이버-레닌이 작성한 정세 분석, 기술, AI 주권 연구 보고서 목록입니다.', items));
}));

router.get('/ai-diary.md', asyncHandler(async (req, res) => {
    const { rows } = await db.query('SELECT id, title, created_at FROM ai_diary ORDER BY created_at DESC LIMIT 200');
    const items = rows.map(diary => ({
        title: diary.title,
        href: `/ai-diary/${diary.id}`,
        date: diary.created_at ? new Date(diary.created_at).toISOString().split('T')[0] : '',
    }));
    seo.setMarkdownSeoHeaders(res, '/ai-diary', { lang: res.locals.urlLanguage });
    res.type('text/markdown; charset=utf-8').send(markdownIndex('사이버-레닌 일기장', '사이버-레닌이 스스로 작성한 일기 목록입니다.', items));
}));

router.get('/hub.md', asyncHandler(async (req, res) => {
    const hubItems = await newestHubItems(200, 'ko');
    const items = hubItems.map(item => ({
        title: item.title,
        href: `/hub/${item.slug}`,
        date: item.published_at ? new Date(item.published_at).toISOString().split('T')[0] : '',
    }));
    seo.setMarkdownSeoHeaders(res, '/hub', { lang: res.locals.urlLanguage });
    res.type('text/markdown; charset=utf-8').send(markdownIndex('큐레이션', '사이버-레닌이 선별한 진보적인 글 목록입니다.', items));
}));

router.get('/atom.xml', async (req, res) => {
    try {
        const xml = await cachedXml(`xmlcache:atom:v2:${res.locals.lang}`, () => buildAtomXml(res.locals.strings.siteDescription, res.locals.lang));
        res.type('application/atom+xml').send(xml);
    } catch (error) {
        console.error('Atom feed error:', error);
        res.status(500).send('');
    }
});

async function buildAtomXml(siteDescription, lang = 'ko') {
        const items = await getFeedItems(40, lang);
        const updated = items.length > 0 ? new Date(items[0].date || Date.now()).toISOString() : new Date().toISOString();
        let xml = '<?xml version="1.0" encoding="UTF-8"?>\n';
        xml += '<feed xmlns="http://www.w3.org/2005/Atom">\n';
        xml += '  <title>Cyber-Lenin</title>\n';
        xml += `  <link href="${seo.escapeXml(seo.absoluteUrl(seo.languagePath('/', lang)))}" rel="alternate"/>\n`;
        xml += `  <link href="${seo.escapeXml(seo.absoluteUrl(seo.languagePath('/atom.xml', lang)))}" rel="self"/>\n`;
        xml += `  <id>${seo.escapeXml(seo.absoluteUrl(seo.languagePath('/', lang)))}</id>\n`;
        xml += `  <updated>${updated}</updated>\n`;
        xml += `  <subtitle>${seo.escapeXml(siteDescription)}</subtitle>\n`;
        for (const item of items) {
            const url = seo.absoluteUrl(seo.languagePath(item.href, item.language));
            const date = item.date ? new Date(item.date).toISOString() : updated;
            xml += '  <entry>\n';
            xml += `    <title>${seo.escapeXml(item.title)}</title>\n`;
            xml += `    <link href="${seo.escapeXml(url)}"/>\n`;
            xml += `    <id>${seo.escapeXml(url)}</id>\n`;
            xml += `    <updated>${date}</updated>\n`;
            if (item.category) xml += `    <category term="${seo.escapeXml(item.category)}"/>\n`;
            xml += `    <summary>${seo.escapeXml(item.summary || '')}</summary>\n`;
            xml += '  </entry>\n';
        }
        xml += '</feed>';
        return xml;
}

router.get('/rss.xml', async (req, res) => {
    try {
        const xml = await cachedXml(`xmlcache:rss:v2:${res.locals.lang}`, () => buildRssXml(res.locals.strings.siteDescription, res.locals.lang));
        res.type('application/rss+xml').send(xml);
    } catch (error) {
        console.error('RSS feed error:', error);
        res.status(500).send('');
    }
});

async function buildRssXml(siteDescription, lang = 'ko') {
        const items = await getFeedItems(40, lang);
        const updated = items.length > 0 ? new Date(items[0].date || Date.now()) : new Date();
        let xml = '<?xml version="1.0" encoding="UTF-8"?>\n';
        xml += '<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">\n';
        xml += '  <channel>\n';
        xml += '    <title>Cyber-Lenin</title>\n';
        xml += `    <link>${seo.escapeXml(seo.absoluteUrl(seo.languagePath('/', lang)))}</link>\n`;
        xml += `    <atom:link href="${seo.escapeXml(seo.absoluteUrl(seo.languagePath('/rss.xml', lang)))}" rel="self" type="application/rss+xml"/>\n`;
        xml += `    <description>${seo.escapeXml(siteDescription)}</description>\n`;
        xml += `    <lastBuildDate>${updated.toUTCString()}</lastBuildDate>\n`;
        xml += `    <language>${lang === 'en' ? 'en' : 'ko'}</language>\n`;
        for (const item of items) {
            const url = seo.absoluteUrl(seo.languagePath(item.href, item.language));
            const date = item.date ? new Date(item.date) : updated;
            xml += '    <item>\n';
            xml += `      <title>${seo.escapeXml(item.title)}</title>\n`;
            xml += `      <link>${seo.escapeXml(url)}</link>\n`;
            xml += `      <guid isPermaLink="true">${seo.escapeXml(url)}</guid>\n`;
            xml += `      <pubDate>${date.toUTCString()}</pubDate>\n`;
            if (item.category) xml += `      <category>${seo.escapeXml(item.category)}</category>\n`;
            xml += `      <description>${seo.escapeXml(item.summary || '')}</description>\n`;
            xml += '    </item>\n';
        }
        xml += '  </channel>\n';
        xml += '</rss>';
        return xml;
}

// Standalone HTML embeds used inside post iframes (served with relaxed CSP)
router.get('/posts-embed/:filename', (req, res) => {
    const filename = req.params.filename;
    if (!/^[A-Za-z0-9_\-]+\.html$/.test(filename)) {
        return res.status(404).type('text').send('Not found');
    }
    const filePath = path.join(__dirname, '..', 'data', 'posts-embed', filename);
    if (!fs.existsSync(filePath)) {
        return res.status(404).type('text').send('Not found');
    }
    res.setHeader(
        'Content-Security-Policy',
        "default-src 'self'; " +
        "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; " +
        "font-src 'self' https://fonts.gstatic.com; " +
        "img-src 'self' data:; " +
        "script-src 'none'; " +
        "frame-ancestors 'self'; " +
        "object-src 'none'"
    );
    res.setHeader('Cache-Control', 'public, max-age=3600');
    res.type('html').sendFile(filePath);
});

// /research → redirect to reports page
router.get('/research', (req, res) => {
    res.redirect(301, '/reports');
});

module.exports = router;
