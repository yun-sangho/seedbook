/**
 * 목표 재설계(스키마 v4) backfill — 포트폴리오 식물 열·수확 기록을 목표·소원 표로 옮긴다. 무엇을 어떻게
 * 옮기는지는 `src/goals-backfill.ts`, 변환은 `@seedbook/domain/upgrade` (기기·백업과 같은 함수). 멱등이라 여러 번
 * 돌려도 된다.
 *
 *   pnpm --filter @seedbook/database db:backfill:goals
 */

import { sortKeysAfter } from "@seedbook/domain";
import { upgradeRecords } from "@seedbook/domain/upgrade";
import { closeDb, db } from "../src/client";
import { backfillGoals } from "../src/goals-backfill";

async function main() {
  const summary = await backfillGoals(
    db,
    (records) => upgradeRecords(records, 3, 4),
    sortKeysAfter
  );
  console.log("goals backfilled:", summary);
  await closeDb();
  process.exit(0);
}

main().catch((err) => {
  console.error("backfill failed:", err);
  process.exit(1);
});
