# 용어 편집 서비스와 파이프라인 RPC

Migration 179는 용어 근거·주제별 보강 상태·공통 idempotency 영수증을 추가한다.
기존 용어 본문을 변경하거나 근거를 소급 생성하지 않는다. revision은 용어 행과 별칭·관계의
현재 snapshot hash로 계산하므로 예전 SQL 편집도 감지한다.

`data/commulingo/term-editorial-service.js`가 새 용어 작성·수정·검토·보강 상태를 소유한다.
공통 Admin transaction advisory lock 안에서 검증·저장·이력을 처리한다. 수정은
readTermEditorial의 expectedRevision을 요구하고 한 언어만 지정하면 다른 언어를 보존한다.
용어 이름과 별칭의 다른 카드 충돌, 분류·연결 FK, 한 단계 상위 용어 제약을 검사한다.
정의·본문·시기·연도 변경에는 field별 claim/source/locator 근거가 필요하다.
목록은 명시했을 때 교체하며 기존 출처는 새 출처와 함께 보존한다.

submit은 실제 저장 검증을 SAVEPOINT에서 실행한 뒤 롤백하고 pending 제안을 만든다.
review는 사유와 현재 revision을 검사하고 같은 저장 함수로 승인한다. 실패하면 관계·본문·
근거·이력이 모두 롤백된다. `commulingo_person_review_jobs`(옛 leninbot 자동 검토 워커의 lease 표)는 2026-10-05부터 쓰지 않는다.

leninbot은 관리자 MCP `editorial_store`(read/submit/review/enrichment)와 `editorial_pipeline`
(인물·절·용어 공통 validate/submit/review/enrichment/note/publish)로 부른다. 공개 HTTP 경로는 없다
(2026-10-05 이전의 `docker exec` stdin RPC 스크립트는 삭제). 새 파이프라인의 모든 mutation은 idempotencyKey를 요구한다.
같은 키·요청은 같은 영수증을 반환하고 다른 요청으로 키를 재사용하면 거부한다.
영수증과 제안·승인은 같은 트랜잭션에서 커밋한다. 작성기의 directApply 값으로 검토를 우회할 수 없다.

배포 전 운영에 마운트되지 않은 worktree와 독립 PostgreSQL에서 검사한다:

```bash
COMMULINGO_ISOLATED_TEST=1 DB_HOST=127.0.0.1 DB_PORT=<isolated-port> \
DB_NAME=commulingo_integrity_test DB_USER=postgres \
node tests/db/commulingo-pipeline.js
```

테스트에는 실제 CommuLingo 테이블 정의와 검증 함수가 필요하고 사용자/운영 데이터는 필요 없다.
동시 제출, pending 비공개, 승인 재실행, 근거, 한영 보존, revision 충돌, FK 실패 롤백과
별칭 충돌을 검사한다. 새 코드로 쓰기를 시작하기 전에 179를 적용하고 RPC 파일을 배포한다.
Python의 term_editorial_service와 legacy_shared_budget은 준비 이후 활성화한다.
파이프라인은 draft → 작업군별 하루 한 건 canary → live 순으로 전환한다.
운영 frontend 재시작은 기존 `scripts/deploy --restart` 절차를 사용한다.

인물·절·용어 근거 배열은 개수 상한 없이 검증한다. 많은 근거를 이유로 거절하지 않으며, 각 항목의 출처·필드·인용 형식과 변경 사실의 지원 여부는 계속 검사한다.

