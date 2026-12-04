// Browser smoke test of the war games on the real routes and templates,
// without DB/Redis: each game opens, starts and keeps its save; a battle's
// own page draws its board; a war's ending leads back to the opening
// screen; and the version gate sends a save to the version that plays it
// (services/war-frozen.js). Not a test of the rules (tests/unit/war-*).
// @group game
const assert = require('node:assert/strict');
const { launchChromium } = require('../lib/browser');
const { createGameTestServer } = require('../lib/game-test-server');
const { liveFor } = require('../../services/war-frozen');
/* global window, document, localStorage */

const GAMES = [
    { id: 'civil-war', golden: require('../fixtures/civil-war-golden.json').wars },
    { id: 'great-patriotic-war', golden: require('../fixtures/great-patriotic-war-golden.json').wars },
];

async function main() {
    const { server, origin } = await createGameTestServer();
    let browser;
    try {
        browser = await launchChromium({ headless: true });
        const visit = async fn => {
            const context = await browser.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' });
            const page = await context.newPage();
            page.setDefaultTimeout(8000);
            const errors = [];
            page.on('pageerror', e => errors.push(e.message));
            page.on('response', r => { if (r.status() >= 400 && r.url().startsWith(origin) && !/\/(games\/plays|metrics\/)/.test(r.url())) errors.push(`${r.status()} ${r.url()}`); });
            page.on('dialog', dialog => dialog.accept());
            await page.route('**/*', r => (r.request().url().startsWith(origin) ? r.continue() : r.abort()));
            await fn(page);
            assert.deepEqual(errors, [], 'no page error, no missing file');
            await context.close();
        };
        const keep = (page, key, save) => page.evaluate(([k, v]) => localStorage.setItem(k, v), [key, JSON.stringify(save)]);

        for (const { id, golden } of GAMES) {
            const path = `/games/${id}/`;
            let key, stamp, battle;
            // The game opens, a new war starts and is kept.
            await visit(async page => {
                await page.goto(origin + path);
                ({ key, stamp, battle } = await page.evaluate(i => {
                    const D = window.WarScenarios[i];
                    return { key: D.ui.save, stamp: { version: D.saveVersion, rules: window.WarEngine.RULES, edition: D.edition || 1 }, battle: Object.keys(D.promo.battles)[0] };
                }, id));
                await page.locator('#cwStart').click();
                await page.waitForSelector('#cwPlay:not([hidden])');
                assert.ok((await page.locator('#cwTitle').textContent()).length > 0, `${id}: the first season has a title`);
                assert.ok(await page.locator('#cwFronts > *').count() > 0, `${id}: the fronts are drawn`);
                assert.ok(await page.evaluate(k => localStorage.getItem(k) !== null, key), `${id}: the war is kept`);
                await page.reload();
                await page.waitForSelector('#cwContinue:not([hidden])');
            });
            // A battle's own page draws its board and keeps nothing.
            await visit(async page => {
                await page.goto(`${origin}${path}battle/${battle}/`);
                await page.waitForFunction(() => document.querySelectorAll('#cwPlay:not([hidden]) svg *').length > 20);
                assert.equal(await page.evaluate(k => localStorage.getItem(k), key), null);
            });
            // A recorded war one order short of its end: the ending leads back to the opening screen.
            const ended = golden.find(w => w.log[w.log.length - 1][0] === 'b:end' && w.name === 'history') || null;
            if (ended) await visit(async page => {
                await page.goto(origin + path);
                await keep(page, key, Object.assign({}, stamp, { log: ended.log.slice(0, -1) }));
                await page.goto(origin + path);
                await page.locator('#cwContinue').click();
                for (let i = 0; i < 12 && !(await page.locator('#cwOutcome button').count()); i++) {
                    const next = (await page.locator('button:visible').allTextContents()).find(t => /턴 종료|결과|다음/.test(t));
                    assert.ok(next, `${id}: a way on to the war's end`);
                    await page.locator('button:visible', { hasText: next }).first().click();
                    await page.waitForTimeout(600);
                }
                const buttons = await page.locator('#cwOutcome button').allTextContents();
                assert.ok(!buttons.includes('새 게임 시작'), `${id}: no new war from the ending`);
                await page.locator('#cwOutcome button[data-key="menu"]').click();
                await page.waitForSelector('#cwSetup:not([hidden])');
                assert.equal(new URL(page.url()).pathname, path);
            });
            // A save no version plays is dropped, with a line.
            await visit(async page => {
                await page.goto(origin + path);
                await keep(page, key, Object.assign({}, stamp, { rules: stamp.rules + 100, log: [] }));
                await page.goto(origin + path);
                await page.waitForSelector('.cw-heading + .games-note');
                assert.equal(await page.evaluate(k => localStorage.getItem(k), key), null, `${id}: the save is gone`);
                assert.equal(new URL(page.url()).search, '');
            });
            // A save of a kept older version (while there is one) is played on that version's page.
            const kept = liveFor(id).find(v => v.older || v.rules !== stamp.rules || v.edition !== stamp.edition);
            if (kept) await visit(async page => {
                const old = { version: stamp.version, rules: kept.rules, edition: kept.older ? Math.max(1, kept.edition - 1) : kept.edition, log: [] };
                if (old.rules === stamp.rules && old.edition === stamp.edition) return;
                await page.goto(origin + path);
                await keep(page, key, old);
                await page.goto(origin + path);
                await page.waitForURL(url => url.searchParams.get('v') === kept.tag);
                await page.waitForSelector('.cw-heading + .games-note');
                await page.waitForSelector('#cwContinue:not([hidden])');
                // A new war from there belongs to the running version.
                await page.locator('#cwStart').click();
                await page.waitForURL(url => url.pathname === path && !url.search);
                assert.equal(await page.evaluate(k => localStorage.getItem(k), key), null);
            });
        }
        console.log('war-ui: both games open, start, end at the opening screen, and the gate sends saves to their version');
    } finally {
        if (browser) await browser.close();
        server.close();
    }
}

main().catch(err => { console.error(err); process.exit(1); });
