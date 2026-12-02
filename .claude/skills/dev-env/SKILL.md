---
name: dev-env
description: seedbook 로컬 dev 환경 상세 — `pnpm dev` 가 띄우는 앱·서버·소개 사이트·문구 검수 앱과 web 포트 프록시(dev-proxy), 워크트리 슬롯 자동 배정·슬롯 환경변수·슬롯 DB 준비, `pnpm wt:info|stop|down|gc`, 슬롯별 로그인(카카오·개발용 빠른 로그인), dev 브라우저의 WASM SQLite 기기 저장·알림 권한 흉내, 개발용 FAB. dev 서버를 띄우거나 끄거나 QA 환경을 준비할 때, 슬롯·포트·dev DB 문제를 풀 때, 개발용 FAB 에 항목을 더할 때 쓴다.
---

# 로컬 dev 환경

AGENTS.md "Dev topology" 의 자세한 내용이다. 슬롯 표와 "서버를 이름으로 끄지 않는다" 규칙은 AGENTS.md 에 그대로 있다.

> 경로 앞이 없는 `lib/…`·`features/…`·`components/…` 는 `apps/mobile/src/`, `server/…` 는 `apps/server/src/`, `app/api/…` 는 `apps/server/src/routes/` 아래다 (`apps/mobile/AGENTS.md` "코드 구조").

## Dev topology

- 호스트 `pnpm dev` 는 셋을 같이 띄운다: **앱 dev 서버 (Vite, apps/mobile, port 4001)**, **서버 (apps/server, Hono — `scripts/dev-server.mjs` 가 Vite SSR 로더로 띄우고 서버가 불러온 파일이 바뀌면 다시 띄운다, 루트의 로컬 환경 파일을 읽는다, port 4002)**, **소개 사이트 dev 서버 (Vite, apps/site, port 4004)**. 브라우저는 4001 하나만 연다 — Vite 가 앱 경로(`/home`·`/accounts/...` 등)에 SPA 를 주고, 소개(`/`)·약관(`/terms`·`/privacy` 와 버전 주소)·`/_site/*` 는 소개 사이트로, 그 밖(`/api`, 아이콘·`/sw.js` 등)은 서버로 넘긴다 (`apps/mobile/src/lib/dev-proxy.ts`). dev 전용 화면 `/dev/plant-preview` 는 앱 dev 서버가 준다 (`apps/mobile/dev/*.html`). 같은 origin 이라 쿠키 세션·카카오 로그인·개발용 빠른 로그인이 그대로 된다 (링크된 워크트리는 아래 슬롯 포트)
- dev 에서는 어떤 브라우저든 앱 경로에서 앱 화면을 받는다 (`decideAppRoute`, 번들 앱과 같은 규칙 — `/assets`·`/m/...`·`/admin`·지원하지 않는 앱 경로의 redirect, 끝 `/` 제거). 운영 웹은 앱 화면을 주지 않는다 (`app-structure` 스킬 `apps/server`)
- **듣는 주소**: dev 서버 넷(앱·서버·소개 사이트·문구 검수 앱)은 기본으로 **이 맥에서만** 듣는다 (`127.0.0.1`, 슬롯 환경변수 `SEEDBOOK_DEV_LISTEN_HOST`). 앱 dev 서버는 서버·소개 사이트에 `127.0.0.1` 로 넘긴다. 브라우저(`localhost:<web 포트>`)·iOS 시뮬레이터(`localhost`)·Android 에뮬레이터(`10.0.2.2` = 맥의 `127.0.0.1`)·`adb reverse` 는 그대로 붙는다. 같은 Wi-Fi 의 실기기(`dev:ios-device`·`dev:android-device`, live-reload `CAP_SERVER_URL=http://<맥 LAN IP>:…`)처럼 다른 기기가 맥 LAN IP 로 붙어야 할 때만 `pnpm wt:stop` 뒤 `SEEDBOOK_DEV_LISTEN_HOST=0.0.0.0 pnpm dev` 로 모든 주소를 열고, 다 보면 `pnpm wt:stop` → `pnpm dev` 로 되돌린다. 지금 주소는 `pnpm wt:info` 의 "듣는 주소". 운영 서버(`main.ts`, 컨테이너)는 이 값과 상관없이 모든 주소에서 듣는다.
- 컨테이너 postgres → `127.0.0.1:5432` 노출, 호스트 dev 가 그대로 접속
- DB 접근: `docker compose -f docker-compose.dev.yml exec postgres psql -U seedbook` (슬롯 DB 는 `-d seedbook_sN`)

