# AGENTS.md

This file provides guidance to coding agents (Claude Code, Codex 등) when working with code in this repository. 각 폴더의 `CLAUDE.md` 는 같은 폴더 `AGENTS.md` 를 가리키는 심링크다 — 고칠 때는 `AGENTS.md` 를 고친다.

## 이 파일과 나머지 안내

이 파일에는 모든 작업에 늘 필요하거나 어기면 위험한 규칙만 둔다.

- **앱·패키지별 규칙**은 그 폴더의 `AGENTS.md` 에 있다 (그 폴더 파일을 읽을 때 읽힌다): `apps/mobile` (코드 구조·기기 저장소·SEED UI·화면 문구) · `apps/server` (서버 구조·dev 시나리오·DB 통합 테스트) · `apps/site` · `packages/domain` (동기화 규칙·변경 분류·PR 체크리스트) · `packages/database` (마이그레이션 규칙·시드 갱신 규칙) · `packages/copy` (문구 규칙).
- **그 일을 할 때만 필요한 절차**는 레포 스킬(`.claude/skills/<이름>/SKILL.md`)에 있다 — 그 일을 시작하기 전에 로드한다 (스킬을 지원하지 않는 에이전트는 그 파일을 직접 읽는다):
  - `dev-env` — dev 서버 띄우기·끄기, 워크트리 슬롯·포트·dev DB, 슬롯 로그인, dev 브라우저 흉내(WASM SQLite·알림 권한), 개발용 FAB
  - `dev-seed` — dev 시드: 종목 fixture 캡처/재생, dev 사용자 시나리오(목록·명령·되돌리기·쓰는 길)
  - `app-structure` — 앱 경로·앱 시작점·번들 앱, 서버 라우트·진입점, 운영 웹 서빙(redirect), 소개 사이트
  - `sync-storage` — store 저장·동기화 v2 구현·모드 전환·백업, 계좌·포트폴리오 기록, 도메인을 동기화에 추가, 기기 레코드 저장소(SQLite)
  - `notifications` — 알림·푸시·공지·알림함·알림 안내
  - `copy-catalog` — 문구 더하기·고치기·옮기기, 문구 검수 앱, 하드코딩 한글 가드·문구 규칙
  - `deploy-ops` — 배포·워크플로·Dockerfile·compose·Caddy·운영 환경변수, 운영 점검·롤백·운영 명령·backfill 실행
  - `app-release` — 앱 스토어 릴리스(맥 로컬 — Android `.aab`, 버전·빌드 번호)·OTA 번들
  - `ios-release-local` — 맥에서 iOS 릴리스 (TestFlight)
  - `local-qa` — 구현 뒤 로컬 QA (변경 종류별 확인 환경)
  - `seed-ui` — 화면에 SEED 에 없는 것을 직접 만들 때, SEED 예외·seed-ui 가드
  - `work-sessions` — 작업 세션 마무리(완료 조건)·머지 큐가 하는 일·큐 메시지·`--verify`/`--hold`
  - `ios-sim-qa` — 네이티브 동작을 iOS 시뮬레이터로 QA
- **코드 리뷰·단순화·TDD 규칙**은 `.claude/rules/` (`code-review.md`·`code-simplification.md`·`test-driven-development.md`)에 있다 — Claude Code 는 자동으로 읽고, 다른 에이전트는 코드를 고치기 전에 직접 읽는다.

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
pnpm server:cli <명령>                 # 서버 운영 명령 (crawl:*·snapshot:values·notify·migrate·backfill:*·legal:publish·notice:* — `apps/server/src/cli/commands.ts`)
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

## Architecture

**Monorepo** (Turborepo + pnpm workspaces):

- `apps/mobile` — **앱 화면** (Vite + React 19 SPA + Capacitor). 규칙은 `apps/mobile/AGENTS.md`.
- `apps/server` — **서버** (Hono, 운영 포트 3001 — API·운영 웹·스케줄러). 규칙은 `apps/server/AGENTS.md`.
- `apps/site` — **소개 사이트** (Vite + React, prerender). 규칙은 `apps/site/AGENTS.md`.
- `apps/copy-studio` — 문구 검수 앱 (dev 전용 Vite + React + shadcn/ui, `src/components/ui`). 배포하지 않는다 — `copy-catalog` 스킬
- `packages/` — shared configs (tailwind, tsconfig), copy (문구 카탈로그·생성기·규칙, 개발용 — `packages/copy/AGENTS.md`), database (Drizzle ORM, 서버 전용), domain (서버·앱 공용 순수 TS — 문구 런타임·생성된 `m`, 동기화 레코드 정의, `v1/*-record.ts` 행 변환·검증, `kst`, `account-snapshot-values`, 약관 `legal`·동의 판정 `legal/catalog`, 앱 경로 규칙 `app-routes`, 프로필 `seed-identity/*`, 계정 설정 `account-preferences`)
- **앱 코드는 서버 코드를 import 하지 않는다** (앱 번들로 나간다): `apps/mobile/src` 에서 `@server/*`·`@seedbook/database`·node 모듈 금지 (타입 import 포함). **서버 코드(`apps/server/src`)도 앱 코드(`@mobile/*`)를 import 하지 않는다** — 앱만 바뀌어도 서버를 배포하게 되고, 운영 서버 빌드(`vite.build.config.ts`)에는 `@mobile` 별칭이 없다. dev 시나리오(`src/dev-scenarios/` — dev 서버·dev 명령만 쓰고 운영 빌드에 들어가지 않는다)만 예외다. 소개 사이트는 앱 코드(정원·SEED UI)를 가져다 쓴다(`@mobile/*`). 서버와 같이 쓰는 순수 로직·타입은 `@seedbook/domain/<경로>` 에 두고 양쪽이 거기서 import 한다. biome `noRestrictedImports` (biome.json overrides) 가 직접 import 를, `apps/mobile/src/lib/client-imports-guard.test.ts` 가 앱에서 간접으로 닿는 것(앱 밖 파일 전부)까지 막는다. 서버와 클라이언트 코드를 함께 쓰는 테스트(예: 동기화 엔진 ↔ 서버 `test/sync/*.db.test.ts`, 대조 테스트, dev 시나리오가 앱에서 어떻게 보이는지)는 `apps/server/test` 에 둔다.
- 도구: TypeScript 7 (네이티브 `tsc`, `@types/*` 는 tsconfig `types` 에 적어야 포함된다), Biome (lint + format)

