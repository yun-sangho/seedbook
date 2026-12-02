import type { InvestmentItem } from "@mobile/features/investments/types/types";
import { computeAccountValuation } from "@mobile/features/investments/utils/compute-account-valuation";
import type { StockPricePoint } from "@mobile/features/investments/utils/use-stock-prices";
import type {
  PlantGoal,
  PlantProgress,
  PortfolioItem,
} from "@mobile/features/portfolio/types/types";
import { resolvePortfolioAccounts } from "./resolve-portfolio-accounts";

/**
 * 포트폴리오 식물의 평가금액·저장 값 읽기·모드 전환 병합. 자라는 규칙(목표 하한, 비중 조건, 시듦, 수확)은
 * `plant-season.ts`.
 */

export interface PortfolioValuation {
  /** 연결 계좌의 시세 있는 보유 종목 × 현재가 + 예수금 합 (원, 반올림). */
  value: number;
  /** 연결 계좌의 종목이 모두 시세를 받았는지. false 면 `value` 는 실제보다 작을 수 있다. */
  pricesComplete: boolean;
  /** 평가에 들어간 연결 계좌 수 (없어진 계좌 id 는 빠진다). */
  accountCount: number;
}

/** 포트폴리오 평가 금액 — 연결 계좌마다 화면과 같은 계좌 평가(`computeAccountValuation`)를 더한다. */
export function computePortfolioValuation(
  portfolio: Pick<PortfolioItem, "accountIds">,
  investments: InvestmentItem[],
  prices: Map<string, StockPricePoint>
): PortfolioValuation {
  const accounts = resolvePortfolioAccounts(portfolio, investments);
  let value = 0;
  let pricesComplete = true;
  for (const account of accounts) {
    const valuation = computeAccountValuation(
      account.holdings ?? [],
      account.cashItems ?? [],
      prices
    );
    value += valuation.totalValue;
    if (!valuation.allHoldingsHavePrices) pricesComplete = false;
  }
  return { value: Math.round(value), pricesComplete, accountCount: accounts.length };
}

/** 마지막으로 달성한 목표 (없으면 null) — 처짐 판정과 다음 목표의 하한. */
export function lastReachedGoal(progress: Pick<PlantProgress, "goalHistory">): PlantGoal | null {
  return progress.goalHistory.at(-1) ?? null;
}
