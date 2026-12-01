import { closeDb, crawlerLogger as logger } from "@seedbook/database";
import { type SchedulerHandle, SHUTDOWN_WAIT_MS } from "./scheduler";

/**
 * 스케줄러만 도는 프로세스(`scripts/scheduler.ts`)의 종료: SIGTERM·SIGINT 를 받으면 새 작업을 멈추고 도는 작업을
 * 30초까지 기다린 뒤 DB 연결을 닫는다. 못 끝낸 작업은 다음 시작 때 다시 돈다 (`job_run`).
 *
 * Next(apps/web) 위에서는 Next 가 SIGTERM 에 바로 끝내 기다리지 못한다 — Hono 단독 서버로 옮길 때 이 함수를 쓴다.
 */
export function waitForShutdown(handle: SchedulerHandle): Promise<void> {
  return new Promise((resolve) => {
    let shuttingDown = false;
    const onSignal = (signal: string) => {
      if (shuttingDown) return;
      shuttingDown = true;
      logger.info(`${signal} received, stopping the scheduler`);
      void handle
        .stop(SHUTDOWN_WAIT_MS)
        .then(() => closeDb())
        .catch((e) => logger.warn("error while shutting down", { error: String(e) }))
        .finally(resolve);
    };
    process.once("SIGTERM", () => onSignal("SIGTERM"));
    process.once("SIGINT", () => onSignal("SIGINT"));
  });
}