**Service scope**: 투자 (계좌·보유 종목), 포트폴리오 (목표 비중), 리밸런싱 세 가지만 다룬다. 이 셋을 먼저 확실히 만든 뒤 도메인을 하나씩 넓힌다. (저축·대출·실물자산·자산 계획·자산 기록은 2026-11 제거됨 — DB 테이블도 마이그레이션 0027 에서 지웠다.)

**Storage & sync** (동기화 v2): 로그인(카카오) 필수. 저장소 모드는 사용자가 고른다 — `local` (이 기기에만) / `cloud` (서버 동기화).

- 자산은 모드와 상관없이 기기 레코드에 두고, cloud 모드는 바뀐 필드를 동기화 v2(`/api/sync/v2/push`·`pull`)로 주고받는다. store 저장 경로·push/pull 규칙·모드 전환·백업·계좌·포트폴리오 기록은 `sync-storage` 스킬.
- **알림**: 알림(알림함 기록)과 푸시(전달 수단)를 나눈다. 자산 알림은 cloud 모드만, 공지는 모든 사용자 — 자세한 것은 `notifications` 스킬.

**동기화 규칙 (데이터 모양을 바꿀 때 반드시 지킨다)**: 레코드 모양의 원본은 `packages/domain/src/records/*.ts` 의 정의(DSL) 하나다. 서버 컬럼(`schema.ts`)·클라이언트 store·기기 저장은 정의를 따르고, 대조 테스트(`apps/server/test/domain-contract/`)가 어긋남을 막는다. 손으로 쓴 사본을 두지 않는다.

- **서버 스키마는 확장만 한다.** 서버에는 늘 최신 정의 하나만 있고 버전별 변환 코드가 없다. 그래서 옛 앱(옛 JS·옛 번들)도 그대로 동기화한다 — 옛 앱은 모르는 필드를 보내지 않고(패치), 서버는 `default` 를 생성 때만 채우고, 기기는 받은 레코드를 통째로 보관한다.
- 변경 분류·`MIN_SCHEMA`·버전 스냅샷·서버 컬럼·릴리스 순서·**PR 체크리스트**는 `packages/domain/AGENTS.md` "동기화 규칙" — 정의·서버 컬럼·동기화 코드를 바꾸는 작업은 먼저 읽는다.

**API 호환 규칙 (동기화 밖 API — 앱 번들 여러 버전이 같은 서버를 몇 주~몇 달 쓴다)**:

- **API 는 추가만 (expand → contract).** 필드·엔드포인트 추가는 된다. 필드 제거·이름·의미 변경·검증 강화는 깨는 변경이다 — `/api/app-config` 의 `minSupportedVersion` (`apps/server/src/lib/app-config.ts`) 을 그 변경을 견디는 앱 버전으로 올려 옛 앱을 업데이트 화면으로 막은 **뒤에만** 한다. DB 마이그레이션도 같은 순서를 따른다.
- **릴리스는 서버 먼저 → 앱.** 앱(스토어 릴리스·OTA 번들)이 부르는 API 는 운영 서버에 먼저 배포돼 있어야 한다. 옛 번들(롤백·단계 출시 중인 기기)이 새 서버와 함께 도는 것도 같다.
- **새로고침은 `reloadApp()` 으로만** (`apps/mobile/src/lib/reload-guard.test.ts`). 업데이트 게이트·OTA 적용도 같다 — 기기 저장이 비동기 대기열이라 그냥 reload 하면 local 모드의 유일한 사본이 사라질 수 있다.

## Domain Rules

**Monetary unit**: 모든 금액(레코드 정의의 `money` 필드)은 **그 행 통화의 최소 단위 정수**다 — 행에 통화 칸이 없으면 계좌 통화이고, 지금은 모두 KRW 라 원 정수다 (다른 통화가 생겨도 값의 뜻은 그대로, 예: USD 면 센트). `numberToKorean()` converts 원 → 만원 display (만원 미만 절삭).

