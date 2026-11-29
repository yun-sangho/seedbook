import { PLANT_STAGES, type PlantStage } from "@mobile/features/garden/plant-3d/plant-options";
import { kstDay } from "@mobile/features/garden/utils/basket";
import { plantStageLabel } from "@mobile/features/garden/utils/garden-home";
import type { PlantKind, PlantStage as PlantStageNumber, PortfolioItem } from "../types/types";
import { finalGoalOf, type HarvestItem } from "./plant-season";

/** 목표 하나의 진행 과정 한 걸음 — 단계 목표(새싹·묘목·나무·꽃)나 열매 목표를 이룬 것. */
export interface GoalStep {
  label: string;
  amount: number;
  /** 이룬 날 (KST, "YYYY.MM.DD"). */
  day: string;
}

/**
 * 목표 하나 = 수확 주기 하나 (새싹 ~ 열매 수확). 금액은 그 주기의 최종 목표(열매 목표)이고, 단계 목표들은 그
 * 목표의 진행 과정(`steps`)이다.
 */
export interface SeasonGoal {
  /** 목표 페이지 주소(`/portfolios/:id/goals/:goal`)에 쓰는 값 — 진행 중이면 `current`, 지난 목표는 수확 기록 id. */
  key: string;
  /** 최종 목표 금액 (원). */
  amount: number;
  /** 진행 중 · 열매가 열려 수확할 수 있음 · 수확함. */
  status: "in-progress" | "ripe" | "harvested";
  /** 시작한 날 (씨앗을 심은 날, 알 수 없으면 null). */
  startDay: string | null;
  /** 수확한 날. 아직이면 null. */
  endDay: string | null;
  steps: GoalStep[];
  /** 지금(지난 목표는 수확할 때) 모습 — 2D·3D 식물. */
  stage: PlantStage;
  kind: PlantKind;
  ripe: boolean;
  /** 이루면 하고 싶은 일 (지난 목표는 그때 적은 것). */
  wish: string;
}

export const CURRENT_GOAL_KEY = "current";

type Goal = { amount: number; reachedAt: string };
type HarvestRecord = Pick<
  HarvestItem,
  "id" | "season" | "plantKind" | "goals" | "wish" | "wishHistory" | "harvestedAt"
>;

/** n 번째(0부터) 목표를 이뤄 된 것 — 단계 이름(4단계는 "꽃"), 다섯 번째는 열매. */
function stepLabel(kind: PlantKind, index: number): string {
  if (index >= 4) return "열매";
  if (index === 3) return "꽃";
  return plantStageLabel(kind, (index + 1) as PlantStageNumber);
}

function stepsOf(kind: PlantKind, goals: readonly Goal[]): GoalStep[] {
  return goals.map((goal, index) => ({
    label: stepLabel(kind, index),
    amount: goal.amount,
    day: kstDay(goal.reachedAt),
  }));
}

/**
 * 수확 주기 `season` 을 시작한 날 — 바로 앞 주기를 수확한 날, 없으면 씨앗을 심을 때 적은 첫 소원의 시각
 * (`startPlantSeason`), 그것도 없으면 모른다.
 */
function seasonStart(
  season: number,
  harvests: readonly HarvestRecord[],
  wishHistory: readonly { at: string | null }[]
): string | null {
  const previous = harvests.find((h) => h.season === season - 1);
  if (previous) return kstDay(previous.harvestedAt);
  const firstWishAt = wishHistory[0]?.at ?? null;
  return firstWishAt === null ? null : kstDay(firstWishAt);
}

/**
 * 이 포트폴리오의 목표들 — 맨 앞이 지금 목표(씨앗을 심어 목표가 있을 때), 그 뒤로 지난 수확 주기(`harvests` 중
 * 이 포트폴리오의 것)가 최근 것부터.
 */
export function goalSeasons(
  portfolio: { kind: PlantKind } & Pick<
    PortfolioItem,
    | "season"
    | "growthStage"
    | "goalAmount"
    | "stageGoals"
    | "goalHistory"
    | "fruitGoal"
    | "wish"
    | "wishHistory"
  >,
  harvests: readonly HarvestRecord[]
): SeasonGoal[] {
  const rows: SeasonGoal[] = [];
  const { kind } = portfolio;
  const ripe = portfolio.fruitGoal !== null;
  const amount = portfolio.fruitGoal?.amount ?? finalGoalOf(portfolio);
  if (amount !== null) {
    const reached = ripe
      ? [...portfolio.goalHistory, portfolio.fruitGoal as Goal]
      : portfolio.goalHistory;
    rows.push({
      key: CURRENT_GOAL_KEY,
      amount,
      status: ripe ? "ripe" : "in-progress",
      startDay: seasonStart(portfolio.season, harvests, portfolio.wishHistory),
      endDay: null,
      steps: stepsOf(kind, reached),
      stage: PLANT_STAGES[portfolio.growthStage],
      kind,
      ripe,
      wish: portfolio.wish,
    });
  }
  const past = [...harvests].sort((a, b) => Date.parse(b.harvestedAt) - Date.parse(a.harvestedAt));
  for (const h of past) {
    rows.push({
      key: h.id,
      amount: h.goals.at(-1)?.amount ?? 0,
      status: "harvested",
      startDay: seasonStart(h.season, harvests, h.wishHistory),
      endDay: kstDay(h.harvestedAt),
      steps: stepsOf(h.plantKind, h.goals),
      stage: "bloom",
      kind: h.plantKind,
      ripe: true,
      wish: h.wish,
    });
  }
  return rows;
}

/** 목표의 기간 — "2026.09.01 ~ 진행 중" / "2026.01.01 ~ 2026.06.03". 시작을 모르면 끝만. */
export function goalPeriod(goal: Pick<SeasonGoal, "startDay" | "endDay" | "status">): string {
  const end = goal.endDay ?? (goal.status === "ripe" ? "수확할 수 있어요" : "진행 중");
  return goal.startDay ? `${goal.startDay} ~ ${end}` : `~ ${end}`;
}
