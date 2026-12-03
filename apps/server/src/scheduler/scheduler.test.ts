import type { Database } from "@seedbook/database";
import { beforeEach, describe, expect, it, vi } from "vitest";

/**
 * 스케줄러의 차례·이어 돌리기·종료. 한 번만 실행(`runOnce`)은 DB 가 필요해 `job-run.db.test.ts` 에서 본다 — 여기서는
 * `runOnce` 를 받은 작업을 그대로 돌리는 것으로 바꾸고 무엇을 어느 시간대로 불렀는지 기록한다.
 */

const mocks = vi.hoisted(() => ({
  calls: [] as Array<{ job: string; slot: string }>,
}));

vi.mock("./job-run", () => ({
  runOnce: async (_db: unknown, slot: { job: string; slot: string }, run: () => Promise<void>) => {
    mocks.calls.push(slot);
    try {
      await run();
      return "done";
    } catch {
      return "failed";
    }
  },
}));

const { jobsFromEnv, startScheduler, startSchedulerFromEnv } = await import("./scheduler");

const db = {} as Database;
// 2026-12-01 (화) 17:00 KST.
const TUESDAY_1700_KST = new Date("2026-12-01T08:00:00.000Z");

interface FakeCron {
  expression: string;
  fire: () => void;
  stopped: boolean;
}

function fakeSchedule() {
  const registered: FakeCron[] = [];
  const schedule = (expression: string, task: () => void) => {
    const entry: FakeCron = { expression, fire: task, stopped: false };
    registered.push(entry);
    return {
      stop: () => {
        entry.stopped = true;
      },
    };
  };
  return { registered, schedule };
}

function deferred() {
  let resolve!: () => void;
  const promise = new Promise<void>((r) => {
    resolve = r;
  });
  return { promise, resolve };
}

beforeEach(() => {
  mocks.calls.length = 0;
});

describe("startScheduler", () => {
  it("registers each job on weekdays at its KST time", () => {
    const { registered, schedule } = fakeSchedule();
    startScheduler({
      db,
      schedule,
      now: () => new Date("2026-11-30T20:00:00.000Z"), // 05:00 KST — 지난 작업 없음
      jobs: [
        { name: "stock-list", at: "06:00", run: async () => {} },
        { name: "daily-close", at: "16:30", run: async () => {} },
      ],
    });
    expect(registered.map((cron) => cron.expression)).toEqual(["0 6 * * 1-5", "30 16 * * 1-5"]);
    expect(mocks.calls).toEqual([]);
  });

  it("catches up today's past slots on start, one after another", async () => {
    const order: string[] = [];
    const handle = startScheduler({
      db,
      schedule: fakeSchedule().schedule,
      now: () => TUESDAY_1700_KST,
      jobs: [
        { name: "daily-close", at: "16:30", run: async () => void order.push("daily-close") },
        { name: "stock-list", at: "06:00", run: async () => void order.push("stock-list") },
        { name: "later", at: "18:00", run: async () => void order.push("later") },
      ],
    });
    await handle.idle();
    expect(mocks.calls).toEqual([
      { job: "stock-list", slot: "2026-12-01 06:00" },
      { job: "daily-close", slot: "2026-12-01 16:30" },
    ]);
    expect(order).toEqual(["stock-list", "daily-close"]);
  });

  it("runs a cron fire under that day's slot, after the job already running", async () => {
    const gate = deferred();
    const started = deferred();
    const order: string[] = [];
    const { registered, schedule } = fakeSchedule();
    const handle = startScheduler({
      db,
      schedule,
      now: () => TUESDAY_1700_KST,
      jobs: [
        {
          name: "slow",
          at: "06:00",
          run: async () => {
            order.push("slow start");
            started.resolve();
            await gate.promise;
            order.push("slow end");
          },
        },
        { name: "next", at: "20:00", run: async () => void order.push("next") },
      ],
    });
    await started.promise;
    registered[1]?.fire();
    expect(order).toEqual(["slow start"]);
    gate.resolve();
    await handle.idle();
    expect(order).toEqual(["slow start", "slow end", "next"]);
    expect(mocks.calls.at(-1)).toEqual({ job: "next", slot: "2026-12-01 20:00" });
  });

  it("keeps going after a job fails", async () => {
    const handle = startScheduler({
      db,
      schedule: fakeSchedule().schedule,
      now: () => TUESDAY_1700_KST,
      retryDelaysMs: [],
      jobs: [
        {
          name: "broken",
          at: "06:00",
          run: async () => {
            throw new Error("boom");
          },
        },
        { name: "fine", at: "07:00", run: async () => {} },
      ],
    });
    await handle.idle();
    expect(mocks.calls.map((call) => call.job)).toEqual(["broken", "fine"]);
  });
});

