# CommuLingo 참고 문헌 (Reference Library)

전문(full-text) 참고 문헌 문서의 관리 규칙. 문서는 `/commulingo/docs`(목록)와
`/commulingo/docs/<id>`(리더)로 서빙된다. 서빙 코드는
`data/commulingo/docs-store.js` + `routes/commulingo-docs.js` +
`views/public/commulingo-doc.ejs`.

## 구성 (2026-10-08부터 DB)

문헌은 git 파일이 아니라 DB에 있다(마이그레이션 339).

- `commulingo_docs` — 문서 하나에 한 행. `entry`(jsonb)가 예전 manifest 항목(제목·설명·별칭·
  people/terms/events·excerpts…, id·file 제외)이고 `body`가 본문 fragment(아래 형식)다.
- `commulingo_doc_revisions` — 수정·삭제 때마다 교체된 이전 판. 되돌리기는 `restore`.
- `commulingo_doc_redirects` — 예전 manifest의 `redirects`.

서버는 이를 스냅샷(`docs-snapshot.json`)과 해시 이름의 본문 캐시(`docs-cache/`)로 받아
서빙한다(1분 주기). 이 디렉터리에는 이제 이 README만 git에 있다. 작업 디렉터리로
쓰는 `manifest.json`·`<id>.html`은 `scripts/commulingo-docs export`가 만드는 것이며 커밋하지 않는다.

**편집 경로**

- 새 문헌: admin API `POST /docs` 또는 `scripts/import-commulingo-doc.js`(아래 「문서 추가 절차」).
- 메타데이터 한두 칸: admin API `PATCH /docs/<id>`.
- 본문·여러 문헌 일괄 수정(표기 통일 같은 치환 작업 포함):
  ```bash
  scripts/commulingo-docs export scripts/content/<작업>/docs [id ...]   # manifest.json + <id>.html
  # 파일을 고친다(manifest.json 항목을 고치거나 새 항목+본문을 더해도 된다)
  scripts/commulingo-docs put scripts/content/<작업>/docs --dry-run
  scripts/commulingo-docs put scripts/content/<작업>/docs --note "무엇을 왜"
  ```
  put은 바뀐 문서만 쓰고, 문서마다 export 당시 리비전을 확인해 그사이 다른 경로로 고쳐진
  문서는 거부한다(다시 export). 고친 본문은 import와 같은 정화를 거친다. put이 끝나면
  디렉터리를 다시 export해 저장된 상태와 맞춘다.
- 본문 하나 교체(번역 조립기 출력 등): `scripts/commulingo-docs put-body <id> <file.html>`.
- 이력·복원: `scripts/commulingo-docs history <id>`, `scripts/commulingo-docs restore <id> <리비전>`.

모두 운영 컨테이너 안에서 배포된 스크립트로 돈다. 커밋·배포가 필요 없고 1분 안에 반영된다.
작업 디렉터리는 `scripts/content/` 아래에 두면 R2로 자동 보관된다.

문헌을 모음집으로 통합할 때는 이전 항목을 지우고(export한 manifest의 `docs`
배열에서 빼고 `put --delete-missing`, 또는 admin API DELETE), export한 manifest의
`redirects`에 `"이전-id": {"id": "문헌집-id", "anchor": "해당-글-제목-id"}`를
기록한다. 기존 주소는 문헌집의 해당 글로 301 이동하며 한국어·영어 경로와
분할 페이지를 처리한다. 모음집 본문의 글 제목에 그 anchor를 부여하고,
개별 주석·제목의 id와 내부 링크에는 원래 문헌 id를 접두사로 붙여 중복을 막는다.
원문과 개별 서지는 보존한다. 목록·자동 링크·사이트맵에는 모음집만 등록한다.
문헌을 통째로 다른 id로 옮겼을 때는 `anchor`를 빼거나 빈 문자열로 둔다(2026-11-28, 마이그레이션 387). 옛 주소가 새 문헌의
머리로 간다.

사전 항목 페이지에 문헌의 한 글을 원문 상자로 실으려면 manifest 항목에
`"excerpts": {"terms": {"용어-id": "글-제목-id"}}`를 준다(사건은 `"events"`). 그 제목부터 같은
수준 이상의 다음 제목 전까지가 실리고(해제 상자는 제외), 그 글이 부르는 주석이 함께 딸려 온다.
발췌 상자의 글에는 사전 자동 링크를 걸지 않는다(리더에서는 걸린다). 상자 안은 사료 그대로 두고 링크는
리더가 맡는다는 소유자 결정(2026-11-04)이며, 발췌 경로(`docExcerptsFor` → `getCommuLingoDocSection`)가 링커를
거치지 않는 것은 그래서다. 발췌 대상 제목에는 이름 있는 id를 준다. 저장할 때 id 없는 제목에 번호 id가 고정되므로
(아래 「저장 시 구조 검사와 제목 id」) 번호가 밀리지는 않지만, 이름 있는 id가 원문과
번역을 잇고 뜻도 드러낸다. 항목의 주제가 짧은 단일 문헌 그 자체면(4월 테제, 에르푸르트 강령) 제목 id 대신
`"*"`를 주어 문서 전체를 싣는다. 용어 페이지는 전문 상자를 상세 본문 **위**에, 일부 발췌는 본문 아래에 놓는다(문헌이 곧 주제인 항목은 독자가 해설보다 원문을 먼저 만나야 한다, 소유자 판단 2026-10-01). 모음집의 한 대목이 곧 그 항목의 주제이면(공포정치 법령 모음 속 혐의자법) 제목 id 대신 `{"heading": "제목-id", "lead": true}`를 주어 그 대목도 본문 위에 놓는다(2026-10-23). 사건 페이지는 둘 다 본문 아래다. 긴 저작(고타강령 비판, 현물세)은 싣지 않고
참고 문헌 링크로 둔다. 다만 항목의 주제가 곧 그 긴 책이면(『단기강좌』) `"toc"`를 주어 책의 목차(h1 부·h2 장)를
전문 상자 자리, 곧 본문 위에 싣는다. 목차 줄마다 리더의 해당 페이지로 이동하고, 길면 「목차 펼치기」로 접힌다.
목차는 리더가 만드는 것을 그대로 쓰므로 따로 적지 않는다. 용어·사건 페이지가 이를 표시한다. 사건에는 그 사건을 시작하거나
끝내거나 규정한 문서 하나만 싣는다. `tests/unit/commulingo-doc-excerpts.js`가
선언된 발췌가 모두 실제 제목을 가리키는지 확인한다.
발췌 상자 안의 id(주석·제목)와 그 상자 안을 가리키는 `#` 링크에는 `x-<문헌 id>-<제목 id>-` 접두사가 붙는다(2026-11-28).
사건 하나에 같은 문헌의 조문·이유서·개정법이 함께 실려도 주석 id가 겹치지 않게 하려는 것이다.

## 저장 시 구조 검사와 제목 id (2026-10-31)