`publish`는 새 편집 파이프라인의 원자적 반영 명령이다. 요청의 target/action/id/fields/sources를
정렬·ASCII JSON으로 정규화한 SHA-256과 `approvedPatchHash`가 일치해야 한다.
`review`에는 approve 결정과 사유, 독립적으로 확인한 citation/source/quote/finding checks가 필요하다.
기존 submit/review 저장 함수를 하나의 외부 트랜잭션 안에서 실행하고, 선택적 원 제안 대체·작업 메모·
영수증도 함께 커밋한다. 어떤 부분이라도 실패하면 공개 내용·제안·이력·영수증 전부 롤백된다.
같은 요청의 재실행은 revision 재검사 전에 영수증을 반환한다. 이 명령은 관리자 MCP와 frontend
파이프라인 submit 단계에만 있으며 공개 HTTP API나 LLM 도구로 노출하지 않는다. Python 검토 artifact도 같은 수정안 해시에 묶인다.

## 인물과 용어의 관계 — migration 403 (2026-12-20)

`commulingo_term_people`에는 용어와 인물의 짝만 있어서, 이 표를 옮겨 가는 쪽(leninbot 지식그래프)은 「…와 연관된 인물이다」밖에 쓸 수 없었다(12,016건). 403이 사건-인물 표와 같은 꼴의 칸을 더했다.

- `relation_ko`·`relation_en`: 그 인물이 용어에서 맡은 몫을 한 줄로(120자, 「1946년 결의로 작가동맹을 단속」). 「관련 인물」처럼 관계를 말하지 않는 표현은 쓰지 않는다.
- `note_ko`·`note_en`: 덧붙이는 한 문장(600자, 선택). relation 없이는 둘 수 없다.
- 두 언어를 함께 쓰거나 함께 비운다(CHECK 제약).
- 쓰기: MCP `registry_edit` `term_person_relation_set {termId, personId, relation {ko,en} | null, note? {ko,en}}`. 이미 용어의 `people`에 있는 인물만 받고, `null`이면 둘 다 지운다. 변경마다 `term_person` 리비전 한 줄(`<termId>/<personId>`).
- 읽기: `term_get`의 `peopleRelations`, `dataset_rows term_people`의 네 칸.
- 용어 revision에는 들어가지 않는다(revision 계산은 짝과 순서만 본다. 403 적용으로 기존 revision이 바뀌지 않는다). 용어 편집에서 `people` 목록을 바꿀 때 남는 인물의 행은 지우지 않고 순서만 고친다(전에는 모두 지우고 다시 넣었다).
- 용어 편집으로도 쓴다(2026-12-20): `fields.peopleRelations [{personId, relation {ko,en}, note? {ko,en}}]`. 편집이 `people`에 새로 넣는 인물마다 하나씩 있어야 하고(없으면 거부, 오류가 빠진 인물을 댄다), 이미 연결된 인물의 것도 고칠 수 있다. 목록에 없는 인물, 한 언어만 쓴 것, 「관련 인물」류 표현은 거부한다. 규칙과 안내문은 DB 없이 읽히는 `data/commulingo/term-person-relation.js` 한 곳에 있고 `editorial_store` 설명이 인용한다. leninbot 용어 도구와 파이프라인 작성자 스키마(`commulingo/people.py`)에도 같은 칸이 있다.
- 기존 12,016건은 2026-12-20에 용어 글과 인물 소개만 근거로 한 번 채웠다(10,596건, DeepSeek V4.1 Flash, 작업물 `scripts/content/term-person-relations-20261220/`). 글에 관계가 나오지 않는 1,274건 등 1,420건은 비어 있다.
- 화면에는 아직 쓰지 않는다.
- `portrayed`(마이그레이션 407, 2026-12-31): 작품 항목이 그 사람을 보여 준다는 표시. 인물 페이지 「작품」 절이 읽는다. 쓰기·규칙은 [작품 문서](commulingo-works.md)의 「등장인물」. 용어 revision 밖이다.

## 분류(종류)와 지역 — migration 286

