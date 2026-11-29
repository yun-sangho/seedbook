import { kstDay } from "@mobile/features/garden/utils/basket";
import { plantStageLabel } from "@mobile/features/garden/utils/garden-home";
import type { PlantKind, PlantStage, PortfolioItem } from "../types/types";
import type { HarvestItem } from "./plant-season";

/** 포트폴리오 상세 "목표" 탭의 "이룬 목표" 한 줄. */
export interface AchievedGoal {
  key: string;
  /** 이룬 목표 금액 (원). */
  amount: number;
  /** 이룬 날 (KST, "YYYY.MM.DD"). */
  day: string;
  /** 그 목표로 무엇이 됐는지 — 자란 단계 이름, 열매, 수확한 열매. */
  label: string;
}

type Goal = { amount: number; reachedAt: string };

/** n 번째(0부터) 단계 목표를 이뤄 자란 단계의 이름. 4단계는 "꽃" (열매는 따로 센다). */
function stageGoalLabel(kind: PlantKind, index: number): string {
  const stage = (index + 1) as PlantStage;
  return stage >= 4 ? "꽃" : plantStageLabel(kind, stage);
}

/**
 * 이 포트폴리오가 이룬 목표 전부 — 지금 수확 주기의 단계 목표·열매 목표와, 지난 수확 주기(`harvests` 중 이
 * 포트폴리오의 것)의 목표. 최근에 이룬 것이 앞. 지난 주기의 마지막 목표는 "열매 수확".
 */
export function achievedGoals(
  progress: { kind: PlantKind } & Pick<PortfolioItem, "goalHistory" | "fruitGoal">,
  harvests: readonly Pick<HarvestItem, "id" | "season" | "plantKind" | "goals">[]
): AchievedGoal[] {
  const { kind } = progress;
  const rows: (AchievedGoal & { at: number })[] = [];
  const add = (key: string, goal: Goal, label: string) =>
    rows.push({
      key,
      amount: goal.amount,
      day: kstDay(goal.reachedAt),
      label,
      at: Date.parse(goal.reachedAt),
    });

  progress.goalHistory.forEach((goal, index) =>
    add(`now:${index}`, goal, stageGoalLabel(kind, index))
  );
  if (progress.fruitGoal) add("now:fruit", progress.fruitGoal, "열매");
  for (const harvest of harvests) {
    harvest.goals.forEach((goal, index) => {
      const last = index === harvest.goals.length - 1;
      add(
        `${harvest.id}:${index}`,
        goal,
        last ? "열매 수확" : stageGoalLabel(harvest.plantKind, index)
      );
    });
  }

  return rows.sort((a, b) => b.at - a.at).map(({ at: _at, ...row }) => row);
}
