import { beforeEach, describe, expect, it, vi } from "vitest";

/**
 * recordDailyValueRecords 는 계산·저장을 `recordDailyValues` (database 패키지, DB 통합 테스트는
 * apps/server/src/value-records) 에 맡긴다. 여기서는 날짜 고르기와 실패를 삼키는지만 본다.
 */

const mocks = vi.hoisted(() => ({
  recordDailyValues: vi.fn(),
}));

vi.mock("@seedbook/database/client", async () => {
  const actual = await vi.importActual<typeof import("@seedbook/database/client")>(
    "@seedbook/database/client"
  );
  return { ...actual, db: {} };
});

vi.mock("@seedbook/database/value-records", () => ({
  recordDailyValues: mocks.recordDailyValues,
}));

const { recordDailyValueRecords } = await import("@seedbook/database/crawler/record-daily-values");

async function at<T>(iso: string, fn: () => Promise<T>): Promise<T> {
  vi.useFakeTimers();
  vi.setSystemTime(new Date(iso));
  try {
    return await fn();
  } finally {
    vi.useRealTimers();
  }
}

describe("recordDailyValueRecords", () => {
  beforeEach(() => {
    mocks.recordDailyValues
      .mockReset()
      .mockResolvedValue({ accounts: 0, portfolios: 0, skippedPortfolios: 0 });
  });

  it("records today's KST date", async () => {
    // 2026-11-27 (금) 16:40 KST
    await at("2026-11-27T07:40:00Z", () => recordDailyValueRecords());

    expect(mocks.recordDailyValues).toHaveBeenCalledWith({}, "2026-11-27");
  });

  it("records a weekend day too — records are daily", async () => {
    // 2026-11-28 (토) 23:59 KST
    await at("2026-11-28T14:59:00Z", () => recordDailyValueRecords());

    expect(mocks.recordDailyValues).toHaveBeenCalledWith({}, "2026-11-28");
  });

  it("records the given date (manual re-run)", async () => {
    await at("2026-11-28T07:40:00Z", () => recordDailyValueRecords("2026-11-26"));

    expect(mocks.recordDailyValues).toHaveBeenCalledWith({}, "2026-11-26");
  });

  it("logs a failure and reports it without throwing", async () => {
    mocks.recordDailyValues.mockRejectedValue(new Error("query timeout"));
    const error = vi.spyOn(console, "error").mockImplementation(() => {});

    const ok = await recordDailyValueRecords("2026-11-27");

    expect(ok).toBe(false);
    expect(error).toHaveBeenCalled();
    error.mockRestore();
  });
});
