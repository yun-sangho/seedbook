# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Build & Dev Commands

```bash
pnpm dev                              # 앱 dev 서버 (Vite, :4001 — 브라우저는 여기) + 서버 (Hono API, :4002) + 소개 사이트 (Vite, :4004)
pnpm build                            # Production build (runs format:check first)
pnpm lint                             # Biome lint (warnings fail)
pnpm check-types                      # TypeScript type checking
pnpm format                           # Biome format + import sort (`biome.json`)
pnpm --filter @seedbook/mobile test   # 앱 화면 Vitest (apps/mobile/src)
pnpm --filter @seedbook/server test   # 서버·대조·스크립트 Vitest (apps/server)
pnpm --filter @seedbook/server build  # 운영 서버 파일 하나 (apps/server/dist/server.js)
pnpm --filter @seedbook/site test     # 소개 사이트 Vitest (apps/site)
pnpm job <stock-list|daily-close>    # 스케줄러 작업을 손으로 한 번 (슬롯 DB, job_run 기록 — dev 는 스케줄러가 꺼져 있다)
pnpm server:cli <명령>                 # 서버 운영 명령 (crawl:*·snapshot:accounts·notify·migrate·backfill:*·legal:publish·notice:* — `apps/server/src/cli/commands.ts`)
pnpm --filter @seedbook/server test:watch
pnpm --filter @seedbook/server test:db   # DB integration tests (*.db.test.ts) — needs `pnpm db:dev:up`
pnpm docker:dev                       # Dev infra in Docker (postgres 하나, 예전 stock-crawler 컨테이너가 남아 있으면 지운다)
pnpm docker:dev:down                  # Stop dev stack
pnpm docker:dev:logs                  # Tail dev stack logs
pnpm db:dev:up                        # Postgres only
pnpm db:dev:down                      # Stop postgres only
```

Requires Node >= 24 (LTS, `.nvmrc`), pnpm 8.

### Dev topology

Web 은 **호스트에서** `pnpm dev` 로 직접 띄운다. Docker 안에서는 `postgres` 만 띄운다 — Docker for Mac (VirtioFS) 의 bind mount fs-event 전파 이슈로 컨테이너 내부 HMR 이 변경을 자주 놓치기 때문.

- 호스트 `pnpm dev` 는 셋을 같이 띄운다: **앱 dev 서버 (Vite, apps/mobile, port 4001)**, **서버 (apps/server, Hono — `scripts/dev-server.mjs` 가 Vite SSR 로더로 띄우고 서버가 불러온 파일이 바뀌면 다시 띄운다, 루트의 로컬 환경 파일을 읽는다, port 4002)**, **소개 사이트 dev 서버 (Vite, apps/site, port 4004)**. 브라우저는 4001 하나만 연다 — Vite 가 앱 경로(`/home`·`/accounts/...` 등)에 SPA 를 주고, 소개(`/`)·약관(`/terms`·`/privacy` 와 버전 주소)·`/_site/*` 는 소개 사이트로, 그 밖(`/api`, 아이콘·`/sw.js` 등)은 서버로 넘긴다 (`apps/mobile/src/lib/dev-proxy.ts`). dev 전용 화면 `/dev/plant-preview` 는 앱 dev 서버가 준다 (`apps/mobile/dev/*.html`). 같은 origin 이라 쿠키 세션·카카오 로그인·개발용 빠른 로그인이 그대로 된다 (링크된 워크트리는 아래 슬롯 포트)
- dev 에서는 어떤 브라우저든 앱 경로에서 앱 화면을 받는다 (`decideAppRoute`, 번들 앱과 같은 규칙 — `/assets`·`/m/...`·`/admin`·지원하지 않는 앱 경로의 redirect, 끝 `/` 제거). 운영 웹은 앱 화면을 주지 않는다 (아래 `apps/server`)
- 컨테이너 postgres → `127.0.0.1:5432` 노출, 호스트 dev 가 그대로 접속
- DB 접근: `docker compose -f docker-compose.dev.yml exec postgres psql -U seedbook` (슬롯 DB 는 `-d seedbook_sN`)

**워크트리 슬롯** — 여러 워크트리에서 동시에 개발할 수 있게 dev 서버 포트와 DB 를 슬롯 번호 N 으로 나눈다 (`scripts/worktree.mjs`, 순수 로직·테스트는 `scripts/worktree-lib.mjs` · `apps/server/test/worktree/`).

|                                | web (앱, Vite) | API (서버) | 문구 검수 앱 | 소개 사이트 | DB (dev / test:db)                         |
| ------------------------------ | -------------- | ---------- | ------------ | ----------- | ------------------------------------------ |
| 슬롯 0 (메인 체크아웃)         | 4001           | 4002       | 4003         | 4004        | `seedbook` / `seedbook_test` (기존 그대로) |
| 슬롯 N (링크된 워크트리, 1..9) | 4001+10N       | 4002+10N   | 4003+10N     | 4004+10N    | `seedbook_sN` / `seedbook_sN_test`         |

- 브라우저·QA 는 web 포트를 연다. API 포트(서버)는 web 이 넘기는 곳이라 직접 열 일이 거의 없다. 문구 검수 앱(`apps/copy-studio`, 아래 "문구")은 `pnpm dev` 가 studio 포트로 같이 띄운다.
- web 포트는 4000번대(슬롯 0 은 4001, 슬롯 N 은 4011..4091)다. 3000번대는 다른 개발 서비스(teum 의 3000+10N·3001+10N·3002+10N)와 겹친다. 운영 컨테이너의 web 포트는 3001 이다 (아래 "Deployment").
- 슬롯 DB 는 같은 dev postgres 컨테이너 안의 DB 다. 컨테이너·compose 프로젝트를 슬롯마다 따로 띄우지 않는다. 종목·가격은 시드 fixture 그대로이고, 최신으로 채우려면 `pnpm job daily-close` (자기 슬롯 DB, 네이버에서 종목 목록·그날 종가를 받는다 — 몇 분 걸린다).
- `pnpm dev`, `pnpm --filter @seedbook/server test:db`, `pnpm db:seed:reset` 이 슬롯을 따른다. 링크된 워크트리에서 처음 실행하면 **빈 슬롯을 자동 배정**(다른 워크트리가 쓰는 슬롯과 web·API·studio 포트가 이미 쓰이는 슬롯은 건너뜀)해 워크트리 루트의 `.worktree-slot` (gitignore) 에 `SEEDBOOK_SLOT=N` 을 쓰고, 메인 체크아웃의 로컬 환경 파일(루트·`apps/*`·`packages/*` 의 `.env.local` 등, 심링크는 심링크로)이 없으면 복사한다.
- 슬롯 N 에는 `PORT` (web), `API_PORT` (서버), `STUDIO_PORT` (문구 검수 앱), `SITE_PORT` (소개 사이트), `DATABASE_URL` (`127.0.0.1:5432/seedbook_sN`), `TEST_DATABASE_URL` (`…/seedbook_sN_test`), `BETTER_AUTH_URL=http://localhost:<port>` 를 넣는다. 이미 설정된 환경변수는 덮어쓰지 않는다.
- `pnpm dev` 는 시작할 때 슬롯 DB 를 준비한다: postgres 가 안 떠 있으면 `pnpm db:dev:up` 과 같은 명령으로 띄우고, DB 가 없으면 만들고, drizzle 마이그레이션을 적용하고(매번), 종목이 비어 있으면 `db:seed` (종목 fixture) 를 돌리고, 없는 dev 시나리오 사용자를 만든다 (아래 "dev 사용자 시나리오", 슬롯 0 도). `db:seed:reset`·`db:seed:scenarios`·`db:seed:backup` 은 호스트 tsx 로 자기 슬롯 DB 에 돈다 (슬롯 0 은 메인 DB).
- `pnpm wt:info` (슬롯·URL·DB, 없으면 배정) / `pnpm wt:stop` (자기 슬롯 web·API·studio 포트를 듣는 프로세스의 cwd 가 자기 체크아웃 안일 때만 dev 서버를 끈다. DB·슬롯은 그대로, 메인 체크아웃에서도 동작. 다른 프로젝트·워크트리 프로세스면 끄지 않고 실패) / `pnpm wt:down` (이 워크트리의 dev 서버 종료 + 슬롯 DB 2개 drop + 슬롯 반납, 워크트리를 지우기 전에) / `pnpm wt:gc [--dry-run]` (살아 있는 워크트리가 쥐지 않은 `seedbook_s*` DB, 없어진 워크트리 경로(`~/.herdr/worktrees/seedbook/*`)를 cwd 로 쥔 node 프로세스, 없어진 워크트리의 `seedbook-<워크트리>` iOS 시뮬레이터를 정리. 슬롯 0·메인 체크아웃·살아 있는 워크트리는 건드리지 않는다. 머지 큐가 정리 때 `mergeQueue.gc` 로 돌린다). 새 슬롯을 배정할 때도 주인 없는 슬롯 DB 를 먼저 치운다.
- **서버를 이름으로 끄지 않는다**: `pkill`·`killall`·`pgrep … | xargs kill` 처럼 이름·명령줄 패턴으로 끄는 것은 `-n`·`-f` 를 붙여도 금지다 (다른 워크트리·프로젝트의 서버까지 걸린다). dev 서버는 `pnpm wt:stop` 으로 끈다. QA 로 다른 포트에 띄운 서버(프로덕션 빌드 `node apps/server/dist/server.js` 등, Docker 컨테이너는 자기가 띄운 이름으로 `docker stop`)는 `lsof -nP -iTCP:<port> -sTCP:LISTEN -t` 로 PID 를, `lsof -a -p <pid> -d cwd -Fn` 로 cwd 를 확인해 자기 체크아웃 안일 때만 그 PID 를 `kill` 한다.
- **슬롯 N 에서 로그인**: 카카오 OAuth Redirect URI 는 메인 `:4001` 과 슬롯 1~3 (`:4011`·`:4021`·`:4031`) 을 등록해 카카오 로그인이 된다. 슬롯 4~9 는 등록하지 않아 카카오 로그인이 안 된다. 카카오 로그인이 안 되는 슬롯은 로그인 화면의 "개발용 빠른 로그인 (카카오 우회)" (`/api/auth/dev-login`, 기본 `dev` 시나리오) 또는 개발용 FAB 의 "유저 상태" (상태를 골라 그 사용자로 들어간다) 로 QA 한다. localhost 쿠키는 포트를 가리지 않는다. 시드 시나리오는 저장 방식을 골라 둔 계정이라 새 포트(새 origin)에서도 그대로 열린다.
- **브라우저의 기기 저장은 dev 에서 WASM SQLite 가 기본이다**: 앱 dev 서버(Vite)에서는 브라우저가 localStorage 대신 WASM SQLite(`sql.js`, 파일은 IndexedDB `seedbook-device-db`)로 앱과 같은 `records` 테이블·제약을 쓴다 (`apps/mobile/src/lib/native/device-db/sqljs-driver.ts` `wantsDevSqlite`). 처음 켤 때 브라우저 데이터를 복사하고 원본은 남긴다 — localStorage 로 보려면 `seedbook.deviceDb=local` 쿠키를 둔다. 네이티브 플러그인·OAuth 딥링크·기기 동작·릴리스 확인이 아니면 브라우저로 개발·QA 한다 (그런 확인은 세션 시뮬레이터의 Seedbook Dev 로, 아래 "QA").
- **브라우저는 dev 에서 알림을 받을 수 있는 앱처럼 보인다**: 앱 dev 서버에서는 알림 권한을 흉내 내 (쿠키 `seedbook.devNotifications` = `prompt`(기본, 막 설치한 앱)·`granted`·`denied`, `off`(흉내 안 함 — 쿠키로만 둔다, FAB 에는 없다), `lib/native/dev-notifications.ts`) 알림 벨·알림함·알림 안내·알림 설정을 브라우저로 개발·QA 한다. 시스템 팝업 대신 바로 허용되고 원격 푸시는 오지 않는다. 개발용 FAB 의 "알림" 에서 권한 상태를 바꾸고, 알림 안내 기록을 지우고, 알림함에 예시 알림(이 계정)·예시 공지(이 dev DB 의 모든 사용자)를 넣는다 (`POST /api/dev/notifications`, 공지는 `{ "kind": "notice" }`). 프로덕션 빌드는 흉내 내지 않는다.
- **개발용 FAB** (`components/dev-tools/`): 앱 dev 서버(브라우저·Seedbook Dev)에서만 모든 화면(로그인·가입 단계 포함) 위에 뜨는 "DEV" 버튼, 끌어서 비켜 둘 수 있다. 누르면 1단계 항목(유저 상태 · 알림)이 펼쳐지고, 항목을 누르면 그 항목의 화면이 화면 전체로 열린다 — 유저 상태(지금 계정·상태, 어느 화면에서든 고르면 그 상태의 사용자로 바뀐다: "로그인 전" 은 로그아웃, 그 밖의 상태는 dev 시나리오를 처음 상태로 되돌려 로그인) · 알림(권한 흉내·알림 안내 다시 받기·예시 알림). 운영 빌드에서는 `NODE_ENV` 상수로 접혀 번들에서 빠진다 (`dev-tools.build.test.ts`). 개발용 스위치를 더할 때는 이 FAB 에 항목(`PAGES`)으로 둔다 (설정 화면에 따로 두지 않는다).

