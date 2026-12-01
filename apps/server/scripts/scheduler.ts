// 서버 스케줄러만 띄운다 (SCHEDULER=on 일 때만 켜진다):
//   SCHEDULER=on pnpm --filter @seedbook/server scheduler
// 시각을 앞당겨 확인: SCHEDULER_DAILY_CLOSE_AT=10:05 (KST HH:MM). 슬롯 DB 를 쓴다 (`scripts/worktree.mjs env`).
import { db } from "@seedbook/database";
import { startSchedulerFromEnv } from "@server/scheduler/scheduler";
import { waitForShutdown } from "@server/scheduler/shutdown";

const handle = startSchedulerFromEnv(db);
if (handle) await waitForShutdown(handle);
process.exit(0);
