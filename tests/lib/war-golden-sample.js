// Which recorded wars a golden master replays (tests/unit/war-golden*.js).
// Every war of the newest generation and edition, and of each older one
// three: its first two (history's road and the road against it) and its
// last (a bot that fights the boards). The older editions guard old saves
// and change only by mistake, so `npm test` (and the deploy) samples them;
// the whole recording replays with --full or WAR_GOLDEN=full, to be run
// after a change to the engine, the battle or a scenario.
const tagOf = w => w.name.split(' ').find(p => /^r\d+(e\d+)?$/.test(p));
const FULL = process.argv.includes('--full') || process.env.WAR_GOLDEN === 'full';

function sample(wars) {
    if (FULL || !wars.length) return wars;
    const groups = new Map();
    for (const w of wars) {
        const tag = tagOf(w);
        if (!groups.has(tag)) groups.set(tag, []);
        groups.get(tag).push(w);
    }
    const newest = tagOf(wars[wars.length - 1]);
    return [...groups].flatMap(([tag, list]) => (tag === newest || list.length <= 3 ? list : [list[0], list[1], list[list.length - 1]]));
}

module.exports = { sample, FULL };