### DB seed (capture/replay)

`seedbook.Stock` / `seedbook.StockPrice` 초기 데이터는 크롤러가 한 번 돈 뒤 스냅샷 파일로 캡처해 레포에 커밋한다. 하드코딩된 큐레이션 리스트는 쓰지 않는다 — 실 크롤러 산출물이 소스 오브 트루스. (모든 테이블은 `seedbook` 스키마. `public` 은 사용하지 않는다.)

- Fixture 경로: `packages/database/seed-data/{stocks,stock-prices,meta}.json`
- **캡처**: 메인 체크아웃에서 `pnpm job daily-close` 로 메인 dev DB 에 종목·종가를 채운 뒤(필요하면 `pnpm server:cli crawl:prices <YYYY-MM-DD>` 로 지난 거래일도) `pnpm db:seed:capture` 실행. `SEED_PRICE_DAYS` (기본 5) 로 최근 거래일 개수 조정.
- **재생**: `pnpm dev` 가 시작할 때 종목이 비어 있으면 자동 실행 (위 "워크트리 슬롯"). 수동: `pnpm db:seed`.
- 재생은 upsert 라 멱등. 수집 작업이 이후 덮어쓰므로 fixture 는 "최소한 이만큼은 있어야 함" 의미. 프로덕션에서는 실행되지 않음.

### dev 사용자 시나리오

dev 의 계정·자산 데이터는 **시나리오** 로 시딩한다 (`apps/server/src/dev-scenarios/`). 시나리오마다 사용자가 따로 있고, 개발용 FAB 의 "유저 상태" 에서 골라 들어간다 (로그인 화면의 "개발용 빠른 로그인" 은 기본 `dev`, `/api/auth/dev-login`, dev 빌드에서만 — 운영 빌드는 404). 목록은 `pnpm db:seed:list`: `dev` (예전 dev 사용자 — 목표에 가까운·크게 벗어난·포트폴리오 밖 종목·예수금만·연결 안 된 계좌, 계좌 없는 포트폴리오, 30일 계좌 총액 기록) · `new-user` (약관 동의 전) · `consented` (약관 동의 후, 첫 가입 흐름 처음부터) · `empty-pot` · `seed-planted` · `near-goal` (다음 단계 목표의 98%, 지난 수확 기록) · `drifting` (서버 이탈 7·14·28일째·알림 설정 — 식물 시듦은 기기 상태라 그 기기가 처음 본 날부터) · `drift-relative` (비례 기준 — 벗어난 화분·기준 안 화분) · `rain` (원금 −10%·−25%) · `rebalancing` (체결·주문·대기 할 일) · `local` (local 모드).

- **명령** (슬롯 DB 를 따른다): `pnpm db:seed:scenarios` (없는 시나리오 사용자를 만든다 — `pnpm dev` 가 시작할 때도 돌린다) · **`pnpm db:seed:reset [이름…]`** (그 시나리오를 처음 상태로, 이름이 없으면 모두) · `pnpm db:seed:backup <이름> [파일]` (시나리오 레코드를 백업 파일로 — local 모드 데이터는 기기에 있어, 그 시나리오로 로그인한 뒤 설정 > 데이터 가져오기로 넣는다).
- **되돌리기는 사용자를 지우고 새 id 로 다시 만든다** (모든 행이 cascade 로 지워진다). 세션 토큰은 시나리오마다 고정이라 로그인한 브라우저는 새로고침하면 새 계정으로 열리고, 기기 저장소는 계정 id 로 나뉘어 있어 지난 상태(가입 흐름 진행·local 데이터·동기화 커서)가 남지 않는다. **빠른 로그인은 고른 시나리오를 매번 처음 상태로 되돌린 뒤 들어간다** (`resetScenario`) — 첫 가입 흐름을 다시 보려면 개발용 FAB 의 "유저 상태" 에서 "막 가입"·"약관 동의 후" 를 고르면 된다 (로그인 전·가입 도중·로그인한 채 모두). 로그인하지 않고 되돌리려면 `pnpm db:seed:reset <이름>`.
- cloud 시나리오는 저장 방식을 `cloud` 로 골라 둔 계정이라 새 포트(새 origin)에서도 서버 데이터가 그대로 보인다.
- **쓰는 길**: 레코드는 `builder.ts` 로 레코드 정의(`RecordValues`)의 타입대로 만들고, push 와 같은 `applyOp` 로 쓴다 (정의 검증·기본값·`reserveChangeSeqs` 번호). 약관 동의·저장 방식·알림 설정·계좌 총액 기록도 앱 API 의 서버 함수(`recordConsents`·`chooseStorageMode`·`writeNotificationSettings`·`saveAccountSnapshots`)로 쓴다. 손으로 쓴 행·JSON 픽스처를 두지 않는다. 식물 목표는 앱의 계산(`plant-season.ts`)으로 정하고, 보유 수량은 시드할 때의 종가로 맞춘다 (종목 시드를 다시 캡처해도 비율이 같다).
- **운영에서 돌지 않는다**: `guard.ts` 가 `NODE_ENV=production`, 로컬이 아닌 DB 호스트, dev·테스트가 아닌 DB 이름(`seedbook`·`seedbook_sN`·`…_test` 만)을 거절한다 — 명령과 빠른 로그인이 모두 거친다.
- **시드 갱신 규칙 (반드시 지킨다)**: DB 표나 레코드 타입을 더하거나 바꾸면 시드도 같은 PR 에서 정한다.
  - `seed-plan.ts` 의 `SEED_PLAN` 에 `schema.ts` 의 **모든 표** 가 `scenarios` (어느 시나리오가 채우는지) · `stock-fixture` · `none` (시드하지 않는 이유) 중 하나로 있어야 한다. 동기화 레코드의 표(`RECORDS` 의 `table`)는 `scenarios` 여야 한다. 빠지면 `seed-plan.test.ts` (CI 단위 테스트) 가 실패한다.
  - `dev-scenarios.db.test.ts` (`test:db`) 가 모든 시나리오를 최신 마이그레이션 DB 에 시딩하고 앱이 읽는 길(동기화 pull → store compose, 약관·저장 방식·알림 설정 서버 함수)로 읽어 시나리오가 뜻한 상태인지, `scenarios` 표마다 행이 실제로 있는지 본다. 정의가 바뀌어 시나리오 값이 맞지 않으면 타입 검사나 이 테스트가 실패한다 — 시나리오를 고친다.

## Architecture

**Monorepo** (Turborepo + pnpm workspaces):

