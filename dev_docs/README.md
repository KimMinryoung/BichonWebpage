# 개발 문서 색인

현재 작업에 해당하는 문서만 읽는다. 실행 규칙은 [AGENTS.md](../AGENTS.md), 주제별 구현의 최종 기준은 해당 코드다. 계획 문서의 완료 여부와 과거 수치는 현재 코드·DB로 재확인한다.

- 남은 일 모음: [TODO.md](TODO.md) — 문서마다 흩어진 「남은 일」을 한곳에 모았다(2026-11-20).
- 끝난 작업 기록(사건·카드·용어 묶음, 검토 보고, 지난 계획): [archive/](archive/README.md). 같은 주제를 다시 할 때만 연다.

## 사이트·운영

| 작업 | 문서 |
| --- | --- |
| 배포·미리보기·데이터·인증·장애 점검 | [Frontend 운영 참고](frontend-operations.md) |
| 사이트 디자인·레이아웃·공통 UI | [디자인 기준](design-system.md) |
| 통합 검색·메뉴별 영어 지원 | [범위·일치 기준·영어 판정](site-search.md) |
| 모바일 첫 방문·시스템 글꼴·공개 모델 캐시 | [구현과 검증](page-speed.md) |
| SEO 인덱싱·크롤 관측 | [계획과 2026-09-27 관측](seo-indexing-plan.md) |
| 사이트 전체 검토(콘텐츠 분포·독자 동선·계측)와 보강 후보 | [2026-12-12 검토와 TO-DO](site-review-20261212.md) |

## 게임

| 작업 | 문서 |
| --- | --- |
| 파업 게임 | [설계·규칙·구현·테스트](strike-game.md) |
| 러시아 내전 게임 「붉은 전선」 | [설계·규칙·전투·밸런스 기준](civil-war-game.md), [판·규칙별 변경 기록](civil-war-game-editions.md) |
| 대조국전쟁 게임 「조국 전선」 | [전선·시기·갈림길·전투·적의 힘 맞추기](great-patriotic-war-game.md), [판 15 이후 변경 기록](great-patriotic-war-game-editions.md) |
| 전쟁 게임 공통 엔진·새 전쟁 시나리오 | [모듈·시나리오 스키마·조건 언어·저장 세대·골든 마스터](war-engine.md) |
| 전쟁 게임 개선 TO-DO | [두 게임의 남은 일·보류 모음](war-games-todo.md) |
| 장갑열차 게임(Three.js) | [규칙·파일·화면·봇 검사](armored-train-game.md) |
| 지하 인쇄소 게임(Three.js) | [규칙·고증 근거·화면·봇 검사](underground-press-game.md) |
| 노노그램 | [화면·입력·저장](nonogram.md) |

## CommuLingo 구조·기준

| 작업 | 문서 |
| --- | --- |
| 관리자 MCP·leninbot 연동 경계 | [설계·단계·등록](commulingo-admin-mcp.md) |
| 보강 파이프라인(frontend 주관·leninbot 일꾼) | [설계·일꾼 API·단계](commulingo-agent-pipeline.md) |
| DB·캐시·동시성·복구 | [저장 구조와 검증](commulingo-database.md) |
| 데이터 git 분리(작업물 R2, 문헌·강좌 DB) | [단계·상태·설계](commulingo-data-off-git.md) |
| 인물 모델 | [이름·기간·원어 표기·사망·편집 계약 기준](commulingo-people.md) |
| 인물 별칭 | [별칭 표준](commulingo-alias-standard.md) |
| 인물 국가·출신 분류 | [국가 분류 기준](commulingo-registration-nationality.md) |
| 기능·활동과 소속 분류 | [기능의 경계·소속 규칙·입장 모음·카드 색](commulingo-activity-model.md) |
| 정치적 입장 이름·용어 연결 | [입장 이름 규칙·term_ids](commulingo-position-terms.md) |
| 직책 계보·정치국/서기국/조직국 명부 | [구조·적용 스크립트·출처 판단](commulingo-office-lineages.md) |
| 사건 진영(sides) | [진영 구조·배정 기준](commulingo-event-sides.md) |
| 용어 편집·파이프라인 | [근거·revision·검토와 private RPC](commulingo-term-editorial.md) |
| 자동 링크 중의성 | [링크 검토·인물 판정 규칙·차단](commulingo-link-ambiguity.md) |
| 세계지도·국가 허브·사건 지도 세력 범위·전쟁 사건 화면(전투 개요, 서술/지도 탭) | [지도·국가·사건 연결](commulingo-world-map.md) |
| 작품(영화·TV 시리즈·애니메이션·기록영화·문학·공연·미술·건축·사진·음악·게임) | [작품 칸·쓰기 도구·화면·남은 일](commulingo-works.md) |
| 참고 문헌 안 검색 | [구조·정규화 계약](commulingo-doc-search.md) |
| 참고 문헌 서지 구조화 | [칸 정의·단계·번역 기록·저작권 상태](commulingo-doc-bibliography.md) |
| 설치형 앱(PWA)·오프라인 | [매니페스트·서비스 워커·캐시 규칙](commulingo-pwa.md) |

## CommuLingo 학습

| 작업 | 문서 |
| --- | --- |
| 학습 활동 계측·집계 | [운영 계측 참고](commulingo-learning-measurement.md) |
| 쇼츠(이야기 카드) | [카드 재료·순서](commulingo-shorts.md) |
| 혁명사·사회주의 비교 강좌 | [학습 강좌와 출처 기준](commulingo-ideology-learning.md) |
| 원문 끊어 읽기 형식(`guided-reading`) | [형식 근거·플레이어·검증 규칙·샤드 함정](commulingo-guided-reading.md) |
| 실습 형식(`workshop`: 순서·분류·빈칸) | [형식·필드·검증 규칙·화면](commulingo-workshop-format.md) |
| 마르크스주의와 성 이론 강좌 | [구성·원어 대조 기준·출처](commulingo-sex-gender-theory.md) |

새로운 주제는 별도 문서로 추가하고 이 색인에 링크한다. 작업이 끝난 날짜형 기록 문서는 `archive/`로 옮기고 남은 일은 [TODO.md](TODO.md)에 옮겨 적는다. 완료된 작업 이력을 AGENTS.md/CLAUDE.md에 누적하지 않는다.
