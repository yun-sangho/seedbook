# packages/database — DB 스키마·마이그레이션 (서버 전용)

스키마(`src/schema.ts`)·마이그레이션·DB 로직을 고칠 때의 규칙이다. 레포 전체 규칙은 루트 `AGENTS.md`. 레코드 표의 컬럼은 `packages/domain/AGENTS.md` "동기화 규칙" (서버 컬럼은 확장만, 컬럼 제거는 다음 PR) 도 따른다. 시작 시 마이그레이션 적용·DB 풀은 `deploy-ops` 스킬.

## 마이그레이션 규칙 (반드시 지킬 것)

- `packages/database/migrations/` 의 파일은 **오직 `db:generate` (drizzle-kit) 로만 생성**한다. 마이그레이션 SQL 을 직접 작성하거나, 생성된 파일에 SQL 을 추가·수정하지 않는다 (`meta/` 스냅샷·journal 포함).
- 데이터 backfill / 정리 같은 데이터 변경은 마이그레이션에 넣지 않는다. 멱등 함수를 `packages/database/src/` 에 두고, dev 용 `packages/database/scripts/` 스크립트(`package.json` 의 `db:backfill:*`)와 운영용 서버 명령(`apps/server/src/cli/commands.ts` 의 `backfill:<name>`)에서 부른다 (예: `scrub-personal-info`). 운영 이미지에는 node_modules·tsx 가 없어 `db:backfill:*` 를 돌릴 수 없다 — 배포 후 `docker compose exec web node apps/server/dist/cli.js backfill:<name>` 로 실행.
- 생성 결과가 의도와 다르면 파일을 고치지 말고 `schema.ts` 를 고친 뒤, 아직 배포 전인 해당 마이그레이션(sql + snapshot + journal entry)을 지우고 다시 생성한다.
- **예외 (한 번)**: `0045_notification_ids_uuid.sql` 은 `drizzle-kit generate --custom` 으로 만든 뒤 SQL 을 손으로 썼다 (2026-12 사용자 결정). drizzle-kit 0.31 은 enum 이 아닌 칸의 타입 변경을 `USING` 없는 `SET DATA TYPE` 으로만 만들어 `text → uuid` 가 실패하기 때문이다. 다음 생성 마이그레이션(0046)이 같은 `SET DATA TYPE uuid` 를 다시 적지만 이미 uuid 라 아무것도 하지 않는다. 다른 변경에 이 방법을 쓰려면 먼저 사용자에게 묻는다.

## 칸 타입 규칙

같은 뜻의 칸은 표가 달라도 같은 타입으로 둔다. `apps/server/test/domain-contract/server-schema.test.ts` 의 "column type rules"·필드 대조가 막는다.

| 칸                                  | 타입 (drizzle)                                                  | 비고                                                                                                                                                               |
| ----------------------------------- | --------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 레코드 id·레코드를 가리키는 칸      | `uuid` (목록은 `uuid().array()`)                                | 알림 표의 `portfolioId`·`rebalancingId`·`mutedPortfolioIds` 포함                                                                                                   |
| 사용자 id·better-auth 표 id·운영 id | `text`                                                          | better-auth 가 만든다. `notice.id`·`app_bundle.id` 도 text                                                                                                         |
| 금액 (정의 `money`)                 | `bigint({ mode: "number" })`                                    | 그 행 통화의 최소 단위 정수. mode `bigint` 금지                                                                                                                    |
| 단가·수량·비중 (정의 `decimal`)     | `doublePrecision`                                               | JS number 를 그대로 보관한다 (`numeric` 으로 바꾸지 않는다 — 변환이 유효숫자 15자리로 자른다)                                                                      |
| 개수·순번                           | `integer` / 번호는 `bigint({ mode: "number" })`                 |                                                                                                                                                                    |
| 시각                                | `timestamp({ withTimezone: true, precision: 3, mode: "date" })` | `updatedAt` 은 `defaultNow()` + `$onUpdate` 로 DB `now()`                                                                                                          |
| KST 날짜                            | `date({ mode: "string" })`                                      |                                                                                                                                                                    |
| 상태·코드값                         | `text`                                                          | pg enum·CHECK 를 두지 않는다 (정의의 open enum — 값 추가가 확장). 레코드 표에는 drizzle `{ enum }` 사본을 두지 않고, TS 타입이 필요하면 도메인 상수로 `.$type<>()` |
| JSON                                | `jsonb`                                                         |                                                                                                                                                                    |

- **시세 표 예외**: `StockPrice` OHLC·`change`·`StockQuote.price` 는 시세 출처가 정수로 주는 단가라 `bigint` (mode number), `StockPrice.date` 는 KST 자정 `timestamptz` 다. 해외 종목을 설계할 때 다시 본다.

## 시드 갱신 규칙

종목 fixture·dev 시나리오 자체는 `dev-seed` 스킬.

- **시드 갱신 규칙 (반드시 지킨다)**: DB 표나 레코드 타입을 더하거나 바꾸면 시드도 같은 PR 에서 정한다.
  - `seed-plan.ts` 의 `SEED_PLAN` 에 `schema.ts` 의 **모든 표** 가 `scenarios` (어느 시나리오가 채우는지) · `stock-fixture` · `none` (시드하지 않는 이유) 중 하나로 있어야 한다. 동기화 레코드의 표(`RECORDS` 의 `table`)는 `scenarios` 여야 한다. 빠지면 `seed-plan.test.ts` (CI 단위 테스트) 가 실패한다.
  - `dev-scenarios.db.test.ts` (`test:db`) 가 모든 시나리오를 최신 마이그레이션 DB 에 시딩하고 앱이 읽는 길(동기화 pull → store compose, 약관·저장 방식·알림 설정 서버 함수)로 읽어 시나리오가 뜻한 상태인지, `scenarios` 표마다 행이 실제로 있는지 본다. 정의가 바뀌어 시나리오 값이 맞지 않으면 타입 검사나 이 테스트가 실패한다 — 시나리오를 고친다.
