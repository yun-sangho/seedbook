import { randomUUID } from "node:crypto";
import { schema } from "@seedbook/database";
import { openTestDb } from "@test/db/test-db";
import { like } from "drizzle-orm";
import { afterAll, describe, expect, it } from "vitest";
import { lastJobDoneAt } from "./deep-health";

// job_run 은 공용 표라 이 파일만 쓰는 작업 이름으로 넣고 끝에 지운다.
const JOB = `test-${randomUUID().slice(0, 8)}-daily-close`;
const { db, close } = openTestDb();

afterAll(async () => {
  await db.delete(schema.jobRun).where(like(schema.jobRun.job, JOB));
  await close();
});

describe("lastJobDoneAt", () => {
  it("is null before the job ever finished", async () => {
    expect(await lastJobDoneAt(db, JOB)).toBeNull();
  });

  it("is the latest finish of a done run, ignoring failed and running ones", async () => {
    await db.insert(schema.jobRun).values([
      {
        job: JOB,
        slot: "2026-11-30 16:30",
        status: "done",
        startedAt: new Date("2026-11-30T07:30:00Z"),
        finishedAt: new Date("2026-11-30T07:36:00Z"),
      },
      {
        job: JOB,
        slot: "2026-12-01 16:30",
        status: "failed",
        startedAt: new Date("2026-12-01T07:30:00Z"),
        finishedAt: new Date("2026-12-01T07:40:00Z"),
      },
      {
        job: JOB,
        slot: "2026-12-02 16:30",
        status: "running",
        startedAt: new Date("2026-12-02T07:30:00Z"),
      },
    ]);
    expect(await lastJobDoneAt(db, JOB)).toEqual(new Date("2026-11-30T07:36:00Z"));
  });
});
