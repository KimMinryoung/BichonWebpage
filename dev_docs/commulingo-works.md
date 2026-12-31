# 작품(영화·TV 시리즈·애니메이션·기록영화·문학·공연·미술·건축·사진·음악·노래·게임)

2026-12-13 시작. 영화·소설·그림·음악은 용어 사전에 글로만 있었다(감독·부 구성·볼 곳이 본문 안). 이 문서는 작품의 사실을 칸으로 두는 구조를 적는다.

## 소유자 결정 (2026-12-13)

- 작품은 새 종류로 정리한다. 원문 없는 소설·희곡도 작품이다.
- 기존에 용어 항목으로 걸리던 자동 링크는 그대로 걸려야 한다.
- 메뉴·사전 탭은 늘리지 않는다. 용어 사전 목록의 「작품」 필터로 시작한다.
- 이미지 파일은 R2 공개 버킷 `cyber-lenin-assets`(`https://assets.cyber-lenin.com`, 파비콘·og 이미지가 있는 버킷)에 올려 그 주소로 서빙한다.

## 구조

작품은 용어 사전 항목(`commulingo_terms`)으로 남고, 작품의 사실만 `commulingo_works`(마이그레이션 398, 용어 하나에 한 행)에 둔다. 항목 id·주소(`/commulingo/terms/<id>`)·별칭·링크 표현·링크 검토·근거·리비전이 그대로라서 자동 링크가 바뀌지 않는다. 따로 된 표로 떼면 링크·편집·검색 장치를 한 벌 더 만들어야 한다.

| 칸 | 내용 |
| --- | --- |
| `kind` | `film` 영화(극장용 다부작 포함), `series` TV 시리즈(회차는 `parts`), `animation` 애니메이션, `documentary` 기록영화(다큐멘터리·뉴스릴), `literature` 문학, `stage` 공연(연극·오페라·발레), `art` 미술(그림·포스터·풍자화·조각·기념물), `architecture` 건축(건물·도시 계획), `photo` 사진, `music` 음악(교향곡·오페라 밖의 기악·성악 작품), `song` 노래(가사를 본문에 실을 수 있다; 2026-12-20 마이그레이션 404), `game` 게임(링크는 Steam 같은 상점·공식 페이지를 `url`로). 2026-12-13 마이그레이션 401로 다섯 종류 추가 |
| `creators` | `[{role, personId}]` 또는 `[{role, name: {ko, en}}]`. 카드가 있는 사람은 id로만 적고 이름은 카드에서 온다. role: author·director·screenwriter·composer·lyricist·artist·photographer·choreographer·performer·architect·developer |
| `parts` | 연작의 부: `[{title: {ko, en}, original?, year?, links}]` |
| `links` | 볼 곳·들을 곳: `{provider: "youtube", id, channel, official, checked}` 또는 `{provider: "url", url, …}`. 유튜브는 주소가 아니라 영상 id. `channel`은 올린 곳, `official`은 권리자 채널인지, `checked`는 살아 있음을 확인한 날, `lang`(선택)은 그 판의 언어(ko·en·ru·zh·de·fr·ja·ka·uk·lt·silent) |

| `plot` | 줄거리(2026-12-23, 마이그레이션 405): `[{part: n, summary: {ko, en}}]` 또는 `[{title: {ko, en}, summary: {ko, en}}]`, 이야기 순서. `part`는 `parts`의 몇 번째인지(1부터, 한 부에 한 번), `title`은 부가 없는 작품의 구간 이름(게임의 날짜, 소설의 권). 요약은 빈 줄로 문단을 나눌 수 있고 한국어 2,000자·영어 4,500자까지 |

- 연도는 용어의 시기 칸, 해설은 용어 본문이다. 사이트에 실은 원문은 참고 문헌이고, 문헌 entry의 `terms`가 작품 항목을 가리키면 작품 화면에 「참고 문헌」으로 나온다(기존 장치).
- 사조·단체·논쟁(사회주의 리얼리즘, RAPP, 표현주의 논쟁), 당 결의·평론 글은 작품이 아니라 용어다.
- 검사와 화면용 모양은 `data/commulingo/term-works.js` 한곳(`checkWork`, `presentWork`).

