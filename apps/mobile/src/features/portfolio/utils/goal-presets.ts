import type { PlantProgress } from "../types/types";
import { lastReachedGoal, type PortfolioValuation } from "./portfolio-plant";

/**
 * 목표 금액 프리셋 (목표 만들기·고치기 화면의 칩). 기준 금액(지금 평가금액과 마지막으로 이룬 목표 중 큰 값)에
 * 퍼센트나 금액을 더한 값을 만원 단위로 올려 목표 칸에 넣는다. 정할 수 있는 목표를 막지는 않는다 (하한 없음).
 */

/** 퍼센트 프리셋 (기준 금액의 +%). */
export const GOAL_PERCENT_PRESETS: readonly number[] = [5, 10, 20, 50];

/** 프리셋 결과를 올려 맞추는 단위 (원). */
const PRESET_UNIT = 10_000;
/** 금액 프리셋의 가장 작은 걸음 (원). */
const MIN_AMOUNT_STEP = 10_000;
/** 기준 금액이 없을 때(연결 계좌 없음) 금액 프리셋을 고르는 기준 (천만원대 → +100만·+500만·+1,000만). */
const DEFAULT_AMOUNT_SCALE = 10_000_000;

export type GoalPreset =
  | { key: string; kind: "percent"; percent: number; amount: number }
  | { key: string; kind: "amount"; step: number; amount: number };

/** 프리셋의 기준 금액. 시세가 다 오기 전에는 평가금액이 실제보다 작을 수 있어 정하지 않는다 (null). */
export function goalPresetBase(
  progress: Pick<PlantProgress, "goalHistory">,
  valuation: Pick<PortfolioValuation, "value" | "pricesComplete">
): number | null {
  if (!valuation.pricesComplete) return null;
  return Math.max(0, Math.round(valuation.value), lastReachedGoal(progress)?.amount ?? 0);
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

/** 기준 금액의 프리셋들 (퍼센트 → 금액 순). 기준 금액이 0 이면 퍼센트 프리셋은 없다. */
export function goalPresets(base: number): GoalPreset[] {
  const percents: GoalPreset[] =
    base > 0
      ? GOAL_PERCENT_PRESETS.map((percent) => ({
          key: `percent-${percent}`,
          kind: "percent",
          percent,
          // 정수 연산으로 올린다 (× 1.1 은 부동소수 오차로 만원을 하나 더 올릴 수 있다).
          amount: Math.ceil((base * (100 + percent)) / (100 * PRESET_UNIT)) * PRESET_UNIT,
        }))
      : [];
  const amounts: GoalPreset[] = amountPresetSteps(base).map((step) => ({
    key: `amount-${step}`,
    kind: "amount",
    step,
    amount: roundUp(base + step),
  }));
  return [...percents, ...amounts];
}
