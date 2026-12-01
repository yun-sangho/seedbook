# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## 레포 스킬 (그 일을 할 때 먼저 로드)

이 파일에는 늘 필요하거나 어기면 위험한 규칙만 둔다. 그 일을 할 때만 필요한 절차·참고는 레포 스킬(`.claude/skills/<이름>/SKILL.md`)에 있다 — 그 일을 시작하기 전에 스킬을 먼저 로드한다.

| 이 일을 할 때                                                                                                      | 스킬                |
| ------------------------------------------------------------------------------------------------------------------ | ------------------- |
| dev 서버 띄우기·끄기, 워크트리 슬롯·포트·dev DB, 슬롯 로그인, dev 브라우저 흉내(WASM SQLite·알림 권한), 개발용 FAB | `dev-env`           |
| dev 시드: 종목 fixture 캡처/재생, dev 사용자 시나리오(목록·명령·되돌리기·쓰는 길)                                  | `dev-seed`          |
| 앱 경로·앱 시작점·번들 앱, 서버 라우트·진입점, 운영 웹 서빙(redirect), 소개 사이트                                 | `app-structure`     |
| store 저장·동기화 v2 구현·모드 전환·백업, 계좌 일별 기록, 도메인을 동기화에 추가, 기기 레코드 저장소(SQLite)       | `sync-storage`      |
| 알림·푸시·공지·알림함·알림 안내                                                                                    | `notifications`     |
| 문구 더하기·고치기·옮기기, 문구 검수 앱, 하드코딩 한글 가드·문구 규칙                                              | `copy-catalog`      |
| 배포·워크플로·Dockerfile·compose·Caddy·운영 환경변수, 운영 점검·롤백·운영 명령·backfill 실행                       | `deploy-ops`        |
| 앱 스토어 릴리스(워크플로)·OTA 번들                                                                                | `app-release`       |
| 로컬 맥에서 iOS 릴리스                                                                                             | `ios-release-local` |
| 네이티브 동작을 iOS 시뮬레이터로 QA                                                                                | `ios-sim-qa`        |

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

- 호스트 `pnpm dev` 는 앱 dev 서버(Vite)·서버(Hono)·소개 사이트·문구 검수 앱을 같이 띄우고, 브라우저는 자기 슬롯 web 포트 하나만 연다 (앱 경로는 SPA, 소개·약관은 사이트, 그 밖은 서버로 넘긴다). 구성·프록시·dev 브라우저 흉내·개발용 FAB 는 `dev-env` 스킬.

**워크트리 슬롯** — 여러 워크트리에서 동시에 개발할 수 있게 dev 서버 포트와 DB 를 슬롯 번호 N 으로 나눈다 (`scripts/worktree.mjs`, 순수 로직·테스트는 `scripts/worktree-lib.mjs` · `apps/server/test/worktree/`).

|                                | web (앱, Vite) | API (서버) | 문구 검수 앱 | 소개 사이트 | DB (dev / test:db)                         |
| ------------------------------ | -------------- | ---------- | ------------ | ----------- | ------------------------------------------ |
| 슬롯 0 (메인 체크아웃)         | 4001           | 4002       | 4003         | 4004        | `seedbook` / `seedbook_test` (기존 그대로) |
| 슬롯 N (링크된 워크트리, 1..9) | 4001+10N       | 4002+10N   | 4003+10N     | 4004+10N    | `seedbook_sN` / `seedbook_sN_test`         |

- 슬롯 자동 배정·슬롯 환경변수·슬롯 DB 준비·`pnpm wt:info|stop|down|gc`·슬롯별 로그인은 `dev-env` 스킬.
- **서버를 이름으로 끄지 않는다**: `pkill`·`killall`·`pgrep … | xargs kill` 처럼 이름·명령줄 패턴으로 끄는 것은 `-n`·`-f` 를 붙여도 금지다 (다른 워크트리·프로젝트의 서버까지 걸린다). dev 서버는 `pnpm wt:stop` 으로 끈다. QA 로 다른 포트에 띄운 서버(프로덕션 빌드 `node apps/server/dist/server.js` 등, Docker 컨테이너는 자기가 띄운 이름으로 `docker stop`)는 `lsof -nP -iTCP:<port> -sTCP:LISTEN -t` 로 PID 를, `lsof -a -p <pid> -d cwd -Fn` 로 cwd 를 확인해 자기 체크아웃 안일 때만 그 PID 를 `kill` 한다.

### dev 시드

종목·가격은 크롤러 산출물을 캡처한 fixture(`packages/database/seed-data/`)로, dev 의 계정·자산 데이터는 **시나리오**(`apps/server/src/dev-scenarios/`)로 시딩한다 — 캡처/재생·시나리오 목록·명령·되돌리기·쓰는 길은 `dev-seed` 스킬.

