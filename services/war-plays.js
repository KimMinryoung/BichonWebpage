// Play logs of the war games: what a browser sends (routes/war-plays.js) is
// checked here and replayed through the game's own engine, so the stored
// turn, phase and outcome are what the rules decided, not what the browser
// said. The log itself is kept as sent (a replay that stops early, an old
// save's leftovers, is told by decisions > replayed).
const { SCENARIOS } = require('./war-map');
const WarEngine = require('../public/js/war/engine');

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const MAX_DECISIONS = 6000;
const engines = new Map();
const engineOf = id => {
    if (!engines.has(id)) engines.set(id, WarEngine.create(SCENARIOS[id]));
    return engines.get(id);
};

// The browser's own id (report.js 'war-device'), or null: an older page's
// report has none.
const deviceOf = body => (typeof body.device === 'string' && UUID.test(body.device) ? body.device.toLowerCase() : null);

// A play report, or null when it is not one: { runId, attempt, seq,
// scenario, save: { version, rules, edition?, log }, narrow, device }. A save of
// another version than the running one (services/war-frozen.js isCurrent)
// is a report too; the route keeps only the running version's. The
// scenario's data edition (engine.js) has no column: the replay keeps it in
// stats.edition.
function normalize(body) {
    if (!body || typeof body.runId !== 'string' || !UUID.test(body.runId)) return null;
    if (!Number.isInteger(body.attempt) || body.attempt < 0 || body.attempt > 100) return null;
    if (!Number.isInteger(body.seq) || body.seq < 0 || body.seq > 1e6) return null;
    if (typeof body.scenario !== 'string' || !Object.hasOwn(SCENARIOS, body.scenario)) return null;
    const save = body.save;
    if (!save || !Number.isInteger(save.version) || !Number.isInteger(save.rules) || !Array.isArray(save.log)) return null;
    if (save.edition !== undefined && !Number.isInteger(save.edition)) return null;
    if (save.log.length > MAX_DECISIONS || !save.log.every(e => Array.isArray(e) && typeof e[0] === 'string' && e.length <= 8)) return null;
    return { runId: body.runId, attempt: body.attempt, seq: body.seq, scenario: body.scenario,
        save: Object.assign({ version: save.version, rules: save.rules }, save.edition !== undefined ? { edition: save.edition } : {}, { log: save.log }), narrow: body.narrow === true, device: deviceOf(body) };
}

// What the rules make of the log: null when it does not replay at all (a
// log the rules refuse, or a save of another version: engine restore).
function replay(play) {
    const G = engineOf(play.scenario);
    const s = G.restore(play.save);
    if (!s) return null;
    const ended = s.phase === 'done';
    return {
        replayed: s.log.length, turn: s.turn, phase: s.phase, ended,
        outcome: ended && s.outcome ? s.outcome.kind || null : null,
        stars: ended && s.outcome && Array.isArray(s.outcome.stars) ? s.outcome.stars.filter(x => x.got).length : null,
        stats: Object.assign({}, s.stats, { food: s.food, lines: s.lines, edition: s.edition }),
    };
}

// ── One battle on its own (war_battle_plays) ──

// The rehearsal each battle report replays on, made once per battle (the
// engine is deterministic) and kept as a save.
const MAX_MOVES = 1500;
const rehearsals = new Map();
function rehearsalOf(scenario, battle) {
    const key = `${scenario}:${battle}`;
    if (!rehearsals.has(key)) {
        const G = engineOf(scenario);
        const s = G.rehearse(battle);
        rehearsals.set(key, s ? G.serialize(s) : null);
    }
    return rehearsals.get(key);
}

// A battle report, or null: { runId, seq, scenario, battle, rules,
// edition?, moves: the battle's own log entries, each 'b:…' }, narrow. As
// for a war, one of another version is a report the route does not keep.
function normalizeBattle(body) {
    if (!body || typeof body.runId !== 'string' || !UUID.test(body.runId)) return null;
    if (!Number.isInteger(body.seq) || body.seq < 0 || body.seq > 1e6) return null;
    if (typeof body.scenario !== 'string' || !Object.hasOwn(SCENARIOS, body.scenario)) return null;
    const D = SCENARIOS[body.scenario];
    if (typeof body.battle !== 'string' || !D.promo || !Object.hasOwn(D.promo.battles, body.battle)) return null;
    if (!Number.isInteger(body.rules)) return null;
    if (body.edition !== undefined && !Number.isInteger(body.edition)) return null;
    const moves = body.moves;
    if (!Array.isArray(moves) || moves.length > MAX_MOVES
        || !moves.every(e => Array.isArray(e) && typeof e[0] === 'string' && e[0].startsWith('b:') && e.length <= 8)) return null;
    return Object.assign({ runId: body.runId, seq: body.seq, scenario: body.scenario, battle: body.battle, rules: body.rules },
        body.edition !== undefined ? { edition: body.edition } : {}, { moves, narrow: body.narrow === true, device: deviceOf(body) });
}

// The moves played on the battle's rehearsal: null when the report is of
// another version than the running one (its rules and edition, a report
// without an edition being of the first) or the battle is not reached. A
// move the rules refuse ends the replay there (replayed < decisions).
function replayBattle(play) {
    const G = engineOf(play.scenario);
    if (play.rules !== G.RULES || (play.edition === undefined ? 1 : play.edition) !== G.EDITION) return null;
    const base = rehearsalOf(play.scenario, play.battle);
    const s = base && G.restore(base);
    if (!s || s.phase !== 'battle') return null;
    let replayed = 0;
    for (const move of play.moves) {
        if (s.phase !== 'battle' || !G.act(s, ...move)) break;
        replayed++;
    }
    const fought = s.battles[play.battle];
    const ended = Boolean(fought && !fought.assumed);
    return {
        replayed, turn: ended ? fought.turns : s.battle.turn, ended,
        result: ended ? fought.result : null,
        stats: ended ? fought : null,
    };
}

module.exports = { normalize, replay, normalizeBattle, replayBattle, MAX_DECISIONS, MAX_MOVES };