모든 저장(import, `put`, `put-body`, MCP `doc_put`, 인물 id 변경)은 `data/commulingo/doc-structure.js`의
구조 검사를 거친다. 아래 「서두 틀」·「주석 양식」 위반(제목 h1·byline·해제 상자 누락, `notes-list` 누락,
가리킬 곳 없는 주석 번호·↩, 중복 id, 겹친 해제 상자·주석 묶음, 없는 제목을 가리키는 `excerpts`, 없는 id를
가리키는 `anchors`)은 오류다. 경고(저장은 된다): 다른 문헌으로 가는 손 링크(`/commulingo/docs/<id>#…`·`?at=`·`/original`)가
없는 문헌이나 그 문헌에 없는 id를 가리킴(`doc-link-dangling`, 2026-11-28), 주석의 `data-note-kind`가 아래 네 값이 아님,
`noAutoLink`의 글이 본문에 없음(`no-auto-link-unused`). **manifest 항목도 같은 검사를 받는다**(2026-11-04, `doc-entry.js`): 이 README가
모르는 키, `date` 누락·형식 오류, `summary.ko` 누락, `ko`/`en`이 아닌 `docLang`, 아래 열한 가지가 아닌 `kind`
(`doc-kinds.js`의 표), `excerpts`·`anchors`의 형태 오류, 그리고 사전에 없는 `people`/`terms`/`events`·`excerpts`의
id(`ref-unknown`; 사전을 읽을 수 없으면 이 검사만 건너뛴다)가 오류다.
**오류가 하나라도 있으면 저장을 거부한다**(2026-11-04부터. 그 전에는 저장된 판보다 오류가 늘 때만 거부하는 래칫이었고,
그날 저장된 문헌 전체가 오류 0이 되어 전면 규칙으로 바꿨다). 거부 메시지는 이미 저장돼 있던 오류를 「(already stored)」로
표시한다. 꼭 필요하면 `--allow-structure`(MCP `allowStructureIssues`)로 저장하고 note에 이유를 적는다. 저장된 문헌
전체의 현황은 `scripts/commulingo-docs structure`이고, `tests/unit/commulingo-docs-stored-structure.js`가 배포 때 전체를 검사한다.
인물·용어·사건을 사전에서 지우면 그 id를 가진 문헌은 다음 저장이 막히므로(`ref-unknown`) 문헌 entry부터 고친다.

저장되는 꼴도 한 곳(`docs-db.js` `writeDocs`)에서 만든다: 저장된 것과 다른 본문은 정화(`doc-sanitize.js`)를
거치고, 항목은 아는 칸을 검증·정규화(따옴표, id 형식)하되 모르는 칸과 칸 순서는 그대로 두며, `addedAt`을
새로 지어내지 않는다. 서빙용 칸(`id`·`original`·`revision`·`bodySha256`·`modifiedAt`)은 저장하지 않으므로
`doc_get`이 돌려준 `doc`을 그대로 `entry`로 보내도 된다. `restore`만 예전 항목을 그대로 되살린다.

저장할 때 본문의 **outline**도 함께 둔다(2026-11-04, 마이그레이션 377, `data/commulingo/doc-outline.js`): 목차, 제목·주석·해제
상자·주석 묶음의 위치, 쪽 나누기 계획, 원문/번역 전환용 앵커. 리더는 이것을 읽을 뿐 본문을 다시 파싱하지 않는다. 파생
데이터라 리비전에 남지 않고, 본문이 바뀌거나 `tocExclude`가 바뀌면 다시 만든다. 컬럼이 비었거나 다른 본문의 것이면
리더가 예전처럼 직접 파싱한다. 규칙이 바뀌어 전부 다시 만들 때는 `scripts/commulingo-docs outline`(리비전 없이 컬럼만 쓴다).

알려진 한계: `title-not-first`는 `<article>` 바로 아래 첫 요소만 보므로 `<header>`로 감싼 제목은 오류로 나온다. 구조 검사는
`writeDocs` 트랜잭션 안에서 돌아, 여러 문서를 한 번에 `put`할 때 하나만 걸려도 전체가 저장되지 않는다. 리더의 규칙(`labelNotes`·쪽
나누기·목차)을 바꾸면 `doc-outline.js`의 `OUTLINE_VERSION`을 올리고 서버에서 `outline`을 다시 돌린다(올리지 않으면 리더가 옛 outline을 쓴다).

id 없는 h1/h2(첫 h1 제외)에는 저장 시 `sec-N`, h3에는 `sub-N`이 `data-auto-id`와 함께 써 넣어진다.
문단 링크(2026-11-24): id 없는 `p`·`li`·`blockquote`(주석 목록 밖)에는 저장 시 `p-N`이 붙는다. 편집할 때 기존 `p-N`을 지우거나 옮겨 붙이지 않는다 — 밖에 퍼진 `?at=p-N` 링크가 그 문단을 가리킨다. `p-N` 꼴 id를 손으로 쓰지 않는다.
처음 고정되는 문서는 리더가 그동안 서빙하던 번호를 그대로 받으므로 기존 링크가 유지되고, 그 뒤 새 제목은
다음 빈 번호를 받아 기존 id가 밀리지 않는다. 이 번호 id는 원문/번역 전환에 쓰이지 않는다(같은 번호가 두 판에서
같은 절이라는 보장이 없다). 구현 기록(끝남): [dev_docs/archive/commulingo-docs-structure-todo.md](../../../dev_docs/archive/commulingo-docs-structure-todo.md).

## 사건 본문 안 리더 배치

사건 본문 중간에 원문 리더를 놓으려면 해당 문헌의 `excerpts.events`를 먼저
등록하고, 사건의 한글·영문 본문에서 원하는 자리에 독립 문단으로
`[[doc-excerpt:문헌-id]]`를 쓴다. 리더는 그 자리에서 표시되고 사건 말미에는
중복되지 않는다. 위치를 지정하지 않은 리더는 기존처럼 말미에 표시된다.
등록되지 않았거나 중복된 위치 표시는 일반 참고 문헌 링크로 표시한다.

조문·이유서·개정법처럼 한 문헌의 여러 대목이 사건의 서로 다른 맥락에 속하면 문헌을
통째로(`"*"`) 싣지 않는다. 대목마다 제목 id를 주고 `excerpts.events`에 목록으로
등록한 뒤(`{"사건-id": ["조문-id", "이유서-id", "개정-id"]}`), 본문의 각 맥락에
`[[doc-excerpt:문헌-id#제목-id]]`를 놓는다. id 없는 표시는 아직 놓이지 않은 첫 대목을 받는다.
한국어는 번역, 영어는 공개 원문을 보여 주는 기존 언어 규칙을 그대로 따른다.

## 원문 (2026-10-16, 마이그레이션 368)

번역 문헌은 번역 저본인 원문을 `commulingo_doc_originals`에 함께 둔다(문헌 하나에 원문 하나,
`lang`·`body`·`public`·`bibliography`(옛 `source` 칸은 서지의 원문 저본으로 옮기고 마이그레이션 381에서, 옛 `rights` 칸은 서지의 `rights`로 옮기고 388에서 지움), 이전 판은 `commulingo_doc_original_revisions`).
원문은 번역 대조용으로 늘 저장하되, **공개는 저작권이 끝났거나(PD) 공문서·자유 라이선스처럼
게시 근거가 있는 것만** 한다. `public: true`는 서지의 한·영 첫 부분(`anchor` 없는 것) `rights`에
`status`(아래 서지 절)가 없으면 쓰기 경로가 거부한다(2026-11-28).
공개 결정을 적을 때 결정한 사람은 「소유자」가 아니라 사이트 운영자의 공식명으로 「비숑 결정(날짜)」, 영어 「Bichon’s decision」이라 쓴다(2026-11-20). 저작권이 살아 있는 책(현대 연구서·전기)의 원문은
`public: false`로만 저장한다.

- 공개된 원문만 서버 스냅숏에 들어가고 `/commulingo/docs/<id>/original`로 서빙된다. 리더 컨트롤
  바 오른쪽 「원문」/「번역」 칸이 둘을 오간다. 비공개 원문은 서버가 읽지 않는다.
