import { describe, expect, it } from "vitest";
import { MAX_PRICE_ITEMS, parsePriceItems } from "./stock-prices";

describe("parsePriceItems", () => {
  it("keeps real KRX codes, including the newer ones with letters", () => {
    expect(
      parsePriceItems([
        { market: "KOSPI", ticker: "005930" },
        { market: "KOSDAQ", ticker: "0001A0" },
      ])
    ).toEqual([
      { market: "KOSPI", ticker: "005930" },
      { market: "KOSDAQ", ticker: "0001A0" },
    ]);
  });

  it("drops tickers that are not a stock code instead of failing the whole request", () => {
    expect(
      parsePriceItems([
        { market: "KOSPI", ticker: "005930" },
        { market: "KOSPI", ticker: "../../x" },
        { market: "KOSPI", ticker: "005930,000660" },
        { market: "KOSPI", ticker: "00593" },
        { market: "KOSPI", ticker: "abcdef" },
        { market: "KOSPI", ticker: "" },
      ])
    ).toEqual([{ market: "KOSPI", ticker: "005930" }]);
  });

  it("drops the same stock asked twice", () => {
    const item = { market: "KOSPI", ticker: "005930" };
    expect(parsePriceItems([item, { ...item }])).toEqual([item]);
  });

  it(`asks for at most ${MAX_PRICE_ITEMS} stocks`, () => {
    const items = Array.from({ length: MAX_PRICE_ITEMS + 5 }, (_, i) => ({
      market: "KOSPI",
      ticker: String(i).padStart(6, "0"),
    }));
    expect(parsePriceItems(items)).toHaveLength(MAX_PRICE_ITEMS);
  });

  it.each([
    ["items that are not a list", "005930"],
    ["no items", undefined],
    ["an item that is not an object", ["005930"]],
    ["an item without a string ticker", [{ market: "KOSPI", ticker: 5930 }]],
    ["an item without a market", [{ ticker: "005930" }]],
  ])("rejects %s", (_, items) => {
    expect(parsePriceItems(items)).toBeNull();
  });
});
