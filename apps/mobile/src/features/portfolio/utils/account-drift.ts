import type { InvestmentItem } from "@mobile/features/investments/types/types";
import {
  type StockPricePoint,
  stockPriceKey,
} from "@mobile/features/investments/utils/use-stock-prices";
import type { PortfolioItem } from "@mobile/features/portfolio/types/types";
import { computeActualAllocation } from "./compute-actual-allocation";
import { computeDriftAlert, type DriftAlert } from "./compute-drift-alert";
import {
  computeRebalancingGap,
  portfolioStockValue,
  type RebalancingSummary,
} from "./compute-rebalancing-gap";

/**
 * 한 계좌의 보유·예수금(목표 0원)을 연결된 포트폴리오의 목표 비중과 비교한다 — 리밸런싱 대상은 계좌다.
 * 기준 금액은 목표 종목의 평가액 + 예수금 (목표에 없는 보유 종목은 뺀다, `portfolioStockValue`).
 * 목표 비중이 없거나, 값을 매길 게 없거나 마이너스 현금(미수)이 보유보다 커서 비중을 정할 수 없으면 null.
 */
export function accountDrift(
  account: InvestmentItem | undefined,
  portfolio: PortfolioItem,
  prices: Map<string, StockPricePoint>
): { summary: RebalancingSummary; drift: DriftAlert } | null {
  const actual = computeActualAllocation(account ? [account] : [], prices);
  const cashBalance = sumCash(account);
  if (portfolio.allocations.length === 0 || actual.totalStockValue + cashBalance <= 0) return null;

  const summary = computeRebalancingGap(
    portfolio.allocations,
    actual.perStock,
    portfolioStockValue(portfolio.allocations, actual.perStock),
    0,
    { cashBalance }
  );
  return { summary, drift: computeDriftAlert(summary, portfolio) };
}

/**
 * 기준을 벗어난 보유 종목 (`stockPriceKey`) — 계좌 상세 보유 종목 행의 `!`. 연결된 포트폴리오가 없거나,
 * 시세를 모르는 보유 종목이 있어 비중이 틀릴 수 있으면(포트폴리오 탭과 같은 규칙) 비어 있다.
 */
export function breachedHoldingKeys(
  account: InvestmentItem,
  portfolio: PortfolioItem | undefined,
  prices: Map<string, StockPricePoint>
): Set<string> {
  const keys = new Set<string>();
  if (!portfolio) return keys;
  const pricesKnown = (account.holdings ?? []).every(
    (h) => h.quantity <= 0 || prices.has(stockPriceKey(h.market, h.ticker))
  );
  if (!pricesKnown) return keys;
  for (const row of accountDrift(account, portfolio, prices)?.drift.breachedRows ?? []) {
    if (row.ticker) keys.add(stockPriceKey(row.market, row.ticker));
  }
  return keys;
}

/** 계좌의 예수금 합계 (원). 모든 현금 항목을 더한다. */
export function sumCash(account: InvestmentItem | undefined): number {
  return (account?.cashItems ?? []).reduce((sum, c) => sum + (c.amount || 0), 0);
}