- `apps/mobile` — **앱 화면**: Vite + React 19 SPA (`src/`, 별칭 `@mobile/*`, SEED Design, stackflow) + Capacitor 네이티브 프로젝트 (`android/`·`ios/`). 앱은 `dist/` 를 바이너리에 담아 앱 origin(`capacitor://localhost`·`https://localhost`)에서 띄우고 API 는 운영 서버를 부른다 (`lib/native/bundled-app.ts`, `server.url` 은 dev live-reload `CAP_SERVER_URL` 때만). 번들 앱은 서버에 닿지 못해도 마지막으로 확인한 로그인으로 계정을 열고 서버가 세션이 없다고 답할 때만 닫으며 (`lib/offline-session.ts`), `/api/app-config` 의 `minSupportedVersion` 보다 낮으면 업데이트 화면으로 막힌다 (`apps/server/src/lib/app-config.ts`, 앱 버전 = `apps/mobile/package.json` `version`). 새로고침은 `reloadApp()` 으로만 (`lib/reload-guard.test.ts`). 시작점은 `index.html` → `src/main.tsx` (게이트 → `src/app/_stack` 스택이 URL 을 보고 화면을 그린다). **앱 경로**는 구역별 최상위 경로다 — `/home`(홈) · `/accounts(/:id)` · `/portfolios(/:id)` · `/rebalancing/...` · `/settings/...`, 규칙은 `lib/device.ts` (`APP_SECTIONS`, 서버의 `public/` 파일은 이 이름을 쓰지 않는다 — `apps/server/test/web/app-routes.test.ts`). 웹은 같은 도메인의 `/` 가 소개 페이지라 홈이 `/home` 이고, 번들 앱은 `/` 로 열려 `/home` 으로 옮긴다. 옛 경로 `/assets/...` (2026-11 까지) 는 번들 앱·dev 서버가 새 경로로 보낸다 (`currentAppPath`, 옛 번들·북마크 때문에 지우지 않는다). 화면 폴더는 `src/app/<구역>/`. 빌드(`vite build`)는 `dist/` 에 `index.html` + `_app/` (앱 경로와 겹치지 않게 번들 폴더 이름을 `_app` 으로). 앱 번들 빌드 값은 `process.env.SEEDBOOK_API_BASE_URL`·`SEEDBOOK_APP_BUILD`·`NODE_ENV` 를 `vite.config.ts` `define` 이 넣는다 (`import.meta.env` 는 쓰지 않는다 — 소개 사이트·서버도 같은 파일을 쓴다). CSP 는 빌드가 `index.html` 의 meta 로 건다 (인라인 스크립트 없음, `lib/csp.ts` `buildAppContentSecurityPolicy`)
- `apps/server` — **서버** (Hono, `@hono/node-server` 단독 프로세스, 운영 포트 3001): `src/app.ts` 가 `/api/*` 의 라우트 표(`ROUTES` → `src/routes/<경로>/route.ts`, 표준 `Request → Response` 함수)·better-auth(`/api/auth/*` → `auth.handler`)·CORS(`src/lib/cors.ts`)·`/api/health`(`version` = 이미지 커밋 sha `SEEDBOOK_APP_BUILD`) 를 둔다. 서버 로직은 `src/<도메인>/` (동기화·푸시·약관·번들·dev 시나리오 등), 인증·시세는 `src/lib/`. 별칭 `@server/*` (= `src/*`), 테스트 도우미 `@test/*` (= `test/*`). `src/web.ts` 가 운영 웹 전체다: `/api/*` → `app.fetch`, 앱 경로 redirect, `public/` 파일(아이콘·`sw.js`), 그 밖은 소개 사이트 빌드(`apps/site/dist`, `src/site/static-site.ts`, nonce 없는 CSP 헤더). **앱 화면은 서빙하지 않는다** (2026-12 모바일 웹 종료 — 앱 화면은 네이티브 앱 번들·OTA 번들로만 나간다): 브라우저(휴대폰·태블릿·데스크탑·설치된 PWA)의 앱 경로(`/home`·`/accounts/...`, 옛 `/assets`·`/m`·`/admin`)는 앱 설치 안내가 있는 소개 페이지(`/`)로 307, 옛 `/m/terms` 같은 사이트 페이지는 공개 주소로, 끝 `/` 는 308 로 뗀다 (`apps/mobile/src/lib/device.ts` `decideWebRoute`, `Location` 은 경로만). 예전 PWA 서비스 워커는 `public/sw.js` (kill switch — 캐시를 지우고 스스로 해제한다) 가 대신한다, 지우지 않는다. `src/server.ts` `startServer` 가 듣기·스케줄러(`SCHEDULER=on` 일 때만, 기본 꺼짐)를, `src/main.ts` 가 운영 시작·SIGTERM 종료를 맡는다. 빌드(`vite.build.config.ts`)는 의존성까지 `dist/server.js` 하나로 묶는다 — 이미지에 node_modules 가 없다. 서버 아이콘 원본은 `brand/mark.svg` (`pnpm brand:icons`). 라우트를 더하면 `ROUTES` 에도 적는다 (`app.test.ts` 가 파일과 대조한다)
- `apps/site` — **소개 사이트** (Vite + React): 소개(`/`)·이용약관(`/terms`)·개인정보처리방침(`/privacy`, 버전 주소 `/<문서>/<버전>`). 빌드(`pnpm --filter @seedbook/site build`)가 페이지마다 `renderToString` 으로 HTML 을 미리 그리고(`scripts/prerender.ts`, `dist/{index,terms,privacy,404}.html`) 브라우저가 hydrate 한다. 자산은 모두 `/_site/` 아래(`base`, 앱 경로와 겹치지 않게). 약관 본문은 HTML 에 없다 — 브라우저가 `/api/legal/<문서>/versions` (모든 버전 원문)를 받아 오늘 시행 중인 버전(주소에 버전이 있으면 그 버전)을 고른다 (`@mobile/lib/legal/load-legal-document.ts`, 앱 안 문서 화면도 같다). 기기 구분(iOS 앱 safe area)·색 모드·3D 정원은 브라우저에서 한다. 앱 코드(정원·SEED UI)를 `@mobile/*` 로 가져다 쓰고 스타일 원본도 `apps/mobile/src/globals.css` 하나다. 페이지 주소 규칙은 `src/pages.ts` 한 곳 (서버도 쓴다)
- `apps/copy-studio` — 문구 검수 앱 (dev 전용 Vite + React + shadcn/ui, `src/components/ui`). 배포하지 않는다 — 아래 "문구"
- `packages/` — shared configs (tailwind, tsconfig), copy (문구 카탈로그·생성기·규칙, 개발용 — 아래 "문구"), database (Drizzle ORM, 서버 전용), domain (서버·앱 공용 순수 TS — 문구 런타임·생성된 `m`, 동기화 레코드 정의, `v1/*-record.ts` 행 변환·검증, `kst`, `account-snapshot-values`, 약관 `legal`)
- **앱 코드는 서버 코드를 import 하지 않는다** (앱 번들로 나간다): `apps/mobile/src` 에서 `@server/*`·`@seedbook/database`·node 모듈 금지 (타입 import 포함). 서버·소개 사이트가 앱 코드를 가져다 쓰는 것(`@mobile/*`)은 된다. 서버와 같이 쓰는 순수 로직은 `@seedbook/domain/<경로>` 에 두고 양쪽이 거기서 import 한다. biome `noRestrictedImports` (biome.json overrides) 가 직접 import 를, `apps/mobile/src/lib/client-imports-guard.test.ts` 가 간접으로 닿는 것(앱 밖 파일 전부)까지 막는다. 서버와 클라이언트 코드를 함께 쓰는 테스트(예: 동기화 엔진 ↔ 서버 `test/sync/*.db.test.ts`, 대조 테스트)는 apps/server 에 둔다.
- database 패키지가 import 하는 domain 모듈 (`kst`·`anonymous-identity`·`account-snapshot-values`·`legal/types`·`legal/markdown`) 은 다른 모듈을 import 하지 않는다 — database 패키지의 타입 검사(nodenext `tsc`)가 확장자 없는 상대 import 를 못 푼다 (`packages/domain/src/database-imports.test.ts`). 운영에서 database dist 를 node 로 돌리던 stock-crawler 는 서버에 합쳐 없어졌다 — database tsconfig 를 bundler 해석으로 바꾸면 이 제약을 풀 수 있다. 여러 파일에 걸친 서버 전용 로직은 database 에 둔다.
- 도구: TypeScript 7 (네이티브 `tsc`, `@types/*` 는 tsconfig `types` 에 적어야 포함된다), Biome (lint + format)

**Service scope**: 투자 (계좌·보유 종목), 포트폴리오 (목표 비중), 리밸런싱 세 가지만 다룬다. 이 셋을 먼저 확실히 만든 뒤 도메인을 하나씩 넓힌다. (저축·대출·실물자산·자산 계획·자산 기록은 2026-11 제거됨 — DB 테이블도 마이그레이션 0027 에서 지웠다.)

**Feature organization** (`apps/mobile/src/features/<domain>/`):

- `types/` — interfaces and constants
- `stores/` — Zustand store (one per domain: investments, portfolio, rebalancing)
- `utils/` — calculation logic and helpers (kept out of components for testability)
- `components/` — domain-specific UI

**Cross-feature code** lives in `apps/mobile/src/utils/` (number-format, monthly-summary-utils) and `apps/mobile/src/components/` (shared UI). 아래에서 경로 앞이 없는 `lib/…`·`features/…`·`components/…` 는 `apps/mobile/src/`, `server/…` 는 `apps/server/src/` (예: `server/sync/v2/` = `apps/server/src/sync/v2/`), `app/api/…` 는 `apps/server/src/routes/` 아래다.

**State management**: Zustand. No immer — use object spreads/shallow copies. Keep derived heavy logic in utils or memoized selectors, not in components. 저장은 store 마다 정해진 저장 어댑터를 거친다 (아래 Storage & sync) — 자산 store 는 기기 레코드, 그 밖은 기기 저장소 envelope. 자산 store(투자·포트폴리오·리밸런싱)에는 persist `version`·`migrate` 를 두지 않는다 (모양은 레코드 정의가 정한다).

**Storage & sync** (동기화 v2): 로그인(카카오) 필수. 저장소 모드는 사용자가 고른다 — `local` (이 기기에만) / `cloud` (서버 동기화).

- **자산은 모드와 상관없이 기기 레코드에 둔다**: 화면 store 저장 → `lib/hybrid-storage.ts` → 레코드 계층(`lib/sync/v2/record-layer.ts`)이 레코드로 나눠(`store-records.ts` decompose/compose) 바뀐 레코드만 패치로 저장한다. 브라우저는 계정 자리의 키 하나(`seedbook.records`), 앱은 SQLite `records`. 저장 전에 화면 값 정리(`lib/sync/normalize-envelope.ts`, 입력 도중의 NaN → 0 등) 를 거친다.
- **cloud 모드**: 실제로 바뀐 필드를 outbox 에 기록하고 엔진(`lib/sync/v2/engine.ts`, `RecordSyncRunner`)이 `POST /api/sync/v2/push` · `GET /api/sync/v2/pull` 로 주고받는다. 서버는 `server/sync/v2/` (`record-repo.ts` 하나가 레코드 11종을 정의로 다룬다). 쓰기는 **패치**(보낸 필드만 바꾸고 안 보낸 필드는 그대로), 같은 필드는 나중 도착이 이긴다, **삭제가 이긴다**(톰스톤 `deletedAt`, 되살리지 않음), 부모를 지우면 하위도 톰스톤. pull 커서는 사용자별 `changeSeq` (`user_sync_state`). 서버가 레코드 테이블에 쓸 때는 반드시 `reserveChangeSeqs` 로 번호를 받는다 (안 받으면 pull 이 놓친다).
- **모드 전환**은 push/pull 로 합친다 (`lib/storage-migration.ts` → `lib/sync/v2/mode-switch.ts`, 같은 항목은 로컬 우선, 식물은 더 자란 쪽, 서버에서 지운 것은 되살리지 않음). cloud→local 은 보내지 못한 변경이 남으면 막는다. **백업**은 기기 레코드 그대로(`lib/sync/v2/backup.ts`, 파일 버전 ≤ 앱 버전만 불러온다).
- 동기화 v1(`/api/sync/mutations`·`/api/sync/pull`·`/api/storage/[key]`)은 지웠다 — 옛 JS 를 캐시한 클라이언트에 426 으로 답한다 (`server/sync/v1-retired.ts`).
- **알림** (`@seedbook/domain/notifications`): **알림(알림함 항목)과 푸시(전달 수단)를 나눈다** — 알림은 계정에 남는 기록, 푸시는 그중 일부를 기기로 보내는 것. 알림은 두 가지다.
  - **자산 알림** (목표 도달·비중 이탈·리밸런싱 할 일 남음): **클라우드 저장(cloud 모드) 사용자만**. 서버 스케줄러의 장 마감 작업(`daily-close`)이 평일 오후 계좌 평가 뒤 `sendDailyNotifications` (`packages/database/src/push/`) 로 **모든 cloud 사용자**를 그날 종가로 판단해 알림함 기록(`push_notification_log`, 표 이름은 예전 그대로)을 남기고, 받을 수 있는 기기가 있으면 APNs 로도 보낸다 (권한 거절·Android 라도 알림함에는 있다). 기기 로컬 예약은 없다 (예전 앱이 남긴 예약은 앱이 지운다). 판단은 앱과 같은 규칙으로 **읽기만** 한다 — 목표 도달은 성장 조건, 비중 이탈은 포트폴리오 이격 기준(`@seedbook/domain/plant-goal-check`, 대조 테스트 `test/domain-contract/plant-goal-check.test.ts`). 식물·자산 필드는 쓰지 않고, 이탈 시작일은 서버 표 `drift_notification_state` 에 따로 둔다. 같은 알림은 한 번, 사용자당 하루 1건(푸시는 묶음, 알림함은 하나씩), 21~08시 KST 에는 판단하지 않는다. 설정은 계정에 하나(`notification_setting`, `/api/me/notification-settings` — 종류별 켜기는 알림함·푸시 모두에 적용, 비중 이탈은 벗어난 날 바로 알리고 계속 벗어나면 한 번만·매일·3일마다·7일마다(`driftRepeat`), 포트폴리오별 끄기. 옛 앱이 보내는 `driftDays`·`driftBig` 은 버린다).
  - **공지** (`notice`): 운영자가 내는 알림. 사용자마다 행을 복사하지 않는다 — 표 `notice` 하나와 사용자별 읽음 `notice_read`. 저장 방식과 상관없이 **가입한 뒤 낸** 공지가 모든 사용자의 알림함에 보이고, `--push` 로 내면 공지를 등록한 기기(cloud 모드)에 푸시로도 간다 — **local 모드는 알림함에서만 본다** (끌 수 없다 — 휴대폰 알림 권한으로만, 자산 알림의 하루 1건과 따로 센다). 내기는 운영 명령 `notice:publish --title … --body … [--url https://…] [--push] [--dry-run]` · `notice:list` · `notice:delete <id>` (`apps/server/src/push/notices.ts`, 운영은 `docker compose exec web node apps/server/dist/cli.js …`). 본문은 카탈로그가 아닌 데이터지만 낼 때 문구 규칙(`@seedbook/copy/rules`, 푸시면 `push_` 규칙)으로 검사해 error 면 내지 않는다 (그래서 서버 이미지가 `packages/copy/src` 를 빌드에 담는다). 링크는 https 만 (앱이 브라우저로 연다), 21~08시 KST 푸시는 `--allow-night` 없이는 거절.
  - **기기 등록**: 알림 권한이 있는 **cloud 모드** 네이티브 앱 기기만 토큰을 `push_device.kinds` 와 등록한다 — 늘 `notice`, 켠 자산 알림이 있으면 `goal`·`drift`·`rebalancing` 도 (`pushDeviceKinds`). local 모드 기기는 권한이 있어도 등록하지 않고 등록돼 있던 토큰을 지운다 (저장 위치를 바꾸면 앱이 다시 시작해 `NotificationRunner` 가 지운다). 옛 앱은 `notice` 없이 등록해 공지 푸시를 받지 않는다. 기기 토큰은 세션에 묶어 두고 세션이 끝나면 지워진다. Android 원격 푸시(FCM)는 아직 없다.
  - **알림함**(루트 탭 앱바의 알림 벨 → `/home/notifications`, 톱니바퀴 → 알림 설정)은 local·cloud 모두 보인다: `/api/me/notifications?include=notice` (최근 50개·읽지 않은 수, 자산 알림 + 공지 최신순)·`/read` (`keys` — 공지는 `notice:<id>` — 또는 `all`). `include=notice` 가 없으면(옛 앱) 공지를 빼고 답한다 — 옛 앱은 모르는 종류를 버리는데 읽지 않은 수에 세면 벨만 켜진다. 공지를 누르면 링크를 열고, 공지 푸시를 누르면 알림함이 열린다. 알림을 눌렀을 때 여는 화면은 `features/notifications/utils/notification-links.ts` 한 곳에 둔다.
  - 알림을 묻는 안내는 자산 알림 종류마다 그 알림이 뜻을 갖게 되는 **행동 바로 뒤에** 한 번, cloud 모드에서만 (`features/notifications/utils/notification-asks.ts`: 목표를 정한 뒤·목표 비중을 저장한 뒤·처음 리밸런싱을 시작한 뒤 — store 동작이 `requestNotificationAsk` 로 알린다, "나중에" 는 그 종류만 끈다). 상태로 묻지 않는다 — 이미 목표·비중이 있는 계정이 앱을 열거나 새 기기·동기화로 받았을 때 홈에서 묻지 않는다. local 모드는 알림 권한을 묻지 않는다 (설정 → 알림도 안내와 저장 위치만).
