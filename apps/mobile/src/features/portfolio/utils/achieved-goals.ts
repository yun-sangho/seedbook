import { PLANT_STAGES, type PlantStage } from "@mobile/features/garden/plant-3d/plant-options";
import { kstDay } from "@mobile/features/garden/utils/basket";
import { plantStageLabel } from "@mobile/features/garden/utils/garden-home";
import type { PlantKind, PlantStage as PlantStageNumber, PortfolioItem } from "../types/types";
import type { HarvestItem } from "./plant-season";

/** 포트폴리오 상세 "목표" 탭의 "이룬 목표" 한 줄. */
export interface AchievedGoal {
  /** 이 포트폴리오 안에서 목표 하나를 가리키는 값 — 이룬 목표 페이지 주소(`/portfolios/:id/goals/:goal`)에 쓴다. */
  key: string;
  /** 이룬 목표 금액 (원). */
  amount: number;
  /** 이룬 날 (KST, "YYYY.MM.DD"). */
  day: string;
  /** 그 목표로 무엇이 됐는지 — 자란 단계 이름, 열매, 수확한 열매. */
  label: string;
  /** 그 목표를 이뤄 된 모습 (2D 식물). */
  stage: PlantStage;
  kind: PlantKind;
  /** 열매가 열린 모습인지 (열매 목표·수확). */
  ripe: boolean;
  /** 그 목표를 이뤘을 때 적어 둔 이루면 하고 싶은 일 (없으면 빈 문자열). */
  wish: string;
}

type Goal = { amount: number; reachedAt: string };
type WishEntry = PortfolioItem["wishHistory"][number];

/** n 번째(0부터) 단계 목표를 이뤄 자란 단계. 4단계는 "꽃" (열매는 따로 센다). */
function stageGoal(kind: PlantKind, index: number): { stage: PlantStage; label: string } {
  const stage = Math.min(index + 1, 4) as PlantStageNumber;
  return { stage: PLANT_STAGES[stage], label: stage >= 4 ? "꽃" : plantStageLabel(kind, stage) };
}

/**
 * `reachedAt` 에 적혀 있던 소원 — 그때까지 적은 것 중 마지막 (시각 없는 예전 기록은 가장 먼저 적은 것으로 본다).
 * 이력이 없으면 `fallback` (지금 소원).
 */
function wishAt(history: readonly WishEntry[], reachedAt: string, fallback: string): string {
  if (history.length === 0) return fallback;
  const at = Date.parse(reachedAt);
  let found: string | null = null;
  for (const entry of history) {
    if (entry.at === null || Date.parse(entry.at) <= at) found = entry.wish;
  }
  return found ?? "";
}

/**
 * 이 포트폴리오가 이룬 목표 전부 — 지금 수확 주기의 단계 목표·열매 목표와, 지난 수확 주기(`harvests` 중 이
 * 포트폴리오의 것)의 목표. 최근에 이룬 것이 앞. 지난 주기의 마지막 목표는 "열매 수확". 줄마다 그 목표로 된
 * 식물 모습과, 그때 적어 둔 하고 싶은 일을 함께 둔다.
 */
export function achievedGoals(
  progress: { kind: PlantKind } & Pick<
    PortfolioItem,
    "goalHistory" | "fruitGoal" | "wish" | "wishHistory"
  >,
  harvests: readonly Pick<
    HarvestItem,
    "id" | "season" | "plantKind" | "goals" | "wish" | "wishHistory"
  >[]
): AchievedGoal[] {
  const rows: (AchievedGoal & { at: number })[] = [];
  const add = (key: string, goal: Goal, look: Omit<AchievedGoal, "key" | "amount" | "day">) =>
    rows.push({
      key,
      amount: goal.amount,
      day: kstDay(goal.reachedAt),
      ...look,
      at: Date.parse(goal.reachedAt),
    });

  const { kind } = progress;
  const currentWish = (goal: Goal) => wishAt(progress.wishHistory, goal.reachedAt, progress.wish);
  progress.goalHistory.forEach((goal, index) =>
    add(`now-${index}`, goal, {
      ...stageGoal(kind, index),
      kind,
      ripe: false,
      wish: currentWish(goal),
    })
  );
  if (progress.fruitGoal) {
    const goal = progress.fruitGoal;
    add("now-fruit", goal, {
      label: "열매",
      stage: "bloom",
      kind,
      ripe: true,
      wish: currentWish(goal),
    });
  }
  for (const harvest of harvests) {
    harvest.goals.forEach((goal, index) => {
      const last = index === harvest.goals.length - 1;
      const look = last
        ? { label: "열매 수확", stage: "bloom" as const, ripe: true }
        : { ...stageGoal(harvest.plantKind, index), ripe: false };
      add(`${harvest.id}-${index}`, goal, {
        ...look,
        kind: harvest.plantKind,
        wish: wishAt(harvest.wishHistory, goal.reachedAt, harvest.wish),
      });
    });
  }

  return rows.sort((a, b) => b.at - a.at).map(({ at: _at, ...row }) => row);
}
