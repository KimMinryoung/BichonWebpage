# Frontend 작업·운영 참고

최종 정리: 2026-09-07. 항상 읽는 지침에서 분리한 주제별 참고다. 현재 코드와 스크립트를 최종 기준으로 삼는다.

## 검증과 배포

- Node 런타임 최소 버전은 24.22.1(CVE-2026-111497 수정)이다. Dockerfile과 package*.json의 engines를 함께 유지한다. 런타임 패치는 앱과 채팅 게이트웨이 두 컨테이너를 모두 교체해야 적용된다. 이미지 빌드만으로 실행 중인 프로세스는 바뀌지 않는다.

- 검증은 변경 위험에 비례시킨다. 배포할 작은 변경은 사전에 해당 영역의 표적 검사 하나만 실행하고, 전체 검증은 `scripts/deploy`에 맡긴다. 같은 리비전에 `npm test`를 수동 실행한 뒤 deploy 안에서 다시 실행하지 않는다.
- `npm test`는 EJS/SEO/정책/콘텐츠/파업 규칙 등을 검사하며 `scripts/deploy`가 자동 실행한다. 각 검사는 서로 독립적(임의 포트·mkdtemp)이라 CPU 수만큼 병렬로 돌고 결과는 목록 순서로 출력된다(약 11초, 도커 기동 포함; lint는 ESLint 캐시). 배포는 실행 중인 리비전 이후 게임 파일이 바뀌지 않았으면 게임 테스트(`// @group game`)를 빼고 돌린다(약 7.5초, `tests/README.md`). 새 검사도 고정 포트·공유 임시 파일을 쓰지 않는다. 배포하지 않는 변경에서 전체 회귀 검사가 필요할 때만 별도로 실행한다. Node 24 미만의 호스트에서는 Docker로 실행한다.
- 동작을 유지하는 리팩터링은 `scripts/dev-preview`와 `scripts/diff-preview`로 운영/미리보기 렌더링을 비교한다. diff-preview 실행 중 다른 요청을 미리보기에 보내지 않는다. 기본 경로와 옵션은 스크립트에서 확인한다.
- `scripts/deploy`는 런타임 변경 판정 → npm test → 런타임 이미지 확인 → 코드 릴리스 추출 → 새 코드를 대기 컨테이너(`leninbot-frontend-standby`, 127.0.0.1:3002)로 실행 → `/ready` → 주요 경로 → 코드/DB 일치·인물 카드 검사 → 주 컨테이너(3000) 교체 → 예열 → 대기 컨테이너 제거 순서다. 대기 컨테이너 단계에서 실패하면 기존 버전이 그대로 서비스한다. `/health`는 프로세스 생존만, `/ready`는 Postgres·Redis 연결을 확인해 `{"ok":…,"db":…,"redis":…}`를 돌려준다. `ok`(200/503)는 Postgres만으로 정하고 Redis는 보고만 한다. deploy는 대기·주 컨테이너 모두 `/ready` 통과를 기다리고, `redis:false`면 경고만 남기며, `leninbot_default` 네트워크 연결 실패는 즉시 중단한다.
- 채팅 게이트웨이: 채팅·writer·A2A 스트림(`/api/proxy/`, `/a2a`, `/.well-known/agent-card.json`)은 별도 컨테이너 `leninbot-frontend-chat`(127.0.0.1:3003, `chat-gateway.js`)이 받는다. 같은 런타임 이미지·코드 릴리스를 쓰고 `config/chat-proxy.js` 스택만 띄운다(data 마운트 없음). nginx `chat_gateway` upstream은 3003을 주로, 앱 3000·대기 3002를 backup으로 둔다. 그래서 CommuLingo 등 나머지 배포는 답변 중인 채팅을 끊지 않는다(앱 종료는 2초 뒤 연결을 모두 끊는다). deploy는 앱 교체 뒤 게이트웨이를 확인하고, `scripts/lib/require-closure.js gateway`가 계산한 게이트웨이 로드 파일(진입점부터 리터럴 상대 `require` 전부와 package·Dockerfile)이 바뀌었거나, 게이트웨이가 꺼져 있거나, `--restart-chat`일 때만 교체한다. 교체 시 게이트웨이는 새 연결을 받지 않고(nginx가 앱으로 넘김) 진행 중 답변을 최대 300초 기다린 뒤 종료한다. 그래서 그 경우 배포가 그만큼 길어진다. 게이트웨이 모듈에서는 계산된 경로의 `require`와 사이트 페이지 렌더링(`utils/error-page` 등) 의존을 피한다. 페이지 렌더링이 들어오면 문구·아이콘 수정마다 게이트웨이가 재시작된다(`tests/unit/process-closures.js`가 막는다). `.env`만 바꾼 경우는 `scripts/deploy --restart --restart-chat`. 게이트웨이 기동이 실패해도 채팅은 앱(backup)으로 계속 동작하고 deploy가 오류로 알린다. 관리자 tailnet HTTPS(`tailscale serve` :8443 → 3000)의 writer는 nginx를 거치지 않으므로 여전히 앱을 통한다.
- CommuLingo 관리 프로세스: 관리자 MCP와 파이프라인 tick은 별도 컨테이너 `leninbot-frontend-mcp`(127.0.0.1:3100, `mcp/main.js`, data·작업 폴더 마운트)이 맡는다. deploy는 웹 교체 뒤 관리 프로세스의 로드 파일(`scripts/lib/require-closure.js admin`, `scripts/audit-*.js` 포함)이 바뀌었거나, 꺼져 있거나, `--restart-mcp`일 때 교체한다. 바뀐 파일이 전부 관리 프로세스만 불러오는 JavaScript(편집·검증·저장 코드)면 웹은 교체하지 않는다. `scripts/deploy --mcp-only`는 관리 프로세스만 교체한다. 교체 중 몇 초 MCP가 끊기고, 진행 중 tick은 멈췄다가 다음 tick이 이어 간다.

