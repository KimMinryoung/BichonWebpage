-- Who played a war game: the access log's visitor key (vh=, the keyed hash
-- of the address, middleware/visitor-hash.js; the address itself is still
-- never stored) and the browser's own id (localStorage 'war-device',
-- public/js/war/ui/report.js). Without them the operator's signed-out test
-- games could not be told from visitors' (2026-12-04). The visitor key of
-- the games still in the access log (from 2026-11-21) is filled in from it:
-- the key of the last report of each game.
BEGIN;
ALTER TABLE war_game_plays ADD COLUMN IF NOT EXISTS visitor text, ADD COLUMN IF NOT EXISTS device uuid;
ALTER TABLE war_battle_plays ADD COLUMN IF NOT EXISTS visitor text, ADD COLUMN IF NOT EXISTS device uuid;
CREATE INDEX IF NOT EXISTS war_game_plays_visitor_idx ON war_game_plays(visitor);
CREATE INDEX IF NOT EXISTS war_battle_plays_visitor_idx ON war_battle_plays(visitor);
UPDATE war_game_plays p SET visitor = v.visitor FROM (VALUES
    ('3767fec8', 'c6378509bcad3675'), ('7e497c3f', 'c6378509bcad3675'), ('cf68ea75', 'c6378509bcad3675'),
    ('989a1de5', '89c0a5ab0843b988'), ('afed65ad', '89c0a5ab0843b988'), ('ff499ad6', '89c0a5ab0843b988'),
    ('b9e76f5d', 'd0f82df5f2baa64e'), ('c94d190f', 'd6d450cc8841609f'), ('a4de4236', 'dc42c85227d26c79'),
    ('b9f4ce87', 'b2b28c5f5fa7d2fc'), ('f5efd7f5', '1f1204679fb6d611')
) AS v(run, visitor) WHERE p.visitor IS NULL AND left(p.run_id::text, 8) = v.run;
UPDATE war_battle_plays p SET visitor = v.visitor FROM (VALUES
    ('b7c129f0', 'c6378509bcad3675'), ('f69efd32', 'c6378509bcad3675'), ('11a48b7b', 'c6378509bcad3675'),
    ('9aa5596e', 'c6378509bcad3675'), ('1c09d37d', 'c6378509bcad3675'), ('66343190', 'c6378509bcad3675'),
    ('1fd51182', 'c6378509bcad3675'), ('04729f93', 'c6378509bcad3675'), ('5f58ed25', 'c6378509bcad3675'),
    ('d0401952', '2d96858d7c080728'), ('82f41122', '2d96858d7c080728'),
    ('a1832972', '89c0a5ab0843b988'), ('1eeb7596', '89c0a5ab0843b988'), ('ec11d264', '89c0a5ab0843b988'),
    ('03145780', '89c0a5ab0843b988'), ('91bd595f', '89c0a5ab0843b988')
) AS v(run, visitor) WHERE p.visitor IS NULL AND left(p.run_id::text, 8) = v.run;
COMMIT;
