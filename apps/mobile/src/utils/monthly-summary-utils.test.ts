import type { AccountValueSnapshot } from "@mobile/features/investments/utils/account-value-history";
import { describe, expect, it } from "vitest";
import { prepareMonthlyInvestmentSummary } from "./monthly-summary-utils";

const snapshot = (accountId: string, date: string, totalValue: number): AccountValueSnapshot => ({
  accountId,
  date,
  totalValue,
  stockValue: totalValue,
  cashValue: 0,
  holdingCount: 1,
  missingPriceCount: 0,
  oldestPriceDate: date,
});

describe("prepareMonthlyInvestmentSummary", () => {
  it("returns nothing without records", () => {
    expect(prepareMonthlyInvestmentSummary([])).toEqual([]);
  });

  it("adds up each account's last record of the month, newest month first", () => {
    const rows = prepareMonthlyInvestmentSummary([
      snapshot("a", "2026-10-30", 100),
      snapshot("a", "2026-10-31", 110),
      snapshot("b", "2026-10-15", 50),
      snapshot("a", "2026-11-27", 130),
      snapshot("b", "2026-11-27", 60),
    ]);
    expect(rows.map((r) => [r.yearMonth, r.displayMonth, r.value])).toEqual([
      ["2026-11", "2026년 11월", 190],
      ["2026-10", "2026년 10월", 160],
    ]);
  });

  it("compares each month with the month before (none for the first month)", () => {
    const [november, october] = prepareMonthlyInvestmentSummary([
      snapshot("a", "2026-10-31", 100),
      snapshot("a", "2026-11-30", 110),
    ]);
    expect(november).toMatchObject({ change: 10, changeRate: 10 });
    expect(october).toMatchObject({ change: null, changeRate: null });
  });

  it("counts only the given accounts", () => {
    const rows = prepareMonthlyInvestmentSummary(
      [snapshot("a", "2026-11-27", 100), snapshot("gone", "2026-11-27", 999)],
      new Set(["a"])
    );
    expect(rows[0]?.value).toBe(100);
  });
});
