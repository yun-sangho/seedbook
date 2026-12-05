import { GOAL_STAGE_COUNT, goalIdFor } from "@seedbook/domain";
import { uuidv7 } from "@seedbook/domain/uuid-v7";
import { INITIAL_PLANT_PROGRESS, MAX_PLANT_STAGE } from "../types/constants";
import type {
  GoalItem,
  PlantGoal,
  PlantProgress,
  PlantStage,
  PortfolioItem,
  WishItem,
} from "../types/types";
import { type GoalIncreaseValue, goalIncreaseFields } from "./goal-presets";

/**
 * 목표(`PortfolioItem.goals`) ↔ 식물 진행(`PlantProgress`). 식물 성장 규칙(`plant-season.ts`)은 진행 모양으로
 * 계산하고, 저장은 목표 레코드로 한다 — 진행 중 목표(`endedAt` null) 하나가 지금 식물이다.
 */

/** 목표 id = uuidv5(포트폴리오 id, "goal:<seq>") — 두 기기가 같은 목표를 만들어도 한 줄로 수렴한다. */
export function goalIdOf(portfolioId: string, seq: number): string {
  return goalIdFor(portfolioId, seq);
}

/** 진행 중 목표 (없으면 null). */
export function openGoalOf(portfolio: Pick<PortfolioItem, "goals">): GoalItem | null {
  let open: GoalItem | null = null;
  for (const g of portfolio.goals) {
    if (g.endedAt === null && (open === null || g.seq > open.seq)) open = g;
  }
  return open;
}

/** 소원 줄을 적은 순으로 (적은 때를 모르는 옛 줄이 먼저). */
export function wishesInOrder(wishes: readonly WishItem[]): WishItem[] {
  return wishes
    .map((w, i) => ({ w, i }))
    .sort((a, b) => {
      const ta = a.w.writtenAt === null ? -Infinity : Date.parse(a.w.writtenAt);
      const tb = b.w.writtenAt === null ? -Infinity : Date.parse(b.w.writtenAt);
      return ta - tb || a.i - b.i;
    })
    .map(({ w }) => w);
}

/** 그 목표의 지금 소원 (가장 최근에 적은 줄). 없으면 null. */
export function currentWishOf(goal: Pick<GoalItem, "wishes">): WishItem | null {
  return wishesInOrder(goal.wishes).at(-1) ?? null;
}

const nextSeq = (portfolio: Pick<PortfolioItem, "goals">) =>
  portfolio.goals.reduce((max, g) => Math.max(max, g.seq), 0) + 1;

/** 지금 식물의 진행 — 진행 중 목표가 없으면 빈 화분(다음에 심을 순번). */
export function progressOf(portfolio: Pick<PortfolioItem, "goals" | "driftSince">): PlantProgress {
  const goal = openGoalOf(portfolio);
  if (goal === null) {
    return {
      ...INITIAL_PLANT_PROGRESS,
      season: nextSeq(portfolio),
      driftSince: portfolio.driftSince,
    };
  }
  const reached: PlantGoal[] = [];
  for (const s of goal.stages) {
    if (s.reachedAt === null) break;
    reached.push({ amount: s.amount, reachedAt: s.reachedAt });
  }
  const fruitGoal =
    reached.length >= GOAL_STAGE_COUNT ? (reached[GOAL_STAGE_COUNT - 1] ?? null) : null;
  const wishes = wishesInOrder(goal.wishes);
  return {
    goalAmount: fruitGoal ? null : (goal.stages[reached.length]?.amount ?? null),
    growthStage: Math.min(reached.length, MAX_PLANT_STAGE) as PlantStage,
    goalHistory: reached.slice(0, MAX_PLANT_STAGE),
    season: goal.seq,
    plantKind: goal.plantKind,
    wish: wishes.at(-1)?.text ?? "",
    wishHistory: wishes.map((w) => ({ wish: w.text, at: w.writtenAt })),
    fruitGoal,
    stageGoals: goal.stages.map((s) => s.amount),
    stageBase: goal.startValue,
    driftSince: portfolio.driftSince,
  };
}