describe("daily jobs", () => {
  it("registers a daily job every day at its KST time", () => {
    const { registered, schedule } = fakeSchedule();
    startScheduler({
      db,
      schedule,
      now: () => new Date("2026-11-30T20:00:00.000Z"),
      jobs: [{ name: "value-records", at: "23:59", days: "daily", run: async () => {} }],
    });
    expect(registered.map((cron) => cron.expression)).toContain("59 23 * * *");
  });

  it("passes the slot's KST day to the job on a cron fire", async () => {
    const dates: string[] = [];
    const { registered, schedule } = fakeSchedule();
    // 2026-12-05 (토) 23:59 KST.
    const saturday2359 = new Date("2026-12-05T14:59:00.000Z");
    const handle = startScheduler({
      db,
      schedule,
      now: () => saturday2359,
      jobs: [
        { name: "value-records", at: "23:59", days: "daily", run: async (d) => void dates.push(d) },
      ],
    });
    await handle.idle();
    dates.length = 0;
    mocks.calls.length = 0;
    registered[0]?.fire();
    await handle.idle();
    expect(mocks.calls).toEqual([{ job: "value-records", slot: "2026-12-05 23:59" }]);
    expect(dates).toEqual(["2026-12-05"]);
  });

  it("catches up yesterday's late-night slot on start after midnight, recording that day", async () => {
    const dates: string[] = [];
    const handle = startScheduler({
      db,
      schedule: fakeSchedule().schedule,
      // 2026-12-02 (수) 00:10 KST — 배포 재시작으로 어제 23:59 를 놓쳤다.
      now: () => new Date("2026-12-01T15:10:00.000Z"),
      jobs: [
        { name: "value-records", at: "23:59", days: "daily", run: async (d) => void dates.push(d) },
      ],
    });
    await handle.idle();
    expect(mocks.calls).toEqual([{ job: "value-records", slot: "2026-12-01 23:59" }]);
    expect(dates).toEqual(["2026-12-01"]);
  });

  it("retries a late-night slot past midnight under the same slot and day", async () => {
    const dates: string[] = [];
    let clock = new Date("2026-12-01T14:59:00.000Z"); // 23:59 KST
    const { registered, schedule } = fakeSchedule();
    const handle = startScheduler({
      db,
      schedule,
      now: () => clock,
      retryDelaysMs: [1],
      jobs: [
        {
          name: "value-records",
          at: "23:59",
          days: "daily",
          run: async (d) => {
            dates.push(d);
            clock = new Date("2026-12-01T15:04:00.000Z"); // 다시 돌 때는 다음 날 00:04
            if (dates.length === 1) throw new Error("db down");
          },
        },
      ],
    });
    await handle.idle();
    dates.length = 0;
    mocks.calls.length = 0;
    clock = new Date("2026-12-01T14:59:00.000Z");
    registered[0]?.fire();
    await handle.idle();
    expect(mocks.calls).toEqual(Array(2).fill({ job: "value-records", slot: "2026-12-01 23:59" }));
    expect(dates).toEqual(["2026-12-01", "2026-12-01"]);
  });
});