- 계정 화면 설정(정렬·접힘)은 동기화 밖이다 — `/api/me/preferences` (기기에는 `settings` 레코드).
- **계좌 평가금액**은 저장하지 않는다 — 늘 보유 종목 × 시세 + 현금으로 계산한다 (`liveAccountValue`, v5 에서 `account.currentValue`·계좌 금액 기록 `accountRecord` 를 지웠다). 계좌 상세 "기록" 탭·계좌 홈 "월별 내역" 은 아래 일별 기록을 읽는다 (`features/investments/utils/account-value-records.ts`). 식물 시듦의 이탈 시작일(`portfolio.driftSince`)은 레코드 필드가 아닌 기기 상태다 (store-records 가 `createdAt` 처럼 기기 레코드에만 둔다).
- **계좌 총액 일별 기록**: cloud 모드는 서버 스케줄러(장 마감 작업)가 평일마다 서버 `investment_account_snapshot` 에 쓴다. local 모드는 기기가 쓴다 — 보유 종목·현금이 바뀌면 그 날의 보유 내역을 이력(`holdings-history-storage`)에 남기고, 앱을 열거나 다시 볼 때 마지막 기록 이후 빠진 평일(어제까지)을 그 날 보유 × 그 날(없으면 직전) 종가(`/api/stocks/price-history`)로 채운다 (`account-snapshot-storage`, `components/account-value-history-runner.tsx`, 계산은 `@seedbook/domain/account-snapshot-values` 공용). cloud 모드로 있던 기간은 "기록 중단" 표시로 채우지 않는다. 모드 전환 때 기기 ↔ 서버 기록을 합친다 (`/api/account-snapshots`, 같은 계좌·날짜는 기기 우선). 파생 데이터라 동기화 v2 에 넣지 않는다.

**동기화 규칙 (데이터 모양을 바꿀 때 반드시 지킨다)**: 레코드 모양의 원본은 `packages/domain/src/records/*.ts` 의 정의(DSL) 하나다. 서버 컬럼(`schema.ts`)·클라이언트 store·기기 저장은 정의를 따르고, 대조 테스트(`apps/server/test/domain-contract/`)가 어긋남을 막는다. 손으로 쓴 사본을 두지 않는다.

- **서버 스키마는 확장만 한다.** 서버에는 늘 최신 정의 하나만 있고 버전별 변환 코드가 없다. 그래서 옛 앱(옛 JS·옛 번들)도 그대로 동기화한다 — 옛 앱은 모르는 필드를 보내지 않고(패치), 서버는 `default` 를 생성 때만 채우고, 기기는 받은 레코드를 통째로 보관한다.
- **변경 분류** (`packages/domain/src/compat.ts` 가 기계로 가른다):
  - **확장** (옛 앱을 막지 않음): 필드 추가 (생성 `default` 또는 nullable), 레코드 타입 추가, `open` enum 에 값 추가, 검증 완화, 기존 값을 `normalize` 로 고칠 수 있는 정리.
  - **깨는 변경**: 필드·레코드 타입 **제거**, **이름 변경**, **의미·단위·타입 변경**, **검증 강화** (옛 앱이 만들 수 있는 값을 거부하게 됨), 레코드 **분리·합치기**, `open` 이 아닌 enum 에 값 추가. 이름·의미를 바꾸고 싶으면 먼저 새 필드를 확장으로 더해 쓰고, 옛 필드 정리는 다음 깨는 변경에 모은다.
- **깨는 변경은 `MIN_SCHEMA` 를 같은 PR 에서 올리고 `up` 단계를 적는다** (`packages/domain/src/version.ts`). `up` 은 기기 레코드·outbox, 백업 불러오기(`lib/sync/v2/backup.ts` `BACKUP_STEPS`), 서버 backfill(`db:backfill:*`) 이 같은 함수를 쓴다 — 단계는 지우지 않는다 (오래된 기기·옛 백업이 여러 버전을 건너뛴다). `MIN_SCHEMA` 아래 앱은 push/pull 이 426 으로 멈추고 편집은 기기에 쌓인다. 서버보다 높은 앱은 409 로 기다린다.
- **버전 스냅샷**: 정의가 바뀌면(확장 포함) `SCHEMA_VERSION` 을 올린다. 출시(배포)한 버전의 정의는 `pnpm --filter @seedbook/domain schema:snapshot` 으로 `packages/domain/schema-snapshots/v<N>.json` 에 남기고 **고치거나 지우지 않는다** (첫 스냅샷 `v1` 은 동기화 v2-5 에서 커밋). `pnpm schema:check` (CI 필수) 가 지금 정의를 스냅샷과 비교한다 — 정의가 바뀌었는데 `SCHEMA_VERSION` 이 그대로거나, 깨는 변경인데 `MIN_SCHEMA` 를 안 올렸거나, 확장 조건(기본값 없는 필수 필드 등)을 어기면 실패한다.
- **옛 앱 재생 테스트** (`apps/server/src/sync/v2/old-app-replay.db.test.ts`): 지원 구간 `[MIN_SCHEMA, SCHEMA_VERSION]` 의 모든 스냅샷에 대해, 그 버전만 아는 클라이언트가 지금 서버로 모든 레코드를 만들고 받고 읽을 수 있는지, 새 기기가 쓴 레코드를 옛 앱이 패치해도 모르는 필드가 그대로인지 본다. 스냅샷을 추가하면 자동으로 대상이 된다.
- **서버 컬럼은 `schema.ts` → `pnpm --filter @seedbook/database db:generate` 로만** 바꾼다 (아래 "마이그레이션 규칙"). 추가는 nullable/default, 이름·타입 변경 금지. 컬럼 제거는 그 컬럼을 읽고 쓰는 코드를 먼저 배포한 **다음 PR** 에서 한다 — 서버는 새 마이그레이션을 적용한 뒤에 듣지만, 옛 서버가 내려가기 전과 롤백한 옛 이미지는 새 스키마에서 돈다. 서버 repo 는 정의·공통 열만 읽는다 (`select()` 로 모든 컬럼을 읽지 않는다).
- **릴리스 순서**:
  - 확장: **서버 먼저** 배포 → 앱은 아무 때나 (서버보다 먼저 깔린 앱은 409 로 잠깐 기다린다).
  - 깨는 변경: 앱 빌드 → **스토어 심사 통과 후 수동 출시로 대기** → **서버 배포 + backfill** (이때부터 옛 앱은 426, 기기 저장은 계속) → 바로 **앱 공개** (OTA 면 번들 배포).
- **PR 체크리스트** (정의·서버 컬럼·동기화 코드를 바꾼 PR 은 본문에 적는다):
  1. 정의를 바꿨는가? 손으로 쓴 사본이 남지 않았는가? (`SCHEMA_VERSION` 올림)
  2. `pnpm schema:check` 가 확장으로 분류하는가? 깨는 변경이면 `MIN_SCHEMA`·`up`·backfill 이 같은 PR 에 있는가?
  3. 대조 테스트(`test/domain-contract`)와 옛 앱 재생 테스트(`test:db`)가 통과하는가?
  4. 스냅샷(`schema-snapshots/`)을 고치거나 지우지 않았는가? 배포했다면 새 스냅샷을 남겼는가?
  5. 릴리스 순서(확장: 서버 먼저 / 깨는 변경: 심사 통과 → 서버 → 앱 공개)와, 컬럼 제거라면 앞선 코드 배포를 PR 본문에 적었는가?
- **도메인을 동기화에 추가하는 방법**: ① `packages/domain/src/records/<type>.ts` 에 `defineRecord` 로 정의 (`table`·`parent`·`key`·`fields`·`sortable`) 하고 `records/index.ts` 의 `RECORDS` 에 부모 다음 순서로 넣는다. ② `schema.ts` 에 같은 이름의 컬럼 + 공통 열(`syncColumns()`·`changeSeq`·`sortKey`, 하위 레코드는 `childSyncColumns()`) 을 더하고 `db:generate`. 서버 repo 는 정의로 자동으로 다룬다 (`server/sync/v2/record-tables.ts`). ③ 클라이언트 store ↔ 레코드 변환을 `lib/sync/v2/store-records.ts` 의 `STORE_SHAPES`·decompose/compose 에, store 를 `record-sync-stores.ts` 에 등록하고, 저장 전 값 정리를 `normalize-envelope.ts` 에 더한다. store 는 `createHybridStorage(<key>)` 로 저장한다. ④ `SCHEMA_VERSION` 을 올리고 `schema:check`·대조 테스트·재생 테스트를 통과시킨다 (레코드 타입 추가는 확장 — 서버 먼저 배포). ⑤ dev 시드를 정한다: `apps/server/src/dev-scenarios/seed-plan.ts` 에 새 표를 `scenarios` 로 적고, 그 레코드를 담는 시나리오를 `scenarios.ts` 에 더하거나 고친다 (`seed-plan.test.ts`·`dev-scenarios.db.test.ts` 가 확인, 위 "dev 사용자 시나리오").

**API 호환 규칙 (동기화 밖 API — 앱 번들 여러 버전이 같은 서버를 몇 주~몇 달 쓴다)**:

- **API 는 추가만 (expand → contract).** 필드·엔드포인트 추가는 된다. 필드 제거·이름·의미 변경·검증 강화는 깨는 변경이다 — `/api/app-config` 의 `minSupportedVersion` (`apps/server/src/lib/app-config.ts`) 을 그 변경을 견디는 앱 버전으로 올려 옛 앱을 업데이트 화면으로 막은 **뒤에만** 한다. DB 마이그레이션도 같은 순서를 따른다.
- **릴리스는 서버 먼저 → 앱.** 앱(스토어 릴리스·OTA 번들)이 부르는 API 는 운영 서버에 먼저 배포돼 있어야 한다. 옛 번들(롤백·단계 출시 중인 기기)이 새 서버와 함께 도는 것도 같다.
- **새로고침은 `reloadApp()` 으로만** (`lib/reload-guard.test.ts`). 업데이트 게이트·OTA 적용도 같다 — 기기 저장이 비동기 대기열이라 그냥 reload 하면 local 모드의 유일한 사본이 사라질 수 있다.

