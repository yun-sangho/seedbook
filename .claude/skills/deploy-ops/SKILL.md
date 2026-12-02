---
name: deploy-ops
description: seedbook 운영 배포·인프라 상세 — Docker Compose + Caddy + Supabase, GitHub Secrets/Variables(카카오·애플·APNs·OTA 키·스케줄러 시각), `deploy-web.yml`(paths ↔ `check-deploy-lib.mjs` `DEPLOY_WORKFLOWS`)·CI(`ci.yml`) 흐름, `deploy.sh` 검사·자동 되돌림, 수동 재배포·롤백, Caddy `lb_try_duration`, web 컨테이너·Dockerfile 구성·스케줄러, 시작 시 마이그레이션 적용·DB 풀(`DB_POOL_MAX`, session pooler). 배포 워크플로·Dockerfile·compose·Caddy·운영 환경변수를 고치거나, 배포 뒤 운영을 점검·롤백하거나, 운영에서 운영 명령·backfill 을 돌릴 때 쓴다.
---

# 운영 배포 · 인프라

루트 `AGENTS.md` "Deployment" 의 자세한 내용이다. 마이그레이션 규칙은 `packages/database/AGENTS.md`. 네이티브 앱 릴리스·OTA 번들은 `app-release` 스킬.

> 경로 앞이 없는 `lib/…`·`features/…`·`components/…` 는 `apps/mobile/src/`, `server/…` 는 `apps/server/src/`, `app/api/…` 는 `apps/server/src/routes/` 아래다 (`apps/mobile/AGENTS.md` "코드 구조").

- 프로덕션 `docker-compose.yml` 에는 **postgres 가 포함되지 않는다.** DB는 Supabase managed Postgres. connection string은 GitHub Secret `DATABASE_URL` 로 보관 (자세한 가이드는 `.env.example` 참고).
- **런타임 env 는 GitHub Secrets/Variables 에 보관**한다. 서버에는 `.env.local`/git checkout 둘 다 두지 않으며, `deploy` job 이 SSH 세션에 export 해 docker compose 가 shell env 로 치환하도록 한다.
  - **Secrets (7)**: `DEPLOY_HOST`, `DEPLOY_USER`, `DEPLOY_SSH_KEY`, `DATABASE_URL`, `BETTER_AUTH_SECRET`, `KAKAO_CLIENT_ID`, `KAKAO_CLIENT_SECRET`.
  - **Sign in with Apple (선택)**: Secret `APPLE_PRIVATE_KEY_BASE64` + Variables `APPLE_CLIENT_ID`/`APPLE_TEAM_ID`/`APPLE_KEY_ID`/`APPLE_APP_BUNDLE_ID`. 넷(번들 ID 제외)이 모두 있을 때만 Apple 로그인이 켜진다 (`apps/server/src/lib/apple-auth.ts`, 설정 방법은 `.env.example`).
  - **네이티브 앱 로그인 (선택)**: Variable `KAKAO_NATIVE_APP_KEY` (카카오 SDK ID 토큰의 대상, `apps/server/src/lib/kakao-id-token.ts`). 앱은 쿠키 대신 better-auth `bearer()` 토큰(`set-auth-token` → Keychain/Keystore, `lib/native/session-token.ts`)을 `Authorization: Bearer` 로 보내고, `/api` CORS 는 `capacitor://localhost`·`https://localhost` 만 허용한다 (`apps/server/src/lib/cors.ts`, Hono 미들웨어 `apps/server/src/app.ts`). 앱 빌드에도 같은 키를 넣는다 (iOS 빌드 설정·Android Gradle 속성 `KAKAO_NATIVE_APP_KEY`, 없으면 웹 OAuth).
  - **푸시 알림 (선택)**: Secret `APNS_PRIVATE_KEY_BASE64` + Variables `APNS_KEY_ID`·`APPLE_TEAM_ID` 를 web(서버 스케줄러의 장 마감 작업)이 쓴다. 없으면 알림을 보내지 않는다 (`.env.example`).
  - **작업 실패 슬랙 알림 (선택)**: Secret `SLACK_ALERT_WEBHOOK_URL` (슬랙 Incoming Webhook). 스케줄러 작업이 다시 돌기까지 실패하거나 작업 시각 + 3시간까지 `done` 이 아니면 한 번, 다시 끝나면 회복을 한 번 보낸다 (`apps/server/src/scheduler/job-alerts.ts`, 한 번은 `job_run` 의 `alert:<작업>` 행으로 지킨다). 없으면 로그만.
  - **OTA 번들**: Secret `APP_BUNDLE_ADMIN_TOKEN` (운영자 API — 웹 배포가 서버에 넣고 `app-bundle.yml` 이 쓴다, 없으면 운영자 API 꺼짐), Secret `APP_BUNDLE_SIGNING_KEY` + Variable `APP_BUNDLE_PUBLIC_KEY` (번들 서명·앱 내장 공개 키, 워크플로만 쓴다).
  - **Variables**: `BETTER_AUTH_URL` (필수, 예: `https://seedbook.boogie.ing`), `DEPLOY_PATH` (기본 `~/seedbook` — deployer 홈 아래라 sudo 없이 생성됨), `DEPLOY_PORT` (기본 22), `WEB_PORT` (기본 `127.0.0.1:3001`). 작업 시각은 KST 06:00·16:30 이고, 바꾸려면 web 환경변수 `SCHEDULER_<작업>_AT` (`HH:MM`, compose 에 더한다) — 예전 `CRON_MORNING`/`CRON_AFTERNOON` 은 지웠다.
