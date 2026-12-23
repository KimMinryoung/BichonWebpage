/* The war games' version gate (services/war-frozen.js): a save is played on
   the version of the game that made it. The running page sends a save of an
   older version to that version's kept page (?v=<tag>), or, when it is kept
   no longer, drops the save and says so. A kept version's page sends
   everything but its own saves back, and a new war from it starts on the
   running version. Loaded before the game's scripts; not part of a kept
   version (it must know the versions there are now). */
(function () {
    'use strict';
    const gate = JSON.parse(document.currentScript.dataset.gate);
    // (The gate is not part of a kept version, so its few lines are written here in both languages.)
    const ENGLISH = (document.documentElement || {}).lang === 'en';
    const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
    // The dev preview's ?at= (a season opened for a look, nothing saved) stays
    // on the running version, whatever save the device holds (2026-12-06:
    // an older save sent the owner's link to a kept page, without ?at=).
    if (document.currentScript.dataset.dev && new URLSearchParams(location.search).get('at')) return;
    const plays = (v, save) => (save.rules === v.rules && save.edition === v.edition)
        || (v.older && (save.rules < v.rules || (save.rules === v.rules && save.edition <= v.edition)));
    function stored() {
        try {
            const save = JSON.parse(localStorage.getItem(gate.key));
            return save && Array.isArray(save.log) ? { rules: save.rules || 1, edition: save.edition || 1 } : null;
        } catch (_) { return null; }
    }
    function note(text) {
        const show = () => {
            const heading = document.querySelector('.cw-heading');
            if (!heading) return;
            const p = document.createElement('p');
            p.className = 'games-note';
            p.textContent = text;
            heading.after(p);
        };
        if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', show); else show();
    }
    const go = url => { window.WarGateLeaving = true; location.replace(url); };
    const save = stored();
    const current = { rules: gate.rules, edition: gate.edition };

    if (gate.on) {
        const mine = gate.kept.find(v => v.tag === gate.on);
        if (!save || !mine || !plays(mine, save) || plays(current, save)) { go(gate.path); return; }
        const until = new Date(gate.until);
        note(ENGLISH ? `You are continuing on the earlier version. It can be continued until ${until.getDate()} ${MONTHS[until.getMonth()]}; a new war starts on the revised version.`
            : `이전 판으로 이어 하는 중입니다. ${until.getMonth() + 1}월 ${until.getDate()}일까지 이어 할 수 있고, 새 전쟁은 고쳐진 판으로 시작합니다.`);
        // A new war belongs to the running version.
        document.addEventListener('click', e => {
            // (Its opening screen's button, and the ending's 「새 게임 시작」 of the versions that had one.)
            const again = e.target.closest && e.target.closest('#cwOutcome button');
            if (!e.target.closest || !(e.target.closest('#cwStart') || (again && again.textContent === '새 게임 시작'))) return;
            e.stopImmediatePropagation();
            e.preventDefault();
            try { localStorage.removeItem(gate.key); localStorage.removeItem(gate.key + '-play'); } catch (_) { /* nothing kept */ }
            go(gate.path);
        }, true);
        return;
    }
    if (!save || plays(current, save)) return;
    const kept = gate.kept.find(v => plays(v, save));
    if (kept) { go(`${gate.path}?v=${encodeURIComponent(kept.tag)}`); return; }
    try { localStorage.removeItem(gate.key); localStorage.removeItem(gate.key + '-play'); } catch (_) { /* nothing kept */ }
    note(ENGLISH ? 'The game has been revised, and the save from the earlier version can no longer be continued. You start a new war.'
        : '게임이 고쳐져 이전 판의 저장은 더 이어 할 수 없습니다. 새 전쟁으로 시작합니다.');
})();