- 원문의 제목 id는 번역과 맞춘다(모음집이면 각 글 h1의 id를 같게) — 같은 자리를 가리키게 하려는 것.
- 편집: `scripts/commulingo-docs export <dir> <id>`가 원문이 있으면 `<id>.original.html`과
  `originals.json`(`lang`·`public`·`bibliography`)을 함께 쓴다. 새 원문은 `originals.json`에
  항목을 더하고 파일을 두면 된다. `put`이 바뀐 원문만 쓰고(리비전 확인), export 때 있던 원문의
  항목을 지우면 원문도 지운다.

- 영어판(2026-10-16): 공개 원문이 있는 문헌만 영어 목록·검색·사이트맵에 나오고, `/en/commulingo/docs/<id>`가 곧 그 원문이다(한국어 번역으로 가는 버튼 없음). 원문의 해제는 `<aside class="doc-editorial" lang="ko">`(라벨 「해제」)와 `lang="en"`(라벨 「Introduction」) 두 벌을 두고(첫 문장에는 무엇의 원문인지만 쓴다), manifest의 `summary.en`·`description.en`은 번역이 아니라 원문 기준으로 쓴다. 영어 사건·인물·용어 페이지는 원문 없는 문헌을 링크하지 않는다(docs-refs.js·linkify.js).
- 원문 서지(2026-11-20): 「원문·편집 정보」/「Source and editing」 상자는 본문에 쓰지 않고 원문 행의 `bibliography`(`{ko: {parts}, en: {parts}}`, 언어별로 따로 쓴 entry 서지와 같은 모양)에서 리더가 그린다. 칸은 `sourceText`(원문 저본), `scope`(수록 범위), `editing`(편집: 맞춤법 유지·기호·OCR 교정), `rights`(저작권), 그 밖에 `originalTitle`·`created`·`published`·`notes`. `rights` 칸에는 원문 행의 `rights`와 같은 뜻을 언어별로 쓴다(원문 행 `rights`는 공개 판단에 쓰여 따로 남는다). MCP `doc_put`의 `original.bibliography`/`bibliographyPath`, 저작권 문구는 `rightsPath`로 파일에서 읽게 한다(손으로 옮기다 글자가 깨진 일이 있었다).
- 섹션 연결: 원문의 제목 id가 번역과 같으면 「원문/번역」 버튼이 읽던 섹션으로 간다. 리더가 자동으로 붙인 id만 제외된다.
- 게시 판단: 공문서, 사후 70년이 지난 저자의 글은 공개. 소유자 결정으로 스탈린 저작·「9평」·「46인 선언」, 안닌 「수하놉카 고문실」(1989)·그네딘 『미궁에서 나오는 길』(1982, 2026-10-16)·비스트롤료토프 「고독의 시험」(1965~1966, 2026-10-17)도 공개(`rights`에 「소유자 결정으로 공개」와 날짜를 적는다). 생존·1956년 이후 사망 저자의 글은 공개하지 않는다.

문서 추가/수정은 **배포·커밋 없이** DB 쓰기만으로 1분 안에 반영된다.
(라우트/뷰/CSS 변경은 `scripts/deploy` 필요.)

## 서두 틀 (필수)

문서 16건이 모두 같은 서두를 쓴다. **새 문서도 반드시 이 배치로 시작한다.**
저자의 글이 어디서 시작하는지 독자가 알아볼 수 있어야 하고, 그 표시가 문서마다
다르면 표시가 없는 것과 같다.

```html
<article>
<h1>문헌 제목</h1>
<p class="doc-byline"><strong>저자</strong>, 원제나 부제</p>
<aside class="doc-editorial">
<p class="doc-editorial-label">해제</p>
<p>이 문헌이 무엇이고 무엇을 다루는지 한두 문단.</p>
<details class="doc-edition"><summary>번역·편집 정보</summary>
<p>저본·번역 범위·교정·표기에 관한 문장(있으면).</p>
<ul>
<li>집필: …</li>
<li>최초 발표: …</li>
<li>번역 저본: …</li>
<li>옮긴이 일러두기(주석 체계, 생략한 부분, 표기 원칙 따위)</li>
</ul>
</details>
</aside>
… 여기서부터 문헌 본문 …
```

- `p.doc-byline` — 저자 또는 기관. 저자가 없는 사료 모음은 발신 주체와 연도를
  적는다("소련 내무인민위원부(NKVD), 작전 지시 여덟 건, 1937~1938년").
  `<strong>`은 저자 부분에만 두고 원제·부제는 쉼표 뒤에 잇는다.
  h1이 이미 저자를 담고 있어도 생략하지 않는다.
- entry `authors` — byline이 지은이(쓴 사람·연설자·기초자·서명자)로 내세운 인물의 id를
  byline 순서로(2026-11-24). 문헌집은 수록 글의 byline을 모두 훑는다. 기관·정당·대회·편집부는
  넣지 않고, byline이 「…의 글로 알려짐」처럼 귀속을 의심하면 넣지 않는다. 카드가 없는 사람도 뺀다.
  `authors`의 id는 저장할 때 `people`에 저절로 더해진다. 화면의 지은이 표기는 byline 그대로이고,
  `authors`는 JSON-LD `author`(Person, 인물 페이지 주소)와 인물 페이지의 「참고 문헌」 순서(쓴 글 먼저)에 쓰인다.
- **해제 길이는 본문에 비례한다.** 해제는 독자가 본문으로 들어가는 문턱이지 본문의
  대용이 아니다. 짧은 문헌(전문·포고·의사록 몇 쪽)은 한 문단, 긴 문헌집이라도
  두세 문단을 넘기지 않는다. 사건 경위·역사적 배경은 사건 카드가 맡는다 — 해제에
  옮겨 적지 말 것(소유자 지적, 2026-09-01: 8천 자 전문 네 편에 3천 자 해제가 달려
  본문 읽을 맛을 떨어뜨렸다).
- `aside.doc-editorial` — 해제 문단이 먼저, 그 아래 접힌
  `details.doc-edition`(「번역·편집 정보」)에 서지 목록과 저본·번역 범위·생략·
  교정·표기 원칙 문장을 둔다(2026-10-16 사용자 결정: 해제가 길어져 이 정보는
  기본으로 접는다). 해제 문단에는 문헌이 무엇이고 무엇을 말하는지만 남긴다.
  목록 항목은 문서에 따라 채택·낭독·발신처럼 바뀌지만 **번역 저본은 언제나 넣는다.**
- 해제와 서지는 엮은이가 쓴 글이지 사료가 아니다. 이 상자 밖으로 나가면
  독자가 명령서가 한 말과 이 사이트가 한 말을 구분할 수 없다.
- 상자 아래 `<hr>`을 두지 않는다. 상자 자체가 경계다.
- 부제를 `h2`로 쓰지 않는다. 목차 첫 줄에 부제가 끼어든다. byline으로 내린다.
- 스타일은 `public/css/commulingo-doc.css`의 `.doc-byline`,
  `.doc-editorial`, `.doc-editorial ul`이 준다. 클래스 이름을 바꾸지 말 것.

### 번역·편집 정보는 entry.bibliography에 (2026-11-20부터)

「번역·편집 정보」의 원본은 entry의 `bibliography` 칸이다(소유자 결정 2026-11-20, 설계
[`dev_docs/commulingo-doc-bibliography.md`](../../../dev_docs/commulingo-doc-bibliography.md)). 리더가 이 칸으로 접힌 상자를 그려 해제 상자 안에 넣고,
본문에 남은 `details.doc-edition`은 그 자리에서 대체한다. 새 문서는 본문 해제 상자에 해제 문단만 쓰고
서지는 `bibliography`에 쓴다. 이전이 끝나기 전까지 본문 상자만 있는 문서도 그대로 보인다.
번역본의 문헌 부분(anchor 없는 part) 상자 마지막 줄은 리더가 붙이는 「인용」이다: 「제목. CommuLingo 참고 문헌. 주소」. 원문 페이지에는 없다(원문은 이 사이트가 아니라 원문 저본의 판본으로 인용한다, 2026-11-20).
같은 칸으로 페이지 JSON-LD `CreativeWork`(원제→`alternateName`, 지은이→`creditText`, 집필·채택→`dateCreated`, 최초 발표→`datePublished`, 저작권→`copyrightNotice`, 번역↔원문은 `translationOfWork`/`workTranslation`)를 만든다.

