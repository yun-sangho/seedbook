import { sortByHoldingsOption } from "@mobile/features/investments/utils/sort-holdings";
import type { DriftMode } from "@mobile/features/portfolio/types/types";
import type { PortfolioStockSortOption } from "@seedbook/domain/sort-options";
import type { RebalancingGapRow } from "./compute-rebalancing-gap";
import { driftPercent } from "./drift-percent";
import type { PortfolioStockRow } from "./portfolio-stock-rows";

const nameCollator = new Intl.Collator("ko");

/** 종목 행의 이격률. 목표에 없는 보유 종목은 목표 0% 로 본다 (→ 보유 비중이 그대로 이격). */
export function stockRowDrift(row: PortfolioStockRow, mode: DriftMode): number {
  return driftPercent({ targetPercent: row.targetPercent ?? 0, actualPercent: row.percent }, mode);
}

/**
 * 종목별 행을 정렬한 새 배열 (안정 정렬). 이격 큰 순은 방향(+/−)과 상관없이 |이격률| 이 큰 것부터, 같으면 이름 순.
 * 평가액·이름 순은 보유 종목 정렬과 같은 규칙(한국어 이름 순서)을 쓴다.
 */
export function sortPortfolioStockRows(
  rows: readonly PortfolioStockRow[],
  option: PortfolioStockSortOption,
  mode: DriftMode
): PortfolioStockRow[] {
  if (option === "driftDesc") {
    return [...rows].sort(
      (a, b) =>
        Math.abs(stockRowDrift(b, mode)) - Math.abs(stockRowDrift(a, mode)) ||
        nameCollator.compare(a.name || a.ticker, b.name || b.ticker)
    );
  }
  return sortByHoldingsOption(rows, option, (row) => ({
    name: row.name || row.ticker,
    price: null,
    value: row.value,
  }));
}

/**
 * 계좌의 비중 비교 행(`RebalancingGapRow`)을 정렬한 새 배열 — 규칙은 `sortPortfolioStockRows` 와 같다
 * (기준에서 먼 순은 |이격률| 큰 것부터, 평가액은 지금 평가액).
 */
export function sortGapRows(
  rows: readonly RebalancingGapRow[],
  option: PortfolioStockSortOption,
  mode: DriftMode
): RebalancingGapRow[] {
  if (option === "driftDesc") {
    return [...rows].sort(
      (a, b) =>
        Math.abs(driftPercent(b, mode)) - Math.abs(driftPercent(a, mode)) ||
        nameCollator.compare(a.name || a.ticker, b.name || b.ticker)
    );
  }
  return sortByHoldingsOption(rows, option, (row) => ({
    name: row.name || row.ticker,
    price: null,
    value: row.actualValue,
  }));
}
