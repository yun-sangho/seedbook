import type { InvestmentItem } from "@mobile/features/investments/types/types";
import {
  type StockPricePoint,
  stockPriceKey,
} from "@mobile/features/investments/utils/use-stock-prices";
import type { PortfolioAllocation } from "@mobile/features/portfolio/types/types";
import { computeActualAllocation } from "./compute-actual-allocation";

export interface PortfolioStockRow {
  key: string;
  market: string;
  ticker: string;
  name: string;
  /** 연결 계좌 전체의 평가금액 합 (원). 시세가 없으면 0 */
  value: number;
  /** 연결 계좌 주식 평가금액 합 대비 비중 (%) */
  percent: number;
  /** 포트폴리오 목표 비중 (%). 목표에 없는 보유 종목이면 null */
  targetPercent: number | null;
}

/**
 * 포트폴리오 현황의 종목별 행. 목표 종목과 연결 계좌의 보유 종목을 합쳐
 * 평가금액이 큰 순으로 돌려준다 (같은 금액이면 목표 종목 순서 → 보유 순서).
 */
export function portfolioStockRows(
  allocations: PortfolioAllocation[],
  accounts: InvestmentItem[],
  prices: Map<string, StockPricePoint>
): PortfolioStockRow[] {
  const actual = computeActualAllocation(accounts, prices);
  const rows = new Map<string, PortfolioStockRow>();

  const add = (market: string, ticker: string, name: string, targetPercent: number | null) => {
    const key = stockPriceKey(market, ticker);
    if (rows.has(key)) return;
    const held = actual.perStock.get(key);
    rows.set(key, {
      key,
      market,
      ticker,
      name,
      value: held?.value ?? 0,
      percent: held?.percent ?? 0,
      targetPercent,
    });
  };

  for (const a of allocations) {
    if (a.market && a.ticker) add(a.market, a.ticker, a.name, a.targetPercent);
  }
  for (const inv of accounts) {
    for (const h of inv.holdings ?? []) {
      if (h.market && h.ticker && h.quantity > 0) add(h.market, h.ticker, h.name, null);
    }
  }

  return [...rows.values()].sort((a, b) => b.value - a.value);
}

/** 포트폴리오 상세 "종목" 탭의 행 — 목표 종목이면 비중을 고칠 수 있게 그 목표 비중 id 를 단다. */
export interface PortfolioStockListRow extends PortfolioStockRow {
  /** 목표 비중 id. 목표에 없는 보유 종목이면 null (고칠 목표가 없다). */
  allocationId: string | null;
}

/**
 * 종목별 행(정렬된 순서 그대로)에 목표 비중 id 를 붙인다. 종목을 아직 고르지 않은 목표 비중은
 * 종목별 행에 없으므로 끝에 더해 그대로 고칠 수 있게 한다.
 */
export function withAllocationIds(
  rows: readonly PortfolioStockRow[],
  allocations: readonly PortfolioAllocation[]
): PortfolioStockListRow[] {
  const idByKey = new Map(
    allocations
      .filter((a) => a.market && a.ticker)
      .map((a) => [stockPriceKey(a.market, a.ticker), a.id] as const)
  );
  const listed: PortfolioStockListRow[] = rows.map((row) => ({
    ...row,
    allocationId: idByKey.get(row.key) ?? null,
  }));
  for (const a of allocations) {
    if (a.market && a.ticker) continue;
    listed.push({
      key: a.id,
      market: a.market,
      ticker: a.ticker,
      name: a.name,
      value: 0,
      percent: 0,
      targetPercent: a.targetPercent,
      allocationId: a.id,
    });
  }
  return listed;
}
