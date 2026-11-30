import { describe, expect, it } from "vitest";
import type { InvestmentItem } from "../types/types";
import { liveAccountValue, withLiveValues } from "./live-account-value";
import type { StockPricePoint } from "./use-stock-prices";

function account(overrides: Partial<InvestmentItem> = {}): InvestmentItem {
  return {
    id: "acc",
    accountName: "계좌",
    country: "KR",
    accountKind: "isa",
    principal: 0,
    holdings: [
      {
        id: "h",
        market: "KOSPI",
        ticker: "A",
        name: "에이",
        quantity: 10,
      },
    ],
    cashItems: [{ id: "c", label: "예수금", amount: 5_000 }],
    color: "#000",
    ...overrides,
  };
}

const PRICES = new Map<string, StockPricePoint>([
  [
    "KOSPI:A",
    { close: 1_000, date: "2026-11-06", asOf: "2026-11-06T06:30:00.000Z", kind: "close" },
  ],
]);

describe("liveAccountValue", () => {
  it("values holdings at the current price plus cash", () => {
    expect(liveAccountValue(account(), PRICES)).toBe(15_000);
  });

  it("counts only cash when no holding has a price yet", () => {
    expect(liveAccountValue(account(), new Map())).toBe(5_000);
  });

  it("is 0 for an account with nothing to value", () => {
    expect(liveAccountValue(account({ holdings: [], cashItems: [] }), PRICES)).toBe(0);
  });
});

describe("withLiveValues", () => {
  it("attaches the live value to each account", () => {
    const [result] = withLiveValues([account()], PRICES);

    expect(result?.value).toBe(15_000);
  });
});
