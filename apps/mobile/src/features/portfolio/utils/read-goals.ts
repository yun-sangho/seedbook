import type {
  GoalItem,
  GoalStage,
  PlantKind,
  WishItem,
} from "@mobile/features/portfolio/types/types";
import { GOAL_STAGE_COUNT, type GoalIncreaseUnit } from "@seedbook/domain";
import { GOAL_STEP_COUNT } from "../types/constants";

/**
 * 저장된 목표 목록을 레코드 정의가 받는 값으로 정리한다 (저장 전·읽을 때). 알 수 없는 줄·값은 버리거나 기본값으로.
 */

const isTimestamp = (x: unknown): x is string =>
  typeof x === "string" && x !== "" && !Number.isNaN(Date.parse(x));
const timestampOrNull = (x: unknown) => (isTimestamp(x) ? x : null);
const isObject = (x: unknown): x is Record<string, unknown> => typeof x === "object" && x !== null;

function readStage(value: unknown): GoalStage | null {
  if (!isObject(value)) return null;
  const { amount } = value;
  if (typeof amount !== "number" || !Number.isSafeInteger(amount) || amount < 1) return null;
  return { amount, reachedAt: timestampOrNull(value.reachedAt) };
}

function readWish(value: unknown): WishItem | null {
  if (!isObject(value) || typeof value.id !== "string") return null;
  return {
    id: value.id,
    text: typeof value.text === "string" ? value.text : "",
    writtenAt: timestampOrNull(value.writtenAt),
    doneAt: timestampOrNull(value.doneAt),
  };
}

/**
 * 예전 다섯 단계 목표(새싹·묘목·나무·꽃·열매)를 지금 네 단계(새싹·묘목·나무·꽃=달성)로 맞춘다 — 네 번째(꽃)를
 * 빼서 최종 목표 금액(마지막 단계)은 그대로 둔다. 꽃을 이뤘지만 열매는 아직이던 목표는 나무로 돌아가 최종
 * 목표를 향하고, 열매까지 이룬 목표는 달성(금꽃)이다. 다음에 저장할 때 네 단계로 쓰인다.
 */
export function toGoalSteps(stages: GoalStage[]): GoalStage[] {
  if (stages.length <= GOAL_STEP_COUNT) return stages;
  return [...stages.slice(0, GOAL_STEP_COUNT - 1), stages[stages.length - 1] as GoalStage];
}

function readGoal(value: unknown): GoalItem | null {
  if (!isObject(value) || typeof value.id !== "string") return null;
  const seq = value.seq;
  if (typeof seq !== "number" || !Number.isSafeInteger(seq) || seq < 1) return null;
  const stages = toGoalSteps(
    (Array.isArray(value.stages) ? value.stages : [])
      .map(readStage)
      .filter((s): s is GoalStage => s !== null)
      .slice(0, GOAL_STAGE_COUNT)
  );
  const startValue = value.startValue;
  return {
    id: value.id,
    seq,
    stages,
    startValue:
      typeof startValue === "number" && Number.isSafeInteger(startValue) && startValue >= 0
        ? startValue
        : null,
    startedAt: timestampOrNull(value.startedAt),
    endedAt: timestampOrNull(value.endedAt),
    // open enum — 새 앱이 더한 종류도 그대로 둔다 (지우면 그 값을 덮어쓴다). 그리지 못하는 종류는 화면이 고른다.
    plantKind:
      typeof value.plantKind === "string" && value.plantKind !== ""
        ? (value.plantKind as PlantKind)
        : null,
    // 정의가 받는 값은 그대로 둔다 (open enum·넓은 값 — 지우면 덮어쓴다). 종류별 검증은 읽는 쪽(`storedGoalIncrease`).
    increaseUnit:
      typeof value.increaseUnit === "string" && value.increaseUnit !== ""
        ? (value.increaseUnit as GoalIncreaseUnit)
        : null,
    increaseValue:
      typeof value.increaseValue === "number" &&
      Number.isFinite(value.increaseValue) &&
      value.increaseValue >= 0
        ? value.increaseValue
        : null,
    wishes: (Array.isArray(value.wishes) ? value.wishes : [])
      .map(readWish)
      .filter((w): w is WishItem => w !== null),
  };
}

export function readGoals(value: unknown): GoalItem[] {
  return (Array.isArray(value) ? value : [])
    .map(readGoal)
    .filter((g): g is GoalItem => g !== null)
    .sort((a, b) => a.seq - b.seq);
}