## 쓰기·읽기

- 쓰기: MCP `registry_edit`의 `term_work_set {termId, work}`(기록 전체 교체), `term_work_remove {termId}`(항목은 보통 용어로 남음). 용어 리비전·보강 상태는 움직이지 않고, 변경마다 `term_work` 리비전 행이 남는다.
- 읽기: `term_get`의 `work`. 서빙은 `terms-store.js`가 용어에 `work`를 붙인다.

## 화면

- 용어 목록: 세 번째 필터 「작품」(`?work=any` 또는 종류). 작품 카드의 분류 자리에는 종류(영화 등)가 나온다.
- 항목 화면: 제목 아래 줄 맨 앞에 종류, 「만든 사람」 줄 목록(카드가 있으면 카드로 감), 「감상」 줄 목록(새 탭으로 바깥 링크). 플레이어를 화면에 심지 않는다.
- 줄거리(2026-12-23 비숑 요청): 본문 아래 「줄거리」 절에 화·구간마다 한 줄로 나오고 모두 접혀 있다. 줄이 곧 단추라서 누른 화만 펼쳐진다(스포일러 방지, 인물 화면 「작품」 절과 같은 `<details>` 줄). 요약은 본문 다음 차례로 자동 링크를 거친다. 본문에는 결말을 쓰지 않고 줄거리는 이 칸에 둔다.
- 인물 화면(2026-12-20): 작품 기록의 `creators`에 그 사람의 `personId`가 있으면 인물 페이지 「작품」 절에 저절로 나온다(`term-works.js` `worksOfPerson`, 연도순, 줄은 연도·종류·맡은 일 위에 제목, 펼치면 한 문장 소개와 작품 문서 버튼). 카드 쪽에 따로 저장하는 것은 없다: 필모그래피를 채우려면 작품 기록에 사람을 id로 적는다.
- 등장인물(2026-12-31 비숑 요청, 마이그레이션 407): 작품이 그 사람을 보여 주면(무대·화면의 배역, 수기에 나오는 사람) 용어–인물 연결의 `portrayed`를 켠다. 그 사람 페이지 「작품」 절에 「등장인물」 줄로 나온다(만든 사람으로 이미 적혀 있으면 맡은 일만 나온다). 작품 항목의 연결 인물에는 비평가·검열자·고문도 있어서(2026-12-31 기준 121편 460건) 연결만으로는 띄우지 않는다. 쓰기: `registry_edit` `term_person_portrayed_set {termId, personId, value}`(작품 기록이 있고 `people`에 든 사람만), 또는 용어 편집 `peopleRelations[].portrayed`. 읽기: `term_get` `portrayedPeople`, `dataset_rows term_people`. 기존 연결은 2026-12-31에 〈세인트 안나〉·알바노프 수기만 표시했고 나머지는 분류하지 않았다.

## 그림·사진 (마이그레이션 399)

파일은 R2 공개 버킷 `cyber-lenin-assets`의 `commulingo/media/<sha256 앞 32자리>.<jpg|png|webp>`에 있고 `https://assets.cyber-lenin.com/commulingo/media/…`로 서빙된다(CSP `img-src`에 이미 있는 호스트). 이름이 내용이라 덮어쓰기·삭제가 없다.

| 표 | 내용 |
| --- | --- |
| `commulingo_media` | 그림 하나: `id`, `file`, `width`·`height`, `caption`(ko·en, 무엇을 담았나), `credit`(누가 언제, 한 줄), `source_url`(가져온 페이지), `license`(public-domain·cc0·cc-by·cc-by-sa) |
| `commulingo_media_uses` | 어느 화면에 몇 번째로 나오나(`entity_type`은 지금 `term`만). 한 장을 여러 화면에 쓸 수 있다 |

올리는 순서:

