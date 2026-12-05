---
name: dev-seed
description: seedbook dev DB 시드 — 종목·종가 fixture 캡처/재생(`pnpm db:seed:capture`·`pnpm db:seed`), dev 사용자 시나리오(목록 `db:seed:list`, `db:seed:scenarios|reset|backup`, 되돌리기·빠른 로그인, builder·applyOp 로 쓰는 길, 운영 guard). 시나리오 데이터를 보거나 고치거나 더할 때, DB 표·레코드 타입을 바꿔 시드를 정할 때, 종목 fixture 를 다시 캡처할 때, QA 할 계정 상태를 고를 때 쓴다.
---

# dev 시드 (종목 fixture · 사용자 시나리오)

dev 시드의 자세한 내용이다 (요약은 `apps/server/AGENTS.md` "dev 시나리오").

> 경로 앞이 없는 `lib/…`·`features/…`·`components/…` 는 `apps/mobile/src/`, `server/…` 는 `apps/server/src/`, `app/api/…` 는 `apps/server/src/routes/` 아래다 (`apps/mobile/AGENTS.md` "코드 구조").

## DB seed (capture/replay)

`seedbook.Stock` / `seedbook.StockPrice` 초기 데이터는 크롤러가 한 번 돈 뒤 스냅샷 파일로 캡처해 레포에 커밋한다. 하드코딩된 큐레이션 리스트는 쓰지 않는다 — 실 크롤러 산출물이 소스 오브 트루스. (모든 테이블은 `seedbook` 스키마. `public` 은 사용하지 않는다.)

- Fixture 경로: `packages/database/seed-data/{stocks,stock-prices,meta}.json`
- **캡처**: 메인 체크아웃에서 `pnpm job daily-close` 로 메인 dev DB 에 종목·종가를 채운 뒤(필요하면 `pnpm server:cli crawl:prices <YYYY-MM-DD>` 로 지난 거래일도) `pnpm db:seed:capture` 실행. `SEED_PRICE_DAYS` (기본 5) 로 최근 거래일 개수 조정.
- **재생**: `pnpm dev` 가 시작할 때 종목이 비어 있으면 자동 실행 (`dev-env` 스킬 "워크트리 슬롯"). 수동: `pnpm db:seed`.
- 재생은 upsert 라 멱등. 수집 작업이 이후 덮어쓰므로 fixture 는 "최소한 이만큼은 있어야 함" 의미. 프로덕션에서는 실행되지 않음.

## dev 사용자 시나리오

dev 의 계정·자산 데이터는 **시나리오** 로 시딩한다 (`apps/server/src/dev-scenarios/`). 시나리오마다 사용자가 따로 있고, 개발용 FAB 의 "유저 상태" 에서 골라 들어간다 (로그인 화면의 "개발용 빠른 로그인" 은 기본 `dev`, `/api/auth/dev-login`, dev 빌드에서만 — 운영 빌드는 404). 목록은 `pnpm db:seed:list`: `dev` (예전 dev 사용자 — 목표에 가까운·크게 벗어난·포트폴리오 밖 종목·예수금만·연결 안 된 계좌, 계좌 없는 포트폴리오, 30일 계좌·포트폴리오 기록) · `new-user` (약관 동의 전) · `consented` (약관 동의 후, 첫 가입 흐름 처음부터) · `empty-pot` · `seed-planted` · `near-goal` (다음 단계 목표의 98%, 지난 수확 기록) · `drifting` (서버 이탈 7·14·28일째·알림 설정) · `drift-relative` (비례 기준 — 벗어난 화분·기준 안 화분) · `rain` (원금 −10%·−25%) · `plant-conditions` (시듦·비의 모든 경우를 화분 하나씩 — 맑음·이탈 7·14·28일·이룬 단계보다 −10%·−30%·계좌 −8%·−30%·시듦+비) · `rebalancing` (체결·주문·대기 할 일) · `local` (local 모드). 식물 시듦의 이탈 시작일(`driftSince`)은 동기화하지 않는 기기 상태라, 빠른 로그인 응답의 `device` 로 받아 그 기기에 쓴다 (서버 `deviceStateOf` — 시나리오의 서버 이탈 상태 날짜, 앱 `lib/dev-device-state.ts` — 개발용 FAB 이 새 계정의 포트폴리오가 오면 적용). 그래서 `drifting`·`plant-conditions` 는 들어가자마자 그 날수만큼 시들어 있다.

