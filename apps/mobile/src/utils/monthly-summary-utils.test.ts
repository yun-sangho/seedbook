import { describe, expect, it } from "vitest";
import {
  lastDayOfMonth,
  type MonthlyInput,
  prepareMonthlyInvestmentSummary,
} from "./monthly-summary-utils";

/** 그날(KST) 밤 11:59 의 기록 한 줄. */
const snapshot = (subjectId: string, date: string, totalValue: number): MonthlyInput => ({
  subjectId,
  occurredAt: `${date}T14:59:00.000Z`,
  totalValue,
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

describe("prepareMonthlyInvestmentSummary — only months every account recorded", () => {
  it("shows a month when every account has a record that month", () => {
    const rows = prepareMonthlyInvestmentSummary([
      snapshot("a", "2026-10-31", 100),
      snapshot("b", "2026-10-31", 50),
    ]);
    expect(rows.map((r) => [r.yearMonth, r.value])).toEqual([["2026-10", 150]]);
  });

  it("hides a month an account already there has no record for", () => {
    const rows = prepareMonthlyInvestmentSummary([
      snapshot("a", "2026-10-31", 100),
      snapshot("b", "2026-10-31", 50),
      snapshot("a", "2026-11-30", 110),
      snapshot("a", "2026-12-31", 120),
      snapshot("b", "2026-12-31", 60),
    ]);
    expect(rows.map((r) => r.yearMonth)).toEqual(["2026-12", "2026-10"]);
  });

  it("keeps earlier months when an account is added later", () => {
    const rows = prepareMonthlyInvestmentSummary([
      snapshot("a", "2026-10-31", 100),
      snapshot("a", "2026-11-30", 110),
      snapshot("new", "2026-11-30", 40),
    ]);
    expect(rows.map((r) => [r.yearMonth, r.value])).toEqual([
      ["2026-11", 150],
      ["2026-10", 100],
    ]);
  });

  it("does not hide months for a deleted account's missing records", () => {
    const rows = prepareMonthlyInvestmentSummary(
      [
        snapshot("a", "2026-10-31", 100),
        snapshot("gone", "2026-10-31", 999),
        snapshot("a", "2026-11-30", 110),
      ],
      new Set(["a"])
    );
    expect(rows.map((r) => [r.yearMonth, r.value])).toEqual([
      ["2026-11", 110],
      ["2026-10", 100],
    ]);
  });

  it("leaves the comparison empty when the month before is hidden", () => {
    const [december] = prepareMonthlyInvestmentSummary([
      snapshot("a", "2026-10-31", 100),
      snapshot("b", "2026-10-31", 50),
      snapshot("a", "2026-11-30", 110),
      snapshot("a", "2026-12-31", 120),
      snapshot("b", "2026-12-31", 60),
    ]);
    expect(december).toMatchObject({ yearMonth: "2026-12", change: null, changeRate: null });
  });

  it("leaves the comparison empty when no account recorded the month before", () => {
    const [december] = prepareMonthlyInvestmentSummary([
      snapshot("a", "2026-10-31", 100),
      snapshot("a", "2026-12-31", 120),
    ]);
    expect(december).toMatchObject({ yearMonth: "2026-12", change: null, changeRate: null });
  });

  it("compares January with the December before", () => {
    const [january] = prepareMonthlyInvestmentSummary([
      snapshot("a", "2026-12-31", 100),
      snapshot("a", "2027-01-31", 110),
    ]);
    expect(january).toMatchObject({ yearMonth: "2027-01", change: 10 });
  });

  it("always shows the earliest month (every account there started that month)", () => {
    const rows = prepareMonthlyInvestmentSummary([
      snapshot("a", "2026-10-31", 100),
      snapshot("b", "2026-11-30", 50),
      snapshot("a", "2026-12-31", 110),
    ]);
    expect(rows.map((r) => r.yearMonth)).toEqual(["2026-10"]);
  });
});

describe("prepareMonthlyInvestmentSummary — which day the month's value is from", () => {
  it("keeps the last recorded day of the month", () => {
    const [november] = prepareMonthlyInvestmentSummary([
      snapshot("a", "2026-11-03", 100),
      snapshot("a", "2026-11-20", 120),
    ]);
    expect(november?.lastDate).toBe("2026-11-20");
  });

  it("says the value is from before the month's end when the last record is earlier than its last day", () => {
    const [october] = prepareMonthlyInvestmentSummary([snapshot("a", "2026-10-30", 120)]);
    expect(october?.beforeMonthEnd).toBe(true);
  });

  it("is at the month's end on its last day", () => {
    const [november] = prepareMonthlyInvestmentSummary([snapshot("a", "2026-11-30", 100)]);
    expect(november?.beforeMonthEnd).toBe(false);
  });

  it("takes the latest line of a day with several lines", () => {
    const [november] = prepareMonthlyInvestmentSummary([
      { subjectId: "a", occurredAt: "2026-11-30T05:00:00.000Z", totalValue: 100 },
      { subjectId: "a", occurredAt: "2026-11-30T06:00:00.000Z", totalValue: 130 },
      { subjectId: "a", occurredAt: "2026-11-30T01:00:00.000Z", totalValue: 90 },
    ]);
    expect(november?.value).toBe(130);
  });

  it("puts a line in the KST month (Dec 1 00:30 KST is still Nov 30 in UTC)", () => {
    const [december] = prepareMonthlyInvestmentSummary([
      { subjectId: "a", occurredAt: "2026-11-30T15:30:00.000Z", totalValue: 100 },
    ]);
    expect(december?.yearMonth).toBe("2026-12");
  });
});

describe("lastDayOfMonth", () => {
  it("is the month's last calendar day", () => {
    expect(lastDayOfMonth("2026-10")).toBe("2026-10-31");
    expect(lastDayOfMonth("2028-02")).toBe("2028-02-29");
  });
});