비로그인 공개 HTML(`isPublicHtmlPath`, 세션 쿠키 없음, 200/404, 쿠키를 내려주지 않는 응답)은 `Cloudflare-CDN-Cache-Control: public, max-age=60, stale-while-revalidate=86400`으로 Cloudflare 엣지에 1분 캐시하고, 그 뒤 하루 동안은 만료된 사본을 즉시 내주면서 뒤에서 원본을 다시 받는다(`middleware/cache-policy.js`). 한국 방문자는 시애틀(SEA) 엣지로 붙고 원본은 헬싱키라, 방문이 드문 엣지에서 매 이동마다 원본 왕복(약 3초)을 치르지 않게 하려는 것이다(2026-10-12). 브라우저용 `Cache-Control`은 그대로라 브라우저는 매번 재검증한다. 장애 공지, 목록 실패 안내, 5xx는 이 헤더를 빼므로 캐시되지 않는다. 실제 캐시 대상은 Cloudflare 대시보드의 Cache Rule 「Cache public HTML」(캐시 대상, 엣지 TTL은 원본 헤더 사용·없으면 우회, 브라우저 TTL은 원본 존중)이 정한다. 규칙에서 빠지면 안 되는 조건은 세션 쿠키(`connect.sid`)가 있는 요청 우회, 접두어 없는 경로에서 `lang=en` 쿠키가 있는 요청 우회(서버의 `/en/` 리디렉션이 엣지에 가려지지 않게), `/commulingo/admin`·`/commulingo/progress`(각각 `/en/` 형태 포함) 제외다. 규칙의 경로 목록에 `/games`류가 있어도 게임 페이지는 원본이 `no-store`를 보내 캐시되지 않는다(BYPASS). 내용이 바뀌면 보통 1분 뒤 반영되지만, 방문이 드문 페이지는 만료 뒤 첫 방문자가 이전 사본을 한 번 더 볼 수 있다(그 요청이 갱신을 일으킨다). 공산링고 항목은 자동으로 비운다(2026-11-08, `data/commulingo/edge-purge.js`): 웹사이트가 용어·인물·인물 절·사건·직책·문헌·강좌(`course/<id>` → `/book/<id>`, `/learn`, 허브 `/commulingo`)·계보도(`genealogy/<id>` → 그 쪽과 `/genealogy`)의 `updated_at`을 30초마다 보고, 저장소가 새 내용을 내는 뒤(2분 경과, 또는 `stores_refresh` 알림 직후) 그 항목 자신의 한국어·`/en/` 주소를 `CF_CACHE_PURGE_TOKEN`으로 비운다. 어느 경로로 썼든(관리 MCP, 관리 화면, leninbot) 같다. 2026-12-23부터 딸린 표도 본다: 작품 정보·용어 보강(→ 용어), 경력 행·모음 소속·인물 보강·부칭(→ 인물), 직책 행(→ 직책), 문헌 원문(→ 문헌), 링크 검토(→ 그 용어·사건·문헌). `stores_refresh` 직후에는 다시 읽기를 시작하기 전에 쓰인 행만 비우고, 저장소 하나라도 다시 읽기에 실패하면 그 자리에서는 비우지 않는다(나머지는 2분 기준 타이머가 맡는다). `updated_at`이 없는 표(용어-인물·용어-사건 관계, 그림 사용, 사건의 인물 행, 별칭)만 바뀌고 부모 행이 안 바뀐 쓰기와 삭제는 보지 못해 엣지의 보통 시차를 따른다. 그 항목에 링크만 건 다른 쪽과 목록은 위 시차를 그대로 따른다. 배포도 엣지를 비운다(2026-11-10): `scripts/deploy`는 새 앱만 응답하게 된 직후, `scripts/deploy-assets publish|rollback`은 게시 직후 `cloudflare-purge.js --everything`으로 존 전체를 비운다. 이전에는 배포 뒤 각 페이지의 첫 요청이 이전 릴리스 사본을 받아 새로고침을 두세 번 해야 바뀌었다. 삭제가 실패하면 경고만 내고 배포는 계속된다. 그 밖의 자동 캐시 삭제는 없다(leninbot 게시·수정 도구의 삭제는 `LENINBOT_CLOUDFLARE_PURGE=1`일 때만 동작하고 기본 꺼짐, 켜면 `/en/` 사본도 함께 비움). 변경 직후 확인은 `?verify=<시각>` 쿼리나 서버의 `http://127.0.0.1:3000`으로 원본을 본다. `/en/` 페이지는 `lang` 쿠키를 심지 않는다(언어 선택은 `?lang=` 전환 링크만 저장): 쿠키를 심는 응답은 캐시되지 않아, 쿠키 없는 첫 방문자와 크롤러의 `/en/` 요청이 전부 엣지를 우회했다(2026-10-12 점검, `/en/` HTML의 65%).

인물 사전 조합 필터 URL(`/commulingo/people`·`/people/cards`와 그 `/en/` 형태에서 쿼리에 `&`가 있는 것)은 Cloudflare WAF 사용자 규칙이 Managed Challenge를 건다. 조건 하나짜리 URL(국가 페이지 「전체보기」, 지도 세력 링크, 본문 직책 링크)은 개수가 유한하고 엣지 캐시에 맞으므로 걸지 않는다. 탐색기의 `fetch`(`public/js/commulingo-people.js`의 `SWAP_HEADERS`)는 `X-Commu-Swap: 1`을 붙여 통과한다. 필터 선택지는 링크가 아닌 버튼이다. 조건이 둘 이상인 링크(인물 카드 소속 배지, 인물 페이지 활동 행의 `activityHref`)는 `public/js/common.js`가 클릭을 가로채, 탐색기 안에서는 그 자리에서 `fetch`로 바꾸고 다른 페이지에서는 `/commulingo/people#filter=<쿼리>`로 열어 탐색기가 같은 `fetch`로 불러온다(2026-10-24). 그래서 사이트 안 이동은 모두 이 `fetch`를 거치고, 직접 열거나 새로고침한 필터 URL만 챌린지를 받는다. IP를 바꿔 가며 모아 둔 필터 조합을 다시 요청하는 크롤러(2026-10-22~23, 시간당 7천 건 안팎) 때문이다. IP 단위 속도 제한으로는 잡히지 않는다. 헤더 이름을 바꾸면 규칙도 같이 바꾼다.