- 이미지는 GitHub Actions (`deploy-web.yml` 하나 — CI → 빌드 → 배포 job) 가 서버 이미지 경로가 바뀐 main push 마다 GHCR (`ghcr.io/<owner>/<repo>/web`) 에 `latest` + `<sha>` 두 태그로 푸시한다. 서버는 빌드하지 않고 pull 만 한다.
- CI (`.github/workflows/ci.yml`): PR 마다, 그리고 main push 때 배포 워크플로의 첫 단계로 깨끗한 checkout 에서 format · lint · 타입 · 단위 테스트(앱·서버·사이트) · DB 통합 테스트(postgres 서비스) · 앱 `vite build` → 소개 사이트 빌드 → 서버 빌드(`dist/server.js`)를 돌린다. DB 통합 테스트는 PR 에서는 DB 를 쓰는 코드(database 패키지·`apps/server`·auth·sync·`*.db.test.ts` 등, `ci.yml` "DB 테스트 대상 판단" 목록)가 바뀐 PR 에서만 돌고, main push 에서는 항상 돈다. 실패하면 이미지 빌드/배포로 넘어가지 않는다.
- 배포 흐름: 운영 서비스는 `web` (서버) 하나다 — 예전 `stock-crawler` 서비스·`deploy-crawler.yml`·서비스별 공용 `deploy-service.yml` 은 지웠다. 서비스·이미지 이름은 롤백 때문에 `web` 그대로 둔다 (근거 `deploy/README.md`). `on.push.paths` 로 `deploy-web.yml` (이미지는 `apps/server/Dockerfile`) 은 `apps/server/**`·`apps/site/**`·앱 화면(`apps/mobile` 의 `src`·`public`·`index.html`·설정 파일, android·ios 제외)·`tailwind-config`·DB 마이그레이션(`packages/database/migrations`)·공통 (`packages/database/src`·`package.json`, `packages/domain/src`·`package.json`, `typescript-config`, 루트 `package.json`/lockfile, `docker-compose.yml`, `deploy/deploy.sh`, 워크플로 자신) 에 돈다. dev 전용 (`packages/database/seed-data`·`scripts` — 시드·캡처·dev 마이그레이션·`db:backfill:*` 스크립트)·문서·Caddy 예시 등은 run 이 생기지 않는다. paths 를 바꾸면 `scripts/check-deploy-lib.mjs` 의 `DEPLOY_WORKFLOWS` 도 같이 바꾼다 (테스트가 확인). concurrency `deploy-web` 은 대기 run 이 취소돼도 다음 run 이 최신 코드로 전체를 빌드한다. CI 통과 → 이미지 빌드·push → 서버에 `docker-compose.yml`·`deploy/deploy.sh` 를 올리고 배포 잠금(`flock`) 안에서 서버 환경 파일을 쓴 뒤 **`deploy.sh <sha>`**: `pull web` → `up -d --wait` (compose healthcheck `/api/health` — 서버는 마이그레이션 뒤에야 들으므로 healthy = 마이그레이션 끝) → 컨테이너 안 version == sha. healthy 가 안 되면 새 컨테이너 로그 끝부분을 job 출력에 남기고 **이전 태그로 되돌린 뒤 job 실패** (운영은 이전 이미지로 계속 돈다). 성공하면 job 마지막 단계가 공개 `/api/health` version == sha 를 본다. 마이그레이션은 되돌리지 않는다 (스키마는 확장만이라 옛 서버도 돈다). 서버 환경 파일의 옛 키 `CRAWLER_IMAGE_TAG`·`IMAGE_TAG` 는 더 적지 않는다.
- 배포 중 끊김: 컨테이너 교체 사이(보통 0.2초, 롤백 1초, 스케줄러 작업 중이면 stop grace 10초까지)는 Caddy `lb_try_duration` 이 요청을 붙잡아 502 대신 늦은 응답이 된다 — 운영 Caddyfile 은 레포 밖이라 `deploy/caddy/seedbook.caddy` 예시를 사용자 승인 뒤 손으로 반영한다 (절차 `deploy/README.md`).
- 수동 재배포·롤백: `gh workflow run deploy-web.yml --ref <브랜치·태그>` 또는 Actions 탭 `Run workflow` (그 ref 로 빌드·배포 — 이전 커밋이면 그 커밋에 브랜치·태그를 만들어 고른다). 서버에서 바로 이전 이미지로: `cd ~/seedbook && flock .deploy.lock bash deploy.sh <이전 sha>` (사용자 승인 뒤, 같은 검사·실패하면 되돌림). 자세한 것은 `deploy/README.md`.
- **DB 복원 (Supabase 백업·PITR)**: 사용자 승인 뒤에만 한다. 복원 시점 뒤에 cloud 기기들이 쓴 자산은 **기기에만 남아 있다** — 기기가 서버에 되살리게 하는 것이 복원의 일부다.
  1. 복원하기 전에 `web` 을 멈춘다 (`docker compose stop web`) — 복원 중 push 가 섞이지 않게.
  2. 복원한다. 연결 문자열이 바뀌었으면 Secret `DATABASE_URL` 을 고친다. 서버를 다시 띄우면 시작할 때 마이그레이션이 옛 시점 뒤의 것을 다시 적용한다.
  3. 기기는 스스로 처음부터 다시 받는다: pull 커서가 DB 세대(`pg_postmaster_start_time()`, 복원하면 DB 가 다시 시작한다)와 사용자 변경 번호를 담고 있어 둘 중 하나라도 어긋나면 서버가 `reset` 을 준다 (`apps/server/src/sync/v2/pull.ts`). 전체 pull 은 기기 레코드를 지우지 않는다 — 서버에 없는 레코드는 다시 만들고, 기기가 더 새 값을 알면(섀도 `changeSeq` 가 더 큼) 다시 보낸다. 지운 레코드는 서버 톰스톤이 `deleted` 로 거부해 지워진다 (`apps/mobile/src/lib/sync/v2/sync-state.ts` `applyPulled`).
  4. 한계: 이 동작은 이 고침(2026-12)이 들어간 앱 번들부터다 — 그 전 번들은 reset 때 서버에 없는 레코드를 지운다. 복원 전에 옛 번들 비율을 보고, 많으면 `minSupportedVersion` 을 먼저 올려 옛 앱을 막는다 (`app-structure` 스킬). 커서에 세대가 없는 옛 커서는 번호로만 알아채므로 복원 뒤 다른 기기가 번호를 다시 넘기 전에 동기화해야 reset 을 받는다. 같은 필드를 복원 뒤 다른 기기가 고쳤다면 나중에 보낸 쪽이 이긴다.
  5. local 모드 자산은 서버에 없으니 영향이 없다. 계좌 일별 기록(`investment_account_snapshot`)은 다음 장 마감 작업이 이어 쓰고, 빠진 날은 `pnpm server:cli snapshot:accounts <YYYY-MM-DD>` 로 날마다 채운다.

