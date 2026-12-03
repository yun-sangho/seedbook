import {
  recordDailyValueRecords,
  sendNotifications,
  syncStockList,
  syncStockPrices,
} from "@seedbook/database";
import type { JobTime } from "./slots";

/**
 * 스케줄러가 도는 작업. `at` 은 KST `HH:MM`, `days` 는 도는 날 (기본 평일). `run` 은 시간대의 KST 날짜(`slotDate`)를
 * 받는다 — 다시 돌기·이어 돌리기가 자정을 넘겨도 그 시간대의 날로 기록한다.
 */
export interface ScheduledJob extends JobTime {
  name: string;
  run: (date: string) => Promise<void>;
}

/** 장 시작 전 — 종목 목록만. */
export async function runStockList(): Promise<void> {
  await syncStockList();
}

/**
 * 장 마감 뒤 — 종목 목록 → 일봉 시세 → 알림 (stock-crawler 오후 작업과 같은 순서). 알림은 그 날 시세로 판단하므로
 * 시세 수집이 실패하면 보내지 않는다. 알림이 실패하면 던져 `failed` 로 남긴다 — 다시 돌면 처음부터 돈다 (모두
 * upsert, 같은 알림은 한 번만 보낸다). 계좌·포트폴리오 기록의 매일 자동 반영은 밤 작업(`runValueRecords`)이 한다.
 */
export async function runDailyClose(): Promise<void> {
  await syncStockList();
  await syncStockPrices();
  if (!(await sendNotifications())) {
    throw new Error("sending notifications failed");
  }
}

/**
 * 하루 끝(23:59) — 계좌·포트폴리오 기록의 매일 자동 반영. 그 시점 시세(그날까지의 마지막 종가)로 cloud 사용자의 계좌·
 * 포트폴리오마다 그날 한 줄 (주말·휴일도, 값이 같아도). 같은 날 다시 돌면 같은 줄을 고쳐 쓴다 — 실패하면 던져 다시 돈다.
 */
export async function runValueRecords(date: string): Promise<void> {
  if (!(await recordDailyValueRecords(date))) throw new Error("value records failed");
}

export const DEFAULT_JOBS: readonly ScheduledJob[] = [
  { name: "stock-list", at: "06:00", run: runStockList },
  { name: "daily-close", at: "16:30", run: runDailyClose },
  { name: "value-records", at: "23:59", days: "daily", run: runValueRecords },
];
