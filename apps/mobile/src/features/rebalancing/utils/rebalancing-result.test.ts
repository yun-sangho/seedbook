import type { InvestmentItem, StockHolding } from "@mobile/features/investments/types/types";
import type { PortfolioAllocation } from "@mobile/features/portfolio/types/types";
import { describe, expect, it } from "vitest";
import {
  accountFixture,
  filledOrder,
  holdFixture,
  sessionFixture,
  taskFixture,
} from "../testing/fixtures";
import {
  computeRebalancingResult,
  type QuantityChange,
  resultPricesFor,
  sessionResult,
} from "./rebalancing-result";

function holding(ticker: string, quantity: number): StockHolding {
  return {
    id: `h-${ticker}`,
    market: "KOSPI",
    ticker,
    name: `종목 ${ticker}`,
    quantity,
  };
}

function account(holdings: StockHolding[], cash = 0): InvestmentItem {
  return {
    id: "acc",
    accountName: "연금",
    country: "KR",
    accountKind: "isa",
    principal: 0,
    holdings,
    cashItems: cash > 0 ? [{ id: "c", label: "예수금", amount: cash }] : [],
    color: "#000",
  };
}

function allocation(ticker: string, targetPercent: number): PortfolioAllocation {
  return {
    id: `a-${ticker}`,
    market: "KOSPI",
    ticker,
    name: `목표 ${ticker}`,
    targetPercent,
  };
}

function change(ticker: string, before: number, after: number): QuantityChange {
  return { task: { market: "KOSPI", ticker }, before, after };
}

describe("computeRebalancingResult", () => {
  it("shows each portfolio stock's quantity and share of stocks plus cash", () => {
    const result = computeRebalancingResult(
      account([holding("A", 3), holding("B", 1)], 1_000),
      [allocation("A", 60), allocation("B", 40)],
      new Map([
        ["KOSPI:A", 2_000],
        ["KOSPI:B", 3_000],
      ]),
      []
    );

    // 6,000 + 3,000 + 1,000 = 10,000
    expect(result).toEqual({
      holdings: [
        {
          market: "KOSPI",
          ticker: "A",
          name: "종목 A",
          quantity: 3,
          change: 0,
          percent: 60,
          targetPercent: 60,
        },
        {
          market: "KOSPI",
          ticker: "B",
          name: "종목 B",
          quantity: 1,
          change: 0,
          percent: 30,
          targetPercent: 40,
        },
      ],
      cash: 1_000,
      // 반영 전 예수금을 주지 않으면 지금 예수금과 같다고 본다.
      cashBefore: 1_000,
      cashPercent: 10,
    });
  });

  it("records how many shares each trade added or removed", () => {
    const result = computeRebalancingResult(
      account([holding("A", 13), holding("B", 15)]),
      [allocation("A", 50), allocation("B", 50)],
      new Map(),
      [change("A", 10, 13), change("B", 20, 15)]
    );

    expect(result.holdings.map((h) => h.change)).toEqual([3, -5]);
  });

  it("adds up several trades of the same stock", () => {
    const result = computeRebalancingResult(
      account([holding("A", 12)]),
      [allocation("A", 100)],
      new Map(),
      [change("A", 10, 13), change("A", 13, 12)]
    );

    expect(result.holdings[0]?.change).toBe(2);
  });

  it("keeps a target stock the account does not hold as 0 shares and 0%", () => {
    const result = computeRebalancingResult(
      account([holding("A", 1)]),
      [allocation("A", 50), allocation("B", 50)],
      new Map([["KOSPI:A", 1_000]]),
      []
    );

    expect(result.holdings[1]).toMatchObject({ name: "목표 B", quantity: 0, percent: 0 });
  });

  it("leaves out holdings that are not in the portfolio", () => {
    const result = computeRebalancingResult(
      account([holding("A", 1), holding("OUT", 100)]),
      [allocation("A", 100)],
      new Map([
        ["KOSPI:A", 1_000],
        ["KOSPI:OUT", 1_000],
      ]),
      []
    );

    expect(result.holdings.map((h) => h.ticker)).toEqual(["A"]);
    expect(result.holdings[0]?.percent).toBe(100);
  });

  it("lists a stock that appears twice in the portfolio once", () => {
    const result = computeRebalancingResult(
      account([holding("A", 1)]),
      [allocation("A", 50), { ...allocation("A", 50), id: "a-A-2" }],
      new Map([["KOSPI:A", 1_000]]),
      []
    );

    expect(result.holdings).toHaveLength(1);
  });

  it("sums holdings of the same stock split across several rows", () => {
    const result = computeRebalancingResult(
      account([holding("A", 2), { ...holding("A", 3), id: "h-A-2" }]),
      [allocation("A", 100)],
      new Map([["KOSPI:A", 1_000]]),
      []
    );

    expect(result.holdings[0]?.quantity).toBe(5);
  });

  it("gives a held stock without a price a null share, excluded from the total", () => {
    const result = computeRebalancingResult(
      account([holding("A", 1), holding("B", 1)], 1_000),
      [allocation("A", 50), allocation("B", 50)],
      new Map([["KOSPI:A", 1_000]]),
      []
    );

    expect(result.holdings[0]?.percent).toBe(50);
    expect(result.holdings[1]?.percent).toBeNull();
  });

  it("returns null shares when nothing has value", () => {
    const result = computeRebalancingResult(account([]), [allocation("A", 100)], new Map(), []);

    expect(result.holdings[0]?.percent).toBeNull();
    expect(result.cashPercent).toBeNull();
  });

  it("records the account's total cash before the rebalancing when given", () => {
    const result = computeRebalancingResult(
      account([holding("A", 3)], 1_000),
      [allocation("A", 100)],
      new Map([["KOSPI:A", 2_000]]),
      [],
      { cashBefore: 7_000 }
    );

    expect(result).toMatchObject({ cash: 1_000, cashBefore: 7_000 });
  });
});

