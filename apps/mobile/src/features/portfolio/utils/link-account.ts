import { useInvestmentStore } from "@mobile/features/investments/stores/investment-store";
import {
  type NewAllocation,
  usePortfolioStore,
} from "@mobile/features/portfolio/stores/portfolio-store";

type StockRef = { market: string; ticker: string; name: string };

const keyOf = ({ market, ticker }: { market: string; ticker: string }) => `${market}:${ticker}`;

/** 포트폴리오 종목 중 계좌에 없는 것을 0주로 더한다 — 연결한 계좌와 포트폴리오의 종목이 맞게. */
export function fillPortfolioStocks(accountId: string, allocations: readonly StockRef[]) {
  const { investments, addStockHolding } = useInvestmentStore.getState();
  const account = investments.find((inv) => inv.id === accountId);
  if (!account) return;
  const held = new Set((account.holdings ?? []).map(keyOf));
  for (const { market, ticker, name } of allocations) {
    if (held.has(keyOf({ market, ticker }))) continue;
    addStockHolding(accountId, { market, ticker, name, quantity: 0 });
  }
}

/**
 * 계좌를 포트폴리오에 연결한다 (다른 포트폴리오에 연결돼 있었으면 옮긴다). 포트폴리오에 있는데 계좌에 없는
 * 종목은 0주로 더한다. 이미 이 포트폴리오에 연결돼 있으면 아무것도 하지 않는다.
 */
export function linkAccountToPortfolio(portfolioId: string, accountId: string) {
  const { portfolios, toggleAccountLink } = usePortfolioStore.getState();
  const portfolio = portfolios.find((p) => p.id === portfolioId);
  if (!portfolio || portfolio.accountIds.includes(accountId)) return;
  toggleAccountLink(portfolioId, accountId);
  fillPortfolioStocks(accountId, portfolio.allocations);
}

/**
 * 포트폴리오 종목을 통째로 저장한다 (종목 추가·비중 수정). 새로 담은 종목이 연결된 계좌에 없으면 0주로 더한다.
 */
export function saveAllocations(portfolioId: string, allocations: NewAllocation[]) {
  const { portfolios, replaceAllocations } = usePortfolioStore.getState();
  const portfolio = portfolios.find((p) => p.id === portfolioId);
  if (!portfolio) return;
  replaceAllocations(portfolioId, allocations);
  for (const accountId of portfolio.accountIds) fillPortfolioStocks(accountId, allocations);
}
