import { type GoalIncreaseUnit, goalIncreaseValid } from "@seedbook/domain";
import type { GoalItem } from "../types/types";
import type { PortfolioValuation } from "./portfolio-plant";

/**
 * 목표 금액 정하기 (목표 만들기·고치기 화면). 목표는 기준 금액(지금 평가금액)에 퍼센트나 금액을 더해 정하고, 만원 단위로
 * 올린다. 더할 값이 0 보다 크면 목표는 늘 기준 금액보다 커서 목표 규칙(`nextGoalError`: 지금 평가금액보다 클 것)을 지킨다.
 */

/** 목표를 올려 맞추는 단위 (원, 만원). 금액으로 정할 때 적는 값의 단위이기도 하다. */
export const GOAL_INCREASE_UNIT = 10_000;
const GOAL_UNIT = GOAL_INCREASE_UNIT;

/** 목표를 지금 금액에 무엇으로 더해 정할지 — 퍼센트(%) 나 금액(만원 수). 목표 레코드 `increaseUnit` 과 같은 값. */
export type GoalIncreaseMode = GoalIncreaseUnit;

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

/** 목표를 정한 방식과 적은 값 — 퍼센트(`10` = 10%)나 금액(만원 수). */
export interface GoalIncreaseValue {
  mode: GoalIncreaseMode;
  value: number;
}

/** 목표 레코드의 칸으로 (`increaseUnit`·`increaseValue`, 금액은 원). 모르면 둘 다 null. */
export function goalIncreaseFields(
  increase: GoalIncreaseValue | null
): Pick<GoalItem, "increaseUnit" | "increaseValue"> {
  if (increase === null) return { increaseUnit: null, increaseValue: null };
  return {
    increaseUnit: increase.mode,
    increaseValue:
      increase.mode === "percent" ? increase.value : Math.round(increase.value * GOAL_UNIT),
  };
}

/**
 * 목표에 적어 둔 정한 방식. 종류에 맞는 값(`goalIncreaseValid`)이고, 출발 금액(`startValue`)에 그 값을 더한 목표가 지금
 * 목표 금액과 같을 때만 — 옛 앱(v10 전)은 목표 금액을 고쳐도 이 칸을 그대로 두어, 맞지 않으면 모르는 것으로 본다 (null).
 */
export function storedGoalIncrease(
  goal: Pick<GoalItem, "increaseUnit" | "increaseValue" | "startValue" | "stages">
): GoalIncreaseValue | null {
  const { increaseUnit: unit, increaseValue: value, startValue } = goal;
  const finalGoal = goal.stages.at(-1)?.amount;
  if (unit === null || value === null || startValue === null || finalGoal === undefined)
    return null;
  if (!goalIncreaseValid(unit, value)) return null;
  const increase: GoalIncreaseValue =
    unit === "percent" ? { mode: "percent", value } : { mode: "amount", value: value / GOAL_UNIT };
  return goalFromIncrease(startValue, increase.mode, increase.value) === finalGoal
    ? increase
    : null;
}
