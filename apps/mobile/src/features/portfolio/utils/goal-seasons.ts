import { PLANT_STAGES, type PlantStage } from "@mobile/features/garden/plant-3d/plant-options";
import { plantStageLabel, shownPlantKind } from "@mobile/features/garden/utils/garden-home";
import type {
  GoalItem,
  PlantKind,
  PlantStage as PlantStageNumber,
  PortfolioItem,
} from "@mobile/features/portfolio/types/types";
import { currentWishOf } from "@mobile/features/portfolio/utils/goal-progress";
import { GOAL_STAGE_COUNT, MAX_PLANT_STAGE } from "@seedbook/domain";
import { m } from "@seedbook/domain/copy";
import { kstDateString } from "@seedbook/domain/kst";

/** KST 날짜 "YYYY.MM.DD". */
export function kstDay(iso: string): string {
  return kstDateString(new Date(iso)).replace(/-/g, ".");
}

/** 목표 하나의 달성 기록 한 줄 — 이룬 단계(새싹·묘목·나무·꽃)나 열매. */
export interface GoalStep {
  label: string;
  amount: number;
  /** 이룬 날 (KST, "YYYY.MM.DD"). */
  day: string;
}

/**
 * 화면의 목표 한 건 (`goal` 레코드 하나 = 새싹 ~ 열매 수확, 또는 그 전에 중지). 금액은 마지막 단계(목표 금액)이고, 이룬 단계들이
 * 달성 기록(`steps`)이다.
 */
export interface SeasonGoal {
  /** 목표 id — 목표 페이지 주소(`/portfolios/:id/goals/:goal`)에 쓴다. */
  key: string;
  /** 목표 금액 (원, 마지막 단계). */
  amount: number;
  /** 진행 중 · 열매가 열려 수확할 수 있음 · 수확함(이룬 목표) · 이루기 전에 중지함. */
  status: "in-progress" | "ripe" | "harvested" | "stopped";
  /** 시작한 날 (심은 날, 모르면 null). */
  startDay: string | null;
  /** 수확(중지)한 날. 아직이면 null. */
  endDay: string | null;
  steps: GoalStep[];
  /** 지금(끝난 목표는 수확·중지할 때) 모습 — 2D·3D 식물. */
  stage: PlantStage;
  kind: PlantKind;
  ripe: boolean;
  /** 이루면 하고 싶은 일 (그 목표의 지금 소원). */
  wish: string;
}

/** n 번째(0부터) 단계를 이뤄 된 것 — 단계 이름(4단계는 "꽃"), 다섯 번째는 열매. */
function stepLabel(kind: PlantKind, index: number): string {
  if (index >= GOAL_STAGE_COUNT - 1) return m.portfolios_goal_step_fruit();
  if (index === MAX_PLANT_STAGE - 1) return m.portfolios_goal_step_flower();
  return plantStageLabel(kind, (index + 1) as PlantStageNumber);
}

function seasonGoal(portfolioId: string, goal: GoalItem): SeasonGoal {
  const kind = shownPlantKind(goal.plantKind, portfolioId);
  const reached = goal.stages.filter(
    (s): s is { amount: number; reachedAt: string } => s.reachedAt !== null
  );
  const ripe = reached.length >= GOAL_STAGE_COUNT;
  const ended = goal.endedAt !== null;
  // 수확은 다섯 단계를 다 이뤄야 하고 옛 수확 기록도 이룬 단계만 담는다 — 끝났는데 못 이룬 단계가 남았으면
  // 중지한 목표다 (`stopGoal`).
  const stopped = ended && reached.length < goal.stages.length;
  const harvested = ended && !stopped;
  return {
    key: goal.id,
    amount: goal.stages.at(-1)?.amount ?? 0,
    status: stopped ? "stopped" : harvested ? "harvested" : ripe ? "ripe" : "in-progress",
    startDay: goal.startedAt === null ? null : kstDay(goal.startedAt),
    endDay: goal.endedAt === null ? null : kstDay(goal.endedAt),
    steps: reached.map((s, i) => ({
      label: stepLabel(kind, i),
      amount: s.amount,
      day: kstDay(s.reachedAt),
    })),
    stage: harvested
      ? "bloom"
      : (PLANT_STAGES[Math.min(reached.length, MAX_PLANT_STAGE)] ?? "seed"),
    kind,
    ripe: harvested || ripe,
    wish: currentWishOf(goal)?.text ?? "",
  };
}

/** 이 포트폴리오의 목표들 — 진행 중 목표가 맨 앞, 그 뒤로 끝난 목표가 최근 것부터. */
export function goalSeasons(portfolio: Pick<PortfolioItem, "id" | "goals">): SeasonGoal[] {
  const open = portfolio.goals.filter((g) => g.endedAt === null);
  const ended = portfolio.goals
    .filter((g): g is GoalItem & { endedAt: string } => g.endedAt !== null)
    .sort((a, b) => Date.parse(b.endedAt) - Date.parse(a.endedAt));
  return [...open, ...ended].map((g) => seasonGoal(portfolio.id, g));
}

/**
 * 지난 목표 — 끝난(수확·중지) 목표만, 최근 것부터 (열매가 열렸어도 아직 수확하지 않았으면 지금 목표다).
 */
export function pastGoals(goals: SeasonGoal[]): SeasonGoal[] {
  return goals.filter((goal) => goal.status === "harvested" || goal.status === "stopped");
}

/** 이룬 목표 — 수확한 목표만, 최근 것부터 (중지한 목표는 이루지 못했다). */
export function achievedGoals(goals: SeasonGoal[]): SeasonGoal[] {
  return goals.filter((goal) => goal.status === "harvested");
}

/** 목표의 기간 — "2026.09.01 ~ 진행 중" / "2026.01.01 ~ 2026.06.03". 시작을 모르면 끝만. */
export function goalPeriod(goal: Pick<SeasonGoal, "startDay" | "endDay" | "status">): string {
  const end =
    goal.endDay ??
    (goal.status === "ripe"
      ? m.portfolios_goal_period_ripe()
      : m.portfolios_goal_period_in_progress());
  return goal.startDay ? `${goal.startDay} ~ ${end}` : `~ ${end}`;
}
