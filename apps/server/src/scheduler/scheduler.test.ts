// @vitest-environment node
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
    await run();
    return "done";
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