- **시드 갱신 규칙 (반드시 지킨다)**: DB 표나 레코드 타입을 더하거나 바꾸면 시드도 같은 PR 에서 정한다.
  - `seed-plan.ts` 의 `SEED_PLAN` 에 `schema.ts` 의 **모든 표** 가 `scenarios` (어느 시나리오가 채우는지) · `stock-fixture` · `none` (시드하지 않는 이유) 중 하나로 있어야 한다. 동기화 레코드의 표(`RECORDS` 의 `table`)는 `scenarios` 여야 한다. 빠지면 `seed-plan.test.ts` (CI 단위 테스트) 가 실패한다.
  - `dev-scenarios.db.test.ts` (`test:db`) 가 모든 시나리오를 최신 마이그레이션 DB 에 시딩하고 앱이 읽는 길(동기화 pull → store compose, 약관·저장 방식·알림 설정 서버 함수)로 읽어 시나리오가 뜻한 상태인지, `scenarios` 표마다 행이 실제로 있는지 본다. 정의가 바뀌어 시나리오 값이 맞지 않으면 타입 검사나 이 테스트가 실패한다 — 시나리오를 고친다.

## Architecture

**Monorepo** (Turborepo + pnpm workspaces):

- `apps/mobile` — **앱 화면**: Vite + React 19 SPA (`src/`, 별칭 `@mobile/*`, SEED Design, stackflow) + Capacitor 네이티브 프로젝트 (`android/`·`ios/`). 화면 폴더는 `src/app/<구역>/`, 앱 경로는 구역별 최상위 경로(`/home`·`/accounts(/:id)`·`/portfolios(/:id)`·`/rebalancing/...`·`/settings/...`). 새로고침은 `reloadApp()` 으로만.
- `apps/server` — **서버** (Hono, 운영 포트 3001): `/api/*` 라우트 표 `ROUTES` → `src/routes/<경로>/route.ts` (라우트를 더하면 `ROUTES` 에도 적는다), 서버 로직은 `src/<도메인>/`, 별칭 `@server/*`·`@test/*`. 운영 웹(`src/web.ts`)은 **앱 화면을 서빙하지 않는다** — 앱 화면은 네이티브 앱 번들·OTA 번들로만 나간다.
- `apps/site` — **소개 사이트** (Vite + React, 빌드 때 미리 그림): 소개(`/`)·이용약관(`/terms`)·개인정보처리방침(`/privacy`). 앱 코드를 `@mobile/*` 로 가져다 쓴다.
- 위 셋의 자세한 구조(앱 경로 규칙·번들 앱·빌드 값·CSP, 서버 라우트·인증·CORS·운영 웹 redirect·빌드, 사이트 prerender·약관 로딩)는 `app-structure` 스킬.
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

- 자산은 모드와 상관없이 기기 레코드에 두고, cloud 모드는 바뀐 필드를 동기화 v2(`/api/sync/v2/push`·`pull`)로 주고받는다. store 저장 경로·push/pull 규칙·모드 전환·백업·계좌 총액 일별 기록은 `sync-storage` 스킬.
- **알림**: 알림(알림함 기록)과 푸시(전달 수단)를 나눈다. 자산 알림은 cloud 모드만, 공지는 모든 사용자 — 자세한 것은 `notifications` 스킬.
- **계좌 평가금액**은 저장하지 않는다 — 늘 보유 종목 × 시세 + 현금으로 계산한다 (`liveAccountValue`, v5 에서 `account.currentValue`·계좌 금액 기록 `accountRecord` 를 지웠다). 계좌 상세 "기록" 탭·계좌 홈 "월별 내역" 은 계좌 총액 일별 기록(`sync-storage` 스킬)을 읽는다 (`features/investments/utils/account-value-records.ts`). 식물 시듦의 이탈 시작일(`portfolio.driftSince`)은 레코드 필드가 아닌 기기 상태다 (store-records 가 `createdAt` 처럼 기기 레코드에만 둔다).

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
- **도메인을 동기화에 추가하는 방법**(정의 → 서버 컬럼 → store 변환 → 버전 → dev 시드 다섯 단계)은 `sync-storage` 스킬.

**API 호환 규칙 (동기화 밖 API — 앱 번들 여러 버전이 같은 서버를 몇 주~몇 달 쓴다)**:

