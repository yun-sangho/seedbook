import type { AccountValueSnapshot } from "@mobile/features/investments/utils/account-value-history";
import { describe, expect, it } from "vitest";
import { sumPortfolioValueRecords } from "./portfolio-value-records";

const snap = (
  accountId: string,
  date: string,
  stockValue: number,
  cashValue = 0
): AccountValueSnapshot => ({
  accountId,
  date,
  stockValue,
  cashValue,
  totalValue: stockValue + cashValue,
  holdingCount: stockValue > 0 ? 1 : 0,
  missingPriceCount: 0,
  oldestPriceDate: stockValue > 0 ? date : null,
});

const totals = (records: AccountValueSnapshot[]) => records.map((r) => [r.date, r.totalValue]);

describe("sumPortfolioValueRecords", () => {
  it("returns nothing when no account is linked", () => {
    const records = [snap("a1", "2026-11-20", 100)];

    expect(sumPortfolioValueRecords("p1", records, [])).toEqual([]);
  });

  it("uses a single linked account's records as they are, newest first", () => {
    const records = [snap("a1", "2026-11-19", 100), snap("a1", "2026-11-20", 120)];

    const result = sumPortfolioValueRecords("p1", records, ["a1"]);

    expect(totals(result)).toEqual([
      ["2026-11-20", 120],
      ["2026-11-19", 100],
    ]);
    expect(result.every((r) => r.accountId === "p1")).toBe(true);
  });

  it("adds linked accounts' records of the same day", () => {
    const records = [snap("a1", "2026-11-20", 100), snap("a2", "2026-11-20", 50)];

    expect(totals(sumPortfolioValueRecords("p1", records, ["a1", "a2"]))).toEqual([
      ["2026-11-20", 150],
    ]);
  });

  it("ignores accounts that are not linked now", () => {
    const records = [snap("a1", "2026-11-20", 100), snap("other", "2026-11-20", 999)];

    expect(totals(sumPortfolioValueRecords("p1", records, ["a1"]))).toEqual([["2026-11-20", 100]]);
  });

  it("carries an account's latest earlier record into a day it has no record", () => {
    const records = [
      snap("a1", "2026-11-19", 100),
      snap("a2", "2026-11-19", 50),
      snap("a1", "2026-11-20", 110),
    ];

    expect(totals(sumPortfolioValueRecords("p1", records, ["a1", "a2"]))).toEqual([
      ["2026-11-20", 160],
      ["2026-11-19", 150],
    ]);
  });

  it("counts an account only from its first record", () => {
    const records = [
      snap("a1", "2026-11-18", 100),
      snap("a1", "2026-11-19", 100),
      snap("a2", "2026-11-19", 50),
    ];

    expect(totals(sumPortfolioValueRecords("p1", records, ["a1", "a2"]))).toEqual([
      ["2026-11-19", 150],
      ["2026-11-18", 100],
    ]);
  });

  it("counts a cash-only account by its cash", () => {
    const records = [snap("a1", "2026-11-20", 100), snap("cash", "2026-11-20", 0, 30)];

    const [day] = sumPortfolioValueRecords("p1", records, ["a1", "cash"]);

    expect(day).toMatchObject({ totalValue: 130, stockValue: 100, cashValue: 30, holdingCount: 1 });
  });
});
