import { describe, expect, it } from "vitest";
import type { PortfolioStockRow } from "./portfolio-stock-rows";
import { sortGapRows, sortPortfolioStockRows } from "./sort-portfolio-stock-rows";

function row(
  key: string,
  overrides: Partial<Omit<PortfolioStockRow, "key">> = {}
): PortfolioStockRow {
  return {
    key,
    market: "KOSPI",
    ticker: key,
    name: key,
    value: 0,
    percent: 0,
    targetPercent: 10,
    ...overrides,
  };
}

const keys = (rows: PortfolioStockRow[]) => rows.map((r) => r.key);

describe("sortPortfolioStockRows", () => {
  it("puts the largest drift first, whichever direction it goes (relative)", () => {
    const rows = [
      row("over", { targetPercent: 20, percent: 25 }), // +25%
      row("under", { targetPercent: 10, percent: 1 }), // -90%
      row("even", { targetPercent: 30, percent: 30 }), // 0%
    ];

    expect(keys(sortPortfolioStockRows(rows, "driftDesc", "relative"))).toEqual([
      "under",
      "over",
      "even",
    ]);
  });

  it("orders rows with the same drift by name", () => {
    const rows = [
      row("나", { targetPercent: 10, percent: 10 }),
      row("가", { targetPercent: 20, percent: 20 }),
    ];

    expect(keys(sortPortfolioStockRows(rows, "driftDesc", "relative"))).toEqual(["가", "나"]);
  });

  it("ranks drift by %p in absolute mode", () => {
    const rows = [
      row("small-target", { targetPercent: 10, percent: 1 }), // -9%p (-90%)
      row("big-target", { targetPercent: 50, percent: 38 }), // -12%p (-24%)
    ];

    expect(keys(sortPortfolioStockRows(rows, "driftDesc", "absolute"))).toEqual([
      "big-target",
      "small-target",
    ]);
  });

  it("ranks a holding outside the target by its own weight", () => {
    const rows = [
      row("target", { targetPercent: 20, percent: 22 }), // +10%
      row("outside", { targetPercent: null, percent: 15 }), // 목표 0 → +15
    ];

    expect(keys(sortPortfolioStockRows(rows, "driftDesc", "relative"))).toEqual([
      "outside",
      "target",
    ]);
  });

  it("sorts by value in both directions", () => {
    const rows = [
      row("mid", { value: 200 }),
      row("low", { value: 100 }),
      row("high", { value: 300 }),
    ];

    expect(keys(sortPortfolioStockRows(rows, "evalDesc", "relative"))).toEqual([
      "high",
      "mid",
      "low",
    ]);
    expect(keys(sortPortfolioStockRows(rows, "evalAsc", "relative"))).toEqual([
      "low",
      "mid",
      "high",
    ]);
  });

  it("sorts names in Korean order", () => {
    const rows = [
      row("b", { name: "삼성전자" }),
      row("a", { name: "KODEX 200" }),
      row("c", { name: "가온" }),
    ];

    expect(keys(sortPortfolioStockRows(rows, "nameAsc", "relative"))).toEqual(["c", "b", "a"]);
    expect(keys(sortPortfolioStockRows(rows, "nameDesc", "relative"))).toEqual(["a", "b", "c"]);
  });

  it("does not change the input array", () => {
    const rows = [row("low", { value: 1 }), row("high", { value: 2 })];
    sortPortfolioStockRows(rows, "evalDesc", "relative");

    expect(keys(rows)).toEqual(["low", "high"]);
  });
});

function gapRow(name: string, targetPercent: number, actualPercent: number, actualValue = 0) {
  return {
    allocationId: name,
    market: "KOSPI",
    ticker: name,
    name,
    targetPercent,
    actualPercent,
    gapPercent: targetPercent - actualPercent,
    targetValue: 0,
    actualValue,
    gapValue: 0,
    action: "hold" as const,
  };
}

describe("sortGapRows", () => {
  it("puts the largest drift first, whichever direction it goes", () => {
    const rows = [gapRow("가", 20, 21), gapRow("나", 20, 10), gapRow("다", 20, 26)];
    expect(sortGapRows(rows, "driftDesc", "absolute").map((r) => r.name)).toEqual([
      "나",
      "다",
      "가",
    ]);
  });

  it("sorts by current value", () => {
    const rows = [gapRow("가", 10, 10, 100), gapRow("나", 10, 10, 300), gapRow("다", 10, 10, 200)];
    expect(sortGapRows(rows, "evalDesc", "absolute").map((r) => r.name)).toEqual([
      "나",
      "다",
      "가",
    ]);
  });

  it("sorts by name", () => {
    const rows = [gapRow("다", 10, 10), gapRow("가", 10, 10), gapRow("나", 10, 10)];
    expect(sortGapRows(rows, "nameAsc", "absolute").map((r) => r.name)).toEqual(["가", "나", "다"]);
  });
});
