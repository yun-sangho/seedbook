import type { InvestmentItem, StockHolding } from "@mobile/features/investments/types/types";
import { describe, expect, it } from "vitest";
import { stocksOutsidePortfolio } from "./link-eligibility";

const holding = (ticker: string, name: string): StockHolding => ({
  id: ticker,
  market: "KOSPI",
  ticker,
  name,
  quantity: 1,
});

const account = (holdings: StockHolding[]): InvestmentItem => ({
  id: "acc-1",
  accountName: "ISA",
  country: "KR",
  accountKind: "isa",
  principal: 0,
  holdings,
  cashItems: [],
  color: "#000",
});

const stock = (ticker: string) => ({ market: "KOSPI", ticker });

describe("stocksOutsidePortfolio", () => {
  it("is empty for an account with no stocks", () => {
    expect(stocksOutsidePortfolio(account([]), [])).toEqual([]);
  });

  it("is empty when every stock of the account is in the portfolio", () => {
    expect(
      stocksOutsidePortfolio(account([holding("A", "에이")]), [stock("A"), stock("B")])
    ).toEqual([]);
  });

  it("lists the account's stocks the portfolio does not have", () => {
    const outside = stocksOutsidePortfolio(account([holding("A", "에이"), holding("B", "비")]), [
      stock("A"),
    ]);
    expect(outside.map((h) => h.ticker)).toEqual(["B"]);
  });

  it("tells the same ticker apart by market", () => {
    const outside = stocksOutsidePortfolio(account([holding("A", "에이")]), [
      { market: "KOSDAQ", ticker: "A" },
    ]);
    expect(outside.map((h) => h.ticker)).toEqual(["A"]);
  });
});
