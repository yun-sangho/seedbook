/**
 * 출시 전 데이터 구조 정리(스키마 v5) backfill — 계좌 종류·원금, 리밸런싱의 계좌, 할 일의 계좌·상태를 v5 열로
 * 옮긴다. 무엇을 어떻게 옮기는지는 `src/v5-backfill.ts`, 변환은 `@seedbook/domain/upgrade` (기기·백업과 같은 함수).
 * 멱등이라 여러 번 돌려도 된다. 앞뒤로 아직 옮기지 않은 줄 수를 찍는다 (뒤가 모두 0 이면 끝).
 *
 *   pnpm --filter @seedbook/database db:backfill:v5
 *   pnpm --filter @seedbook/database db:backfill:v5 --dry-run   # 남은 줄 수만 본다
 */

import { sortKeysAfter } from "@seedbook/domain";
import { upgradeRecords } from "@seedbook/domain/upgrade";
import { closeDb, db } from "../src/client";
import { backfillV5, v5BackfillRemaining } from "../src/v5-backfill";

async function main() {
  console.log("not moved yet (before):", await v5BackfillRemaining(db));
  if (!process.argv.includes("--dry-run")) {
    const summary = await backfillV5(db, (records) => upgradeRecords(records, 4, 5), sortKeysAfter);
    console.log("v5 backfilled:", summary);
    console.log("not moved yet (after):", await v5BackfillRemaining(db));
  }
  await closeDb();
  process.exit(0);
}

main().catch((err) => {
  console.error("backfill failed:", err);
  process.exit(1);
});
