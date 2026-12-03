import type { Database } from "@seedbook/database";
import { crawlerLogger as logger } from "@seedbook/database";
import * as cron from "node-cron";
import { createJobAlerts, type JobAlerts, slackSenderFromEnv } from "./job-alerts";
import { runOnce } from "./job-run";
import { DEFAULT_JOBS, type ScheduledJob } from "./jobs";
import { dueSlots, isClock, jobCron, SCHEDULER_TIMEZONE, slotDate, slotKey } from "./slots";

/**
 * 서버 스케줄러 — 종목 목록(06:00)·장 마감 작업(16:30)을 평일 KST 에, 계좌·포트폴리오 일별 기록(23:59)을 매일 KST 에
 * 돌린다 (`jobs.ts`).
 *
 * - 시간대마다 한 번만 (`runOnce`, `job_run`). 여러 서버가 떠 있어도 한쪽만 돈다.
 * - 시작할 때 오늘 이미 지난 시간대 중 끝나지 않은 것을 이어 돌린다 (배포 재시작으로 끊긴 수집). 매일 작업은 어제
 *   시간대도 본다 — 23:59 를 놓치면 다음 날 이어 돈다 (`dueSlots`). 작업은 시간대의 날(`slotDate`)을 받는다.
 * - 이 프로세스 안에서는 작업을 하나씩 차례로 돌린다.
 * - 실패한 시간대는 같은 날 `retryDelaysMs` 간격으로 다시 돈다 (기다리는 동안 다른 작업은 막지 않는다). 다 실패하면
 *   그 날은 포기하고 `failed` 로 남긴다 — 서버가 다시 뜨면 그 날 안에서는 이어 돈다.
 * - 실패가 확정되면(다시 돌기까지 다 실패, 또는 작업 시각 + 3시간이 지나도 `done` 아님 — 10분마다 본다) 슬랙으로 한 번
 *   알리고, 다시 `done` 이 되면 회복을 알린다 (`job-alerts.ts`, `SLACK_ALERT_WEBHOOK_URL`).
 * - `stop` 은 새 작업을 받지 않고 도는 작업을 `waitMs` 까지 기다린다. 못 끝낸 작업은 다음 시작 때 다시 돈다.
 *
 * `SCHEDULER=on` 일 때만 켠다 (`startSchedulerFromEnv`) — 기본은 꺼짐. 운영 compose(`docker-compose.yml`)가 켠다.
 * dev 는 꺼 두고 손으로 돌린다 (`pnpm job <작업>` — `cli/commands.ts`). 예전 stock-crawler 컨테이너가 하던 일이다.
 */

export const SHUTDOWN_WAIT_MS = 30_000;

/**
 * 실패한 시간대를 다시 돌리기 전 기다리는 시간 — 3번, 5·15·40분. 네이버가 잠깐 흔들린 것은 5분 뒤에, 길게 멈춘 것은
 * 한 시간 안에 다시 본다. 장 마감 작업(16:30)이 매번 끝까지 실패해도 마지막 시도가 18시 전후에 시작해 그 날 안에 끝난다
 * (시세 수집은 연속 실패·기한으로 몇 분 안에 멈춘다).
 */
/** 늦은 시간대(`checkOverdue`)를 보는 주기 — 10분마다 (매일 작업이 있어 주말에도). */
export const OVERDUE_CHECK_CRON = "*/10 * * * *";

export const RETRY_DELAYS_MS: readonly number[] = [5 * 60_000, 15 * 60_000, 40 * 60_000];

export interface SchedulerHandle {
  /** 줄 선 작업과 기다리는 다시 돌기가 모두 끝날 때 (테스트). */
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
  /** 실패한 시간대를 다시 돌리기 전 기다리는 시간들 (길이 = 다시 도는 횟수). */
  retryDelaysMs?: readonly number[];
  /** 실패·늦음·회복 알림. 없으면 알리지 않는다. */
  alerts?: JobAlerts | null;
}

interface PendingRetry {
  timer: ReturnType<typeof setTimeout>;
  /** 다시 돌기를 줄에 세웠거나 `stop` 으로 버렸을 때. */
  settled: Promise<void>;
  settle: () => void;
}

