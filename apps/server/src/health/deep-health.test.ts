import { describe, expect, it } from "vitest";
import {
  checkDeepHealth,
  DEEP_HEALTH_TTL_MS,
  type DeepHealthResult,
  expectedDailyCloseSince,
  memoizeDeepHealth,
} from "./deep-health";

const HOUR = 60 * 60 * 1000;

describe("expectedDailyCloseSince", () => {
  it("expects today's run once the grace after the run time has passed", () => {
    // 2026-12-01 (화) 20:00 KST — 16:30 + 3시간 지남.
    expect(expectedDailyCloseSince(new Date("2026-12-01T11:00:00Z"), "16:30", 3 * HOUR)).toEqual(
      new Date("2026-12-01T07:30:00Z")
    );
  });

  it("expects the previous weekday's run while today's may still be retrying", () => {
    // 2026-12-01 (화) 18:00 KST → 월요일 16:30.
    expect(expectedDailyCloseSince(new Date("2026-12-01T09:00:00Z"), "16:30", 3 * HOUR)).toEqual(
      new Date("2026-11-30T07:30:00Z")
    );
  });

  it("skips the weekend", () => {
    // 2026-11-30 (월) 10:00 KST → 금요일 16:30.
    expect(expectedDailyCloseSince(new Date("2026-11-30T01:00:00Z"), "16:30", 3 * HOUR)).toEqual(
      new Date("2026-11-27T07:30:00Z")
    );
  });
});

describe("checkDeepHealth", () => {
  // 2026-12-01 (화) 20:00 KST.
  const now = () => new Date("2026-12-01T11:00:00Z");

  it("is ok with the age of the last daily-close run", async () => {
    const result = await checkDeepHealth({
      now,
      version: "abc",
      loadLastDailyCloseDoneAt: async () => new Date("2026-12-01T07:35:00Z"),
    });
    expect(result).toEqual({
      status: 200,
      body: {
        ok: true,
        version: "abc",
        db: "ok",
        dailyClose: { lastDoneAt: "2026-12-01T07:35:00.000Z", ageSeconds: 12_300, stale: false },
      },
    });
  });

  it("is not ok when the last daily-close run is older than expected", async () => {
    const result = await checkDeepHealth({
      now,
      version: "abc",
      loadLastDailyCloseDoneAt: async () => new Date("2026-11-30T07:40:00Z"),
    });
    expect(result.status).toBe(503);
    expect(result.body).toMatchObject({ ok: false, db: "ok", dailyClose: { stale: true } });
  });

  it("is not ok when daily-close never finished", async () => {
    const result = await checkDeepHealth({
      now,
      version: "abc",
      loadLastDailyCloseDoneAt: async () => null,
    });
    expect(result.status).toBe(503);
    expect(result.body.dailyClose).toEqual({ lastDoneAt: null, ageSeconds: null, stale: true });
  });

  it("reports the database down without the error text", async () => {
    const result = await checkDeepHealth({
      now,
      version: "abc",
      loadLastDailyCloseDoneAt: async () => {
        throw new Error('password authentication failed for user "postgres.secret"');
      },
    });
    expect(result.status).toBe(503);
    expect(result.body).toEqual({
      ok: false,
      version: "abc",
      db: "down",
      dailyClose: { lastDoneAt: null, ageSeconds: null, stale: null },
    });
    expect(JSON.stringify(result.body)).not.toContain("secret");
  });
});

describe("memoizeDeepHealth", () => {
  const result = (ok: boolean): DeepHealthResult => ({
    status: ok ? 200 : 503,
    body: {
      ok,
      version: "abc",
      db: ok ? "ok" : "down",
      dailyClose: { lastDoneAt: null, ageSeconds: null, stale: null },
    },
  });

  it("reuses the last result within the TTL", async () => {
    let now = 0;
    let checks = 0;
    const deep = memoizeDeepHealth(async () => result(++checks === 1), { now: () => now });

    expect((await deep()).status).toBe(200);
    now = DEEP_HEALTH_TTL_MS - 1;
    expect((await deep()).status).toBe(200);
    expect(checks).toBe(1);
  });

  it("checks again once the TTL has passed", async () => {
    let now = 0;
    let checks = 0;
    const deep = memoizeDeepHealth(async () => result(++checks === 1), { now: () => now });

    await deep();
    now = DEEP_HEALTH_TTL_MS;
    expect((await deep()).status).toBe(503);
    expect(checks).toBe(2);
  });

  it("shares one check between requests that arrive while it runs", async () => {
    let checks = 0;
    let finish: (value: DeepHealthResult) => void = () => {};
    const deep = memoizeDeepHealth(() => {
      checks++;
      return new Promise((resolve) => {
        finish = resolve;
      });
    });

    const first = deep();
    const second = deep();
    finish(result(true));
    expect(await first).toBe(await second);
    expect(checks).toBe(1);
  });

  it("checks again right away after a check that threw", async () => {
    let checks = 0;
    const deep = memoizeDeepHealth(
      async () => {
        checks++;
        if (checks === 1) throw new Error("boom");
        return result(true);
      },
      { now: () => 0 }
    );

    await expect(deep()).rejects.toThrow("boom");
    expect((await deep()).status).toBe(200);
  });
});
