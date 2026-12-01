# packages/database — DB 스키마·마이그레이션 (서버 전용)

스키마(`src/schema.ts`)·마이그레이션·DB 로직을 고칠 때의 규칙이다. 레포 전체 규칙은 루트 `AGENTS.md`. 레코드 표의 컬럼은 `packages/domain/AGENTS.md` "동기화 규칙" (서버 컬럼은 확장만, 컬럼 제거는 다음 PR) 도 따른다. 시작 시 마이그레이션 적용·DB 풀은 `deploy-ops` 스킬.

## 마이그레이션 규칙 (반드시 지킬 것)

- `packages/database/migrations/` 의 파일은 **오직 `db:generate` (drizzle-kit) 로만 생성**한다. 마이그레이션 SQL 을 직접 작성하거나, 생성된 파일에 SQL 을 추가·수정하지 않는다 (`meta/` 스냅샷·journal 포함).
- 데이터 backfill / 정리 같은 데이터 변경은 마이그레이션에 넣지 않는다. 멱등 함수를 `packages/database/src/` 에 두고, dev 용 `packages/database/scripts/` 스크립트(`package.json` 의 `db:backfill:*`)와 운영용 서버 명령(`apps/server/src/cli/commands.ts` 의 `backfill:<name>`)에서 부른다 (예: `scrub-personal-info`). 운영 이미지에는 node_modules·tsx 가 없어 `db:backfill:*` 를 돌릴 수 없다 — 배포 후 `docker compose exec web node apps/server/dist/cli.js backfill:<name>` 로 실행.
- 생성 결과가 의도와 다르면 파일을 고치지 말고 `schema.ts` 를 고친 뒤, 아직 배포 전인 해당 마이그레이션(sql + snapshot + journal entry)을 지우고 다시 생성한다.

## 시드 갱신 규칙

종목 fixture·dev 시나리오 자체는 `dev-seed` 스킬.

- **시드 갱신 규칙 (반드시 지킨다)**: DB 표나 레코드 타입을 더하거나 바꾸면 시드도 같은 PR 에서 정한다.
  - `seed-plan.ts` 의 `SEED_PLAN` 에 `schema.ts` 의 **모든 표** 가 `scenarios` (어느 시나리오가 채우는지) · `stock-fixture` · `none` (시드하지 않는 이유) 중 하나로 있어야 한다. 동기화 레코드의 표(`RECORDS` 의 `table`)는 `scenarios` 여야 한다. 빠지면 `seed-plan.test.ts` (CI 단위 테스트) 가 실패한다.
  - `dev-scenarios.db.test.ts` (`test:db`) 가 모든 시나리오를 최신 마이그레이션 DB 에 시딩하고 앱이 읽는 길(동기화 pull → store compose, 약관·저장 방식·알림 설정 서버 함수)로 읽어 시나리오가 뜻한 상태인지, `scenarios` 표마다 행이 실제로 있는지 본다. 정의가 바뀌어 시나리오 값이 맞지 않으면 타입 검사나 이 테스트가 실패한다 — 시나리오를 고친다.
