import { MAX_TOTAL_PERCENT } from "@mobile/features/portfolio/types/constants";
import type { PortfolioAllocation } from "@mobile/features/portfolio/types/types";
import { m } from "@seedbook/domain/copy";

export type AllocationValidationCode =
  | "OK"
  | "SUM_EXCEEDS_100"
  | "DUPLICATE_TICKER"
  | "NEGATIVE_PERCENT"
  | "MISSING_TICKER"
  | "UNDER_100";

export interface AllocationValidationResult {
  code: AllocationValidationCode;
  totalPercent: number;
  duplicates: string[]; // "MARKET:TICKER" 형태
  message: string;
}

const allocationKey = (a: Pick<PortfolioAllocation, "market" | "ticker">) =>
  `${a.market}:${a.ticker}`;

function findDuplicateKeys(allocations: PortfolioAllocation[]): string[] {
  const seen = new Set<string>();
  const dupes = new Set<string>();
  for (const a of allocations) {
    if (!a.market || !a.ticker) continue; // 미선택 항목은 중복 판정에서 제외
    const key = allocationKey(a);
    if (seen.has(key)) dupes.add(key);
    seen.add(key);
  }
  return Array.from(dupes);
}

const MESSAGES: Record<AllocationValidationCode, (ctx: { totalPercent: number }) => string> = {
  OK: () => m.portfolios_allocation_check_ok(),
  SUM_EXCEEDS_100: ({ totalPercent }) =>
    m.portfolios_allocation_check_over({
      total: totalPercent.toFixed(1),
      max: MAX_TOTAL_PERCENT,
    }),
  DUPLICATE_TICKER: () => m.portfolios_allocation_check_duplicate(),
  NEGATIVE_PERCENT: () => m.portfolios_allocation_check_negative(),
  MISSING_TICKER: () => m.portfolios_allocation_check_missing(),
  UNDER_100: ({ totalPercent }) =>
    m.portfolios_allocation_check_under({
      remaining: (MAX_TOTAL_PERCENT - totalPercent).toFixed(1),
    }),
};

/**
 * 포트폴리오 비중 합/중복/유효성 검사.
 *
 * 우선순위:
 *   1. SUM_EXCEEDS_100  (가장 시급한 사용자 조치)
 *   2. NEGATIVE_PERCENT
 *   3. MISSING_TICKER
 *   4. DUPLICATE_TICKER
 *   5. UNDER_100        (소프트 경고; 미배정 분은 현금 보유로 해석)
 *   6. OK
 */
export function validateAllocations(
  allocations: PortfolioAllocation[]
): AllocationValidationResult {
  const totalPercent = allocations.reduce((acc, a) => acc + (a.targetPercent || 0), 0);
  const duplicates = findDuplicateKeys(allocations);
  const hasNegative = allocations.some((a) => (a.targetPercent ?? 0) < 0);
  const hasMissing = allocations.some(
    (a) => (a.targetPercent ?? 0) > 0 && (!a.market || !a.ticker)
  );

  const buildResult = (code: AllocationValidationCode): AllocationValidationResult => ({
    code,
    totalPercent,
    duplicates,
    message: MESSAGES[code]({ totalPercent }),
  });

  if (totalPercent > MAX_TOTAL_PERCENT) return buildResult("SUM_EXCEEDS_100");
  if (hasNegative) return buildResult("NEGATIVE_PERCENT");
  if (hasMissing) return buildResult("MISSING_TICKER");
  if (duplicates.length > 0) return buildResult("DUPLICATE_TICKER");
  if (totalPercent < MAX_TOTAL_PERCENT && allocations.length > 0) return buildResult("UNDER_100");
  return buildResult("OK");
}