const hasGoal = (p: PlantProgress) =>
  p.stageGoals.length > 0 ||
  p.goalAmount !== null ||
  p.goalHistory.length > 0 ||
  p.fruitGoal !== null;

/** 진행의 소원 이력 끝이 목표의 지금 소원과 다르면 새 소원 줄을 더한다 (소원 줄은 고치지 않고 쌓는다). */
function syncWishes(wishes: WishItem[], progress: PlantProgress, newId: () => string): WishItem[] {
  const last = progress.wishHistory.at(-1);
  if (!last) return wishes;
  const current = wishesInOrder(wishes).at(-1);
  if (current && current.text === last.wish && current.writtenAt === last.at) return wishes;
  return [...wishes, { id: newId(), text: last.wish, writtenAt: last.at, doneAt: null }];
}

/**
 * 바뀐 진행을 목표에 쓴다. 진행 중 목표가 없으면 새 목표를 심고(시작일 `now`), 진행에 목표가 없으면(씨앗의 목표를
 * 지움) 진행 중 목표를 지운다. 이탈 시작일은 포트폴리오에 둔다.
 */
export function withProgress(
  portfolio: PortfolioItem,
  progress: PlantProgress,
  now: string,
  newId: () => string = () => uuidv7()
): PortfolioItem {
  const open = openGoalOf(portfolio);
  const base = { ...portfolio, driftSince: progress.driftSince };
  if (!hasGoal(progress)) {
    return open ? { ...base, goals: portfolio.goals.filter((g) => g !== open) } : base;
  }
  const fruit = progress.fruitGoal;
  const amounts =
    progress.stageGoals.length > 0
      ? progress.stageGoals
      : [
          ...progress.goalHistory.map((g) => g.amount),
          ...(progress.goalAmount !== null ? [progress.goalAmount] : []),
          ...(fruit ? [fruit.amount] : []),
        ];
  const reachedAt = [
    ...progress.goalHistory.map((g) => g.reachedAt),
    ...(fruit ? [fruit.reachedAt] : []),
  ];
  const current: GoalItem = open ?? {
    id: goalIdOf(portfolio.id, progress.season),
    seq: progress.season,
    stages: [],
    startValue: null,
    startedAt: now,
    endedAt: null,
    plantKind: null,
    increaseUnit: null,
    increaseValue: null,
    wishes: [],
  };
  const next: GoalItem = {
    ...current,
    stages: amounts.slice(0, GOAL_STAGE_COUNT).map((amount, i) => ({
      amount,
      reachedAt: reachedAt[i] ?? null,
    })),
    startValue: progress.stageBase,
    plantKind: progress.plantKind,
    wishes: syncWishes(current.wishes, progress, newId),
  };
  return {
    ...base,
    goals: open ? portfolio.goals.map((g) => (g === open ? next : g)) : [...portfolio.goals, next],
  };
}

/** 진행 중 목표에 정한 방식과 적은 값을 적는다 (`goalIncreaseFields`). 진행 중 목표가 없으면 그대로. */
export function withOpenGoalIncrease(
  portfolio: PortfolioItem,
  increase: GoalIncreaseValue | null
): PortfolioItem {
  const open = openGoalOf(portfolio);
  if (!open) return portfolio;
  const fields = goalIncreaseFields(increase);
  return {
    ...portfolio,
    goals: portfolio.goals.map((g) => (g === open ? { ...g, ...fields } : g)),
  };
}

/** 진행 중 목표를 끝낸다 (수확). 진행 중 목표가 없으면 그대로. */
export function endOpenGoal(portfolio: PortfolioItem, now: string): PortfolioItem {
  const open = openGoalOf(portfolio);
  if (!open) return portfolio;
  return {
    ...portfolio,
    goals: portfolio.goals.map((g) => (g === open ? { ...g, endedAt: now } : g)),
  };
}
