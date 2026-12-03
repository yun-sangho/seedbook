// @vitest-environment jsdom
import type { AccountValueSnapshot } from "@mobile/features/investments/utils/account-value-history";
import { __resetAccountForTests, activateAccount } from "@mobile/lib/account-storage";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { PortfolioValueSnapshot } from "./portfolio-value-history";
import {
  downloadPortfolioSnapshots,
  fillMissingPortfolioSnapshots,
  readPortfolioLinksHistory,
  readPortfolioSnapshots,
  recordPortfolioLinks,
  uploadPortfolioSnapshots,
} from "./portfolio-value-history-storage";

const PORTFOLIO = "22222222-2222-4222-8222-222222222222";
const A1 = "11111111-1111-4111-8111-111111111111";
const A2 = "33333333-3333-4333-8333-333333333333";

function account(accountId: string, date: string, totalValue: number): AccountValueSnapshot {
  return {
    accountId,
    date,
    stockValue: totalValue,
    cashValue: 0,
    totalValue,
    holdingCount: 1,
    missingPriceCount: 0,
    oldestPriceDate: date,
  };
}

const record = (date: string, totalValue: number): PortfolioValueSnapshot => ({
  portfolioId: PORTFOLIO,
  date,
  totalValue,
});

function writeAccountSnapshots(snapshots: AccountValueSnapshot[]) {
  localStorage.setItem(
    "account-snapshot-storage",
    JSON.stringify({ state: { snapshots }, version: 1 })
  );
}

function writePortfolioSnapshots(snapshots: PortfolioValueSnapshot[]) {
  localStorage.setItem(
    "portfolio-snapshot-storage",
    JSON.stringify({ state: { snapshots }, version: 1 })
  );
}

const totals = async () => (await readPortfolioSnapshots()).map((s) => [s.date, s.totalValue]);

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });

beforeEach(async () => {
  localStorage.clear();
  __resetAccountForTests();
  await activateAccount("user-1");
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("recordPortfolioLinks", () => {
  it("keeps one entry per day and skips unchanged links", async () => {
    expect(await recordPortfolioLinks({ [PORTFOLIO]: [A1] }, "2026-11-24")).toBe(true);
    expect(await recordPortfolioLinks({ [PORTFOLIO]: [A1] }, "2026-11-25")).toBe(false);
    expect(await recordPortfolioLinks({ [PORTFOLIO]: [A1, A2] }, "2026-11-25")).toBe(true);

    expect(await readPortfolioLinksHistory()).toEqual([
      { date: "2026-11-24", portfolios: { [PORTFOLIO]: [A1] } },
      { date: "2026-11-25", portfolios: { [PORTFOLIO]: [A1, A2] } },
    ]);
  });
});

describe("fillMissingPortfolioSnapshots", () => {
  it("adds up the linked accounts' records for the missing weekdays and keeps what is recorded", async () => {
    await recordPortfolioLinks({ [PORTFOLIO]: [A1, A2] }, "2026-11-20");
    writePortfolioSnapshots([record("2026-11-20", 7)]);
    writeAccountSnapshots([
      account(A1, "2026-11-20", 1),
      account(A1, "2026-11-23", 100),
      account(A2, "2026-11-23", 50),
      account(A1, "2026-11-24", 110),
      account(A2, "2026-11-24", 60),
      // 오늘 기록은 아직 채우지 않는다.
      account(A1, "2026-11-25", 999),
    ]);

    expect(await fillMissingPortfolioSnapshots({ today: "2026-11-25" })).toBe(2);

    expect(await totals()).toEqual([
      ["2026-11-20", 7],
      ["2026-11-23", 150],
      ["2026-11-24", 170],
    ]);
  });

  it("does not record a day whose total is 0원", async () => {
    await recordPortfolioLinks({ [PORTFOLIO]: [A1] }, "2026-11-23");
    writeAccountSnapshots([account(A1, "2026-11-23", 0), account(A1, "2026-11-24", 30)]);

    expect(await fillMissingPortfolioSnapshots({ today: "2026-11-25" })).toBe(1);

    expect(await totals()).toEqual([["2026-11-24", 30]]);
  });

  it("fills nothing before the links history starts", async () => {
    await recordPortfolioLinks({ [PORTFOLIO]: [A1] }, "2026-11-25");
    writeAccountSnapshots([account(A1, "2026-11-24", 30)]);

    expect(await fillMissingPortfolioSnapshots({ today: "2026-11-25" })).toBe(0);
    expect(await readPortfolioSnapshots()).toEqual([]);
  });
});

describe("mode switch", () => {
  it("uploads the device records in batches", async () => {
    const many = Array.from({ length: 501 }, (_, i) =>
      record(new Date(Date.UTC(2024, 0, 1 + i)).toISOString().slice(0, 10), i + 1)
    );
    writePortfolioSnapshots(many);
    const fetchMock = vi.fn(async (_url: string, _init?: RequestInit) => json({ saved: 1 }));
    vi.stubGlobal("fetch", fetchMock);

    await uploadPortfolioSnapshots();

    expect(fetchMock.mock.calls.every(([url]) => url.endsWith("/api/portfolio-snapshots"))).toBe(
      true
    );
    const sent = fetchMock.mock.calls.map(
      ([, init]) => (JSON.parse(String(init?.body)) as { snapshots: unknown[] }).snapshots.length
    );
    expect(sent).toEqual([500, 1]);
  });

  it("fails the upload when the server refuses", async () => {
    writePortfolioSnapshots([record("2026-11-24", 1)]);
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => json({}, 500))
    );

    await expect(uploadPortfolioSnapshots()).rejects.toThrow("500");
  });

  it("merges the server records into the device, keeping the device's for the same day", async () => {
    writePortfolioSnapshots([record("2026-11-24", 1)]);
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => json({ snapshots: [record("2026-11-23", 9), record("2026-11-24", 9)] }))
    );

    await downloadPortfolioSnapshots();

    expect(await totals()).toEqual([
      ["2026-11-23", 9],
      ["2026-11-24", 1],
    ]);
  });
});
