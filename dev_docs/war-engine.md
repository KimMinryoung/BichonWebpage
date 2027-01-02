# 전쟁 게임 엔진 `public/js/war/` — 시나리오 작성 기준

갱신: 2026-12-31 (하나도 보내지 않은 계획의 경고와 「다시 계획하기」 먼저: 6.9절 끝 / 화면으로 전쟁 하나를 끝까지 두는 브라우저 테스트: 7절 끝) / 2026-12-12 (인물 이름은 인물 사전에서: 「화면 문구」 절 「인물 이름은 인물 사전에서」) / 2026-12-06 (골든 마스터 공통 모듈 `tests/lib/war-golden.js`: 글을 해시에서 뺌·두 게임이 같은 상태를 봄·`--view`, 조건 언어 테스트 `tests/unit/war-cond.js`: 7절 / 측정 도구 점검 `tests/unit/war-balance.js`: 6.8절 / 봇 승률과 사람의 결과 견주기 `scripts/war-humans.js`: 6.9절 / 밸런스 기준: 6.4절) / 2026-12-05 (화면과 시나리오의 글을 데이터로: 「화면 문구」 절 / 전략 화면 효과음: 「효과음」 절, 우회의 화면) / 2026-12-04 (밸런스 기준표 6.8절·전쟁 게임 화면 브라우저 테스트 `tests/browser/war-ui.js`·결말의 「메인 메뉴로」 / 옛 판은 통째로 얼려 둔다: 5절 「판과 얼린 옛 판」, 7절 골든 마스터 — 세대·판 조건과 덧씌움 필드는 모두 없앴다 / 휴대폰 「결정」·「카드」 탭을 한 화면에: 아래 「휴대폰의 결정 탭」·「휴대폰의 카드 탭」) / 2026-12-03 (「붉은 전선」 판 10 실명 정치위원 여덟과 효과 `steady` / 실명 지휘관 `leaders.people`: 정치위원·스타프카 대표 토큰을 사람으로, 아래 4.6 「실명 지휘관」; 계획 화면의 놓기 단추 세 모양과 「결과 그대로」 제안의 대표 회수 버그: 엔진 `stepOf`) / 2026-12-03 (판 위를 나는 항공전: `war/ui/air.js`, 아래 「판 위를 나는 항공전」) / 2026-12-03 (부대 말을 막대안으로: 그림 옆 「공격·방어」, 발치의 병력 칸, 피해 예고는 칸 색으로만: 아래 「부대 말」) / 2026-12-03 (같은 단추 두 번 누르기 없앰: 결정적 한 수는 장전 뒤 판에서 쓴다(적·넓어진 칸·그 부대를 누름, 「쓴다」 단추 없음, 더 가는 수는 한 수와 이동이 한 누름이고 함께 되돌림), 에이스 전투기는 카드의 「출격 (엄호)」로만, 쓸 수 있는 ★과 에이스 하늘 단추는 솟은 금색: [civil-war-game.md 4.7](civil-war-game.md)) / 2026-12-03 (부대 줄 없앰·「다음 부대」는 판 위 띠 가운데, 휴대폰 「하늘」 한 줄과 접힌 적 비행기, 짧은 항공 카드, 가장자리 단추는 판 밖 띠로: 아래 「휴대폰 전장」) / 2026-12-03 (휴대폰 전투판의 턴 시작 맞춤·가장자리 단추·판 크기 재기, 줄 바꿈, 안내 한 줄 띠, 지도 맞춤의 표지 보존: [civil-war-game.md](civil-war-game.md) 「화면 밀도」·「전투 화면」) / 2026-12-02 (인물마다 다른 한 수: `FEATS`에 `drive`·`again`·`hug`·`ambush`·`regroup`·`twin`·`rally`·`raid`·`charge`·`close`, 부대의 `editions`가 한 수를 바꿈, 시나리오의 `ui.characters`, 테스트 `tests/unit/war-feats.js`) / 2026-12-02 (결정적 한 수의 쓰기·알아보기 화면과 종류별 효과음·`aim`: [civil-war-game.md 4.7](civil-war-game.md), 화면 미리보기용 `Battle.featReach`·`musterSpot` 공개) / 2026-12-01 (효과음: 시나리오의 `ui.sounds`, `war/ui/sound.js`, 전투판의 「소리」 단추, 테스트 `tests/unit/war-sound.js`) / 2026-11-15 (둘째 시나리오 「조국 전선 1941–1945」와 전투의 보급선·포위 `supply`, 포로 `prisoners`, 늦게 오는 부대 `arrive`, 출격하는 수비대 `guard`, 여러 거점 `protect` 목록·`breach`, 모든 목표 `goalsAll`, 부대의 `aim`, 한 수 `barrage`·`sortie`, 리허설의 `spread`, 밸런스 도구의 `--tune`, 테스트 `tests/unit/war-supply.js`) / 2026-11-15 (게임 밖으로 알리기: 시나리오의 `promo`, `services/war-promos.js`, 전투 하나의 자기 페이지 `/games/<id>/battle/<battle>/`, 공유 그림 `scripts/war-og-images.py`, 결과 공유 단추) / 2026-11-15 (2차대전 그림: 세력 `axis`와 방패 문장 `balkenkreuz`·`fasces`·`roundel`, 화면 테마 `ui.theme: 'axis'`, 전투 부대의 기본 모자 `ui.caps`와 모습 `helmet`·`stahlhelm`·`pilotka`·`ushanka`, 전차·대전차포 부대 그림, 지도 표지 `tank`·`plane`, 공습의 비행기, 얼음·눈·진창 칸, 초상의 모자 넷과 옷 `boards`·`feldgrau`) / 2026-11-15 (2차대전 대비 기반 정비: 시나리오별 데이터 판 `edition`, 연습의 카드 운용 `rehearsal`, 카드의 지도 표지 `glyph`와 `MAP_MARKS`, 화면 문구 `ui.coach`·`ui.kinds`·`scoring.*.kicker`, 전투의 병종 상성 `vs`·돌파 `breaks`와 전차·대전차포 `KINDS`, 날씨 `weather`, 여러 번·양편의 공습 `air`, 테스트 `tests/unit/war-arms.js`) / 2026-11-02 (전략 밸런스 측정 도구 `scripts/war-campaign.js`, 시기를 다시 계획하는 `canRetrySeason`·`retrySeason`, 끝난 전투의 `lost`(`WarBattle.lost`), 전투의 `par`, 화면의 `ui.medal`·`ui.merits`) / 2026-10-19 (규칙 11: 역사가 진 시기 전투의 `reward.wonBy`, 적 역할 `hunt`, 부대 `flank`, 한 수 `order`·`brace`, 옛 규칙에 없는 전투의 명령은 재생에서 건너뜀) / 2026-10-18 (전투 밸런스 측정 도구 / 규칙 9: 비례 전진과 위치 압력 / 규칙 8: 위협의 `traits`·`as`, 조건 `alloc`) / 2026-10-17 (규칙 7: 규칙 세대마다의 달력(시기의 `when`), 한 시기의 사건 목록과 사건의 `when`, 지키는 전투 `outlast`) / 2026-10-16 (규칙 6: 전투로 여는 `cap`과 그 보상, 조건 있는 전투·카드, 적 역할 `push`) / 2026-10-15 (「붉은 전선」에서 공통 엔진을 떼어 냄)

「붉은 전선 1918–1920」의 규칙·전투·화면을 시나리오와 떼어 놓은 공통 엔진이다. 다른 시대의 전쟁은 **시나리오 파일 하나**(+ 지도의 세력 범위 문서, 라우트 한 줄)로 더한다. 편집 GUI는 없다. 이 문서는 시나리오를 쓰는 사람(미래의 Claude)을 위한 레퍼런스다. 「붉은 전선」 고유의 설계·밸런스는 [civil-war-game.md](civil-war-game.md).

수치와 동작의 최종 기준은 코드다. 첫 시나리오 [scenarios/civil-war.js](../public/js/war/scenarios/civil-war.js)가 모든 필드를 실제로 쓰는 예이고, [tests/fixtures/war-mini.js](../tests/fixtures/war-mini.js)가 이름을 모두 바꾼 최소 예다.

## 1. 모듈