```bash
pnpm docker:prod                      # 서버: pull 최신 이미지 + restart
docker compose logs web --tail 100    # 서비스 로그
```

`web` 서비스(`docker-compose.yml`)는 서버(apps/server, Hono)를 non-root Node 프로세스로 포트 `3001` 에서 돌린다 — `node apps/server/dist/server.js`. `apps/server/Dockerfile` 은 base → deps → build → production 이고, build 단계가 소개 사이트(`apps/site/dist`)와 서버(`apps/server/dist/server.js`, 의존성까지 묶은 파일 하나)를 빌드한다. production 은 그 둘(서버는 `dist/server.js` 와 운영 명령 `dist/cli.js`)과 `apps/server/public`·`packages/database/migrations` 만 담는다 (node_modules 없음). 서버는 듣기 전에 마이그레이션을 적용하고 `SCHEDULER=on` 이면 평일 06:00 종목 목록(`stock-list`)·16:30 장 마감(`daily-close`: 종가·계좌 일별 기록·알림) 작업을 돌린다 (`apps/server/src/scheduler`, 시간대마다 한 번 — `job_run`·advisory lock. 실패하면 같은 날 5·15·40분 뒤 다시 돈다 — 시세를 10% 넘게 못 받거나 25개 잇달아 실패·20분 기한을 넘기면 실패. 예전 stock-crawler 서비스가 하던 일). 업타임 감시는 `/api/health/deep` (DB 응답·마지막 `daily-close` 완료 시각·나이, DB 가 안 되거나 끝나 있어야 할 회차(평일 16:30 + 3시간)가 안 끝났으면 503) — 배포 확인·compose healthcheck 는 `/api/health` 그대로. 사이트·서버가 가져다 쓰는 앱 코드(`apps/mobile`, android·ios 는 `.dockerignore` 로 제외)는 build 단계에만 복사하고 앱 화면을 빌드·서빙하지는 않는다. Caddy 설정은 바뀌지 않는다. 서버는 `HOSTNAME` 을 보지 않고 모든 주소에서 듣는다.

DB 마이그레이션은 서버가 시작할 때 **듣기 전에** 적용한다 (`apps/server/src/production.ts` → `packages/database/src/migrate.ts`, advisory lock 이라 여러 서버가 떠도 한 번, 새것이 없으면 no-op, 실패하면 서버가 뜨지 않는다). dev 는 `pnpm dev` 가 슬롯 DB 에 같은 함수(`db:migrate`)로 적용한다. 새 마이그레이션은 `pnpm --filter @seedbook/database db:generate` 로 schema 변경 후 자동 생성. `DATABASE_URL` 은 Supabase session pooler (`*.pooler.supabase.com:5432`) 를 쓴다 — 서버 연결 한도가 15 라 풀 크기를 `DB_POOL_MAX` (`docker-compose.yml`: web 10, 운영 명령 2, 근거는 compose 주석, `packages/database/src/client.ts`) 로 정한다. transaction pooler (6543) 는 쓰지 않는다.

