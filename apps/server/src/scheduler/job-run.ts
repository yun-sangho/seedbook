import { type Database, schema } from "@seedbook/database";
import { and, eq, sql } from "drizzle-orm";

/**
 * 작업 하나를 시간대(`slot`) 하나에 한 번만 끝낸다 (`job_run`).
 *
 * - 잠금: 트랜잭션을 열어 `pg_try_advisory_xact_lock` 을 잡고 작업이 끝날 때까지 쥔다. 다른 서버(배포 때 잠깐
 *   둘 뜨는 경우)가 같은 시간대를 잡으려 하면 기다리지 않고 `locked` 로 넘긴다. 프로세스가 죽으면 연결이 끊겨
 *   잠금이 풀린다 — 남은 `running` 행은 다음 시작 때 다시 돈다.
 * - 기록: `running`·`done`·`failed` 는 잠금 트랜잭션 밖에서 바로 커밋한다 (도는 중에도 보이게). 잠금 트랜잭션은
 *   `done` 을 쓴 뒤에 끝나므로, 잠금을 다음에 잡는 쪽은 늘 `done` 을 본다.
 * - 작업은 공용 풀의 다른 연결로 DB 를 쓴다 — 풀이 연결 1개면 잠금이 그 연결을 쥐어 멈춘다 (서버 풀은 8·dev 5).
 *
 * `failed`·`running` 으로 남은 시간대는 다시 부르면 다시 돈다 (작업은 upsert 라 다시 돌려도 안전하다).
 */
export type JobRunOutcome = "done" | "failed" | "already-done" | "locked";

export interface JobSlot {
  job: string;
  /** KST `YYYY-MM-DD HH:MM` (`slotKey`). */
  slot: string;
}

const MAX_ERROR_LENGTH = 2_000;

export async function runOnce(
  db: Database,
  { job, slot }: JobSlot,
  run: () => Promise<void>,
  now: () => Date = () => new Date()
): Promise<JobRunOutcome> {
  return db.transaction(async (tx) => {
    const [lock] = await tx.execute<{ locked: boolean }>(
      sql`select pg_try_advisory_xact_lock(hashtextextended(${`job_run:${job}:${slot}`}, 0)) as locked`
    );
    if (!lock?.locked) return "locked";

    const [existing] = await tx
      .select({ status: schema.jobRun.status })
      .from(schema.jobRun)
      .where(and(eq(schema.jobRun.job, job), eq(schema.jobRun.slot, slot)));
    if (existing?.status === "done") return "already-done";

    const startedAt = now();
    await db
      .insert(schema.jobRun)
      .values({ job, slot, status: "running", attempts: 1, startedAt })
      .onConflictDoUpdate({
        target: [schema.jobRun.job, schema.jobRun.slot],
        set: {
          status: "running",
          attempts: sql`${schema.jobRun.attempts} + 1`,
          startedAt,
          finishedAt: null,
          error: null,
        },
      });

    let error: string | null = null;
    try {
      await run();
    } catch (e) {
      error = String(e).slice(0, MAX_ERROR_LENGTH);
    }

    await db
      .update(schema.jobRun)
      .set({ status: error === null ? "done" : "failed", finishedAt: now(), error })
      .where(and(eq(schema.jobRun.job, job), eq(schema.jobRun.slot, slot)));
    return error === null ? "done" : "failed";
  });
}