export function startScheduler({
  db,
  jobs = DEFAULT_JOBS,
  now = () => new Date(),
  schedule = cron.schedule,
  retryDelaysMs = RETRY_DELAYS_MS,
  alerts = null,
}: SchedulerOptions): SchedulerHandle {
  let queue: Promise<void> = Promise.resolve();
  let stopping = false;
  const retries = new Set<PendingRetry>();

  function enqueue(job: ScheduledJob, slot: string, retry = 0): void {
    queue = queue.then(async () => {
      if (stopping) return;
      const started = Date.now();
      let failed = false;
      try {
        const outcome = await runOnce(
          db,
          { job: job.name, slot },
          () => job.run(slotDate(slot)),
          now
        );
        const meta = { outcome, seconds: ((Date.now() - started) / 1000).toFixed(1) };
        failed = outcome === "failed";
        if (failed) logger.error(`job failed: ${job.name} ${slot}`, meta);
        else logger.info(`job ${job.name} ${slot}: ${outcome}`, meta);
        if (outcome === "done") await alerts?.succeeded(job.name, slot);
      } catch (e) {
        // job_run 을 읽고 쓰지 못했다 (DB 연결 등).
        failed = true;
        logger.error(`job_run read/write failed: ${job.name} ${slot}`, { error: String(e) });
      }
      if (failed) await retryLater(job, slot, retry);
    });
  }

  function checkOverdue(): void {
    if (!alerts) return;
    queue = queue.then(async () => {
      if (stopping) return;
      await alerts.checkOverdue(jobs, now());
    });
  }

  async function retryLater(job: ScheduledJob, slot: string, retry: number): Promise<void> {
    if (stopping) return;
    const delay = retryDelaysMs[retry];
    if (delay === undefined) {
      logger.error(`job gave up for today after ${retry} retries: ${job.name} ${slot}`);
      await alerts?.failed(job.name, slot);
      return;
    }
    logger.warn(
      `job ${job.name} ${slot}: retry ${retry + 1}/${retryDelaysMs.length} in ${delay}ms`
    );
    let settle!: () => void;
    const settled = new Promise<void>((resolve) => {
      settle = resolve;
    });
    const pending: PendingRetry = {
      settled,
      settle,
      timer: setTimeout(() => {
        retries.delete(pending);
        enqueue(job, slot, retry + 1);
        settle();
      }, delay),
    };
    // 기다리는 다시 돌기 때문에 프로세스가 끝나지 못하는 일이 없게 한다.
    pending.timer.unref?.();
    retries.add(pending);
  }

  /** 줄 선 작업과 기다리는 다시 돌기가 모두 끝날 때까지. */
  async function idle(): Promise<void> {
    for (;;) {
      const current = queue;
      await current;
      if (retries.size === 0 && current === queue) return;
      if (retries.size > 0) await Promise.race([...retries].map((retry) => retry.settled));
    }
  }

  const tasks = jobs.map((job) =>
    schedule(jobCron(job), () => enqueue(job, slotKey(now(), job.at)), {
      timezone: SCHEDULER_TIMEZONE,
      name: job.name,
    })
  );

  if (alerts) {
    tasks.push(
      schedule(OVERDUE_CHECK_CRON, checkOverdue, {
        timezone: SCHEDULER_TIMEZONE,
        name: "overdue-check",
      })
    );
  }

  const startedAt = now();
  const catchUp = dueSlots(jobs, startedAt);
  for (const { job, slot } of catchUp) enqueue(job, slot);
  // 이어 돌린 뒤에 본다 — 꺼져 있던 동안 놓친 시간대를 이어 돌려 끝냈으면 알리지 않는다.
  checkOverdue();

  logger.info("scheduler started", {
    timezone: SCHEDULER_TIMEZONE,
    jobs: jobs.map((job) => `${job.name}@${job.at}`),
    catchUp: catchUp.map(({ job, slot }) => `${job.name} ${slot}`),
  });

  return {
    idle,
    async stop(waitMs = SHUTDOWN_WAIT_MS) {
      stopping = true;
      for (const retry of retries) {
        clearTimeout(retry.timer);
        retry.settle();
      }
      retries.clear();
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
  const send = slackSenderFromEnv(env);
  if (send === null) logger.info("job alerts: SLACK_ALERT_WEBHOOK_URL unset — logging only");
  return startScheduler({ db, jobs: jobsFromEnv(env), alerts: createJobAlerts({ db, send }) });
}
