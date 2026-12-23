const express = require('express');
const errorPage = require('../utils/error-page');
const { setShortPublicCache, commuLingoBreadcrumb, commuLingoLoadError } = require('../data/commulingo/page-helpers');
const { getLinkIndexes, createCardTextLinker } = require('../data/commulingo/linkify');
const { roleIconSvg, roleHubHref } = require('../data/commulingo/role-icons');
const { countryCodes, countryInfo } = require('../data/commulingo/country-geography');
const { renderWorldMapSvg, renderCountryMapSvg } = require('../data/commulingo/world-map-svg');

const router = express.Router();
const { directEventsFor, lineageFor, affiliationsFor, countryPeople, summaryFor, loadMapData } = require('../data/commulingo/map-presentation');
const PREVIEW_LIMIT = 4;
const CONTINENT_ORDER = ['eurasia', 'europe', 'asia', 'africa', 'americas', 'oceania'];

// Each country's counts filter and sort every person and event; they change
// only when the people or the events do, so they are worked out once per data
// generation (the stores hand out the same arrays until a reload), not per request.
const summariesMemo = new WeakMap(); // people array -> { events, byLang }
function countrySummaries(people, events, lang) {
    const build = () => countryCodes().map(code => summaryFor(people, events, code, lang)).filter(Boolean);
    if (!people || typeof people !== 'object') return build();
    let entry = summariesMemo.get(people);
    if (!entry || entry.events !== events) summariesMemo.set(people, entry = { events, byLang: {} });
    return entry.byLang[lang] || (entry.byLang[lang] = build());
}

router.get('/map', async (req, res) => {
    try {
        const lang = res.locals.lang;
        const { standardized, events } = await loadMapData(lang);
        const countries = countrySummaries(standardized.people, events, lang);
        const groups = CONTINENT_ORDER.map(id => ({
            id,
            label: countries.find(country => country.continent === id)?.continentLabel || '',
            countries: countries.filter(country => country.continent === id)
                .sort((a, b) => a.label.localeCompare(b.label, lang === 'en' ? 'en' : 'ko')),
        })).filter(group => group.countries.length);
        const internationalCount = affiliationsFor(standardized.people, null, lang).reduce((sum, group) => sum + group.rows.length, 0);
        setShortPublicCache(res);
        res.render('public/commulingo-map', {
            countries,
            groups,
            internationalCount,
            internationalIcon: roleIconSvg('globe'),
            mapSvg: renderWorldMapSvg({ codes: countries.filter(country => country.totalCount > 0).map(country => country.code), lang }),
            pageTitle: lang === 'en' ? 'World Map — CommuLingo' : '세계 지도 — 공산링고',
            pageDescription: lang === 'en'
                ? 'Locate the countries and historical regions represented by CommuLingo people and events.'
                : 'CommuLingo의 인물과 역사 사건에 등장하는 국가·역사의 지역을 세계지도에서 살펴봅니다.',
            pagePath: '/commulingo/map',
            jsonLd: commuLingoBreadcrumb(lang, [
                { name: lang === 'en' ? 'World Map' : '세계 지도', href: '/commulingo/map' },
            ], res.locals.urlLanguage),
        });
    } catch (err) {
        console.error('commulingo world map:', err);
        commuLingoLoadError(res, { message: { ko: '세계 지도를 불러올 수 없습니다.', en: 'Failed to load the world map.' } });
    }
});

// Organizations that belong to no single country (the Comintern, the First
// International) and their members — the 국제주의 hub beside the countries.
router.get('/internationalist', async (req, res) => {
    try {
        const lang = res.locals.lang;
        const { standardized } = await loadMapData(lang);
        const label = lang === 'en' ? 'Internationalism' : '국제주의';
        setShortPublicCache(res);
        res.render('public/commulingo-internationalist', {
            affiliations: affiliationsFor(standardized.people, null, lang),
            pageTitle: `${label} — ${lang === 'en' ? 'World Map' : '세계 지도'}`,
            pageDescription: lang === 'en'
                ? 'International organizations that belong to no single country, and their members.'
                : '어느 한 나라에 속하지 않는 국제 조직과 그 소속 인물.',
            pagePath: '/commulingo/internationalist',
            jsonLd: commuLingoBreadcrumb(lang, [
                { name: lang === 'en' ? 'World Map' : '세계 지도', href: '/commulingo/map' },
                { name: label, href: '/commulingo/internationalist' },
            ], res.locals.urlLanguage),
        });
    } catch (err) {
        console.error('commulingo internationalist hub:', err);
        commuLingoLoadError(res, { message: { ko: '국제주의 페이지를 불러올 수 없습니다.', en: 'Failed to load the internationalism page.' } });
    }
});

router.get('/countries/:code', async (req, res) => {
    try {
        const lang = res.locals.lang;
        const code = typeof req.params.code === 'string' ? req.params.code.trim() : '';
        const info = countryInfo(code, lang);
        if (!info) return errorPage.notFound(res, {
            message: lang === 'en' ? 'Country or region not found.' : '국가·지역을 찾을 수 없습니다.',
            backHref: '/commulingo/map',
            backLabel: lang === 'en' ? 'World Map' : '세계 지도',
        });
        const { standardized, events } = await loadMapData(lang);
        const people = countryPeople(standardized.people, code);
        const relatedEvents = directEventsFor(events, code, lang);
        const indexes = await getLinkIndexes(lang);
        const country = {
            ...summaryFor(standardized.people, events, code, lang),
            citizenshipPreview: people.citizenship.slice(0, PREVIEW_LIMIT),
            originPreview: people.origin.slice(0, PREVIEW_LIMIT),
            events: relatedEvents,
            lineage: lineageFor(code, lang),
            offices: standardized.offices.filter(office => office.country === code),
            affiliations: affiliationsFor(standardized.people, code, lang),
        };
        setShortPublicCache(res);
        return res.render('public/commulingo-country', {
            country,
            mapSvg: renderCountryMapSvg({ selectedCode: code, lang }),
            previewLimit: PREVIEW_LIMIT,
            roleIconSvg,
            roleHubHref,
            linkifyPersonText: createCardTextLinker(indexes),
            pageTitle: `${country.label} — ${lang === 'en' ? 'World Map' : '세계 지도'}`,
            pageDescription: lang === 'en'
                ? `Historical events and people directly connected with ${country.label}.`
                : `${country.label}에 직접 관련된 역사 사건과, 이 나라에 속했거나 이 나라를 출신 배경으로 둔 인물.`,
            pagePath: country.href,
            jsonLd: commuLingoBreadcrumb(lang, [
                { name: lang === 'en' ? 'World Map' : '세계 지도', href: '/commulingo/map' },
                { name: country.label, href: country.href },
            ], res.locals.urlLanguage),
        });
    } catch (err) {
        console.error('commulingo country page:', err);
        return errorPage.serverError(res, {
            message: res.locals.lang === 'en' ? 'Failed to load country data.' : '국가·지역 정보를 불러올 수 없습니다.',
            backHref: '/commulingo/map',
            backLabel: res.locals.lang === 'en' ? 'World Map' : '세계 지도',
        });
    }
});

module.exports = router;
