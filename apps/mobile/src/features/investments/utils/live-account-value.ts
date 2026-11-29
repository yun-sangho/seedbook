import type { InvestmentItem, ValuedAccount } from "../types/types";
import { computeAccountValuation } from "./compute-account-valuation";
import type { StockPricePoint } from "./use-stock-prices";

/**
 * 계좌의 지금 평가금액: 보유 종목 × 현재 시세 + 현금. 시세를 아직 못 받은 종목은 빠진다 (평가금액을 저장하지
 * 않는다 — 대신 쓸 값이 없다). 계좌 상세·목록·합계가 같은 규칙을 쓴다.
 */
export function liveAccountValue(
  account: InvestmentItem,
  prices: Map<string, StockPricePoint>
): number {
  return computeAccountValuation(account.holdings ?? [], account.cashItems ?? [], prices)
    .totalValue;
}

/** 지금 평가금액(`value`)을 붙인 계좌 목록 (표시용, 저장하지 않는다). */
export function withLiveValues(
  accounts: InvestmentItem[],
  prices: Map<string, StockPricePoint>
): ValuedAccount[] {
  return accounts.map((account) => ({ ...account, value: liveAccountValue(account, prices) }));
}
