import * as cron from "node-cron";
import { snapshotAccounts } from "./jobs/record-account-snapshots.js";
import { sendNotifications } from "./jobs/send-notifications.js";
import { syncStockList } from "./jobs/sync-stock-list.js";
import { syncStockPrices } from "./jobs/sync-stock-prices.js";
import { logger } from "./logger.js";

const TIMEZONE = "Asia/Seoul";

// 하루 2회 실행 스케줄
// 1) 06:00 KST — 종목 목록 동기화 (장 시작 전)
// 2) 16:30 KST — 종목 목록 + 일봉 시세 수집 (장 마감 후), 이어서 계좌별 평가 기록과 알림 (목표 도달·비중 이탈·리밸런싱)
const SCHEDULE_MORNING = process.env.CRON_MORNING ?? "0 6 * * 1-5";
const SCHEDULE_AFTERNOON = process.env.CRON_AFTERNOON ?? "30 16 * * 1-5";

let isRunning = false;

/** 현재 스케줄러가 실행 중인 job 이 있는지. graceful shutdown 이 in-flight job 을
 *  기다릴 때 사용한다. */
export function isJobRunning(): boolean {
  return isRunning;
}

/** 작업 실행 래퍼. isRunning 락으로 동시 실행을 방지하고 에러를 로그한다.
 *  스케줄러 cron 경로 뿐 아니라 index.ts 의 RUN_NOW 초기 실행도 이 래퍼를
 *  통과시켜서 graceful shutdown 이 in-flight 상태를 관찰할 수 있게 한다. */
export async function runJob(name: string, fn: () => Promise<void>) {
  if (isRunning) {
    logger.warn(`이전 작업이 실행 중이므로 ${name} 건너뜀`);
    return;
  }

  isRunning = true;
  const start = Date.now();

  try {
    await fn();
    logger.info(`${name} 완료 (${((Date.now() - start) / 1000).toFixed(1)}s)`);
  } catch (e) {
    logger.error(`${name} 실패`, { error: String(e) });
  } finally {
    isRunning = false;
  }
}

export function startScheduler() {
  logger.info("크론 스케줄러 시작", {
    morning: SCHEDULE_MORNING,
    afternoon: SCHEDULE_AFTERNOON,
    timezone: TIMEZONE,
  });

  // 오전: 종목 목록만 동기화
  cron.schedule(
    SCHEDULE_MORNING,
    () => {
      void runJob("오전 종목 동기화", syncStockList);
    },
    { timezone: TIMEZONE }
  );

  // 오후: 종목 목록 + 시세 수집, 시세가 들어오면 계좌별 평가 기록.
  // 기록은 실패해도 로그만 남긴다 (snapshotAccounts 가 던지지 않음).
  cron.schedule(
    SCHEDULE_AFTERNOON,
    () => {
      void runJob("오후 전체 크롤링", async () => {
        await syncStockList();
        await syncStockPrices();
        const recorded = await snapshotAccounts();
        // 알림은 그 날 시세로 판단한다 — 기록이 실패한 날(시세 문제일 수 있다)은 보내지 않는다.
        if (recorded) await sendNotifications();
      });
    },
    { timezone: TIMEZONE }
  );

  logger.info("스케줄 등록 완료. 대기 중...");
}