## 워크트리 슬롯

슬롯 번호·포트·DB 표는 AGENTS.md "워크트리 슬롯" 에 있다.

- 브라우저·QA 는 web 포트를 연다. API 포트(서버)는 web 이 넘기는 곳이라 직접 열 일이 거의 없다. 문구 검수 앱(`apps/copy-studio`, `copy-catalog` 스킬)은 `pnpm dev` 가 studio 포트로 같이 띄운다.
- web 포트는 4000번대(슬롯 0 은 4001, 슬롯 N 은 4011..4091)다. 3000번대는 다른 개발 서비스(teum 의 3000+10N·3001+10N·3002+10N)와 겹친다. 운영 컨테이너의 web 포트는 3001 이다 (`deploy-ops` 스킬).
- 슬롯 DB 는 같은 dev postgres 컨테이너 안의 DB 다. 컨테이너·compose 프로젝트를 슬롯마다 따로 띄우지 않는다. 종목·가격은 시드 fixture 그대로이고, 최신으로 채우려면 `pnpm job daily-close` (자기 슬롯 DB, 네이버에서 종목 목록·그날 종가를 받는다 — 몇 분 걸린다).
- `pnpm dev`, `pnpm --filter @seedbook/server test:db`, `pnpm db:seed:reset` 이 슬롯을 따른다. 링크된 워크트리에서 처음 실행하면 **빈 슬롯을 자동 배정**(다른 워크트리가 쓰는 슬롯과 web·API·studio 포트가 이미 쓰이는 슬롯은 건너뜀)해 워크트리 루트의 `.worktree-slot` (gitignore) 에 `SEEDBOOK_SLOT=N` 을 쓰고, 메인 체크아웃의 로컬 환경 파일(루트·`apps/*`·`packages/*` 의 `.env.local` 등, 심링크는 심링크로)이 없으면 복사한다.
- 슬롯 N 에는 `PORT` (web), `API_PORT` (서버), `STUDIO_PORT` (문구 검수 앱), `SITE_PORT` (소개 사이트), `SEEDBOOK_DEV_LISTEN_HOST=127.0.0.1` (위 "듣는 주소"), `DATABASE_URL` (`127.0.0.1:5432/seedbook_sN`), `TEST_DATABASE_URL` (`…/seedbook_sN_test`), `BETTER_AUTH_URL=http://localhost:<port>` 를 넣는다. 이미 설정된 환경변수는 덮어쓰지 않는다.
- `pnpm dev` 는 시작할 때 슬롯 DB 를 준비한다: postgres 가 안 떠 있으면 `pnpm db:dev:up` 과 같은 명령으로 띄우고, DB 가 없으면 만들고, drizzle 마이그레이션을 적용하고(매번), 종목이 비어 있으면 `db:seed` (종목 fixture) 를 돌리고, 없는 dev 시나리오 사용자를 만든다 (`dev-seed` 스킬 "dev 사용자 시나리오", 슬롯 0 도). `db:seed:reset`·`db:seed:scenarios`·`db:seed:backup` 은 호스트 tsx 로 자기 슬롯 DB 에 돈다 (슬롯 0 은 메인 DB).
- `pnpm wt:info` (슬롯·URL·DB, 없으면 배정) / `pnpm wt:stop` (자기 슬롯 web·API·studio 포트를 듣는 프로세스의 cwd 가 자기 체크아웃 안일 때만 dev 서버를 끈다. DB·슬롯은 그대로, 메인 체크아웃에서도 동작. 다른 프로젝트·워크트리 프로세스면 끄지 않고 실패) / `pnpm wt:down` (이 워크트리의 dev 서버 종료 + 슬롯 DB 2개 drop + 슬롯 반납, 워크트리를 지우기 전에) / `pnpm wt:gc [--dry-run]` (살아 있는 워크트리가 쥐지 않은 `seedbook_s*` DB, 없어진 워크트리 경로(`~/.herdr/worktrees/seedbook/*`)를 cwd 로 쥔 node 프로세스, 없어진 워크트리의 `seedbook-<워크트리>` iOS 시뮬레이터를 정리. 슬롯 0·메인 체크아웃·살아 있는 워크트리는 건드리지 않는다. 머지 큐가 정리 때 `mergeQueue.gc` 로 돌린다). 새 슬롯을 배정할 때도 주인 없는 슬롯 DB 를 먼저 치운다.
- **슬롯 N 에서 로그인**: 카카오 OAuth Redirect URI 는 메인 `:4001` 과 슬롯 1~3 (`:4011`·`:4021`·`:4031`) 을 등록해 카카오 로그인이 된다. 슬롯 4~9 는 등록하지 않아 카카오 로그인이 안 된다. 카카오 로그인이 안 되는 슬롯은 로그인 화면의 "개발용 빠른 로그인 (카카오 우회)" (`/api/auth/dev-login`, 기본 `dev` 시나리오) 또는 개발용 FAB 의 "유저 상태" (상태를 골라 그 사용자로 들어간다) 로 QA 한다. localhost 쿠키는 포트를 가리지 않는다. 시드 시나리오는 저장 방식을 골라 둔 계정이라 새 포트(새 origin)에서도 그대로 열린다.
- **브라우저의 기기 저장은 dev 에서 WASM SQLite 가 기본이다**: 앱 dev 서버(Vite)에서는 브라우저가 localStorage 대신 WASM SQLite(`sql.js`, 파일은 IndexedDB `seedbook-device-db`)로 앱과 같은 `records` 테이블·제약을 쓴다 (`apps/mobile/src/lib/native/device-db/sqljs-driver.ts` `wantsDevSqlite`). 처음 켤 때 브라우저 데이터를 복사하고 원본은 남긴다 — localStorage 로 보려면 `seedbook.deviceDb=local` 쿠키를 둔다. 기기 저장소를 열지 못한 경우(앱 대신 오류 화면 `DeviceStorageGate` → "다시 시도")를 보려면 `seedbook.deviceDb=fail` 쿠키를 두고 새로고침한다 — 쿠키를 지우고 "다시 시도" 하면 정상으로 열린다. 네이티브 플러그인·OAuth 딥링크·기기 동작·릴리스 확인이 아니면 브라우저로 개발·QA 한다 (그런 확인은 세션 시뮬레이터의 Seedbook Dev 로, AGENTS.md "QA" · `ios-sim-qa` 스킬).
- **브라우저는 dev 에서 알림을 받을 수 있는 앱처럼 보인다**: 앱 dev 서버에서는 알림 권한을 흉내 내 (쿠키 `seedbook.devNotifications` = `prompt`(기본, 막 설치한 앱)·`granted`·`denied`, `off`(흉내 안 함 — 쿠키로만 둔다, FAB 에는 없다), `lib/native/dev-notifications.ts`) 알림 벨·알림함·알림 안내·알림 설정을 브라우저로 개발·QA 한다. 시스템 팝업 대신 바로 허용되고 원격 푸시는 오지 않는다. 개발용 FAB 의 "알림" 에서 권한 상태를 바꾸고, 알림 안내 기록을 지우고, 알림함에 예시 알림(이 계정)·예시 공지(이 dev DB 의 모든 사용자)를 넣는다 (`POST /api/dev/notifications`, 공지는 `{ "kind": "notice" }`). 프로덕션 빌드는 흉내 내지 않는다.
- **개발용 FAB** (`components/dev-tools/`): 앱 dev 서버(브라우저·Seedbook Dev)에서만 모든 화면(로그인·가입 단계 포함) 위에 뜨는 "DEV" 버튼, 끌어서 비켜 둘 수 있다. 누르면 1단계 항목(유저 상태 · 알림)이 펼쳐지고, 항목을 누르면 그 항목의 화면이 화면 전체로 열린다 — 유저 상태(지금 계정·상태, 어느 화면에서든 고르면 그 상태의 사용자로 바뀐다: "로그인 전" 은 로그아웃, 그 밖의 상태는 dev 시나리오를 처음 상태로 되돌려 로그인) · 알림(권한 흉내·알림 안내 다시 받기·예시 알림). 운영 빌드에서는 `NODE_ENV` 상수로 접혀 번들에서 빠진다 (`dev-tools.build.test.ts`). 개발용 스위치를 더할 때는 이 FAB 에 항목(`PAGES`)으로 둔다 (설정 화면에 따로 두지 않는다).

## Local dev

Local dev: `pnpm docker:dev` (또는 `pnpm db:dev:up`) 로 postgres 를 띄우고, 별도 터미널에서 `pnpm dev` 로 web 을 호스트에서 실행한다 (`pnpm dev` 는 postgres 가 없으면 띄운다). 스케줄러는 dev 에서 꺼져 있다 — 종목·종가는 `pnpm job daily-close` 로 채운다. 링크된 워크트리에서는 `pnpm dev` 가 슬롯 포트(앱 4001+10N, 서버 4002+10N)와 슬롯 DB(`seedbook_sN`, 없으면 만들고 시드)로 뜬다 (위 "워크트리 슬롯" 과 AGENTS.md 표 참조).