메뉴별 방문 수는 브라우저 신호로 센다. `public/js/nav.js`가 페이지마다 `POST /metrics/menu-view { path }`를 보내면 `services/menu-views.js`의 `MENUS`가 경로를 메뉴로 묶어(상세 페이지 포함, `/en/`은 같은 메뉴의 영어) `site_menu_views`에 날짜(한국 시간)·메뉴·언어별 합계만 더한다. 경로·IP·쿠키는 저장하지 않고, 운영자 세션·테스트/수집 거부 쿠키·봇 UA·운영 외 호스트, `MEASUREMENT_EXCLUDED_IPS`(이 서버의 IPv4와 IPv6 /64, 운영자 집 IP, `.env`)에서 온 접속은 학습 측정과 같은 기준(`services/measurement-exclusion.js`)으로 제외한다. 접속 IP는 Cloudflare의 `CF-Connecting-IP`로 판단한다. 첫 신호에 식별값 없는 `site_seen` 쿠키(경로 `/metrics`, 값 `1`, 다음 페이지에서 `2`; `services/measurement-seen.js`, 2026-12-13 전에는 `menu_view_seen`·경로 `/metrics/menu-view`)를 심고, 이 쿠키가 없는 신호(브라우저의 첫 페이지, 쿠키를 유지하지 않는 스크레이퍼)는 `views`가 아니라 `first_views`(migration 359)에 센다. 2026-10-09 오전 9시대에 쿠키 없는 브라우저로 인물 필터 조합을 훑은 스크레이퍼(신호 약 3,500건)를 본 수치에서 떼어 내려는 것이다. 쿠키가 있는 신호는 페이지별로도 `site_page_views`(migration 374, 날짜·경로(`/en/`·끝 슬래시·쿼리 제외)·언어별 합계)에 더한다. 쿠키 없는 신호는 페이지별로 넣지 않아 스크레이퍼가 훑은 페이지마다 행이 생기지 않는다. 관리자 방문 통계(`/admin/visits`)의 조회는 `views`다. 새 메뉴를 만들면 `MENUS`와 `tests/unit/menu-views.js`에 함께 추가한다.

유입 경로(2026-12-13, migration 397): 같은 신호가 `document.referrer`를 함께 보내고, 서버는 그 호스트 이름만(소문자, `www.` 뗌; `services/referrers.js`) 날짜·메뉴·언어별 횟수로 `site_referrers`에 더한다. 사이트 안 이동·리퍼러 없는 방문·IP 주소·`localhost`는 세지 않는다. 검색 유입은 첫 페이지인 경우가 많아 쿠키와 상관없이 센다. 하루 호스트 300개까지, 180일 지나면 지운다. MCP `site_activity`의 `referrers`가 호스트별 합계와 도착 메뉴를 보인다. 검사: `tests/unit/measurement-referrers.js`.

관리자 방문 통계(2026-12-25): `/admin/visits?days=7|14|30|90`(`services/visit-stats.js`, `views/admin/visits.ejs`)가 위 집계 표들을 한 화면에 보인다. 기간 합계(조회·하루 평균·영어 비중·쿠키 없는 첫 신호), 날짜별 조회와 날짜별 첫 신호 막대(눈금이 달라 따로 그림), 메뉴(오늘·기간 조회, 대시보드에 있던 메뉴별 방문 표를 옮김)·많이 본 페이지 30개·유입 사이트 20개·결과 없는 검색 20개. 대시보드 맨 위의 오늘 조회·7일 조회 두 칸(`visitStats.headline`)과 「방문 통계」 버튼으로 들어간다. 합계 칸은 직전 같은 기간 대비 증감을 함께 보이고, 막대를 누르거나 가리키면 그 날짜와 값이 그림 아래에 뜨며(`public/js/admin-visits.js`), 많이 본 페이지는 인물·용어·사건·문헌·강좌 제목을 주소 위에 적는다(`services/page-titles.js`).

실사용 성능과 브라우저 오류도 같은 기준으로 센다(2026-11-02, migration 375). `public/js/site-vitals.js`(`partials/head`의 첫 지연 스크립트)가 페이지를 떠날 때 한 번 `POST /metrics/vitals { path, device, lcp, inp, cls }`를, 사이트 자기 스크립트(`/js/`·`/assets/`)가 낸 오류는 페이지당 5건까지 `POST /metrics/client-error`를 보낸다(`routes/site-metrics.js`). 값은 저장하지 않고 `site_web_vitals`에 날짜·메뉴·지표·기기(모바일 ≤768px)별 고정 구간(`services/web-vitals.js`의 `EDGES`, 좋음/나쁨 기준이 구간 경계)의 개수만 더하고, 오류는 `site_client_errors`에 날짜·위치(경로:줄:열)·메시지별 횟수만 더한다. 관리자 대시보드가 최근 7일의 메뉴·기기별 p75(구간 위 경계, 기기별 표, LCP·INP는 초·CLS는 소수, 판정은 칸 색)와 많이 난 오류 20건을 보인다. 백그라운드에서 열린 페이지는 LCP가 없어 보내지 않는다. 바이탈은 `site_seen`이 `2`인 브라우저(이 페이지 전에 이미 온 브라우저)에서만 센다(2026-12-13): 쿠키 없는 새 브라우저로 페이지마다 여는 스크레이퍼가 데스크톱 표본을 채워, 인물 메뉴 데스크톱 표본이 날마다 `first_views`를 따라갔다(12-02·03 하루 2,000건대, 조회는 40~70). 검사: `tests/unit/web-vitals.js`, `tests/browser/site-vitals.js`.

