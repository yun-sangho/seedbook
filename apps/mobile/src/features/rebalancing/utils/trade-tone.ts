import type { RebalancingTaskAction } from "../types/types";

/**
 * 사기·팔기 색 — 국내 증권사 앱처럼 사기 빨강, 팔기 파랑. 사용자가 증권사 앱과 오가며 보므로 같은 색을 쓴다.
 * 앱 밖 카드(iOS `RebalancingLiveActivity.swift` 의 buyColor·sellColor)도 같다.
 */
export const TRADE_BADGE_TONE = {
  buy: "critical",
  sell: "informative",
} as const satisfies Record<RebalancingTaskAction, string>;

export const TRADE_TEXT_CLASS = {
  buy: "text-fg-critical",
  sell: "text-fg-informative",
} as const satisfies Record<RebalancingTaskAction, string>;

/** 보유 수량이 늘면(산 것) 사기 색, 줄면(판 것) 팔기 색. */
export function quantityChangeClass(change: number): string {
  return change > 0 ? TRADE_TEXT_CLASS.buy : TRADE_TEXT_CLASS.sell;
}