describe("same-day retry", () => {
  it("runs a failed slot again after each delay until it succeeds", async () => {
    let attempts = 0;
    const handle = startScheduler({
      db,
      schedule: fakeSchedule().schedule,
      now: () => TUESDAY_1700_KST,
      retryDelaysMs: [1, 1, 1],
      jobs: [
        {
          name: "flaky",
          at: "16:30",
          run: async () => {
            attempts += 1;
            if (attempts < 3) throw new Error("naver down");
          },
        },
      ],
    });
    await handle.idle();
    expect(attempts).toBe(3);
    expect(mocks.calls).toEqual(Array(3).fill({ job: "flaky", slot: "2026-12-01 16:30" }));
  });

  it("gives up for the day after the last delay", async () => {
    let attempts = 0;
    const handle = startScheduler({
      db,
      schedule: fakeSchedule().schedule,
      now: () => TUESDAY_1700_KST,
      retryDelaysMs: [1, 1],
      jobs: [
        {
          name: "down",
          at: "16:30",
          run: async () => {
            attempts += 1;
            throw new Error("naver down");
          },
        },
      ],
    });
    await handle.idle();
    expect(attempts).toBe(3);
  });

  it("does not hold up other jobs while waiting to retry", async () => {
    const order: string[] = [];
    const { registered, schedule } = fakeSchedule();
    let failedOnce = false;
    const handle = startScheduler({
      db,
      schedule,
      now: () => TUESDAY_1700_KST,
      retryDelaysMs: [50],
      jobs: [
        {
          name: "flaky",
          at: "06:00",
          run: async () => {
            order.push("flaky");
            if (!failedOnce) {
              failedOnce = true;
              throw new Error("boom");
            }
          },
        },
        { name: "other", at: "20:00", run: async () => void order.push("other") },
      ],
    });
    await new Promise((resolve) => setTimeout(resolve, 0));
    registered[1]?.fire();
    await handle.idle();
    expect(order).toEqual(["flaky", "other", "flaky"]);
  });

  it("drops a pending retry on stop", async () => {
    let attempts = 0;
    const handle = startScheduler({
      db,
      schedule: fakeSchedule().schedule,
      now: () => TUESDAY_1700_KST,
      retryDelaysMs: [60_000],
      jobs: [
        {
          name: "down",
          at: "16:30",
          run: async () => {
            attempts += 1;
            throw new Error("naver down");
          },
        },
      ],
    });
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(await handle.stop(1_000)).toBe(true);
    await handle.idle();
    expect(attempts).toBe(1);
  });

  it("retries a slot whose job_run could not be read or written", async () => {
    let attempts = 0;
    vi.resetModules();
    vi.doMock("./job-run", () => ({
      runOnce: async () => {
        attempts += 1;
        if (attempts === 1) throw new Error("connection refused");
        return "done";
      },
    }));
    const fresh = await import("./scheduler");
    const handle = fresh.startScheduler({
      db,
      schedule: fakeSchedule().schedule,
      now: () => TUESDAY_1700_KST,
      retryDelaysMs: [1],
      jobs: [{ name: "daily-close", at: "16:30", run: async () => {} }],
    });
    await handle.idle();
    vi.doUnmock("./job-run");
    expect(attempts).toBe(2);
  });
});

describe("stop", () => {
  it("stops the cron tasks, waits for the running job and drops queued ones", async () => {
    const gate = deferred();
    const started = deferred();
    const ran: string[] = [];
    const { registered, schedule } = fakeSchedule();
    const handle = startScheduler({
      db,
      schedule,
      now: () => TUESDAY_1700_KST,
      jobs: [
        {
          name: "running",
          at: "06:00",
          run: async () => {
            started.resolve();
            await gate.promise;
            ran.push("running");
          },
        },
        { name: "queued", at: "07:00", run: async () => void ran.push("queued") },
      ],
    });
    await started.promise;
    const stopped = handle.stop(1_000);
    gate.resolve();
    expect(await stopped).toBe(true);
    expect(registered.every((cron) => cron.stopped)).toBe(true);
    expect(ran).toEqual(["running"]);
  });

  it("gives up waiting after the deadline", async () => {
    const started = deferred();
    const handle = startScheduler({
      db,
      schedule: fakeSchedule().schedule,
      now: () => TUESDAY_1700_KST,
      jobs: [
        {
          name: "stuck",
          at: "06:00",
          run: () => {
            started.resolve();
            return new Promise<void>(() => {});
          },
        },
      ],
    });
    await started.promise;
    expect(await handle.stop(10)).toBe(false);
  });
});