Redis(세션 저장소) 장애 중에는 로그인 기능만 멈춘다. 사이트 콘텐츠는 비로그인으로 모두 이용할 수 있다는 원칙에 따라 `config/session.js`가 세션 없이 비로그인 방문자처럼 응답하고, 모든 페이지 메뉴 아래에 `views/partials/site-notice.ejs` 장애 공지를 띄운다(이때 CommuLingo 짧은 공개 캐시도 쓰지 않음). 세션이 꼭 필요한 요청(`config/route-policy.js`의 `requiresSessionStore`: `/auth`·`/admin`·`/writer`·학습 진도 `/commulingo/progress`·CSRF 토큰이 필요한 쓰기)은 503(HTML 또는 `{"error":"login_unavailable"}`)이다. 채팅·학습 계측·관리자 문헌 API(IP 인증)는 계속 동작한다. 단 채팅은 비로그인으로 처리되어 장애 중 대화는 `chat_logs.user_id` 없이 이 브라우저 식별값(fingerprint)으로 저장된다. 계정 대화 조회는 `user_id`가 계정인 행에 더해 `user_id`가 비고 요청 식별값(로그인 때 `user_fingerprints`에 연결된 것과 이 브라우저의 것)인 행도 읽으므로(`config/chat-log-store.js`, leninbot `chat_identity_clause`), 복구 뒤 계정 목록에 그대로 나온다. 같은 규칙으로 연결된 브라우저에서 로그인 전·세션 만료 중 나눈 대화도 계정 목록에 포함된다. 공지 문구의 「학습·채팅 기록 연동」은 학습 기록 동기화와 채팅 기록의 계정 연동을 가리킨다. Redis 명령은 끊긴 동안 대기열에 쌓지 않고 즉시 실패한다(`disableOfflineQueue`). 홈·글·일기·큐레이션·보고서 목록은 원본 조회가 실패하면 "불러오지 못함" 안내와 `no-store`를 내고, 보여 줄 것이 전혀 없는 목록은 503이다(홈은 메뉴가 동작하므로 200). nginx는 3002를 `backup` upstream으로 두어 주 컨테이너가 재시작되는 동안 대기 컨테이너가 응답한다(502 없음). 저장소의 `nginx/leninbot-frontend.conf`를 고치면 `sudo cp nginx/leninbot-frontend.conf /etc/nginx/sites-available/leninbot-frontend && sudo nginx -t && sudo systemctl reload nginx`로 반영한다. 성공한 deploy는 전체 릴리스 검증으로 간주하며 같은 검사를 전후에 다시 돌리지 않는다. 배포 뒤에는 변경이 영향을 준 운영 경로 하나만 확인한다. 빌드 후 검증 실패 시에만 관련 로그와 검사를 추가로 확인한다.
- 현재 deploy는 로컬 커밋과 **실제 운영 컨테이너의 revision label**을 비교한다.
- deploy는 추적 파일의 커밋되지 않은 변경이 있으면 거부한다. 릴리스는 커밋의 `git archive`이므로 미추적 파일은 막지 않고 개수만 알린다.
- 운영 재시작은 `scripts/deploy --restart`를 사용한다. 단순 docker restart는 같은 코드 릴리스로 다시 뜰 뿐 새 코드를 반영하지 않는다.

### 이미지와 코드 분리 (2026-10-05)

- 이미지(`Dockerfile`)에는 Node와 운영 의존성(`/node_modules`)만 있다. `.dockerignore`는 `package.json`·`package-lock.json` 외 모두 제외한다. 태그는 `leninbot-frontend:deps-<Dockerfile·.dockerignore·package*.json 해시>`이고, 같은 태그가 있으면 빌드하지 않는다. 즉 의존성·Dockerfile을 바꾼 배포만 이미지를 빌드한다. 빌드 후 `leninbot-frontend`(태그 없음) 이름도 붙여 dev-preview가 쓰게 하며, 이전 `deps-*` 이미지는 배포 정리 단계에서 지운다(사용 중이면 남음).
- 코드는 커밋별 읽기 전용 릴리스 `.app-releases/<full sha>/`(기본 위치는 `FRONTEND_DATA_DIR` 부모, `APP_RELEASE_HOST_DIR`로 변경)를 `/app:ro`로 마운트한다. `git archive`로 추출하며 `data/`(별도 마운트)와 `scripts/lib/runtime-paths.js`의 `RELEASE_EXCLUDES`(dev_docs·docs·shots 등 호스트 전용)를 뺀다. 약 42MB, 같은 커밋 재시작은 재사용, 최근 5개만 남긴다(실행 중인 것은 항상 유지). Node는 `/app`에서 위로 올라가 `/node_modules`를 찾는다.
- 런타임 변경 판정: `node scripts/lib/runtime-paths.js <배포 리비전> <HEAD>`가 앱이 읽는 변경 파일을 출력한다. 비어 있으면(문서, `scripts/lib/` 밖의 호스트 스크립트, nginx·ops 설정 등만 변경) deploy는 재시작 없이 종료한다. `data/`·`scripts/lib/`은 런타임으로 본다. 이 경우 컨테이너 리비전 라벨은 이전 커밋으로 남으며, 다음 런타임 변경 배포 때 함께 반영된다. 강제하려면 `--restart`. 같은 판정이 CSS 전용 게시의 허용 범위에도 쓰인다. 서버 코드가 새 디렉터리를 읽게 되면 이 목록을 함께 확인한다.
- `scripts/dev-preview`는 작업 트리 전체를 `/app`에 마운트하고 `/app/node_modules`를 빈 tmpfs로 가려 이미지 의존성을 쓴다.
- data/는 `/home/grass/frontend/data:/app/data`로 마운트되어 실시간 반영된다. 수정본을 검증한 후 원자적으로 교체하고 콘텐츠별 캐시 갱신 절차를 따른다.
- DB 연결 이상 복구의 최소 절차는 [AGENTS.md](../AGENTS.md)에 있다.
- CommuLingo 데이터 조회·편집과 운영 상태는 관리자 MCP(`127.0.0.1:3100/mcp`, 클라이언트별 토큰·scope)로 다룬다. 웹사이트에는 CommuLingo 편집 화면·API가 없다. 설계와 등록은 [관리자 MCP](commulingo-admin-mcp.md).
- 운영 DB 조회는 `scripts/query-db "SELECT ..."`. 읽기 전용 계정 `leninbot_ro`(leninbot `scripts/setup_readonly_db_role.sh`가 만든 계정, 비밀번호 `~/.config/leninbot/db_ro_password`, grass만 읽음)로 `127.0.0.1:5434`에 붙고, 문장 하나의 SELECT/WITH/SHOW/EXPLAIN만 받는다. DB 쪽에서도 쓰기를 거부한다. 서비스 비밀번호를 빌리지 않는다.

