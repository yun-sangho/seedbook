# apps/server — 서버

서버(Hono, `@hono/node-server` 단독 프로세스) 코드를 고칠 때의 규칙이다. 레포 전체 규칙은 루트 `AGENTS.md`.

- 라우트 표·인증·CORS·운영 웹(`web.ts`)·빌드 상세는 `app-structure` 스킬, 배포·운영 명령은 `deploy-ops` 스킬, 알림·공지는 `notifications` 스킬, 서버 sync 구현은 `sync-storage` 스킬.
- 서버 컬럼·동기화 코드를 바꾸면 `packages/domain/AGENTS.md` 의 "동기화 규칙" 과 PR 체크리스트를, 스키마·마이그레이션은 `packages/database/AGENTS.md` 를 따른다.

## 코드 구조

- `apps/server` — **서버** (Hono, 운영 포트 3001): `/api/*` 라우트 표 `ROUTES` → `src/routes/<경로>/route.ts` (라우트를 더하면 `ROUTES` 에도 적는다 — dev 전용 라우트는 `ROUTES` 가 아니라 `src/dev-routes.ts` `DEV_ROUTES` 에 적고 dev 서버만 붙인다, 운영 빌드에 들어가지 않는다), 서버 로직은 `src/<도메인>/`, 별칭 `@server/*`·`@test/*`. 운영 웹(`src/web.ts`)은 **앱 화면을 서빙하지 않는다** — 앱 화면은 네이티브 앱 번들·OTA 번들로만 나간다.

## dev 시나리오

종목·가격은 크롤러 산출물을 캡처한 fixture(`packages/database/seed-data/`)로, dev 의 계정·자산 데이터는 **시나리오**(`apps/server/src/dev-scenarios/`)로 시딩한다 — 캡처/재생·시나리오 목록·명령·되돌리기·쓰는 길은 `dev-seed` 스킬.

## DB 통합 테스트

DB integration tests (`*.db.test.ts`, e.g. storage translators) run against real Postgres via `test:db` (`vitest.db.config.ts`), and are excluded from the default `test` run. They use a separate `seedbook_test` database on the local dev postgres — `seedbook_sN_test` in a linked worktree (slot N, see "워크트리 슬롯") — (override with `TEST_DATABASE_URL`; the name must end in `_test`). Global setup applies the drizzle migrations; each test creates its own user via `openTestDb().createTestUser()` and rows are cleaned up by cascade.

## Key Files

- Sync server: `apps/server/src/sync/v2/` (push/pull, version gate, record repo)
