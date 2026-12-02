import type { InvestmentItem, StockHolding } from "@mobile/features/investments/types/types";
import {
  type StockPricePoint,
  stockPriceKey,
} from "@mobile/features/investments/utils/use-stock-prices";
import type { PortfolioAllocation, PortfolioItem } from "@mobile/features/portfolio/types/types";
import { describe, expect, it } from "vitest";
import { accountDrift } from "./account-drift";

function holding(ticker: string, quantity: number): StockHolding {
  return { id: ticker, market: "KOSPI", ticker, name: ticker, quantity };
}

function account(id: string, holdings: StockHolding[], cash = 0): InvestmentItem {
  return {
    id,
    accountName: id,
    country: "KR",
    accountKind: "isa",
    principal: 0,
    holdings,
    cashItems: cash !== 0 ? [{ id: `${id}-cash`, label: "예수금", amount: cash }] : [],
    color: "#000",
  };
}

function allocation(ticker: string, targetPercent: number): PortfolioAllocation {
  return { id: ticker, market: "KOSPI", ticker, name: ticker, targetPercent };
}

function portfolio(partial: Partial<PortfolioItem> & Pick<PortfolioItem, "id">): PortfolioItem {
  return {
    name: partial.id,
    color: "#111",
    allocations: [],
    accountIds: [],
    driftMode: "absolute",
    driftThresholdPercent: 5,
    goals: [],
    driftSince: null,
    createdAt: "",
    updatedAt: "",
    ...partial,
  };
}

const prices = new Map<string, StockPricePoint>([
  [
    stockPriceKey("KOSPI", "A"),
    { close: 1000, date: "2026-11-06", asOf: "2026-11-06T06:30:00.000Z", kind: "close" },
  ],
  [
    stockPriceKey("KOSPI", "B"),
    { close: 1000, date: "2026-11-06", asOf: "2026-11-06T06:30:00.000Z", kind: "close" },
  ],
]);

describe("accountDrift", () => {
  it("compares this account's weights with the targets, cash included", () => {
    const acc = account("acc-1", [holding("A", 60), holding("B", 30)], 10_000);
    const p = portfolio({ id: "p1", allocations: [allocation("A", 50), allocation("B", 50)] });

    const result = accountDrift(acc, p, prices);

    expect(result?.summary.rows.map((r) => [r.ticker, r.targetPercent, r.actualPercent])).toEqual([
      ["A", 50, 60],
      ["B", 50, 30],
    ]);
    expect(result?.summary.cashRow?.actualPercent).toBe(10);
  });

  it("finds the rows past the drift threshold", () => {
    const acc = account("acc-1", [holding("A", 60), holding("B", 40)]);
    const p = portfolio({ id: "p1", allocations: [allocation("A", 50), allocation("B", 50)] });

    expect(accountDrift(acc, p, prices)?.drift.breachedRows.map((r) => r.ticker)).toEqual([
      "A",
      "B",
    ]);
  });

  it("is null when the portfolio has no target weights", () => {
    const acc = account("acc-1", [holding("A", 10)]);
    expect(accountDrift(acc, portfolio({ id: "p1" }), prices)).toBeNull();
  });

  it("is null when there is nothing to weigh", () => {
    const acc = account("acc-1", []);
    const p = portfolio({ id: "p1", allocations: [allocation("A", 100)] });
    expect(accountDrift(acc, p, prices)).toBeNull();
  });
});
