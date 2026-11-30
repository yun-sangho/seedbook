import { describe, expect, it } from "vitest";
import type { InvestmentItem } from "../types/types";
import { normalizeInvestment } from "./normalize-investment";

const item: InvestmentItem = {
  id: "acc-1",
  accountName: "ISA 계좌 1",
  country: "KR",
  accountKind: "isa",
  principal: 1000,
  holdings: [
    {
      id: "h-1",
      market: "KOSPI",
      ticker: "005930",
      name: "삼성전자",
      quantity: 1.5,
    },
  ],
  cashItems: [{ id: "c-1", label: "예수금", amount: 50 }],
  color: "#3b82f6",
};

describe("normalizeInvestment", () => {
  // persist 는 JSON 으로 직렬화한다 — 메모리의 NaN 은 저장 직전에 null 이 된다.
  const broken = (patch: Record<string, unknown>) => ({ ...item, ...patch }) as InvestmentItem;

  it("turns a NaN principal into 0", () => {
    expect(normalizeInvestment(broken({ principal: Number.NaN })).principal).toBe(0);
  });

  it("turns a missing principal into 0", () => {
    expect(normalizeInvestment(broken({ principal: null })).principal).toBe(0);
  });

  it("fixes NaN quantities and cash amounts", () => {
    const normalized = normalizeInvestment(
      broken({
        holdings: [{ ...item.holdings[0], quantity: null }],
        cashItems: [{ ...item.cashItems[0], amount: Number.NaN }],
      })
    );

    expect(normalized.holdings[0]?.quantity).toBe(0);
    expect(normalized.cashItems[0]?.amount).toBe(0);
  });

  it("leaves a valid account as it is, including fields it does not know", () => {
    const withUnknown = { ...item, futureField: "x" } as InvestmentItem;

    expect(normalizeInvestment(withUnknown)).toEqual(withUnknown);
  });
});
