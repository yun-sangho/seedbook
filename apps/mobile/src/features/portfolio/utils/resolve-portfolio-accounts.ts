import type { InvestmentItem } from "@mobile/features/investments/types/types";
import type { PortfolioItem } from "@mobile/features/portfolio/types/types";

/**
 * 포트폴리오가 적용될 실제 계좌 목록을 반환한다.
 *
 * - `accountIds` 가 비어 있으면 적용 계좌가 없는 상태 → 빈 배열 반환.
 * - 비어있지 않으면 해당 id 들로 필터링. 존재하지 않는 id 는 조용히 제외.
 */
export function resolvePortfolioAccounts<T extends Pick<InvestmentItem, "id">>(
  portfolio: Pick<PortfolioItem, "accountIds">,
  investments: T[]
): T[] {
  if (portfolio.accountIds.length === 0) return [];
  const idSet = new Set(portfolio.accountIds);
  return investments.filter((inv) => idSet.has(inv.id));
}
