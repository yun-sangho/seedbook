import { type Database, db as defaultDb, schema } from "@seedbook/database";
import { kstDateString } from "@seedbook/domain/kst";
import { withDbTimeout } from "@server/db-timeout";
import { OVERDUE_AFTER_MS } from "@server/scheduler/job-alerts";
import { DEFAULT_JOBS } from "@server/scheduler/jobs";
import { jobsFromEnv } from "@server/scheduler/scheduler";
import { isKstWeekday } from "@server/scheduler/slots";
import { and, eq, max } from "drizzle-orm";

/**
 * 업타임 감시용 상태 (`/api/health/deep`). 배포 확인은 프로세스만 보는 `/api/health` 를 그대로 쓴다.
 *
 * - DB 에 쿼리 하나가 답하는지 (마지막 `daily-close` 완료 시각을 읽는 것이 곧 DB 확인이다).
 * - 마지막 `daily-close` 가 끝난 시각·나이, 그리고 있어야 할 회차보다 오래됐는지(`stale`). 평일마다 돌고(휴장일도
 *   시세 없이 끝난다) 실패하면 같은 날 다시 도니, 시각 + `DAILY_CLOSE_GRACE_MS` 가 지난 가장 최근 평일 회차는 끝나 있어야 한다.
 *
 * DB 가 답하지 않거나 `stale` 이면 503 — 감시 도구는 상태 코드만 봐도 된다. 오류 문구·사용자 정보는 내보내지 않는다.
 */

/** 장 마감 작업이 다시 돌기(최대 ~1시간)까지 끝내는 데 넉넉한 시간 — 슬랙 알림(`job-alerts.ts`)과 같은 기준. */
export const DAILY_CLOSE_GRACE_MS = OVERDUE_AFTER_MS;
const DAILY_CLOSE_JOB = "daily-close";
const DAY_MS = 24 * 60 * 60 * 1000;

export interface DeepHealthBody {
  ok: boolean;
  version: string;
  db: "ok" | "down";
  dailyClose: {
    /** ISO. 한 번도 끝난 적 없거나 DB 를 못 읽으면 null. */
    lastDoneAt: string | null;
    ageSeconds: number | null;
    /** DB 를 못 읽으면 null. */
    stale: boolean | null;
  };
}

/** 그 작업이 `done` 으로 끝난 가장 늦은 시각. */
export async function lastJobDoneAt(db: Database, job: string): Promise<Date | null> {
  const [row] = await db
    .select({ at: max(schema.jobRun.finishedAt) })
    .from(schema.jobRun)
    .where(and(eq(schema.jobRun.job, job), eq(schema.jobRun.status, "done")));
  return row?.at ?? null;
}

/** 지금 끝나 있어야 할 가장 최근 회차의 시각 — `at`(KST) + `graceMs` 가 지난 가장 최근 평일. */
export function expectedDailyCloseSince(now: Date, at: string, graceMs: number): Date {
  for (let daysBack = 0; ; daysBack++) {
    const day = new Date(now.getTime() - daysBack * DAY_MS);
    const runAt = new Date(`${kstDateString(day)}T${at}:00+09:00`);
    if (isKstWeekday(runAt) && runAt.getTime() + graceMs <= now.getTime()) return runAt;
  }
}

function dailyCloseAt(env: Record<string, string | undefined>): string {
  const job = jobsFromEnv(env, DEFAULT_JOBS).find(
    (candidate) => candidate.name === DAILY_CLOSE_JOB
  );
  if (!job) throw new Error(`${DAILY_CLOSE_JOB} is not a scheduled job`);
  return job.at;
}

export interface DeepHealthDeps {
  now?: () => Date;
  version: string;
  loadLastDailyCloseDoneAt?: () => Promise<Date | null>;
  env?: Record<string, string | undefined>;
}

export async function checkDeepHealth({
  now = () => new Date(),
  version,
  loadLastDailyCloseDoneAt = () => withDbTimeout(() => lastJobDoneAt(defaultDb, DAILY_CLOSE_JOB)),
  env = process.env,
}: DeepHealthDeps): Promise<{ status: 200 | 503; body: DeepHealthBody }> {
  let lastDoneAt: Date | null;
  try {
    lastDoneAt = await loadLastDailyCloseDoneAt();
  } catch {
    return {
      status: 503,
      body: {
        ok: false,
        version,
        db: "down",
        dailyClose: { lastDoneAt: null, ageSeconds: null, stale: null },
      },
    };
  }

  const at = now();
  const expected = expectedDailyCloseSince(at, dailyCloseAt(env), DAILY_CLOSE_GRACE_MS);
  const stale = lastDoneAt === null || lastDoneAt.getTime() < expected.getTime();
  return {
    status: stale ? 503 : 200,
    body: {
      ok: !stale,
      version,
      db: "ok",
      dailyClose: {
        lastDoneAt: lastDoneAt?.toISOString() ?? null,
        ageSeconds:
          lastDoneAt === null ? null : Math.round((at.getTime() - lastDoneAt.getTime()) / 1000),
        stale,
      },
    },
  };
}

/**
 * deep 결과를 다시 쓰는 시간. 감시 도구는 30초~1분마다 부르니 그 사이 여러 번 와도 DB 는 한 번만 본다.
 * 배포 확인은 `/api/health`(메모이즈 없음)를 보니 버전 확인이 늦어지지 않는다.
 */
export const DEEP_HEALTH_TTL_MS = 15_000;

export type DeepHealthResult = Awaited<ReturnType<typeof checkDeepHealth>>;

/**
 * `check` 결과를 `ttlMs` 동안 다시 쓴다. 확인 중에 온 요청은 같은 확인을 기다린다 (동시에 여러 번 DB 를 보지 않게).
 * 실패(503)도 같은 시간 동안 다시 쓴다 — 감시 도구에는 그만큼 늦게 보일 뿐이다.
 */
export function memoizeDeepHealth(
  check: () => Promise<DeepHealthResult>,
  { ttlMs = DEEP_HEALTH_TTL_MS, now = Date.now }: { ttlMs?: number; now?: () => number } = {}
): () => Promise<DeepHealthResult> {
  let cached: { result: Promise<DeepHealthResult>; at: number } | null = null;
  return () => {
    const at = now();
    if (cached && at - cached.at < ttlMs) return cached.result;
    const result = check();
    cached = { result, at };
    // checkDeepHealth 는 던지지 않지만, 던지면 다음 요청이 다시 확인하게 비운다.
    result.catch(() => {
      if (cached?.result === result) cached = null;
    });
    return result;
  };
}