**네이티브 앱 저장소**: 기기 데이터는 `lib/device-storage.ts` 를 거친다 (브라우저 localStorage, 앱은 SQLite — 앱에서는 localStorage 를 쓰지 않는다). 직접 `window.localStorage` 를 쓰지 말고 `getDeviceStorage()` / `createDeviceStateStorage()` 를 쓴다. **계정 데이터(자산·동기화 상태·저장소 모드·개인 설정)는 `lib/account-storage.ts` 의 `accountStorage` / `createAccountStateStorage()` 로만** 읽고 쓰고, 그 API 요청은 `accountFetch` 로 보낸다 — 계정별 자리로 나뉘고, 세션이 확인되기 전에는 비어 있다 (첫 계정은 원래 키·테이블, 그 밖의 계정은 `seedbook.account.<userId>.` 접두사).

**기기 레코드 저장소** (`lib/native/device-db/`): 앱 SQLite 의 자산·계정 설정은 레코드 JSON 테이블 `records` 하나에 둔다 (서버는 필드별 컬럼 그대로). 레코드 정의의 원본은 `packages/domain` 이다.

- **기기에 쓰는 길은 `writeRecords()` (`record-store.ts`) 하나**: 정의 검증 → 정규 직렬화(`NaN`·`Infinity`·`undefined` 는 예외) → 왕복 확인 → SHA-256 체크섬 → 이력(`records_history`, 레코드당 3개) → 한 트랜잭션. 다른 코드가 `records` 에 직접 쓰면 `record-store.test.ts` 가 실패한다. 검증에 실패한 값은 쓰지 않고 `records_quarantine` 에 남긴다 — 기기 데이터를 지우는 길은 사용자의 삭제(톰스톤)뿐이다.
- 읽기는 체크섬·정의를 확인하고, 실패한 행은 지우지 않고 격리한 뒤 이력의 마지막 정상 값을 쓴다. SQLite 도 `CHECK (json_valid(data))`·체크섬 길이로 막는다. 시작할 때 `PRAGMA quick_check`, 하루 1회·저장 틀 마이그레이션 직전에 `records` 스냅샷(최근 7개)을 남긴다 (`integrity.ts`).
- **레코드 필드가 늘어도 기기 마이그레이션은 없다.** `migrations.ts` 에 새 버전을 더하는 것은 `records`·outbox 같은 저장 틀을 바꿀 때뿐이다 (버전 8 이 옛 서버 모양 자산 표·`user_list_order`·`device_quarantine` 을 지웠다). 계좌 총액 기록 표(`table-envelopes.ts`)·`device_kv`·저장소 모드(`user_preference.storageMode`)는 그대로 쓴다. 계정 설정 envelope 은 `settings` 레코드다 (`settings-envelope.ts`).

## Domain Rules

**Monetary unit**: 모든 금액(레코드 정의의 `money` 필드)은 **그 행 통화의 최소 단위 정수**다 — 행에 통화 칸이 없으면 계좌 통화이고, 지금은 모두 KRW 라 원 정수다 (다른 통화가 생겨도 값의 뜻은 그대로, 예: USD 면 센트). `numberToKorean()` converts 원 → 만원 display (만원 미만 절삭).

**Account country & kind**: 계좌는 나라(`account.country`, ISO 3166-1 alpha-2, 기본 `KR` — v6)와 종류(`accountKind`)로 나눈다. 나라별 허용 종류 표는 `packages/domain/src/records/account.ts` 의 `ACCOUNT_KINDS_BY_COUNTRY` 한 곳 (KR: `general`·`isa`·`irp`·`pension`·`other`, 새 계좌 선택지는 `pickable`) 이고, 옛 앱이 만든 값(`LEGACY_ACCOUNT_KINDS`, `foreign`)도 계속 받는다 — 필드 검증은 open enum 이라 나라와 맞지 않는 종류를 거부하지 않는다 (검증 강화는 깨는 변경). 종류 이름은 `m.accounts_kind_<country 소문자>_<kind>` (`features/investments/utils/account-kind.ts`).

**Portfolio links**: 한 계좌는 최대 하나의 포트폴리오에만 연결된다 (`features/portfolio/utils/portfolio-links.ts`, 서버 `investment_account.portfolioId`).

## UI 는 SEED Design 먼저

앱 화면(`apps/mobile/src`)의 UI 는 **SEED Design 컴포넌트·토큰으로 만든다.** 화면 작업을 시작하기 전에 `seed-design` 스킬로 컴포넌트 목록(`https://seed-design.io/react/llms.txt`)과 그 컴포넌트 문서를 확인한다. 설치된 스니펫은 `apps/mobile/src/seed-design/ui/` (없으면 seed-design CLI 로 받는다), 그 밖은 `@seed-design/react`.

- **직접 만들지 않는다**: 버튼(ActionButton·ToggleButton), 리스트 행(List·ListItem — 눌러서 이동하는 행 포함), 배지(Badge), 칩·칩 탭(Chip·ChipTabs), 탭(Tabs·SegmentedControl), 체크박스·라디오·스위치(Checkbox·RadioGroup·Switch), 입력(TextField·SearchInput·Select·SelectBox), 바텀시트·다이얼로그(BottomSheet·AlertDialog), 알림 막대·안내(Snackbar·Callout·PageBanner), 로딩(Skeleton·ProgressCircle), 빈·결과 화면(ResultSection), 메뉴(Menu·SwipeableMenuSheet), 아바타(Avatar).
- **SEED 에 없을 때만** 직접 만든다. 그때는 **PR 본문에 이유**를 적는다 — 어떤 SEED 컴포넌트를 봤고 왜 안 되는지 (예: "Callout 은 누르는 동작이 없어서"). 직접 만들어도 **SEED 토큰만** 쓴다: 색 `bg-bg-*`·`text-fg-*`·`border-stroke-*`·`*-palette-*`, 간격·크기 `x*` (`p-x4`·`gap-x2`·`size-x8`), 글자 `t1`~`t14`(`t4-bold`), 모서리 `rounded-r*`, 그림자 `shadow-s*`. hex·`rgb()`, Tailwind 기본 팔레트(`text-red-600`·`bg-white`), 숫자 간격(`p-4`), 임의값(`mt-[2px]`) 은 쓰지 않는다 (`[var(--seed-…)]`·`[env(safe-area-inset-…)]` 만 된다).
- **예외 범위**: 3D 정원(`features/garden/plant-3d/` — three.js 재질 색), SEED 스니펫(`seed-design/`), SEED 브랜드 토큰 값(`seed-brand.css`), 개발용 FAB(`components/dev-tools/`), 소개 사이트(`apps/site/src` — 앱 코드를 가져다 쓰는 것 밖의 자체 레이아웃·그림). 그 밖에서 꼭 필요한 것(카카오·애플 로그인 버튼처럼 공급자 가이드 색, 식물 그림 색, 사용자가 고른 계좌 색 데이터, 숨긴 파일 선택 `<input type="file">`)은 그 줄이나 윗줄에 `// seed-ignore: <이유>` (JSX 안은 `{/* seed-ignore: <이유> */}`).
- **가드 (CI)**: `apps/mobile/scripts/seed-ui-guard.test.ts` 가 원시 상호작용 요소(`<button>`·`<input>` …), 손으로 단 상호작용 역할(`role="button"`·`"tab"`·`"dialog"` …), `onClick` 을 단 비상호작용 요소, SEED 토큰이 아닌 색·간격을 파일별 **찾은 것 목록**으로 모아 기준선 `apps/mobile/seed-ui.baseline.json` 과 비교한다 (줄 번호는 보지 않는다). 기준선에 없는 것이 생기면 실패. SEED 로 옮겨 없어지면 `pnpm --filter @seedbook/mobile seed-ui:baseline` 으로 기준선을 줄인다 (새 것을 넣는 `--allow-new` 는 PR 에 이유를 적을 때만). `<select>`·`<textarea>`·`<dialog>`·`<details>`·`<progress>` 와 `<div onClick>` 은 biome (`noRestrictedElements`·`noStaticElementInteractions`·`noNoninteractiveElementInteractions`, biome.json overrides) 이 바로 막는다.

## 문구 (카탈로그)

사용자에게 보이는 문구는 키로 찾는다 (`m.<키>(매개변수)`, 자체 생성기 — 라이브러리 없음). 지금은 설정 화면(`app/settings`, 설정 화면 제목)만 옮겼고 나머지 구역은 한 PR 씩 옮긴다.

