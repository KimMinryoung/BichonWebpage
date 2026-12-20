/* Optional progress enhancement. The catalog's links work without JavaScript.
   A game's engine (strike ~25 KB, a war ~330 KB) is fetched only when this
   browser holds a save for it, so a first visit loads none of them. */
(function () {
    'use strict';
    const STRIKE_SAVE = 'strike-game-v6-save';
    // [scenario id, its ui.save, the resume link, the progress line]
    const WARS = [
        ['civil-war', 'civil-war-v1-save', 'gamesCivilWarResume', 'gamesCivilWarProgress'],
        ['great-patriotic-war', 'great-patriotic-war-v1-save', 'gamesGpwResume', 'gamesGpwProgress'],
    ];
    const tag = document.currentScript;
    // The lines this script writes (data/war/pages.json 「games.js.…」, given by the page).
    const say = window.WarWords.of(JSON.parse(tag.dataset.words || '{}'));
    function show(id, text) {
        const el = document.getElementById(id);
        if (!el) return; // a game hidden from the catalogue has no card
        el.textContent = text; el.hidden = false;
    }
    function stored(key) {
        try { return localStorage.getItem(key); } catch (_) { return null; }
    }
    // In order, each after the one before (the war files depend on each other).
    function load(urls, done) {
        if (!urls.length) { done(); return; }
        const script = document.createElement('script');
        script.src = urls[0];
        script.onload = () => load(urls.slice(1), done);
        document.head.appendChild(script);
    }
    function guarded(fn) {
        return () => { try { fn(); } catch (_) { /* An unreadable save leaves the ordinary play links. */ } };
    }

    const strikeSave = stored(STRIKE_SAVE);
    if (strikeSave && tag.dataset.strike) load([tag.dataset.strike], guarded(() => {
        const game = window.StrikeGame;
        const saved = game.restore(strikeSave);
        if (saved && saved.phase !== 'done') {
            show('gamesStrikeResume', say('strikeResume', saved.day));
            show('gamesStrikeProgress', say('strikeProgress', game.scenarios[saved.scenario].title));
        }
    }));

    // The war games: one engine, a scenario each (its file is fetched with
    // the engine only for a save this browser holds).
    for (const [id, key, resume, progress] of WARS) {
        const save = stored(key);
        if (!save) continue;
        // (Its words and its people's names first, in the page's language: the page names them by their versions.)
        const words = JSON.parse(tag.dataset.warWords || '{}')[id];
        if (!words) continue;
        load(words.concat(tag.dataset.warScenario.replaceAll('{id}', id), tag.dataset.war.split(' ')), guarded(() => {
            const scenario = window.WarScenarios[id];
            const engine = window.WarEngine.create(scenario);
            const war = engine.restore(save);
            if (war && war.phase !== 'done') {
                const turn = scenario.turns[war.turn];
                const days = engine.calendar(war);
                show(resume, say('warResume', days.indexOf(war.turn) + 1, days.length));
                show(progress, say('warProgress', turn.date, turn.title));
            }
        }));
    }

    guarded(() => {
        const progress = JSON.parse(stored('nonogram-progress-v2') || '{}');
        if (progress && typeof progress === 'object' && !Array.isArray(progress)) {
            const entries = Object.values(progress).filter(p => p && Array.isArray(p.cells));
            const completed = entries.filter(p => p.completed === true).length;
            if (entries.length) show('gamesNonogramProgress', say('nonogramProgress', completed, entries.length - completed));
        }
    })();
})();
