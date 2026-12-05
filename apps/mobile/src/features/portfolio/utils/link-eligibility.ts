import type { InvestmentItem, StockHolding } from "@mobile/features/investments/types/types";

/** 종목을 알아보는 값 (시장 + 종목 코드). */
type StockId = { market: string; ticker: string };

const stockKeyOf = ({ market, ticker }: StockId) => `${market}:${ticker}`;

/**
 * 계좌의 보유 종목 중 포트폴리오 종목에 없는 것. 포트폴리오에는 이것이 없는 계좌만 연결한다 — 연결된 계좌와
 * 포트폴리오의 종목이 늘 맞도록, 연결된 계좌는 종목을 더하거나 빼지 못하고 포트폴리오도 종목을 빼지 못한다.
 */
export function stocksOutsidePortfolio(
  account: InvestmentItem,
  allocations: readonly StockId[]
): StockHolding[] {
  const inPortfolio = new Set(allocations.map(stockKeyOf));
  return (account.holdings ?? []).filter((h) => !inPortfolio.has(stockKeyOf(h)));
}
