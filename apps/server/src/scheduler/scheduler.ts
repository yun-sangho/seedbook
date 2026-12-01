import type { Database } from "@seedbook/database";
import { crawlerLogger as logger } from "@seedbook/database";
import * as cron from "node-cron";
import { runOnce } from "./job-run";
import { DEFAULT_JOBS, type ScheduledJob } from "./jobs";
import { dueToday, isClock, SCHEDULER_TIMEZONE, slotKey, weekdayCron } from "./slots";

/**
 * 서버 스케줄러 — 종목 목록(06:00)·장 마감 작업(16:30, `jobs.ts`)을 평일 KST 에 돌린다.
 *
 * - 시간대마다 한 번만 (`runOnce`, `job_run`). 여러 서버가 떠 있어도 한쪽만 돈다.
 * - 시작할 때 오늘 이미 지난 시간대 중 끝나지 않은 것을 이어 돌린다 (배포 재시작으로 끊긴 수집).
 * - 이 프로세스 안에서는 작업을 하나씩 차례로 돌린다.
 * - `stop` 은 새 작업을 받지 않고 도는 작업을 `waitMs` 까지 기다린다. 못 끝낸 작업은 다음 시작 때 다시 돈다.
 *
 * `SCHEDULER=on` 일 때만 켠다 (`startSchedulerFromEnv`) — 기본은 꺼짐. 운영 compose(`docker-compose.yml`)가 켠다.
 * dev 는 꺼 두고 손으로 돌린다 (`pnpm job <작업>` — `cli/commands.ts`). 예전 stock-crawler 컨테이너가 하던 일이다.
 */

export const SHUTDOWN_WAIT_MS = 30_000;

export interface SchedulerHandle {
  /** 줄 선 작업이 모두 끝날 때 (테스트). */
  idle(): Promise<void>;
  /** 새 작업을 멈추고 도는 작업을 기다린다. 제때 끝났으면 true. */
  stop(waitMs?: number): Promise<boolean>;
}

type Schedule = (
  expression: string,
  task: () => void,
  options: { timezone: string; name: string }
) => { stop(): void | Promise<void> };

export interface SchedulerOptions {
  db: Database;
  jobs?: readonly ScheduledJob[];
  now?: () => Date;
  /** node-cron `schedule` (테스트에서 바꾼다). */
  schedule?: Schedule;
}

export function startScheduler({
  db,
  jobs = DEFAULT_JOBS,
  now = () => new Date(),
  schedule = cron.schedule,
}: SchedulerOptions): SchedulerHandle {
  let queue: Promise<void> = Promise.resolve();
  let stopping = false;

  function enqueue(job: ScheduledJob, slot: string): void {
    queue = queue.then(async () => {
      if (stopping) return;
      const started = Date.now();
      try {
        const outcome = await runOnce(db, { job: job.name, slot }, job.run, now);
        const meta = { outcome, seconds: ((Date.now() - started) / 1000).toFixed(1) };
        if (outcome === "failed") logger.error(`job failed: ${job.name} ${slot}`, meta);
        else logger.info(`job ${job.name} ${slot}: ${outcome}`, meta);
      } catch (e) {
        // job_run 을 읽고 쓰지 못했다 (DB 연결 등). 다음 시작 때 다시 돈다.
        logger.error(`job_run read/write failed: ${job.name} ${slot}`, { error: String(e) });
      }
    });
  }

  const tasks = jobs.map((job) =>
    schedule(weekdayCron(job.at), () => enqueue(job, slotKey(now(), job.at)), {
      timezone: SCHEDULER_TIMEZONE,
      name: job.name,
    })
  );

  const startedAt = now();
  const catchUp = dueToday(jobs, startedAt);
  for (const job of catchUp) enqueue(job, slotKey(startedAt, job.at));

  logger.info("scheduler started", {
    timezone: SCHEDULER_TIMEZONE,
    jobs: jobs.map((job) => `${job.name}@${job.at}`),
    catchUp: catchUp.map((job) => job.name),
  });

  return {
    idle: () => queue,
    async stop(waitMs = SHUTDOWN_WAIT_MS) {
      stopping = true;
      await Promise.all(tasks.map((task) => task.stop()));
      let timer: ReturnType<typeof setTimeout> | undefined;
      const timedOut = new Promise<false>((resolve) => {
        timer = setTimeout(() => resolve(false), waitMs);
      });
      const finished = await Promise.race([queue.then(() => true as const), timedOut]);
      clearTimeout(timer);
      if (!finished) logger.warn(`job still running after ${waitMs}ms — stopping without it`);
      return finished;
    },
  };
}

/**
 * 작업 시각을 환경변수로 바꾼다 — `SCHEDULER_<작업 이름 대문자>_AT=HH:MM` (예: `SCHEDULER_DAILY_CLOSE_AT=10:05`).
 * dev 에서 시간대를 앞당겨 확인할 때 쓴다. 형식이 틀리면 기본 시각을 쓴다.
 */
export function jobsFromEnv(
  env: Record<string, string | undefined>,
  jobs: readonly ScheduledJob[] = DEFAULT_JOBS
): ScheduledJob[] {
  return jobs.map((job) => {
    const key = `SCHEDULER_${job.name.toUpperCase().replaceAll("-", "_")}_AT`;
    const at = env[key];
    if (at === undefined || at === "") return job;
    if (!isClock(at)) {
      logger.warn(`${key} must be HH:MM — using the default ${job.at}`, { value: at });
      return job;
    }
    return { ...job, at };
  });
}

/** `SCHEDULER=on` 일 때만 스케줄러를 켠다. 꺼져 있으면 그렇다고 로그를 남기고 null. */
export function startSchedulerFromEnv(
  db: Database,
  env: Record<string, string | undefined> = process.env
): SchedulerHandle | null {
  if (env.SCHEDULER !== "on") {
    logger.info("scheduler off (turns on only with SCHEDULER=on)");
    return null;
  }
  return startScheduler({ db, jobs: jobsFromEnv(env) });
}
