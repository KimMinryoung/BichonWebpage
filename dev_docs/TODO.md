# 남은 일 모음 (2026-11-30 정리)

각 문서의 「남은 일」「후속 후보」「결정 대기」를 모았다. 세부는 출처 문서에 있다. 착수 전에 현재 코드·DB로 아직 열려 있는지 확인하고, 끝내면 이 목록에서 지운다. 끝난 일의 기록은 git 이력과 출처 문서에 있다. 2026-11-30 소유자 정리로 막연한 장기 과제, 다른 저장소 몫, 조건부·보류 항목, 원문을 구할 수 없는 빈칸, 일부러 다루지 않기로 한 항목은 뺐다.

## 1. 코드 작업

| 항목 | 출처 |
| --- | --- |
| 전쟁 게임 두 편: 인물·난이도·새 전투·고증 보류·그림 | [전쟁 게임 TO-DO](war-games-todo.md) |
| 전쟁 엔진: 영어 화면 없음 | [엔진 8절](war-engine.md) |

## 2. 강좌·콘텐츠 작업

| 항목 | 출처 |
| --- | --- |
| 실습 형식 계측 비교(첫 답 전 이탈·완료율): 표본이 적어 12월 말에 다시 본다(이벤트는 30일만 남는다) | [실습 형식](commulingo-workshop-format.md) |
| 동아시아 보강(2026-12-06 시작), 차례대로: ⓪ 일본 약칭 「총평」「민사당」이 별칭에 없어 여러 쪽에서 안 걸림: 「자민당」처럼(2026-12-06 자동 승인, `oder-neisse-line`만 막음) 다른 뜻으로 쓰인 쪽을 세어 전역 승인할지 정함 ① 용어가 아닌 대상의 표기 차이 6건(문헌 넷·사건 하나·인물 「맥아더」, `gap-scan/variants.json`) ② 용어 본문 보강: 51개 끝남(2026-12-06), 남은 18개는 한국 11(minmintu-1986, reunification-democratic-party, liberty-korea-party, millennium-democratic-party, swieosseum, uri-party, super-corporate-union, democratic-party-of-korea, people-power-party-south-korea, yellow-envelope-act, replacement-transport), 일본·대만 6(greater-japan-patriotic-party, kaohsiung-incident-1979, jnr-division-and-privatization, futenma-relocation-issue, wild-strawberry-movement, death-of-hung-chung-chiu), 중국 1(outline-land-law-1947, 출처 부족)이고 한국 첫 묶음 17개(`groups.json` ko-1)는 결과 확인 필요; 보강분 뒷일: 새 문단의 맨 당 이름·「계열」「자위대」「직계」「국민전선」 자동 링크 점검(`audit-link-fires`), 민정당 (1963) 영어 본문의 한일회담 대목을 한국어와 맞춤, 계획적 상품경제 본문의 「위키백과 중국어판에 따르면」 삭제, 황푸군관학교 정의의 난징 이전 해(1927/1928) 확인, 7천인 대회의 류사오치 평가 근거 보강, 보강분 본문 통독 ③ 절에 나오는데 사전에 없는 이름 156개 등록(`groups2.json` 여덟 묶음, 미착수) ④ 절 없는 동아시아 인물 약 500명 가운데 범위를 정해 절 쓰기(미착수, 범위 결정 필요) ⑤ 카드 확인거리: 임수경 생일 음력 여부, 지창수 사망 경위, 차이어 약력의 주더, 못 가린 5건(한위건·이승엽·강석주·윤상원·롭산샤라브), 박진홍 별칭 「이영숙」과 동일방직 지부장 겹침 ⑥ 오늘 새로 쓴 용어·인물 본문은 표본만 읽음 ⑦ `scripts/commulingo-dict-kit`의 받기 스크립트(fetch-wiki.py) User-Agent에 사이트 주소가 들어 있다는 보고: 확인하고 일반 문자열로 바꿈 | 작업 폴더 `scripts/content/east-asia-dict-20261206/`(BRIEF.md 둘째 차수, gap-scan/), `scripts/content/east-asia-term-bodies-20261206/`, `scripts/content/east-asia-person-sections-20261206/`(DISCREPANCIES2.md) |
| 자동 링크 쪽별 예외: 사건·용어·인물·강좌 영어 화면의 「Bund」 연결 미확인, 비공개 러시아 혁명사 강좌의 「분트」 화면 미확인 | [링크 중의성](commulingo-link-ambiguity.md) 끝 절 |