용어 범주는 '그 용어가 무엇을 가리키는가' 한 축만 나타낸다(`commulingo_term_categories` 18종: 이념·이론, 철학,
사학사·역사 논쟁, 정당·조직, 당 기구·당내 투쟁, 국가·정부, 혁명·봉기·운동, 노동·노동운동, 전쟁·군사, 외교·국제질서,
억압·사법, 경제, 민족·종교, 사회·생활, 성·젠더, 문학·예술, 언론·교육·문화, 과학·기술). 2026-10-29에 당 기구·회의를
정당·조직에서 당내 분파로 옮겨 「당 기구·당내 투쟁」으로 이름을 바꾸고, 사학사(이념·이론에서), 노동(정당·사회·경제·혁명에서),
성·젠더(이론·정당·사회·억압에서), 문학·예술과 과학·기술(문화·과학·언론에서)을 갈라냈다. 범주 이동은 MCP
`registry_edit` `term_category_assign`으로 한다(범주 칼럼만 바꾸므로 용어 리비전·보강 상태는 그대로다).
'어디서'는 `commulingo_terms.region`(`commulingo_term_regions` 8종, nullable FK)이 따로 맡고, 목록에 두 번째 칩 줄로
나온다(검색 엔드포인트 `?region=`). 옛 '한국 정치경제'는 한반도 지역으로, '현대 자본주의'는 연대순 정렬로 대신한다.
정당 자체는 정당·조직, 그 기구·대회·결의는 당 기구·당내 투쟁, 국가 기관·헌법·정권은 국가·정부, 선전 도식·공식 서사·언론은
언론·교육·문화, 노조와 파업은 노동·노동운동, 성을 겨냥한 형법·재판은 억압·사법이 아니라 성·젠더다.

새 용어의 범주·지역은 작성 모델이 고르지 않는다. leninbot `commulingo/classify.py::classify_term`이 Jev choice 두 문항
(`TERM_RULES`, `TERM_REGION_RULES`)으로 채운다. 기준을 바꾸면 그 두 사전과 이 표만 고치면 된다. 286 적용 때는 전 용어
1,310건을 새 기준으로 다시 돌리고, 어느 축이든 신뢰도 0.8 미만인 445건을 정의문으로 재검토했다(130건 수정).
폐기된 범주의 드릴 덱(`/commulingo/drill/terms-<옛 범주>`)은 드릴 허브로 301된다.

## 한 문장 정의(`blurb`) — migration 390 (2026-11-29)

`commulingo_terms.blurb_ko`·`blurb_en`은 용어가 무엇인지 말하는 한 문장이고, `definition`은 그 뒤에 오는 요약만 담는다. 둘은 겹치지 않으며 전체 설명은 `blurb + ' ' + definition`이다. 잇는 곳은 `data/commulingo/term-blurb.js`의 `composeTermText`(문자열)·`termDescription`(`{ko, en}`) 하나뿐이고, 전체 글이 필요한 곳(드릴 문항 인용, 사전·사이트 검색, 링크 검토 본문과 요약, 계보도 노드 설명, schema.org 설명, 최근 갱신 미리보기, 감사 스크립트)은 모두 이것을 거친다. blurb가 빈 용어는 예전과 똑같이 definition만 쓴다.

