import { randomUUID } from "node:crypto";
import { schema } from "@seedbook/database";
import { openTestDb } from "@test/db/test-db";
import { and, eq, like, or } from "drizzle-orm";
import { afterAll, describe, expect, it } from "vitest";
import { createJobAlerts, slackSenderFromEnv } from "./job-alerts";

// job_run 은 공용 표라 이 파일만 쓰는 작업 이름으로 넣고 끝에 지운다 (알림 행은 `alert:<작업>`).
const PREFIX = `test-${randomUUID().slice(0, 8)}`;
const server = openTestDb();
const { db } = server;

afterAll(async () => {
  await db
    .delete(schema.jobRun)
    .where(or(like(schema.jobRun.job, `${PREFIX}%`), like(schema.jobRun.job, `alert:${PREFIX}%`)));
  await server.close();
});

let jobCounter = 0;
function newJob(): string {
  jobCounter += 1;
  return `${PREFIX}-${jobCounter}`;
}

const WEBHOOK = "https://hooks.slack.test/services/T000/B000/secret";
const SLOT = "2026-12-01 16:30";
// 2026-12-01 (화) 19:40 KST — 16:30 회차 + 3시간이 지났다.
const TUESDAY_1940_KST = new Date("2026-12-01T10:40:00.000Z");

/** 슬랙 webhook 경계만 가짜로 — 보낸 본문을 모은다. */
function fakeSlack(ok = true) {
  const texts: string[] = [];
  const fetchImpl = async (_url: string, init: RequestInit) => {
    texts.push((JSON.parse(String(init.body)) as { text: string }).text);
    return new Response(ok ? "ok" : "fail", { status: ok ? 200 : 500 });
  };
  return { texts, send: slackSenderFromEnv({ SLACK_ALERT_WEBHOOK_URL: WEBHOOK }, fetchImpl) };
}

async function recordRun(job: string, status: string, error: string | null = null) {
  await db
    .insert(schema.jobRun)
    .values({ job, slot: SLOT, status, startedAt: new Date(), finishedAt: new Date(), error });
}

describe("createJobAlerts", () => {
  it("sends one message when a slot fails, with the job, slot and error summary", async () => {
    const job = newJob();
    await recordRun(job, "failed", "Error: price requests failed 30% (12/40)\n    at stack");
    const slack = fakeSlack();

    await createJobAlerts({ db, send: slack.send }).failed(job, SLOT);

    expect(slack.texts).toHaveLength(1);
    expect(slack.texts[0]).toContain(`${job} ${SLOT} KST failed`);
    expect(slack.texts[0]).toContain("price requests failed 30% (12/40)");
    expect(slack.texts[0]).not.toContain("at stack");
  });

  it("does not send the same slot twice, even from another server process", async () => {
    const job = newJob();
    await recordRun(job, "failed");
    const slack = fakeSlack();

    await createJobAlerts({ db, send: slack.send }).failed(job, SLOT);
    await createJobAlerts({ db, send: slack.send }).failed(job, SLOT);
    await createJobAlerts({ db, send: slack.send }).checkOverdue(
      [{ name: job, at: "16:30" }],
      TUESDAY_1940_KST
    );

    expect(slack.texts).toHaveLength(1);
  });

  it("tries again later when slack did not take the message", async () => {
    const job = newJob();
    await recordRun(job, "failed");
    const down = fakeSlack(false);
    const up = fakeSlack();

    await createJobAlerts({ db, send: down.send }).failed(job, SLOT);
    await createJobAlerts({ db, send: up.send }).failed(job, SLOT);

    expect(down.texts).toHaveLength(1);
    expect(up.texts).toHaveLength(1);
  });

  it("does not send anything without a webhook URL", async () => {
    const job = newJob();
    await recordRun(job, "failed");
    const send = slackSenderFromEnv({});

    await createJobAlerts({ db, send }).failed(job, SLOT);

    const rows = await db
      .select()
      .from(schema.jobRun)
      .where(eq(schema.jobRun.job, `alert:${job}`));
    expect(send).toBeNull();
    expect(rows).toEqual([]);
  });

  it("alerts a slot that is not done three hours after its start", async () => {
    const neverRan = newJob();
    const stillRunning = newJob();
    const done = newJob();
    await recordRun(stillRunning, "running");
    await recordRun(done, "done");
    const slack = fakeSlack();

    await createJobAlerts({ db, send: slack.send }).checkOverdue(
      [neverRan, stillRunning, done].map((name) => ({ name, at: "16:30" })),
      TUESDAY_1940_KST
    );

    expect(slack.texts).toHaveLength(2);
    expect(slack.texts[0]).toContain(`${neverRan} ${SLOT} KST is not done`);
    expect(slack.texts[0]).toContain("never started");
    expect(slack.texts[1]).toContain("still running");
  });

  it("alerts yesterday's late-night slot of a daily job that is not done three hours after its start", async () => {
    const job = newJob();
    const slack = fakeSlack();
    const daily = [{ name: job, at: "23:59", days: "daily" as const }];

    // 2026-12-02 (수) 02:30 KST — 아직 3시간이 안 됐다.
    await createJobAlerts({ db, send: slack.send }).checkOverdue(
      daily,
      new Date("2026-12-01T17:30:00.000Z")
    );
    expect(slack.texts).toEqual([]);

    // 03:10 KST — 어제 23:59 회차가 끝나지 않았다.
    await createJobAlerts({ db, send: slack.send }).checkOverdue(
      daily,
      new Date("2026-12-01T18:10:00.000Z")
    );
    expect(slack.texts).toHaveLength(1);
    expect(slack.texts[0]).toContain(`${job} 2026-12-01 23:59 KST is not done`);
  });

  it("does not alert before the three hours are up", async () => {
    const job = newJob();
    const slack = fakeSlack();

    await createJobAlerts({ db, send: slack.send }).checkOverdue(
      [{ name: job, at: "16:30" }],
      new Date("2026-12-01T10:20:00.000Z") // 19:20 KST
    );

    expect(slack.texts).toEqual([]);
  });

  it("sends one recovery message when an alerted job is done again", async () => {
    const job = newJob();
    await recordRun(job, "failed");
    const slack = fakeSlack();
    const alerts = createJobAlerts({ db, send: slack.send });
    await alerts.failed(job, SLOT);

    await alerts.succeeded(job, "2026-12-02 16:30");
    await createJobAlerts({ db, send: slack.send }).succeeded(job, "2026-12-02 16:30");

    expect(slack.texts).toHaveLength(2);
    expect(slack.texts[1]).toContain(`${job} 2026-12-02 16:30 KST is done — recovered`);
    expect(slack.texts[1]).toContain(`alerted: ${SLOT}`);
    const [alertRow] = await db
      .select({ status: schema.jobRun.status })
      .from(schema.jobRun)
      .where(and(eq(schema.jobRun.job, `alert:${job}`), eq(schema.jobRun.slot, SLOT)));
    expect(alertRow?.status).toBe("recovered");
  });

  it("sends nothing on success when nothing was alerted", async () => {
    const slack = fakeSlack();

    await createJobAlerts({ db, send: slack.send }).succeeded(newJob(), SLOT);

    expect(slack.texts).toEqual([]);
  });
});
