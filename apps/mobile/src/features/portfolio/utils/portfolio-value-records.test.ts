// @vitest-environment jsdom
import { __resetAccountForTests, activateAccount } from "@mobile/lib/account-storage";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { readPortfolioValueRecords } from "./portfolio-value-records";

const P1 = "22222222-2222-4222-8222-222222222222";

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

describe("readPortfolioValueRecords", () => {
  it("reads the device records in local mode, newest first", async () => {
    localStorage.setItem(
      "portfolio-snapshot-storage",
      JSON.stringify({
        state: {
          snapshots: [
            { portfolioId: P1, date: "2026-11-23", totalValue: 1 },
            { portfolioId: P1, date: "2026-11-24", totalValue: 2 },
          ],
        },
        version: 1,
      })
    );
    vi.stubGlobal("fetch", vi.fn());

    expect((await readPortfolioValueRecords("local")).map((s) => s.date)).toEqual([
      "2026-11-24",
      "2026-11-23",
    ]);
    expect(fetch).not.toHaveBeenCalled();
  });

  it("reads the server records in cloud mode", async () => {
    const fetchMock = vi.fn(async (_url: string) =>
      json({ snapshots: [{ portfolioId: P1, date: "2026-11-24", totalValue: 5 }] })
    );
    vi.stubGlobal("fetch", fetchMock);

    expect(await readPortfolioValueRecords("cloud")).toEqual([
      { portfolioId: P1, date: "2026-11-24", totalValue: 5 },
    ]);
    expect(fetchMock.mock.calls[0]![0]).toMatch(/\/api\/portfolio-snapshots$/);
  });

  it("fails when the server refuses", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => json({}, 500))
    );

    await expect(readPortfolioValueRecords("cloud")).rejects.toThrow("500");
  });
});
