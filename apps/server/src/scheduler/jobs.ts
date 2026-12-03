import {
  sendNotifications,
  snapshotAccounts,
  snapshotPortfolios,
  syncStockList,
  syncStockPrices,
} from "@seedbook/database";

/** 스케줄러가 도는 작업. `at` 은 KST `HH:MM`, 평일에만 돈다. */
export interface ScheduledJob {
  name: string;
  at: string;
  run: () => Promise<void>;
}

/** 장 시작 전 — 종목 목록만. */
export async function runStockList(): Promise<void> {
  await syncStockList();
}

/**
 * 장 마감 뒤 — 종목 목록 → 일봉 시세 → 계좌 일별 기록 → 포트폴리오 일별 기록 → 알림 (stock-crawler 오후 작업과 같은
 * 순서). 알림은 그 날 시세로 판단하므로 계좌 기록이 실패한 날은 보내지 않는다. 포트폴리오 기록은 알림에 쓰지 않으니
 * 실패해도 알림은 보내고 끝에 던진다. 기록·알림이 실패하면 던져 `failed` 로 남긴다 — 서버가 다시
 * 뜰 때 처음부터 다시 돈다 (모두 upsert, 같은 알림은 한 번만 보낸다).
 */
export async function runDailyClose(): Promise<void> {
  await syncStockList();
  await syncStockPrices();
  if (!(await snapshotAccounts())) {
    throw new Error("account snapshots failed — notifications not sent");
  }
  const portfoliosRecorded = await snapshotPortfolios();
  if (!(await sendNotifications())) {
    throw new Error("sending notifications failed");
  }
  if (!portfoliosRecorded) throw new Error("portfolio snapshots failed");
}

export const DEFAULT_JOBS: readonly ScheduledJob[] = [
  { name: "stock-list", at: "06:00", run: runStockList },
  { name: "daily-close", at: "16:30", run: runDailyClose },
];
