-- 393: the event pass's linking exceptions leave the code, as the person pass's
-- did in 116/117 and the term pass's in 154. event-linkify.js carried three
-- lists — BLOCKED_EVENT_KO, NEVER_LINK_EVENT_KO and EXTRA_TERMS — so a mislink
-- or a missing alternate name of an event cost a commit and a deploy.
--
-- Two new blocklist kinds, mirroring the other passes:
--   event-phrase — a longer string containing an event name, consumed ahead of
--                  it so the name inside never fires (대테러 작전 holds 대테러).
--   event-alias  — a string never indexed for any event.
--
-- EXTRA_TERMS (alternate names per event) are the events' link_expressions
-- now. The 57 that link on their own were written with their reviews through
-- link_reviews_apply (scripts/content/event-link-terms-20261206/); the 15
-- that are search-only (the bare 5개년 계획, 대테러, NEP …) are appended here,
-- because that tool adds only expressions that link.

BEGIN;
SET LOCAL lock_timeout = '5s';

ALTER TABLE commulingo_link_blocklist
    DROP CONSTRAINT IF EXISTS commulingo_link_blocklist_kind_check;
ALTER TABLE commulingo_link_blocklist
    ADD CONSTRAINT commulingo_link_blocklist_kind_check
    CHECK (kind IN ('phrase', 'alias', 'term-phrase', 'term-alias', 'term-headword', 'event-phrase', 'event-alias'));

COMMENT ON COLUMN commulingo_link_blocklist.kind IS
    'phrase/alias act on the person pass; term-phrase/term-alias/term-headword on the term pass; event-phrase/event-alias on the event pass. *-phrase: a longer string containing an alias, consumed ahead of it. *-alias: dropped from the index (term-alias spares the entry''s own headword). term-headword: dropped even as the headword.';

INSERT INTO commulingo_link_blocklist (kind, lang, phrase, note) VALUES
    ('event-phrase', 'ko', '대테러리즘',  '대테러(counter-terrorism)의 복합어 — 대숙청의 옛 제목 대테러가 아니다'),
    ('event-phrase', 'ko', '대테러전',    '대테러(counter-terrorism)의 복합어 — 대숙청의 옛 제목 대테러가 아니다'),
    ('event-phrase', 'ko', '대테러 작전', '대테러(counter-terrorism)의 복합어 — 대숙청의 옛 제목 대테러가 아니다'),
    ('event-phrase', 'ko', '대테러 정책', '대테러(counter-terrorism)의 복합어 — 대숙청의 옛 제목 대테러가 아니다'),
    ('event-phrase', 'ko', '대테러 활동', '대테러(counter-terrorism)의 복합어 — 대숙청의 옛 제목 대테러가 아니다'),
    ('event-alias',  'ko', '네프',        '네프테신디카트·네프스키의 머리 두 글자 — 신경제정책은 신경제정책·NEP로 걸린다 (2026-08-23)')
ON CONFLICT (kind, lang, phrase) DO NOTHING;

WITH extra(id, expression) AS (VALUES
    ('october-revolution',       '{"text":"10월혁명","lang":"ko","role":"short","policy":"search"}'::jsonb),
    ('new-economic-policy',      '{"text":"NEP","lang":"ko","role":"short","policy":"search"}'),
    ('new-economic-policy',      '{"text":"NEP","lang":"en","role":"short","policy":"search"}'),
    ('five-year-plans',          '{"text":"5개년 계획","lang":"ko","role":"short","policy":"search"}'),
    ('five-year-plans',          '{"text":"5개년계획","lang":"ko","role":"short","policy":"search"}'),
    ('five-year-plans',          '{"text":"Five-Year Plan","lang":"en","role":"short","policy":"search"}'),
    ('five-year-plans',          '{"text":"Five-Year Plans","lang":"en","role":"short","policy":"search"}'),
    ('great-terror',             '{"text":"대테러","lang":"ko","role":"short","policy":"search"}'),
    ('great-terror',             '{"text":"Great Terror","lang":"en","role":"short","policy":"search"}'),
    ('marshall-plan',            '{"text":"마셜 플랜","lang":"ko","role":"short","policy":"search"}'),
    ('perestroika',              '{"text":"페레스트로이카","lang":"ko","role":"short","policy":"search"}'),
    ('perestroika',              '{"text":"Perestroika","lang":"en","role":"short","policy":"search"}'),
    ('twentieth-party-congress', '{"text":"비밀연설","lang":"ko","role":"short","policy":"search"}'),
    ('twentieth-party-congress', '{"text":"개인숭배와 그 결과에 대하여","lang":"ko","role":"short","policy":"search"}'),
    ('twentieth-party-congress', '{"text":"Secret Speech","lang":"en","role":"short","policy":"search"}')
), missing AS (
    SELECT x.id, jsonb_agg(x.expression) AS expressions
    FROM extra x JOIN commulingo_history_events e ON e.id = x.id
    WHERE NOT EXISTS (
        SELECT 1 FROM jsonb_array_elements(e.link_expressions) o
        WHERE o->>'lang' = x.expression->>'lang' AND o->>'text' = x.expression->>'text')
    GROUP BY x.id
)
UPDATE commulingo_history_events e
SET link_expressions = e.link_expressions || m.expressions, updated_at = NOW()
FROM missing m WHERE e.id = m.id;

COMMIT;
