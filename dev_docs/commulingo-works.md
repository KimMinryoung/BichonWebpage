# 작품(영화·문학·공연·미술·사진·음악)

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
| `kind` | `film` 영화, `literature` 문학, `stage` 공연(연극·오페라·발레), `art` 미술(그림·포스터·조각·기념물), `photo` 사진, `music` 음악 |
| `creators` | `[{role, personId}]` 또는 `[{role, name: {ko, en}}]`. 카드가 있는 사람은 id로만 적고 이름은 카드에서 온다. role: author·director·screenwriter·composer·lyricist·artist·photographer·choreographer·performer |
| `parts` | 연작의 부: `[{title: {ko, en}, original?, year?, links}]` |
| `links` | 볼 곳·들을 곳: `{provider: "youtube", id, channel, official, checked}` 또는 `{provider: "url", url, …}`. 유튜브는 주소가 아니라 영상 id. `channel`은 올린 곳, `official`은 권리자 채널인지, `checked`는 살아 있음을 확인한 날, `lang`(선택)은 그 판의 언어(ko·en·ru·zh·de·fr·ja·ka·uk·silent) |

- 연도는 용어의 시기 칸, 해설은 용어 본문이다. 사이트에 실은 원문은 참고 문헌이고, 문헌 entry의 `terms`가 작품 항목을 가리키면 작품 화면에 「참고 문헌」으로 나온다(기존 장치).
- 사조·단체·논쟁(사회주의 리얼리즘, RAPP, 표현주의 논쟁), 당 결의·평론 글은 작품이 아니라 용어다.
- 검사와 화면용 모양은 `data/commulingo/term-works.js` 한곳(`checkWork`, `presentWork`).

## 쓰기·읽기

- 쓰기: MCP `registry_edit`의 `term_work_set {termId, work}`(기록 전체 교체), `term_work_remove {termId}`(항목은 보통 용어로 남음). 용어 리비전·보강 상태는 움직이지 않고, 변경마다 `term_work` 리비전 행이 남는다.
- 읽기: `term_get`의 `work`. 서빙은 `terms-store.js`가 용어에 `work`를 붙인다.

## 화면

- 용어 목록: 세 번째 필터 「작품」(`?work=any` 또는 종류). 작품 카드의 분류 자리에는 종류(영화 등)가 나온다.
- 항목 화면: 제목 아래 줄 맨 앞에 종류, 「만든 사람」 줄 목록(카드가 있으면 카드로 감), 「감상」 줄 목록(새 탭으로 바깥 링크). 플레이어를 화면에 심지 않는다.

## 남은 일

- 이미지 자료 층: 파일(R2 `commulingo/` 접두어, 내용 해시 이름), 출처·권리·캡션을 가진 자료 표와 올리기 도구, CSP `img-src`에 `assets.cyber-lenin.com`. 그림·사진·포스터 작품과 사건·인물 삽화가 함께 쓴다.
- 죽은 링크 주기 검사(`checked` 갱신).