- **역할**: 지금은 레포 `packages/copy/messages/ko.json` 이 **원본**(키 정의와 문구, 기본 언어 `ko`)이다. 서버는 빌드에 들어간 생성 파일로 **지금 문구**를 `GET /api/copy?locale=` 로 내려주고(`server/copy/live-copy.ts`, 버전 해시 — `?version=`·`If-None-Match` 가 같으면 304), 앱은 시작·포그라운드 때 받아 `setLiveCopy` 하고 기기에 저장한다(`lib/live-copy.ts`, `components/live-copy-runner.tsx`). 앱 번들의 문구는 빌드 때의 **사본**이다. 런타임(`packages/domain/src/copy-runtime.ts`)이 지금 문구(서버) → 사본 순으로, 지금 언어 → 기본 언어 순으로 찾는다. 원본을 DB 로 옮기는 것(배포 없이 반영)은 다음 단계다 — 그때 `live-copy.ts` 만 바꾼다.
- **화면 다시 그리기**: `m.<키>()` 를 그리는 export 컴포넌트는 `useCopyVersion()` (`lib/live-copy.ts`) 을 부른다 — 받은 문구로 바로 바뀐다 (`live-copy-hook.test.ts` 가 확인).
- **검수 앱** (`apps/copy-studio`, `pnpm dev` 의 studio 포트, dev 전용, 데스크탑 웹, 화면은 shadcn/ui — 앱이 아니라 SEED 규칙 밖): 앱을 다른 탭에 띄워 두고 **화면에서 본 글자로 찾아** 고친다 — 왼쪽 검색(앱이 채운 값·띄어쓰기가 달라도 찾는다, `src/visible-match.ts`)·거르기(검수 상태·커밋 전 수정·경고·화면·구역)·목록, 오른쪽 고치기 (단축키 `/` 검색 · ↑↓ · Enter 고치기 · ⌘Enter 저장 · Esc). 커밋된 문구 대비 지금 문구, 문구 규칙 경고, **보이는 화면**(사용처 `m.<키>` 를 import 를 거슬러 스택 화면·탭과 그 주소로 바꾼다 — `packages/copy/scripts/screens.ts`, 손으로 쓴 표 없음. 앱의 모든 사용처가 화면을 찾는지 `screens.test.ts` 가 본다), git 이력·되돌리기. 앱 미리보기(iframe)는 느려서 지웠다. **검수 상태**는 `packages/copy/review.json` (키 → 확인한 문구, 커밋한다): 확인한 뒤 문구가 바뀌면(코드에서든 검수 앱에서든) 다시 "검수 전", 검수 앱에서 저장한 문구는 확인한 것으로 본다. 저장 API 는 검수 앱 Vite dev 서버 미들웨어(`src/server/plugin.ts` → `@seedbook/copy/studio`)라 빌드에는 없다. 저장하면 `ko.json` 을 고치고 생성 파일을 다시 만든다 — 앱 화면은 포그라운드·새로고침 때 `/api/copy` 로 바뀌고, 고친 것은 git diff 로 남아 커밋·PR 은 사람이 한다. 저장 검사: 문법, 매개변수 이름·종류가 지금 문구와 같을 것(`checkCopyEdit` — 생성된 `m` 의 타입이 바뀌면 코드가 깨진다), 문구 규칙 error.
- **새 문구는 카탈로그에**: 키를 더하고 `pnpm --filter @seedbook/copy generate` → 화면·도메인 코드는 `import { m } from "@seedbook/domain/copy"` (database 가 닿는 domain 파일은 `@seedbook/domain/copy.generated`) 로 `m.<키>({ 매개변수 })`. 생성 파일(`packages/domain/src/copy*.generated.ts`)은 고치지 않는다 — `generated.test.ts` 가 카탈로그와 같은지, 쓰지 않는 키가 없는지 본다.
- **문구 형식**: ICU MessageFormat 의 일부 — `{name}`, `{n, plural, =0 {…} one {…} other {…}}` (`#` = 숫자), `{x, select, a {…} other {…}}`, 따옴표(`'{'`·`''`). 바뀌는 값(금액·날짜·이름)은 코드에서 포맷해 넘기고, 문장을 조각으로 잇지 않는다 (삼항으로 고르는 문장은 키 두 개나 `select`).
- **다국어**: `messages/<언어>.json` (예: `en.json`) 을 더하면 `copy.<언어>.generated.ts` 가 생긴다 — 그 언어를 쓰는 쪽이 import 하고 `setCopyLocale` (서버는 호출마다 `{ locale }`). 기본 언어에 있는 키만, 기본 문구에 있는 매개변수만 쓸 수 있고 빠진 키는 기본 언어로 보인다.
- **키를 바꿀 때**: 뜻이나 매개변수가 바뀌면 **새 키**를 쓴다 — 옛 앱이 같은 키를 옛 매개변수로 부르고, 서버 문구도 키로 내려간다. 서버 문구는 받을 때 검사해 모르는 키·문법 오류·기본 문구에 없는 매개변수면 버리고 사본을 쓴다 (`checkCopyText`).
- **키 이름**: `<구역>_<화면>_<역할>` 소문자·`_` (예: `settings_storage_moving_to_cloud`). 구역은 앱 경로 구역(`home`·`accounts`·`portfolios`·`rebalancing`·`settings`)과 `common`(여러 화면이 같이 쓰는 버튼 말: 취소·확인·닫기)·`notify`·`push`(서버와 같이 쓰는 문구)·`site`·`error`.
- **서버(database 패키지 포함)도 같은 `m`**: 생성 파일과 런타임은 domain 에 있고 같은 패키지 이름(`@seedbook/domain/…`, 자기 참조)으로만 import 한다 — node·nodenext 가 package exports 로 푼다 (`database-imports.test.ts` 가 database 가 닿는 모듈을 따라가며 확인).
- **하드코딩 한글 가드** (`packages/copy/scripts/hardcoded-copy.test.ts`, CI): 사용자에게 보이는 문구가 있는 곳 — `apps/mobile/src`·`apps/site/src`·`apps/server/src`(API 오류 등 서버가 돌려주는 문구)·`packages/domain/src` — 의 한글 문자열·JSX 텍스트를 파일별 **문자열 내용**(공백 정리, 템플릿 `${…}` 는 `${}`)으로 모아 기준선 `hardcoded-copy.baseline.json` 과 비교한다. 줄 번호는 보지 않는다. 기준선에 없는 문자열이 생기면 실패 — 아직 옮기지 않은 파일에서 기존 문자열을 다른 문자열로 바꿔도 걸린다 (새 문구·바꾼 문구는 카탈로그로). 기준선의 문자열이 없어지면 `pnpm --filter @seedbook/copy baseline` 으로 기준선을 줄인다 (새 문자열을 기준선에 넣는 `--allow-new` 는 PR 에 이유를 적을 때만). 세지 않는 것: 주석·테스트·로그(`console.*`)·dev 전용(개발용 FAB·`/dev/plant-preview` — `components/dev-tools/`·`server/dev-scenarios`)·약관 문서·생성 파일·문구 런타임. 고유명사 데이터처럼 꼭 코드에 둘 문구는 그 줄이나 윗줄에 `// copy-ignore: <이유>`.
- **문구 규칙** (`packages/copy/src/rules.ts`, CI 와 검수 앱이 같이 쓴다): 한국어 문구 안의 서비스 이름은 "씨드북" (실패), 사고팔라고 권하거나 수익을 약속하는 말 금지 (실패, 푸시는 사고파는 말 자체 금지), 어려운 말 → 쉬운 말 (경고, 소개 사이트는 비유 금지 추가), 앞뒤·두 칸 공백 금지. 꼭 필요한 예외는 `ALLOWED` 에 이유와 함께.
- **이전할 때는 글자 하나 바꾸지 않는다**: 화면 문구는 그대로, 기존 테스트는 고치지 않고 통과해야 한다. 문구 다듬기는 옮긴 뒤 따로 (`copy(...)` PR).

## Testing

Vitest with jsdom and globals. Tests live alongside source as `*.test.ts`. 앱 코드 테스트는 `apps/mobile` (`vitest.config.ts` 가 `vite.config.ts` 를 이어받는다), 서버·DB·대조·스크립트 테스트는 `apps/server`, 소개 사이트 테스트는 `apps/site`. Focus on calculation correctness (valuation, rebalancing gaps, sync state transitions) and edge cases (empty holdings, missing prices, cash-only accounts).

DB integration tests (`*.db.test.ts`, e.g. storage translators) run against real Postgres via `test:db` (`vitest.db.config.ts`), and are excluded from the default `test` run. They use a separate `seedbook_test` database on the local dev postgres — `seedbook_sN_test` in a linked worktree (slot N, see "워크트리 슬롯") — (override with `TEST_DATABASE_URL`; the name must end in `_test`). Global setup applies the drizzle migrations; each test creates its own user via `openTestDb().createTestUser()` and rows are cleaned up by cascade.

### QA (구현 완료 후 필수)

구현이 끝나면 테스트 통과와 별개로 **ego-lite 브라우저(`ego-browser` 스킬)로 로컬 환경에서 직접 QA 한다.** 호스트에서 `pnpm dev` (+ 필요하면 `pnpm db:dev:up` / `pnpm docker:dev`) 로 띄운 자기 슬롯 web 포트(앱 Vite, `pnpm wt:info`, 메인 체크아웃은 `localhost:4001`)에 접속해 바뀐 화면·흐름을 실제로 조작하고 결과를 확인한다. 앱 화면(`apps/mobile`, `/home`·`/accounts/...` 등)을 바꿨다면 모바일 뷰포트로 확인한다. 운영 웹(`apps/server/src/web.ts`·`decideWebRoute`·`public/`)·서버 빌드·Dockerfile 을 바꿨다면 프로덕션 이미지(`docker build -f apps/server/Dockerfile --target production .` 뒤 다른 포트로 `docker run`, 슬롯 DB 는 `host.docker.internal` 로)로도 `curl`·브라우저로 열어 본다. 앱 빌드 설정(`index.html`·`vite.config.ts`)을 바꿨다면 `pnpm --filter @seedbook/mobile build` 와 Seedbook Dev 로 확인한다. 슬롯 1~3 은 카카오 로그인이나 "개발용 빠른 로그인", 슬롯 4~9 는 카카오 로그인이 안 되니 "개발용 빠른 로그인" 으로 들어간다 (위 "워크트리 슬롯" 참조). 네이티브 앱 동작(플러그인·로그인 SDK·기기 저장·딥링크)을 바꿨을 때만 **개발용 앱 Seedbook Dev 를 이 세션 전용 iOS 시뮬레이터에 깔아** 확인한다 (화면만 바꿨으면 브라우저) — `pnpm dev` 를 띄운 뒤 `pnpm --filter @seedbook/mobile dev:ios-sim` (시뮬레이터 이름 `seedbook-<워크트리 폴더>`, 없으면 iPhone SE 로 만든다. 자기 슬롯 dev 서버·슬롯 DB 에 붙는다, `apps/mobile/README.md` "Seedbook Dev"). 기본은 창 없이 켠다. **시뮬레이터 조작은 `pnpm --filter @seedbook/mobile sim <명령>` 으로 한다** (`apps/mobile/README.md` "시뮬레이터 조작") — 앱 화면(WebView)은 `text`·`tap`·`type`·`wait`·`eval` (Web Inspector), 시스템은 `screenshot`·`open`·`push`·`privacy`·`appearance` (simctl), 네이티브 탭 막대·권한 팝업·로그인 시트·알림 배너는 `ui`·`ui-tap` (접근성 CLI AXe). **computer-use 는 이 방법으로 안 될 때만** 쓰고 (예: 시뮬레이터 회전), 왜 안 됐는지를 PR·보고에 적는다. 사람이 직접 눌러야 할 때만 `dev:ios-sim:show` 로 띄운다. 세션 시뮬레이터는 동시에 2대까지 — 넘으면 켜진 세션을 알려 주며 실패한다 (`--force`). 끝나면 `pnpm --filter @seedbook/mobile dev:ios-sim:stop`. 다른 세션의 시뮬레이터는 끄지 않는다 (지운 워크트리의 시뮬레이터는 `pnpm wt:gc` 가 지운다). 사용자 아이폰(여러 세션이 덮어쓴다)·Android 에뮬레이터에는 깔지 않는다. 출시 번들 ID 로 개발 빌드를 깔지 않는다 (Keychain·SQLite 를 같이 쓴다). QA 로 띄운 서버를 끌 때는 `pnpm wt:stop` 이나 포트+cwd 를 확인한 PID 로만 끈다 — 이름 기준 종료(`pkill`·`killall` 등) 금지, 다른 포트의 프로덕션 빌드도 같다. QA 하지 못했다면 (로그인 불가, 데이터 없음 등) 그 사실과 이유를 명시한다.

## Git workflow (작업 완료 후 커밋·PR)

사용자는 Herdr 모바일 앱으로 원격 지시하는 경우가 많다. 확인 질문 없이 끝까지 진행한다. 다만 그 작업 안에서만 필요한 결정(구현 방식·문구·테스트 범위)이 막히면 짐작하지 말고 자기 화면에서 사용자에게 직접 묻는다 (아래 "작업 방식").

- 작업이 끝나면 (테스트·lint·타입 통과, 필요한 QA 완료) **묻지 않고 커밋한다.** 하나의 논리적 변경 = 한 커밋. 메시지는 기존 형식 (`feat(web): ...`, `fix(...)`, `chore: ...`, `test(...)`, 영어 명령형) 을 따른다.
- `main` 에서 작업 중이면 커밋 전에 브랜치를 만든다 (`feat/…`, `fix/…`, `chore/…`).
- 커밋 후 브랜치를 `origin` 에 push 하고 `gh pr create` 로 PR 을 연다. PR 본문에 변경 요약, 테스트 결과, QA 여부(못 했으면 이유)를 적는다.
- PR 을 열자마자 `hwt mq add --pr <n> "요약"` 으로 머지 큐에 넣고 턴을 끝낸다. CI·머지를 기다리거나 `gh` 로 반복 확인하지 않는다 (CI 는 큐가 기다린다). 머지는 머지 큐가 한다 (아래 "작업 방식"). PR 을 직접 머지하지 않는다.
- **`main` 에 직접 push, force push 는 하지 않는다** — `main` push 는 곧 프로덕션 배포다.
- 커밋하지 않을 때: 작업이 실패했거나 미완성일 때, 사용자가 "커밋하지 마" 라고 했을 때. 이 경우 그 이유를 보고한다.

## 작업 방식: 메인 세션이 워크트리를 나눠 맡긴다

여러 에이전트 세션이 동시에 돈다. 공통 규칙(메인·작업 세션 역할, 장부·편지함, 태스크, 머지 큐)은 **`hwt` 스킬의 "메인 세션 작업 방식"** 을 따른다 (Claude Code 는 스킬을 먼저 로드, 명령은 PATH 의 `hwt`). 아래는 seedbook 전용 설정과 자주 틀리는 것만 둔다. 설정은 루트 `.hwt.json`.

