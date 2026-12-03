/**
 * 스케줄러 작업의 순서 (예전 `apps/stock-crawler/src/scheduler.test.ts` 의 오후 작업 테스트를 옮겼다). 수집·기록·알림
 * 함수는 바꿔 넣는다 — 각자의 테스트는 `src/crawler/`.
 */
const mocks = vi.hoisted(() => ({
  syncStockList: vi.fn(),
  syncStockPrices: vi.fn(),
  snapshotAccounts: vi.fn(),
  snapshotPortfolios: vi.fn(),
  sendNotifications: vi.fn(),
}));

vi.mock("@seedbook/database", () => mocks);

const { DEFAULT_JOBS, runDailyClose, runStockList, runValueRecords } = await import("./jobs");

beforeEach(() => {
  mocks.syncStockList.mockReset().mockResolvedValue(undefined);
  mocks.syncStockPrices.mockReset().mockResolvedValue(undefined);
  mocks.snapshotAccounts.mockReset().mockResolvedValue(true);
  mocks.snapshotPortfolios.mockReset().mockResolvedValue(true);
  mocks.sendNotifications.mockReset().mockResolvedValue(true);
});

describe("DEFAULT_JOBS", () => {
  it("runs the stock list at 06:00 and the daily close at 16:30 on weekdays, and the value records at 23:59 every day", () => {
    expect(DEFAULT_JOBS.map((job) => `${job.name}@${job.at} ${job.days ?? "weekdays"}`)).toEqual([
      "stock-list@06:00 weekdays",
      "daily-close@16:30 weekdays",
      "value-records@23:59 daily",
    ]);
  });
});

describe("runStockList", () => {
  it("syncs only the stock list", async () => {
    await runStockList();
    expect(mocks.syncStockList).toHaveBeenCalledOnce();
    expect(mocks.syncStockPrices).not.toHaveBeenCalled();
  });
});

describe("runDailyClose", () => {
  it("syncs the list, then prices, then notifies — value records are a separate job", async () => {
    const order: string[] = [];
    mocks.syncStockList.mockImplementation(async () => void order.push("list"));
    mocks.syncStockPrices.mockImplementation(async () => void order.push("prices"));
    mocks.sendNotifications.mockImplementation(async () => {
      order.push("notifications");
      return true;
    });

    await runDailyClose();
    expect(order).toEqual(["list", "prices", "notifications"]);
    expect(mocks.snapshotAccounts).not.toHaveBeenCalled();
    expect(mocks.snapshotPortfolios).not.toHaveBeenCalled();
  });

  it("does not notify when fetching prices failed (no stale closes)", async () => {
    mocks.syncStockPrices.mockRejectedValue(new Error("naver down"));
    await expect(runDailyClose()).rejects.toThrow("naver down");
    expect(mocks.sendNotifications).not.toHaveBeenCalled();
  });

  it("fails the job when sending notifications failed", async () => {
    mocks.sendNotifications.mockResolvedValue(false);
    await expect(runDailyClose()).rejects.toThrow("sending notifications failed");
  });
});

describe("runValueRecords", () => {
  it("records accounts, then portfolios, for the slot's day", async () => {
    const order: string[] = [];
    mocks.snapshotAccounts.mockImplementation(async (date: string) => {
      order.push(`accounts ${date}`);
      return true;
    });
    mocks.snapshotPortfolios.mockImplementation(async (date: string) => {
      order.push(`portfolios ${date}`);
      return true;
    });

    await runValueRecords("2026-12-06");
    expect(order).toEqual(["accounts 2026-12-06", "portfolios 2026-12-06"]);
    expect(mocks.syncStockPrices).not.toHaveBeenCalled();
  });

  it("still records portfolios when recording accounts failed, then fails the job so it runs again", async () => {
    mocks.snapshotAccounts.mockResolvedValue(false);
    await expect(runValueRecords("2026-12-01")).rejects.toThrow("account snapshots failed");
    expect(mocks.snapshotPortfolios).toHaveBeenCalledWith("2026-12-01");
  });

  it("fails the job when recording portfolios failed", async () => {
    mocks.snapshotPortfolios.mockResolvedValue(false);
    await expect(runValueRecords("2026-12-01")).rejects.toThrow("portfolio snapshots failed");
  });
});
