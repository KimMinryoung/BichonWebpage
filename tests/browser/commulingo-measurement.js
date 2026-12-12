// @requires server:PREVIEW_URL=http://127.0.0.1:3001
/* global navigator, document, window, innerWidth */
// Run against scripts/dev-preview. All measurement requests are intercepted.
const { launchChromium } = require('../lib/browser');
const assert = require('node:assert/strict');
(async () => {
    const browser = await launchChromium({ headless: true });
    const base = process.env.PREVIEW_URL || 'http://127.0.0.1:3001';
    try {
        const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
        await context.addInitScript(() => Object.defineProperty(navigator, 'webdriver', { get: () => false }));
        const page = await context.newPage();
        const events = [], errors = [];
        page.on('pageerror', e => errors.push(e.message));
        await page.route('**/commulingo/measurement', async route => {
            events.push(route.request().postDataJSON());
            await route.fulfill({ status: 204 });
        });
        await page.goto(base + '/commulingo/book/capital-vol1', { waitUntil: 'networkidle' });
        assert.equal(events.length, 0);
        await page.locator('.commu-lesson-action').first().click();
        await page.locator('#commuNextBtn').click();
        for (let i = 0; i < 5; i++) {
            await page.locator('#commuChoices button').first().click();
            await page.locator('#commuNextBtn').click();
        }
        await page.waitForFunction(() => document.querySelector('#commuNextBtn').hasAttribute('data-finished'));
        await page.waitForTimeout(500);
        assert.equal(events.filter(e => e.event === 'started').length, 1);
        // The first question coming up is one event, between the start and the first answer.
        assert.deepEqual(events.slice(0, 3).map(e => e.event), ['started', 'reached', 'answered']);
        assert.equal(events.filter(e => e.event === 'reached').length, 1);
        assert.equal(events.filter(e => e.event === 'answered').length, 5);
        assert.equal(events.filter(e => e.event === 'completed').length, 1);
        assert.equal(new Set(events.map(e => e.runId)).size, 1);
        assert(events.every(e => /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(e.runId)));
        assert(events.every(e => /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(e.eventId)));
        assert.equal(await page.locator('#commuMeasurementOff').count(), 0);
        assert.equal(await page.getByText('익명 학습 활동을 30일간 집계합니다.').count(), 0);
        const before = events.length;
        await page.evaluate(() => { document.cookie = 'commulingo_measurement_off=1; Path=/; SameSite=Lax'; });
        await page.evaluate(() => window.CommuLingoMeasurement.answer(true));
        await page.waitForTimeout(100);
        assert.equal(events.length, before);
        for (const width of [360, 390, 1280]) {
            await page.setViewportSize({ width, height: 844 });
            for (const theme of ['dark', 'light']) {
                await page.evaluate(t => document.documentElement.setAttribute('data-theme', t), theme);
                assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
            }
        }
        await page.evaluate(() => { document.cookie = 'commulingo_measurement_off=; Path=/; SameSite=Lax; Max-Age=0'; });
        events.length = 0;
        await page.goto(base + '/commulingo/drill/terms-theory', { waitUntil: 'networkidle' });
        assert.equal(events.length, 0, 'automatic deck fetch is not learning');
        const size = await page.evaluate(() => JSON.parse(document.getElementById('commulingo-drill-meta').textContent).roundSize);
        for (let i = 0; i < size; i++) {
            await page.locator('#drillChoices button').first().click();
            await page.locator('#drillNextBtn').click();
        }
        await page.waitForTimeout(500);
        assert.equal(events.filter(e => e.event === 'started').length, 1);
        assert.equal(events.filter(e => e.event === 'answered').length, size);
        assert.equal(events.filter(e => e.event === 'completed').length, 1);
        events.length = 0;
        await page.goto(base + '/commulingo/drill/timeline-events', { waitUntil: 'networkidle' });
        await page.locator('#drillNextBtn').click();
        await page.waitForTimeout(500);
        assert.deepEqual(events.map(e => e.event), ['started', 'answered', 'completed']);
        events.length = 0;
        await page.goto(base + '/commulingo/book/capital-vol1?learning_test=1', { waitUntil: 'networkidle' });
        await page.locator('.commu-lesson-action').first().click();
        await page.locator('#commuNextBtn').click();
        await page.locator('#commuChoices button').first().click();
        await page.waitForTimeout(100);
        assert.equal(events.length, 0, 'marked test is excluded');
        assert.ok((await context.cookies()).some(c => c.name === 'commulingo_test' && c.value === '1'));
        const automated = await browser.newPage();
        let automatedEvents = 0;
        await automated.route('**/commulingo/measurement', route => { automatedEvents++; return route.fulfill({ status: 204 }); });
        await automated.goto(base + '/commulingo/drill/terms-theory', { waitUntil: 'networkidle' });
        await automated.locator('#drillChoices button').first().click();
        await automated.waitForTimeout(100);
        assert.equal(automatedEvents, 0, 'webdriver is excluded');
        assert.deepEqual(errors, []);
        console.log('Browser: lesson, quiz, timeline, hidden measurement UI, opt-out cookie, test cookie, webdriver and responsive themes passed.');
    } finally {
        await browser.close();
    }
})().catch(err => { console.error(err); process.exitCode = 1; });
