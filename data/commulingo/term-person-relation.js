// The term fields that say what a linked person has to do with a glossary
// entry (commulingo_term_people relation/note, migration 403). No database:
// the tool descriptions quote the guide.
function badRequest(message) {
    return Object.assign(new Error(message), { status: 400 });
}

// What a linked person has to do with the entry (migration 403): one line in
// both languages, an optional sentence of detail. The same limits as
// registry_edit term_person_relation_set.
const PEOPLE_RELATIONS_GUIDE = 'peopleRelations [{personId, relation {ko, en}, note? {ko, en}, portrayed?}]: what each linked person had to do with this entry — '
    + 'relation is one short line naming the person\'s part ("초대 의장", "1946년 결의로 제명된 작가"; never "관련 인물"), note one optional sentence '
    + 'with the date, act or outcome; only what the entry\'s text or its sources say. Every person an edit newly adds to people needs one; '
    + 'a person the text says nothing about is not linked. On a work, portrayed: true marks a person the work shows (a character played on stage, '
    + 'someone the memoir tells of; not its critics, censors or advisers): the person page then lists the work; false clears the mark, omitted leaves it.';
function peopleRelationsOf(fields, current) {
    const list = fields.peopleRelations;
    if (list === undefined) return [];
    if (!Array.isArray(list)) throw badRequest('peopleRelations must be a list');
    const people = new Set(fields.people !== undefined ? fields.people : current?.people || []);
    const seen = new Set();
    const line = (value, what, max) => {
        if (!value || typeof value !== 'object' || Array.isArray(value)) throw badRequest(`${what} must be {ko, en}`);
        const out = {};
        for (const lang of ['ko', 'en']) {
            const text = typeof value[lang] === 'string' ? value[lang].trim() : '';
            if (!text || text.length > max || /[\n\r]/.test(text)) throw badRequest(`${what}.${lang} must be one line of 1–${max} characters`);
            out[lang] = text;
        }
        return out;
    };
    return list.map((entry, i) => {
        const what = `peopleRelations[${i}]`;
        if (!entry || typeof entry !== 'object' || typeof entry.personId !== 'string' || !entry.personId) throw badRequest(`${what}.personId required`);
        if (seen.has(entry.personId)) throw badRequest(`${what}: ${entry.personId} is listed twice`);
        seen.add(entry.personId);
        if (!people.has(entry.personId)) throw badRequest(`${what}: ${entry.personId} is not in this term's people`);
        const relation = line(entry.relation, `${what}.relation`, 120);
        if (/관련 인물|연관된 인물|관련된 인물/.test(relation.ko)) throw badRequest(`${what}.relation.ko must say what the person did, not that they are related`);
        if (entry.portrayed !== undefined && typeof entry.portrayed !== 'boolean') throw badRequest(`${what}.portrayed must be true or false`);
        return { personId: entry.personId, relation, note: entry.note == null ? null : line(entry.note, `${what}.note`, 600),
            ...(entry.portrayed === undefined ? {} : { portrayed: entry.portrayed }) };
    });
}

module.exports = { PEOPLE_RELATIONS_GUIDE, peopleRelationsOf };