- 화면: 용어 페이지 머리에서 blurb를 굵게, 줄을 바꿔 definition(`commulingo-term-panel.ejs`, 새 클래스 없음). blurb·definition·본문은 한 링커를 이 순서로 지나므로 첫 언급 링크가 blurb에 걸리면 아래는 평문이다. 한 줄만 필요한 곳(링크 미리보기, 페이지 설명 meta, 용어 목록 카드)은 blurb를 쓰고, 비면 예전 동작(미리보기는 첫 문장, meta·카드는 definition 전체)으로 돌아간다.
- 저장 검사: 사건 blurb와 같은 `event-blurb.js` `blurbProblem`(한 줄·한 문장·물음 아님, 한국어 100자·영어 220자)을 그대로 쓰고, 문장 꼴은 자유(「…이다.」 가능)다. 쓰는 법은 `term-blurb.js` `TERM_BLURB_GUIDE` 한 곳에 두고 `editorial_store` 설명이 인용한다. blurb는 두 언어 모두 있거나 둘 다 비어야 한다.
- 길이: 계약의 `limits.definition`(400/900)은 blurb와 definition을 이은 글에 적용한다. 첫 문장을 blurb로 옮겨도 남는 자리가 늘거나 줄지 않는다. definition은 짧아도 되고, blurb가 있으면 비어도 된다(이은 글이 두 언어 모두 비면 거부).
- 근거: blurb에는 evidence field가 없고 `definition` evidence가 덮는다(blurb를 보내면 field `definition` 근거를 낼 수 있다). blurb를 보내는 update는 글이 어떻게 바뀌든 근거가 필요 없다(2026-11-29 비숑 결정, 내도 된다). blurb 없이 definition만 보내는 update와 모든 create는 예전처럼 definition 근거가 필요하다.
  - 숫자(「2,400」=「2400」)는 저장된 글의 숫자에, `{{…}}` 토큰·URL·따옴표로 묶은 이름(「…」『…』“…”"…"«…»《…》, 닫는 따옴표 안의 끝 마침표는 무시)은 그대로 있어야 한다.
  - 라틴·키릴·한자·가나 낱말은 대소문자를 무시하고 비교한다. 영어는 규칙 활용(-s, -es, -ed, -d, -ing)과 불규칙 과거형(came/come, held/hold 등 표 `EN_IRREGULAR`)을 같은 낱말로 보고, 기능어와 떼어 낸 문장을 여는 대명사(It, They, This, Its …)는 보지 않는다. 그 밖의 소문자 낱말(name, covers, took place 등 새 표현)도 사실을 실을 수 있는 말로 보고 걸러 낸다.
  - 한국어는 어절마다 끝의 조사·어미(`KO_ENDINGS`, 세 겹까지: 담론이기도 → 담론)를 떼어 남는 줄기 중 하나가 저장된 글에 있으면 통과한다. 한 음절 줄기는 저장된 글에서 어절 첫머리여야 한다. 숫자 뒤 단위(1987년을)는 숫자와 함께 비교하고, 확인된 토큰 바로 뒤에 붙은 조사(CIA를, 『자본』을)와 말뜻 없는 말(이다, 그런, 이후 등 `KO_FUNCTION_WORDS`)은 넘긴다. 어미가 마지막 음절에 녹은 용언(세웠다/세운, 넘겼다/넘긴, 이루어졌다/이루어진)은 같은 앞부분 뒤에 같은 초성 음절이 저장된 글에 있으면 통과한다. 과거형(받침 ㅆ, 명사에는 없음)은 앞부분이 한 음절이어도 되지만, ㄴ 꼴은 명사도 ㄴ으로 끝나므로(공간) 앞부분이 두 음절 이상이거나 저장된 쪽이 과거형일 때만 인정한다. 문자 n-gram 비교는 긴 본문 어딘가에 조각이 있으면 새 낱말도 통과시켜 택하지 않았다.
  - 2026-11-29 보정: 재작성안 702건(이미 저장된 23건과 상한 초과 holodomor 제외) 중 478건 통과, 224건 거부. 거부된 토큰은 숫자·고유명사·따옴표가 하나도 없고 모두 새 서술어나 틀 명사(대상은, 이름은, 벌어진 / covers, name, took place 등)였다.
- 리비전·제안: blurb는 다른 localized field처럼 `readTermEditorial`·리비전 스냅숏·pending 제안에 들어가고, `textEdits` 대상(`blurb.ko`)이다. 행 해시로 계산하는 revision은 390 적용 뒤 모든 용어에서 한 번 바뀐다.
- 파이프라인: 보강 계획(`services/commulingo-pipeline/planner.js`)은 blurb만 있는 용어를 정의 공백으로 보지 않는다. leninbot 작성기는 아직 blurb를 만들지 않는다(정의 전체를 `definition`으로 보냄).
