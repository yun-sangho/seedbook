import { listOf, finiteNumber as num, text } from "@mobile/lib/sync/normalize-values";
import type { CashItem, InvestmentItem, StockHolding } from "../types/types";

const normalizeHolding = (h: StockHolding): StockHolding => ({
  ...h,
  id: text(h.id),
  market: text(h.market),
  ticker: text(h.ticker),
  name: text(h.name),
  quantity: num(h.quantity),
});

const normalizeCash = (c: CashItem): CashItem => ({
  ...c,
  id: text(c.id),
  label: text(c.label),
  amount: num(c.amount),
});

/** 저장 전 값 정리 — 레코드 정의가 받는 값으로 (NaN·null → 0 등). 모르는 필드는 남긴다. */
export function normalizeInvestment(item: InvestmentItem): InvestmentItem {
  return {
    ...item,
    accountName: text(item.accountName),
    accountKind: (text(item.accountKind) || "general") as InvestmentItem["accountKind"],
    principal: num(item.principal),
    color: text(item.color),
    holdings: listOf(item.holdings).map(normalizeHolding),
    cashItems: listOf(item.cashItems).map(normalizeCash),
  };
}
