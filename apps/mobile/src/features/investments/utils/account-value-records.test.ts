// @vitest-environment jsdom
import { __resetAccountForTests, activateAccount } from "@mobile/lib/account-storage";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  latestFirst,
  monthWithPrevious,
  readTotalValueRecords,
  readValueRecordSlice,
} from "./account-value-records";

const A = "11111111-1111-4111-8111-111111111111";
const B = "33333333-3333-4333-8333-333333333333";
const P = "22222222-2222-4222-8222-222222222222";

const line = (id: string, occurredAt: string, accountId = A) => ({
  id,
  accountId,
  occurredAt,
  totalValue: 1,
  detail: { kind: "auto", accountName: "ISA", portfolioName: null },
});

const id = (n: number) => `0193a1b2-c3d4-7e5f-8a9b-0c1d2e3f4a${String(n).padStart(2, "0")}`;

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });

function storeLocal(records: unknown[]) {
  localStorage.setItem(
    "account-value-records-storage",
    JSON.stringify({ state: { records }, version: 1 })
  );
}

beforeEach(async () => {
  localStorage.clear();
  __resetAccountForTests();
  await activateAccount("user-1");
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("latestFirst", () => {
  it("puts the latest line first", () => {
    expect(
      latestFirst([
        { id: "a", occurredAt: "2026-11-26T00:00:00.000Z" },
        { id: "b", occurredAt: "2026-11-28T00:00:00.000Z" },
        { id: "c", occurredAt: "2026-11-27T00:00:00.000Z" },
      ]).map((r) => r.id)
    ).toEqual(["b", "c", "a"]);
  });
});

describe("readValueRecordSlice — local", () => {
  beforeEach(() => {
    vi.stubGlobal("fetch", vi.fn());
    storeLocal([
      line(id(1), "2026-11-24T00:00:00.000Z"),
      line(id(2), "2026-11-25T00:00:00.000Z"),
      line(id(3), "2026-11-26T00:00:00.000Z"),
      line(id(4), "2026-11-27T00:00:00.000Z", B),
    ]);
  });

  it("reads the asked account's device lines for the monthly view without the server", async () => {
    const records = await readValueRecordSlice(
      { only: "accounts", id: A },
      { view: "monthly" },
      "local"
    );

    expect(records.map((r) => r.id)).toEqual([id(1), id(2), id(3)]);
    expect(fetch).not.toHaveBeenCalled();
  });

  it("reads the asked account's month and its last line before it from the device", async () => {
    storeLocal([
      line(id(1), "2026-10-20T00:00:00.000Z"),
      line(id(2), "2026-10-31T14:00:00.000Z"),
      // 11/1 00:30 KST — 11월.
      line(id(3), "2026-10-31T15:30:00.000Z"),
      line(id(4), "2026-11-10T00:00:00.000Z", B),
      // 12/1 00:30 KST — 12월.
      line(id(5), "2026-11-30T15:30:00.000Z"),
    ]);

    const records = await readValueRecordSlice(
      { only: "accounts", id: A },
      { view: "month", month: "2026-11" },
      "local"
    );

    expect(records.map((r) => r.id)).toEqual([id(2), id(3)]);
    expect(fetch).not.toHaveBeenCalled();
  });
});

describe("readValueRecordSlice — cloud", () => {
  it("asks the server for only the asked account's monthly lines", async () => {
    const fetchMock = vi.fn(async (_url: string) =>
      json({ accounts: [line(id(1), "2026-11-24T00:00:00.000Z")] })
    );
    vi.stubGlobal("fetch", fetchMock);

    const records = await readValueRecordSlice(
      { only: "accounts", id: A },
      { view: "monthly" },
      "cloud"
    );

    expect(records).toHaveLength(1);
    const url = new URL(fetchMock.mock.calls[0]![0], "http://x");
    expect(url.pathname).toBe("/api/value-records");
    expect(Object.fromEntries(url.searchParams)).toEqual({
      only: "accounts",
      accountId: A,
      view: "monthly",
    });
  });

  it("asks for a portfolio's month", async () => {
    const fetchMock = vi.fn(async (_url: string) => json({ portfolios: [] }));
    vi.stubGlobal("fetch", fetchMock);

    await readValueRecordSlice(
      { only: "portfolios", id: P },
      { view: "month", month: "2026-11" },
      "cloud"
    );

    const url = new URL(fetchMock.mock.calls[0]![0], "http://x");
    expect(Object.fromEntries(url.searchParams)).toEqual({
      only: "portfolios",
      portfolioId: P,
      view: "month",
      month: "2026-11",
    });
  });

  it("fails when the server refuses", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => json({}, 500))
    );

    await expect(
      readValueRecordSlice({ only: "accounts", id: null }, { view: "monthly" }, "cloud")
    ).rejects.toThrow("500");
  });
});

describe("monthWithPrevious", () => {
  const monthOf = (r: { at: string }) => r.at.slice(0, 7);
  const subjectOf = (r: { s: string }) => r.s;

  it("keeps the month's lines and each subject's last line before it", () => {
    const lines = [
      { s: "a", at: "2026-09-30" },
      { s: "a", at: "2026-10-31" },
      { s: "b", at: "2026-10-01" },
      { s: "a", at: "2026-11-02" },
      { s: "a", at: "2026-12-01" },
    ];

    expect(monthWithPrevious(lines, "2026-11", monthOf, subjectOf)).toEqual([
      { s: "a", at: "2026-10-31" },
      { s: "b", at: "2026-10-01" },
      { s: "a", at: "2026-11-02" },
    ]);
  });

  it("is empty when nothing is in or before the month", () => {
    expect(
      monthWithPrevious([{ s: "a", at: "2026-12-01" }], "2026-11", monthOf, subjectOf)
    ).toEqual([]);
  });
});

describe("readTotalValueRecords", () => {
  const total = (date: string) => ({
    date,
    occurredAt: `${date}T05:00:00.000Z`,
    totalValue: 1,
    principal: 0,
    detail: { parts: { investments: { value: 1, principal: 0 } } },
  });

  it("reads the device month and the day before it in local mode", async () => {
    vi.stubGlobal("fetch", vi.fn());
    localStorage.setItem(
      "total-value-records-storage",
      JSON.stringify({
        state: { records: ["2026-10-30", "2026-10-31", "2026-11-01", "2026-12-01"].map(total) },
        version: 1,
      })
    );

    const records = await readTotalValueRecords({ view: "month", month: "2026-11" }, "local");

    expect(records.map((r) => r.date)).toEqual(["2026-10-31", "2026-11-01"]);
    expect(fetch).not.toHaveBeenCalled();
  });

  it("asks the server for the monthly totals in cloud mode", async () => {
    const fetchMock = vi.fn(async (_url: string) => json({ totals: [total("2026-11-30")] }));
    vi.stubGlobal("fetch", fetchMock);

    const records = await readTotalValueRecords({ view: "monthly" }, "cloud");

    expect(records).toHaveLength(1);
    const url = new URL(fetchMock.mock.calls[0]![0], "http://x");
    expect(Object.fromEntries(url.searchParams)).toEqual({ only: "totals", view: "monthly" });
  });
});
