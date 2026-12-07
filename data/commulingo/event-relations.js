// Relations store one parent id; children and siblings are derived from the
// published snapshot, so reciprocal lists cannot drift or expose draft pages.
//
// The page shows where an event sits in its family as one list, however deep
// the family runs (the Tikhvin counteroffensive under the siege of Leningrad
// under the Great Patriotic War). Entries, in reading order:
//   top      the family's topmost event (absent when the page is the top);
//            `direct` when it is also the page's own parent
//   then the top's children, and under each event on the way down to the page
//   (and under the page itself) that event's children, one `depth` deeper:
//   parent   the page's own parent, when it is not the top
//   ancestor an event between the top and the parent
//   self     the page
//   sibling  another child of the page's parent
//   child    a child of the page
//   branch   any other child of an event on the way down
//   related  hand-picked events of any era (shown apart)
// A long family would push the article several screens down a phone, so the
// list opens short: entries marked `folded` wait behind the list's button.
// What stays is the way down to the page, the page, its children and the
// sibling on either side of it. Nothing folds on the family's top page (its
// children are what the page is for) or when fewer than three would go.
const { localize } = require('./localize');

function eventRelationsFor(events, eventId, lang) {
    const byId = new Map(events.map(event => [event.id, event]));
    const event = byId.get(eventId);
    if (!event) return [];
    const parentOf = item => {
        const id = item.relations && item.relations.parent;
        return id && id !== item.id ? byId.get(id) || null : null;
    };
    // From the top of the family down to the page; a loop in the data stops it.
    const chain = [event];
    for (let up = parentOf(event); up && !chain.includes(up); up = parentOf(up)) chain.unshift(up);
    const onChain = new Set(chain.map(item => item.id));
    const parent = chain.length > 1 ? chain[chain.length - 2] : null;
    const childrenOf = id => events.filter(item => item.id !== id && item.relations && item.relations.parent === id);
    const entry = (item, kind, extra) => ({ id: item.id, title: localize(item.title, lang), period: item.period, kind, ...extra });
    const result = [];
    const seen = new Set();
    if (chain.length > 1) {
        result.push(entry(chain[0], 'top', { direct: chain.length === 2 }));
        seen.add(chain[0].id);
    }
    const walk = (node, depth) => {
        childrenOf(node.id).forEach(item => {
            if (seen.has(item.id)) return;
            seen.add(item.id);
            const kind = item.id === eventId ? 'self'
                : parent && item.id === parent.id ? 'parent'
                    : onChain.has(item.id) ? 'ancestor'
                        : node.id === eventId ? 'child'
                            : parent && node.id === parent.id ? 'sibling' : 'branch';
            result.push(entry(item, kind, { depth }));
            if (onChain.has(item.id)) walk(item, depth + 1);
        });
    };
    seen.add(eventId);
    if (chain.length > 1) {
        seen.delete(eventId);
        walk(chain[0], 0);
    } else {
        walk(event, 0);
    }
    foldDistant(result);
    const relations = event.relations || {};
    (Array.isArray(relations.related) ? relations.related : []).forEach(id => {
        const item = byId.get(id);
        if (!item || item.id === eventId || seen.has(item.id)) return;
        seen.add(item.id);
        result.push(entry(item, 'related'));
    });
    return result;
}

function foldDistant(entries) {
    const at = entries.findIndex(item => item.kind === 'self');
    if (at < 0) return;
    const keep = new Set(entries.filter(item => item.kind !== 'sibling' && item.kind !== 'branch'));
    for (let i = at - 1; i >= 0; i--) if (entries[i].kind === 'sibling') { keep.add(entries[i]); break; }
    for (let i = at + 1; i < entries.length; i++) if (entries[i].kind === 'sibling') { keep.add(entries[i]); break; }
    const distant = entries.filter(item => !keep.has(item));
    if (distant.length >= 3) distant.forEach(item => { item.folded = true; });
}

module.exports = { eventRelationsFor };