1. `node scripts/sync-media-r2.js --stage <파일>` — `scripts/content/media/files/`에 내용 이름으로 복사하고 그 이름을 찍는다.
2. `commulingo-media-sync.timer`(5분마다, `scripts/sync-media-r2`와 같은 일)가 버킷에 올린다. 에이전트 세션은 sudo가 없어 직접 올리지 못한다.
3. MCP `registry_edit` `media_upsert {media}` — 공개 주소가 실제로 열려야 통과한다(깨진 그림이 화면에 나오지 않게). 이어서 `media_use_set {entityType: "term", entityId, mediaIds[]}`.

화면: 용어·작품 항목의 머리 아래에 그림, 캡션, 만든 사람·권리(출처 링크). 검사와 화면용 모양은 `data/commulingo/media.js`.

타이머 설치(소유자, 한 번): `sudo ops/systemd/install-commulingo-media-sync`. credstore의 R2 키가 `cyber-lenin-assets`에 쓸 수 있어야 한다.

## 사건·인물 화면의 그림, 링크 검사 (2026-12-13)

- 그림은 용어·사건·인물 페이지에 붙는다(마이그레이션 400, `media_use_set` `entityType: term|event|person`). 사건은 요약 아래, 인물은 약력 아래에 나오고 세 화면이 `views/partials/commulingo-media.ejs` 하나를 쓴다.
- `scripts/audit-work-links.js`가 작품 링크와 그림 파일이 살아 있는지 본다(읽기 전용, 유튜브는 oEmbed, 404·410·이름 조회 실패만 「끊김」, 403·429·시간 초과는 「판단 못 함」). 일일 링크 감사(`scripts/audit-commulingo-links-daily`)가 함께 돌리고 요약에 한 줄, 끊긴 것은 `temp_dev/commulingo-work-links.txt`. `checked` 날짜는 사람이 확인한 날이라 자동으로 고치지 않는다.

## 붙인 그림 (2026-12-13)

- 게임 장면 그림 37장을 사건 18곳·용어 14곳에(`scripts/content/game-pictures-20261213/`, 출처는 두 게임의 `CREDITS.md` 그대로), 위키백과 대표 그림 56장을 사건 56곳에(`scripts/content/event-pictures-20261213/`: `fetch.py`가 사건 제목으로 영어 위키백과 문서와 그 대표 그림·라이선스를 찾고, `picks.py`에 고른 것과 설명, `build.py`가 받아서 올릴 자리에 둠). 한 쪽에 세 장까지.
- 고르는 기준: 문서가 그 사건이고, 그림이 그 사건의 장면이며(지도·콜라주·오늘날 풍경 사진 제외), 라이선스가 퍼블릭 도메인·CC0·CC BY·CC BY-SA이고, 긴 변 700px 이상. 설명은 받은 그림을 눈으로 보고 맞춘다.
- 예술가 인물 쪽에는 초상 대신 대표작을 둔다(비숑 결정).
- 남은 사건: `candidates.jsonl`에서 대표 그림이 없거나 맞지 않은 약 185건(10월 혁명 포함)은 공용에서 따로 찾아야 한다.

## 그림 버킷 키

`cyber-lenin-assets` 전용 R2 키는 백업 키와 따로 둔다(`/etc/credstore.encrypted/r2_assets_*.cred`). 바꿀 때는 `sudo ops/systemd/set-commulingo-media-key`(두 값을 묻고 타이머를 다시 설치해 한 번 돌림). 토큰에 IP 필터를 걸면 서버의 공인 IP여야 한다(tailnet 주소는 403). 버킷이 거부하면 스크립트가 `diag` 줄로 키가 할 수 있는 일을 적는다(`journalctl -u commulingo-media-sync.service`).

## 남은 일

- 공식·공개본을 못 찾은 작품: 영화 〈대지〉·〈참회〉·중국 영화 5편, 문학은 저작권이 남은 작품과 불가코프·플라토노프·바벨(믿을 만한 전문 공개본 미확인), 솔제니친 공식 사이트(자동 조회 거부로 미확인).