- **API 는 추가만 (expand → contract).** 필드·엔드포인트 추가는 된다. 필드 제거·이름·의미 변경·검증 강화는 깨는 변경이다 — `/api/app-config` 의 `minSupportedVersion` (`apps/server/src/lib/app-config.ts`) 을 그 변경을 견디는 앱 버전으로 올려 옛 앱을 업데이트 화면으로 막은 **뒤에만** 한다. DB 마이그레이션도 같은 순서를 따른다.
- **릴리스는 서버 먼저 → 앱.** 앱(스토어 릴리스·OTA 번들)이 부르는 API 는 운영 서버에 먼저 배포돼 있어야 한다. 옛 번들(롤백·단계 출시 중인 기기)이 새 서버와 함께 도는 것도 같다.
- **새로고침은 `reloadApp()` 으로만** (`lib/reload-guard.test.ts`). 업데이트 게이트·OTA 적용도 같다 — 기기 저장이 비동기 대기열이라 그냥 reload 하면 local 모드의 유일한 사본이 사라질 수 있다.

**네이티브 앱 저장소**: 기기 데이터는 `lib/device-storage.ts` 를 거친다 (브라우저 localStorage, 앱은 SQLite — 앱에서는 localStorage 를 쓰지 않는다). 직접 `window.localStorage` 를 쓰지 말고 `getDeviceStorage()` / `createDeviceStateStorage()` 를 쓴다. **계정 데이터(자산·동기화 상태·저장소 모드·개인 설정)는 `lib/account-storage.ts` 의 `accountStorage` / `createAccountStateStorage()` 로만** 읽고 쓰고, 그 API 요청은 `accountFetch` 로 보낸다 — 계정별 자리로 나뉘고, 세션이 확인되기 전에는 비어 있다 (첫 계정은 원래 키·테이블, 그 밖의 계정은 `seedbook.account.<userId>.` 접두사).

**기기 레코드 저장소** (`lib/native/device-db/`): 앱 SQLite 의 자산·계정 설정은 레코드 JSON 테이블 `records` 하나에 둔다 (서버는 필드별 컬럼 그대로). 레코드 정의의 원본은 `packages/domain` 이다.

- 기기에 쓰는 길은 `writeRecords()` (`record-store.ts`) 하나다. 쓰기·읽기 검증, 격리, 무결성 검사, 저장 틀 마이그레이션은 `sync-storage` 스킬.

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

- **화면 다시 그리기**: `m.<키>()` 를 그리는 export 컴포넌트는 `useCopyVersion()` (`lib/live-copy.ts`) 을 부른다 — 받은 문구로 바로 바뀐다 (`live-copy-hook.test.ts` 가 확인).
- **새 문구는 카탈로그에**: 키를 더하고 `pnpm --filter @seedbook/copy generate` → 화면·도메인 코드는 `import { m } from "@seedbook/domain/copy"` (database 가 닿는 domain 파일은 `@seedbook/domain/copy.generated`) 로 `m.<키>({ 매개변수 })`. 생성 파일(`packages/domain/src/copy*.generated.ts`)은 고치지 않는다 — `generated.test.ts` 가 카탈로그와 같은지, 쓰지 않는 키가 없는지 본다.
- **문구 형식**: ICU MessageFormat 의 일부 — `{name}`, `{n, plural, =0 {…} one {…} other {…}}` (`#` = 숫자), `{x, select, a {…} other {…}}`, 따옴표(`'{'`·`''`). 바뀌는 값(금액·날짜·이름)은 코드에서 포맷해 넘기고, 문장을 조각으로 잇지 않는다 (삼항으로 고르는 문장은 키 두 개나 `select`).
- **키를 바꿀 때**: 뜻이나 매개변수가 바뀌면 **새 키**를 쓴다 — 옛 앱이 같은 키를 옛 매개변수로 부르고, 서버 문구도 키로 내려간다. 서버 문구는 받을 때 검사해 모르는 키·문법 오류·기본 문구에 없는 매개변수면 버리고 사본을 쓴다 (`checkCopyText`).
- **이전할 때는 글자 하나 바꾸지 않는다**: 화면 문구는 그대로, 기존 테스트는 고치지 않고 통과해야 한다. 문구 다듬기는 옮긴 뒤 따로 (`copy(...)` PR).
- 문구 검수 앱·원본/지금 문구/사본의 역할·다국어·키 이름·서버에서 `m` 쓰기·**하드코딩 한글 가드**(새 한글 문자열이 생기면 CI 실패)·**문구 규칙**(서비스 이름 "씨드북", 사고팔라는 말 금지 등)은 `copy-catalog` 스킬.

## Testing

Vitest with jsdom and globals. Tests live alongside source as `*.test.ts`. 앱 코드 테스트는 `apps/mobile` (`vitest.config.ts` 가 `vite.config.ts` 를 이어받는다), 서버·DB·대조·스크립트 테스트는 `apps/server`, 소개 사이트 테스트는 `apps/site`. Focus on calculation correctness (valuation, rebalancing gaps, sync state transitions) and edge cases (empty holdings, missing prices, cash-only accounts).

