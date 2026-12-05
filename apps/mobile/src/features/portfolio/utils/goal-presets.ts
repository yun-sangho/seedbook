import type { PortfolioValuation } from "./portfolio-plant";

/**
 * 목표 금액 정하기 (목표 만들기·고치기 화면). 목표는 기준 금액(지금 평가금액)에 퍼센트나 금액을 더해 정하고, 만원 단위로
 * 올린다. 더할 값이 0 보다 크면 목표는 늘 기준 금액보다 커서 목표 규칙(`nextGoalError`: 지금 평가금액보다 클 것)을 지킨다.
 */

/** 목표를 올려 맞추는 단위 (원, 만원). */
const GOAL_UNIT = 10_000;

/** 목표를 지금 금액에 무엇으로 더해 정할지 — 퍼센트(%) 나 금액(만원 수). */
export type GoalIncreaseMode = "percent" | "amount";

/** 목표의 기준 금액 (지금 평가금액). 시세가 다 오기 전에는 평가금액이 실제보다 작을 수 있어 정하지 않는다 (null). */
export function goalPresetBase(
  valuation: Pick<PortfolioValuation, "value" | "pricesComplete">
): number | null {
  if (!valuation.pricesComplete) return null;
  return Math.max(0, Math.round(valuation.value));
}

const roundUp = (amount: number) => Math.ceil(amount / GOAL_UNIT) * GOAL_UNIT;

/**
 * 지금 금액(`base`)에 더해 정한 목표 (원) — 퍼센트면 `base × (100 + value)%`, 금액이면 `base + value 만원`. 만원
 * 단위로 올린다 (목표는 만원 단위). 더할 값이 0 이하이거나 숫자가 아니면 null.
 */
export function goalFromIncrease(
  base: number,
  mode: GoalIncreaseMode,
  value: number
): number | null {
  if (!Number.isFinite(value) || value <= 0) return null;
  const raw = mode === "percent" ? (base * (100 + value)) / 100 : base + value * GOAL_UNIT;
  return roundUp(raw);
}
