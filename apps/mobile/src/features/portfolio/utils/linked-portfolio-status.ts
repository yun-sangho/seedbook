import type { InvestmentItem } from "@mobile/features/investments/types/types";
import type { StockPricePoint } from "@mobile/features/investments/utils/use-stock-prices";
import type { PortfolioItem } from "@mobile/features/portfolio/types/types";
import { accountDrift, sumCash } from "./account-drift";

export type LinkedPortfolioState = "needs-rebalancing" | "ok" | "unknown";

export interface LinkedPortfolioStatus {
  portfolioId: string;
  name: string;
  color: string;
  /**
   * - `needs-rebalancing`: |이격률| 이 임계값을 넘는 종목이 있음 (`driftMode` 기준)
   * - `ok`: 임계값 이내
   * - `unknown`: 목표 종목이 없거나 시세 있는 보유·예수금이 없어 판단 불가
   */
  state: LinkedPortfolioState;
  breachedCount: number;
  maxAbsGapPercent: number;
}

/**
 * 한 투자 계좌에 연결된 포트폴리오와 그 리밸런싱 필요 여부. 연결이 없으면 `null`.
 * (한 계좌는 하나의 포트폴리오에만 연결된다 — `portfolio-links.ts`.)
 *
 * 리밸런싱 대상은 계좌다 — 포트폴리오가 여러 계좌에 연결돼 있어도 이 계좌의
 * 보유와 예수금(목표 0원)으로 목표 비중 대비 이격을 판정한다.
 */
export function linkedPortfolioStatus(
  accountId: string,
  portfolios: PortfolioItem[],
  investments: InvestmentItem[],
  prices: Map<string, StockPricePoint>
): LinkedPortfolioStatus | null {
  const portfolio = portfolios.find((p) => p.accountIds.includes(accountId));
  if (!portfolio) return null;

  const base = { portfolioId: portfolio.id, name: portfolio.name, color: portfolio.color };
  const account = investments.find((inv) => inv.id === accountId);
  const result = accountDrift(account, portfolio, prices);
  if (!result) return { ...base, state: "unknown", breachedCount: 0, maxAbsGapPercent: 0 };
  return {
    ...base,
    state: result.drift.hasBreach ? "needs-rebalancing" : "ok",
    breachedCount: result.drift.breachedRows.length,
    maxAbsGapPercent: result.drift.maxAbsGapPercent,
  };
}

/** 계좌의 예수금 합계 — `account-drift.ts` 에 있다 (리밸런싱 화면이 여기서 가져다 쓴다). */
export { sumCash };
