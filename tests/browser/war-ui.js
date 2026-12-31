// Browser smoke test of the war games on the real routes and templates,
// without DB/Redis: each game opens, starts and keeps its save; a season is
// planned and sent and a turn of its battle played by pressing the screen; a battle's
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
            // A season played by hand, as a phone does it: the incidents and the fork answered,
            // divisions sent front by front, the season sent (a second press when divisions
            // are left over), then on its battle's board a unit marched, the march taken back
            // and made again, and the turn ended. Every press must reach the rules: the log grows.
            await visit(async page => {
                await page.goto(origin + path);
                await page.locator('#cwStart').click();
                await page.waitForSelector('#cwPlay:not([hidden])');
                const state = () => page.evaluate(() => {
                    const U = window.WarScreen, s = U.s, b = s.battle;
                    return { phase: s.phase, log: s.log.length, last: s.log[s.log.length - 1], plan: s.plan && { choice: s.plan.choice, alloc: s.plan.alloc }, bturn: b ? b.turn : null, result: b ? b.result : null };
                });
                const press = async key => { await page.locator(`[data-key="${key}"]:visible`).first().click(); };
                const ordered = async (what, name) => {
                    await page.waitForFunction(([n, w]) => { const l = window.WarScreen.s.log; return l.length === n && (!w || l[n - 1][0] === w); }, [what.log, what.name], { timeout: 4000 })
                        .catch(async () => assert.fail(`${id}: ${name} did not reach the rules (order ${what.log}: the log ends ${JSON.stringify(await page.evaluate(() => window.WarScreen.s.log.slice(-2)))})`));
                };
                const season = await page.evaluate(() => {
                    const U = window.WarScreen, t = U.G.turnData(U.s);
                    return { choice: t.choice.history, incidents: U.G.incidentsOf(U.s).map(i => i.history), fronts: U.G.activeFronts(U.s) };
                });
                let n = 0;
                for (const answer of season.incidents) { await press('respond-' + answer); await ordered({ log: ++n, name: 'respond' }, 'the incident\'s answer'); }
                await press('choice-' + season.choice);
                await ordered({ log: ++n, name: 'choose' }, 'the fork\'s answer');
                await page.locator('button:visible', { hasText: /^작전/ }).first().click();
                for (const front of season.fronts) {
                    await press('pick-' + front);
                    await press('more-' + front);
                    await ordered({ log: ++n, name: 'alloc' }, `a division to ${front}`);
                }
                const planned = await state();
                assert.equal(planned.plan.choice, season.choice);
                assert.deepEqual(Object.values(planned.plan.alloc), season.fronts.map(() => 1), `${id}: one division a front`);
                for (let i = 0; i < 2 && (await state()).phase === 'plan'; i++) { await page.locator('#cwSettle').click(); await page.waitForTimeout(300); }
                const sent = await state();
                assert.deepEqual(sent.last, ['settle'], `${id}: the season is sent`);
                n = sent.log;
                if (sent.phase !== 'battle') return;
                // (A battle may open on a scene.)
                for (let i = 0; i < 6 && await page.locator('[data-key="battle-scene-next"]:visible').count(); i++) { await press('battle-scene-next'); await page.waitForTimeout(150); }
                await page.waitForFunction(() => document.querySelectorAll('#cwBattle svg .cw-unit').length > 1);
                // (A unit left with nothing more to do waits of itself: a march may log two orders.)
                const logged = async (grew, name) => {
                    await page.waitForFunction(([was, up]) => { const l = window.WarScreen.s.log; return up ? l.length > was && l[was][0] === 'b:move' : l.length < was; }, [n, grew], { timeout: 4000 })
                        .catch(async () => assert.fail(`${id}: ${name} did not reach the rules (the log of ${n} orders ends ${JSON.stringify(await page.evaluate(() => window.WarScreen.s.log.slice(-2)))})`));
                    n = (await state()).log;
                };
                const march = async () => {
                    if (!(await page.locator('#cwBattle .cw-unit.is-selected').count())) await press('edge-next');
                    await page.waitForSelector('#cwBattle .cw-unit.is-selected');
                    // (The tutorial's bubbles lie over the board: the press goes to the tile itself.)
                    await page.locator('#cwBattle rect.cw-hit:not(.is-feat)').first().dispatchEvent('click');
                    await logged(true, 'a march');
                };
                await march();
                await press('undo');
                await logged(false, 'the order taken back');
                await march();
                for (let i = 0; i < 4 && (await state()).bturn === 1 && !(await state()).result; i++) { await press('end'); await page.waitForTimeout(300); }
                const turned = await state();
                assert.ok(turned.bturn === 2 || turned.result, `${id}: the turn ends`);
                // The war so far is kept as played.
                assert.equal(await page.evaluate(k => JSON.parse(localStorage.getItem(k)).log.length, key), turned.log, `${id}: the save holds every order`);
            });
            // A battle's own page draws its board and keeps nothing.
            await visit(async page => {
                await page.goto(`${origin}${path}battle/${battle}/`);
                await page.waitForFunction(() => document.querySelectorAll('#cwPlay:not([hidden]) svg *').length > 20);
                assert.equal(await page.evaluate(k => localStorage.getItem(k), key), null);
            });
            // A recorded war one order short of its end: the ending leads back to the opening screen.
            const G = require('../../public/js/war/engine.js').create(require(`../../public/js/war/scenarios/${id}.js`));
            const over = w => { const s = G.start(); return w.log.every(o => G.act(s, ...o)) && s.phase === 'done'; };
            const ended = golden.find(w => w.log[w.log.length - 1][0] === 'b:end' && over(w)) || null;
            if (ended) await visit(async page => {
                await page.goto(origin + path);
                await keep(page, key, Object.assign({}, stamp, { log: ended.log.slice(0, -1) }));
                await page.goto(origin + path);
                await page.locator('#cwContinue').click();
                for (let i = 0; i < 12 && !(await page.locator('#cwOutcome button').count()); i++) {
                    const next = (await page.locator('button:visible').allTextContents()).find(t => /턴 종료|결과 보기|^다음$/.test(t.trim()));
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
            // A season's prelude (a battle before the season's own): its end stays on its board with a verdict.
            const preludes = new Set(G.DATA.turns.map(t => t.prelude).filter(Boolean));
            const endTurn = async (page, done) => {
                for (let i = 0; i < 60 && !(await page.locator(done).count()); i++) {
                    await page.locator('#cwBattle button:visible', { hasText: /턴 종료|건너뛰기/ }).first().click();
                    await page.waitForTimeout(150);
                }
                await page.waitForSelector(done);
            };
            // In a war: one order short of the prelude's end, then on to the season's battle.
            let cut = null;
            for (const w of golden) {
                const s = G.start();
                for (let i = 0; i < w.log.length && !cut; i++) {
                    const was = s.phase === 'battle' ? s.battle : null;
                    if (!G.act(s, ...w.log[i])) break;
                    if (was && preludes.has(was.def.id) && was.result && s.phase === 'battle' && s.battle !== was && w.log[i][0] === 'b:end') cut = { log: w.log.slice(0, i), from: was.def.title, to: s.battle.def.title };
                }
                if (cut) break;
            }
            if (cut) await visit(async page => {
                await page.goto(origin + path);
                await keep(page, key, Object.assign({}, stamp, { log: cut.log }));
                await page.goto(origin + path);
                await page.locator('#cwContinue').click();
                await endTurn(page, '.cw-battle-close button[data-key="leave"]');
                assert.ok((await page.locator('#cwBattle').textContent()).includes(cut.from), `${id}: the prelude's board stays for its verdict`);
                assert.ok((await page.locator('.cw-battle-close button[data-key="leave"]').textContent()).includes(cut.to), `${id}: the way on names the season's battle`);
                await page.locator('.cw-battle-close button[data-key="leave"]').click();
                await page.waitForFunction(() => !document.querySelector('.cw-battle-close'));
                assert.ok((await page.locator('#cwBattle').textContent()).includes(cut.to), `${id}: the season's battle opens`);
            });
            // A later season sent: its own battle opens, not the board of the battle the season before ended
            // (2026-12-31: the ended battle, kept by the rules through the next plan, came back as a dead board).
            let later = null;
            for (const w of golden) {
                const s = G.start();
                for (let i = 0; i < w.log.length && !later; i++) {
                    const before = s.battle;
                    const sent = w.log[i][0] === 'settle' && s.phase === 'plan';
                    if (!G.act(s, ...w.log[i])) break;
                    if (sent && before && before.result && s.phase === 'battle' && s.battle !== before && !s.battle.def.final) later = { log: w.log.slice(0, i), to: s.battle.def.id };
                }
                if (later) break;
            }
            assert.ok(later, `${id}: a recorded war sends a second season to a battle`);
            await visit(async page => {
                await page.goto(origin + path);
                await keep(page, key, Object.assign({}, stamp, { log: later.log }));
                await page.goto(origin + path);
                await page.locator('#cwContinue').click();
                await page.waitForFunction(() => window.WarScreen.s && window.WarScreen.s.phase === 'plan');
                for (let i = 0; i < 2 && await page.evaluate(() => window.WarScreen.s.phase) === 'plan'; i++) {
                    await page.evaluate(() => document.getElementById('cwSettle').click());
                    await page.waitForTimeout(400);
                }
                assert.equal(await page.evaluate(() => window.WarScreen.s.phase), 'battle', `${id}: the later season is sent`);
                assert.equal(await page.evaluate(() => window.WarScreen.s.battle.def.id), later.to, `${id}: the later season's own battle opens`);
                assert.equal(await page.evaluate(() => window.WarScreen.upNext), null, `${id}: no board is held back`);
            });
            // A whole recorded war through the screen (2026-12-31, after the dead board above went unseen for a
            // month: the rules' tests never pass through the screen, and this test pressed one season only).
            // The recorded war that sees the most seasons is given order by order to the screen's own handlers:
            // the send button, the turn's end, the verdict's way on, the review's 「다음 시기로」, and the screen's
            // act for the rest. After every order the screen's war must stand where the rules' own replay stands.
            const seasons = w => w.log.filter(o => o[0] === 'next').length;
            const whole = golden.reduce((a, w) => (seasons(w) > seasons(a) ? w : a));
            await visit(async page => {
                page.setDefaultTimeout(20000);
                await page.goto(origin + path);
                await page.locator('#cwStart').click();
                await page.waitForFunction(() => window.WarScreen.s && window.WarScreen.s.phase === 'plan');
                const ref = G.start();
                const view = st => ({ len: st.log.length, phase: st.phase, turn: st.turn, battle: st.phase === 'battle' ? st.battle.def.id : null, bturn: st.phase === 'battle' ? st.battle.turn : null });
                for (const [i, order] of whole.log.entries()) {
                    assert.ok(G.act(ref, ...order), `${id}: the recorded order ${i} is the rules'`);
                    const got = await page.evaluate(([name, ...args]) => {
                        const ui = window.WarScreen;
                        const n = ui.s.log.length;
                        const grown = () => ui.s.log.length > n;
                        const fighting = ui.s.phase === 'battle';
                        if (name === 'settle') for (let k = 0; k < 3 && !grown(); k++) document.getElementById('cwSettle').click();
                        else if (name === 'next') { const b = [...document.querySelectorAll('button.cw-primary')].find(x => x.textContent.trim() === ui.txt('next.2')); if (b) b.click(); }
                        else if (name === 'b:end') for (let k = 0; k < 4 && !grown(); k++) ui.endTurn();
                        else if (fighting) { if (ui.act(name, ...args)) ui.afterBattleAct(''); }
                        else if (ui.act(name, ...args)) ui.render();
                        // An ended battle's verdict is read at once.
                        const leave = document.querySelector('.cw-battle-close button[data-key="leave"]');
                        if (leave) leave.click();
                        const st = ui.s;
                        return { len: st.log.length, phase: st.phase, turn: st.turn, battle: st.phase === 'battle' ? st.battle.def.id : null, bturn: st.phase === 'battle' ? st.battle.turn : null, held: Boolean(ui.upNext), ended: ui.battleEnded };
                    }, order);
                    assert.deepEqual(got, Object.assign(view(ref), { held: false, ended: false }), `${id}: after order ${i} (${order.join(' ')}) of 「${whole.name}」 the screen's war is the rules'`);
                }
                if (ref.phase === 'done') assert.ok(await page.locator('#cwOutcome button[data-key="menu"]').count(), `${id}: the walked war ends on its outcome`);
            });
            // On its own page: it ends there, never in the season's battle.
            const alone = [...preludes].find(b => Object.hasOwn(G.DATA.promo.battles, b));
            if (alone) await visit(async page => {
                await page.goto(`${origin}${path}battle/${alone}/`);
                await page.waitForFunction(() => document.querySelectorAll('#cwPlay:not([hidden]) svg *').length > 20);
                const scene = page.locator('[data-key="battle-scene-next"]');
                if (await scene.count()) await scene.click();
                // Every wing in the sky says its kind, with an ace or without (a wing without one once said nothing: 2026-12-05).
                for (const text of await page.locator('.cw-sky-wing, .cw-sky-foe').allTextContents()) assert.match(text, /[가-힣]{2}/, `${id}: a wing's button names its kind (${text})`);
                await endTurn(page, '.cw-battle-close button[data-key="again"]');
                assert.ok((await page.locator('#cwBattle').textContent()).includes(G.DATA.battles[alone].title), `${id}: the battle played alone ends on its own board`);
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
        console.log('war-ui: both games open, start, play a season and a battle turn by hand, end at the opening screen, and the gate sends saves to their version');
    } finally {
        if (browser) await browser.close();
        server.close();
    }
}

main().catch(err => { console.error(err); process.exit(1); });
