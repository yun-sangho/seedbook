import { closeDb, snapshotAccounts } from "@seedbook/database";
import { logger } from "../logger.js";

// 기록 로직은 database 패키지(`src/crawler`)에 있다 — 서버 스케줄러와 같이 쓴다.
export { snapshotAccounts };

// CLI 직접 실행: tsx src/jobs/record-account-snapshots.ts [YYYY-MM-DD]
if (process.argv[1]?.includes("record-account-snapshots")) {
  const dateArg = process.argv[2];
  if (dateArg !== undefined && !/^\d{4}-\d{2}-\d{2}$/.test(dateArg)) {
    logger.error(`날짜는 YYYY-MM-DD 로: ${dateArg}`);
    process.exit(1);
  }

  snapshotAccounts(dateArg)
    .then((ok) => {
      process.exitCode = ok ? 0 : 1;
    })
    .finally(() => closeDb());
}