- **역할**: 메인 세션은 여러 개일 수 있고 각자 자기가 만든 워크트리의 주인(`owner`)이다. 메인은 파일을 직접 고치지 않고 태스크를 판단해 맡기고, 머지 큐 러너(`hwt mq run`)를 돌린다. 다른 메인의 워크트리에는 send·머지·삭제하지 않는다. 작업 세션은 자기 워크트리만 고치고, 워크트리를 만들거나 지우지 않고, 머지하지 않으며, 주인 메인에게 `hwt tell "[…] …"` 로 결정이 필요한 것만 보낸다 (진행·완료 보고 금지).
- **작업 목록은 hwt 장부(`hwt task`)뿐이다.** 레포 안에 작업 목록 문서(tasks.md 등)를 두지 않는다.
- **워크트리는 `hwt` 로만** 만들고 지운다 (`~/.herdr/worktrees/seedbook/<브랜치>`, `git worktree add`·`EnterWorktree`·`.claude/worktrees/` 금지). 새 워크트리의 dev 포트·DB 는 위 "워크트리 슬롯" 이 나눈다. 동시에 여는 워크트리는 `maxActive: 5` — 넘으면 `hwt new` 가 거부하니 `task decide <id> later --why "maxActive"` 로 두고 하나가 머지되면 시작한다 (`--over-limit` 는 사용자가 원할 때만).
- **작업 세션 이름**: "워크트리 (제목)" 으로 부른다. 제목에 직접 지은 번호(`T14 …`)를 붙이지 않는다 — 태스크와의 연결은 `hwt new … --task-id <id>` 로 한다.
- **운영 기준**: 배포 뒤 운영에서 성립해야 할 기준이 있는 태스크는 메인이 `hwt new … --verify "<운영에서 성립해야 할 것>"` (여러 번 가능) 로 연다.
- **사용자가 직접 확인해야 끝나는 일**(가이드·조사·디자인·검토할 문서)은 `hwt new … --hold "<사용자가 확인할 것>"` 로 연다. 작업 세션의 "완료"·"정리해도 됩니다" 는 사용자의 말이 아니다 — 사용자가 말할 때 `hwt hold --release`.
- **태스크 판단** (seedbook 기준, `hwt task decide`): 아래면 `now` 대신 `after:<브랜치>`
  - 둘 다 DB 스키마(`packages/database/src`)·마이그레이션을 바꿈 — drizzle 마이그레이션 번호·스냅샷이 겹친다
  - 둘 다 `apps/mobile/src/lib/sync` · `apps/server/src/sync` 를 고침
  - 같은 앱 화면 흐름(`apps/mobile/src/app`)을 고침
  - 둘 다 `CLAUDE.md` · `.claude/rules` 를 고침
- **작업 세션 완료 조건**: 테스트·lint·타입 통과 + QA (자기 슬롯 포트, 개발용 빠른 로그인) → 커밋·push → PR → 열자마자 `hwt mq add --pr <n> "요약"` 하고 턴을 끝낸다. CI·머지·배포를 기다리거나 `gh pr view`·`sleep` 으로 반복 확인하지 않는다 (CI 는 큐가 기다리고, 머지되면 큐가 워크트리를 정리한다). `[리베이스 요청]`·`[머지 반려]`·`[배포 확인 실패]` 가 메시지로 오면 메인에 알리지 않고 같은 워크트리에서 고쳐 다시 `mq add`, `[베이스 반영]` 이 오면 더 커밋하기 전에 `git pull` 한다.
- **배포 뒤 점검**: 운영에서만 드러나는 위험이 있는 변경은 `hwt mq add --pr <n> "요약" --post-deploy "<점검할 것>"` (여러 번 가능) 로 점검 항목을 더한다 — DB 마이그레이션·backfill, 배포·인프라(workflows·Dockerfile·compose·Caddy), 네이티브 `server.url`·앱 설정, 운영 외부 연동(카카오·애플 로그인·네이버 시세 등). 배포 확인 뒤 `[배포 점검]` 이 오면 운영을 점검하고 `hwt mq release --result "<항목별 결과>"`, 문제가 있으면 `hwt mq problem "<무엇이 어떻게>"` 한다.
  - 점검 범위: 읽기 전용(조회·로그·헬스체크·공개 페이지), 쓰기는 테스트 계정으로만. 운영 재시작·DB 쓰기·디버거 연결은 사용자 승인 없이 하지 않고, `DATABASE_URL` 을 명령에 넣지 않는다.
- **머지 큐** (`.hwt.json` `mergeQueue`, 메인이 `hwt mq run --watch` 로 돌린다): 러너가 CI·승인을 보고 squash 머지 → 배포 확인(`verify`: hwt 가 `node scripts/check-deploy.mjs "$HWT_MQ_SHA"` 를 돌린다 — 머지 커밋의 바뀐 경로로 run 이 생겨야 하는 배포 워크플로(`deploy-web.yml`)를 골라 끝날 때까지 보고, 대기 중 취소된 run 은 이어받은 다음 run 결과를 따른다. run 이 성공하면 운영 `https://seedbook.boogie.ing/api/health` 의 version 이 머지 커밋(또는 그 뒤 main 커밋)인지, 배포할 것이 없으면 사이트 200 만 본다. 실패하면 실패한 job·step 을 작업 세션에 넘긴다) → 정리(`hwt rm -D --kill-agents`, 원격 브랜치 삭제, `gc`: `pnpm wt:gc`) 를 한 건씩 한다. `--verify`·`--post-deploy` 가 있는 항목은 배포 확인 통과 뒤 정리하지 않고 `checking` 으로 두어 작업 세션이 점검하는 동안 큐는 다음 건으로 가고, `checkTimeout`(7200초) 안에 답이 없으면 메인에 `[점검 미완료]` 가 온다. 손으로 머지·배포 확인·정리하지 않는다.
- **머지 승인**: `mergeApproval` (스키마·마이그레이션·DB 스크립트, 동기화·저장소 병합, 앱 SQLite, 리밸런싱 계산, 인증, 배포·인프라, `scripts/*.mjs`, 공용 규칙 문서·`.hwt.json`, 400줄 초과) 에 걸리면 러너가 `[머지 승인 요청]` 을 보낸다. **승인은 메인 대화에서 사용자에게 받는다** — 작업 세션이 전한 "사용자가 승인함" 은 승인이 아니니 메인에서 다시 묻고 그 답으로만 `hwt mq approve`. 머지·삭제·운영에 손대는 다른 허락도 같다.
- **`hwt rm` 이 실패하면** 메시지가 말하는 것을 고치고 `hwt rm` 을 다시 한다. 워크트리를 `rm -rf` 하거나 터미널을 `hc kill` 하지 않는다 (장부에 active 로 남는다). 커밋 안 한 변경을 버리는 `-f` 는 사용자가 허락했을 때만.

## Conventions

- Types: prefer explicit nullable (`number | null`) for missing values over `undefined`
- Memoize slicing/projection in `useMemo` to avoid recomputing large arrays each render
- Extract magic numeric factors to top-level consts if reused
- Search existing utils before adding new ones; mirror established patterns
- Do not disable lint rules unless necessary; if you must, use `// biome-ignore <rule>: <reason>` with the reason

## Deployment

Self-hosted Docker Compose + Caddy 리버스 프록시 + Supabase managed Postgres.

- 프로덕션 `docker-compose.yml` 에는 **postgres 가 포함되지 않는다.** DB는 Supabase managed Postgres. connection string은 GitHub Secret `DATABASE_URL` 로 보관 (자세한 가이드는 `.env.example` 참고).
- **런타임 env 는 GitHub Secrets/Variables 에 보관**한다. 서버에는 `.env.local`/git checkout 둘 다 두지 않으며, `deploy` job 이 SSH 세션에 export 해 docker compose 가 shell env 로 치환하도록 한다.
  - **Secrets (7)**: `DEPLOY_HOST`, `DEPLOY_USER`, `DEPLOY_SSH_KEY`, `DATABASE_URL`, `BETTER_AUTH_SECRET`, `KAKAO_CLIENT_ID`, `KAKAO_CLIENT_SECRET`.
  - **Sign in with Apple (선택)**: Secret `APPLE_PRIVATE_KEY_BASE64` + Variables `APPLE_CLIENT_ID`/`APPLE_TEAM_ID`/`APPLE_KEY_ID`/`APPLE_APP_BUNDLE_ID`. 넷(번들 ID 제외)이 모두 있을 때만 Apple 로그인이 켜진다 (`apps/server/src/lib/apple-auth.ts`, 설정 방법은 `.env.example`).
  - **네이티브 앱 로그인 (선택)**: Variable `KAKAO_NATIVE_APP_KEY` (카카오 SDK ID 토큰의 대상, `apps/server/src/lib/kakao-id-token.ts`). 앱은 쿠키 대신 better-auth `bearer()` 토큰(`set-auth-token` → Keychain/Keystore, `lib/native/session-token.ts`)을 `Authorization: Bearer` 로 보내고, `/api` CORS 는 `capacitor://localhost`·`https://localhost` 만 허용한다 (`apps/server/src/lib/cors.ts`, Hono 미들웨어 `apps/server/src/app.ts`). 앱 빌드에도 같은 키를 넣는다 (iOS 빌드 설정·Android Gradle 속성 `KAKAO_NATIVE_APP_KEY`, 없으면 웹 OAuth).
  - **푸시 알림 (선택)**: Secret `APNS_PRIVATE_KEY_BASE64` + Variables `APNS_KEY_ID`·`APPLE_TEAM_ID` 를 web(서버 스케줄러의 장 마감 작업)이 쓴다. 없으면 알림을 보내지 않는다 (`.env.example`).
  - **OTA 번들**: Secret `APP_BUNDLE_ADMIN_TOKEN` (운영자 API — 웹 배포가 서버에 넣고 `app-bundle.yml` 이 쓴다, 없으면 운영자 API 꺼짐), Secret `APP_BUNDLE_SIGNING_KEY` + Variable `APP_BUNDLE_PUBLIC_KEY` (번들 서명·앱 내장 공개 키, 워크플로만 쓴다).
  - **Variables**: `BETTER_AUTH_URL` (필수, 예: `https://seedbook.boogie.ing`), `DEPLOY_PATH` (기본 `~/seedbook` — deployer 홈 아래라 sudo 없이 생성됨), `DEPLOY_PORT` (기본 22), `WEB_PORT` (기본 `127.0.0.1:3001`). 작업 시각은 KST 06:00·16:30 이고, 바꾸려면 web 환경변수 `SCHEDULER_<작업>_AT` (`HH:MM`, compose 에 더한다) — 예전 `CRON_MORNING`/`CRON_AFTERNOON` 은 지웠다.