describe("alerts", () => {
  function recordingAlerts() {
    const events: string[] = [];
    const alerts = {
      failed: async (job: string, slot: string) => void events.push(`failed ${job} ${slot}`),
      succeeded: async (job: string, slot: string) => void events.push(`succeeded ${job} ${slot}`),
      checkOverdue: async (jobs: readonly { name: string }[]) =>
        void events.push(`overdue ${jobs.map((job) => job.name).join(",")}`),
    };
    return { alerts, events };
  }

  it("alerts once when a slot fails after all retries", async () => {
    const { alerts, events } = recordingAlerts();
    const handle = startScheduler({
      db,
      schedule: fakeSchedule().schedule,
      now: () => TUESDAY_1700_KST,
      retryDelaysMs: [1, 1],
      alerts,
      jobs: [
        {
          name: "down",
          at: "16:30",
          run: async () => {
            throw new Error("naver down");
          },
        },
      ],
    });
    await handle.idle();
    expect(events.filter((event) => event.startsWith("failed"))).toEqual([
      "failed down 2026-12-01 16:30",
    ]);
  });

  it("does not alert a failure that a retry recovers, and reports the success", async () => {
    const { alerts, events } = recordingAlerts();
    let attempts = 0;
    const handle = startScheduler({
      db,
      schedule: fakeSchedule().schedule,
      now: () => TUESDAY_1700_KST,
      retryDelaysMs: [1],
      alerts,
      jobs: [
        {
          name: "flaky",
          at: "16:30",
          run: async () => {
            attempts += 1;
            if (attempts === 1) throw new Error("naver down");
          },
        },
      ],
    });
    await handle.idle();
    expect(events.filter((event) => !event.startsWith("overdue"))).toEqual([
      "succeeded flaky 2026-12-01 16:30",
    ]);
  });

  it("checks for overdue slots after catching up on start and on its cron", async () => {
    const { alerts, events } = recordingAlerts();
    const { registered, schedule } = fakeSchedule();
    const handle = startScheduler({
      db,
      schedule,
      now: () => TUESDAY_1700_KST,
      alerts,
      jobs: [{ name: "daily-close", at: "16:30", run: async () => {} }],
    });
    await handle.idle();
    expect(events).toEqual(["succeeded daily-close 2026-12-01 16:30", "overdue daily-close"]);

    const overdueCron = registered.find((cron) => cron.expression === "*/10 * * * *");
    overdueCron?.fire();
    await handle.idle();
    expect(events.at(-1)).toBe("overdue daily-close");
    expect(events).toHaveLength(3);
  });
});

describe("startSchedulerFromEnv", () => {
  it("stays off unless SCHEDULER=on", () => {
    expect(startSchedulerFromEnv(db, {})).toBeNull();
    expect(startSchedulerFromEnv(db, { SCHEDULER: "true" })).toBeNull();
  });
});

describe("jobsFromEnv", () => {
  const jobs = [
    { name: "stock-list", at: "06:00", run: async () => {} },
    { name: "daily-close", at: "16:30", run: async () => {} },
  ];

  it("moves a job to SCHEDULER_<NAME>_AT", () => {
    expect(jobsFromEnv({ SCHEDULER_DAILY_CLOSE_AT: "10:05" }, jobs).map((job) => job.at)).toEqual([
      "06:00",
      "10:05",
    ]);
  });

  it("keeps the default time when the override is not HH:MM", () => {
    expect(jobsFromEnv({ SCHEDULER_STOCK_LIST_AT: "6am" }, jobs).map((job) => job.at)).toEqual([
      "06:00",
      "16:30",
    ]);
  });
});