## 장애 점검

최근 글·보고서·허브 큐레이션·일기 목록이 갑자기 "목록을 불러오지 못했습니다"(503)를 내거나 `/ready`가 `db:false`면 `docker logs leninbot-frontend`에서 `:5432` 연결 오류를 보고, `leninbot-pg`가 healthy인지(`docker ps`), 두 컨테이너가 `leninbot_default`를 공유하는지 확인한다. frontend는 이 네트워크로 `leninbot-pg`(`DB_HOST=leninbot-pg`)와 Redis에 붙는다.

```bash
docker inspect leninbot-frontend --format '{{range $name,$net := .NetworkSettings.Networks}}{{println $name $net.IPAddress}}{{end}}'
docker network connect leninbot_default leninbot-frontend  # 빠졌으면
```

그다음 `/`, `/posts`, `/reports`, `/hub`, `/ai-diary`에 내용이 다시 나오는지 본다.

## CommuLingo 검색 회귀 검사

- `npm test`는 검색 순위·분류·페이지 처리와 공통 요청 제어의 취소·늦은 응답 무시를 검사한다.
- 브라우저 검사는 `BASE_URL=https://cyber-lenin.com npm run test:commulingo-search:browser`로 실행한다. 기본 주소는 `http://127.0.0.1:3001`이며 미리보기 주소도 지정할 수 있다. Playwright와 Chromium이 필요하다.
- 실제 사전에서 검색·분류·페이지 이동·정렬·영문·모바일·그룹 로딩 재시도를 확인한다. 오류는 해당 브라우저의 요청 가로채기로만 재현하며 서버 데이터를 변경하지 않는다. 화면 캡처는 `/tmp/dictionary-search-mobile.png`에 저장한다.
- 검색 UI 변경 때 운영 배포 후 한 번 실행한다. 미리보기와 운영에서 같은 브라우저 검사를 반복하지 않는다.

## CommuLingo 데이터

