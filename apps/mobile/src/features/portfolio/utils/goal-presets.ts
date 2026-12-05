import type { PortfolioValuation } from "./portfolio-plant";

/**
 * 목표 금액 정하기 (목표 만들기·고치기 화면). 목표는 기준 금액(지금 평가금액)에 퍼센트나 금액을 더해 정하고, 만원 단위로
 * 올린다. 칩(+5% · +10% … / +100만원 …)은 더할 값을 빠르게 넣는다. 더할 값이 0 보다 크면 목표는 늘 기준 금액보다 커서
 * 목표 규칙(`nextGoalError`: 지금 평가금액보다 클 것)을 지킨다.
 */

/** 퍼센트 프리셋 (기준 금액의 +%). */
export const GOAL_PERCENT_PRESETS: readonly number[] = [5, 10, 20, 50];

/** 프리셋 결과를 올려 맞추는 단위 (원). */
const PRESET_UNIT = 10_000;
/** 금액 프리셋의 가장 작은 걸음 (원). */
const MIN_AMOUNT_STEP = 10_000;
/** 기준 금액이 없을 때(연결 계좌 없음) 금액 프리셋을 고르는 기준 (천만원대 → +100만·+500만·+1,000만). */
const DEFAULT_AMOUNT_SCALE = 10_000_000;

/** 목표를 지금 금액에 무엇으로 더해 정할지 — 퍼센트(%) 나 금액(만원 수). */
export type GoalIncreaseMode = "percent" | "amount";

/** 프리셋의 기준 금액. 시세가 다 오기 전에는 평가금액이 실제보다 작을 수 있어 정하지 않는다 (null). */
export function goalPresetBase(
  valuation: Pick<PortfolioValuation, "value" | "pricesComplete">
): number | null {
  if (!valuation.pricesComplete) return null;
  return Math.max(0, Math.round(valuation.value));
}

/**
 * 금액 프리셋 세 개 — 기준 금액의 자릿수(10의 거듭제곱 M)에 맞춰 M/10 · M/2 · M (천만원대면
 * +100만·+500만·+1,000만, 억대면 +1,000만·+5,000만·+1억). 가장 작은 걸음은 1만원.
 */
export function amountPresetSteps(base: number): number[] {
  const scale = base > 0 ? base : DEFAULT_AMOUNT_SCALE;
  // 정수로 자릿수를 센다 (log10 은 10^n 에서 부동소수 오차가 날 수 있다).
  let magnitude = 1;
  while (magnitude * 10 <= scale) magnitude *= 10;
  const top = Math.max(magnitude, MIN_AMOUNT_STEP * 10);
  return [top / 10, top / 2, top];
}

const roundUp = (amount: number) => Math.ceil(amount / PRESET_UNIT) * PRESET_UNIT;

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
  const raw = mode === "percent" ? (base * (100 + value)) / 100 : base + value * PRESET_UNIT;
  return roundUp(raw);
}