```json
"bibliography": { "parts": [
  { "originalTitle": "…",
    "created":   { "date": [1914, 2], "text": "1914년 2월~5월" },
    "published": { "date": [1914], "text": "잡지 『프로스베셰니예』 1914년 제4~6호" },
    "sourceText": ["러시아어 원문. … <a href=\"https://…\">러시아어 위키문헌 전자판</a>"],
    "translation": ["번역 방법(예전 editorialNotes)"],
    "translatorNotes": ["주석 체계·생략·표기 원칙"],
    "notes": ["칸에 맞지 않는 문장"] },
  { "anchor": "decree-2", "adopted": { "label": "공포", "date": [1918, 1, 26], "text": "1918년 1월 26일" } }
] }
```

- 칸: `originalTitle` 원제, `alsoKnownAs` 통칭, `author` 지은이, `created` 집필, `adopted` 채택, `published` 최초 발표,
  `sourceText` 번역 저본(원문의 판·권·쪽·출판사, 전자본 링크까지 여기 한 곳에), `scope` 번역 범위, `translation` 번역, `translatorNotes` 옮긴이 일러두기,
  `rights` 저작권, `notes` 자유 문장. **번역 저본은 언제나 넣는다.**
- 값은 글 하나, 또는 `{ text, label }`(문서가 그 줄을 다르게 부를 때, 예: 「공포」「서명」「출전」). 집필·채택·최초 발표는
  `date: [연, 월?, 일?]`을 함께 둔다. 화면은 날짜를 글에서 읽지 않는다.
- `translation` 값은 문장 곁에 번역 기록을 칸으로 둔다(2026-11-24): `from` 옮긴 언어(ISO 639, `ru`·`de`·`zh`·`lzh`…),
  `via` 중역했을 때 거친 번역의 언어(없으면 원문에서 직접), `by` 누가 무엇을 했는지 차례로 `[{ name, role: "translation" | "revision", date? }]`.
  예: `{ "text": "DeepSeek Flash가 러시아어 원문에서 옮기고 2026년 10월 12일 Claude Opus 5.5가 대조 교정했다.", "from": "ru",
  "by": [{ "name": "DeepSeek Flash", "role": "translation" }, { "name": "Claude Opus 5.5", "role": "revision", "date": [2026, 10, 12] }] }`.
  화면은 문장만 보인다. 새 번역은 처음부터 칸을 함께 쓴다.
- `rights` 값은 문장 곁에 공개 근거를 `status`로 둔다(2026-11-24): `publicDomain`(보호 기간 만료, 사망 연도 기준이면 `authorDied`),
  `notCopyrightable`(법령·조약·공문서), `licensed`(공개 라이선스, `license`에 주소), `permission`(권리자 허락),
  `ownerDecision`(보호 여부와 상관없이 비숑 결정으로 공개, `decided`에 날짜 — 선언문·당 문서·마오쩌둥 저작 등). 원문 서지의 `rights`도 같다.
- `notes`(항목명 없는 문단)에는 사이트 안내(「각 글 앞에 저본을 적었다」「원문 쪽에서 볼 수 있다」)나 작업 이력(「두 문헌을 합쳤다」)을 쓰지 않는다. 문헌의 배경·성격 설명은 본문 해제 문단에 쓴다(비숑, 2026-11-20).
- 집필·채택·최초 발표도 목록이다: 한 part에 글이 n편이면(편지 두 통 등) 값도 n개, 글마다 `date`를 따로 둔다. 화면은 한 줄에 줄바꿈으로 잇는다(2026-11-20). 「발신: 런던, 1859년 4월 19일」 같은 문장을 `notes`로 빼지 않는다.
- 글에는 링크와 강조(`a`, `em`, `i`, `strong`, `cite`, `code`, `sup`, `sub`)만 쓴다. 링크는 http(s)·`/`·`#`.
- 문헌집: `parts[0]`(anchor 없음)이 문헌 전체, 수록 글은 그 글 제목의 id를 `anchor`로. anchor가 본문 제목 id에 없으면 저장이 거부된다.

문서 안에서 절마다 엮은이가 덧붙이는 말(사료 모음에서 개별 문서 앞에 붙이는
해제)도 같은 `aside.doc-editorial`을 쓰고, 그 문서의 저본·번역 정보는 같은 상자
안의 `details.doc-edition`에 접어 둔다 — 문헌 모음은 문헌마다 접힌 상자가 하나씩 있다.

## 문헌의 인물 자동 링크와 저장 전 검수

문헌의 인물 링크는 그 문헌의 `people`에 있는 인물만 허용한다. 성 단독 표기는
같은 h1/h2 절에서 전체 이름이 먼저 확인되어야 연결한다. 뒤의 이름으로 앞의 성을
연결하지 않으며, 다른 절로 확인을 넘기지 않는다. 같은 절에 다른 사람이 같은 성으로
등장하면 성 연결을 막는다. 지명·기관명 뒤의 대로/거리/공장/대학/Street/Factory 등은
인물로 연결하지 않는다. 수동 링크는 보존하되 검수에 포함한다.

동명이인이나 미등록 인물은 항목의 `personLinks`에 명시한다. `allowedPeople`을 주면 그 목록이
문헌의 닫힌 출연진이 되어 사전식 자동 링크(아래 열린 문헌 규칙)가 꺼진다. `allowedPeople`을
생략하고 `names`만 주면 문헌은 열린 채로 남고, 매핑은 사전이 못 푸는 이름(동명이인 성,
전체 이름 없이 성만 나오는 인물)을 `people`의 인물에 더해 연결할 뿐이다. 자동 링크가 빠진
이름을 수동으로 잇는 공통 방법은 이것이다: 대상을 `people`에 넣고, 그 표기를 `identity`로 매핑한다.
연결표의 personId는 허용된 기존 인물 ID 또는 `null`(미등록 인물·지명)이다.
`null` 판정은 문헌에 고정되므로, 나중에 그 사람의 카드를 만들어도 저절로 연결되지 않는다. 그래서 인물을
새로 등록하면 그 전체 이름(부칭 포함형·여러 단어 별칭 포함)을 `identity` `null`로 남긴 문헌을 경고로
돌려준다(`docHolds`: upsert CLI 출력·MCP `people_upsert`·관리자 API). 같은 사람이면 personId를 고치고
`people`에 id를 더한다. 성만 같은 `surname`·한 단어 판정은 대개 다른 사람이라 묻지 않는다.
`identity`는 신원이 확인된 전체 이름/고유한 이름, `surname`은 선행 이름 확인이 필요한 성이다.
각 매핑에는 근거 `reason`과 언어 `lang`을 적는다. 특정 절에서만 적용하려면 그 제목의
명시적 `section` ID를 적는다. 문서 전체 이름과 절별 이름이 겹치면 절별 결정이 우선한다.