- 정확한 경로·캐시·검증은 [데이터 운영 스킬](../.claude/skills/commulingo-data-ops/SKILL.md)을 해당 작업 때 읽는다.
- 데이터 읽기·쓰기는 [관리자 MCP](commulingo-admin-mcp.md)가 기본 경로다: 인물·용어·사건·직책은 `editorial_store`/`editorial_batch`/`people_upsert`, 참고 문헌은 `doc_put`, 데이터 문서는 `data_document_put`, 링크 승인은 `link_reviews_apply`, 입장 모음·차단 목록·일반 별칭·사건별 링크 예외·폐기 id는 `registry_edit`. 쓰기 도구는 기본 dry-run이다. 아래 CLI(`commulingo-people-upsert`, `commulingo-docs`, `commulingo-data`, `review-commulingo-links.js`)는 같은 저장소를 쓰는 대안이다.
- 기존 인물·용어 수정에는 expectedRevision, 모든 쓰기에는 sources, 사실 필드에는 evidence가 필요하다. 검토 대기는 HTTP 202이며 내용은 승인 전까지 바뀌지 않는다. 손 SQL로 저장소를 우회하지 않는다.
- 저장소를 비켜 간 SQL이 commulingo_people*에 닿았다면 MCP `audit_run`으로 audit-person-card-fields, audit-person-native-names, audit-person-patronymics, audit-person-name-order를 돌린다.
- 콘텐츠 값은 데이터 파일/DB가 원본이다. 코드의 FALLBACK/SEED만 바꿔 운영 콘텐츠를 수정하려 하지 않는다. 역할 아이콘·국기 SVG 같은 코드 에셋은 별도 배포 대상이다.
- 코드의 DB 사본을 수정했다면 배포 뒤 `docker exec leninbot-frontend node /app/scripts/check-commulingo-code-db-drift.js`로 일치 여부를 확인한다.
- 콘텐츠 규칙은 scripts/lib/commulingo-checks.js에 있다. 코스 구조나 문항을 바꿀 때는 관련 smoke 또는 validator 하나를 실행한다. 단순 공개 여부나 메타데이터 변경에는 해당 공개 결과를 확인하는 표적 검사만 쓴다. `--prune-baseline`은 기존 위반을 실제로 고쳤을 때만, `--no-baseline`은 전체 품질 감사 때만 실행한다.
- 학습 강좌는 데이터 문서 `course/<id>`다(2026-11-01부터). 수정·추가·공개(`publicChapterLimit`)는 `data_document_put`(또는 `scripts/commulingo-data put`) 한 번이고 커밋·배포·캐시 퍼지가 필요 없다. 쓰기 검사와 절차는 [데이터 운영 스킬](../.claude/skills/commulingo-data-ops/SKILL.md#lessons-and-courses), 설계는 [git 분리 4단계](commulingo-data-off-git.md#4단계-학습-강좌-2026-11-01).
- 인물·용어·사건·링크 승인과 DB 등록부는 DB가 원본이라 수정에 커밋이 필요 없다. 아래 작업물 보관만 한다.
- DB 스크립트는 scripts/lib/bootstrap으로 저장소 루트 환경을 로드한다. 끝난 일회성 스크립트는 저장소에 두지 않는다(기록은 git 이력과 작업 폴더 README).
- 인물 필드 설계는 [인물 모델 문서](commulingo-people.md), 변경 순서와 완료 상태는 [인물 편집 체크리스트](archive/commulingo-people-editing-plan.md)를 참고한다.

### CommuLingo 작업물 R2 보관

DB에 쓰는 작업의 입력과 기록은 git이 아니라 R2(`cyber-lenin-backups` 버킷의 `commulingo-work/`)에 둔다.

- 대상: `scripts/content/`(배치 명세·빌드 스크립트), `scripts/reviews/`(링크 승인 파일), `scripts/migrations/data/`(DDL 없는 데이터 SQL과 적용 전 백업), `docs/`의 번역·검토용 원본 자료(저장한 웹페이지 `*.html`, PDF·스캔·텍스트 덤프·전자책·압축 파일). 사이트는 참고 문헌을 DB에서 내보내므로 `docs/` 원본은 쓰지 않는다. 이 디렉터리들의 새 파일은 gitignore된다(`docs/`는 확장자 목록으로, 메모 `*.md`와 하위 디렉터리는 추적). 이미 추적 중인 파일(테스트 fixture, `scripts/content/event-control/` 원본 등)은 그대로 git에 남고, 테스트나 앱이 읽어야 하는 새 파일만 `git add -f`로 추가한다.
- 보관: `scripts/archive-work-r2`가 대상 디렉터리의 미추적 파일을 `commulingo-work/<scripts/ 아래 경로>`(docs는 `commulingo-work/docs/<경로>`)로 올린다. md5가 원격 ETag와 같으면 건너뛰고, 내용이 바뀌면 이전 객체를 `commulingo-work/.history/<경로>.<옛 md5 앞 8자>`로 복사한 뒤 덮어쓴다(삭제하지 않는다). `--dry-run`, `--list`, `--get <key> [out]`(복원)이 있다. `scripts/apply-migration`은 `scripts/migrations/data/` 파일을 적용한 뒤 자동으로 실행하고, `ops/systemd/commulingo-work-archive.{service,timer}`(시스템 유닛, 설치는 `sudo ops/systemd/install-commulingo-work-archive`)가 매시간 실행한다. 2026-10-08 설치·첫 업로드(46개, 27.6MB). 2026-10-25 `docs/` 원본 추가(추적하던 PDF·텍스트·스캔 27개는 git에서 빼고 디스크에 남김).
- 에이전트 세션은 sudo가 없으므로 직접 실행하거나 재시도하지 않고 매시간 타이머에 맡긴다(터미널도 캐시된 sudo도 없으면 업로드는 안내만 내고 exit 0, `--list`·`--get`은 exit 1). 긴 배치는 중간 산출물을 디렉터리에 계속 써 두면 된다. 커밋은 하지 않는다.
- 데이터 전용 SQL은 `scripts/migrations/data/`에 둔다. `scripts/migrations/`의 339번 이후 파일에 DDL(CREATE·ALTER·DROP·COMMENT ON·GRANT·REVOKE)이 없으면 `npm test`(`scripts/check-migration-kinds.js`)가 실패한다.
- 자격증명: leninbot 백업 유닛과 같은 systemd credstore 키(`/etc/credstore.encrypted/r2_s3_access_key_id.cred`, `r2_s3_secret_access_key.cred`)를 이 유닛이 `LoadCredentialEncrypted=`로 직접 받는다. `.env`에는 두지 않는다. 래퍼는 `sudo systemd-run`으로 같은 구성의 임시 유닛을 띄운다(터미널이 없으면 `sudo -n`, sudo가 없으면 건너뛰고 타이머가 올린다). 계정 id는 leninbot `.env`의 `R2_CF_ACCOUNT_ID`. 클라이언트는 의존성 없는 `services/r2.js`다. 2026-10-08 이전 데이터 SQL 일부는 `cyber-lenin-backups/commulingo-migrations/`에 있다(옛 `scripts/archive-migrations-r2`, leninbot 자격증명 의존이라 폐기).
- 참고 문헌은 2026-10-08부터 DB(`commulingo_docs`)에 있다. 편집은 `scripts/commulingo-docs`(export → 수정 → put, `put-body`, `history`/`restore`), 규칙은 `data/commulingo/docs/README.md`. 서버는 `docs-snapshot.json`과 본문 캐시 `docs-cache/<sha256>.html`(둘 다 gitignore)로 서빙한다.
- 활동 카탈로그·정치국/서기국/조직국 명부·사건 지도 통제 단계·계보도는 2026-10-08부터 DB 문서(`commulingo_data_documents`, 키 `activity-catalog`·`politburo`·`event-control/<id>`·`genealogy/<id>`)다. 편집은 `scripts/commulingo-data`(export → 수정 → put, `history`/`restore`). 서버는 `data-documents-snapshot.json`으로 서빙하고, leninbot이 읽는 `activity-catalog.json`을 같은 경로에 써 둔다(둘 다 gitignore). DB도 스냅샷도 없는 저장소(클라우드 세션 테스트)는 고정 시드 `tests/fixtures/commulingo-data-documents-seed.json`을 쓴다. 이 시드는 데이터가 바뀌어도 갱신하지 않는다.
- 학습 강좌(옛 `courses/`, `lessons.json`)도 2026-11-01부터 DB 데이터 문서 `course/<id>`다([4단계](commulingo-data-off-git.md#4단계-학습-강좌-2026-11-01)). git에 남은 CommuLingo 데이터 파일은 계약 JSON(`person-editorial-contract.json` 등)뿐이다.

## 인증

Admin은 passkey-only이고 /admin/*와 `/commulingo/admin/api`는 ADMIN_ALLOWED_IPS 제한을 받는다. 운영(`NODE_ENV=production`)에서 이 값이 비면 전부 거부하고, 개발 환경에서만 비어 있을 때 허용한다. 소유자용 /writer는 공개 호스트에서 404다. RP 설정, 초기 등록, 복구는 [관리자 passkey 스킬](../.claude/skills/admin-passkeys/SKILL.md)을 해당 작업 때 읽는다.

### 다른 세션 끊기 (2026-12-23)

비밀번호를 바꾸면 그 계정의 다른 세션이 끝난다. 계정마다 Redis에 세션 횟수(`auth:epoch:<id>`, `services/session-epoch.js`)를 두고, 세션은 로그인 때의 횟수를 지닌다. 세션 관문(`config/session.js`)이 요청마다 둘을 견주어 뒤처진 세션을 비로그인으로 돌린다. 비밀번호 변경은 횟수를 올리고 바꾼 그 세션에만 새 횟수를 적어 넣는다. 관리자가 계정을 지우거나 합쳐 없앤 경우(`/admin/api/users`)에는 횟수만 올려 그 계정의 세션이 모두 끝난다. 횟수 조회가 실패하면 세션은 그대로 둔다(세션과 같은 Redis라, 장애는 위 세션 장애 처리로 간다).

## 스크립트 CSP (2026-12-23)

`script-src`에 `'unsafe-inline'`이 없다(`config/security.js`). 페이지에 끼어든 마크업은 스크립트를 실행하지 못한다.

- 인라인 스크립트는 해시로만 허용한다. `config/csp-inline.js`가 시작할 때 `views/`와 `public/*.html`의 `src` 없는 `<script>`(JSON 데이터 블록 제외, 링크 미리 받기 규칙 `speculationrules` 포함)를 모두 읽어 SHA-256을 헤더에 넣는다.
- 그래서 **인라인 스크립트 안에는 템플릿 태그(`<% %>`)를 쓸 수 없다.** 값이 바뀌면 해시가 달라져 막힌다. 값은 옆의 `<script type="application/json">` 블록, `<meta>`, `data-` 속성으로 넘긴다(예: `views/partials/commulingo-strings.ejs`, 로그인·계정 화면의 `#page-strings`).
- 인라인 이벤트 속성(`onclick="…"`)과 `javascript:` 주소는 쓰지 않는다. 카드 안 링크의 전파 차단은 `data-stop-click`(`public/js/common.js`)으로 한다.
- 라이브러리는 모두 이 원본에서 낸다(`public/js/vendor/`: marked, DOMPurify, simplewebauthn, 장갑열차·지하 인쇄소 게임의 Three.js). 파일 이름에 버전이 있고 `integrity`가 붙는다.
- 새 인라인 스크립트는 서버를 다시 띄워야 헤더에 들어간다(배포가 한다). `tests/unit/csp-inline.js`가 세 규칙과 헤더를 검사한다. 화면 확인은 브라우저 콘솔의 CSP 위반으로 본다.
- `style-src`의 `'unsafe-inline'`은 그대로다.

## CSS와 미리보기

- assetVersion: ASSET_VERSION → GIT_SHA → 부팅 시각 fallback. 동일 리비전의 URL은 재시작에도 안정적이다. 운영 HTML에서는 `/js/…js?v=<assetVersion>`이 파일 내용 해시(앞 16자)로 바뀐다(`config/js-versions.js`, `middleware/view-locals.js`의 `res.send`). 바뀌지 않은 스크립트는 배포를 지나도 주소와 1년 캐시를 유지한다. CSS는 CSS 릴리스(`/assets/<내용 ID>/…`)가 같은 일을 한다. DEV_MODE에서는 바꾸지 않는다.
- 모바일 높이는 dvh를 사용한다. 실제 화면은 직접 브라우저로 검증하고, 사용자가 temp_dev/ 스크린샷을 지정하면 먼저 읽는다.
- 운영은 127.0.0.1:3000에 바인딩된다. 모바일에서는 운영 도메인 또는 Tailscale 미리보기를 사용한다.
- `scripts/dev-preview start|stop|restart|status|logs`: leninbot-frontend-dev, Tailscale :3001, DEV_MODE=1, view/static 캐시 비활성화. 컨테이너 정의(포트·볼륨·환경·네트워크)는 `scripts/dev-preview.compose.yml`에 있고 스크립트가 값을 채워 `docker compose`로 띄운다(2026-12-26). 운영 컨테이너는 `scripts/deploy`의 `docker run` 그대로다. 평소에는 꺼 둔다(운영처럼 DB를 주기 조회하고 약 350MB를 쓴다). 개발 세션에서 `start`로 켜고 끝나면 `stop`한다. 재부팅 뒤 다시 켜지지 않고, 켠 뒤 `DEV_PREVIEW_TTL`(기본 4h, 0이면 끄지 않음)이 지나면 저절로 멈춘다. 운영 `scripts/deploy`와 마찬가지로 실행한 사람이 아니라 `data/` 소유자의 UID로 실행하므로 root로 실행해도 root 소유 파일이 생기지 않는다. 보고서 렌더 캐시는 운영과 섞이지 않게 `data/cache/report-renders.dev.json`을 따로 쓴다. 운영 캐시(`report-renders.json`)는 leninbot 파이프라인이 읽는다.
- Android 원격 디버깅은 chrome://inspect를 사용할 수 있다.

## CSS 독립 게시 (2026-10-05)

- 최초 구조 전환 뒤 운영 컨테이너는 호스트 `.css-releases/`를 `/app/css-releases:ro`로 읽는다. nginx는 계속 Express로 프록시한다. 작업 중인 `public/`은 운영에 마운트하지 않는다.
- CSS를 수정한 뒤 `node scripts/build-site-css.js`와 `node scripts/build-commulingo-list-css.js`로 필요한 파생 파일을 생성하고 커밋·푸시한다. 공산링고 기능 클래스를 새로 쓰거나 옮겼으면 먼저 `node scripts/commulingo-css-features.js`([페이지 속도](page-speed.md)). 뷰별 기능 표(`config/commulingo-page-css.js`)나 라우트가 바뀌면 `deploy-assets`가 아니라 전체 배포다. `scripts/deploy-assets publish`는 **커밋된 HEAD**를 임시 디렉터리에 추출해 파생 파일 일치, CSS 구문, 로컬 의존 파일을 검사한 뒤 게시한다. 전체 테스트·이미지 빌드·컨테이너 교체는 실행하지 않는다. 배포 뒤 대표 화면만 브라우저로 확인한다.
- `scripts/deploy-assets status`: 앱별 활성 릴리스와 소스 리비전. `.css-releases/history.jsonl`에는 이전/새 릴리스가 남는다. `scripts/deploy-assets rollback <32자리 릴리스 ID>`는 현재 앱과 호환되는 릴리스의 파일 해시를 검사한 뒤 원자적으로 되돌린다. 재빌드·재시작은 없다.
- 전체 배포와 CSS 게시·롤백은 `.css-releases/deploy.lock`을 공유하고 동시 실행을 거부한다. 별도 worktree에서 작업하면 두 스크립트에 같은 절대 경로의 `CSS_RELEASE_HOST_DIR`를 지정한다. 기본 전체 배포 경로는 `FRONTEND_DATA_DIR` 부모 아래 `.css-releases`; CSS 게시 기본은 저장소 루트 아래 `.css-releases`다.
- CSS와 그 폰트·이미지·import 의존 파일은 파일마다 내용 주소 `/assets/<그 파일 sha256 앞 32자리>/<파일>`(매니페스트 schema 2, 2026-11-02부터)이며 1년 immutable이다. 저장 위치는 `.css-releases/content/<내용 ID>/<파일>`, 릴리스 디렉터리에는 `manifest.json`만 둔다. CSS 안의 의존 URL도 의존 파일의 내용 ID라서, 바이트가 바뀌지 않은 파일은 앱 배포·CSS 게시를 거쳐도 URL이 같고 방문자는 다시 받지 않는다(이전에는 릴리스 ID가 앱 리비전을 포함해 배포마다 Pretendard 329KB 등을 다시 받았다). schema 1 릴리스(`releases/<release>/public/...`, 2026-11-01 이전 게시분)는 그대로 제공하고 롤백도 된다. 이전 URL을 덮어쓰거나 삭제하지 않는다. 자동 삭제는 구현하지 않았으며, 보존 공간이 늘어나는 것은 의도한 정책이다. 삭제를 도입할 때에는 마지막 참조부터 최소 1년과 오래 열린 페이지를 고려해야 한다. staging·매니페스트·이력은 HTTP로 제공하지 않는다.
- 앱의 full Git SHA별 `active/<sha>.json`을 요청 시작 때 한 번 캡처한다. HTML 캐시에서 나온 응답, 영어 페이지, 오류 페이지, preload와 스크립트에 전달하는 CSS URL까지 전송 시 같은 릴리스로 바꾼다. 새 포인터가 손상되거나 릴리스 검증이 실패하면 마지막 정상 릴리스를 유지한다. 처음부터 읽을 수 없으면 코드 릴리스 안의 기존 `/css/...?...`로 폴백한다. 비 HTML 응답과 JS URL은 기존 정책을 유지한다. 별도 정적 nonogram HTML은 CSS 파일 참조가 없으며 이 게시 경로에 포함하지 않는다.
- EJS·JS·서버·의존성·폰트 원본·이미지 원본 변경은 기존 `scripts/deploy` 전체 경로를 사용한다. CSS 전용 게시에서는 운영 앱 리비전과 HEAD의 차이 중 런타임 파일(`scripts/lib/runtime-paths.js`)이 `public/css/*.css`뿐인지 검사한다. CSS와 EJS/JS를 함께 바꾸어야 하는 작업도 전체 배포한다. 순수 CSS라도 현재 앱의 마크업·JS와의 호환성은 작성자가 확인한다.
- 전체 배포는 새 앱의 CSS 릴리스를 standby 시작 전에 준비한다. 앱 리비전별 포인터이므로 standby 실패가 기존 앱의 CSS를 바꾸지 않는다. 같은 앱 재시작/재배포 또는 이전 앱 리비전으로 복귀할 때 이미 검증된 호환 포인터를 유지한다. swap 이전 중단은 standby를 정리하며 swap 이후 중단은 nginx가 쓸 standby를 남기고 복구 안내를 출력한다. 복구는 `scripts/deploy --restart`로 한다.
- 게시 뒤 원본 HTML과 새 CSS URL을 확인한다. 게시·롤백은 끝에 Cloudflare 엣지 전체를 비우므로 이전 CSS를 참조하는 HTML 사본이 남지 않는다. 삭제 실패 경고가 나오면 `node scripts/cloudflare-purge.js --everything`을 다시 실행한다.
- 배포 구조 회귀 테스트: `scripts/test css-releases` (전체 `scripts/test`에도 포함). 내용 주소 유지(새 앱 리비전·바뀌지 않은 파일), schema 1 릴리스 제공, 포인터 손상·누락·불완전 릴리스, 응답 스냅샷, 이전 URL 내용, 의존 파일, HTTP 캐시 정책·경로 차단, 잠금, 앱 호환 검사와 롤백을 검사한다.
