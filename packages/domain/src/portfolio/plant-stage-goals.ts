import type { PlantKind, PlantProgress } from "./types";

/**
 * 식물의 단계 목표 — 최종 목표까지를 다섯 걸음(새싹·묘목·나무·꽃·열매)으로 나눈다 (명세 `docs/plant-growth.md`).
 * 나머지 성장·수확 규칙은 앱의 `features/portfolio/utils/plant-season.ts`. dev 시나리오(서버)도 같은 규칙으로 식물을 심는다.
 */

/** 단계 목표를 올려 맞추는 단위 (원). */
const STAGE_GOAL_UNIT = 10_000;

/**
 * 최종 목표까지 다섯 걸음(새싹·묘목·나무·꽃·열매)의 비중 — 처음엔 빨리 자라고 갈수록 오래 걸린다
 * (누적 10·25·45·70·100%).
 */
export const STAGE_STEP_WEIGHTS: readonly number[] = [10, 15, 20, 25, 30];

/**
 * 식물 종류별 걸음 비중. 지금은 모두 같고, 종류마다 다르게 자라게 하려면 여기에 더한다. 단계 목표는 심을 때
 * 정해 저장하므로(`stageGoals`) 바꿔도 이미 자라는 식물에는 영향이 없다.
 */
const STAGE_STEP_WEIGHTS_BY_KIND: Partial<Record<string, readonly number[]>> = {};

/** 그 종류의 걸음 비중 (모르는 종류·고르지 않음이면 기본). */
export function stageStepWeights(kind: PlantKind | null): readonly number[] {
  return (kind && STAGE_STEP_WEIGHTS_BY_KIND[kind]) || STAGE_STEP_WEIGHTS;
}

/**
 * 최종 목표까지의 단계 목표 다섯 개 (식물 종류의 걸음 비중, `stageStepWeights`). 이미 이룬 단계는 이룬 금액 그대로, 남은 걸음은 지금(평가금액과 마지막
 * 달성 목표 중 큰 값)부터 최종 목표까지를 남은 비중대로 나눠 만원 단위로 올린다. 마지막은 최종 목표.
 */
export function planStageGoals(
  progress: Pick<PlantProgress, "growthStage" | "goalHistory" | "plantKind">,
  finalGoal: number,
  value: number
): number[] {
  const reached = progress.goalHistory.slice(0, progress.growthStage).map((g) => g.amount);
  const base = stageGoalBase(progress, value);
  const weights = stageStepWeights(progress.plantKind).slice(progress.growthStage);
  const total = weights.reduce((sum, w) => sum + w, 0);
  const goals: number[] = [];
  let cumulative = 0;
  weights.forEach((weight, i) => {
    cumulative += weight;
    if (i === weights.length - 1) {
      goals.push(finalGoal);
      return;
    }
    const raw = base + ((finalGoal - base) * cumulative) / total;
    const rounded = Math.ceil(raw / STAGE_GOAL_UNIT) * STAGE_GOAL_UNIT;
    goals.push(Math.max(goals.at(-1) ?? 1, Math.min(finalGoal, rounded)));
  });
  return [...reached, ...goals];
}

/** 단계 목표를 나누는 출발 금액 — 지금 평가금액과 마지막 달성 목표 중 큰 값. */
function stageGoalBase(
  progress: Pick<PlantProgress, "growthStage" | "goalHistory">,
  value: number
): number {
  const lastReached = progress.goalHistory.slice(0, progress.growthStage).at(-1)?.amount ?? 0;
  return Math.max(0, Math.round(value), lastReached);
}

/**
 * 최종 목표를 정한다 (null 이면 지운다 — 씨앗이면 빈 화분으로). 단계 목표를 다시 나누고 다음 단계 목표를
 * 향한다. 열매가 열린 식물은 부르지 않는다 (`nextGoalError`).
 */
export function setSeasonGoal<T extends PlantProgress>(
  progress: T,
  finalGoal: number | null,
  value: number
): T {
  if (finalGoal === null) return { ...progress, goalAmount: null, stageGoals: [], stageBase: null };
  const stageGoals = planStageGoals(progress, finalGoal, value);
  return {
    ...progress,
    stageGoals,
    stageBase: stageGoalBase(progress, value),
    goalAmount: stageGoals[progress.growthStage] ?? null,
  };
}