```json
"personLinks": {
  "allowedPeople": ["yakov-yurovsky"],
  "period": {"start": 1917, "end": 1925},
  "names": [
    {"lang":"ko", "text":"야코프 유롭스키", "personId":"yakov-yurovsky", "kind":"identity", "reason":"저자의 전체 이름"},
    {"lang":"ko", "text":"유롭스키", "personId":"yakov-yurovsky", "kind":"surname", "reason":"같은 절의 전체 이름 확인 후 연결"},
    {"lang":"ko", "text":"니콜라이 소콜로프", "personId":null, "kind":"identity", "reason":"수사관이며 사전의 동명 변호사가 아님"}
  ]
}
```

연대 비교에는 `period`를 쓰고, 없으면 `date`의 연도를 쓴다. 출생이 대상 시기 뒤이거나
사망이 대상 시기 앞이면 검수 경고를 낸다. 회고·역사 서술의 올바른 연결을 유지하기 위해
이 경고만으로 연결을 막거나 저장을 거부하지 않는다.

등록/본문 교체/메타데이터 수정/복원은 공통 DB 저장 경로에서 실제 문헌 렌더러로 검수한다.
`scripts/commulingo-docs put <dir> --dry-run`은 DB를 롤백하고 표현·대상·주변 문장·절·연대
경고를 출력한다. 이를 확인한 뒤 같은 디렉터리를 `put`한다. 이미 등록된 문헌은
`scripts/commulingo-docs audit <id>`로 JSON 보고서를 얻는다. 가져오기 API의 dryRun 응답에도
`linkAudit`가 있다. 관리자 API `POST /docs/<id>/link-audit`는 현재 문헌을 검사하거나
`{"entry": {"personLinks": ...}, "body": "..."}`로 제안된 변경을 저장 없이 검사한다.
보고서는 연결됨/이미 연결됨/성의 선행 이름 없음/미허용 인물/동명이인/지명/명시적 미등록
구분을 포함한다. 후보 1,000건을 넘으면 `truncated`를 표시하며, 나머지 본문도 정책 검사를 계속한다.

검수는 본문이 바뀌었거나 검수가 읽는 칸(`date`·`docLang`·`events`·`noAutoLink`·`people`·`personLinks`)이 바뀐
쓰기에서만 돈다(2026-11-28). 요약·서지만 고친 쓰기는 건너뛴다. 검수가 돌면 그때 본문이 거는 링크 전체(인물·용어·사건·문헌,
`"person:id"` 꼴)를 `commulingo_docs.link_audit`에 남긴다(마이그레이션 387). 그 뒤 문헌은 그대로인데 사전이 바뀌어
링크가 늘거나 줄면(인물 등록, 별칭, 차단 목록, 링크 검토) `scripts/commulingo-docs link-drift [id ...]`(MCP `doc_link_drift`,
한 번에 10편)가 문헌별 `+`·`-`로 보인다. 확인한 뒤 `link-drift --record`가 지금 상태를 새 기준으로 남긴다(리비전 없이 그 칸만).
문헌 전체를 돌면 몇 분 걸리므로 운영 서버에서는 한 번에 하나만 돌린다.

운영 사례 네 건(보즈네센스키 대로, 경비병 우스티노프, 검사 쿠투조프, 신고자 고르시코프)은
`tests/unit/commulingo-doc-person-links.js`에서 다른 절·선행/후행 이름·동명이인·한국어/영어·
인라인 서식·수동 링크·연대 경고와 함께 검사한다. 전역 성 차단은 그대로 유지하며,
문헌에서 성을 다시 허용하려면 이 문헌의 연결표와 선행 신원 확인을 둘 다 거쳐야 한다.

## 문장부호: 줄표는 원문을 따른다

사이트의 다른 산문(인물 카드, 용어 풀이, 사건 본문)에서는 줄표(—)를 쓰지
않는다. 큐레이터가 지어낸 글의 줄표는 한국어 관례가 아니라 기계의 버릇이고,
그래서 저장 단계에서 거부한다(leninbot `commulingo/people.py`의
`_em_dash_problem`).

**참고 문헌은 그 규칙을 따르지 않는다.** 여기 실리는 글은 우리가 쓴 것이
아니라 옮긴 것이고, 러시아어 원문의 тире는 그 문서 자신의 문장부호다. 지어낸
줄표와 옮긴 줄표는 다른 것이므로, 번역 문헌에서는 원문의 줄표를 그대로 둔다
(소유자 판단, 2026-08-09). 흐루쇼프 비밀보고와 스페인 문헌집이 이미 그렇게
실려 있다.

## 문장부호: 따옴표는 국립국어원 기준

한국어 문헌(`docLang: "ko"`)의 따옴표는 사이트의 다른 한국어 산문과 같이
국립국어원 「문장 부호」 규정을 따른다. 인용·대화는 “ ”, 인용 속 인용·강조는
‘ ’다(2026-10-13 사용자 결정). 원문 따옴표 모양(«», „“)은 옮기지 않는다.
`writeDocs`가 저장할 때 `data/commulingo/korean-quotes.js`로 곧은 따옴표를
바꾸므로 손으로 고칠 필요는 없다. 짝이 맞지 않는 곳은 곧은 따옴표로 남는다.
영어 문헌은 바꾸지 않는다.

## 주석 양식 (필수)

문서 13건이 주석을 달고 있고 모두 같은 양식을 쓴다. 본문의 번호는 주석 항목으로
가는 링크이고, 항목에는 부른 자리로 돌아오는 화살표가 달린다.

```html
… 상비군을 없앤다<a class="note-ref" id="ref-3" href="#note-3">[3]</a>. …

<section class="notes" aria-labelledby="notes-heading">
<h2 id="notes-heading">주석</h2>
<ol class="notes-list">
<li id="note-3"><span class="note-text">주석 본문.</span>
  <a class="back-link" href="#ref-3" aria-label="본문으로 돌아가기">↩</a></li>
</ol>
</section>
```

- **`class="notes-list"`를 빠뜨리지 말 것.** 주석 목록의 크기·색·간격이 전부 이
  클래스에 걸려 있어서, 없으면 주석이 본문과 같은 크기로 쏟아진다.
- 번호는 저본이 매긴 것을 그대로 쓴다. 순서대로 다시 매기면 저본이 한 항목을
  건너뛴 곳부터 뒤가 통째로 어긋난다.
- 본문이 부르지 않는 항목(저본이 표제나 발표 경위에 단 주)에는 화살표를 달지
  않는다. 돌아갈 자리가 없는 링크가 된다.
- 같은 주석을 본문에서 두 번 부를 때는 두 번째 참조의 id만 다르게 준다
  (`ref-445-2` → `href="#note-445"`). 돌아오는 화살표는 첫 참조를 가리킨다.
- 장마다 주석 묶음이 따로 있는 문서(『공산당 선언』, 룩셈부르크)는 묶음마다
  `<section class="notes" aria-label="주석">`으로 감싸고 제목은 `<h3>`을 쓴다.
  `notes-heading` id는 한 문서에 하나뿐이어야 하므로 그때는 `aria-label`을 쓴다.
- 주석 목록의 번호는 리더가 그 주석을 부르는 참조의 번호(`[27a]`면 `27a.`)로 찍는다(`docs-store.js`의
  `labelNotes`). 그러므로 참조가 1부터 시작하지 않거나 문자가 붙어도 `start`를 적지 않는다.