describe("sessionResult", () => {
  // 시작: A 10주·B 0주·C 4주, 예수금 10,000원. A 2주를 1,000원에 팔고 B 3주를 2,000원에 샀다.
  const applied = sessionFixture({
    status: "completed",
    endedAt: "2026-11-02T00:00:00.000Z",
    accounts: [accountFixture({ startCash: 10_000, tradableAmount: 10_000, applied: true })],
    tasks: [
      taskFixture({
        id: "A",
        action: "sell",
        targetPercent: 50,
        startQuantity: 10,
        price: 1_100,
        quantity: 2,
        resultPrice: 1_000,
        orders: [filledOrder(2, 1_000)],
      }),
      taskFixture({
        id: "B",
        targetPercent: 30,
        startQuantity: 0,
        price: 2_000,
        quantity: 3,
        resultPrice: 2_000,
        orders: [filledOrder(3, 2_000)],
      }),
    ],
    holds: [holdFixture({ id: "C", targetPercent: 20, startQuantity: 4, resultPrice: 500 })],
  });

  it("replays the fills on the start snapshot, in target order", () => {
    const result = sessionResult(applied);

    expect(result?.holdings.map((h) => [h.ticker, h.quantity, h.change, h.targetPercent])).toEqual([
      ["A", 8, -2, 50],
      ["B", 3, 3, 30],
      ["C", 4, 0, 20],
    ]);
    expect(result).toMatchObject({ cash: 6_000, cashBefore: 10_000 });
  });

  it("weighs stocks plus cash with the prices kept when it was applied", () => {
    // 8,000 + 6,000 + 2,000 + 6,000 = 22,000
    const result = sessionResult(applied);

    expect(result?.holdings[0]?.percent).toBeCloseTo((8_000 / 22_000) * 100);
    expect(result?.holdings[2]?.percent).toBeCloseTo((2_000 / 22_000) * 100);
    expect(result?.cashPercent).toBeCloseTo((6_000 / 22_000) * 100);
  });

  it("is null when the rebalancing was not applied to the account", () => {
    const notApplied = { ...applied, accounts: [accountFixture({ applied: false })] };

    expect(sessionResult(notApplied)).toBeNull();
  });
});

describe("resultPricesFor", () => {
  it("uses the fill price for trades, the start price for untraded ones and the live price for holds", () => {
    const session = sessionFixture({
      tasks: [
        taskFixture({ id: "sold", ticker: "S", price: 1_100, orders: [filledOrder(2, 1_000)] }),
        taskFixture({ id: "left", ticker: "L", price: 3_000 }),
      ],
      holds: [
        holdFixture({ id: "kept", ticker: "K", price: 400 }),
        holdFixture({ id: "unknown", ticker: "U", price: 700 }),
      ],
    });

    const prices = resultPricesFor(session, new Map([["KOSPI:K", 500]]));

    expect(Object.fromEntries(prices)).toEqual({
      sold: 1_000,
      left: 3_000,
      kept: 500,
      unknown: 700,
    });
  });
});
