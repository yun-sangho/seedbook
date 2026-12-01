import { randomUUID } from "node:crypto";
import { schema } from "@seedbook/database";
import { openTestDb } from "@test/db/test-db";
import { and, eq, like } from "drizzle-orm";
import { afterAll, describe, expect, it } from "vitest";
import { runOnce } from "./job-run";
import { startScheduler } from "./scheduler";

// job_run 은 사용자와 잇지 않은 공용 표라 이 파일만 쓰는 작업 이름으로 넣고 끝에 지운다.
const PREFIX = `test-${randomUUID().slice(0, 8)}`;
const server = openTestDb();
// 다른 서버 — 연결 풀을 따로 둔다 (배포 때 잠깐 둘 뜨는 경우).
const otherServer = openTestDb();
const { db } = server;

afterAll(async () => {
  await db.delete(schema.jobRun).where(like(schema.jobRun.job, `${PREFIX}%`));
  await server.close();
  await otherServer.close();
});

let jobCounter = 0;
function newJob(): string {
  jobCounter += 1;
  return `${PREFIX}-${jobCounter}`;
}

async function readRun(job: string, slot: string) {
  const [row] = await db
    .select()
    .from(schema.jobRun)
    .where(and(eq(schema.jobRun.job, job), eq(schema.jobRun.slot, slot)));
  return row;
}

function deferred() {
  let resolve!: () => void;
  const promise = new Promise<void>((r) => {
    resolve = r;
  });
  return { promise, resolve };
}

const SLOT = "2026-12-01 16:30";

describe("runOnce", () => {
  it("runs a slot once and records it done", async () => {
    const job = newJob();
    let runs = 0;
    const run = async () => {
      runs += 1;
    };

    expect(await runOnce(db, { job, slot: SLOT }, run)).toBe("done");
    expect(await runOnce(db, { job, slot: SLOT }, run)).toBe("already-done");

    expect(runs).toBe(1);
    expect(await readRun(job, SLOT)).toMatchObject({ status: "done", attempts: 1, error: null });
  });

  it("treats each slot of the same job separately", async () => {
    const job = newJob();
    let runs = 0;
    const run = async () => {
      runs += 1;
    };
    await runOnce(db, { job, slot: "2026-12-01 16:30" }, run);
    await runOnce(db, { job, slot: "2026-12-02 16:30" }, run);
    expect(runs).toBe(2);
  });

  it("records a failure and runs the slot again next time", async () => {
    const job = newJob();
    const failing = async () => {
      throw new Error("naver down");
    };
    expect(await runOnce(db, { job, slot: SLOT }, failing)).toBe("failed");
    expect(await readRun(job, SLOT)).toMatchObject({
      status: "failed",
      error: "Error: naver down",
    });

    expect(await runOnce(db, { job, slot: SLOT }, async () => {})).toBe("done");
    expect(await readRun(job, SLOT)).toMatchObject({ status: "done", attempts: 2, error: null });
  });

  it("runs again a slot left running by a server that died mid-job", async () => {
    const job = newJob();
    await db
      .insert(schema.jobRun)
      .values({ job, slot: SLOT, status: "running", startedAt: new Date("2026-12-01T07:30:00Z") });

    let runs = 0;
    expect(
      await runOnce(db, { job, slot: SLOT }, async () => {
        runs += 1;
      })
    ).toBe("done");
    expect(runs).toBe(1);
    expect(await readRun(job, SLOT)).toMatchObject({ status: "done", attempts: 2 });
  });

  it("shows the slot as running while the job runs", async () => {
    const job = newJob();
    const gate = deferred();
    const started = deferred();
    const running = runOnce(db, { job, slot: SLOT }, async () => {
      started.resolve();
      await gate.promise;
    });
    await started.promise;
    expect(await readRun(job, SLOT)).toMatchObject({ status: "running", finishedAt: null });
    gate.resolve();
    expect(await running).toBe("done");
  });

  it("lets only one of two servers run the same slot at the same time", async () => {
    const job = newJob();
    const gate = deferred();
    const started = deferred();
    let runs = 0;
    const run = async () => {
      runs += 1;
      started.resolve();
      await gate.promise;
    };

    const first = runOnce(db, { job, slot: SLOT }, run);
    await started.promise;
    // 첫 서버가 잠금을 쥔 동안 — 기다리지 않고 넘긴다.
    expect(await runOnce(otherServer.db, { job, slot: SLOT }, run)).toBe("locked");
    gate.resolve();
    expect(await first).toBe("done");
    // 끝난 뒤에는 다른 서버도 이미 끝났다고 본다.
    expect(await runOnce(otherServer.db, { job, slot: SLOT }, run)).toBe("already-done");
    expect(runs).toBe(1);
  });
});

describe("scheduler on restart", () => {
  // 2026-12-01 (화) 17:00 KST — 06:00·16:30 이 모두 지났다.
  const now = () => new Date("2026-12-01T08:00:00.000Z");
  const noCron = () => ({ stop: () => {} });

  it("catches up today's unfinished slots once, and not again after another restart", async () => {
    const morning = newJob();
    const afternoon = newJob();
    const runs: string[] = [];
    const jobs = [
      { name: morning, at: "06:00", run: async () => void runs.push(morning) },
      { name: afternoon, at: "16:30", run: async () => void runs.push(afternoon) },
    ];
    // 06:00 은 이미 끝났고, 16:30 은 배포 재시작으로 끊겼다.
    await runOnce(db, { job: morning, slot: "2026-12-01 06:00" }, async () => {});
    await db.insert(schema.jobRun).values({
      job: afternoon,
      slot: "2026-12-01 16:30",
      status: "running",
      startedAt: new Date("2026-12-01T07:30:00Z"),
    });

    const first = startScheduler({ db, jobs, now, schedule: noCron });
    await first.idle();
    await first.stop();
    expect(runs).toEqual([afternoon]);

    const second = startScheduler({ db, jobs, now, schedule: noCron });
    await second.idle();
    await second.stop();
    expect(runs).toEqual([afternoon]);
    expect(await readRun(afternoon, "2026-12-01 16:30")).toMatchObject({ status: "done" });
  });

  it("runs a catch-up slot on only one of two servers starting together", async () => {
    const job = newJob();
    let runs = 0;
    const jobs = [
      {
        name: job,
        at: "16:30",
        run: async () => {
          runs += 1;
          await new Promise((resolve) => setTimeout(resolve, 50));
        },
      },
    ];
    const a = startScheduler({ db, jobs, now, schedule: noCron });
    const b = startScheduler({ db: otherServer.db, jobs, now, schedule: noCron });
    await Promise.all([a.idle(), b.idle()]);
    await Promise.all([a.stop(), b.stop()]);
    expect(runs).toBe(1);
  });
});
