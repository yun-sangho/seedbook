/**
 * 계정 설정(`AccountPreferences`, `user_preference`)으로 저장하는 목록 정렬 옵션. 앱 화면의 정렬 함수와 서버의
 * 설정 검증이 같이 쓴다. 보유 종목 정렬은 `holdings-sort.ts`.
 */

/** 계좌 목록 정렬. */
export const ACCOUNT_SORT_OPTION_VALUES = ["evalDesc", "evalAsc"] as const;

export type AccountSortOption = (typeof ACCOUNT_SORT_OPTION_VALUES)[number];

/** 기본값 — 평가액 높은 순. */
export const DEFAULT_ACCOUNT_SORT_OPTION: AccountSortOption = "evalDesc";

/** 포트폴리오 현황 "종목별" 정렬. 계정 설정(`user_preference.portfolioStockSortOption`)에 저장한다. */
export const PORTFOLIO_STOCK_SORT_OPTION_VALUES = [
  "driftDesc",
  "evalDesc",
  "evalAsc",
  "nameAsc",
  "nameDesc",
] as const;

export type PortfolioStockSortOption = (typeof PORTFOLIO_STOCK_SORT_OPTION_VALUES)[number];

export const DEFAULT_PORTFOLIO_STOCK_SORT_OPTION: PortfolioStockSortOption = "driftDesc";

/**
 * 진행 중 리밸런싱의 매매 정렬.
 * - `nameAsc` / `nameDesc`: 종목명 오름 / 내림차순 — 한글을 영문보다 큰 값으로 본다
 * - `evalDesc` / `evalAsc`: 평가액(지금 보유 수량 × 시작 시점 기준 가격) 높은 / 낮은 순
 */
export type RebalancingTaskSort = "nameAsc" | "nameDesc" | "evalDesc" | "evalAsc";

export const DEFAULT_REBALANCING_TASK_SORT: RebalancingTaskSort = "nameDesc";

const TASK_SORTS: readonly RebalancingTaskSort[] = ["nameDesc", "nameAsc", "evalDesc", "evalAsc"];

/** 서버·저장소에서 읽은 값이 정렬 옵션인지 (없어진 옵션이나 다른 값은 거른다). */
export function isRebalancingTaskSort(value: unknown): value is RebalancingTaskSort {
  return typeof value === "string" && (TASK_SORTS as readonly string[]).includes(value);
}