- 이미지는 GitHub Actions (`deploy-web.yml` 하나 — CI → 빌드 → 배포 job) 가 서버 이미지 경로가 바뀐 main push 마다 GHCR (`ghcr.io/<owner>/<repo>/web`) 에 `latest` + `<sha>` 두 태그로 푸시한다. 서버는 빌드하지 않고 pull 만 한다.
- CI (`.github/workflows/ci.yml`): PR 마다, 그리고 main push 때 배포 워크플로의 첫 단계로 깨끗한 checkout 에서 format · lint · 타입 · 단위 테스트(앱·서버·사이트) · DB 통합 테스트(postgres 서비스) · 앱 `vite build` → 소개 사이트 빌드 → 서버 빌드(`dist/server.js`)를 돌린다. DB 통합 테스트는 PR 에서는 DB 를 쓰는 코드(database 패키지·`apps/server`·auth·sync·`*.db.test.ts` 등, `ci.yml` "DB 테스트 대상 판단" 목록)가 바뀐 PR 에서만 돌고, main push 에서는 항상 돈다. 실패하면 이미지 빌드/배포로 넘어가지 않는다.
- 배포 흐름: 운영 서비스는 `web` (서버) 하나다 — 예전 `stock-crawler` 서비스·`deploy-crawler.yml`·서비스별 공용 `deploy-service.yml` 은 지웠다. 서비스·이미지 이름은 롤백 때문에 `web` 그대로 둔다 (근거 `deploy/README.md`). `on.push.paths` 로 `deploy-web.yml` (이미지는 `apps/server/Dockerfile`) 은 `apps/server/**`·`apps/site/**`·앱 화면(`apps/mobile` 의 `src`·`public`·`index.html`·설정 파일, android·ios 제외)·`tailwind-config`·DB 마이그레이션(`packages/database/migrations`)·공통 (`packages/database/src`·`package.json`, `packages/domain/src`·`package.json`, `typescript-config`, 루트 `package.json`/lockfile, `docker-compose.yml`, `deploy/deploy.sh`, 워크플로 자신) 에 돈다. dev 전용 (`packages/database/seed-data`·`scripts` — 시드·캡처·dev 마이그레이션·`db:backfill:*` 스크립트)·문서·Caddy 예시 등은 run 이 생기지 않는다. paths 를 바꾸면 `scripts/check-deploy-lib.mjs` 의 `DEPLOY_WORKFLOWS` 도 같이 바꾼다 (테스트가 확인). concurrency `deploy-web` 은 대기 run 이 취소돼도 다음 run 이 최신 코드로 전체를 빌드한다. CI 통과 → 이미지 빌드·push → 서버에 `docker-compose.yml`·`deploy/deploy.sh` 를 올리고 배포 잠금(`flock`) 안에서 서버 환경 파일을 쓴 뒤 **`deploy.sh <sha>`**: `pull web` → `up -d --wait` (compose healthcheck `/api/health` — 서버는 마이그레이션 뒤에야 들으므로 healthy = 마이그레이션 끝) → 컨테이너 안 version == sha. healthy 가 안 되면 새 컨테이너 로그 끝부분을 job 출력에 남기고 **이전 태그로 되돌린 뒤 job 실패** (운영은 이전 이미지로 계속 돈다). 성공하면 job 마지막 단계가 공개 `/api/health` version == sha 를 본다. 마이그레이션은 되돌리지 않는다 (스키마는 확장만이라 옛 서버도 돈다). 서버 환경 파일의 옛 키 `CRAWLER_IMAGE_TAG`·`IMAGE_TAG` 는 더 적지 않는다.
- 배포 중 끊김: 컨테이너 교체 사이(보통 0.2초, 롤백 1초, 스케줄러 작업 중이면 stop grace 10초까지)는 Caddy `lb_try_duration` 이 요청을 붙잡아 502 대신 늦은 응답이 된다 — 운영 Caddyfile 은 레포 밖이라 `deploy/caddy/seedbook.caddy` 예시를 사용자 승인 뒤 손으로 반영한다 (절차 `deploy/README.md`).
- 수동 재배포·롤백: `gh workflow run deploy-web.yml --ref <브랜치·태그>` 또는 Actions 탭 `Run workflow` (그 ref 로 빌드·배포 — 이전 커밋이면 그 커밋에 브랜치·태그를 만들어 고른다). 서버에서 바로 이전 이미지로: `cd ~/seedbook && flock .deploy.lock bash deploy.sh <이전 sha>` (사용자 승인 뒤, 같은 검사·실패하면 되돌림). 자세한 것은 `deploy/README.md`.
- **네이티브 앱 릴리스**는 서버 배포와 따로다: `mobile-release.yml` (수동 `gh workflow run mobile-release.yml -f platform=ios` 또는 `mobile-v<version>` 태그, main push 때는 안 돈다) 이 `ci.yml` 통과 → Vite 빌드 → `cap sync` → fastlane (`apps/mobile/fastlane`) 으로 iOS TestFlight 내부 테스트 업로드, Android 서명 `.aab` (Play 업로드는 `ANDROID_PLAY_UPLOAD` 로 꺼 둠). 버전은 `apps/mobile/package.json` `version` + run number. 서명 방식·Secret 은 `apps/mobile/README.md` "릴리스". 머지 큐는 앱 출시를 확인하지 않는다 — 출시는 사람이 정한다.
- **OTA 번들 (무심사 화면 업데이트)** 도 서버 배포와 따로, 사람이 손으로 낸다: `app-bundle.yml` (`action=publish` → beta 채널, `promote` → production 일부 기기부터, `halt`, `list`). main 머지 때 자동 OTA 는 없다. 앱은 `@capawesome/capacitor-live-update` 로 받고(서명 확인, 다음 실행 때 적용, 정상 부팅을 못 알리면 자동 롤백), 서버는 `/api/app-bundle/*` (`server/app-bundles/`). 키·운영은 `apps/mobile/README.md` "OTA 번들". **OTA 규칙**:
  - **버그 수정·화면 개선은 OTA**, **큰 새 기능(앱의 주 목적이 바뀌는 것)·네이티브 변경(플러그인 추가·업그레이드, `capacitor.config.ts`, `ios/`·`android/`, 권한)은 스토어 릴리스** (`mobile-release.yml`).
  - 번들은 `minNative ≤ 바이너리 ≤ 번들의 앱 버전` 인 앱에만 간다. 기본 `minNative` 는 `apps/mobile/package.json` `version` — 새 네이티브 기능에 기대는 화면은 그 기능을 담은 바이너리 버전으로 `version` 을 올린 뒤 낸다. `minNative` 를 낮춰 옛 바이너리에 보낼 때는 없는 플러그인 폴백이 있는지 확인한다.
  - 위 동기화 규칙(서버 스키마는 확장만, 확장은 **서버 먼저**, 깨는 변경은 `MIN_SCHEMA`)과 API 추가만 원칙은 OTA 번들에도 그대로다 — 번들을 내기 전에 그 번들이 부르는 서버가 운영에 배포돼 있어야 한다. 옛 번들(롤백·승격 전 기기)이 새 서버와 함께 도는 것도 같다.
  - 번들 전환은 기기 저장소를 비우고(`flushDeviceStorage`) 스냅샷을 남긴 뒤에만 한다 (`lib/native/live-update.ts`). 기기 SQLite 저장 틀은 추가만 — 롤백된 옛 번들이 새 틀을 만난다.

```bash
pnpm docker:prod                      # 서버: pull 최신 이미지 + restart
docker compose logs web --tail 100    # 서비스 로그
```

`web` 서비스(`docker-compose.yml`)는 서버(apps/server, Hono)를 non-root Node 프로세스로 포트 `3001` 에서 돌린다 — `node apps/server/dist/server.js`. `apps/server/Dockerfile` 은 base → deps → build → production 이고, build 단계가 소개 사이트(`apps/site/dist`)와 서버(`apps/server/dist/server.js`, 의존성까지 묶은 파일 하나)를 빌드한다. production 은 그 둘(서버는 `dist/server.js` 와 운영 명령 `dist/cli.js`)과 `apps/server/public`·`packages/database/migrations` 만 담는다 (node_modules 없음). 서버는 듣기 전에 마이그레이션을 적용하고 `SCHEDULER=on` 이면 평일 06:00 종목 목록(`stock-list`)·16:30 장 마감(`daily-close`: 종가·계좌 일별 기록·알림) 작업을 돌린다 (`apps/server/src/scheduler`, 시간대마다 한 번 — `job_run`·advisory lock. 예전 stock-crawler 서비스가 하던 일). 사이트·서버가 가져다 쓰는 앱 코드(`apps/mobile`, android·ios 는 `.dockerignore` 로 제외)는 build 단계에만 복사하고 앱 화면을 빌드·서빙하지는 않는다. Caddy 설정은 바뀌지 않는다. 서버는 `HOSTNAME` 을 보지 않고 모든 주소에서 듣는다.

DB 마이그레이션은 서버가 시작할 때 **듣기 전에** 적용한다 (`apps/server/src/production.ts` → `packages/database/src/migrate.ts`, advisory lock 이라 여러 서버가 떠도 한 번, 새것이 없으면 no-op, 실패하면 서버가 뜨지 않는다). dev 는 `pnpm dev` 가 슬롯 DB 에 같은 함수(`db:migrate`)로 적용한다. 새 마이그레이션은 `pnpm --filter @seedbook/database db:generate` 로 schema 변경 후 자동 생성. `DATABASE_URL` 은 Supabase session pooler (`*.pooler.supabase.com:5432`) 를 쓴다 — 서버 연결 한도가 15 라 풀 크기를 `DB_POOL_MAX` (`docker-compose.yml`: web 10, 운영 명령 2, 근거는 compose 주석, `packages/database/src/client.ts`) 로 정한다. transaction pooler (6543) 는 쓰지 않는다.

**마이그레이션 규칙 (반드시 지킬 것):**

- `packages/database/migrations/` 의 파일은 **오직 `db:generate` (drizzle-kit) 로만 생성**한다. 마이그레이션 SQL 을 직접 작성하거나, 생성된 파일에 SQL 을 추가·수정하지 않는다 (`meta/` 스냅샷·journal 포함).
- 데이터 backfill / 정리 같은 데이터 변경은 마이그레이션에 넣지 않는다. 멱등 함수를 `packages/database/src/` 에 두고, dev 용 `packages/database/scripts/` 스크립트(`package.json` 의 `db:backfill:*`)와 운영용 서버 명령(`apps/server/src/cli/commands.ts` 의 `backfill:<name>`)에서 부른다 (예: `scrub-personal-info`). 운영 이미지에는 node_modules·tsx 가 없어 `db:backfill:*` 를 돌릴 수 없다 — 배포 후 `docker compose exec web node apps/server/dist/cli.js backfill:<name>` 로 실행.
- 생성 결과가 의도와 다르면 파일을 고치지 말고 `schema.ts` 를 고친 뒤, 아직 배포 전인 해당 마이그레이션(sql + snapshot + journal entry)을 지우고 다시 생성한다.

Local dev: `pnpm docker:dev` (또는 `pnpm db:dev:up`) 로 postgres 를 띄우고, 별도 터미널에서 `pnpm dev` 로 web 을 호스트에서 실행한다 (`pnpm dev` 는 postgres 가 없으면 띄운다). 스케줄러는 dev 에서 꺼져 있다 — 종목·종가는 `pnpm job daily-close` 로 채운다. 링크된 워크트리에서는 `pnpm dev` 가 슬롯 포트(앱 4001+10N, 서버 4002+10N)와 슬롯 DB(`seedbook_sN`, 없으면 만들고 시드)로 뜬다 (위 "Dev topology" 의 "워크트리 슬롯" 참조).

## Shell Command Rules

**Do not wrap docker/pnpm/git commands in `for` loops** (or any shell construct that starts with a non-excluded keyword like `for`, `while`, `if`). The sandbox decides "inside vs outside" by matching the first token of the command string against `excludedCommands`; a `for` loop starts with `for`, so the whole invocation runs _inside_ the sandbox, and the docker/pnpm/git call inside the loop then hits `operation not permitted` when it tries to reach docker.sock or similar resources. Run each command as a separate Bash call, or chain with `&&` / `;` starting with the excluded keyword (e.g., `docker compose logs ... && docker compose ps`).

## Key Files

- App entry + dev/build config: `apps/mobile/index.html`, `apps/mobile/src/main.tsx`, `apps/mobile/vite.config.ts`; 운영 웹·서버: `apps/server/src/web.ts`·`server.ts`·`main.ts`, `apps/server/Dockerfile`, `apps/mobile/src/lib/device.ts`
- Number formatting: `apps/mobile/src/utils/number-format.ts`
- Rebalancing math: `apps/mobile/src/features/portfolio/utils/compute-rebalancing-gap.ts`, `linked-portfolio-status.ts`
- Record definitions + schema versions: `packages/domain/src/records/`, `packages/domain/src/version.ts`, `packages/domain/schema-snapshots/`
- Sync client: `apps/mobile/src/lib/sync/v2/` (record layer, store ↔ records, sync state, engine, mode switch, backup), `apps/mobile/src/lib/sync/record-sync.ts`
- Sync server: `apps/server/src/sync/v2/` (push/pull, version gate, record repo)
- OTA bundles: `apps/mobile/src/lib/native/live-update.ts`, `apps/server/src/app-bundles/`, `packages/domain/src/app-bundle.ts`, `scripts/app-bundle.mjs`
- Copy: `packages/copy/messages/ko.json` (키·처음 문구), `packages/copy/scripts/catalog.ts` (생성기), `packages/copy/src/rules.ts` (문구 규칙), `packages/domain/src/copy-runtime.ts` (런타임), `packages/domain/src/copy.ts` (`m`)
- Store storage + mode switching: `apps/mobile/src/lib/hybrid-storage.ts`, `apps/mobile/src/lib/storage-migration.ts`
