/**
 * 일회성 옮기기: 서버 이탈 시작일(`drift_notification_state`)을 포트폴리오 기록의 “기준 벗어남” 줄로
 * (`src/backfill-drift-lines.ts`). 멱등.
 *
 *   pnpm --filter @seedbook/database db:backfill:drift-lines [--dry-run]
 *   운영: docker compose exec web node apps/server/dist/cli.js backfill:drift-lines [--dry-run] (같은 함수, `apps/server/src/cli`)
 */

import { backfillDriftLines } from "../src/backfill-drift-lines";
import { db } from "../src/client";

async function main() {
  const result = await backfillDriftLines(db, { dryRun: process.argv.includes("--dry-run") });
  console.log("drift lines:", result);
  process.exit(0);
}

main().catch((err) => {
  console.error("drift lines backfill failed:", err);
  process.exit(1);
});