DB integration tests (`*.db.test.ts`, e.g. storage translators) run against real Postgres via `test:db` (`vitest.db.config.ts`), and are excluded from the default `test` run. They use a separate `seedbook_test` database on the local dev postgres — `seedbook_sN_test` in a linked worktree (slot N, see "워크트리 슬롯") — (override with `TEST_DATABASE_URL`; the name must end in `_test`). Global setup applies the drizzle migrations; each test creates its own user via `openTestDb().createTestUser()` and rows are cleaned up by cascade.

### QA (구현 완료 후 필수)

구현이 끝나면 테스트 통과와 별개로 **ego-lite 브라우저(`ego-browser` 스킬)로 로컬 환경에서 직접 QA 한다.** 호스트에서 `pnpm dev` (+ 필요하면 `pnpm db:dev:up` / `pnpm docker:dev`) 로 띄운 자기 슬롯 web 포트(앱 Vite, `pnpm wt:info`, 메인 체크아웃은 `localhost:4001`)에 접속해 바뀐 화면·흐름을 실제로 조작하고 결과를 확인한다. 앱 화면(`apps/mobile`, `/home`·`/accounts/...` 등)을 바꿨다면 모바일 뷰포트로 확인한다. 운영 웹(`apps/server/src/web.ts`·`decideWebRoute`·`public/`)·서버 빌드·Dockerfile 을 바꿨다면 프로덕션 이미지(`docker build -f apps/server/Dockerfile --target production .` 뒤 다른 포트로 `docker run`, 슬롯 DB 는 `host.docker.internal` 로)로도 `curl`·브라우저로 열어 본다. 앱 빌드 설정(`index.html`·`vite.config.ts`)을 바꿨다면 `pnpm --filter @seedbook/mobile build` 와 Seedbook Dev 로 확인한다. 슬롯 1~3 은 카카오 로그인이나 "개발용 빠른 로그인", 슬롯 4~9 는 카카오 로그인이 안 되니 "개발용 빠른 로그인" 으로 들어간다 (위 "워크트리 슬롯" 참조). 네이티브 앱 동작(플러그인·로그인 SDK·기기 저장·딥링크·푸시·권한)을 바꿨을 때만 **개발용 앱 Seedbook Dev 를 이 세션 전용 iOS 시뮬레이터에 깔아** 확인한다 (화면만 바꿨으면 브라우저) — 띄우기·조작(`pnpm --filter @seedbook/mobile sim`)·한계는 **`ios-sim-qa` 스킬** (`.claude/skills/ios-sim-qa/SKILL.md`) 을 먼저 로드해 따른다. 시뮬레이터 조작에 computer-use 는 그 방법으로 안 될 때만 쓰고 이유를 PR·보고에 적는다. QA 로 띄운 서버를 끌 때는 `pnpm wt:stop` 이나 포트+cwd 를 확인한 PID 로만 끈다 — 이름 기준 종료(`pkill`·`killall` 등) 금지, 다른 포트의 프로덕션 빌드도 같다. QA 하지 못했다면 (로그인 불가, 데이터 없음 등) 그 사실과 이유를 명시한다.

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
  - 둘 다 `CLAUDE.md` · `.claude/rules` · `.claude/skills` 를 고침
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

- 배포 흐름·Secrets/Variables·CI·롤백·Caddy·컨테이너 구성·시작 시 마이그레이션 적용·DB 풀·운영 명령은 `deploy-ops` 스킬, 네이티브 앱 릴리스·OTA 번들은 `app-release` 스킬.
- **`main` 에 직접 push 하면 곧 프로덕션 배포다.** 운영 재시작·DB 쓰기·롤백은 사용자 승인 뒤에만 한다.

**마이그레이션 규칙 (반드시 지킬 것):**

- `packages/database/migrations/` 의 파일은 **오직 `db:generate` (drizzle-kit) 로만 생성**한다. 마이그레이션 SQL 을 직접 작성하거나, 생성된 파일에 SQL 을 추가·수정하지 않는다 (`meta/` 스냅샷·journal 포함).
- 데이터 backfill / 정리 같은 데이터 변경은 마이그레이션에 넣지 않는다. 멱등 함수를 `packages/database/src/` 에 두고, dev 용 `packages/database/scripts/` 스크립트(`package.json` 의 `db:backfill:*`)와 운영용 서버 명령(`apps/server/src/cli/commands.ts` 의 `backfill:<name>`)에서 부른다 (예: `scrub-personal-info`). 운영 이미지에는 node_modules·tsx 가 없어 `db:backfill:*` 를 돌릴 수 없다 — 배포 후 `docker compose exec web node apps/server/dist/cli.js backfill:<name>` 로 실행.
- 생성 결과가 의도와 다르면 파일을 고치지 말고 `schema.ts` 를 고친 뒤, 아직 배포 전인 해당 마이그레이션(sql + snapshot + journal entry)을 지우고 다시 생성한다.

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