- 리더에서 주석 번호는 팝오버다(2026-11-04, `public/js/commulingo-doc.js`): 마우스를 올리면 주석 본문이 번호 아래
  뜨고, 누르면 고정되며(쪽을 떠나지 않는다), 팝오버 안의 「주석 목록에서 보기」가 예전의 이동이다. 그렇게 간 뒤 ↩는
  history로 돌아오므로 같은 주석을 두 번 부른 두 번째 참조로도 돌아온다. 페이지 분할 문헌에서는 다른 쪽에 있는 주석을
  서버가 그 쪽에 숨긴 `<template class="doc-notes-inline">`로 함께 보낸다(`pageNotes`). 스크립트가 없으면 번호는 그대로
  링크다. 같은 `labelNotes`가 `role="doc-noteref"`·`doc-endnotes`·`doc-backlink`(DPUB-ARIA)를 붙이므로 본문에 적지 않아도 된다.
  팝오버는 주석 `<li>`의 내용을 그대로 보여 주므로(↩만 뺀다) 주석 안의 마크업은 짧은 인라인 요소로 둔다.
- 인물·사건·용어 링크 미리보기(2026-11-28): 마우스가 있는 기기에서 본문의 그 링크에 0.3초 머물면 링크 아래에
  이름·연도·한 줄(인물은 카드의 한 줄 소개, 사건은 요약 첫 문장, 용어는 원어·연도와 정의 첫 문장)이 뜬다
  (`public/js/commulingo-link-preview.js`, `GET /commulingo/api/preview/<person|event|term>/<id>`). 사이트 전체(`partials/head`)와 리더가 싣는다(2026-11-28).
  상자를 쓰는 동안 링크의 `title`(브라우저 기본 툴팁)은 뺀다. 누르면 예전처럼 그 페이지가 열린다. 휴대폰 동작은 아직 정하지 않았다.
- 누가 단 주석인지(2026-11-28): 주석 `<li>`에 `data-note-kind`를 준다 — `author`(저자 원주), `source-editor`(저본
  편집자 주), `translator`(옮긴이 주), `site`(이 사이트가 엮으며 단 주). 팝오버 머리가 「주석 3」 대신 「옮긴이 주 3」처럼
  나온다. 없으면 예전처럼 「주석 n」이다. 새 문헌이나 원주와 옮긴이 주가 섞인 문헌부터 단다. 목록(`ol`)에 한 번 주는
  꼴은 읽지 않는다(쪽을 넘어 보내는 주석은 `<li>`만 간다).
- 번역 파이프라인은 스펙에서 주석 문서에 `"notes": true`를 주면 이 양식을
  자동으로 낸다. 본문 문서의 `[N]`도 그때 함께 링크된다.

## 문서 추가 절차

가장 쉬운 방법은 admin API다. 임의의 .html을 fragment로 변환(헤드/스타일/
스크립트 제거, `<article>` 래핑)하고 DB에 등록까지 해준다. 테일넷
allowlist IP에서 (CSRF 면제, `requireAdminIp`로 보호):

```sh
ADMIN=https://leninbot.tail6ecbbc.ts.net:8443/commulingo/admin/api

# 업로드 (?dryRun=1 붙이면 미리보기만, ?force=1로 덮어쓰기)
curl -sS -X POST -H 'Content-Type: text/html' --data-binary @문서.html \
  "$ADMIN/docs?id=my-doc"

# 메타데이터 채우기 ({ko,en}는 언어별 병합, people/tocExclude는 통째로 교체)
curl -sS -X PATCH -H 'Content-Type: application/json' "$ADMIN/docs/my-doc" -d '{
  "title": {"en": "..."}, "description": {"ko": "...", "en": "..."},
  "people": ["yezhov"]
}'

curl -sS "$ADMIN/docs"              # 목록
curl -sS -X DELETE "$ADMIN/docs/my-doc"  # 등록 해제 + fragment 삭제
```

외국어 사료를 DeepSeek로 옮겨 이 디렉터리에 파일로 쓰는 경로가 따로 있다
(leninbot 저장소의 `translation_runtime/archival`). 스펙 하나가 어느
출처의 어느 블록 범위를 옮길지 고정하고, 조립기가 fragment를 만들어 스펙의
`output` 경로에 **덮어쓴다** — `data/commulingo/docs/`가 그 경로다. 이 파일은 더 이상
서빙되지 않으므로 조립 뒤 `scripts/commulingo-docs put-body <id> data/commulingo/docs/<id>.html`로
DB에 넣는다(새 문헌이면 import). 따라서
이 파이프라인이 만든 문서는 손으로 고쳐도 다음 실행 때 되돌아간다. 서두를
바꿀 일이 생기면 파일이 아니라 스펙을 고쳐야 한다:

```jsonc
// leninbot/config/archival_translation/<spec-id>.json
"byline":       "소련 내무인민위원부(NKVD)",           // <strong>로 감싸짐
"bylineNote":   "작전 지시 여덟 건, 1937~1938년",      // 쉼표 뒤에 이어 붙음
"headnote":     ["해제 첫 문단", "둘째 문단"],          // aside 안 <p>들
"bibliography": ["발신: …", "번역 저본: …"]             // aside 안 <ul><li>들
```

**끝난 문서는 스펙에 `"frozen": "사유"`를 넣어 잠근다.** 조립기가 output을
통째로 다시 쓰기 때문에, 스펙이 재현할 수 없는 손질(스펙 밖에서 더한 문서,
손으로 고친 문구)이 공개본에 들어간 뒤의 재실행은 고침이 아니라 되돌림이다.
잠긴 스펙은 `run()`이 사유를 적어 거부한다. 새 문헌 번역은 새 스펙을 만들면
되므로 이 잠금에 걸리지 않는다. `nkvd-operational-orders`가 그렇게 잠겨 있다
(라트비아·그리스 지령 2건이 스펙 밖에서 들어갔고, 두 지령은 전문을 실은 공개
페이지가 없어 스펙으로 재현할 수 없다).

저본이 러시아어가 아니면 스펙에 `"sourceLang"`을 준다(`ru` 기본, `zh`, 그리고 2026-08-31부터
라틴 문자 언어 `en`·`de`·`fr`·`it`). 라틴 문자 저본은 미번역 잔여 검사가 「소문자를 품은
4자 이상 로마자 낱말」만 잡으므로 NATO·ICBM 같은 약어와 첫 등장의 괄호 원문은 통과하고,
용어표는 인물 `familyName.en`·용어 `term.en`(대문자 시작 고유명사꼴)에서 뽑힌다. 이 값이
번역 프롬프트와 검증기를 함께 고른다 — 미번역 잔존을 어느 문자로 찾을지, 번역문이
원문보다 짧아야 하는지 길어야 하는지(러시아어는 줄고 중국어는 늘어난다), 용어집
표면형에 어절 경계를 걸 수 있는지가 언어마다 다르다. 중국어 저본은 인명 표기를
따로 손봐야 한다: 赫鲁晓夫를 그냥 두면 「허루샤오푸」가 나오므로 러시아어·유럽
인명은 스펙의 `glossary.extra`에 원어 발음으로 박아 둔다
(`nine-commentaries.json`이 본보기다).

조립기(`core.assemble`)가 위 서두 틀을 그대로 낸다. 세 필드는 평문이라
링크나 `<em>`은 들어가지 않는다. 마크업이 필요한 서지 항목이 있으면 그
문서는 파이프라인 밖에서 관리해야 한다. 스펙을 고친 뒤
`venv/bin/python scripts/smoke_archival_translation.py --spec <id>`로 조립
결과를 확인할 수 있다(API 호출 없이 도는 오프라인 검사다).