- **명령** (슬롯 DB 를 따른다): `pnpm db:seed:scenarios` (없는 시나리오 사용자를 만든다 — `pnpm dev` 가 시작할 때도 돌린다) · **`pnpm db:seed:reset [이름…]`** (그 시나리오를 처음 상태로, 이름이 없으면 모두) · `pnpm db:seed:backup <이름> [파일]` (시나리오 레코드를 앱 데이터 내보내기와 같은 잠기지 않은 백업 파일 `.seedbook` 으로, 파일을 주지 않으면 명령을 친 폴더에 `seedbook-<이름>-backup.seedbook` — local 모드 데이터는 기기에 있어, 그 시나리오로 로그인한 뒤 설정 > 데이터 가져오기로 넣는다. 가져오기는 `.seedbook` 만 받는다).
- **되돌리기는 사용자를 지우고 새 id 로 다시 만든다** (모든 행이 cascade 로 지워진다). 세션 토큰은 시나리오마다 고정이라 로그인한 브라우저는 새로고침하면 새 계정으로 열리고, 기기 저장소는 계정 id 로 나뉘어 있어 지난 상태(가입 흐름 진행·local 데이터·동기화 커서)가 남지 않는다. **빠른 로그인은 고른 시나리오를 매번 처음 상태로 되돌린 뒤 들어간다** (`resetScenario`) — 첫 가입 흐름을 다시 보려면 개발용 FAB 의 "유저 상태" 에서 "막 가입"·"약관 동의 후" 를 고르면 된다 (로그인 전·가입 도중·로그인한 채 모두). 로그인하지 않고 되돌리려면 `pnpm db:seed:reset <이름>`.
- cloud 시나리오는 저장 방식을 `cloud` 로 골라 둔 계정이라 새 포트(새 origin)에서도 서버 데이터가 그대로 보인다.
- **쓰는 길**: 레코드는 `builder.ts` 로 레코드 정의(`RecordValues`)의 타입대로 만들고, push 와 같은 `applyOp` 로 쓴다 (정의 검증·기본값·`reserveChangeSeqs` 번호). 약관 동의·저장 방식·알림 설정·계좌·포트폴리오 기록도 앱 API 의 서버 함수(`recordConsents`·`chooseStorageMode`·`writeNotificationSettings`·`saveValueRecords`)로 쓴다. 손으로 쓴 행·JSON 픽스처를 두지 않는다. 식물 목표는 앱의 계산(`plant-season.ts`)으로 정하고, 보유 수량은 시드할 때의 종가로 맞춘다 (종목 시드를 다시 캡처해도 비율이 같다).
- **운영에서 돌지 않는다**: `guard.ts` 가 `NODE_ENV=production`, 로컬이 아닌 DB 호스트, dev·테스트가 아닌 DB 이름(`seedbook`·`seedbook_sN`·`…_test` 만)을 거절한다 — 명령과 빠른 로그인이 모두 거친다. 빠른 로그인 라우트는 dev 서버만 붙이고(`apps/server/src/dev-routes.ts`) 운영 서버 빌드에는 dev 시나리오 코드가 들어가지 않는다.

시드 갱신 규칙(`SEED_PLAN`·`dev-scenarios.db.test.ts`)은 `packages/database/AGENTS.md` "시드 갱신 규칙" 에 있다 — DB 표나 레코드 타입을 바꾸면 같은 PR 에서 지킨다.