| 파일 | 책임 |
| --- | --- |
| [war/engine.js](../public/js/war/engine.js) | 전략 엔진. `WarEngine.create(scenario)` → 게임 API(`start`, `act`, `forecast`, `restore`…). 결정적, DOM 없음, 저장은 결정 로그 |
| [war/battle.js](../public/js/war/battle.js) | 칸 전투 엔진 `WarBattle`. 진영·지형·지역 통제·포위·포격 마모·우회·예비대·습격·한 수·투항. `FEATS`·`ROLES`·`KINDS` 레지스트리 |
| [war/cond.js](../public/js/war/cond.js) | 조건 언어 `WarCond.holds(s, cond, ctx)` (3절) |
| [war/art.js](../public/js/war/art.js) | 그린 초상·세력 방패 `WarArt.create(scenario)`. 표지 그림 `SIGNS` |
| [war/scenarios/*.js](../public/js/war/scenarios) | 시나리오. 브라우저에서는 `window.WarScenarios[id]`에 스스로 등록, Node에서는 `module.exports` |
| [war/ui/game.js](../public/js/war/ui/game.js) · `war/ui/screen/*.js` | 화면 전체(상태를 쥔 컨트롤러, 주제별 파일). `#cwPlay[data-scenario]`가 고른 시나리오를 띄운다 |
| [war/ui/ground.js](../public/js/war/ui/ground.js) | 전투판의 땅을 칸마다가 아니라 한 장의 지도로 그린다(2026-11-15, 사용자 검토를 여러 번 거침). 바닥은 계절의 색(전투의 `ground`: `summer`·`spring`·`autumn`·`steppe`, 눈 칸이 있는 판은 겨울) 위에 이어 붙는 풀밭·눈 텍스처(`public/images/war/turf-v1.webp`·`snow-v1.webp`, `python3 -P scripts/war-ground-textures.py`로 만든다). 그 위에 물은 이어진 띠와 강기슭, 여울은 모래톱과 잔물결, 숲은 크기가 다른 전나무 무리, 시가는 전나무처럼 옆에서 본 모습으로 두 줄의 여러 층 건물(창문 줄, 박공·평지붕, 벽 색 셋), 폐허(`ruins`)는 윗부분이 부서지고 창이 빠진 같은 건물, 마을은 박공지붕 오두막 서넛, 고지는 등고선과 비탈의 빗금(남·동쪽은 그늘), 참호는 흙둑·도랑·철조망과 칸 둘레의 톱니 흙벽(부대가 서도 보임), 운하는 돌 둑 사이의 곧은 물길, 다리는 강을 가로지르는 널판, 격자는 모서리의 작은 십자. `WarGround.paint(rows, cols, at)`. 땅의 `cls`가 모습을 고르고(새 모습 `marsh` 늪, `canal` 운하, `ruins` 폐허), 칸 자체는 그 위의 투명한 누름 칸이다. 범례 견본 색은 `war.css`의 `.cw-terrain-key .k-*` |
| [war/ui/dom.js](../public/js/war/ui/dom.js), [glyphs.js](../public/js/war/ui/glyphs.js), [rail.js](../public/js/war/ui/rail.js), [basemap.js](../public/js/war/ui/basemap.js) | 상태 없는 화면 부품: 요소·조사(`josa`), 별·열차·지형·병종 그림, 철도망 경로, 바탕 지도 비트맵 |
| [data/war/](../data/war/) · [services/war-text.js](../services/war-text.js) | 게임 화면과 시나리오의 글(`text.json`, `scenarios/<id>.json`). 배포 없이 고친다. 아래 「화면 문구」 |
| [war/ui/sound.js](../public/js/war/ui/sound.js) | 효과음 `WarSound.create(ui.sounds)`. 시나리오가 `ui.sounds`를 두지 않으면 소리도 단추도 없다. 아래 「효과음」 |
| [war/ui/report.js](../public/js/war/ui/report.js), [routes/war-plays.js](../routes/war-plays.js), [services/war-plays.js](../services/war-plays.js) | 플레이 로그 수집(6절) |
| [war.css](../public/css/war.css) | 화면. 클래스 접두어는 `cw-` 그대로 |
| [services/war-map.js](../services/war-map.js) | 서버 지도. `SCENARIOS` 등록표가 곧 공개 시나리오 목록이다. `warMap(id)` |
| [views/public/war/play.ejs](../views/public/war/play.ejs), [scripts.ejs](../views/public/war/scripts.ejs) | 플레이 골격, 스크립트 순서(시나리오 → cond → battle → engine → art → ui/*) |
| [tests/lib/war-scenario-check.js](../tests/lib/war-scenario-check.js) | 시나리오 검사 `checkScenario(D)` → 문제 목록 |
| [tests/unit/war-scenarios.js](../tests/unit/war-scenarios.js) | 모든 공개 시나리오 검사 + 최소 시나리오를 끝까지 둔다 |
| [tests/unit/war-golden.js](../tests/unit/war-golden.js), [war-golden-gpw.js](../tests/unit/war-golden-gpw.js), [tests/lib/war-golden.js](../tests/lib/war-golden.js) | 두 게임의 골든 마스터와 그 공통 부분(7절) |
| [tests/unit/war-cond.js](../tests/unit/war-cond.js) | 조건 언어의 모든 키와 비교 연산 |
| [tests/unit/war-arms.js](../tests/unit/war-arms.js), [war-supply.js](../tests/unit/war-supply.js) | 전투의 병종 상성·돌파·날씨·공습, 보급·포위·증원·출격·여러 거점·새 한 수를 작은 판으로 |

### 화면 스크립트의 구성 (`war/ui/game.js`와 `war/ui/screen/*.js`)

2026-12-05 소유자 지시로 5,537줄이던 `game.js`를 주제별로 나눴다. 한 화면을 주제로 자른 것이지 독립 모듈이 아니다.

| 파일 | 무엇 |
| --- | --- |
| `ui/game.js` | 상태, 도우미, 시작·저장, 첫 판 안내, 현황, 장면·대사, 작전 |
| `ui/screen/map.js` | 전략 지도: 전선, 경로, 적 표지, 작전 확대 |
| `ui/screen/fronts.js` | 계획 중인 전선: 힘, 동원, 정치위원, 자리 |
| `ui/screen/cards.js` | 카드와 결정(돌발 사건·갈림길), 휴대폰의 카드 묶음, 탭 |
| `ui/screen/command.js` | 지휘 줄(예상·훈장·남은 일)과 시기 결산 |
| `ui/screen/battle-marks.js` | 전투의 대사와 판 위 표시: 부대 말, 표지, 보급, 되돌려 보기 |
| `ui/screen/battle-board.js` | 전투판과 그 틀 |
| `ui/screen/battle-panels.js` | 판 둘레: 도움말, 탭, 막대와 카드, 판정, 하늘, 부대·한 수 카드 |
| `ui/screen/battle-turn.js` | 전투의 턴: 사건 기록, 명령, 턴과 전투의 끝 |
| `ui/screen/outcome.js` | 전쟁의 결말, 화면의 키 입력과 시작 |

- **공유.** 부분들은 객체 하나(`ui`, `window.WarScreen`)를 같이 쓴다. 둘 이상의 부분이 읽거나 쓰는 상태는 거기에 있다(`ui.s` 게임, `ui.selected` 손에 든 부대, `ui.replay` …). 한 부분만 쓰는 상태는 그 파일의 `let`이다.
- **주고받기.** 각 파일 머리의 `const { … } = ui;`가 앞 파일에서 받는 것, `Object.assign(ui, { … })`와 `ui.x = x;`가 다른 파일에 주는 것이다. 뒤 파일의 함수는 `ui.이름(…)`으로 부른다(불릴 때는 이미 실려 있다). 파일이 실릴 때 바로 실행되는 코드에서 뒤 파일의 것을 쓰면 안 된다.
- **순서.** `views/public/war/scripts.ejs`에 적힌 순서대로 실린다. 새 파일은 거기에 넣는다(`tests/unit/war-text.js`가 폴더의 파일이 모두 실리는지 본다).
- 다른 이름 없는 변수를 쓰면 `npm run lint`의 `no-undef`가 잡는다. 나눌 때 화면 108개의 글이 전과 같은지 한 번 견주었다.

### 화면 문구 (`data/war/text.json`)

2026-12-05 소유자: 「게임 스크립트에 문구를 박지 말고 데이터로 따로 빼」(문구 하나 고칠 때마다 배포하던 것을 없애려고), 이어서 「시나리오 글도 빼」. `war/ui/game.js`와 `war/scenarios/*.js`에는 한국어 글이 없다(조사만 예외). 스크립트는 키로 글을 부르고, 글은 `data/war/` 아래 `{ 키: 글 }` 파일에 있다.

| 파일 | 무엇 | 부르는 곳 |
| --- | --- | --- |
| `data/war/text.json` | 화면의 말(단추·현황·규칙 설명·알림, 829개) | `war/ui/game.js`의 `txt('키', 값…)` |
| `data/war/scenarios/civil-war.json` | 「붉은 전선」의 글(시기·대사·카드·전투·부대 이름, 2,279개) | `war/scenarios/civil-war.js`의 `tx('키', 값…)` |
| `data/war/scenarios/great-patriotic-war.json` | 「조국 전선」의 글(3,243개) | `war/scenarios/great-patriotic-war.js`의 `tx(…)` |
| `data/war/pages.json` | 페이지 틀의 글(게임 목록, 첫 화면, 전투 고르기, 도움말·게임 규칙, 페이지 소개) | `views/public/war/page.ejs`와 그 조각의 `W('이름', 값…)`(게임마다 `<게임>:이름`), `games.ejs`·`war/play.ejs` 등의 `wt('키', 값…)` |

- **고치는 법.** 파일의 글을 고치면 끝이다. 운영 컨테이너는 `data/`를 호스트 작업 폴더에서 바로 읽으므로 저장하는 순간 운영에 나간다(미리보기도 같은 파일을 읽는다: 글은 미리보기로 먼저 볼 수 없다). 배포·재시작은 필요 없고, 고친 뒤 커밋·푸시만 한다. JSON이 깨지면 서버는 마지막으로 읽힌 글을 그대로 내보내고 로그에 적는다(`[war text]`).
- **글의 꼴.** `{0}`·`{1}`…이 스크립트가 넣는 값의 자리다. `{0:name을}`처럼 쌍점 뒤는 편집자를 위한 메모(무슨 값인지, 조사가 붙었는지)로 화면에 나오지 않는다. 자리의 순서는 바꿔도 되지만 스크립트가 주지 않는 번호는 쓸 수 없다. 중괄호 글자는 `{{`·`}}`. 조사(`josa(이름, '을', '를')`)와 수치 계산은 스크립트에 남아 있어, 조사를 바꾸거나 새 값을 넣으려면 코드도 고쳐야 한다(그때는 배포).
- **키.** 옮길 때 기계가 붙였다. 화면의 말은 `함수이름.순번`(`turnedLine.1`, `status.36`)이라 뜻이 없으니 글로 찾는다. 시나리오는 자리의 경로다: `turns.kolchak.choice.options.front.label`, `perekop.units.r6g.name`, `kuban.title`, `cards.requisition.text`(목록 안의 것은 그 `id`, 전투의 대사는 나오는 때 `when`(`orel.voices.feat_deep-raid.text`, `warsaw.voices.start.text#2`), 둘 다 없으면 순번; 지형 기호는 낱말로(`.` dot, `~` wave, `#` hash, `=` bar); 같은 이름이 겹치면 `#2`. 2026-12-05 나중에 더한 전투의 글도 자리 이름으로 고쳤다). 새 글은 스크립트에 `tx('경로', …)`를 쓰고 같은 키를 파일에 넣는다.
- **시나리오 스크립트는 목록뿐이다.** 2026-12-05 소유자: 「원래 목록에 처음부터 최종 모습을 적어놓는 방식으로 고쳐라」. 판을 올릴 때마다 파일 끝에 덧붙이던 고침(`Object.assign(battles.berlin, …)`, `turns.find(…).battle = …`, 인물의 한 수·적장·에이스를 덧씌우던 표와 반복문)을 모두 원래 목록 자리에 적었다. 전투·부대·지도는 그 전투의 목록 한 자리만 보면 실제 모습이다. 새 판도 목록을 직접 고친다(끝에 덧붙이지 않는다). 여러 전투가 같이 쓰는 값만 상수로 둔다(`SIDES`, `DRIVE`, `OFFICERS` 등).
- **글만 바꾼다.** 부대·전투·카드를 더하거나 빼는 일, 수치, 지도는 여전히 시나리오 스크립트의 일이고 판(edition)·골든 마스터·배포를 거친다. 글 파일에는 규칙이 없다(골든 마스터에는 한국어가 없다). 다만 글이 조회에 쓰이는 곳이 몇 있다: 화면이 용어집에서 `ride.2`·`raid.2`의 글(「돌파」)과 같은 이름을 찾고, 부대 이름에서 병과를 읽으며(`battle.js`의 「제○○사단」), 날짜 글에서 연·월을 읽는다(「1920년 11월 7–12일」). 이런 글은 꼴을 지켜 고친다.
- **서로 물린 글.** `text.json`의 `g.1`은 `foeMarker.anchor`(「. 카드로」)를 품고 있어야 하고, `ORDER_WORDS.4`는 `undo.strip`(「결정적 」)으로 시작해야 한다.
- **내보내기.** `services/war-text.js`가 파일의 수정 시각이 바뀌면 다시 읽는다. 페이지는 `/games/war-text.js?v=<해시>`(화면의 말)와 `/games/war-text/<id>.js?v=<해시>`(시나리오의 글, 시나리오 스크립트보다 먼저)로 부른다(`views/public/war/scripts.ejs`; 해시가 맞으면 영구 캐시). 서버가 쓰는 시나리오(페이지 제목·소개·전투 목록·공산링고의 게임 카드)도 글이 바뀌면 다시 짓는다(`services/war-map.js`의 `SCENARIOS`, `war-promos.js`의 색인). 게임 페이지는 캐시하지 않으므로 다음 방문부터 새 글이다.
- **서버에서 시나리오를 읽을 때.** `require('public/js/war/scenarios/<id>.js')`가 그 자리에서 글 파일을 읽어 짓는다(테스트·밸런스 도구 그대로). 얼린 판은 제 폴더의 `<id>.text.json`을 먼저 읽는다.
- **옛 판.** `scripts/war-freeze.js`가 그 리비전의 글을 같이 얼린다: `public/js/war-frozen/<tag>/text.js`, `scenarios/<id>.text.json`(서버)·`text/<id>.js`(페이지), 얼린 시나리오 스크립트의 글 모듈 경로(한 단계 더 깊다), 그리고 페이지가 그것을 부르게 고친다. 얼린 판의 글은 그 뒤 바뀌지 않는다. 2026-12-05 전에 얼린 판은 글이 스크립트 안에 있다.
- **인물 이름은 인물 사전에서(2026-12-12).** 소유자: 「공산링고 인물 사전에 있는 인물들은 그 인물 id로 링크를 걸어두고 이름도 그 표준 표기를 따르는 게 좋을 것 같아, 그럼 나중에 영어 번역할 때도 그냥 인물 사전상의 영어 표기를 바로 쓸 수 있잖아」. 사전에 카드가 있는 인물은 시나리오 글 파일에 이름을 적지 않는다. 시나리오 스크립트는 `who('id')`(= `[nameOf('id'), 'id']`)·링크 `[nameOf('id'), P('id')]`로 부르고, 이름은 `services/war-people.js`가 사전의 짧은 이름(`names.short`: 부칭·구별어 없음, 「레프 트로츠키」)으로 내준다. 페이지는 시나리오 글 다음, 시나리오 스크립트 앞에 `/games/war-names/<id>.js?v=<해시>`(`window.WarPeopleNames[<id>]`)를 싣는다. 이 경로는 얼린 판 밖에 있어 옛 판도 오늘의 표기를 받는다. 사전 표기를 고치면 5분 안에 게임에도 바뀐다(배포 없음). 서버가 시나리오를 지을 때는 이름이 없어 `⟨id⟩`로 선다: 골든 마스터는 이것도 글로 보고 해시에서 빼고(`tests/lib/war-golden.js`), 페이지 틀은 `war.names`(라우트가 사전에서 받음)를 쓴다(초상 출처 목록). 카드가 없는 인물만 예전처럼 `[tx('키'), 'id']`로 글 파일에 이름을 둔다. 문장 속에서 성만 부르는 곳(「밀레르의 병사들」)은 글이라 글 파일에 남으니, 사전 표기가 바뀌면 함께 고친다. 영어 화면을 만들 때는 같은 경로가 사전의 영어 이름을 내면 된다.
- **검사.** `tests/unit/war-text.js`: 스크립트가 부르는 키가 모두 있고 글이 스크립트가 주지 않는 값을 요구하지 않는지, 세 스크립트와 페이지 틀에 한국어 문자열이 남지 않았는지(`josa`·`listLead`에 넘기는 조사만 예외), 쓰이지 않는 키가 없는지. 옮길 때는 시나리오 객체가 옮기기 전과 값 하나까지 같은지(문자열 5,120·7,302개), 두 게임의 화면 108개가 글자 하나까지 같은지 견주었다.
- **페이지 틀의 글.** 서버가 페이지를 그릴 때 넣는다(`res.locals.wt`, `services/war-text.js`의 `pageText`). 글은 틀에 있던 HTML 그대로라 `<b>`·`<br>`·`<a href>`가 들어 있고(태그를 깨뜨리면 그대로 화면에 나간다), `{0}` 자리에 들어가는 값만 이스케이프된다. 얼린 판은 제 뷰 폴더의 `pages.json`을 쓴다.
- **두 게임의 페이지는 틀 하나다**(`views/public/war/page.ejs`; `civil-war.ejs`·`great-patriotic-war.ejs`는 그것을 부르는 한 줄). 게임의 글은 `civil-war:cwSetup.h2`, `great-patriotic-war:help-front.li#3`처럼 `<게임>:자리.태그`이고 틀은 `W('cwSetup.h2')`로 부른다. 한 게임에만 있는 글은 있을 때만 나온다(`W.has`: 첫 화면의 큰 제목 `cwSetup.h2`, 표지 그림의 `cover.alt`·`cover.small`, 평가의 별 `help-score.li`; 없으면 시나리오의 값). 개수가 다른 목록은 `이름`, `이름#2`, `이름#3`… 있는 만큼 나온다(`W.each`: 전투 규칙 `help-battle.li`): 줄을 더하려면 다음 번호의 글을 넣으면 된다. 모양이 다른 「지지와 결속」 절만 게임별 조각이다(`war/help-state-<게임>.ejs`). 게임 목록(`games.ejs`)의 글은 `games.…`, 목록의 스크립트(`games.js`)가 쓰는 줄은 `games.js.…`(페이지가 건네준다).
- **다음 화면 그림 미리 받기**(2026-12-13): 화면을 그릴 때마다 `game.js` `warmAhead()`가 이번 시기 장면, 이번 시기 전투 장면, 다음 시기 장면(마지막 시기면 에필로그)의 그림을 `figure()`와 같은 `srcset`·`sizes`로 미리 받는다. 글을 빨리 넘겨도 그림이 이미 와 있게 하려는 것이다.
- **이름을 바꿀 때.** 글 파일은 저장 즉시 운영인데 스크립트·틀은 배포돼야 바뀐다. 이름(키)을 바꾸면 운영의 옛 코드가 옛 이름을 찾으므로, 배포 전까지 옛 이름을 파일에 같이 두고 `tests/fixtures/war-text-retiring.json`에 적는다. 배포 뒤 옛 이름을 지우고 그 목록을 비운다. 새 이름이 다른 글의 옛 이름과 겹치면 안 된다.
- **글을 채우는 함수는 하나다**(`public/js/war/words.js`의 `WarWords.of(글)`): 화면 스크립트, 시나리오, 서버의 페이지 틀, 게임 목록 스크립트가 같이 쓴다. 전투 날짜 글에서 날을 읽는 것도 하나다(`services/war-promos.js`의 `dayOf`; 틀에는 `warDay`).
- **범위 밖.** 사이트 공통 틀(머리·바닥·`games-crumb`)과 파업 게임·노노그램 페이지의 글은 코드에 있다.

### 영어 화면 (`data/war/en/`, 2026-12-20)

소유자: 「코드 준비만 하자」. 번역은 아직 없고, 영어 글 파일을 채우면 배포 없이 영어 화면이 서게 해 두었다. 번역은 전쟁 게임 TO-DO가 정리된 뒤에 한다(한국어 글이 아직 움직인다).

| 파일 | 무엇 |
| --- | --- |
| `data/war/en/text.json` | 화면의 말 |
| `data/war/en/pages.json` | 페이지 틀의 글 |
| `data/war/en/scenarios/<id>.json` | 시나리오의 글 |
| `data/war/en/public.json` | 영어로 공개한 게임 목록 `["civil-war"]` |

- **꼴.** 한국어 파일과 같은 `{ 키: 글 }`이고 키도 같다. 영어 파일에 없는 키는 한국어 글이 나온다(`services/war-text.js`가 한국어 위에 영어를 덮는다). `{0}` 자리는 한국어 글이 받는 번호만 쓸 수 있다. 얼마나 옮겼는지는 `node scripts/war-text-coverage.js [--missing]`.
- **공개.** 한 게임의 세 파일(`text.json`, `pages.json`, `scenarios/<id>.json`)이 모두 있고 `public.json`에 그 게임 id가 있으면 영어로 공개된다(`englishOffered`). 미리보기(`DEV_MODE=1`)는 세 파일만 있으면 보인다: 옮기는 동안 미리보기에서 보고, 다 되면 `public.json`에 적는다. 파일은 저장 즉시 운영이라 `public.json`에서 빼면 바로 내려간다.
- **주소.** 공개된 게임만 `/en/games/<id>/`와 `/en/games/<id>/battle/<전투>/`가 선다(`config/menu-languages.js` `isKoreanOnlyPath`의 예외). 게임 목록 `/en/games/`는 영어로 공개된 게임이 하나라도 있으면 서고, 그 게임들만 영어 글(`pages.json`의 `games.…`)로 보인다. 그때 영어 화면의 사이트 메뉴·첫 화면·바닥에도 게임 입구가 나온다(`menuShownInEnglish`). 공개되지 않은 게임, 파업 게임, 노노그램은 전처럼 `/en/…`가 한국어 주소로 돌아간다. 접두어 없는 주소는 늘 한국어다(브라우저 언어로 짐작하지 않는다). 언어 쿠키가 영어인 방문자는 사이트의 다른 페이지처럼 `/en/`로 옮겨진다.
- **글의 스크립트.** 주소에 언어가 없다. `/games/war-text.js?v=<해시>`·`/games/war-text/<id>.js?v=<해시>`·`/games/war-names/<id>.js?v=<해시>`는 해시가 영어판의 것이면 영어 글을 낸다(`routes/redirects.js` `wordsAsked`). 그래서 `scripts.ejs`와 `war-freeze.js`는 그대로다. 페이지 틀은 그 언어의 `warText`·`wt`·`warNamesVersion`을 받는다(`warLocals`).
- **서버의 시나리오.** `services/war-map.js` `scenarioIn(id, lang)`이 영어 글로 지은 시나리오를 따로 둔다(`SCENARIOS[id]`는 늘 한국어). 지도의 시기 이름(`presentEventControl`), 페이지 제목·소개, 전투 목록, 공산링고의 게임 카드(`war-promos.js`)가 그것을 쓴다. 영어 공산링고 페이지에는 영어로 공개된 게임의 카드만 나온다. 카드와 게임 머리 줄의 말은 `config/strings.js` `warPromo`.
- **공유 그림.** `python3 scripts/war-og-images.py --en [게임]`이 영어 글로 `og-game.en.jpg`·`og-<전투>.en.jpg`를 그린다(공개 전에도 그려진다, 커밋한다). 영어 페이지는 그 파일이 있으면 그것을, 없으면 한국어 그림을 쓴다(`war-promos.js` `ogImage`). 제목의 긴 낱말이 잘리지 않게 글자를 줄인다. 표지 그림은 당대 포스터·사진이라 따로 만들 것이 없다. 몇 장 그렸는지는 `war-text-coverage.js`가 같이 알려 준다.
- **인물 이름.** `services/war-people.js`가 사전의 영어 짧은 이름을 낸다(2026-12-12 결정대로).
- **화면 스크립트의 문법**(`war/ui/dom.js`, 페이지의 `<html lang>`으로 가른다): 영어에서 `josa(이름, …)`는 이름만 돌려주고, 글이 제 문법을 지닌다. 낱말 순서가 다른 곳은 `listLead`(「A와 B와 」 / "A, B and "), `objectThen`(「도시를 되찾았다」 / "retook the city"), `ownerless`(「트로츠키의 열차」 → 열차 / "Trotsky's Train" → Train)가 맡는다.
- **글의 꼴을 읽는 곳**(영어 글도 이 꼴을 지킨다):
  - 날짜: `war/words.js` `dateOf`가 두 언어를 읽는다. 영어는 "25 February – 2 March 1920", "February 25 – March 2, 1920", "late August 1919", "September–December 1918". 달 이름은 영어로 쓰고(줄임 가능), early·mid·late는 5·15·28일로 친다. 전투 목록의 순서와 달력의 달 표시가 여기에 기댄다. 달력의 달은 영어에서 세 글자 이름("Jun")이 `renderHud.2`의 `{0}`으로 간다.
  - 부대 이름: 숫자뿐인 꼬리표는 이름에서 병과를 읽는다(`battle.js` `tagOf`). 영어는 "106th Infantry Division" → 「106 Inf」.
  - 용어 「돌파」: 화면이 `ride.2`·`raid.2`의 글과 같은 용어를 용어집에서 찾는다. 영어 용어집의 그 항목 이름은 `text.json`의 `ride.2`와 같아야 한다.
  - 지도의 도시 이름 자리(`map.labelAt`)는 그 도시 글의 키로 적혀 있어 언어와 무관하다.
- **검사.** `tests/unit/war-text.js`: 영어 파일은 한국어 파일에 있는 키만 갖고, 한국어 글이 받지 않는 값을 요구하지 않는다. 임시 폴더(`WAR_TEXT_DIR`)에 영어 글을 놓고 공개·덮어쓰기·주소 판정을 본다.
- **남은 것.**
  - 번역은 2026-12-23에 끝났다(두 게임, `data/war/en/`의 네 파일; 화면에 안 나오는 전투의 `brief.1` 20칸만 뺐다). 두 게임 모두 영어로 공개했다(2026-12-23, `public.json`). 영어 공유 그림 23장도 그렸다. 용어집·지시서·묶음별 보고서는 `scripts/content/war-en-20261222/`(`GLOSSARY.md`, `BRIEF.md`, `report-*.md`). 한국어 글을 고치면 같은 키의 영어도 고친다.
  - 영어의 단수와 수 조립은 `war/ui/dom.js`가 맡는다(2026-12-23): `counted`가 화면 말(`txt`)의 "1 divisions"·"+1 cities"를 단수로 읽고, `tally`가 방면 버튼의 「사단3」을 "3 divisions"로 쓴다. 방면의 도시 줄은 영어에서 이름을 꺾지 않고 하나 걸러 한 줄 낮춘다(`war.css`).
  - 다른 글 앞뒤에 이어 붙는 짧은 글(머리말·꼬리말)은 영어 글이 제 빈칸을 지닌다(" card", " turns", " any one"): 한국어 글과 앞뒤 빈칸이 달라도 된다. 목록은 `dom.js` `joined`가 "A, B and C"로 잇는다. 목록은 `report-text.md`의 「코드가 순서를 정해 어색한 칸」. 긴 도시 이름·꼬리표가 좁은 칸에서 꺾이는 곳도 남았다.
  - 영어 화면 CSS(`war.css` 끝의 `:lang(en)`): 대사 따옴표, 탭 글자, 시나리오가 소문자로 주는 낱말이 칸 이름 머리에 올 때의 대문자.
  - 얼린 판의 영어(2026-12-23): `war-freeze.js`가 그 리비전에 영어 글 세 파일이 다 있는 게임은 영어도 얼린다(한국어 위에 영어를 덮은 `text.en.js`·`text/<id>.en.js`·`scenarios/<id>.text.en.json`·`pages.en.json`·`<id>.en.locals.json`). `frozenPage(id, tag, now, lang)`이 영어 방문자에게 영어로 그리고(`warEn`), 관문은 `/en/` 주소를 지키며 제 안내 두 줄을 영어로도 말한다. 그 전에 얼린 판은 한국어뿐이다. 시험 얼리기(HEAD, 하루)로 두 게임의 영어·한국어 얼린 페이지를 확인하고 지웠다.
  - 영어 공유 그림은 번역 뒤에 그린다(위 「공유 그림」).
  - 플레이 기록에 언어가 없다.

### 전투 시작 화면 (2026-12-20)

장면이 있는 전투(`def.scene`)는 첫 명령 전에 시작 화면을 한 번 보인다(`screen/battle-panels.js` `battleScene`): 날짜·제목, 사진, 승리 조건 한 줄(`def.start`), 상황 한 문단(`brief[0]`), 양쪽 병력 줄(`forceRow`: 병종 그림마다 「×n」), 증언, 시작 버튼.

- 소유자 결정: 시작 화면에는 지나치게 구체적인 플레이 가이드와 판의 세부를 넣지 않는다. 그래서 `def.start`(`<전투>.start`)는 어떻게 이기는지와 턴 수(다른 승리·패배 조건이 있으면 그것까지)만 적고, `brief[0]`에는 「판 오른쪽」「점선 테두리」「방어 +3」「이동 2」 같은 판 이야기와 보상 숫자를 쓰지 않는다. 그런 것은 판의 「임무」(`def.mission`)와 그 머리의 `def.summary`에 둔다.
- `brief[1]`(이기고 지는 조건과 보상)은 장면이 있는 전투에서는 이제 화면에 나오지 않는다. 장면이 없는 전투(심비르스크·오룔)는 `brief[0]`을 판의 「임무」에서 보인다.

### 전략 지도의 지형 (2026-12-20)

바탕 지도에 지형을 옅게 그린다(`services/war-terrain.js` `terrainSvg`, `services/war-map.js`가 땅 위·역사 세력 범위와 물 아래에 넣고 땅 모양으로 자른다). 숲 지대(남쪽 경계선 북쪽)는 옅은 녹색 바탕에 드문드문 나무, 큰 산맥(우랄·캅카스·카르파티아·크림·알프스 동쪽·발칸·디나르·스칸디나비아)은 작은 봉우리 줄, 프리퍄티 늪은 물풀 무늬다.

- 좌표는 손으로 잡은 것이다([위도, 경도], 지도 축척에 맞는 대강의 지리). 규칙은 지형을 읽지 않는다. 그림일 뿐이다.
- 모양마다 색을 속성으로 지닌다(CSS 없음): 얼려 둔 옛 판은 자기 스타일시트를 쓰므로, 클래스로 칠하면 옛 판에서 검게 나온다.
- 무늬 흩뿌림은 고정된 셈이라 그릴 때마다 같다.

### 전략 지도의 글자 자리 (2026-12-20)

지도의 글자는 서로 겹치지 않게 자리를 잡는다(`screen/map.js` `settleWords`, 글자 폭은 `textWidth`로 셈해 화면에 그리기 전에 정한다).

1. 싸우는 방면의 도시 이름과 수도, 지도 밖 화살표 이름은 시나리오가 준 자리(`labelAt`) 그대로다.
2. 싸우지 않는 방면의 도시 이름과 마을 이름은 겹치면 점의 다른 쪽(왼쪽·아래·위)으로 옮긴다. 빈 쪽이 없으면 그대로 둔다.
3. 방면 이름(큰 붉은 글자)은 선의 위·아래와 앞뒤 20곳(가파른 방면은 양옆 10곳) 가운데 다른 글자에 가장 덜 걸리는 자리를 고른다. 적 표식도 방면 이름을 피한다.
4. 철도·지역·강 이름은 도시·이름·방면 이름에 걸리면 조금 옮기고, 자리가 없으면 그리지 않는다. 적 표식이나 병력 아이콘에 깔린 것도 그리지 않는다.

도시·마을 이름은 모든 선 위에 그린다(뒤에 그리는 방면의 철도가 앞 방면의 이름을 가로질렀다). 그래서 고르지 않은 방면의 도시 이름은 반투명이 아니라 회색으로 물러난다(반투명이면 밑의 선이 비친다).

### 한눈에 읽히는 화면 (2026-12-21)

소유자가 제안 일곱을 모두 받아 고쳤다. 엔진과 판은 그대로이고 화면만 바뀌었다. 전투 대사를 판 밖 띠로 옮긴 것은 같은 날 되돌렸다(소유자: 대사는 말하는 부대의 자리에 떠야 한다).

- **힘 막대.** 우리 힘이 이미 받아 낸 적의 칸은 흐리게(`.cw-unit-mark.is-met`), 남은 칸이 뚫고 오는 몫이다. 「다음 시기 적의 힘 ±n」 꼬리표는 막대 끝이 아니라 아래 줄(`cw-stake-head`)에 둔다(휴대폰에서 줄 밖으로 밀렸다).
- **방면 단추와 자리 단추.** 휴대폰의 방면 단추는 꺾이지 않는 한 줄이고 단추마다도 한 줄이다(소유자: 두 줄 금지). 그래서 휴대폰에서는 적의 방패를 빼고, 방면이 넷이면 글자를 줄인다(`data-n`). 쓸 수 없는 자리 단추는 점선·취소선 대신 얇은 실선에 흐린 글자.
- **휴대폰의 장면 머리.** 시기 이름과 날짜를 한 줄에, 달력은 달 이름 없이. 세 막대는 남긴다(첫 판 안내가 가리킨다).
- **넓은 화면.** 작전: 지도는 붙박이로 두고 방면 칸 아래에 조언자 카드가 온다(`.cw-campaign[data-tab="ops"]`가 격자, `.cw-board`는 `display: contents`). 지도 범례는 어느 화면에서나 접힌 채 시작한다. 전투: 판의 폭을 화면 높이에서 정하고(`--cw-board-ar`를 `.cw-battle-layout`에도 준다) 옆 칸이 나머지를 쓴다.
- **색.** 「읽기로」 링크는 종이색 바탕에 진한 테두리다.

### 판과 지도의 그림 정돈 (2026-12-31)

- **들판·눈·물(소유자: 「들판 타일 이미지가 너무 허접」, 시안 셋 중 「다」).** 바닥 결은 이미지 모델(프록시의 `gemini-3.1-flash-image`, 호출에 `x-llm-caller` 헤더)로 만든 그림에서 밝고 어두운 결만 뽑아 중립 잉크로 얹는다(`scripts/war-art/gen.py`로 생성, `overlay.py`로 변환: `turf-v3.webp`·`snow-v2.webp`·`water-v1.webp`). 계절 색과 어두운 테마가 그대로 비친다. 한 장이 열 칸을 덮고 한 칸에 77px다(전에는 여덟 칸·48px라 휴대폰에서 뭉개졌다). 물은 `ground.js`가 물 영역에 `#cwWaterTex` 무늬를 한 겹 더 칠하고, 물가 안쪽에 옅은 얕은 물 띠(`cw-g-shallow`)를 둔다. 손으로 만든 v1·v2(`scripts/war-ground-textures.py`)는 쓰지 않는다.
- **사물(소유자: 「참호와 마을, 고층건물 같은 이미지가 엄청 허접… 전체적으로 다 이미지 생성물로 교체」).** 마을·도시·폐허·공장·성채·나루·숲은 칸마다 그림 한 장(`public/images/war/terrain-front/<look>-<n>.webp`, 256px, 투명 배경)을 칸 아랫변에 세우고 아래 칸이 위 칸을 덮는다. 그림은 정면에서 본 모습이다: 처음에는 비스듬히 내려다본 그림이었는데 소유자가 「각도가 애초에 다르잖아」, 숲은 「정면 바라보는 각도로」라 했다. 참호와 성벽은 위에서 본 한 토막(`terrain/trench-1.webp`·`wall-1.webp`)을 칸마다 놓고 줄이 세로로 달리면 90도 돌린다(양 끝이 맞물리게 만든 그림). 어느 그림을 쓸지는 칸의 자리로 정해져 판은 늘 같은 모습이다(`ground.js`의 `ART`: 그림 수와 캐시용 판 번호 `v`). 그림은 `scripts/war-art/sprites.py`가 만든다(`--front`가 정면 그림): 자홍 바탕에 사물 하나를 그리게 하고 자홍을 빼낸다. 새 그림을 더하면 `FRONT_SUBJECTS`에 적고 `ART`의 수를 올린다. 고유한 건물은 시나리오 지형에 `pic`을 적어 제 그림을 쓴다(파블로프의 집 `pavlov`, 제국의회 `reichstag`, 부다 성 `buda`: 셋 다 `kremlin` 모양이라 카잔 성채 그림이 나왔었다). 스탈린그라드의 「강가」는 나루가 아닌 맨 강기슭이라 `pic: 'bank'`(모래 기슭 두 장)을 쓴다: `docks` 모양이라 칸마다 창고가 섰었다. 다리·부교·끊긴 다리·나룻배·골짜기·진창·늪도 위에서 본 그림이고(`terrain/`, `ground.js`의 `SPANS`), 고지와 언덕은 이어진 칸 전체가 한 덩어리 대지다(`ground.js`: 남쪽으로 흙 절벽 면 `cliff-v1.webp`, 그 위에 판의 바닥을 조금 들어 다시 깔고 옅고 밝은 색을 입히며(밀짚색은 베를린에서 모랫길처럼 보였다; 눈 판은 푸른 회색) 가장자리에 흙 둑; 칸마다 언덕 그림을 하나씩 세웠더니 소유자가 「이어지는 고지처럼 보여야 하는데 언덕이 타일마다 하나씩」). 참호·성벽·골짜기는 줄이 판 위에서 끝나는 칸에 끝을 닫은 그림을 쓴다(`-end`, 혼자면 `-lone`. 참호 끝은 모델에게 참호 그림 자체를 고쳐 그리게 한 막다른 끝이다: 판자로 막히고 흙 둑이 감싼다(`sprites.py`의 `ended`; 둥글게 깎은 끝은 소유자가 「실제 참호의 끝부분이 이렇지 않잖아」). 성벽은 둥글게, 골짜기는 뾰족하게 깎는다(`closed`)). 개울처럼 운하도 제 다리 밑으로 이어진다(베를린 몰트케 다리에서 슈프레강이 끊겨 보였다). 개울(스뱌가강)과 운하는 폭 12의 물줄기에 강과 같은 물결 무늬를 입히고, 개울은 제 다리 밑으로 이어진다. 색을 덧칠하던 면(눈·진창·늪·숲·고지·시가지 바탕, 물가의 옅은 띠, 갈대)은 모두 뺐다(소유자: 「정식 타일 이미지 넣기 전에 임시로 넣었던 거 다 빼라」; 눈 덧칠은 눈 바닥 결을 가려 골짜기 칸과 이어지지 않았다). 물에서 남은 색은 뜻이 있는 것뿐이다: 깊은 물·여울·얼음.
- **하늘 띠(소유자: 「구름 그래픽이 허접… 하늘 부분을 이미지로 생성해서 배경으로」).** 전투판 위 하늘 띠(`.cw-sky`)의 배경은 생성한 그림이다(`sky-v1.webp`, 안개로 비행기가 못 뜰 때 `sky-fog-v1.webp`; `scripts/war-art/gen.py`). 그림과 그 거울상을 나란히 붙여 이음매가 없다. 휴대폰은 띠를 덮게(cover), 넓은 화면의 얇은 띠는 가로로 되풀이해 깐다.
- **판의 이름.** 지명과 방어 지대 이름은 보급선 위, 패 아래에 그린다(점선이 글자를 가로질렀다). 오른쪽 패 밑으로 들어갈 지명은 왼쪽이 비었으면 왼쪽으로 쓴다.
- **작전 지도의 대사 장면.** 화살표가 그려지는 동안(`is-op-zoom`) 적 세력판·우리 부대 점·전선 큰 이름은 지도에서 뺀다. 0.15로 흐리게만 두었더니 확대된 지도에서 유령처럼 남았다. 전선의 선과 도시는 0.32로 남는다.
- **넓은 화면의 부대 카드.** 고른 부대의 패를 카드 왼쪽에 크게(112px) 한 번 더 그린다(`battle-board.js` `pickedArt`). 휴대폰은 그대로.

### 타격 연출과 안개 (2026-12-20)

- **타격.** 공격한 부대가 내지르는 순간(`game.js` `HIT_AT` 200ms)에 맞은 부대가 움찔하며 하얗게 번쩍이고(`.is-struck`, `.cw-struck-flash`), 맞은 자리에 폭발 무늬가 떴다 사라진다(`battle-marks.js` `impact`, `HIT_MS` 760ms). 붙어 친 타격은 맞은 부대의 가까운 변에, 두 칸 넘게 떨어져 쏜 타격(포)은 부대 위에 더 크게, 연기와 함께 뜬다. 내 공격과 적 차례 다시 보기에 모두 나오고, 움직임 줄이기에서는 나오지 않는다. 규칙·저장과 무관하다.
- **적 차례의 흔적**(소유자: 「피격당한 흔적이 다음 행동까지 남아있는 거 너무 지저분」). 적 차례 다시 보기는 걸음마다 그 걸음의 화살표·피해 숫자·비행기만 보이고, 끝나면 1초쯤 뒤 모두 걷는다(`battle-marks.js` `eventArrows`의 `ui.replayStep`·`ui.replayed`). 판에 남는 것은 둘이다: 방금 잃은 체력 칸이 빈 칸에 테두리를 둘러(붉은 부대는 검은 칸에 노란 테두리, 적 부대는 흰 칸에 빨간 테두리) 남고(`unitCounter`의 `is-wound`, 다음 명령까지; 내 공격으로 적이 잃은 칸과 반격으로 내가 잃은 칸도 같다. 처음의 호박색 채움은 「잃은 체력 같지 않다」는 소유자 지적으로 버렸다), 적이 움직여 온 길이 옅은 점선으로 남는다(`.cw-trail.is-past`). 움직임 줄이기에서는 다시 보기가 없으므로 전처럼 화살표와 숫자가 남는다.
- **공습 예고 표시**(부대 위 작은 비행기와 「−n」)는 판의 맨 위 겹(`g.cw-raid-marks`)에 그린다: 윗칸 부대나 목표 칸 테두리에 가려지지 않는다. **무너진 부대의 자리**에는 그 편 색의 작은 가위표만 남는다(전에는 칸을 덮는 굵은 X).
- **안개 낀 턴**(`def.fog`)의 안개 겹은 땅만 덮는다: 지명·마을 이름·방어선 구역과 그 글은 안개 위, 부대 아래에 그린다(전에는 안개에 덮여 흐렸다).

### 효과음 (`ui.sounds`)

```js
ui.sounds = {
    base: '/sounds/war/',                           // 파일 경로 앞부분
    volume: 0.7,                                    // 전체 음량(기본 0.7)
    cues: {
        attack: ['rifle-1.mp3', 'rifle-2.mp3'],     // 여럿이면 차례로 돌아 가며
        'attack.tank': { src: 'tank-gun.mp3', gain: 0.8 },
        fall: 'blast.mp3', won: 'won.mp3', lost: 'lost.mp3',
    },
}
```

- 신호 이름은 `sound.js`의 `CUES`가 정한다: `move` `attack` `splash` `fall` `surrender` `feat` `air` `cover` `dogfight` `arrive` `turned` `starve` `cut` `water` `weather`(전투 사건; `cut`은 보급이 끊긴 부대: 적이면 포위 성공, 우리 부대면 `cut.mine`. `cut`·`starve`·`turned`는 한 명령에 여러 번 일어나도 한 번만), `turn`(적 차례 시작), `won`·`lost`(전투 결과), `settle`(시기를 보냄), `play`(카드를 씀·다른 전선으로 옮김, 변형은 카드 id: 「붉은 전선」의 `play.train`은 트로츠키의 열차), 전략 화면의 `alloc`(부대를 보냄·뺌)·`commissar`(정치위원을 보냄)·`unplay`(카드·정치위원을 거둠: 같은 누름에 다시 놓으면, 곧 옮기면 놓는 소리만)·`choose`(갈림길)·`respond`(돌발 사건)·`fronts`(시기를 보낸 뒤 전선이 움직임)·`medal`(시기의 훈장, 한 번)·`next`(다음 시기)·`battle`(전투가 열림)·`end.won`(결말 화면)·`end.lost`(전투 없이 끝남: 마지막 전투에서 지면 `lost`만), `aim`(결정적 한 수를 장전함: 사건이 아니라 화면의 첫 누름, 2026-12-02). 검사기가 모르는 이름과 파일 없는 신호를 잡는다.
- 점 뒤는 변형이다: `move`·`attack`·`fall`은 철길 위 부대(`rail`, 장갑열차)면 `.rail`을 먼저, 다음에 부대 병종(`attack.tank`는 공격한 쪽), `feat`는 한 수의 종류(`feat.barrage`·`feat.strike`·`feat.assault`·`feat.order`·`feat.brace`·`feat.sortie`·`feat.ride`·`feat.muster`·`feat.ferry`, 포병의 한 수는 야포 일제 사격 `feat.prep`: 카추샤의 `feat.barrage`와 다른 소리), `air.mine`은 내 출격. 변형이 없으면 맨 이름으로, 맨 이름도 없으면 소리 없음.
- 소리는 규칙이 이미 적은 `b.events`를 따라갈 뿐 규칙·저장·골든 마스터와 무관하다. 내 명령은 그 자리에서, 적 차례는 다시 보기(`startReplay`) 걸음마다 그 걸음의 사건을, 다시 보기가 없으면(움직임 줄이기) 한꺼번에 앞 여섯 개만. 같은 신호는 60ms 안에 한 번, 동시에 여섯까지.
- 브라우저는 누름 뒤에만 소리를 허락하므로 첫 누름·키에 오디오를 깨우고 파일을 모두 받는다. 켬·끔은 전투판의 「소리」 단추, 브라우저에 `war-sound`로 두 게임 공통 저장. 숨은 탭에서는 울리지 않는다.

화면 컨트롤러(`ui/game.js`와 `ui/screen/*.js`)는 공유 상태가 많아 한 화면을 주제별 파일로만 잘랐다(위 「화면 스크립트의 구성」). 상태 없는 부분은 따로 모듈이다.

## 2. 새 전쟁 추가 절차

1. `public/js/war/scenarios/<id>.js`를 쓴다(4절 스키마). `civil-war.js`를 복사해 바꾸는 것이 가장 빠르다.
2. 지도: 커뮤링고 사건 지도의 세력 범위 문서(`event-control/<id>`)가 있어야 역사의 세력 범위 층이 그려진다. `map.control`에 그 id, `map.box`에 경위도 틀.
3. `services/war-map.js`의 `SCENARIOS`에 한 줄, `routes/redirects.js`의 `gameLocals`·게임 목록 배열에 `/games/<id>/` 한 줄, `views/public/<id>.ejs`(소개·규칙 + `include('war/play', { war })` + `include('war/scripts', { id: war.id, ui: true })`). 게임 목록(`games.ejs`·`games.js`) 카드는 필요하면.
4. `node tests/unit/war-scenarios.js`가 검사기를 돌린다. 문제 목록이 빌 때까지 고친다.
5. 밸런스 테스트 `tests/unit/<id>.js`: 역사 선택 봇이 역사대로 흘러가는지(모든 시기·전선 `after === history`), 전투마다 역사 경로가 이기는지. `tests/unit/civil-war.js`의 `plan`·`campaign`·`drive`가 틀이다. 폴더에 두면 `scripts/test`가 자동으로 찾는다.
6. 브라우저로 직접 확인(데스크톱·390px): 계획, 결과 연출, 전투, 결산, 회고.

## 3. 조건 언어 (`war/cond.js`)

조건은 객체이고, 키가 모두 성립해야 성립한다. 없거나 빈 조건은 늘 성립.

| 키 | 뜻 |
| --- | --- |
| `flag: 'x'` / `noFlag: 'x'` | 전쟁의 플래그(갈림길·카드·대응이 시기를 보낼 때 세움). 이번 시기 고른 갈림길의 플래그는 아직 아니다 → `choice` |
| `choice: 'id'` | 이번 시기 갈림길에서 고른 선택지 |
| `turn: 'id'` 또는 `['a','b']`, `turnMin: n` | 시기 id, 시기 번호(0부터) 이상 |
| `card: 'id'` | 그 카드를 이 전선에 보냄(ctx.front) |
| `played: 'id'` | 그 카드를 이번 시기에 씀(어느 전선이든) |
| `leader: true/false` | 이 전선에 지휘관(정치위원)이 있음/없음 |
| `alloc: [op, n]` | 이 전선에 보낸 사단 수(규칙 8에 추가) |
| `reserve: [op, n]` | 예비로 남긴 사단 수 |
| `stat: ['name', op, n]` | 스탯 비교 |
| `won: true`, `historyDiff: [op, n]` | 평가에서만: 마지막 전투 승리, 시기별 위치 합의 역사 대비 |
| `not`, `all`, `any` | 조합 |

op: `< <= > >= == !=`. 모르는 키·연산자는 예외를 던지고, 검사기가 미리 잡는다.

## 4. 시나리오 스키마

필드 이름은 엔진의 어휘다. 「사단(division)」은 전략 단위, 「정치위원(commissar)」은 지휘관 토큰, `food`는 보급 자원이다. 화면에 나오는 말은 `ui`·`texts`가 정한다(바꿔 부르면 된다).

### 4.1 맨 위

`id`, `title`, `saveVersion`(저장 형식, 1), `edition`(저장에 찍는 데이터 판 번호, 5절), `rehearsal`(선택, 4.9), `promo`(선택, 4.10), `frontOrder`(전선 표시 순서), `startLines`(전선별 시작 위치), `fronts`, `factions`, `troops`, `cards`, `turns`, `battles`, `epilogue`, `portraits`, `map`, `ui`, `texts`, 그리고 규칙 절(4.6).

### 4.2 전선 `fronts[id]`

`name`, `short`, `cities: [[이름, 위도, 경도]…]`(허브에 가까운 쪽부터), `history[t]`(시기 t 끝의 역사의 위치), `holders[t]`(조용한 시기에 잃은 도시를 쥔 세력). 위치는 붉은 쪽이 안쪽부터 쥔 도시 수.

선택 필드:
- `defeat: { at, outcome: { kind, title, text } }` — 위치가 `at` 이하가 되면 그 자리에서 진다(툴라).
- `onLost: { at, effects: { stat: n }, note, regained }` — 함락(위치 `at` 이하)되면 효과(4.6의 `settleOrder` 참고)와 문구, 되찾으면 `regained`. `mobilize.sources`의 `{ fallen: id, n }`이 함락 동안 동원을 깎는다(페트로그라드).
- `cap: { reach, unlock: { choice, margin }, battle: { id, when }, failed: { deserted, note }, reached: { note, reward } }` — 평소에는 `reach`번째 도시까지만, 그 갈림길을 고르고 여유 `margin` 이상이면 끝까지(바르샤바). `battle`의 조건(`when`)이 서면 여유 대신 그 시기의 그 전투(이 전선의 `reward` 없는 시기 전투)를 이겨야 끝까지 간다(엔진 `capBattle(s, front, turn)`). 골랐는데 못 닿으면 다음 시기 탈영 `deserted`. 닿으면 `note`, 그리고 `reward: { when, flag, 스탯: n, note }`의 조건이 서면 플래그를 세우고 스탯을 그 시기 변화에 더한다.

### 4.3 세력 `factions[id]`

`name`, `short`, `kind`(지도 색: `white`·`interv`·`central`·`national`·`axis`(추축국의 야전 회색)), `flag`(가로 줄무늬 색 배열), `sign`(`SIGNS` 이름: rails·anchor·iron-cross·eagle·trident·charter·sabres·balkenkreuz(국방군의 곧은 십자)·fasces(이탈리아의 파스케스)·roundel(공군 원형 표지: 헝가리·일본)·mihai(루마니아의 미하이 십자)·nordic-cross(핀란드)·red-star(붉은 별, 세력 없는 화자의 기본), 없으면 십자), `text`, `link`, `cries: { beaten, surging }`(결과 연출 대사), `spoils`(무너질 때 버리는 것), `trait: { name, motion, when, by, rule, text }` — `when` 조건이 이 세력이 치는 전선에서 성립하면 압력 `by`. `when`이 없으면 설명만(계산 안 함). `motion`: 지도 등장 방식 `march`·`charge`·`rail`·`sail`.

**적장의 규칙 `commanders`·`leads`(2026-12-02, 소유자 지적: 「~이 없으면 적의 힘 +2」 꼴의 전선 효과가 겹쳐 지겹다).** 세력의 특성은 그대로 두고, 그 시기 그 전선의 적장이 따로 있으면 그의 규칙이 군의 특성을 대신한다.

- `commanders[id] = { who: [이름, 초상 id], faction, trait }`. `faction`은 그의 군(그 전선의 공격 세력 가운데 이 세력의 특성을 대신함, 없으면 첫 세력). `trait`은 세력 특성과 같은 꼴(`name`·`motion`·`rule`·`text`)에 `kind`가 붙는다. `kind` 없이 `when`·`by`만 있으면 여느 특성처럼 센다(브란겔).
- `leads = { 시기 id: { 전선 id: 'commander id' | { lead, pressure… } } }`. 객체로 쓰면 그 전선 위협의 다른 값도 함께 바꾼다(베를린 서부: 적의 힘 11 → 8). `leads`가 있으면 적용된다.
- 종류(`engine.js` `leadOf`·`fxOf`·`shiftsOf`·`outcomeAt`의 `fx`). 「역사보다」는 그 시기 역사의 움직임에 더한 보정(`bonus`)을 말한다.

| `kind` | 하는 일 | 쓰는 적장 |
|---|---|---|
| `wedge` | 역사보다 더 잃은 도시마다 다음 싸움 적의 힘 +`by` | 구데리안 |
| `siege` | 져도 역사보다 한 도시만 더 잃음, 대신 식량 `food` | 레프 |
| `stubborn` | 추격 없음 | 모델 |
| `pocket` | 역사보다 앞서면 다음 싸움 적의 힘 −`by` | 파울루스 |
| `riposte` | 역사보다 앞서면 다음 싸움 적의 힘 +`by` | 만슈타인, 피우수트스키 |
| `shift` | `fronts` 가운데 자기 전선보다 군을 적게 보낸 곳으로 적의 힘 `by`가 옮겨 감 | 호트 |
| `brittle` | 보낸 카드의 힘 +`by` | 안토네스쿠 |
| `hollow` | 보낸 카드의 힘 절반(올림) | 하인리치 |
| `elastic` | 역사보다 앞서려면 여유가 두 배(6) | 카펠 |
| `overreach` | 역사보다 더 잃으면 다음 싸움 적의 힘 −`by` | 콜차크 |
| `snowball` | 더 잃으면 다음 +`up`, 앞서면 −`down` | 데니킨 |
| `rout` | (`when`일 때) 지면 `extra` 도시 더 잃음 | 유데니치 |
| `encircle` | 역사보다 더 잃으면 다음 시기 병력 −`by`(`s.encircled`, 동원 출처 `from: 'encircled'`) | 룬트슈테트 |
| `drain` | 역사보다 더 잃으면 스탯 `stat`이 `by`만큼 변함 | 클라이스트 |
| `parry` | (`when`일 때) 추격 없음 | 프리스너(전차군 카드를 안 보냈을 때) |
| `divert` | 자기 전선 적의 힘 +`by`, 같은 시기 `from` 전선 적의 힘 −`by`(`shiftsOf`) | 뵐러 |
| `wane` | 시기 `from`부터 시기마다 적의 힘이 `by`씩 더 줄어듦(`forecastWith`) | 크라스노프 |
| `reel` | 추격이 두 배(추격만큼 `more.pursuit`에 한 번 더) | 쿠테포프 |
| `weary` | 힘이 적의 힘보다 `over`(0) 이상 많으면 이 전선 다음 싸움 적의 힘 −`by` | 풀, 홀리트 |
| `scorch` | 힘이 적의 힘보다 적으면 식량 `food` | 클루게 |
| `defect` | 힘이 적의 힘 이상이면 다음 시기 병력 +`by`(`s.defected`, 동원 출처 `from: 'defected'`) | 밀러 |
| `rift` | 전선이 그 시기 시작에 역사의 선보다 뒤처지지 않았으면 적의 힘 −`by`, `also.when`이 서면 −`also.by`(`forecastWith`) | 데니킨(1919–20년 겨울) |

- 다음 싸움에 남기는 값은 기세·추격(`s.momentum`·`s.pursuit`)에 더해 실리고, 전선 카드의 막대 옆에 「(규칙 이름: 다음 시기 적의 힘 ±n)」으로 미리 보인다(`outcomeBands`의 `next`·`toll`). 전선 카드의 규칙 줄에는 세력 표지 대신 적장의 초상·이름과 규칙 이름이 선다.
- 결산 때 치르는 값(`more.toll`)은 `{ food }`·`{ stat, by }`·`{ divisions }` 가운데 하나이고 막대 옆에 「(규칙 이름: 보급 −2)」 꼴로 미리 보인다(`tollWord`).
- **규칙 글(`rule`)은 한 줄, 「이 전선」을 쓰지 않는다**(2026-12-04 소유자: 전선의 효과는 어차피 그 전선에만 든다). 조건과 결과만 쓰고 괄호 풀이를 붙이지 않는다.
- 한 전쟁 안에서 두 적장이 같은 종류를 쓰지 않는다(`tests/unit/war-commanders.js`). 새 종류는 `fxOf`와 `outcomeAt`에 더한다. 실명 스타프카 대표 바실렙스키(`unlead`)가 그 전선 적장의 규칙을 끌 수 있다(4.6 「실명 지휘관」).

### 4.4 카드 `cards[id]`

`title`, `short`(좁은 자리의 이름), `advisor: [이름, 인물 id]`, `cost`(지휘력), `text`, `note`, `link`, 효과:
- `target: 'front'` + `bonus`(그 전선 전투력), `fronts`(보낼 수 있는 전선 제한), `onRail: true`(지도에서 철길 위 열차로 그림, 전투의 `rail` 부대와 짝), `glyph`(지도와 힘 막대의 표지: `war/ui/glyphs.js`의 `MAP_MARKS` 이름 `train`·`cavalry`·`tank`(전차군)·`plane`(항공군), `onRail`이면 기본 `train`. 한 전선에 둘이면 그 순서로 철길 위에 앞뒤로 선다. 새 표지는 `MAP_MARKS`에 `{ draw(p), icon() }`을 더하고, 검사기가 그 이름을 소스에서 읽는다)
- 스탯 이름을 키로(`peasants: -4`), `food`, `divisions`(이번 시기 풀), `escalates: true`(쓸 때마다 스탯 효과 배수)
- `flag`(쓴 뒤 세움, 이미 섰으면 다시 안 나옴), `requires`(그 플래그가 있어야 나옴)
- `needs: 'unrest'`(봉기가 있어야 쓸 수 있고, 묶인 사단 절반이 돌아옴), `idle`(못 쓸 때 안내)
- `when`(조건이 설 때만 나옴), `effect`(효과 줄에 덧붙이는 글)
- `calm: { fronts, by }`(이번과 다음 시기 그 전선들 압력 −by, 문구는 카드 제목)

### 4.5 시기 `turns[t]`

`id`, `date`, `end: [년, 월]`, `title`, `mobilize`(기본 동원), `commissars`, `army: [[troop id, n]…]`(합이 `mobilize`), `brief[]`, `voices[]`, `threats`, `cards[]`, `choice`, `incident`(선택), `battle`(선택, `battles`의 id), `after`, `links`.
- `threats[front] = { pressure, foes[], text, who }` — 이 시기에 싸우는 전선. 압력은 "역사만큼 해내는 데 필요한 전투력"이다.
- `choice = { title, text, who, talk, options: [{ id, label, effect, flag, divisions, 스탯: n }], history, after, links }`. `text`는 발단 서술, `talk: [{ who: [이름, 인물 id] | as: '이름', text }]`는 그 아래 차례로 말하는 논쟁(각색한 대사, 출처 없음). `talk`이 없으면 `text` 뒤에 `who` 칩 하나만 나온다.
- `incident`는 같은 꼴에 선택지가 `pressure: { front: n }`, `bars: [card]`를 더 가진다. 사건 하나이거나 목록이고, 사건마다 `when`(조건)을 둘 수 있다. 대응 id는 그 시기의 모든 사건에서 겹치지 않아야 한다(검사기). 계획의 대응은 `plan.responses[사건 id]`, 엔진 `incidentsOf(s)`·`responseOf(s, 사건)`.
- **달력.** 시기 목록이 곧 달력이고(`calendar(s)`), `s.turn`은 목록의 번호다. 시기에는 `when`을 달지 않는다(검사기가 막는다). 「직전 시기」(`prevOf`)는 바로 앞 시기다.
- `voices[] = { by | who, at, text, src }` — `at`은 싸우는 전선이나 `map.hubId`. `by`(세력)는 그 전선을 치는 세력이어야 한다. `src: [출처, https 주소]`가 없으면 「각색」.

**전초전 `prelude`(2026-12-03).** 시기의 `prelude: 'battle id'`는 그 시기의 전투보다 먼저 치르는 전투다. `settle`이 전초전 → 시기 전투 순으로 연다. 전초전은 계획의 편성을 받지 않고(판 그대로), 보상은 전투 정의의 `wins: '깃발'`(이기거나 역사대로 넘기면 `s.flags`에 섬)로 준다. `when`이 판 번호를 가리므로 옛 저장에는 없다. `preludeOf(s)`, `nextBattleOf(s)`(보내기 단추의 문구). 전초전이 끝나면 엔진은 곧바로 시기 전투를 열지만(`s.phase`는 그대로 `battle`), 화면은 끝난 판을 판정과 함께 붙들어 두었다가(`game.js`의 `upNext`) 「<시기 전투> →」를 눌러야 넘어간다. 전투 하나만 하는 쪽은 거기서 끝난다(2026-12-04). 한계: 전쟁이 시기 전투의 패배로 끝나 「전투 다시」를 누르면 전초전부터 다시 한다.

### 4.6 규칙 절

| 키 | 내용 |
| --- | --- |
| `economy.stats` | `{ name: { start, min=0, max=100 } }` |
| `economy.food` | `start`, 수입 `base` + floor(`per[0]` 스탯 / `per[1]`), `fed`(굶은 사단의 몫), `hunger`(이 보급 아래면 탈영), `desert`, `reserveEats`(예비 사단이 먹는 몫) |
| `economy.policies[]` | `{ flag, food, each: { stat: n }, unless, when }` — 플래그가 서 있는 동안 시기마다. `unless` 플래그가 있으면 `each`만 빠진다. `when`(조건)은 `each`에만 걸린다(곡물 `food`는 늘) |
| `economy.upkeep[]` | `{ when, each: { stat: n }, note }` — 시기를 보낼 때마다, 보내던 때의 스탯으로 판정. `note`는 결산 문구 |
| `economy.settleOrder` | 스탯이 떨어지는 순서와 `'cities'`(함락 효과) 자리. 이미 떨어진 스탯에는 함락 효과가 따로 붙고(따로 clamp), 아직이면 합쳐진다. 없으면 스탯 순서 뒤 `cities` |
| `command` | `{ stat, tiers: [[최소, 지휘력]…], note }` |
| `leaders` | `{ strength, fewer: [{ when, n, note }], people? }` — `people`은 아래 「실명 지휘관」 |
| `quality` | `{ base, mods: [{ when, add }] }` — 사단의 질 |
| `mobilize` | `{ min, minLabel, sources: [...] }` — `{ stat, base, per, label('{value}') }`, `{ from: 'deserted'|'unrest'|'captured', label }`, `{ fallen: front, n, label }`, `{ when, n, label }`(조건이 서는 시기에 n). 어느 것이든 `when`이 서야 센다 |
| `unrest` | `{ levels: [{ when, n }], note }` — 첫 번째로 성립하는 단계 |
| `outcome` | `step`, `slack`, `momentum`, `pursuit`, `chase`, `transfer` ([civil-war-game.md](civil-war-game.md) 3절의 식) |
| `spoils` | `{ food, max }` |
| `frontMoves` | `{ gained: { stat: n }, lost: {...} }` — 그 시기 싸운 전선의 득실 합의 부호로 시기마다 한 번 |
| `verdict` | `{ behind: { stat: n, note } }` — 싸운 전선 합이 역사보다 뒤 |
| `modifiers[]` | `{ front | fronts, when, strength | pressure, label, afterBattle }` — 목록 순서대로, `afterBattle`이면 그 시기 전투 결과 다음에 |
| `extraThreats[]` | `{ when, front, pressure: { turnId: n }, foes, text, who }` — 그 시기 조용한 전선에 위협을 더함 |
| `scoring` | `{ stars: [{ id, label, when }], won: { title, text }, stalled: {...} }` |
| `epilogue` | `{ title, texts: [{ when, text }…, { text }], links }` — 첫 번째로 성립하는 글(마지막은 조건 없이) |
| `texts` | 엔진이 만드는 문구: `leader`, `moved('{n}')`, `momentumPart`, `pursuitPart`, `battleLost('{title}')`, `battleQuick('{title}','{quick}')`, `hunger`, `momentumNote('{front}','{n}')`, `pursuitNote` |

**실명 지휘관 `leaders.people`(2026-12-03, 「조국 전선」 판 13).** `people`이 있으면 지휘관 토큰이 사람이다. `people[인물 id] = { who: [이름, 인물 id], turns: [시기 id…], brief, text, … }`. 그 시기(`turns`)에 나오는 사람 가운데 자리 수(`commissars`, `fewer`로 줄어듦)만큼 보낸다. 사람이 자리보다 적은 시기는 남는 자리를 이름 없는 토큰(지금의 효과, `s.plan.commissar[전선] = true`)으로 채운다. 효과는 작은 종류 어휘이고 한 사람이 여럿을 가질 수 있다(`engine.js` `personOf` 위 주석):

| 필드 | 하는 일 |
|---|---|
| `strength`, `at: { 전선: n }` | 그 전선 힘(없으면 `leaders.strength`), 전선마다 다른 값 |
| `stats: { 스탯: n }` | 보낸 시기마다 스탯(카드처럼 결산 내역에 이름으로) |
| `unlead: true` | 그 전선 적장의 규칙(`commanders`)이 이번 시기 꺼짐. 위협에 `unled`(적장 id)·`unledBy`가 붙고 `leadOf`·`fxOf`·`traitOf`가 그를 없는 것으로 본다(그 군의 옛 특성도 돌아오지 않음). `leads`의 다른 값(압력)은 그대로 |
| `cushion: n` | 그 전선에서 진 싸움의 도시 손실 n 줄임(`outcomeAt`·`outcomeBands`의 마지막 인자, 예상의 `cushion`) |
| `arms: { 병종: n }` | 그 전선 시기 전투에서 플레이어의 그 병종 공격 +n(`muster.arms`, `battle.js` `start`) |
| `steady: n` | 그 전선 시기 전투에서 지휘 부대(`lead`)의 방어가 정치위원의 +1에 더해 +n(`muster.steady`, `battle.js` `start`). 「붉은 전선」 판 10의 스밀가 |
| `cards: { 카드 id: n }` | 그 카드를 그 전선에 보내면 그만큼 더(힘 내역에는 사람 이름 한 줄로 합침) |
| `lost: { 스탯: n }`, `lostLabel`, `lostNote` | 그 전선 싸움에 지면(여유 < −`slack`) 스탯 |
| `pin: { front }`, `pinNote` | 반드시 한 자리를 차지한다. 시기가 열릴 때 `front`가 싸우면 거기 고정(옮기기·빼기 불가), 아니면 가장 무거운 빈 전선에 앉고 플레이어가 옮길 수만 있다. 군이 없어도 돌아오지 않는다 |

명령은 그대로 `['commissar', 전선, on]`이다: `false` 빼기(고정은 안 됨), `true` 그 전선에서 가장 무거운(그 전선에 이미 보낸 카드 몫 포함) 빈 사람(봇·리허설이 쓰는 길), 인물 id 그 사람(다른 전선에 있으면 옮김, 자리가 하나뿐이면 앉아 있던 사람이 돌아옴), `'*'` 이름 없는 토큰. 화면용으로 `peopleOf`·`personOf`·`leaderStrength`·`seatOf`·`fixedHere`·`canSeat`·`namelessSeats`. 힘 내역의 이름은 그 사람 이름이다. 옛 판의 저장에는 사람이 없으므로 재생과 골든 마스터가 그대로다. 테스트 `tests/unit/war-leaders.js`. 「붉은 전선」의 정치위원도 같은 스키마로 실명화할 수 있다(아직 데이터 없음).

**계획의 「결과 그대로」(2026-12-03 버그).** 전선 카드의 「군 −n → 결과 그대로」는 엔진 `stepOf(s, 전선)`가 정한다: 줄인 상태를 명령이 실제로 남길 모양대로(`tryAlloc`: 마지막 군과 함께 대표가 돌아옴) 예상해 결과(도시·기세·추격)와 전투 편성이 같을 때만 줄인다. 그 전에는 화면이 군 수만 바꿔 보고 대표는 그대로 둔 채 재서, 대표가 있는 전선을 0으로 줄이라는 틀린 제안이 나왔다. 화면만의 계산이라 저장 재생에는 영향이 없다.

압력·전투력 내역의 순서(화면에 그대로 나온다): 전투력은 철도로 옮긴 사단 → 지휘관 → 전선 카드 → `modifiers` → 그 시기 전투 → `afterBattle` 수정; 압력은 위협 → 적의 기세 → 추격 → 압력 수정 → 돌발 사건 → 세력 특성 → 진정(calm).

### 4.7 지도 `map`과 화면 `ui`

- `map`: `box: { west, east, south, north }`, `control`(세력 범위 문서 id), `title`, `hub: [이름, 위도, 경도]`, `hubId`(대사 `at`에 쓰는 이름), `railways: [{ id, name, pts: [[위도, 경도]…], label }]`(분기점은 같은 좌표로 적어 한 망이 되게; 검사기가 허브와 이어지는지 본다), `labelAt: { 도시: [dx, dy, anchor] }`, `places: [[이름, 위도, 경도, kind, pos]]`(전선 도시가 아니지만 글에 나오는 곳. kind는 `region`·`river`·`town`, town의 pos는 `below`·`above`로 이름을 점 아래·위에), `beyond: [[이름, 위도, 경도]]`(지도 밖의 곳. 가운데서 그쪽으로 그은 선이 틀을 나가는 자리에 「옴스크 →」처럼), `legend`, `historyLegend`(`[클래스, 글]`), `operations`(아래).
- `map.operations[id] = { title, who: [이름, 인물 id], turn, phase: 'plan'|'review', flag?, card?, steps: [{ date, text, draw: [...] }] }` — 지도 위에서 단계별로 보여 주는 결정적 작전. 그 시기·단계에, `flag`가 서 있거나(앞 시기 선택의 결과) `card`를 보냈을 때 그 시기의 대사보다 먼저 한 단계씩 재생된다. `draw`는 `{ side: 'red'|세력 kind, style: 'strike'|'beaten'|'next', path: [[위도, 경도]…], name }`(화살표: 진격·꺾인 진격·남은 일), `{ gather: [위도, 경도], name }`(병력이 모인 곳), `{ clash: [위도, 경도], name }`(맞부딪친 곳). 서버(`war-map.js`)가 화면 좌표와 단계별 상자(그때까지 그린 것)를 `points.operations`로 넘긴다. 검사기가 시기·카드·플래그·초상·좌표를 본다.
- `ui`: `kindLinks: { 병종: 주소 }`(부대 정보 칸의 병종 이름이 그 용어로 열림), `skirmish`(치고 나서도 움직이는 부대의 정보 칸 머리말; 없으면 내전의 「타찬카(기관총 수레)」), `player`, `playerUnits`, `enemy`, `enemyAll`, `unit`, `leader`, `food`, `unrest`(화면의 말), `hud: [{ stat, label, warnBelow, warnNote, note, chart, command, split }]`(스탯 줄과 회고 그래프, `command`인 스탯 하나가 지휘력 안내), `cardStats: { stat: 짧은 이름 }`, `aria`, `save`(localStorage 키), `medal: { name, short, rule, note }`(시기의 훈장: 싸운 전선이 모두 역사 이상이고 하나라도 앞서면. 화면만 세고 규칙은 모름, 없으면 안 보임), `merits: { whole }`(전투의 전공 별: 승리, `reward.quick` 또는 `par` 턴 안의 승리, 붉은 부대를 하나도 잃지 않음. 없으면 안 보임), `coach: { stats }`(첫 판 안내의 스탯 막대 설명, 없으면 `hud` 이름으로 만든 일반 문장), `kinds: { 병종: 이름 }`(전투 부대 카드의 병종 이름. 기본은 보병·기병·포병·전차·대전차포·열차), `theme`(화면 테마, `war.css`의 `.cw-theme-<이름>`. `axis`: 전투판의 적 부대·타격 화살표·위협 칸과 역사 지도의 파란 세력(`is-blue`)이 야전 회색. 없으면 내전의 흰 종이·파란 테두리), `caps: { red, white }`(모습 `look`이 없는 전투 부대의 모자: `glyphs.js` `CAPS` 이름. 없으면 부됴놉카·챙모자).
- `scoring.won`·`scoring.stalled`의 `kicker`: 결말 머리의 작은 글(없으면 「종전」·「끝 전투를 넘지 못함」).
- 조사는 `josa(word, '이', '가')`로 붙인다(받침 판정). 시나리오 말 뒤에 조사를 박아 쓰지 않는다.
- `portraits[인물 id] = { side, hair, face, brows, glasses, beard, moustache, grey, cap, dress }`(art.js `FEATURES`의 값, 진영 색을 빼고도 서로 달라야 함). `side`는 `art.js` `SIDE`의 이름(`red`·`white`·`interv`·`central`·`national`·`black`·`axis`). 2차대전의 모자: `helmet`(소련 SSh-40 철모), `stahlhelm`(독일 철모), `pilotka`(약모, 붉은 쪽은 별), `ushanka`(방한모, 붉은 쪽은 별). 옷: `boards`(1943년 이후 붉은 군대 군복과 장군의 금빛 견장), `feldgrau`(국방군 야전복). 1941–42년의 깃 휘장 군복은 기본 `tunic`. 전투 부대의 `look`(`sailor`·`worker`·`cossack`·`officer`·`tachanka`·`helmet`·`stahlhelm`·`pilotka`·`ushanka`, `glyphs.js` `LOOKS`)은 war/ui/glyphs.js가 그리는 그림을 고른다. 병종 `tank`·`at`은 전차·대전차포 그림, 공습은 맞은 부대 위에 그 편 색의 비행기와 피해 칸을 그린다. 땅의 `cls` `ice`·`snow`·`mud`는 얼음 금·눈더미·바퀴 자국의 판 그림과 색이 있다. 화면에 나오는 모든 인물(조언자·갈림길·위협·대사·부대 `person`·전투 대사 `face`)은 초상이 있어야 한다.
- **사진 초상(2026-11-22, 소유자 결정: 사진을 포스터풍으로).** `portraits[id].photo = { file: 위키미디어 공용 파일 이름, by: 저작자, licence, v?, wiki? }`(`wiki`: 공용에 없고 그 언어 위키백과에만 있는 파일이면 언어 코드 `ru`·`en`, 출처 목록이 그 위키로 잇는다. 공정 이용 파일은 `licence: 'Fair use'`, 소유자 결정으로만)가 있으면 `art.js`가 그린 얼굴 대신 `<pictureDir>portraits/<id>-v<v>.webp`(160px)를 같은 40×40 틀에 보인다. 그린 특징은 데이터에 그대로 두어 검사(서로 달라야 함)와 사진 없는 자리(이름 없는 병사, 사진을 못 구한 인물)가 쓴다. 만드는 법: `scripts/content/war-portraits/fetch-set.js <작업 폴더>`가 위키데이터의 대표 사진(P18, 또는 `picks.json`이 고른 파일)과 라이선스를 받고(폭 500의 표준 축소본. 비표준 폭을 청하면 원본을 주는데 그 주소는 429로 막힌다), `sheet.js`의 격자 그림을 보며 `crops.json`에 얼굴의 정사각형 `[왼쪽, 위, 한 변]`(사진 폭·높이에 대한 비)을 적고, `node scripts/war-portraits.js <시나리오> <작업 폴더> --sheet=검토.png`가 흑백·명암 고르기 뒤 먹색–진영 색–종이색으로 칠하고 얼굴 둘레 타원 바깥을 진영 색으로 누른다. `apply.js`가 시나리오의 `photo`와 `CREDITS.md`의 줄을 쓴다. 게임 페이지의 「초상 사진 출처」(`views/public/war/portrait-credits.ejs`)가 `photo`에서 목록을 낸다(CC BY·BY-SA의 출처 표기). 「조국 전선」 45명에 적용했다(이름 없는 병사 넷만 그린 초상). 위키데이터에 대표 사진이 없거나 흐리면 공용의 그 인물 분류(`Category:<이름>`)를 통째로 훑어 고른다: 발터 모델은 검색어로만 찾다가 「쓸 만한 사진이 없다」고 잘못 보고했고, 분류에는 폴란드 국립디지털기록원의 또렷한 퍼블릭 도메인 사진이 있었다. 얼굴의 정사각형에는 머리끝부터 턱 아래까지 여유 있게 들어가야 한다: 머리 높이가 정사각형의 여덟 할쯤(타원이 가장자리를 누르므로 턱이 변에 닿으면 잘려 보인다). 보즈네센스키의 입, 「붉은 전선」의 스베르들로프·브지시캰·라스콜니코프·부됸니가 잘려 소유자가 지적했고, 그때 턱이 걸친 스물한 명도 `loosen.js`로 넓혔다. 이미 나간 초상을 다시 만들면 `versions.json`으로 파일 이름의 판을 올린다(`photo.v`, 정적 파일은 오래 캐시된다). 「붉은 전선」도 같은 날 42명에 적용했다(이름 없는 병사와, 공용의 분류에 쓸 사진이 없는 니키포르 흐리호리우는 그린 초상). 위키데이터의 대표 사진이 그 전쟁 때의 모습이 아니면(스탈린·보로실로프·부됸니는 수십 년 뒤의 원수 사진) 그 무렵의 사진을 `picks.json`으로 고른다. 진영 색이 먹색만큼 어두운 편(아나키스트의 검정)은 사진의 중간 색을 회색으로 둔다(`war-portraits.js` `PHOTO_GROUND`). 2026-12-03 판 8–11의 새 인물과 「붉은 전선」 판 7의 넷에 더했다(`gpw-20261203`·`cw-20261203`). 썸네일 격자로 턱을 어림하면 짧게 잡혀 잘리므로 원본 위쪽을 1/40 격자로 확대해 머리끝·턱을 읽고, 머리가 정사각형의 3분의 2쯤 되게 한다. 사진이 머리에 바투 잘려 정사각형이 사진 밖으로 나가면 가장자리 화소를 늘린 사본(`src/<id>.pad.png`, `meta.json`의 `file`; 원본은 `orig`)에서 자른다.

### 4.8 전투 `battles[id]`

`brief[]`(이야기 한 문단과 이기는 법 한 문단: 전투 장면이 보여 준다), `mission: { result, arrive, board, plan }`(「임무」를 펼친 내용, 묶음마다 `[[라벨, 글 또는 [단계…]]…]`: 「승패 결과」(라벨은 승리·패배), 「증원」(붉은 군대·적 이름), 「이 판의 규칙」(그 판만의 지형·조건), 「작전」(싸우는 순서, 라벨은 비워도 된다). 2026-12-05 소유자 지시로 한 목록(`orders`)이던 것을 주제별로 나눴다. 적 공습·적 전투기는 하늘의 적 비행기를 누르면 아군 비행대 카드와 같은 양식의 카드로 하늘 바로 아래에 뜬다(`foeWingInfo`, 머리는 아군 카드와 같은 `wingHead`, 판 데이터 `air`·`sky`에서 만든다: 아군 카드의 단추 자리에 적의 행동을 한 줄씩). 하늘이 주제인 쿠반만 임무에도 하늘 줄을 둔다. 판(edition)이 바꾸면 그 판의 `mission`을 통째로 쓴다. 장면이 없는 전투는 `brief[0]`을 그 위에 보인다), `id`, `sides: { player, enemy }`(부대 `side` 값; 화면은 player를 빨간 클래스 `is-red`, enemy를 `is-white`로 칠한다), `front`(그 전선의 계획이 부대를 정함), `final`(마지막 전투면 정산 뒤에 치르고 끝나면 평가), `outlast`(지키는 판: `protect`를 `turnLimit` 턴 끝까지 지키면 이김 `b.held`, 그 전에 `goals`에 서면 일찍 이김), `when`(조건이 설 때만 그 시기에 열림), `reward: { quick, quickBy, lostBy }`(시기 전투. 없으면 전선의 `cap.battle`이고 `stakes`(편성 줄의 글)·`outcome: { won, lost }`(결산의 글)가 있어야 한다. 역사에서 진 전투는 `reward: { wonBy }`: 이기면 그 전선 전투력 +wonBy(`texts.battleWon`), 지면 역사대로, 역사대로 이겼다고 넘긴 `assume`은 0. 편성 줄의 글은 `stakes`), `enemyName`(전투 화면에서 적을 부르는 이름, 없으면 `ui.enemy`), `title`, `date`, `settle`·`open`·`board`(버튼·제목 문구), `map: ['문자열'…]`, `terrain[문자] = { name, cost(99=못 감), def, water, span, ford, fort, cls }`, `legend`, `goals: [{ at: [행, 열], name }]`, `protect`, `rails`, `towns`, `places`, `lines[id] = { name, rear: { rows, cols }, label, fallback }`, `sectors[id] = { name, rows?, cols?, alarm: { axis: 'r'|'c', at, dir } }`, `windTurns`(여울이 닫히는 턴), `air: { turn, units, dmg }`, `turnLimit`, `par`(`reward.quick`이 없는 전투에서 「빠른 승리」 전공이 묻는 턴, 화면만. 검사가 `turnLimit`보다 작은지 본다), `units`, `voices`, `summary`, `brief`, `history`, `strikeNote`·`raidNote`·`pushNote`·`ford`·`reserveName`(화면 문구), `kinds`(병종 성질 덧붙이기).

전투 판의 날씨·공습:
- `weather: [{ from, to?, name, note?, tiles: { 문자: 문자 } }]` — `from`~`to` 턴(없으면 끝까지) 동안 지도의 땅 문자를 다른 땅으로 읽는다(강 `~` → 얼음 `=`, 길 → 진창). 구간은 차례대로 겹치지 않게. 날씨가 바뀌는 턴에 갈 수 없게 된 땅에 선 부대는 물 피해(3)를 입고 `weather` 사건이 남는다. 화면은 상태 줄 「날씨」(`def.weatherCalm`이 평소의 이름, 없으면 「평소」)와 대사 `when: 'weather'`. 새 땅 문자는 `terrain`에 있어야 하고, 그 `cls`의 판 색은 `war.css`에 더해야 한다.
- `air`: 공습 하나 또는 목록. `{ turn | turns: [..], units, dmg, against?, name? }` — 그 턴들의 적 차례 끝에 `units` 가운데 살아 있는 상대 부대를 `dmg`만큼(1은 남김). 기본은 적의 비행기가 플레이어 부대를, `against: 'enemy'`면 플레이어의 비행기가 적 부대를 친다. `name`은 사건 글의 주어(「청군 비행기」).

부대: `id`, `tag`, `side`, `name`, `sub`, `kind`(`inf`·`cav`·`art`·`tank`·`at`…, 병종 성질은 `KINDS`: `art`는 반격 없음·진지 마모, `tank`는 돌파와 상성, `at`은 전차에 강함), `at`, `hp`, `atk`, `def`, `mv`, `range`, `naval`, `rail`(철길로만, 그림은 열차), `role`(적: `hold`·`wall`·`raid`·`strike`·`push`·`hunt`, `ROLES`. `push`는 지킬 거점으로 가되 습격과 달리 상대 부대 곁에서 멈춘다. `hunt`는 곁에 같은 편이 가장 적은 상대 부대(같으면 가까운, 약한 부대, `preyOf`)로 가서 닿으면 그 부대를 친다. 화면 문구 `huntNote`), `flank`(곁에 같은 편이 없는 부대를 칠 때 피해 +n), `line`, `wake`, `lead`(지휘관이 오면 방어 +1), `fromEdition`·`untilEdition`(시나리오의 그 판부터 있는 부대, 그 판까지만 있던 부대), `need`(여유가 이만큼이면 출전), `card`(그 카드를 보내면 출전), `flag`, `person`, `feat`(`FEATS`: `strike`·`assault`·`muster`·`ride`·`ferry`·`order`·`brace`, 그리고 인물의 한 수 열 가지(4.x 아래 「인물의 한 수」). `order`는 그 턴 같은 편 다른 부대가 곁에 붙은 대상을 치는 공격마다 피해 +`plus`(`b.order`), `brace`는 그 편의 다음 차례까지 방어 +`def`에 근접 반격(포병도)), `skirmish`, `counter`·`wears`·`vs`·`breaks`(병종 성질을 부대가 직접).

병종 상성: 병종의 `vs: { 병종: n }`은 그 병종의 부대를 칠 때(반격 포함) 피해에 n을 더한다(음수면 덜). `breaks: true`는 이동 중 적 곁에서 멈추지 않는다(전차의 돌파). 화면의 게임 용어는 「돌파」(2026-12-02): 부대 카드는 「돌파(적 곁에서도 발이 묶이지 않음)」, 시나리오 글은 부대의 선택처럼 「지나친다」고 쓰지 않고 병종 특성으로 「전차는 돌파: 발이 묶이지 않음」이라 쓴다(「못 붙잡는다」는 누가 누구를인지 애매해서 특성을 가진 부대를 주어로). 말뜻 항목에 `rule: true`를 주면 도움말 「말뜻」에만 나오고 이야기 글에서는 밑줄을 긋지 않는다. 엔진 기본값(`battle.js` `KINDS`): 보병·기병 → 전차 −2, 전차 → 보병·기병 +1·대전차포 −1, 대전차포 → 전차 +3, 전차는 돌파. **병종의 갈래(2026-12-05, 소유자: 「유닛마다 각기 정해져 있으면 직관성이 떨어진다」).** 전투의 `kinds[이름] = { as: '병종', mv, range, skirmish, flank }`는 그 병종의 한 갈래다: 규칙(상성·공격기의 무게·지휘관의 `arms`·그림·소리)에서는 `as`의 병종이고, 제 이동·사거리와 치고 움직임·측면 타격·물 위로만 다님(`naval`)을 더한다. 갈래의 부대는 `mv`·`range`를 적지 않는다(적으면 부대 것이 이긴다). 판 위의 부대는 `kind`(병종)와 `type`(갈래)을 갖고, 화면 이름은 갈래의 것이다(`ui.kinds`). 「조국 전선」은 모든 전투가 같은 표 `ARMS`를 쓰고, 이동·사거리를 직접 적은 부대가 없다: 보병 3 · 사령부 2 · 수비대 2 · 차량화보병 4 · 스키 부대 4 · 기병 5(`dragoon`, `as: 'cav'`, 치고 움직임·측면 타격 +2: 「붉은 전선」의 기병 `cav`와 화면 이름만 같다) · 전차 4 · 중전차 3 · 대전차포 2 · 포병 2/사거리 2 · 중포 2/3 · 로켓포 2/3 · 장거리포 1/5 · 포탑 0/3. 「붉은 전선」의 표는 [civil-war-game.md](civil-war-game.md) 4.8.8. 카드의 「기본」은 `naval`이면 「물 위로만 이동」을 더한다. 상성 줄은 그 판에 상대가 데려온 병종만 말한다(전차 없는 「붉은 전선」의 보병에 「전차 대상 피해 −2」 없음), 줄이 하나도 없으면 「기본」 묶음이 없다. 휴대폰의 카드(「정보」)는 병종 이름 옆에 늘 「공격 · 방어 · 이동」을 말한다(땅이 방어를 바꾸면 그 내역까지, `more.5`·`more.6`). 고른 부대 띠는 「병력 · 이동」 그대로다(공격·방어를 넣으면 폭 360에서 백여 부대가 한 줄 더 차지했다). 「정보」 단추는 위협·대사·소리와 같은 솟은 단추다. **휴대폰 전투 화면의 탭은 둘이다(2026-12-05, 소유자: 「현황 탭과 임무 탭은 서로 겹치지 않냐?」).** 「전장」과 둘째 탭(`status`, 이름은 `battleTabs.3`) 하나에 위에서부터 현황 줄, 「임무」(승패 결과·증원·이 판의 규칙), 사건 기록, 접힌 「지형 범례」·「하는 법」이 놓인다(`war.css`의 `order`, 휴대폰에서는 `battleBrief`가 옆 칸 안에 그려진다). 겹치던 것은 한쪽만: 승패 조건은 현황 줄(임무 머리의 요약은 숨김), 증원은 내리는 곳까지 말하는 임무 쪽(현황의 「증원」 줄은 `mission.arrive`가 있는 판에서 숨김). 넓은 화면은 그대로다. 부대 카드의 줄(2026-12-05, 소유자가 정한 꼴, 휴대폰과 넓은 화면이 같다): ① 「병종 · 부대명 지휘: 사람」 ② 「공격 · 방어 · 이동 · 사거리」 ③ 「기본」 ④ 그 부대만의 것: 「결정적 한 수」 줄, 실명 적장의 「고유 이름: 효과」 한 줄(줄 끝의 「유래」 단추로 유래를 편다: 펼쳐야 보이는 것이 줄 하나를 차지하지 않게). 꼬리표는 굵게, 왼쪽 끝에서. 습격 역할(`raid`)의 부대는 「기본」에 「돌파」가 나오고, 그 판의 `raidNote`는 어디로 가는지만 말한다. 피해 = 공격 × (0.6 + 0.4 × 병력 비) + 포위 − 방어 + 측면 + 명령 + 상성 + 한 수, 최소 1.

**부대 카드의 「기본」 묶음(2026-12-05, 소유자: 「지상 카드도 항공처럼 기본 묶음으로」).** 지상 부대 카드는 한 수와 따로, 수치 밖의 성질을 항공 카드와 같은 「기본」 묶음(`armsNote`, `wingLines`)에 한 줄씩 보인다: 상성(한 줄에 모음), 돌파, 포병의 「근접 공격을 받을 때 반격 불가」(`counter: false`)와 「진지 위의 적을 칠 때마다 진지 방어 −1」(`wears`), 치고 움직임(`skirmish`: 병종 성질이면 이름 없이 한 줄, 부대만의 것이면 「타찬카(기관총 수레): …」)·측면 타격(`flank`). 「조국 전선」의 `ui.skirmish`(「말로 달려가 내려서 싸운다」)는 없앴다. 포병이 멀리서 쏠 때 반격을 받지 않는 것은 사거리 때문이지 병종 성질이 아니다(도움말의 「포병은 반격을 받지 않고」를 고쳤다).

**포위를 판이 가르친다(2026-11-15).** 사용자 지적: 포위 풀이를 글이 아니라 판에서 알 수 있어야 한다. 넷이 모든 보급 있는 판에 든다. ① 부대를 고르면 갈 수 있는 칸 가운데 적의 보급을 끊는 칸에 「포위 n」 표가 붙고(`battle.js` `wouldCut(b, u, r, c)`: 그 칸에 섰을 때 새로 끊기는 적 부대들, 판은 바꾸지 않는다), 그 칸을 가리키는 동안 갇힐 부대에 붉은 고리가 뜬다. ② 끊긴 적 부대들은 붉은 테두리 하나로 묶이고(`pocketMarks`), 말의 띠는 「포위 −2」로 깜박인다. ③ 적 부대를 누르면 「보급을 끊으면: 공격 절반, 방어 a→b, 턴마다 −2, 병력 n 아래면 항복」이 그 부대의 수치로 나온다(끊긴 부대의 피해는 방어 −1만큼만 늘어서 「포위하면 피해 5」 같은 예고는 넣지 않았다: 포위의 힘은 굶주림과 항복이다). ④ 전투의 `lesson: { supply, close, closed }`(적의 보급이 있어야 함)은 판 위의 세 걸음 안내다: 보급 띠를 가리키고(「보급선」을 켠 채로 연다), 끊을 때까지 방법을 말하고, 끊기면(`b.pocketed`) 무엇이 달라졌는지 말하고 끝난다. 브라우저에 한 번(`<저장 키>-lesson-<전투>`), 저장에는 들지 않는다. 지금은 「조국 전선」의 옐냐에만 있다.

**항공 부대 `wings`(2026-11-15).** 사용자 요청: 비행기를 직접 다룬다. 전투의 `wings: [{ id, tag, name, sub, kind: 'strike' | 'fighter', hp, atk }]`는 플레이어의 항공 부대로, 판 밖(비행장)에 있어 칸을 차지하지 않고 보급·포위에 끼지 않는다(`b.wings`; `card`·`flag`·`need`는 지상 부대와 같다). 턴마다 한 번 뜨고 뜰 때마다 기체(`hp`) 1을 잃으며, 다하면 더 뜨지 못한다. 습격기(`strike`, 명령 `b:sortie <wing> <target>`)는 판 위의 적 하나를 친다: 무게 `atk` − 적이 선 땅의 방어 + 전차에 1(마지막 병력은 남는다). 전투기(`fighter`, 명령 `b:cover <wing>`)는 그 턴의 하늘을 맡는다(`b.cover`): 그 턴 끝의 적 공습(`air`)을 쫓아내고(사건 `air-off`), 적 전투기가 있는 하늘(`sky: n`)에서 습격기가 온전히 치게 한다. 엄호 없이 그 하늘로 뜬 습격기는 피해 −n, 기체 n을 더 잃는다. `grounded: [턴…]`은 아무도 뜨지 못하는 턴(안개). 화면에서는 판 위 「하늘」 띠의 단추로 고르고, 습격기는 판에서 적을 고르며 전투기는 카드의 단추로 띄운다. 현황 줄 「하늘」이 적 전투기·엄호·다가오는 공습을 말한다. 측정 봇은 턴 처음에 공습이 오거나 습격기가 뜰 때 전투기를 띄우고, 습격기는 피해가 2 이상인 가장 아픈 적(목표의 수비대와 목표 가까운 적 먼저)에게 보낸다. 사령부의 한 번짜리 `sortie` 한 수(대규모 출격)는 그대로 있다.

**새 규칙에 맞춘 전투 화면(2026-11-15, 사용자 요청).** ① 판 위의 「하늘」 띠(`skyBar`): 우리 항공 부대 단추(기체 칸), 안개, 적 전투기 유무와 엄호 여부, 적 공습의 턴들(이번 턴은 붉게, 엄호하면 「쫓아냄」). 항공 부대는 부대 줄에서 빠졌고 현황의 「하늘」 줄은 없앴다. 적 공습만 있는 판(스탈린그라드, 내전)에도 띠가 뜬다. ② 전투기는 한 번 누르면 뜬다(2026-12-03부터 에이스가 딸린 전투기는 금색 단추이고, 첫 누름에 카드로 에이스의 특성을 보이고 카드의 붉은 「출격 (엄호)」로만 뜬다. 하늘 단추를 다시 누르면 카드가 닫힐 뿐이다). 엄호 없이 습격기를 고르면 카드에 「전투기를 먼저 띄운다 (엄호)」 단추가 나온다. ③ 이번 턴 끝에 폭격당할 부대에 비행기 표시와 피해(`battle.js` `raidDue`), 엄호하면 사라진다. ④ 「턴 종료」가 뜰 수 있는 항공 부대도 센다(「9부대 · 항공 1 남음」). 보급을 끊을 수 있는데 아직 움직이지 않은 부대가 있으면 명령 줄 위에 이름을 댄다. ⑤ 사건 기록(`eventLog`)은 전투를 바꾼 일(격파·항복·포위·비행기·도착)을 먼저 보이고 교전은 「교전 n건」으로 접는다. 포위와 포위 속 손실은 한 줄씩으로 묶는다. ⑥ 범례에 「포위 n」·붉은 테두리·폭격 표시, 「하는 법」에 보급과 항공 한 줄씩, `lesson.air: { sky, cover, strike, flown }`(항공 부대가 있어야 함)의 네 걸음 안내(천왕성).

**적의 비행기도 부대로(2026-11-15, 사용자 요청: 글이 아니라 우리 것처럼 아이콘과 칸으로, 오른편에).** `b.foeWings`: 적 공습(`air`)마다 하나(기체 = 남은 공습 횟수, `tag`·`sub`), 적 전투기 하나(`sky`와 `skyWing: { name, tag, sub, hp }`). 우리 전투기가 하늘을 맡는 턴마다 적 전투기는 기체 1을 잃고(사건 `dogfight`), 다하면 하늘이 열린다(`skyOf(b)` 0: 습격기가 엄호 없이 온전히 친다). `skyWing`이 없으면 적의 하늘은 닳지 않는다. 「하늘」 띠 오른쪽에 적의 색으로 그린다(폭격기 곁에 오는 턴들). 엄호는 글 대신 그림으로 보인다: 띠가 밝아지고 붉은 밑줄, 적 전투기에 사선, 폭격 표시에 ×, 판 위를 오가는 전투기 한 쌍(`cw-patrol`). 뜰 수 있는 우리 항공 단추는 채운 붉은 단추로 떠 있고(그림자), 가리키면 들리고, 비행기 그림이 흔들린다(가리킬 수 없는 휴대폰의 신호).

**판 위를 나는 항공전(2026-12-03, 소유자: 공습 그림이 엉성하고 쿠반 공중전도 비행기가 나는 느낌이 없다).** `war/ui/air.js`(`WarAir.create({ fallAt, still, badge })`, `scripts.ejs`에서 `ground.js` 뒤)가 판의 사건 `air`·`cover`·`dogfight`·`air-off`를 판 SVG 안(판 좌표, 판 밖은 잘림, 가로로 밀리는 휴대폰 판도 그대로)에서 비행기로 보인다. 우리 쪽은 우리 뒤 가장자리에서, 적은 적 뒤에서 온다(전투 처음 두 편 부대의 무게중심으로 가로·세로 방향을 정하고 판 가운데 쪽으로 조금 비스듬히). 그림은 위에서 본 납작한 비행기(습격기·전투기·쌍발 폭격기, 우리 붉은색·적 `--cw-foe-ink`)와 땅의 그림자. 내 습격기 출격(`wing`): 남은 기체만큼 2–4대 편대가 기총을 쏘고 폭탄을 떨어뜨려 표적에서 터지고(그때 부대가 흔들리고 피해 배지가 뜬다) 넘어간다. 엄호가 있으면 양옆에 전투기 둘, 엄호 없이 적 전투기 하늘이면 적 전투기가 가로질러 쏘고 잃은 기체(`loss`, 최대 둘, 선두는 남김)가 불붙어 돌며 떨어진다. 그 밖의 손실은 대공포 연기 속에서 하나가 떨어진다. 적 공습: 맞는 부대마다 폭격기 편대(하나면 셋, 여럿이면 둘씩 130ms 간격). `cover`: 전투기 한 쌍이 두 편 사이 하늘을 지나가고, `dogfight`가 있으면 적 전투기가 마주 와 서로 쏘고 적기가 연기 속에 떨어지며 우리 비행대가 기체를 잃었으면(에이스 `nine`이 아니면) 우리 한 대도 떨어진다. `air-off`: 폭격기 둘이 오다 우리 전투기가 덮쳐 선두가 떨어지고 나머지는 돌아간다. 떨어진 비행기가 부대 위에 닿으면 불꽃을 그리지 않는다(맞은 것으로 읽히므로). 길이는 선두가 표적 위에 오는 때가 800ms(`WarAir.PASS`), 폭발 900ms(`HIT`), 다 합쳐 약 2초. 모든 조각은 transform·opacity만 Web Animations로 움직이고 시계는 사건이 처음 그려진 때(`fallAt`)라 판을 다시 그려도 이어진다. 끝나면 `airTimer`가 판을 다시 그려 예전의 작은 비행기·피해 표시를 남긴다(그동안 `eventArrows`는 `AIR.busy`로 기다림). 적 차례 재생에서 한 공습의 여러 표적은 한 걸음이고 항공 걸음 뒤에는 1.5초를 쉰다. 누르기·키로 재생을 건너뛰면 그 차례의 항공 사건도 끝난 것으로 친다(`AIR.finish`). 움직임 줄이기 설정이면 맞은 칸에 0.6초 불꽃만. 효과음: `S.battle(…, { peaks: { air: HIT } })`가 `air` 신호 파일의 가장 큰 소리(폭발)를 폭탄이 터지는 때에 맞춘다(앞부분을 건너뛰어 재생, `sound.js` `play`의 셋째 인자 `peak`). 판 규칙·상태는 건드리지 않는다.

**「하는 법」 접기(2026-11-15, 사용자 요청).** 부대를 고르지 않았을 때 나오는 안내는 `<details>`(「하는 법」)다. 한 번 접으면 브라우저에 남아(`<저장 키>-howto`) 다음 전투에서도 접혀 있다.

**규칙 글의 말(2026-11-15, 사용자 지적: 「붙어 친다」가 무슨 뜻인지 모르겠다).** 셋으로 통일한다. 「곁」: 상하좌우 네 칸(「맞닿은 칸」「바로 옆」「붙어」를 쓰지 않는다). 「협공」: 치려는 적의 곁에 다른 우리 부대가 있는 공격(부대마다 피해 +1, 둘까지. 「둘러싸고 친다」를 쓰지 않는다). 「포위」: 보급이 끊긴 것에만 쓴다. 「하는 법」 첫머리 가까이에 이 말뜻 한 줄이 있다.

### 4.9 연습의 카드 운용 `rehearsal`

`{ lead: [카드], skip: [카드], guard: { stat, min }, spread? }` — `spread: true`면 `historyAt`이 없는 전선 카드를 둘째로 무거운 전선에 쓴다(「조국 전선」의 항공군). 연습(`rehearse`, `?battle=<id>`)이 역사의 선택으로 전투 직전까지 둘 때: `lead` 카드는 가장 무거운 전선에, `historyAt`이 있는 카드는 역사의 전선에, 나머지는 `skip`을 빼고 `guard` 스탯을 `min` 아래로 떨어뜨리지 않을 때만 쓴다. 없으면 `historyAt` 카드와 나머지 모든 카드. 「붉은 전선」: 트로츠키의 열차를 앞에, 징발은 쓰지 않고, 당 결속 40을 지킨다.

**전투 하나의 길(`rehearsal.boards`, 2027-01-01, 소유자: 「이길 수 있는 편성으로 단독전투 설정 고쳐」).** `boards: { <전투>: { <시기>: { cards: { <카드>: <전선> 또는 true }, margin: { <전선>: n } } } }`. `rehearse(<전투>)`로 그 전투까지 갈 때만, 적힌 시기에 그 카드들을 다른 카드보다 먼저 제 전선에 쓰고(`true`는 전선 없는 카드), 사단을 나눈 뒤 여유가 가장 큰 전선에서 하나씩 옮겨 그 전선의 여유를 n까지 올린다. 다른 전투의 연습 길은 그대로다. 「붉은 전선」의 바르샤바: 역사의 길에서는 제1기병군이 르부프에 있고 서부전선 여유가 −1.4라 부대 넷만 나오고, 모지르 집단이 2턴에 쓰러져 무엇을 해도 졌다(방문객 한 명이 세 번 연달아 2턴에 지고 나감, 봇 0%). 이제 그 앞 시기에 「기병 창설」을 쓰고 폴란드 시기에 제1기병군을 서부전선으로 보내며 여유를 3으로 맞춘다: 부대 아홉(제1기병군, 사단 셋, 중포병 포함), 강한 봇 3/3·5턴 승. 전쟁 안의 바르샤바와 저장의 재생은 바뀌지 않아 판을 올리지 않았다. 그 전에 저장된 바르샤바 단독 전투 기록(한 방문객의 네 판)은 `war-humans.js`가 새 편성으로 재생하므로 맞지 않는다.

전투 판의 보급·증원·거점(2026-11-15, 모두 선택 필드라 옛 저장과 무관):
- `supply: { player: [[행, 열]…], enemy: [...], weak?, bare?, hurt? }` — 편마다 보급 기지 칸. 부대는 기지까지 길이 이어져야 한다. 적 부대가 선 칸은 막히고, 적 곁인데 제 편이 그 칸에도 곁에도 없는 칸은 들어갈 수는 있어도 지나가지 못한다(기지 칸 자체는 적이 올라서야 막힌다). 강은 막히고 다리(`span`)와 땅의 `supply: true`(나룻길)는 지나간다. 끊긴 부대(`WarBattle.cutOff`)는 공격 × `weak`(0.5), 방어 − `bare`(1), 적 차례 끝마다 병력 − `hurt`(2, 플레이어 부대는 마지막 병력은 남음). 끊긴 채 한 턴을 넘긴 적 부대는 절반 아래로 꺾이면 둘러싼 부대 수와 상관없이 투항한다. 기지가 없는 편은 늘 보급된다. 사건 `cut`·`relieved`·`starve`, 대사 `when: 'cut'`(적 부대가 처음 포위됨).
- 우회의 화면(2026-12-05, 소유자: 규칙이 직관적으로 읽히는지 점검): 방어선(`def.lines`)마다 뒤쪽 구역을 붉은 점선으로 두르고 「여기 서면 ○○ 방어 +3→+1」을 쓴다. 글씨는 구역 안에서 부대가 가리지 않는 칸(`flankSpot`: 제 자리 `label`에 가장 가까운, 오른쪽 두 칸까지 빈 칸)에 놓는다(휴대폰 베를린에서 부대에 가려 잘렸다). 우회된 뒤에는 점선이 사라지고 같은 자리에 「○○ 우회 성공 · 방어 +3→+1」이 남는다(「성공」은 소유자: 이미 끝난 일임을 알려야 한다). 그 순간에는 알림 띠와 기록에 「○○을 우회했다: 방어 +3→+1, 수비대는 물러난다.」(`turnedLine`; 전에는 「수비대가 퇴로를 걱정한다」로 효과가 없었다). 현황의 「우회」 줄은 「뒤 점선 칸에 부대가 서면 방어 +3→+1 · 끝까지」(「한 부대만」은 둘 이상은 안 된다는 뜻으로 읽힐 수 있어 뺐다, 소유자) → 「우회 성공 · 방어 +3→+1 · 수비대 물러남」. 우회는 한 번 되면 그 전투 끝까지다(되돌리기만 푼다).
- 보급의 화면(2026-11-15, 「보급선이 어디 있느냐」·「격자 점선과 헷갈린다」·「가장자리 세모가 뭐냐」는 사용자 지적을 거침): 부대마다 기지까지의 길(`WarBattle.supplyRoad`: 가장 짧은 길 가운데 꺾임이 가장 적은 길, 2026-11-30. 그 전에는 탐색이 처음 찾은 길이라 구불거렸다. 그림만이고 보급이 닿는 칸은 그대로)을 옅은 띠와 그 위를 기지에서 부대 쪽으로 흐르는 짧은 획으로 그린다(플레이어 빨강, 적은 적의 색). 고른 부대의 길과 「보급선」 단추를 켰을 때는 굵게. 기지는 판 가장자리의 「보급」 표. 플레이어 부대가 적의 보급을 막고 있는 칸(`supplyShut`, 적의 보급이 닿는 곳만)에는 붉은 빗금, 단추를 켜면 양편의 막힌 칸 전부. 끊긴 부대는 발치에 「포위」 띠. 격자는 점선이 아니라 네 칸이 만나는 자리의 작은 십자다. 2026-12-04(소유자: 「독일군 보급선이 어두운 회색이라 풀숲·회색 타일에 묻힌다, 테두리선이라도」): 흐르는 선 아래에 밝은 테두리(`.cw-supply-rim`)를 깔고 선을 조금 굵게 했다(두 편 모두). 같은 날: 포위선(`pocketMarks`)은 부대 말 아래에 그려 발치의 「포위 −n」 표가 선 위에 읽히고, 판 둘레 단추(「다음 부대」·위협·대사·소리·보급선·가장자리 단추)는 먹색 테와 그림자의 솟은 단추, 켜진 토글은 눌려 먹으로 채워진 모양이다(넓은 화면에서는 낮게: 높이 34px).
- `areas: [{ name, tiles: [[행, 열]…], side? }]` — 브리핑이 말하는 땅(돌출부, 그 목, 교두보)을 판 위에 점선 테두리와 이름표로 보인다(`side: 'player'`면 빨강, 기본은 적의 색). 규칙에는 영향이 없다.
- 부대가 올라선 목표 칸은 칸 이름이 가려지므로, 목표 이름을 그 칸의 가장자리에 빨간 이름표로 단다(아래 칸이 비었으면 발치, 아니면 머리).
- `prisoners: true` — 투항한 적이 플레이어 편으로 넘어오지 않고 판을 떠난다(사건 `surrender`의 `gone`). 노획(`captured`)은 그대로 센다.
- 부대의 `arrive: n` — n턴(2 이상)이 시작될 때 제 칸(차 있으면 가장 가까운 빈 칸)에 들어온다. 양편 모두. 그때까지 `b.pending`에 있다. 사건 `arrive`, 대사 `when: 'arrive'`(플레이어 부대가 처음 도착). 화면의 「증원」 줄.
- 역할 `guard`와 `reach: n`(기본 2) — 제자리에서 `reach` 안에 들어온 플레이어 부대(가장 약한, 가까운)를 치러 나왔다가, 없으면 제자리로 돌아간다. `hold`와 달리 포병으로 멀리서 깎이기만 하지 않는다.
- 역할 `field`와 `reach: n`(기본 3, 0이면 제자리, 9면 판 어디든) — 움직이는 적(2026-11-15, 「제자리에서 맞기만 하는 적은 안 된다」는 사용자 지적). 턴마다 갈 수 있는 칸(제자리에서 `reach` 안) 가운데 가장 크게 칠 수 있는 자리를 고른다(`fieldPlan`: 피해 × 2 − 반격 + 격파 6 + 땅의 방어 × 1.5 − 곁에 붙는 다른 플레이어 부대 × 1.2 + 목표 칸 4 − 제자리에서 먼 거리 × 0.3). 칠 상대가 없으면: 포위되었으면 보급 기지 쪽으로 뚫고 나오고, 병력이 절반 아래면 제자리로 물러나 엄폐하고, 아니면 목표에 가장 가까이 온 플레이어 부대에게 두 칸 앞까지 다가선다. 목표 칸에 선 부대는 자리를 뜨지 않는다. 「조국 전선」의 수비 부대는 모두 이 역할이다(목표 수비대는 `reach: 0`, 참호의 사단은 1, 예비·기갑은 3–9). `hold`·`guard`·`hunt`는 내전 게임의 판이 그대로 쓴다.
- `protect`는 거점 하나이거나 목록, `breach: n`(기본 1)곳에 적이 들어서면 진다(`WarBattle.postsOf`). `raid`·`push`는 부대의 `aim: [행, 열]`이 있으면 그리로, 없으면 아직 적이 들지 않은 가장 가까운 거점으로 간다. 거점에 들어선 부대는 거기 머문다.
- `goalsAll: true` — 모든 목표에 플레이어 부대가 함께 서야 이긴다(두 집게가 만남). `goals: []`인 판은 `outlast`와 거점이 있어야 한다(검사기).
- 한 수 `barrage`(표적 곁의 적도 절반의 피해, 반격 없음)와 `sortie`(판 위 어느 적이든 `dmg`, 마지막 병력은 남김, `by`는 사건 글의 주어). 겨누는 한 수인지는 `WarBattle.featAimed`, 예상 피해는 `featPreview`.

- **인물의 한 수(2026-12-02, 소유자 지적: 「주코프와 누구누구가 다 협공 +2」).** 이름 있는 지휘관의 한 수는 한 전쟁 안에서 종류가 겹치지 않는다(`tests/unit/war-feats.js`가 지킨다. 같은 사람이 두 전투에서 같은 종류를 쓰는 것은 된다). 그러려고 더한 종류:

  | 종류 | 규칙 | 값 |
  |---|---|---|
  | `drive` | 행동을 마친 같은 편 부대 하나가 병력을 잃고 그 턴에 한 번 더 행동한다(대상은 같은 편: `featTargets`가 같은 편을 준다, `featPreview().own`). 쓴 부대는 그 턴 끝 | `cost` |
  | `again` | 그 부대 자신이 행동을 마친 뒤에 쓰고 한 번 더 행동한다(`afterAct`, 아직이면 `fresh`) | — |
  | `hug` | 그 편의 다음 차례까지, 적 곁에 붙은 그 편 부대는 떨어진 곳에서 오는 공격과 공습을 받지 않는다(`b.hug`, `hugging`, `targets`·`raidDue`·공습) | — |
  | `ambush` | 숨는다(`u.ambush`). 적의 차례에 사거리 안에 든 첫 적 부대를 그 부대가 치기 전에 먼저 친다(`sprung`, 사건 `ambush`). 걸릴 때까지 이어진다 | `plus` |
  | `regroup` | 그 턴 아직 움직이지 않은 같은 편 모든 부대의 이동 +n | `mv` |
  | `twin` | 그 턴 그 편의 첫 n번의 보통 공격에 피해 +(`b.twin`, `hitParts().twin`) | `plus`, `blows` |
  | `rally` | n칸 안의 같은 편 부대가 잃은 병력을 되찾는다(없으면 `no-wounded`, 사건 `rally`) | `heal`, `reach` |
  | `raid` | `ride`에 더해 그 턴 홀로 선 적을 칠 때 피해 +(`flank`를 그 턴만) | `mv`, `flank` |
  | `charge` | 그 턴 출발한 칸에서 멀어진 칸마다 피해 +1, 반격은 받는다(움직이기 전이면 `still`) | `plus`(상한) |
  | `close` | 적의 기본 방어를 절반만 셈한다(`hitParts().pierce`), 반격은 받는다 | `plus` |

  화면은 종류마다 효과 한 줄(`FEAT_BRIEF`), 장전했을 때의 미리보기(대상 부대 위 「포격·폭격 면함」「이동 3→5」「병력 +2」「매복 +3」), 걸려 있는 상태(「매복 중」「포격 면함」)를 낸다. 한 수를 쓰면 뜨는 배너에는 지휘관의 초상과 이름이 붙고(`cw-moment has-face`), 부대 카드의 「지휘:」 아래에 그 사람의 성향 한 줄(시나리오 `ui.characters[인물 id]`)이 나온다. 이미 나간 판의 한 수를 바꿀 때는 부대의 `editions: { n: { feat } }`로 넣는다(옛 저장은 옛 한 수로 재생). 순간이 달라지는 한 수는 `id`도 새로 주고 그 `feat:<id>` 대사를 따로 둔다. 밸런스 도구의 보통 봇도 새 종류를 쓴다(`scripts/war-balance.js` `turnOf`).

- **빈 자리와 겹침 정리(2026-12-04, 소유자: 「인물 기술 비거나 너무 중복된 것부터 수정해」).** 한 수가 없던 이름 있는 지휘관에게 한 수를 달고, 「조국 전선」 포병 아홉이 모두 `barrage`이던 것을 갈랐다(`barrage`는 로켓포 셋만). 더한 종류:

  | 종류 | 규칙 | 값 |
  |---|---|---|
  | `prep` | 사거리 안의 모든 적이 병력을 잃고(마지막은 남김) 그 적이 선 진지가 1 마모된다. 꺾인 적은 항복할 수 있다. 쏜 부대는 그 턴 끝 | `dmg` |
  | `creep` | 그 턴 포병에서 `reach` 안의 적은 그 편의 공격에 반격하지 못한다(`b.creep`, `curtained`) | `reach` |
  | `spoil` | `reach` 안의 모든 적이 병력을 잃고 다가오는 적 차례에 움직이지 못한다(`u.pinned`, 곁의 부대는 친다) | `reach`, `dmg` |
  | `direct` | 땅의 방어를 셈하지 않고 반격이 없는 공격 | `plus` |
  | `rout` | 곁의 적을 치고 한 칸 뒤로 밀어낸다(뒤가 막혔으면 그대로, 사건 `fallback`의 `pushed`). 반격은 받는다 | `plus` |
  | `trail` | 그 턴 그 편의 부대가 험한 땅을 이동 1로 지난다(`b.trail`, `enterCost`). 쓴 부대는 그 턴 끝 | — |
  | `parley` | 그 턴 꺾인 적은 곁에 `ring` 부대만 있어도 항복한다(`b.parley`, `yields`) | `ring` |

  **못 하는 것의 표시(2026-12-04, 소유자: 「그래픽으로 표시해. 이동 불가 표시와 공격 불가 표시를 만들어두면 좋겠군」).** 말의 왼쪽 위 모서리에 검은 네모와 붉은 사선(`game.js` `statusMarks`·`STATUS`, `war.css` `.cw-status`): 화살표 = 이동 불가(`B.stuck`: `spoil`에 묶인 적), 세모 = 공격 불가(`B.muted`: `creep` 아래 반격 못 하는 적). 여럿이면 옆으로 나란히, 범례에도 그 한 수가 있는 판에서 나온다. 새 금지 상태는 `STATUS`에 그림을 더하고 `battle.js`에 판정 함수를 둔다.

  한 수의 `keeps: true`: 싸우는 부대가 내리는 명령형 한 수(`drive`·`twin`·`regroup`)가 그 부대의 행동을 쓰지 않는다(차파예프·티모셴코·미로노프). 적 기술 `airlift`(`at` 칸을 적이 쥐고 있는 동안 적 차례마다 병력 +`heal`, 항복 없음: 페퍼빌덴브루흐), 에이스 `low`(폭격이 땅의 방어를 1 덜 셈함: 베를린의 포크리시킨, `escort`가 코제두프와 겹쳤다). 측정 봇은 `prep`·`spoil`을 둘 이상 맞을 때, `creep`을 둘 이상이 그 아래서 칠 수 있을 때, `parley`를 꺾인 적 둘 곁에 우리 부대가 있을 때 쓰고, `trail`은 2턴부터 턴 처음에(그 길로 적 곁에 닿는 부대가 둘 늘 때) 쓴다: 1턴에 쓰면 남쪽 집단이 따로따로 닿아 승률이 떨어졌다.

새 행동이 필요하면 `ROLES`에 `{ marches(b, u), act(b, u, turn) }`, 새 한 수는 `FEATS`에 `{ blow | use, targets, beforeMove, block }`을 더한다. 대사의 `with`·`without`(부대 id 하나나 목록): 그 부대들이 출전했을 때만·하지 않았을 때만 말한다(갈림길이 판에서 뺀 부대를 가리키는 대사). 한 수의 `flag`: 그 선택이 없으면 그 부대에 한 수가 없다. 대사 `when`: `start`·`goal`·`flood`·`reserve`·`surrender`·`air`·`turn:N`·`turned:<line>`·`feat:<id>`.

- **적 인물의 기술과 에이스(2026-12-02, 소유자 요청: 적군 인기 인물의 스킬과 소련 공군 에이스의 기술, 액티브·패시브 모두).** 적 부대의 `gift`, 공습의 `ace`, 아군 비행대의 `ace`: `{ id, name, kind, who: [이름, 초상 id], text, history, … }`. 무작위 없음: 늘 작동하거나(패시브), 적힌 조건이 차면 한 번 작동한다(액티브). 한 수와 함께 켜진다(`heroics`). 상태는 있을 때만 생긴다(`b.gifts`, `b.raidCut`, `b.raidOff`, `u.fellBack`): 옛 판의 재생 기록이 그대로여야 하므로.

  | `kind` | 붙는 곳 | 하는 일 |
  |---|---|---|
  | `fanatic` | 적 부대 | 항복 없음, 병력이 줄어도 공격력 그대로 |
  | `stand` | 적 부대 | 항복 없음 |
  | `fortress` | 적 부대 | 받는 피해 −`cut` |
  | `mutual` | 적 부대(군단) | `units` 가운데 서로 붙은 부대는 방어 +`def`, 기술을 가진 부대가 무너지면 사라짐 |
  | `fallback` | 적 부대 | 맞고 버티면 `to` 쪽으로 한 칸 물러남(턴에 한 번) |
  | `twice` | 적 부대 | `turns`의 턴에 두 번 행동 |
  | `snipe` | 적 부대 | 한 번: `range` 안의 `vs` 병종을 반격 없이 먼저 침(+`plus`), 그 턴은 움직이지 않음 |
  | `pick` | 공습 | 정해진 목표에 더해 가장 약한 다른 부대 하나 |
  | `hunter` | 전투기 비행대 | 첫 엄호 뒤 `turns` 턴의 폭격 피해 −`cut` |
  | `nine` | 전투기 비행대 | 첫 엄호는 기체를 잃지 않고 그 뒤 적 공습이 없음 |
  | `escort` | 습격기 비행대 | 폭격 피해 +`plus` |
  | `again` | 습격기 비행대 | 한 번: 출격한 턴에 한 번 더 출격 |

  「조국 전선」 판 9가 더한 비행대 종류: `stairs`(엄호하면 적 전투기가 기체를 둘 잃음), `night`(적 전투기의 영향을 받지 않음). 판 11이 더한 종류: `tally`(엄호를 띄울 때마다 남은 전투의 적 폭격 피해가 `cut`만큼 줄어든다, `b.raidDown`에 쌓임).

  「붉은 전선」 판 6이 더한 종류: `unshaken`(병력이 줄어도 공격력 그대로), `raider`(`vs` 병종에 +`plus`), `pounce`(`rows`·`cols` 안에 선 부대에 +`plus`), `march`(`turn` 턴 내내 이동 +`mv`: 강행군. 2026-12-05 지도 반대편에 나타나던 `outflank`를 대신함). `snipe`는 `vs` 없이 모든 병종, `from` 열 너머만 노릴 수 있다.

  다가오는 적 차례에 작동할 `twice`·`snipe`는 `giftsDue(b)`가 알려 주고 판의 부대 위에 검은 배지(「◆ 이번 턴 두 번 행동」)로 미리 뜬다. 부대 카드·비행대 카드에 이름·인물·설명·근거가 서고, 작동하면 검은 배너와 기록 줄이 나온다. 테스트는 `tests/unit/war-gifts.js`.
### 4.10 게임 밖으로 알리기 `promo`

`{ pitch, picture, events: [사건 id], battles: { [전투 id]: { pitch, picture, terms?: [용어 id], events?: [사건 id] } } }` — 사이트의 다른 곳에서 이 게임으로 들어오는 길. [services/war-promos.js](../services/war-promos.js)가 서버에서 한 번 읽는다.

- **전투 하나의 페이지.** `battles`에 적은 전투마다 `/games/<id>/battle/<battle>/`(routes/redirects.js)가 생긴다. 같은 게임 화면을 그 전투의 제목·설명·공유 그림으로 그리고, `#cwPlay data-battle`이 있으면 화면은 시작 화면 없이 연습(`rehearse`)으로 그 전투를 연다. 저장·보고는 하지 않고 HUD는 숨긴다. 끝나면 「다시 하기·다른 전투·전쟁 전체 하기·결과 공유」. 전쟁 페이지 시작 화면 아래 「전투 하나만 해 보기」가 이 페이지들의 목록이다(`battles` 순서). 개발자 `?battle=<id>`는 그대로 쓴다.
- **커뮤링고 카드.** 사건 페이지는 `events`에 적힌 사건이면 전쟁 전체 카드, 전투의 `events`·`terms`면 그 전투 카드, 인물 페이지는 그 전투판 부대의 `person[1]`이면 그 전투 카드(「이 인물이 나오는 전투」). 한 페이지에 두 장까지, 영어 페이지에는 영어로 공개된 게임의 카드만 나온다(「영어 화면」). 사건 페이지는 짝 용어, 용어 페이지는 짝 사건의 카드도 함께 본다(`promosForAll`). 그림 `picture`는 시나리오 `pictures`의 이름(작은 파일이 있으면 그것).
- **공유 그림.** `og-game.jpg`, `og-<battle>.jpg`(1200×630, `pictureDir` 아래)는 `python3 scripts/war-og-images.py`로 만들어 커밋한다. 제목·날짜·턴·설명이나 그림을 바꾸면 다시 만든다. 사이트 글꼴 파일에는 라틴 글자와 숫자가 없어서 스크립트는 git 기록의 전체 Pretendard를 쓴다. 전투 끝의 「결과 공유」는 휴대폰 공유 시트(`navigator.share`), 없으면 클립보드로 결과 한 줄과 그 전투 페이지 주소를 넘긴다(전투 페이지가 없는 전투는 전쟁 페이지).
- `tests/unit/war-promos.js`가 전투·그림·공유 그림의 존재와 카드 규칙을 지킨다. 적은 용어·사건·인물 id가 커뮤링고에 있는지는 데이터를 바꿀 때 MCP `entries_exist`로 확인한다.

**판이 스스로 말하게(2026-11-15, 사용자 요청: 그래픽·직관성 개선, 글은 적게).**
- **피해의 셈.** `battle.js` `hitParts(b, a, d, mod)`가 한 번의 공격을 부분으로 준다(공격, 병력 비율 `share`, 포위 약화 `weak`, 그 곱 `power`, 협공 `ring`, 측면·명령·병종·한 수의 더함, 적의 방어 `def`·땅 `ground`·포위 `bare`, 합 `total`). `hit`은 그 합이고 `preview`가 `parts`를 싣는다. 화면의 `forecastLine`이 칩 줄로 보인다: 넓은 화면은 적에 포인터를 올리는 동안 판 옆 `#cwForecast`에, 휴대폰은 적을 **처음 누르면 예고, 다시 누르면 공격**(`aimed`, `aimedStrip`).
- **적 곁에서 멈춘다.** `battle.js` `halts(b, u, r, c)`. 갈 수 있는 칸마다 드는 이동력을 구석에 적고, 멈추는 칸 발치에 굵은 막대(`cw-halt-bar`).
- **보이는 알림.** `notice(text)`는 `announce`에 더해 화면 아래 붉은 띠를 3초 띄운다(거절 사유·경고·복사 완료). 못 쓰는 카드는 단추 아래에 사유를 적는다. 눌러서 읽는 설명: 달력 칸, 세기 막대 눈금, 예상 칩.
- **불러오는 동안(2026-12-04, 소유자: 로딩이 끝나기 전에 「새 게임 시작」이 있는 첫 화면이 떠서 저장이 사라진 줄 안다).** 전쟁 페이지는 소개(`#cwSetup`)를 숨긴 채 `#cwLoading`(사이트 표준 `partials/loading-bars`)으로 온다. `game.js`가 저장을 읽은 뒤(`initSetup`) 그것을 치우고, 열린 게임이 없을 때만 소개를 보인다(저장이 있으면 「이어하기」가 이미 올라 있다). `?resume=1`·전투 페이지·옛 판으로 보내는 관문은 소개를 거치지 않는다. 그동안 「전투 하나만 해 보기」도 숨긴다.
- **처음 온 사람의 첫 화면(2026-12-04).** 접근 로그와 플레이 기록으로 본 두 주(소유자 제외): 게임 쪽을 연 실제 브라우저 약 23, 전쟁 게임 페이지 7, 「새 게임 시작」 5, 결정을 하나라도 한 사람 2, 첫 전투 1. 시작한 다섯 가운데 셋이 첫 화면에서 14–47초 만에 나갔다. 그래서 (1) 안내가 켜진 새 게임의 첫 시기는 「장면」이 아니라 「결정」 탭(돌발 사건)으로 열리고(`firstSeason`, `#cwPlay.is-first-season`), 그 시기에는 연표와 부대 목록을 접는다(막대는 선택의 득실이 가리키므로 남김). 장면은 탭 하나 옆이다. (2) 소개 화면(`#cwSetup`)은 표어 바로 아래에 「새 게임 시작」과 저장 안내, 그 아래에 네 단계. (3) 게임 목록(`/games/`, `games.ejs`)의 전쟁 카드는 줄무늬 띠 대신 그 전쟁의 포스터(`gamePage().picture`)를 얹고, 본문 아래에 「전투 한 판만」 줄(첫 네 전투의 그림 타일 + 「전투 n개 모두 →」, 휴대폰은 옆으로 미는 한 줄; `partials/games-war-art.ejs`·`games-war-battles.ejs`, 데이터는 `routes/redirects.js` `listLocals`).
- **하늘 줄의 헛출격 표시(2026-12-04, 소유자가 진 쿠반 두 판: 두 전투기를 한 턴에 함께 띄우고, 엄호보다 습격기를 먼저 띄움).** 전투기 비행대는 습격기 앞에 나란히 그린다(떨어져 있으면 서로 다른 기능으로 읽힌다). 이미 엄호한 턴에 아직 뜰 수 있는 전투기 단추에는 「엄호됨」, 적 전투기 아래로 뜨게 될 습격기 단추에는 「엄호 없음」(`wingBare`, 야간 에이스는 제외)을 붙이고 휴대폰에서도 이 둘은 보인다. 전투기 카드는 엄호한 턴이면 「더 띄워도 공습을 더 막지 못하고 기체만 든다」를 말한다. 「턴 종료 (… 항공 n 남음)」은 엄호한 턴의 전투기를 세지 않는다. 하늘 줄 바탕은 맑은 하늘색(엄호 중이면 더 짙게). 쿠반 판의 방향 표지(「← 노보로시스크」·「크라스노다르 →」)는 판을 가려 뺐다.
- **휴대폰 전장.** 판 위 한 줄 `fieldBar`(턴 · 목표 · 지킬 곳). 판은 화면이 남기는 높이만큼 커진다(칸당 62px까지, `--cw-cols`). 「위협」 단추가 휴대폰에도 나온다. **줄바꿈 없음(2026-12-02, 사용자 지적: 줄이 접혀 판이 2~3줄만 보임).** 판 위아래의 줄은 모두 한 줄이다. `fieldBar`는 접히지 않고 「지킬 곳: 오보얀(빔)·프로호롭카」처럼 쓴다(「끝까지」·「비었음」은 쓰지 않는다, 사용자 결정). 고른 부대 띠(`pickedStrip`)는 이름·한 수 단추·효과·상태·수치가 옆으로 밀리는 한 줄이고 「정보」는 그 끝에 고정된다. 적 부대의 띠는 「다음 턴에 움직인다」만 말하고, 움직임 설명 문장은 「정보」 카드에 둔다. 빈 곳 경고는 짧은 문구 한 줄(`cw-narrow-only`). 단추는 두 줄로 나뉜다: `cw-act-views`(탭 + 위협·대사·소리·보급선)와 `cw-act-orders`(취소·대기·턴 종료). 넓은 화면에서는 두 묶음이 `display: contents`라 예전 한 줄 그대로다. 새 줄·새 단추를 넣을 때 이 한 줄들을 접히게 하지 않는다. 휴대폰에서는 줄마다 여백도 낮게 둔다(탭 26px, 보기 단추 24px, 명령 단추 32px, 하늘 칩 26px).
  - **부대 줄 없음(2026-12-03, 소유자: 부대는 판에서 고르고 줄에서 고르는 사람이 없다).** 판 위의 붉은 부대 칩 줄(`roster`)을 모든 폭에서 없앴다. 「다음 부대」(N)는 넓은 화면에서 「턴 종료」 옆 그대로, 휴대폰은 판 바로 위 띠(`.cw-edges`) 가운데의 「다음 부대 ›」다. 화면 낭독기용 「붉은 부대: 행동할 수 있는 부대 n / m」은 숨은 글(`visually-hidden`)로 판 앞에 남는다. 늦게 오는 부대는 도착 전에는 판에도 줄에도 없었으므로(`b.pending`) 줄로만 고를 수 있던 부대는 없다.
  - **판을 가리지 않는 가장자리 단추(2026-12-03, 소유자: 말풍선과 부대를 가렸다).** `edgeMarks`의 「◀ 독일군 2」·「오룔 역 ▶」는 판 위에 떠 있지 않고 판 틀 바로 위 22px 띠의 왼끝·오른끝에 선다(띠는 휴대폰 「전장」에 늘 있어 판 크기를 재는 `boardRoom`에 들어간다). 이름 고르는 순서는 목표 > 지킬 곳 > 할 일이 남은 우리 부대(「우리 부대 n」) > 적 수.
  - **휴대폰의 「하늘」 한 줄(2026-12-03, 소유자: 쿠반에서 하늘 띠와 카드가 판을 실처럼 줄였다).** 우리 비행대는 짧은 붉은 단추(종류, 에이스는 ◆, 기체는 숫자: 「전투기 ◆3」; ✈·기체 칸·에이스 이름은 넓은 화면에만), 적 비행기는 오른끝의 단추 하나(「✈ 적 2 ▾」, 이번 턴 끝 공습이 맞힐 부대가 있으면 붉은 테)가 누르면 아래 줄로 펼친다(`skyFoesOpen`). 비행대를 고르면 띠에는 그 단추와 적 단추만 남고 적 목록은 접힌다. 항공 카드(`wingInfo`, `.cw-wing-info`)는 휴대폰에서 이름·기체·에이스 머리를 한 줄로 잇고, 「엄호 없음: 피해 −2 · 기체 −2 더」와 「전투기 먼저 (엄호)」, 「판에서 칠 적을 고른다」·「설명」을 짧은 줄로 둔다. 쿠반 390×844에서 하늘 띠 157→32px, 부대 줄 63→0px, 고른 습격기 카드 112→84px; 판 틀 470→631px(아무것도 고르지 않음), 습격기를 골랐을 때 355→544px이고 판(칸 72px 상한 504px)이 늘 다 보인다. 판 폭 식의 빼는 높이는 290px(판 밖 줄들의 합)이라, 줄을 더하면 이 값도 맞춘다. 뒤이어 소유자가 「적 비행기는 접지 말고 다 표시하되 압축적으로, 기존 UI가 좋았다」고 해서 적 비행기는 둘째 줄에 늘 보인다(✈·기체 칸 대신 숫자, 지난 공습 턴은 숨김). 쿠반 하늘 띠 61px.
- **부대 말(소유자 선택 2026-12-03, `battle-marks.js` `unitCounter`).** 위에 이름, 그 아래 왼쪽에 병종 그림(2026-12-20부터 1.25배), 오른쪽에 세로로 위에 공격 숫자·아래에 방패 속 방어 숫자(소유자 선택 2026-12-20: 병종이 한눈에 갈리게 그림을 키우고, 위아래 뜻은 방패가 말한다. 그 전에는 「공격·방어」 한 줄. 방어는 그 자리의 값, 땅이 가리면 노랑·갈색, 드러나면 파랑), 발치에 병력 칸(한 칸이 병력 1, 다섯 칸마다 틈, 한 줄 열 칸, 11 이상은 둘째 줄). 병력 숫자와 아이콘은 말에 없다(정확한 수는 판 아래 띠). 피해 예고도 숫자 없이 칸 색으로만: 칠 대상은 잃을 칸이 빨강(장전한 결정적 한 수는 금색), 대상을 가리키거나 누르는 동안 공격하는 부대의 반격 손실은 주황. 포위된 부대의 「포위 −n」 띠는 칸을 가리지 않게 말 아래 틈에 걸리고, 공습 표지(작은 비행기와 「−n」)도 위 칸 틈에 들어간다. 세 시안(최소형·막대·이단)을 판에서 비교해 막대안으로 정했다. 부대의 `pic`이 제 그림을 고른다(`rocket` 카추샤, `mortar` 박격포, `mg` 기관총, `hq` 사령부 깃발; `glyphs.js` `PICS`·`unitPicture`, 검사기가 `PICS`를 읽는다).
- **작전 탭의 전선 카드 정리(2027-01-01, 소유자).** ① 적 지휘관의 규칙은 두 줄이다: 초상·이름과 검게 채운 특성명 꼬리표(숫자는 줄 끝), 그 아래 규칙 글이 줄 폭 전체로(「특성명: 설명」이 한 줄에 이어져 초상 밑으로 꺾였다). ② 전투 편성의 부대 목록은 빨간 띠 아래에 접혀 있다(`cw-muster-fold`, 띠를 누르면 펼침, 펼친 상태는 다시 그려도 유지). 띠에는 바로 보낼 수 있으면 「사단 +k → 부대」 단추가, 아니면 다음에 합류할 부대와 그 조건이 선다(`musterNext`). ③ 전선의 카드 단추는 그림 옆에 카드의 짧은 이름(`short`)을 쓴다. ④ 설명 팁(`bindTips`, `data-tip`): 단계 단추(「−1 =」「+2 ▲」)와 힘 막대의 칸(사단 블록, 카드·지도자 몫, 결과가 바뀌는 구간, 적의 힘 줄, 눈금)은 마우스를 올리거나 손가락으로 누르고 있는 동안 검은 상자로 무엇인지 말한다. 손가락을 떼면 1.5초 뒤에 사라지고, 0.45초 넘게 누른 것은 물음으로 보아 단추를 누른 것으로 치지 않는다. 막대를 누르면 눈금을 알림으로 읽어 주던 것은 없앴다. 결산·되돌아보기의 막대도 같은 팁을 쓴다.
- **사단의 힘을 바꾸는 갈림길의 그림(2027-01-01, 소유자: 군사전문가 갈림길이 게임 내내 영향을 주는데 글로만 나온다).** 선택지 가운데 하나라도 `D.quality.mods`가 그 선택지의 깃발을 보는 갈림길이면(「붉은 전선」 첫 시기의 「옛 장교를 군사전문가로 쓴다」: 사단 하나의 힘 0.8 → 1.05), 선택지마다 글 아래에 두 줄의 막대를 그린다(`cards.js` `optionForce`): 「이번 시기」와 「다음 시기부터 n시기」, 사단 하나가 블록 하나, 줄 끝에 「사단 6개 × 1.05 = 힘 6.3」. 모든 선택지의 줄이 한 눈금을 쓰므로 오래 가는 이득과 한 시기의 이득(「사단 +1」)이 길이로 견주어진다. 사단 수는 지금 계획의 수(고른 선택지가 더한 것은 뺌)이고 굶주림은 셈하지 않는다. 힘이 오른 줄은 짙은 빨강. 칩은 그대로다(칩만으로는 군사전문가 쪽이 결속 −6뿐이었다).
- **거점 경보(2027-01-01, 소유자: 방문객 기록에서 거점을 비워 1–5턴 만에 진 판이 많았다).** 지킬 곳(`def.protect`)이 비어 있으면 규칙의 `Battle.postsAhead(b, 2)`가 판의 사본에서 적의 차례를 두 번(우리 쪽은 더 명령하지 않는 것으로) 돌려, 그 거점에 들어서는 적 부대와 턴(1: 이번 턴 끝, 2: 그다음 턴), 그 부대가 턴마다 서는 자리를 낸다. 화면(`battle-marks.js`의 `postsAhead`, 명령 하나마다 한 번만 계산)은 이번 턴 끝에 함락되는 거점을 전처럼 `postOpen`의 경보(파란 실선 테, 「○○이 비었다…」, 턴 종료 두 번 누르기)로, 그다음 턴에 함락되는 거점을 `postNear`의 미리 경보(파란 점선 테, 「○○이 비어 있다. △△이 2턴 뒤에 들어온다. 이번 턴에 부대를 보낸다.」, 턴 종료는 한 번)로 알린다. 두 경우 모두 그 적 부대에서 거점까지의 길을 화살표로 긋고(`cw-post-road`, 이번 턴이면 실선·그다음 턴이면 점선) 거점 칸에 「다음 턴」·「2턴 뒤」를 단다. 적의 차례를 다시 보는 동안에는 계산하지 않는다. 그 전의 경보는 「행군하는 적의 이동 범위 안」만 보아서, 모스크바(힘키)처럼 경보가 켜진 턴에는 이미 갈 수 있는 부대가 없거나 경보 없이 함락된 판이 있었다. 거점에 부대가 서 있는 동안은(수비대가 쓰러질 판이어도) 알리지 않는다. `tests/unit/war-posts-ahead.js`가 두 전쟁의 모든 전투에서 턴만 넘기며, 예측이 판을 건드리지 않고 규칙이 실제로 한 것과 같은지 본다.
- **거점을 비우는 이동(같은 날).** 거점에 선 부대를 옮겨 거점이 비면 곧바로 알림 띠에 「○○을 비웠다. △△이 들어서면 이 전투에서 진다.」(`leftPost`, 글 `leftPost.1`)를 띄운다. 막지는 않는다(되돌리기로 무른다). 차리친 7패 중 5판이 1턴에 역의 수비대를 앞으로 보낸 판이었고, 그때는 어떤 적도 역에 닿지 못해 아무 표시가 없었다.
- **적의 차례 재생.** `startReplay`가 턴을 넘기기 직전의 판에서 시작해 `b.events`를 적 부대 하나씩(이동과 그 공격은 한 걸음) 다시 그린다. 화면만의 일이고(`replayOn`이 그리는 동안만 부대의 자리·병력을 되돌려 놓는다) 마지막 장면은 실제 판이다. 누르거나 키를 치면 건너뛰고, 움직임 줄이기 설정이면 재생하지 않는다.
- **첫 전투 안내.** 브라우저가 처음 두는 전투에서 네 걸음(이동, 적 곁, 공격과 협공, 턴)을 판 위 안내로 가르친다(`KEY-basics`). 한 걸음은 플레이어가 그 일을 하면 저절로 넘어간다(적 곁은 첫 공격, 턴은 둘째 턴). 휴대폰에서는 한 줄 띠이고 글을 누르면 펼친다. 그 판의 `lesson`이 있으면 그 앞에 붙는다. 「하는 법」은 접혀서 시작하고 그 안에 도움말 팝업의 「전투」 주제를 여는 단추가 있다.
- **도움말 팝업(`#cwHelp`, 2026-12-02).** 게임 페이지(ejs)가 `<dialog id="cwHelp">` 안에 주제마다 `<section class="cw-rule" data-help="<id>"><h3>제목</h3>…`를 쓴다(지금은 season·front·state·food·score·battle). 모든 판이 함께 쓰는 전투 규칙(협공·투항·보급선·병종·항공)은 여기 「전투」 주제에만 쓰고 판마다의 「임무」에 되풀이하지 않는다. `game.js`가 머리(「닫기」)·주제 메뉴(각 절의 `h3`에서)·본문 칸을 짜고, 시나리오 `glossary`를 마지막 주제 「말뜻」(찾기 칸)으로 붙인다. 한 번에 한 주제만 보이고, 마지막에 읽은 주제로 다시 열린다(전투 중에는 값 없는 여는 단추도 「전투」로, 2026-12-03). 「전투」 주제의 전투 목록은 날짜순이다. 여는 곳은 `data-help-open`을 단 단추(값이 있으면 그 주제): 페이지 아래의 전폭 단추, 위쪽 경로 줄 끝의 「도움말」(560px 아래는 「?」), 전투 「하는 법」의 단추. 새 주제는 ejs에 절 하나를 더하면 메뉴에 들어간다. 휴대폰 전투 「전장」은 경로 줄을 덮으므로 그 위 현황 줄(`fieldBar`) 끝에 「?」가 따로 있다. 팝업이 열린 동안 전투 단축키(Esc·N·E)는 먹지 않는다.
- **전략 지도.** 전선마다의 끝(마지막으로 쥔 도시와 다음 도시 사이)을 수도 둘레의 순서로 이은 전선(`cw-frontline`, 전선이 사방에 있으면 고리), 역사의 전선은 다를 때만 점선. 좁은 화면에서 두 손가락으로 지도를 키운다(틀 너비에서 그림의 2.6배까지). 범례에 전선·쐐기·▲▼.
- **전투의 내 기록.** 이긴 전투의 전공 별과 턴 수 가운데 가장 좋은 것을 `KEY-best`에 두고 「전투 하나만 해 보기」 목록에 보인다.
- 글의 양: 게임 화면에 긴 문장을 더하지 않는다(사용자 지시). 새 표시를 더하면 겹치는 글을 줄인다.
- **판을 가리지 않게(2026-11-30, 사용자 지적).** 끝난 전투는 「작전 지시」·지형 범례·대사를 빼고 판(판정 도장)으로 화면을 옮긴다. 대사 말풍선은 누름을 판으로 흘려보내고, 판을 누르면 그때 나오던 대사들을 접는다. 결정적 한 수는 이름 단추와 「설명」만 보이고, 그 칸 어디를 눌러도 펼쳐지고 다시 누르면(「접기」 포함) 접힌다(다른 부대를 고르면 다시 접힘. 휴대폰은 이름 단추가 아래 띠에 있어 카드에는 「설명」·「접기」만). 첫 전투 안내는 판 위 한 줄(「다음」·×). 휴대폰 전장에서 부대 카드(지휘관·한 수·병종)는 접혀 있고 아래 띠의 「정보」 토글로 연다(열면 짧은 줄들을 이어 붙임). 휴대폰의 「턴 종료」는 「(남은 부대 · ✈항공)」으로 줄인다. 「턴 종료」의 남은 수와 「행동하지 않은 부대」 경고는 아직 움직일 수 있거나 사거리에 적이 있는 부대만 센다(쓰지 않은 한 수는 세지 않음, `hasWork`). 경고 띠는 턴이 실제로 넘어가면 바로 걷힌다. 진행 중 뒤로 가기는 첫 번에 알림만 띄우고 3.5초 안에 한 번 더 누르면 나간다(게임 안을 누를 때 `history.pushState`로 막이를 넣음).
- **뒤로 가기는 취소, 나가기는 단추(2026-12-03, 소유자 요청).** 게임 중 브라우저·휴대폰의 뒤로 가기는 게임을 떠나지 않고 Esc처럼 취소한다: 도움말 닫기 → 적 턴 재생 건너뛰기 → 고른 비행대·한 수·부대 놓기 → 이번 턴 마지막 명령 되돌리기, 되돌릴 것이 없으면 「나가기」를 알려 주는 알림. 나가기는 경로 줄의 「나가기」 단추(휴대폰 「전장」은 경로 줄을 가리므로 턴 줄 「?」 옆에도). 저장되는 전쟁은 바로 나가고, 저장되지 않는 연습 전투는 3.5초 안에 한 번 더 눌러야 나간다(`game.js` `backCancel`·`exitButton`). 연타해도 나가지 않게, 게임 안의 누름(click·keydown)마다 기록 항목을 하나씩 쌓고(최대 40) 뒤로 가기는 하나만 쓴다: 브라우저는 누름 없이 넣은 항목을 건너뛰므로 popstate에서 다시 넣으면 다음 뒤로 가기에 나가 버렸다(소유자 지적).
- **대상은 한 번 누르면 친다(2026-12-03, 소유자: 「모바일로만 게임했는데 두 번씩 누르고 있었다고?!」).** 휴대폰도 PC처럼 판의 대상을 한 번 누르면 친다(맨 공격·장전한 한 수·습격기). 예상 피해는 판의 대상마다 이미 떠 있다. 첫 누름에 띠로 피해 내역을 보이던 `aimedStrip`은 없앴다.
- **휴대폰의 결정 탭(2026-12-04, 소유자: 결정 카드에서 스크롤을 오르내리는 게 불편하다, 탭 안에서는 고정된 한 화면으로).** 720px 이하에서 「결정」 탭은 페이지가 움직이지 않는다(`html.cw-deck-lock`). 결정은 한 번에 하나(`deckAt`, 시기마다 처음 남은 결정): 위에 단계 단추 줄(「사건 1 · 사건 2 · 갈림길」, 고른 것은 ✓, 지금 것은 채움, 결정이 하나뿐이면 없음, 다 고르면 끝에 「작전으로 →」), 그 아래 머리(꼬리표·제목), 사연·그림·조언자 대사는 남는 높이의 상자 안에서만 스크롤(`.cw-deck-read`, 키보드로도 닿음), 선택지는 상자 바닥(주문 띠 바로 위)에 촘촘한 단추(이름·효과 칩 한 줄, 설명 한 줄 아래, 높이의 58%를 넘으면 그 안에서 스크롤). 하나를 고르면 다음 남은 결정으로 넘어가고 그 단계 단추에 초점이 간다. `fitDeck`이 경로 줄 바로 아래에 지표 한 줄이 오게 페이지를 맞추고 결정 상자 높이를 창 높이 − 상자 위치 − 주문 띠 높이로 정한다(창 크기·주문 띠·지표 줄이 바뀌면 다시, 움직임 줄이기 설정의 0.01ms 전이가 끝난 뒤에도 다시). 할 일 칩·「보낸다」의 빠진 결정 안내(`go`)는 스크롤 대신 그 결정을 연다. 넓은 화면은 예전 그대로(사건이 차례로 펼쳐지는 긴 열). 같은 날 고친 것: 탭 화면의 지표 줄에서 경로 줄과 겹치는 칸(`is-crumb`)이 휴대폰 규칙에 다시 보이던 것, 경로 줄 자원이 길면 페이지를 넓혀(390px에서 409px) 휴대폰이 게임 전체를 축소하던 것(이제 줄 안에서 두 줄로 접힘). 360×640에서 첫 시기(안내 띠·「다음 할 일」·빠진 결정 경고까지 뜸)는 사연 상자가 두어 줄로 줄어 그 안에서 스크롤한다.
- **마지막 결정 뒤 「작전」으로 저절로, 탭 넘김 효과(2026-12-30, 비숑).** 디시인사이드 유입 방문자 16명 가운데 5명이 사건·갈림길까지만 누르고 나갔고 그중 4명은 갈림길의 두 선택지를 3~9번 번갈아 눌렀다: 사건은 고르면 다음 장으로 넘어가는데 갈림길은 골라도 화면이 그대로이고 「작전으로 →」는 맨 위 오른쪽에 생겼다. 이제 그 시기의 결정을 다 고르면 곧바로 「작전」이 열린다(`decidedNow`, 모든 폭; 고른 쪽을 잠깐 보이고 넘기던 첫 안은 비숑이 같은 날 뺌, 「결정」 탭에 돌아와 바꿔도 같음; 사건을 고르면 다음 결정이 이미 골라져 있어도 그 결정으로 넘어간다: 다시 고른 사건이 골라 둔 갈림길을 건너뛰어 작전으로 가던 것을 비숑이 같은 날 지적). 「작전으로 →」 단추는 그대로 둔다. 탭이 바뀌면(단추·탭 줄·할 일 칩 어느 길이든, `render`가 앞 탭과 견줌) 화면을 덮은 종이 한 장이 붉은 끝을 끌며 앞 단계 쪽으로 쓸려 나가고(뒤 단계로 갈 때는 왼쪽으로, `is-turn-fwd`/`is-turn-back`, 0.36초; 단계의 칸 자체는 움직이지 않는다) 열린 탭의 채움이 붉은색에서 먹색으로 바뀌며 종이 넘기는 소리가 난다(효과음 `step`, 「다음 시기」의 종이 소리를 0.6배로). 시기의 첫 화면과 새 시기는 넘김 효과가 없고, 움직임 줄이기 설정에서는 소리만 난다. 규칙·판은 그대로다. 같은 날 탭 줄의 모양도 바꿨다(비숑: 밑줄 친 낱말은 탭처럼 보이지 않는다): 탭마다 테두리를 두른 칸이 붙어 서고 열린 탭은 먹색으로 채운다(전투의 「전장·상황」도 같음).
- **작전 지도의 바탕은 처음부터 비트맵만(2026-12-30, 비숑 휴대폰).** 작전 지도가 처음 뜰 때 5초쯤 화면이 깨지고 깜빡였다(한 번 뜬 뒤에는 멀쩡): 비트맵이 그려지기 전까지 바탕 svg(해안·역사 범위·12월 20일에 더한 숲·산맥·습지)가 산 채로 보였기 때문으로 추정한다(`basemap.js` 머리말의 휴대폰 GPU 문제와 같은 꼴). 이제 바탕 svg는 처음부터 숨기고(`.cw-map-frame:not(.no-bitmap) svg.emap-svg`), 비트맵이 실패했을 때만(`no-bitmap`) 다시 보인다. 비트맵이 오기 전에는 지도 칸이 종이색이고 그 위 도시·전선은 그대로다. 이 서버의 크로미움으로는 깨짐을 재현하지 못해 비숑 휴대폰으로 확인해야 한다.
- **휴대폰의 카드 탭(2026-12-04, 소유자: 카드 사용 탭도 한 화면으로).** 「카드」도 같은 `fitDeck`으로 잠근 한 화면이다. 위는 카드 줄 목록(`.cw-card-rows`, 줄 전체가 단추: 이름 · 효과 한 줄(넘치면 말줄임) · 오른끝에 비용 「지휘력 n」 또는 상태 「✓ 씀」·「✓ 서부」(쓴 카드는 붉은 왼테)·「못 씀」(흐림), 높이의 50%를 넘으면 그 안에서 스크롤), 그 바로 아래가 할 일(처음엔 바닥에 두었으나 고른 줄과 너무 멀다는 소유자 지적으로 같은 날 올림), 그 아래가 고른 카드(`cardAt`, 시기마다 첫 카드)의 이름·조언자·효과·설명·증언·주석을 펼친 상자(그 안에서만 스크롤). 할 일: 「쓰기 (지휘력 n)」 또는 「사용함 · 취소」, 못 쓰면 흐린 단추와 그 이유(카드를 골라야 보임), 전선에 보내는 카드(`target: 'front'`)는 「보낼 전선」 단추들(보낸 전선은 채움·✓, 다시 누르면 거둠, 못 보내는 전선은 흐리고 누르면 이유 알림). 휴대폰은 이제 카드 탭에서 바로 전선에 보내고, 작전 탭의 전선 카드 단추도 그대로다. 넓은 화면의 카드 격자는 그대로. 같은 날 고친 결함: 결정 상자의 `display: flex`가 탭 숨김 규칙을 이겨, 「작전으로 →」 뒤 작전 탭 맨 위에 결정 카드가 그대로 남아 넘어가지 않은 것처럼 보였다(이제 결정·카드 상자의 배치 규칙은 그 탭(`[data-tab]`)에서만).

**날씨의 더함, 이어지는 보상(2026-11-15).**
- `weather` 구간의 `numb: { side, atk }`: 그 구간 동안 그 편의 공격이 `atk`만큼 가볍다(`hitParts`의 `numb`, 피해 셈의 칩에 날씨 이름으로). `tiles`는 비워도 된다.
- `groundedName`: `grounded` 턴의 이유(기본 「안개」, 쿠르스크의 「뇌우」).
- `reward.carry: { pressure: -n }`: 그 전투를 `reward.quick` 턴 안에 이겼으면(역사대로 친 것 말고) 다음 시기 그 전선 적의 힘이 n 준다(`engine.js` `carryOf`, 적의 힘 내역에 전투 이름으로).

## 5. 저장, 판과 얼린 옛 판

저장은 `{ version: saveVersion, rules, edition, log }`이고 `restore`가 로그를 명령 하나씩 재생한다. `rules`(엔진의 `RULES`)와 `edition`(시나리오의 `edition`)은 **판 번호**일 뿐이다: 같은지만 보고, 코드와 데이터 어디에도 그 값에 따른 분기가 없다. 돌아가는 코드는 지금 판 하나만 둔다. `restore`는 판 번호가 지금과 다른 저장을 받지 않는다(`null`). 같은 판인데 로그의 명령이 거절되면(판 번호를 올리지 않고 규칙을 바꾼 실수) 그 시기의 처음으로 되돌린 전쟁을 돌려주고, 첫 시기에서 거절되면 `null`이다.

**판과 얼린 옛 판(2026-12-04, 소유자 결정: 「계속 바꿀 게임인데 저장을 그렇게 귀중히 여길 필요 없다 — 최근 7일 안의 저장은 그 버전으로 플레이하게」).** 저장이 재생되는 결과를 바꾸는 변경(규칙, 전투판, 수치, 달력)은 판 번호를 올린다: 한 시나리오의 데이터면 그 시나리오의 `edition`, 엔진·전투 코드면 `RULES`. 옛 판의 저장은 돌아가는 코드가 재생하지 않고, **그 판의 코드를 통째로 얼려 둔 사본**이 이어서 플레이하게 한다.

- **얼리기** `node scripts/war-freeze.js [--rev=<커밋>] [--days=7]`: 그 리비전(기본 HEAD)의 `public/js/war/` 전체, `war.css`·`games.css`, 두 게임 페이지와 `views/public/war/`를 `public/js/war-frozen/<태그>/`·`public/css/war-frozen/<태그>/`·`views/public/war-frozen/<태그>/`에 복사하고(뷰 안의 경로는 고쳐 씀), 페이지마다 지도와 전투 목록을 그 시나리오로 지금 그려 `<id>.locals.json`에 둔다. 목록은 `config/war-frozen.json`(`tag`, `rev`, `frozen`, `until`, 시나리오별 `rules`·`edition`). 얼린 사본은 고치지 않는다. 기한(`until`, 얼린 날부터 7일)이 지나면 서버가 내지 않고, 파일은 `node scripts/war-freeze.js prune`으로 지운다. 배포가 얼린 날보다 늦어지면 `until`을 손으로 늦춘다.
- **관문** [public/js/war-gate.js](../public/js/war-gate.js)(얼리지 않는 공용 스크립트, 게임 스크립트보다 먼저): 게임 페이지가 `data-gate`로 받은 것(저장 키, 지금 판 번호, 살아 있는 얼린 판 목록: [services/war-frozen.js](../services/war-frozen.js) `gateOf`)으로 저장의 판을 본다. 지금 판이면 그대로, 얼린 판의 것이면 `/games/<id>/?v=<태그>`로 보내고, 어느 판도 받지 않는 저장이면 지우고 「게임이 고쳐져 이전 판의 저장은 더 이어 할 수 없습니다. 새 전쟁으로 시작합니다.」 한 줄을 낸다. 얼린 판의 페이지(`?v=`, 라우트가 `frozenPage`로 그 판의 뷰와 시나리오를 렌더, `noindex`)는 제 판의 저장만 받고(나머지는 지금 페이지로), 「이전 판으로 이어 하는 중입니다. n월 n일까지…」를 내며, 「새 전쟁」은 저장을 지우고 지금 판으로 보낸다. 전투 하나의 페이지와 연습은 저장이 없으므로 늘 지금 판이다.
- **얼린 판이 기대는 것.** 사이트 공용 머리·내비·꼬리 partial, 그림·효과음 파일, `war-gate.js`. 그 밖의 코드는 제 사본만 쓴다(지도도 얼릴 때 그린 것). 그래서 얼린 판에는 테스트가 없다: `tests/unit/war-frozen.js`는 목록의 파일이 있고 페이지가 컴파일되는지, 기한이 지나면 내지 않는지, 관문이 저장을 맞는 판으로 보내는지만 본다.
- **플레이 로그.** 얼린 판에서 둔 판은 보고가 와도 저장하지 않는다(204, `isCurrent`).
- **첫 사본 `20261204-13c25e45`.** 세대 1–16과 판 조건을 모두 품고 있던 마지막 코드다. `older: true`라 그때까지의 모든 저장(「붉은 전선」 판 10까지, 「조국 전선」 판 13까지)을 받는다. 기한은 2026-12-11. 그 뒤의 사본은 제 판의 저장만 받는다.

**판을 올리는 순서.** ① 고치기 전에(이미 고쳤으면 `--rev=<배포된 리비전>`으로) `node scripts/war-freeze.js`. ② 엔진·시나리오를 고치고 `edition`이나 `RULES`를 올린다. 옛 값은 남기지 않는다(조건 `rules`·`edition`, 덧씌움 `editions`·`generations`·부대의 `rules`·`from`·`fromEdition`·`untilEdition`, `commandersFrom`·`peopleWhen`은 없어졌고 검사기 `tests/lib/war-scenario-check.js`가 다시 쓰이면 막는다). ③ 골든 마스터를 다시 기록한다(7절). ④ 기한이 지난 사본은 `prune`. 글·그림·화면만 바꾸는 변경은 판을 올리지 않는다(골든 마스터가 그대로 통과한다).

**결정적 한 수의 금색(2026-12-05, 소유자: 「본인 부대에 금색 표시라도 넣어」).** 한 수를 고르면 금색 띠가 판을 가로질러 흐른다(`#cwGoldSweep`, 움직임 줄이기 설정에서는 멈춘 그라데이션). 맞힐 적마다, 그리고 자기 부대를 눌러 쓰는 한 수는 그 부대에 금색 테(`.cw-feat-frame`)가 둘리고, 닿는 칸(`.cw-feat-tile`)도 같은 띠로 칠한다.

**공습은 아군 공격기와 같은 식(2026-12-05, 규칙 17, 소유자: 「같은 병종이 동일한 코드를 공유하고 스킬만 차이가 나도록」).** 판의 `air`는 `dmg`(고정 피해) 대신 `atk`(공격력)을 쓴다. 맞는 부대마다 피해 = `atk` − 그 부대가 선 땅의 방어, 전차 +1, 마지막 병력 1은 남는다(`battle.js` `strikeWeight`: 아군 공격기 `wingPreview`와 적 공습 `raidDmg(b, raid, u)`가 같이 쓴다). 에이스가 깎는 것(`raidCut`·`raidDown`)은 그 뒤에 뺀다. 공격력은 출발 자리에서 전과 같은 피해가 나오게 잡았다(스탈린그라드·쿠르스크 4, 쿠반 이긴 뒤의 쿠르스크 3, 쿠반 3, 하리코프 2, 우파 3). 달라지는 것: 폐허·참호 밖으로 나온 부대는 더 맞고, 전차는 1 더 맞는다. 비행대의 종류 이름(공격기·전투기)은 종류에서 나온다(`wingKind`): 비행대마다 따로 적던 `tag`는 없앴다. 규칙 18(같은 날): 부대가 비행기를 부르는 한 수(`sortie`, 쿠르스크 사령부의 「습격기를 부른다」)도 고정 피해 `dmg` 대신 `atk`로 같은 식을 쓴다.

**깃발을 보는 공습과 승리의 한 줄(2026-12-04, 「조국 전선」 판 17).** `air`의 공습에도 부대처럼 `flag`·`noFlag`를 쓴다: 오지 않는 공습은 전투 상태의 `raidsOff`(번호)에 적히고 `Battle.raidOn(b, raid)`로 묻는다. 전투의 `gain: { title, lines[] }`는 이긴 판의 「승리」 카드 바로 아래에 금빛 보상 카드로 그 승리가 전쟁에 남기는 것을 보인다.

**답이 전투판을 바꾸는 길(2026-12-03, 「조국 전선」 판 12).** 둘이 있다. ① 부대의 `noFlag: 'x'`: 그 깃발이 서지 않은 길에서만 출전한다(`flag`의 반대, `battle.js` `joins`·엔진 `musterOf`). ② 그 시기 갈림길의 답은 그 시기 전투에만 깃발 `choice:<선택지 id>`로 건너간다(엔진 `choiceFlags`, `s.flags`에는 남지 않는다). 같은 시기의 전투(뱌지마·바그라티온·부다페스트)는 `flag: 'choice:concentrate'`처럼 쓴다. 지난 시기의 답은 그 답이 세운 깃발(`flag`)이나 그 깃발이 없음(`noFlag`)으로 본다.


다시 하기: `retryBattle(s)`는 전투에서 진 전쟁을 그 전투의 첫 턴으로(로그를 그 전투를 연 결정까지 자름), `retrySeason(s)`는 시기를 보내 진 전쟁(`defeat` 선, 평가 별이 없는 결말)을 그 시기의 `settle` 바로 앞, 남겨 둔 계획 그대로 되돌린다. 그 사이의 전투도 다시 치른다. 끝난 전투 `s.battles[id]`에는 `result`, `turns`, `turned`, `captured`, `feats`, `held`, `lost`(쓰러진 플레이어 부대 수, 투항해 넘어온 부대는 빼고 판 위에서 일으킨 부대는 셈, `WarBattle.lost`)가 남는다. 

전투 연습: `rehearse(id)`는 역사의 선택으로 그 전투 직전까지 둔 상태를 돌려준다(앞의 전투는 `assume`). 화면은 `?battle=<id>`로 열고, 연습은 저장하지 않는다. 개발자의 `?battle=`은 보고도 하지 않고, 방문객용 전투 페이지(4.10)의 판은 `war_battle_plays`로 보고한다(6절).

## 6. 플레이 로그 수집

실제 플레이로 규칙을 고치려고, 브라우저가 게임의 결정 로그를 서버로 보낸다(2026-10-16).

- **보내는 쪽** [war/ui/report.js](../public/js/war/ui/report.js): 게임 하나가 run(UUID, 저장 옆 `<save 키>-play`에 둔다)이고, 패배 뒤 전투를 다시 하면 attempt가 하나 는다. 저장할 때마다(`save()`) 전쟁이 움직였으면(결산 수·단계·전투 턴·끝난 전투 수가 바뀜) 저장 전체(`{ version, rules, log }`)를 `POST /games/plays`로 보낸다. 페이지를 떠날 때 그 뒤의 결정이 있으면 `keepalive`로 한 번 더. 실패는 버리고 게임은 그대로 간다. 엔딩(`phase: 'done'`, 승리·툴라 함락 모두)만 2·5·15·30·60초 뒤 다시 보내고, 그래도 안 되면 `pending`으로 남겨 다음 방문 때 또 보낸다. 요청에는 `X-War-Play: 1`과 `seq`(보낼 때마다 +1)를 단다.
- **받는 쪽** [routes/war-plays.js](../routes/war-plays.js)·[services/war-plays.js](../services/war-plays.js): CSRF 관문 앞에 붙은 익명 쓰기(학습 측정과 같은 JSON·헤더·Origin 검사, IP당 분당 60). 운영 호스트가 아니거나 봇 UA, `MEASUREMENT_EXCLUDED_IPS`(이 서버·운영자 집 IP, `services/measurement-exclusion.js`)면 저장하지 않고 204. 로그를 서버의 엔진으로 재생해 `turn`·`phase`·`ended`·`outcome`(`won`·`stalled`·`moscow`)·`stars`·`stats`(스탯·곡물·전선 위치)를 정한다. 재생이 안 되는 로그는 400. 같은 run·attempt는 `seq`가 더 클 때만 덮어쓴다. 운영자 세션의 판은 `operator`로 표시해 남긴다. **누가 둔 판인지(2026-12-04, 소유자: 로그인 없이 휴대폰으로 시험한 판을 방문객의 판과 가를 수 없었다, migration 391).** `visitor`는 접근 로그의 `vh=`와 같은 값(주소를 `SESSION_SECRET` 파생 키로 해시, `middleware/visitor-hash.js`)이고 `device`는 브라우저가 스스로 만든 id(localStorage `war-device`, 두 게임과 전투 페이지가 함께 씀)다. 주소가 바뀌어도(휴대폰 망) `device`는 같다. 원 IP·쿠키는 저장하지 않는다. 그 전의 판은 접근 로그가 남아 있던 2026-11-21부터만 `visitor`를 채웠다(로그의 `POST /games/plays` 시각과 판의 `created_at`·`updated_at`을 맞춤).
- **표** `war_game_plays`(migration 367): `(run_id, attempt)` 하나에 마지막 로그. `decisions > replayed`이면 재생이 중간에 멈춘 로그다. 읽기: `scripts/query-db "SELECT run_id, attempt, rules, turn, phase, outcome, stars, decisions, narrow, operator, visitor, device, updated_at FROM war_game_plays ORDER BY updated_at DESC LIMIT 20"`. 한 판을 다시 보려면 `log`를 꺼내 `G.restore({ version, rules, log })`로 재생한다.

- **전투 하나의 판** `war_battle_plays`(migration 378, 2026-11-15): 전투 페이지(4.10)에서 한 판. 전쟁 앞부분은 엔진의 `rehearse`라 전투의 명령(`b:…`, 리허설 로그 뒤)만 `POST /games/plays/battle`로 보낸다(`WarReport.createBattle`). 페이지를 열 때와 「다시 하기」마다 새 run이고 브라우저에는 아무것도 남기지 않는다. 전투 턴이 넘어갈 때·끝났을 때(끝은 몇 번 다시)·페이지를 떠날 때 보낸다. 서버는 `rehearse(battle)`(전투마다 한 번 만들어 둠)에 명령을 재생해 `turn`·`ended`·`result`(`won`·`lost`)·`stats`(끝난 전투의 `s.battles[id]`)를 정한다. 다른 판(얼린 옛 판)의 보고는 저장하지 않는다(204). 거르기·`operator`·`seq` 규칙은 `war_game_plays`와 같다. 읽기: `scripts/query-db "SELECT battle, result, turn, decisions, replayed, narrow, operator, updated_at FROM war_battle_plays ORDER BY updated_at DESC LIMIT 20"`.

## 6.4 밸런스 기준 (2026-12-06, 소유자 결정)

밸런스는 「승률 몇 %」가 아니라 결정과 결과의 관계가 옳은가로 본다. 아래 절들의 측정 도구는 이 기준을 들여다보는 계기다.

- **기준 플레이어.** 판을 읽고 생각하며 두는 사람이 그 전투를 **두세 번째** 둘 때 이기는 것이 좋다. 첫 판에 지는 것은 배우는 과정이고, 생각 없이 두는 사람이 지는 것은 문제가 아니다.
- **단위.** 전투판 하나가 아니라 「전략의 결정 → 편성 → 전투 → 전선」의 사슬. 전투의 난이도는 무엇을 들고 갔느냐와 떼어 재지 않는다.
- **① 역사가 목표를 정한다.** 판마다 목표가 다르다. 역사가 이긴 싸움은 역사대로 보내고 잘 두면 이긴다. 역사가 진 싸움(바르샤바 등)은 지는 것이 보통이지만, **앞 시기를 잘 두어 자원 여유를 얻고 크게 투자한 뒤 전투를 잘 하면 이길 길이 있어야 한다**(야리코미 플레이). 무엇을 보내도 못 이기는 판은 기준에 어긋난다. 역사의 틀린 답(로가초프 한 곳에 모으기)이 어려운 것은 기준대로다.
- **② 결정이 차이를 만든다.** 더 보내면 눈에 띄게 쉬워지고 덜 보내면 어려워진다. 다만 더 보낸다고 반드시 쉬워져야 하는 것은 아니다: 쉬워지지 않는 까닭에 따라 다르다(소유자, 2026-12-06).
- **③ 진 까닭을 안다.** 진 사람이 덜 보내서인지 잘못 둬서인지 가를 수 있고, 그 편성으로 못 이길 판이면 싸우기 전에 화면이 말한다.
- **④ 정답이 하나가 아니고 지름길이 없다.** 이기는 길이 둘 이상이고, 판을 무의미하게 만드는 한 수와 싸우지 않는 부대가 없다.
- **⑤ 전투 하나를 졌다고 전쟁이 끝나지 않는다.** 전쟁은 여러 시기에 걸쳐 기울고 그동안 손쓸 수 있다. 예외는 수도가 걸린 오룔(「붉은 전선」)과 모스크바(「조국 전선」): 역사대로 보내고 져도 그 시기에 전쟁이 끝난다(소유자 결정). 역사의 길에서 하나만 졌을 때 나머지 17개 전투는 전쟁이 이어져 끝 전투까지 간다(2026-12-06 확인). (옐냐: 역사대로 보내고 지면 서부전선이 역사의 선 3에 선다. 2026-12-04 외부 플레이어가 첫 시기에 전쟁을 잃은 세 번은 옐냐 때문이 아니라 서부·북부에 사단을 하나도 보내지 않아서였다: 6.9절.)
- **⑥ 어려움은 개연성에서 온다.** 적 병력 부풀리기가 아니라 배치·부대·지형에서.
- **계기가 대신 보는 것.** 봇 승률은 ②(편성 단계 사이의 차이)와 판을 고친 전후 비교(6.8절), 강한 봇의 가장 빠른 승리는 ④의 지름길, 부대별 비중(6.7절)은 ④의 한가한 부대, 사람 기록(6.9절)은 기준 플레이어 자체(같은 판 둘째·셋째 시도의 승패). ③과 재미는 사람이 두어 봐야 안다.

### 기준에 비춰 본 지금 판들 (2026-12-06, 「붉은 전선」 판 14 · 「조국 전선」 판 20)

봇 승률은 숫자가 아니라 편성 단계 사이의 모양만 읽었다(6.8절 기준표, 편성 116개, 보통 봇 200판). 따져 본 방법: 역사의 길에서 전투 하나만 지게 하기(⑤), 편성마다의 승률(①②), 더 오는 부대가 판에서 한 일을 명령 하나씩 재생해 세기(②의 까닭: 교전한 판의 비율, 첫 교전의 턴, 준 피해, 진 판이 턴이 다 돼서인지 거점을 뺏겨서인지).

- **⑤** 역사의 길에서 하나만 졌을 때 전쟁이 끝나는 전투는 오룔과 모스크바뿐(예외로 결정). 나머지 17개는 끝 전투까지 간다.
- **①** 역사가 진 하리코프(카드 있음 22–31%)·뱌지마(28%)가 역사가 이긴 모스크바(28%)·우파(24%)·오룔(26%)과 같은 수준이다. 끝 전투 베를린은 여유 1 이상이면 카드 없이도 81–92%로 가장 쉬운 축이다(페레코프는 29%). 바르샤바는 기준대로다: 역사의 길과 카드 없는 편성은 0%, 여유 3 이상에 카드를 다 써야 4–9%(탐색 없는 봇이 이기니 길은 있다).
- **② 더 보내도 봇 승률이 그대로인 자리와 그 까닭.**

| 전투 | 더 오는 부대 | 승률 | 그 부대가 한 일 | 까닭 |
|---|---|---|---|---|
| 카잔 | 노동자 연대(여유 6, 카드 없음) | 47 → 42% | 봇이 목표로 끌고 가 스비야시스크를 비움. 거기 세워 두면 99% | 봇이 못 씀(판은 그대로 둠) |
| 우파 | 제24사단(여유 3) | 24 → 24% | 교전한 판 19%, 첫 교전 7턴, 끝까지 강 서쪽(폭파된 철교 앞) | 자리가 막힘 → 판 15에서 고침(제31사단이 여유 3, 제24사단은 여유 6의 강 건너 포격: civil-war-game-editions.md 4.8.9) |
| 우파 | 장갑열차(카드) | 23 → 24% | 판당 0.9번 쏴 피해 0.9(철길 끝에서 강변 진지까지 3칸, 사거리 2) | 닿지 않음 |
| 키예프 | 기병군단(여유 2) | 77 → 78% | 3턴에 강 동쪽·목표에서 7칸에 도착, 교전한 판 22% | 늦고 멂(전과 확대 부대) |
| 심비르스크 | 남쪽 사단(여유 3) | 4 → 5% | 2턴부터 싸워 피해 3.9, 절반은 전사 | 시간이 병목(진 판은 턴이 다 됨, 목표까지 2칸) |
| 페레코프 | 블류헤르 사단(여유 5) | 26 → 29% | 2–3턴부터 싸워 피해 3.5 | 시간과 좁은 지협이 병목 |
| 쿠르스크 | 제6근위군 사단(여유 0, 카드 없음) | 45 → 44% | 2.7번 맞고 86% 전사, 0.1번 침 | 맞고 쓰러지는 자리 |

  쿠반·뱌지마·코르순은 여유로 바뀌는 부대가 없다(사단을 얼마나 보내든 같은 판, 카드만 판을 바꿈). 카잔(카드 있음 7 → 41 → 81 → 96%)·오룔·차리친·모스크바·스탈린그라드·천왕성·바그라티온은 보낸 만큼 오른다.
- **판단이 남은 것.** 카드 하나가 승패를 가르는 판(바그라티온 카드 없음 14% → 있음 72%, 코르순 23 → 70%, 카잔 8 → 41%, 오룔 4 → 26%): ②로 보면 기준대로, 「그 카드가 사실상 필수」로 보면 ④.
- **보지 못한 것.** ③과 ④의 지름길(강한 봇·사람 기록이 필요), 「두세 번째 시도에 이기는가」(사람 기록이 쌓여야).

## 6.5 전투 밸런스 측정 (`scripts/war-balance.js`, 2026-10-18)

전투의 난이도를 재는 손 측정 도구다(테스트가 아니다). 전투마다 역사의 길(엔진 `rehearse`)의 깃발과 여유로 편성하고(식량 1, 정치위원, 카드 있음·없음), 두 플레이어로 둔다.

- **보통 봇(2026-11-15 다시 짬):** 계산 없이 그럴듯하게 두는 사람. 탐색하지 않는다. 포병부터 차례로, 부대마다 몇 가지 수만 견준다: ① 적을 쓰러뜨리거나 항복시키는 공격 ② 받는 것보다 주는 것이 큰 공격 ③ 목표(버티는 판은 거점) 쪽으로, 엄폐가 있고 적 여럿의 손이 닿지 않으며 적의 보급을 막는 칸으로의 전진(제 보급이 끊기는 칸은 피함) ④ 적이 닿는 거점은 비우지 않음. 한 수는 그것으로만 끝낼 수 있거나 목표의 수비대를 칠 때 쓴다. 열 번에 한 번(`--slip`) 둘째·셋째 수를 고른다. 그 전의 보통 봇은 무작위 순서의 부대마다 모든 수를 둬 보고 판 점수가 가장 높은 것을 골랐다(적의 응수도 부대 사이의 순서도 보지 않아 「바보」라는 지적).
- **강한 봇(같은 날 다시 짬):** 앞을 내다보는 보통 봇. 턴마다 한 턴 전체를 열네 가지(`--drafts`)로 짜 보고(첫째는 보통 봇 그대로, 나머지는 더 자주 다른 수를 고름), 적의 응수를 돌린 뒤, 거기서부터 전투 끝까지를 보통 봇으로 여섯 번씩(`--rolls`) 둬 본다. 가장 잘 끝난(이기고, 빨리) 턴을 고른다. 그 전의 빔 탐색(한 턴의 명령 조합을 판 점수로 가지치기)은 `--beam`으로 남아 있다. 전체 측정이 4–5분에서 20초쯤으로 줄었다.
- 여유는 합류하는 부대(`need`)를 통해서만 판을 바꾸므로, 기본은 역사의 길 여유 하나이고 `--margins`로 더 준 여유도 같은 부대 구성이면 한 번만 둔다. 조합마다 작업 스레드(기본은 코어의 절반, `--jobs`)에서 낮은 우선순위로 돌린다(스크립트가 스스로 낮추므로 `nice`를 붙이지 않아도 된다). `--quick`은 보통 봇만(몇 초).
- 쓰는 법: `node scripts/war-balance.js [전투…] [--margins=…] [--runs=…] [--width=…] [--keep=…] [--jobs=…] [--trace] [--scenario=…] [--tune='{"<전투>|*":{"hp":1.3,"atk":1,"def":0}}']`(`--trace`는 강한 봇의 턴별 최선 판, `--tune`은 적 부대의 병력 배율·공격·방어를 바꿔 보는 가정 측정이고 데이터는 건드리지 않는다).
- **속도(2026-12-08).** 측정 시간의 대부분은 봇이 아니라 엔진이 쓴다: 보통 봇이 부대를 옮겨 볼 칸마다 보급(`supplyMap`)을 다시 흘리고, 부대 차례마다 적 부대 모두의 위협 범위(`menace` → `reachable`)를 다시 잰다. 그래서 `reachable`·`menace`는 칸 열쇠(`r * 100 + c`)로 찾는 배열 위에서 돌고, 보급은 판의 한 줄을 수 하나(칸마다 비트 하나)로 놓고 줄 단위로 흘린다(`supplyRows`). 보급로 그림에 쓰는 것(`roads`)은 `supplyRoad`가 물을 때만 칸 하나씩 흘려 만든다(`supplyFlood`, 줄이 30칸을 넘는 판의 보급도 이쪽). 보급 규칙이 두 곳에 있으므로 고칠 때는 둘 다 고친다: `tests/unit/war-supply.js`가 두 전쟁의 보급 있는 판마다 한 판을 두며 명령마다, 그리고 부대 하나를 모든 칸에 세워 보며 둘이 같은 칸을 내는지 본다. 지형이 보급을 건네는지는 판(`def`)마다 날씨별로 한 번만 읽어 두므로, 싸움이 시작된 뒤 `def.map`·`def.terrain`을 제자리에서 고치면 안 된다(통째로 바꾸는 것은 된다). 결과는 그대로다(골든 마스터, 기준표 110개 편성의 승수, 강한 봇의 보고가 전과 같음). 같은 스레드 둘로 기준표 측정이 485초 → 104초, 강한 봇까지의 전체 측정이 512초 → 100초. 봇 쪽에서 결과를 바꾸지 않고 줄일 것은 거의 남지 않았다(칸마다 보급 지도를 한 번만 읽게 해 「조국 전선」 5%쯤). 남은 시간은 봇의 판단 방식에서 온다: 부대 차례마다의 위협 지도(22%), 옮겨 볼 칸마다의 보급(13%, 줄 단위로 바꾸기 전 37%), 엔진의 턴 처리(22%). 위협 지도를 턴마다 한 번만 재면 (보급을 줄 단위로 바꾸기 전 기준) 18% 더 빠르지만 봇이 달라진다(110개 편성 가운데 셋이 제비의 오차를 넘게 움직임: 차리친 여유 −1 10 → 1%, 스탈린그라드 여유 −1 22 → 10%, 예고를리크 여유 3 65 → 80%). 넣지 않았다.

## 6.7 전투판의 짜임새 측정 (`scripts/war-shape.js`, 2026-11-22)

난이도(6.5)가 아니라 판의 짜임새를 재는 손 측정 도구다(한 스레드, 테스트가 아니다). 역사의 길 편성에 카드를 모두 둔 판에서:

- **한 생각 봇.** `sit`(아무도 움직이지 않고 닿는 적만 친다), `rush`(모두 목표로 가장 짧은 길, 길을 막는 적만 친다), `turtle`(버티는 판: 모두 거점으로). 질문이 서 있는 판에서는 셋 다 진다. 하나라도 이기면 한 줄짜리 필승법이 있는 것이다.
- **부대별 비중.** 보통 봇의 판들에서 그 부대가 싸운 판의 비율(치거나 맞거나 포위·항복), 목표·거점에 선 판의 비율, 그 부대를 판에서 뺐을 때의 보통 봇 승률(「빼면 승률」). 거의 싸우지 않고 빼도 승률이 그대로인 부대는 그 자리에 있을 까닭이 없다(「한가함」 표시: 싸움·거점 25% 아래, 승률 차 12%p 안). 보통 봇이 거의 못 이기는 판에서는 우리 부대의 「빼면 승률」이 뜻이 없다.
- **흐름.** 첫 교전의 턴, 턴별 교전 수(걷기만 하는 턴, 이미 끝난 뒤의 턴), 강한 봇 세 판의 턴·손실·안 쓴 부대 수.
- 쓰는 법: `node scripts/war-shape.js [전투…] [--scenario=…] [--runs=100] [--knock=60] [--no-strong] [--json=경로] [--patch=파일.js]`. `--patch`는 시나리오를 받아 메모리에서 고치는 함수 모듈로, 판을 바꿔 보는 가정 측정이다(데이터는 건드리지 않는다). 열네 판 전체는 15분쯤 걸린다. 운영 호스트에서는 `nice`로 한 번에 하나만.
- 봇은 사람이 찾는 지름길을 다 보지 못한다. 강한 봇의 한 판을 명령 하나씩 따라가 보면(`scripts/content/war-shape/trace.js`) 승리의 실제 수순이 보인다: 바그라티온의 「보급 기지 한 칸에 서기」는 그렇게 찾았다. **적의 보급 기지가 한 칸뿐인 판은 그 칸에 닿는 길을 먼저 의심할 것.**

## 6.6 전략 밸런스 측정 (`scripts/war-campaign.js`, 2026-11-02)

전략 층의 난이도를 재는 손 측정 도구다(테스트가 아니다. 도구가 도는지만 `tests/unit/war-balance.js`가 본다: 6.8절). 모든 봇이 같은 유능한 계획(테스트 봇 `plan`을 시나리오 무관하게: 앞 전선 카드는 `historyAt`이나 가장 무거운 전선, 사단을 더하거나 전선을 진정시키거나 다른 카드가 `requires`하는 깃발을 세우는 카드는 지휘력 스탯이 둘째 단계 아래로 내려가지 않을 때, 정치위원은 무거운 전선부터 사단 하나와 함께, 남은 사단은 여유가 가장 작은 전선부터)으로 배분하고, 갈림길·돌발 사건에 답하는 법만 다르다.

- **답하는 봇:** `history`(역사대로), `opposite`(역사와 다른 첫 선택지), `random`, `lookahead`(그 시기의 모든 답 조합을 시기 끝까지 보내 보고 가장 나은 것: 전쟁에 지지 않음 → 역사 대비 도시 → 스탯·곡물 조금), `rollout`(답마다 남은 전쟁을 역사의 답으로 끝까지 굴려 본 끝), `이름:p`(그 봇이 p의 몫만큼 무작위로 답함). 시험 삼아 굴리는 판의 전투는 늘 역사대로 이긴 것으로 친다(답을 전투 운이 아니라 전쟁으로 고르게).
- **전투(`--battles`):** `history`(기본: 시기 전투는 역사대로 이긴 것, 마지막 전투는 치르지 않고 「끝 전투까지」로 셈), `ordinary`·`strong`(`war-balance.js`의 플레이어가 모든 전투를 치르고 평가 별까지 셈. `ordinary`는 전투도 제비를 뽑으므로 모든 봇이 `--runs`판, `strong`은 전투마다 몇 분).
- **보고:** 판 수, 패배(어느 시기에, 전투에 져서인지 계획으로인지, 계획으로 진 판 가운데 그 시기에 모든 사단·정치위원·앞 전선 카드를 무너지는 전선에 몰면 지켰을 판 — 엔진 `retrySeason`으로 되돌려 봄), 역사 대비 도시 합(평균과 범위), 끝 스탯, 붉은 깃발 훈장 수(`ui.medal`이 있으면), 끝 전투까지 간 판이나 평가 별, 전투별 승리/치른 수. `--trace`는 판마다 끝·답·전투를 한 줄씩.
- **계획(`--plan`, 2026-11-30):** `generic`(기본, 위의 계획)이나 `rehearsal`(시나리오의 리허설 계획, 엔진 `rehearsalPlan`과 `D.rehearsal`). 「조국 전선」은 일반 계획으로는 역사의 답으로도 역사 대비 −29가 나와서(리허설 계획은 0) `--plan=rehearsal`로 잰다.
- 쓰는 법: `node scripts/war-campaign.js [봇…] [--runs=30] [--seed=1] [--plan=generic|rehearsal] [--battles=history|ordinary|strong] [--scenario=…] [--trace]`. 기본(전투 역사대로) 약 3초, `--battles=ordinary --runs=10` 봇 넷 약 30초.

## 6.8 밸런스 기준표 (`scripts/war-baseline.js`, 2026-12-04)

판 하나를 고쳤을 때 다른 판이 덩달아 변했는지 보는 손 측정 도구다(테스트가 아니고 `npm test`·배포에 들지 않는다). 두 전쟁의 모든 전투를, 그 전선의 여유가 데려올 수 있는 모든 편성(`war-balance.js --tiers`: 부대의 `need` 문턱마다 하나, 가장 낮은 문턱 아래 하나, 역사의 길 편성은 「(역사)」; 각각 카드 있음·없음)에서 보통 봇으로 200판씩 두고(`--quick --json`), 승률을 `scripts/war-baseline.json`의 기준과 나란히 낸다. 제비의 오차를 넘게(차이의 표준오차 셋, 그리고 8%p 넘게) 달라진 판에 「◀ 달라짐」을 단다. 스레드 넷으로 1분 남짓.

- `node scripts/war-baseline.js`: 재고 견준다. `--write`: 뜻한 변경 뒤 기준을 다시 기록한다(판을 올릴 때 골든 마스터 `--write`와 함께). `--runs=n`. `--jobs=n`: 스레드 수(기본은 코어의 절반). `--history`: 역사의 길 편성만(빠름, 기록은 안 함).
- **편성마다 재는 까닭(2026-12-06, 소유자: 「단독 전투 밸런스를 그 전투판만으로 계산하면 안 된다」).** 전투의 난이도는 전략에서 무엇을 보냈느냐에 달렸다. 첫 외부 플레이어가 꾸린 판은 역사의 길 편성보다 훨씬 어려웠다(스탈린그라드 봇 14% 대 56%, 키예프 31% 대 57%: 6.9절). 여유가 바꾸는 것은 합류 부대(`need`)뿐이라 문턱마다 하나씩 두면 여유가 만드는 편성은 전부다. 굶주림(`fed`)과 정치위원 없음은 여전히 재지 않는다(늘 `fed: 1`, 정치위원 있음).
- **도구 점검 `tests/unit/war-balance.js`(2026-12-06).** 난이도를 재지는 않고 측정 도구가 지금 규칙에서 도는지만 본다(`npm test`에 든다, 약 7초). 보통 봇이 두 전쟁의 모든 전투를 한 판씩 끝까지 두고, 그 명령을 엔진이 하나도 거절하지 않으며 엔진의 승패가 봇이 본 승패와 같은지(봇의 판 복사 `clone`이 새 전투 상태를 빠뜨리면 여기서 어긋난다), 같은 씨앗이 같은 판을 내는지, 받은 판을 건드리지 않는지. 기준표가 지금 판(`RULES`·`edition`)과 지금의 전투 목록으로 잰 것인지(판을 올리고 `--write`를 잊으면 실패한다). `war-campaign.js`가 두 시나리오에서 끝까지 도는지.
- 첫 기준은 2026-12-04(「붉은 전선」 판 10 열넷, 「조국 전선」 판 13 스물).
- 전투판을 고친 뒤의 순서: `war-baseline.js`로 다른 판이 그대로인지 → 고친 판은 `war-balance.js`·`war-shape.js`로 자세히 → `--write`.

## 6.9 봇 승률과 사람의 결과 견주기 (`scripts/war-humans.js`, 2026-12-06)

보통 봇의 승률이 사람에게도 맞는지 보는 손 측정 도구다. 저장된 플레이 기록(`war_game_plays`·`war_battle_plays`)을 그 판의 엔진으로 재생해, 사람이 받은 바로 그 전투판(그 사람의 배분·카드로 꾸려진 편성)에서 보통 봇을 100판 두고 사람의 승패와 나란히 낸다.

- 쓰는 법: 관리 MCP `sql_read`의 `outPath`로 두 표를 `scripts/content/war-humans/`에 내보낸 뒤(질의는 스크립트 머리에) `nice node scripts/war-humans.js --owner=<소유자 visitor,…>`. 지금 판의 기록은 저장소에서, 옛 판은 얼린 사본의 리비전을 `git archive`로 임시 폴더에 풀어 재생한다. 사본이 지워진 판의 기록은 세기만 하고 뺀다(그래서 판을 얼린 뒤 일주일 안에 돌려야 한다). 약 2분.
- 보고: 전투마다 봇 승률과 사람의 결과, 끝까지 둔 전투의 사람 승수와 「봇 승률대로라면」의 승수, 이긴 판을 진 판보다 높게 매긴 비율(0.5면 동전), 전쟁의 패배(계획·전투)와 진 시기.
- **첫 결과(2026-12-06, 끝까지 둔 전투 15판).** 방문객 한 명 12판 중 4승(봇 승률대로라면 7.1승; 첫 시도 7판 1승, 다시 한 시도 5판 3승), 이긴 판을 높게 매긴 비율 0.50: 봇 승률이 이 사람의 승패를 가르지 못했다(봇 90%인 옐냐를 세 번 지고, 봇 8%인 뱌지마를 첫 판에 이김; 옐냐 세 번은 같은 계획의 다시 하기로, 서부·북부에 사단 0·남서부에 7·안 보낸 사단 3이라 결산 전 예상이 이미 서부 −5·북부 −4였고 첫 번은 턴만 넘겼다). 소유자 3판 3승(봇 40–58%). 판 수가 적어 결론은 아니다. 기록이 쌓이면 다시 돌린다.
- **그래서 봇 승률을 읽는 법.** 같은 판을 고치기 전과 뒤로 견주는 데 쓴다(6.8절). 승률 숫자 자체를 「사람이 이만큼 이긴다」로 읽지 않는다. 보통 봇 승률이 10% 아래인 편성(지금 34개 가운데 9개)은 봇이 길을 못 찾는 것인지 판이 어려운 것인지 그 숫자로는 가를 수 없으므로 강한 봇의 결과와 사람 기록으로 본다.
- **봇이 못 하는 것이 드러난 예(2026-12-06, 「더 보내도 쉬워지지 않는」 편성을 따져 보다가).** 카잔에서 여유 6이 데려오는 노동자 연대는 보통 봇 승률을 올리지 못한다(카드 없이 47% → 42%). 봇이 그 연대를 목표로 끌고 가 스비야시스크를 비우기 때문이고, 연대를 스비야시스크에 세워 두기만 하면 99%다. 봇은 뒤에 남아 거점을 지키는 수를 두지 않으므로, 거점 습격이 걸린 판에서 봇 승률은 사람보다 크게 낮게 나온다. 우파의 「철교 정면」 사단(여유 3)도 봇은 강 앞에 세워 두기만 한다(교전 19%).
- **둘째 방문객의 같은 패배(2026-12-30 기록, 2026-12-31 고침).** PC의 한 방문객이 「조국 전선」 첫 시기에 사건과 갈림길만 답하고 군 10개를 하나도 보내지 않은 채 보냈고(경고는 두 번 눌러 넘김), 옐냐를 같은 계획으로 네 번 연달아 져 매번 모스크바가 떨어졌다. 새로 시작한 판에서는 배치하고 시기 4까지 갔다. 고친 것(소유자 선택): ① 하나도 보내지 않은 계획은 다른 경고보다 먼저 「{단위}을 아직 한 곳에도 보내지 않았다. 전선 카드의 +로 보낸다.」를 띄운다(`sendWarning`의 `unsent`, 글 `sendWarning.9`). ② 전투에서 져 끝난 전쟁의 결말은 「다시 계획하기」가 첫 단추이자 주 단추이고 「처음부터 다시」(전투)가 그 뒤다. 안내 줄 앞에 「보내지 않은 {단위}이 N개 있었다.」(`ui.keptBack`, 글 `renderOutcome.9`). 첫 화면의 이어하기 단추는 하나라, 남긴 것이 있으면 계획으로, 없으면 전처럼 전투로 간다.
- 소유자 기준(2026-12-06): 생각 없이 두는 초보가 지는 것은 문제가 아니다. 초보 흉내 봇(둘째 수를 자주 두는 봇, 사단을 고르게만 나누는 계획)의 패배율은 밸런스 기준으로 쓰지 않는다.

## 7. 골든 마스터

`tests/unit/war-golden.js`(「붉은 전선」, 39판)와 `tests/unit/war-golden-gpw.js`(「조국 전선」, 38판)는 지금 판으로 기록한 전쟁을 명령 하나마다 재생해, 규칙이 정하는 것(예상·결산·전투 상태)의 해시를 기록과 비교한다. 두 게임이 같은 상태를 본다(`tests/lib/war-golden.js`의 `viewOf`: 전쟁 상태, 계획 중에는 예상·결과 띠·소집·위협, 전투 중에는 부대·비행대·사건·한 수·포로). 글은 해시에 넣지 않는다: 한글이 든 문자열은 어디에 있든 빠지므로 `data/war/`의 글을 고쳐도 기록이 그대로다(2026-12-06, 그전에는 결말 제목·적장 특성 이름·별 이름이 해시에 들어 있어 글만 고쳐도 깨졌다). id는 라틴 문자로 쓴다. 봇은 역사·반대·동전·마구잡이·측정 봇의 보통 플레이어와, 끝 시기까지 가는 `playFar`(리허설 계획, 전투 일부는 `assume`)다: 두 게임 모두 끝 시기와 모든 전투판에 닿고 진 전쟁도 있다. 엔진·전투·시나리오의 리팩터링은 해시를 하나도 바꾸지 않아야 한다.

판을 올렸으면(5절) `node tests/unit/war-golden.js --write`·`node tests/unit/war-golden-gpw.js --write`로 지금 판을 통째로 다시 기록한다(기록에는 `scripts/war-balance.js`의 보통 플레이어가 필요하고 재생에는 필요 없다). 기록의 판 번호가 지금 판과 다르면 테스트가 「옛 판을 얼리고 다시 기록하라」며 멈춘다. 옛 판의 기록은 두지 않는다: 옛 판은 얼린 사본이 지킨다. 기록 없이 해시가 달라졌다면 판 번호를 올리지 않고 규칙을 바꾼 것이다. 무엇이 달라졌는지는 실패 메시지가 일러 주는 `--view="<전쟁 이름>:<명령 번호>"`로 그 명령 뒤의 상태를 찍어, 기록한 리비전에서 찍은 것과 diff한다.

해시에 넣는 상태(`viewOf`)를 넓히거나 좁히면 규칙은 그대로여도 해시가 달라진다. 그때는 판을 올리지 않고 `--write`로 다시 기록하되, 기록된 명령(`log`)이 전과 같은지 확인한다.


**화면은 골든 마스터가 지키지 않는다(2026-12-31).** 위 기록은 엔진만 재생하므로 화면 코드(`war/ui/game.js`의 `act`, 단추의 처리)가 전쟁 상태를 바꾸는 버그는 걸리지 않는다. 12-04의 전초전 수정이 「앞 시기에 끝난 전투」를 방금 끝난 전초전으로 잘못 보아, 둘째 시기부터 「보낸다」를 누르면 끝난 앞 전투판이 되돌아와 멈추는 버그가 12-31까지 운영에 있었다(방문객 기록에서 찾음, 새로 고침으로만 넘어감). 그래서 `tests/browser/war-ui.js`가 두 가지를 본다: 둘째 시기를 보내면 그 시기 전투가 열리는가, 그리고 기록된 전쟁 가운데 시기를 가장 많이 거치는 하나를 명령마다 손이 누를 자리(이동은 판의 칸, 공격은 적의 말, 보내기 단추, 턴 종료, 판정 뒤 넘어가기, 「다음 시기로」, 그 밖은 화면의 `act`)로 넣어 매 명령 뒤 화면의 전쟁이 엔진 재생과 같은 자리에 있는가(시기마다 저장에서 다시 이어 하고, 결말에서 첫 화면으로; 게임마다 약 45초). 둘째 시기만 따로 보던 검사와 결말만 따로 보던 검사는 이 통독에 들어가 지웠다. 같은 날 화면이 내지 않는 전투 명령 `undo`를 엔진에서 지웠다(되돌리기는 로그를 잘라 재생하는 `takeBack`; 저장된 플레이 기록 어디에도 없던 명령, 골든 마스터의 봇만 내고 있었다). 화면만 묻는 규칙 함수는 `tests/unit/war-screen-asks.js`가 본다. 기한 지난 얼린 판 열 개도 지웠다(`prune`). 배포 스크립트가 게임 파일이 바뀐 배포마다 `npm test` 뒤에 이 테스트를 돌리고, 실패하면 배포하지 않는다(`scripts/deploy`의 `run_tests_once`, 소유자 결정 2026-12-31; 게임 파일이 안 바뀐 배포는 게임 테스트와 함께 건너뜀).

## 8. 남은 한계

- 영어 화면은 틀만 있고 번역이 없다(위 「영어 화면」).
- 지도는 커뮤링고 사건 지도 바탕(해안선·강)과 세력 범위 문서에 기대므로, 새 전쟁에도 그 문서가 있어야 역사 층이 나온다.
- 한 시기에 전투는 하나다(`turn.battle`). 두 전투가 한 시기에 겹치면 시기를 나눈다(달력, 4.5). 전략 단위 이름은 엔진 안에서 `divisions`·`commissar`로 남아 있다.
- 전선은 허브에서 뻗은 도시 줄이라, 포위(키예프 1941, 스탈린그라드)는 전략 지도가 아니라 전투판에서 보인다(전투의 `supply`).
- 지도 등장 방식·세력 색(`kind`: `white`·`interv`·`central`·`national`)·전투 진영 색(`is-red`·`is-white`)은 CSS가 정한 몇 가지다.
- 그림 어휘: 2차대전의 기본(전차·대전차포·비행기, 철모·약모·방한모, 얼음·눈·진창, 추축국 색과 문장)과 부대 그림 `pic`(`glyphs.js` `PICS`: `rocket` 카추샤, `mortar` 박격포와 병사, `mg` 맥심 기관총과 사수, `hq` 사령부), 문장 `red-star`(세력이 없는 붉은 쪽 화자의 방패), `mihai`(루마니아의 미하이 십자), `nordic-cross`(핀란드), `double-cross`(헝가리: 세 언덕 위의 이중 십자, 2026-12-06)가 있다. 박격포 부대와 핀란드 세력은 아직 시나리오에 없다.
- 검사기가 화면의 어휘(지도 표지·모습·모자·테마)를 `glyphs.js`·`war.css` 소스에서 읽으므로, 새 이름은 그 파일에 더하면 검사도 따라온다.