응답의 `toc` 미리보기에 잡티 제목이 보이면 `tocExclude` 정규식을 PATCH로
추가한다. API가 쓴 문서는 DB에 들어가므로 커밋할 것이 없다. 같은 일을 하는 CLI도 있다
(`docker exec -i leninbot-frontend node /app/scripts/import-commulingo-doc.js - --id <id> … < 문서.html`,
옵션은 파일 상단 주석 참조). API·CLI import는 본문을 `data/commulingo/doc-sanitize.js`
허용 목록으로 정화한다(이벤트 속성·`javascript:` 주소·iframe/form/svg 등 제거,
`<img>`의 data: 이미지는 허용). 새 태그·속성이 필요하면 허용 목록에 먼저 추가한다.
그림은 본문에 data: 이미지로 넣지 않고 `public/images/commulingo-docs/<문헌 id>/<내용 해시>.webp`(스캔처럼 webp가 더 크면 원래 형식)로 두고
`src="/images/commulingo-docs/…"`로 건다(커밋·배포 필요). 본문에 넣은 그림은 쪽 크기를 메가바이트로 키우고 링크 처리도 느리게 한다
(2026-12-12 문헌 4편에서 꺼냄, `scripts/content/doc-images-20261212/extract.py`).
`tests/unit/commulingo-doc-sanitize.js`가 저장된 모든 문헌이 정화로 바뀌지 않는지
검사한다. 아래는 수동으로 만들 때의 규칙(자동 변환 출력도 같은 형식이어야 한다).
export한 작업 디렉터리에서 만들고 `put`으로 넣는다.

1. 본문 fragment를 `<id>.html`로 저장한다.
   - 서두는 위의 **서두 틀**을 그대로 쓴다 (제목 → byline → 해제 상자).
     자동 변환·번역 출력도 마찬가지다.
   - `<article>…</article>`로 시작하고, 각주가 있으면
     `<section class="notes" aria-labelledby="notes-heading">…</section>`이 뒤따른다.
   - `<html>`/`<head>`/`<body>`/`<main>`/`<style>` 없이 **본문 마크업만**.
     레이아웃(`<main class="book">` 래퍼, 상단바, 콜로폰)과 타이포그래피는
     템플릿과 `public/css/commulingo-doc.css`가 공통 제공한다. 인라인 스타일 금지.
   - 각주는 아래 **주석 양식**을 따른다. 번호만 적고 링크를 걸지 않으면
     독자가 문서 끝까지 스크롤해 번호를 눈으로 찾아야 한다.
   - 목차는 자동 생성된다: store가 h1(부)/h2(장)를 수집해 제목 바로 아래
     접이식 목차를 만든다. 첫 h1은 문서 제목으로 간주해 목차에서 제외.
     id 없는 제목에는 저장 시 `sec-N`(h3은 `sub-N`)이 고정되고, 이미 id가 있으면 그대로 쓴다.
     따라서 fragment에 목차를 직접 넣지 말 것. 인쇄면 마커처럼 목차에서
     빼야 할 h1/h2가 있으면 manifest 항목의 `tocExclude`(정규식 문자열 배열)에
     제목 텍스트 패턴을 추가한다. 한 쪽 분량(`PAGE_TARGET_TEXT`)보다 긴 절은 그 아래
     단계의 제목도 리더 목차에 들어간다(id가 있는 것만, 주석 묶음·해제 상자 안은 제외).
     용어·사건 페이지에 빌려주는 목차는 h1·h2만이다.
2. (export한) `manifest.json`의 `docs` 배열에 항목을 추가한다. **배열 어디에 넣어도 된다.**
   표시 순서는 `date`로 정한다 — `docs-store.js`의 `sortByOriginalDate`가
   매니페스트를 읽을 때 한 번 정렬하므로, 목록 페이지의 카드 순서와 용어·인물·
   사건 페이지의 「참고 문헌」 절 순서가 함께 따라온다.

   예전에는 배열 순서가 곧 표시 순서였고 새 문헌을 제자리에 끼워 넣는 것이
   규약이었다. 그 규약은 문서에 적혀 있었는데도 두 번 깨졌다. 배열 끝에
   덧붙여도 화면에는 그럴듯하게 나오고 아무것도 항의하지 않기 때문이다.
   지금은 `date` 없는 항목이 목록 끝으로 밀리면서 콘솔에 이름이 찍힌다:
   - `id` — URL 슬러그 (파일명과 일치 권장)
   - `date` — **원전이 쓰인 날짜.** `YYYY` / `YYYY-MM` / `YYYY-MM-DD`. 여러
     문서를 묶은 문헌은 그중 가장 이른 것, 연구서처럼 원전이 아닌 문헌은
     저술 연도를 적는다. 연월일을 모르면 아는 데까지만 적으면 되고, 같은 해에서
     연도만 적힌 항목이 월일까지 적힌 항목보다 앞선다
   - `file` — fragment 파일명 (docs/ 안, 하위 경로 불가)
   - `docLang` — 본문 언어 (`ko`/`en`), `<html lang>`에 쓰임
   - `originalLang` — 선택. 문헌이 처음 쓰인 언어(ISO 639, `ko`·`ru`·`zh`…). 본문이 번역이 아니라 한국어 원문 그대로인 문헌(조선·한국의 저작, 선언문)에 `"ko"`를 적는다(2026-12-06 비숑 결정). 강좌 문항이 문헌 대목을 인용할 때 「~습니다」로 끝나는 한국어 인용은 번역문의 말투로 보아 거부하는데, `originalLang`이 `ko`이거나 저장된 공개 원문이 한국어인 문헌의 대목은 원문 그대로 인용할 수 있다(`course-validation.js` `sourceProblems`).
   - `title` / `description` / `kind` — `{ko, en}` 객체. `kind`는 목록의
     분류 칩이자 카드 라벨이라 **아래 열한 가지 중 하나를 그대로** 쓴다
     (표는 `data/commulingo/doc-kinds.js`; 다른 라벨은 저장 시 `kind-unknown` 오류다). 문서의 성격으로 가르지,
     번역 여부로 가르지 않는다. 여러 문서를 묶은 문헌은 수록 문서의 주된
     성격을 따르고, 갈리지 않으면 앞머리 문서를 따른다.
     - `이론·논설` / `Theory & essays` — 개인이 쓴 이론서·논문·소책자·논설, 독서 노트
     - `연설·보고` / `Speeches & reports` — 연설, 대회·회의 보고, 의회 성명
     - `편지` / `Letters` — 사신과 공개 서한
     - `일기·회고록` / `Diaries & memoirs` — 일기, 회고록, 1인칭 증언 수기
     - `언론 기사` / `Press articles` — 신문·잡지에 실린 기사, 독자 편지, 르포
     - `헌법·법령·명령` / `Constitutions, laws & orders` — 헌법, 법령, 포고, 군령·지령, 규정
     - `조약·협정` / `Treaties & agreements` — 조약, 협정, 휴전·항복 문서, 정상회담 의정서
     - `정당·정부 문서` / `Party & government documents` — 당·정부 기관의 결정·결의·회의록·강령·각서, 당내 그룹이 서명한 선언·강령
     - `정보·수사 기록` / `Intelligence & investigation records` — 신문 조서·진술서, 정보 보고, 외교 전문
     - `연구서·논문` / `Scholarship` — 연구서·평전·연구 논문
     - `문학` / `Literature` — 소설·시·희곡
   - `source`·`editorialNotes` — 2026-11-20 은퇴. 원전 서지는 `bibliography`의 `sourceText`, 번역 방법은 `translation` 칸에 쓴다. 저장된 값은 다음 쓰기 때 빠지고, 패치에 넣으면 거부된다.
   - `people` / `terms` / `events` — 관련 인물·용어·역사 사건의 **id 배열**
     (`["yezhov"]`). id는 각각 `/commulingo/people/<id>`,
     `/commulingo/terms/<id>`, `/commulingo/events/<id>` 슬러그.
     리더 상단바에 링크되고, **역방향으로** 해당 용어·사건 상세 페이지에
     "참고 문헌" 섹션이 자동으로 나타난다.
     **표시될 이름은 여기 적지 않는다.** 상단바 라벨은 요청 시점에 사전에서
     읽어 온다 (`docs-refs.js`) — 사전이 표제어를 바꾸면 문헌 쪽도 같이 바뀐다.
     구형 `[{id, name}]` 형태도 읽히지만 `name`은 버려지고, id를 사전에서 찾지
     못하면 그 링크는 상단바에서 빠지고 경고가 로그에 남는다.
   - `aliases` — `{ko: [], en: []}`. 본문 산문에서 이 문헌을 부르는 표현.
     용어 별칭과 같은 방식으로 자동 링크된다 (`doc-linkify.js`). 용어 페이지의
     정의·본문과 인물 페이지의 소개·섹션에서 **처음 나오는 한 번만** 링크가
     걸리므로, 손으로 마크다운 링크를 넣을 필요가 없다.
     별칭은 반드시 직접 적는다. 제목("레닌, 『현물세』 한국어 번역")은 산문이
     쓰는 표현이 아니고, 짧은 형태는 대개 중의적이다. 맨 `현물세`는 대부분의
     문장에서 세금 자체를 가리키고 겹낫표를 두른 `『현물세』`만 팸플릿이므로,
     별칭에는 겹낫표까지 포함한다. 별칭이 없는 문헌은 자동 링크되지 않는다.
   - `anchors` — `{"art-5": {ko: [], en: []}}`. 문헌 **안의 특정 절**로 가는
     별칭. 키는 fragment 제목의 `id`(번역 파이프라인은 스펙 문서의
     `headingIds` 규칙으로 `제5조` → `art-5`처럼 붙인다)이고, 값은 `aliases`와
     같은 언어별 표현 목록이다. 산문의 「NATO 5조」가 `/commulingo/docs/<id>#art-5`로
     걸리며, 절마다 첫 등장 한 번씩 따로 링크된다(한 보고서가 4조와 5조를 함께
     불러도 둘 다 걸린다). 관련 문헌 패널에는 문서가 한 번만 실린다. `aliases`와
     같은 표현이 겹치면 문서 전체 링크가 우선한다. 다른 표현과 마찬가지로
     링크 검토 승인을 받아야 자동 링크된다.
   - `addedAt` — YYYY-MM-DD
   - `termLinks` — 선택. 전역으로는 걸지 않는 낱말을 이 문헌에서만 한 용어에 잇는다:
     `[{"text": "분트", "termId": "general-jewish-labour-bund", "reason": "…"}]`.
     고유명사가 아닌 낱말(분트·백군)용이다. 사건·용어·인물·강좌의 `termLinks`와
     같은 장치이고(문헌은 언어가 하나라 `lang`이 없다), `noAutoLink`에 있는 글은 거부된다.
   - `eventLinks` — 선택. 여러 사건이 같이 쓰는 이름을 이 문헌에서만 한 사건에 잇는다:
     `[{"text": "2월 혁명", "eventId": "french-revolution-1848", "reason": "…"}]`. `termLinks`와 같은 꼴이다.
   - `noAutoLink` — 선택. 이 문헌 본문에서 자동 링크를 걸지 않을 문자열 배열
     (`["임시정부", "전원회의"]`). 사전의 의미가 다른 데서는 맞지만 **이 문헌의
     문맥에서만 틀리는** 낱말용이다 — 프랑스 문서의 임시정부는 러시아 임시정부가
     아니다. 데이터 전용이라 배포 없이 반영된다. 거의 모든 페이지에서 틀리는
     별칭은 여기 말고 `commulingo_link_blocklist`의 `term-*` kind 행으로 전역
     차단한다(마이그레이션 154). 본문에 `소<!-- -->개`처럼 주석을 끼워 넣던
     낡은 수법은 이 필드로 대체됐다. 항목은 문자열 또는 `{"text": "임시정부", "reason": "프랑스 임시정부"}`
     (2026-11-28)이다. 이유를 적어 두면 나중에 지워도 되는지 판단할 수 있다. 본문에서 그 글이 사라지면 구조 검사가
     `no-auto-link-unused`로 알린다.