## 화면·문구

- 앱 화면 UI 는 **SEED Design 컴포넌트·토큰으로 만든다** — 규칙은 `apps/mobile/AGENTS.md` "UI 는 SEED Design 먼저".
- 사용자에게 보이는 문구는 하드코딩하지 않고 카탈로그 키(`m.<키>`)로 쓴다 — 규칙은 `packages/copy/AGENTS.md`.

## Testing

Vitest with jsdom and globals. Tests live alongside source as `*.test.ts`. 앱 코드 테스트는 `apps/mobile` (`vitest.config.ts` 가 `vite.config.ts` 를 이어받는다), 서버·DB·대조·스크립트 테스트는 `apps/server`, 소개 사이트 테스트는 `apps/site`. Focus on calculation correctness (valuation, rebalancing gaps, sync state transitions) and edge cases (empty holdings, missing prices, cash-only accounts).

### QA (구현 완료 후 필수)

구현이 끝나면 테스트 통과와 별개로 **ego-lite 브라우저(`ego-browser` 스킬)로 로컬 환경에서 직접 QA 한다** — 자기 슬롯 web 포트(`pnpm wt:info`)에서 바뀐 화면·흐름을 실제로 조작하고 결과를 확인한다. 변경 종류별로 무엇으로 확인하는지(모바일 뷰포트·프로덕션 이미지·앱 빌드·슬롯 로그인·시뮬레이터)는 **`local-qa` 스킬**을 먼저 로드해 따른다. QA 로 띄운 서버는 이름으로 끄지 않는다 (위 "워크트리 슬롯"). QA 하지 못했다면 (로그인 불가, 데이터 없음 등) 그 사실과 이유를 명시한다.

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

- **워크트리는 `hwt` 로만** 만들고 지운다 (`~/.herdr/worktrees/seedbook/<브랜치>`, `git worktree add`·`EnterWorktree`·`.claude/worktrees/` 금지). 새 워크트리의 dev 포트·DB 는 위 "워크트리 슬롯" 이 나눈다. 동시에 여는 워크트리는 `maxActive: 5` — 넘으면 `hwt new` 가 거부하니 `task decide <id> later --why "maxActive"` 로 두고 하나가 머지되면 시작한다 (`--over-limit` 는 사용자가 원할 때만).
- **태스크 판단** (seedbook 기준, `hwt task decide`): 아래면 `now` 대신 `after:<브랜치>`
  - 둘 다 DB 스키마(`packages/database/src`)·마이그레이션을 바꿈 — drizzle 마이그레이션 번호·스냅샷이 겹친다
  - 둘 다 `apps/mobile/src/lib/sync` · `apps/server/src/sync` 를 고침
  - 같은 앱 화면 흐름(`apps/mobile/src/app`)을 고침
  - 둘 다 `AGENTS.md`(`AGENTS.md` 심링크) · `.claude/rules` · `.claude/skills` 를 고침
- **배포 뒤 점검**: 운영에서만 드러나는 위험이 있는 변경은 `hwt mq add --pr <n> "요약" --post-deploy "<점검할 것>"` (여러 번 가능) 로 점검 항목을 더한다 — DB 마이그레이션·backfill, 배포·인프라(workflows·Dockerfile·compose·Caddy), 네이티브 `server.url`·앱 설정, 운영 외부 연동(카카오·애플 로그인·네이버 시세 등). 배포 확인 뒤 `[배포 점검]` 이 오면 운영을 점검하고 `hwt mq release --result "<항목별 결과>"`, 문제가 있으면 `hwt mq problem "<무엇이 어떻게>"` 한다.
  - 점검 범위: 읽기 전용(조회·로그·헬스체크·공개 페이지), 쓰기는 테스트 계정으로만. 운영 재시작·DB 쓰기·디버거 연결은 사용자 승인 없이 하지 않고, `DATABASE_URL` 을 명령에 넣지 않는다.
- **머지 큐**: 메인이 `hwt mq run --watch` 로 돌리고, CI·승인 → squash 머지 → 배포 확인 → 정리를 한 건씩 한다. 손으로 머지·배포 확인·정리하지 않는다. 배포 확인 방식·`checking`·`checkTimeout` 은 `work-sessions` 스킬.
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
- DB 스키마·마이그레이션 규칙은 `packages/database/AGENTS.md`.

## Shell Command Rules

**Do not wrap docker/pnpm/git commands in `for` loops** (or any shell construct that starts with a non-excluded keyword like `for`, `while`, `if`). The sandbox decides "inside vs outside" by matching the first token of the command string against `excludedCommands`; a `for` loop starts with `for`, so the whole invocation runs _inside_ the sandbox, and the docker/pnpm/git call inside the loop then hits `operation not permitted` when it tries to reach docker.sock or similar resources. Run each command as a separate Bash call, or chain with `&&` / `;` starting with the excluded keyword (e.g., `docker compose logs ... && docker compose ps`).
