import { type TotalValueRecord, totalValueRecord } from "@seedbook/domain/v1/value-record";
import { describe, expect, it } from "vitest";
import { dailyTotalRows, monthlyTotalRows } from "./total-value-rows";

const day = (date: string, value: number, principal = 1_000): TotalValueRecord =>
  totalValueRecord(date, `${date}T14:59:00.000Z`, { investments: { value, principal } });

describe("dailyTotalRows", () => {
  it("returns no rows when nothing is recorded yet", () => {
    expect(dailyTotalRows([])).toEqual([]);
  });

  it("lists the latest day first with the change from the previous recorded day", () => {
    const rows = dailyTotalRows([day("2026-12-01", 1_000), day("2026-12-02", 1_100)]);

    expect(rows.map((r) => [r.key, r.value, r.change, r.changeRate])).toEqual([
      ["2026-12-02", 1_100, 100, 10],
      ["2026-12-01", 1_000, null, null],
    ]);
  });

  it("compares with the last recorded day when the app was not opened in between", () => {
    const rows = dailyTotalRows([day("2026-12-01", 1_000), day("2026-12-05", 900)]);

    expect(rows[0]).toMatchObject({ key: "2026-12-05", change: -100, changeRate: -10 });
  });

  it("has no change rate when the previous total was 0원", () => {
    const rows = dailyTotalRows([day("2026-12-01", 0), day("2026-12-02", 500)]);

    expect(rows[0]).toMatchObject({ change: 500, changeRate: null });
  });

  it("keeps the principal of each day", () => {
    expect(dailyTotalRows([day("2026-12-01", 1_200, 1_000)])[0]?.principal).toBe(1_000);
  });
});

describe("monthlyTotalRows", () => {
  it("takes the last recorded day of each month, latest month first", () => {
    const rows = monthlyTotalRows([
      day("2026-10-30", 800),
      day("2026-11-03", 900),
      day("2026-11-28", 1_000),
      day("2026-12-02", 1_200),
    ]);

    expect(rows.map((r) => [r.key, r.date, r.value, r.change])).toEqual([
      ["2026-12", "2026-12-02", 1_200, 200],
      ["2026-11", "2026-11-28", 1_000, 200],
      ["2026-10", "2026-10-30", 800, null],
    ]);
  });
});