3. 자동 링크가 닿지 않는 곳(다른 문헌 본문 등)에서 직접 걸 때는
   `/commulingo/docs/<id>` (확장자 없음)를 쓴다. 구형 `…/docs/<id>.html` URL은
   301로 새 URL에 리다이렉트된다.
4. **페이지네이션** — 읽는 글자(태그와 내장 이미지 데이터 제외)가 4만 자를 넘는 문서는 리더가
   자동으로 쪽당 약 3만 자로 나눠 서빙한다(`doc-pagination.js`의 `paginateBody`, 저장 본문은 그대로).
   목표 부근에서 h1, h2, h3, 그 밖의 최상위 블록 순으로 가장 강한 경계를 고르므로 제목이 없는 문서도
   나뉜다. 표·목록·인용문·해제 상자·주석 묶음은 자르지 않고, 내장 이미지가 많으면 쪽당 2MB에서도
   끊는다. h1은 쪽이 1만 자 이상 찼을 때만 새 쪽을 연다. 절 가운데서 시작하는 쪽의 이전·다음 안내에는
   앞 제목에 「(계속)」을 붙인다. URL은 `?p=N`, 목차 링크는 해당 페이지로 연결되고, 앵커(제목, 주석, 문단의
   id)로 들어온 방문은 링크에 적힌 쪽 번호와 상관없이 그 앵커가 있는 페이지로 자동 이동한다. 그러므로
   다른 문헌에서 링크할 때 `?p=N`을 적지 않고 `/commulingo/docs/<id>#앵커`로 쓴다. 첫 h1은 문서 제목으로 모든 페이지에 표시된다.
   리더의 화면 동작(앵커 도착 이동, 주석·인물명 팝오버, 목차 접기, 원문/번역 전환, 이어 읽기)은 모두
   `public/js/commulingo-doc.js`에 있고, 이어 읽기는 독자의 브라우저 `localStorage`에만 남는다(2026-11-04).

## 목록 요약과 번역·편집 정보

`entry.summary`는 `{ko, en}` 카드용 요약이다. 한국어 160자, 영어 360자 이하의
완결된 문장으로 문헌의 주제·작성 주체·시기를 설명한다. 저장 도구와 Admin API가
길이를 검사한다. 카드는 이 필드만 표시하며 제목 2줄·요약 3줄의 고정 공간을 쓴다.
`description`은 더 긴 개요와 검색·메타데이터용으로 보존한다.

길이와 내용 기준(2026-12-10 소유자 승인): `description`은 한국어 100~200자로 ① 누가·언제·무엇으로 낸 문헌인가
② 다루는 주제 나열 ③ 실린 범위(전문/발췌, 번역 저본·원문 언어)를 쓰고, `summary`는 60~120자로 ①과 ②를 한 문장에 담는다.
영어는 같은 내용으로 한국어의 두 배 안쪽 길이다. 본문이 바로 실려 있으므로 논지를 풀어 쓰지 않는다 — 「무엇을 다루는지」까지만
쓰고 「어떻게 주장하는지」는 본문에 맡긴다. 이 둘은 검색엔진과 AI 검색 답변이 인용하는 미리보기다.
본문의 `aside.doc-editorial`은 라벨 「해제」로 문헌·절별 해제와 서지를 담당한다.
이 사이트가 단 상자만 「해제」이고, 저본 편집자의 해설은 그 사람 이름을 붙인 라벨
(「퍼 해설」 따위), 번역상의 주는 「옮긴이 주」로 구분한다(2026-10-16 사용자 결정).
