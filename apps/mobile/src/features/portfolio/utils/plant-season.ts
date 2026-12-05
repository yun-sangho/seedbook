import { m } from "@seedbook/domain/copy";
import { kstMidnight } from "@seedbook/domain/kst";
import { MAX_PLANT_STAGE } from "../types/constants";
import type { PlantKind, PlantProgress, PlantStage, PlantWish } from "../types/types";
import { lastReachedGoal, type PortfolioValuation } from "./portfolio-plant";

/**
 * 포트폴리오 식물의 성장·수확 규칙 (명세 `docs/plant-growth.md` §3·§4·§5).
 *
 * - 씨앗을 심을 때 **최종 목표 하나**를 정한다 (지금 평가금액보다 큰 금액 — 목표 금액 프리셋은 `goal-presets.ts`).
 *   최종 목표까지를 네 걸음(새싹·묘목·나무·꽃)으로 나눈 단계 목표
 *   (`stageGoals`, `planStageGoals`)는 처음엔 좁고 갈수록 넓다 — 처음엔 빨리 자라고 목표에 가까울수록 오래 걸린다.
 * - 금액이 다음 단계 목표에 닿고 **포트폴리오가 기준 안** 이어야 자란다. 한 평가에 지난 단계를 모두 지나간다.
 *   최종 목표를 이루면 꽃 단계가 되며 금꽃이 피고 바로 수확할 수 있다 (익어 가는 단계는 없다). 수확하면 그 목표가 끝나고(기록으로 남는다)
 *   빈 화분으로 돌아간다.
 * - 단계 목표가 없는 식물(이 규칙 전에 심은 식물)은 예전처럼 단계마다 목표를 정한다 — 목표를 정하면 그때부터
 *   남은 단계를 나눈다.
 * - `season` 은 목표 순번(`goal.seq`)이다. 화면에는 보이지 않고 목표 id·아바타
 *   비교에만 쓴다.
 * - 비중 이탈을 처음 본 날(`driftSince`)부터 센 기간으로 시든다. 시듦은 보이기만 한다.
 * - 시장 하락은 비로만 보인다 (마지막 달성 목표보다 5% 넘게 낮거나, 연결 계좌 하나라도 원금 아래일 때 —
 *   `accountLossRain`). 회복하면 그친다.
 *
 * 배포 전에 저장된 식물(이전 규칙)은 그대로 읽힌다: 단계·목표·이력은 그대로, 이미 정해 둔 목표는 그대로
 * 유효, 이탈 기간은 배포 뒤 첫 평가부터 센다. 예전 다섯 단계(꽃·열매) 목표는 읽을 때 네 단계로 맞춘다
 * (`read-goals.ts` `toGoalSteps`).
 */

/** 단계 목표를 올려 맞추는 단위 (원). */
const STAGE_GOAL_UNIT = 10_000;
/** 소원 최대 길이 (클라이언트 검사, 레코드 정의는 제한하지 않는다). */
export const WISH_MAX_LENGTH = 100;

const DAY_MS = 24 * 60 * 60 * 1000;

/** 한 평가 — 평가금액, 시세가 다 왔는지, 포트폴리오가 기준을 벗어났는지. */
export interface PlantEvaluation extends Pick<PortfolioValuation, "value" | "pricesComplete"> {
  drifting: boolean;
}

// ─── 목표 검사 ──────────────────────────────────────────────────────────────

export type NextGoalError = "invalid" | "ripe" | "prices-loading" | "not-above-value";

/** 목표 검사 실패 문구. */
export function nextGoalErrorMessage(error: NextGoalError): string {
  switch (error) {
    case "invalid":
      return m.portfolios_goal_error_invalid();
    case "ripe":
      return m.portfolios_goal_error_ripe();
    case "prices-loading":
      return m.portfolios_goal_error_prices_loading();
    case "not-above-value":
      return m.portfolios_goal_error_not_above_value();
  }
}

/**
 * 새 목표 검사 — 1원 이상, 목표를 이루기(금꽃) 전, 시세가 다 온 뒤 (단계 목표를 지금 평가금액부터
 * 나누므로), 지금 평가금액보다 클 것 (같으면 바로 도달이라 막는다). 레코드 정의의 검증(`min: 1`)은 바꾸지 않는다.
 */
export function nextGoalError(
  progress: Pick<PlantProgress, "fruitGoal">,
  amount: number,
  valuation: Pick<PortfolioValuation, "value" | "pricesComplete">
): NextGoalError | null {
  if (!Number.isSafeInteger(amount) || amount <= 0) return "invalid";
  if (progress.fruitGoal !== null) return "ripe";
  if (!valuation.pricesComplete) return "prices-loading";
  if (amount <= valuation.value) return "not-above-value";
  return null;
}

// ─── 성장 ───────────────────────────────────────────────────────────────────

// ─── 단계 목표 ──────────────────────────────────────────────────────────────

/**
 * 최종 목표까지 네 걸음(새싹·묘목·나무·꽃)의 비중 — 처음엔 빨리 자라고 갈수록 오래 걸린다
 * (누적 15·35·65·100%).
 */
export const STAGE_STEP_WEIGHTS: readonly number[] = [15, 20, 30, 35];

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
 * 최종 목표까지의 단계 목표 네 개 (식물 종류의 걸음 비중, `stageStepWeights`). 이미 이룬 단계는 이룬 금액 그대로, 남은 걸음은 지금(평가금액과 마지막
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
 * 막대 — 출발 금액(심을 때) 뒤로 늘어난 금액이 최종 목표까지의 몇 % 인지 (0~100, 소수 버림). 출발 금액이 없는
 * 예전 식물은 0원부터. 목표가 없으면 null.
 */
export function seasonGoalPercent(
  progress: Pick<PlantProgress, "stageGoals" | "stageBase" | "goalAmount">,
  value: number
): number | null {
  const final = finalGoalOf(progress);
  if (final === null || final <= 0) return null;
  const base = progress.stageBase !== null && progress.stageBase < final ? progress.stageBase : 0;
  const ratio = (value - base) / (final - base);
  return Math.min(100, Math.max(0, Math.floor(ratio * 100)));
}

/**
 * 막대 위 단계 눈금 — 마지막(최종 목표) 앞의 단계 목표마다 막대의 몇 % 자리인지 (`seasonGoalPercent` 와 같은 자,
 * 출발 금액 0% ~ 최종 목표 100%). 막대 끝과 겹치는 단계는 뺀다. 단계 목표가 없으면 빈 배열.
 */
export function stageMarkPercents(
  progress: Pick<PlantProgress, "stageGoals" | "stageBase" | "goalAmount">
): number[] {
  const final = finalGoalOf(progress);
  if (final === null || final <= 0) return [];
  const base = progress.stageBase !== null && progress.stageBase < final ? progress.stageBase : 0;
  return progress.stageGoals
    .slice(0, -1)
    .map((goal) => ((goal - base) / (final - base)) * 100)
    .filter((percent) => percent > 0 && percent < 100);
}

/**
 * 최종 목표를 정한다 (null 이면 지운다 — 씨앗이면 빈 화분으로). 단계 목표를 다시 나누고 다음 단계 목표를
 * 향한다. 목표를 이룬(금꽃) 식물은 부르지 않는다 (`nextGoalError`).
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

/** 이번 수확 주기의 최종 목표 (단계 목표가 없는 예전 식물은 지금 목표). */
export function finalGoalOf(
  progress: Pick<PlantProgress, "stageGoals" | "goalAmount">
): number | null {
  return progress.stageGoals.at(-1) ?? progress.goalAmount;
}

/** 다음 단계 목표가 비어 있으면 단계 목표에서 채운다 (옛 앱이 자란 뒤 비운 경우). 그대로면 같은 참조. */
function withNextStageGoal<T extends PlantProgress>(progress: T): T {
  if (progress.goalAmount !== null || progress.fruitGoal !== null) return progress;
  const next = progress.stageGoals[progress.growthStage];
  return next === undefined ? progress : { ...progress, goalAmount: next };
}

/** 이번 평가로 목표를 이뤘는가 — 목표가 있고, 시세가 다 왔고, 금액이 닿았고, 포트폴리오가 기준 안. */
function reachesGoal(progress: PlantProgress, evaluation: PlantEvaluation): boolean {
  const { goalAmount } = progress;
  return (
    goalAmount !== null &&
    evaluation.pricesComplete &&
    evaluation.value >= goalAmount &&
    !evaluation.drifting
  );
}

/**
 * 목표를 이뤘으니 한 단계 자란다. 꽃(마지막 단계)까지 자라면 목표 달성 (`fruitGoal`, 금꽃). 아니면 단계 목표가
 * 있을 때 다음 단계 목표를 향한다.
 */
function growOneStage<T extends PlantProgress>(progress: T, now: string): T {
  const goal = { amount: progress.goalAmount as number, reachedAt: now };
  const grown = {
    ...progress,
    goalAmount: null,
    growthStage: Math.min(progress.growthStage + 1, MAX_PLANT_STAGE) as PlantStage,
    goalHistory: [...progress.goalHistory, goal],
  };
  if (grown.growthStage >= MAX_PLANT_STAGE) return { ...grown, fruitGoal: goal };
  return withNextStageGoal(grown);
}

/**
 * 목표를 이뤘으면 자란 진행 (이룬 목표는 이력에 남는다). 단계 목표가 있으면 금액이 지난 단계를 한 번에
 * 지나가고, 없으면(예전 식물) 한 단계만 자라고 다음 목표를 비운다. 꽃(4단계)까지 자라면 목표 달성 — 금꽃이
 * 핀다 (`fruitGoal`). 그대로면 같은 참조를 돌려준다.
 */
export function advancePlant<T extends PlantProgress>(
  progress: T,
  evaluation: PlantEvaluation,
  now: string
): T {
  let next = withNextStageGoal(progress);
  while (next.fruitGoal === null && reachesGoal(next, evaluation)) {
    next = growOneStage(next, now);
  }
  return next;
}

/**
 * 목표 상태.
 * - `needs-goal`: 목표를 정해야 한다 (씨앗이거나 방금 한 단계 자랐다)
 * - `set`: 목표를 향해 자라는 중
 * - `blocked-by-drift`: 금액은 목표에 닿았는데 포트폴리오가 기준을 벗어남 — 비중을 맞추면 자란다
 * - `ripe`: 목표를 이뤘다 (꽃 단계, 금꽃) — 바로 수확할 수 있다 (시듦·비와 상관없이)
 */
export type SeasonGoalState = "needs-goal" | "set" | "blocked-by-drift" | "ripe";

/** 저장된 진행의 목표 상태. 이번 평가로 자랄 수 있으면 `advancePlant` 를 먼저 저장한다. */
export function seasonGoalState(
  progress: PlantProgress,
  evaluation: PlantEvaluation
): SeasonGoalState {
  if (progress.fruitGoal !== null) return "ripe";
  if (progress.goalAmount === null) return "needs-goal";
  const reachedAmount = evaluation.pricesComplete && evaluation.value >= progress.goalAmount;
  return reachedAmount && evaluation.drifting ? "blocked-by-drift" : "set";
}

// ─── 이탈 기간·시듦 ─────────────────────────────────────────────────────────

/** KST 날짜 `now` 의 00:00 (ISO). */
function kstStartOfDay(now: string): string {
  return kstMidnight(new Date(now)).toISOString();
}

/**
 * 시세가 다 온 평가에서 이탈 시작일을 기록한다. 이탈인데 없으면 오늘(KST) 시작, 기준 안인데 있으면
 * 지운다 (바로 회복). 그대로면 같은 참조.
 */
export function trackDriftSince<T extends PlantProgress>(
  progress: T,
  drifting: boolean,
  now: string
): T {
  if (drifting && progress.driftSince === null) {
    return { ...progress, driftSince: kstStartOfDay(now) };
  }
  if (!drifting && progress.driftSince !== null) return { ...progress, driftSince: null };
  return progress;
}

/** 이탈한 지 며칠 (KST 달력일). 앱을 열지 않은 날도 센다. 이탈이 없거나 읽을 수 없으면 0. */
export function driftDays(driftSince: string | null, now: string): number {
  if (driftSince === null) return 0;
  const since = Date.parse(driftSince);
  if (Number.isNaN(since)) return 0;
  const from = Date.parse(kstStartOfDay(new Date(since).toISOString()));
  const to = Date.parse(kstStartOfDay(now));
  return Math.max(0, Math.round((to - from) / DAY_MS));
}

/** 시듦 단계 (일수 하한 → wilt). 7일 전에는 기울기만. */
const WILT_STEPS: ReadonlyArray<readonly [number, number]> = [
  [28, 1],
  [14, 0.7],
  [7, 0.35],
];

/** 이탈 기간의 시듦 정도 (0~1). 평가금액 하락은 시들게 하지 않는다. */
export function plantWilt(days: number): number {
  for (const [minDays, wilt] of WILT_STEPS) if (days >= minDays) return wilt;
  return 0;
}

/** 마지막으로 달성한 목표보다 이만큼(비율) 아래까지는 비가 오지 않는다. */
export const RAIN_START_DROP = 0.05;
/** 마지막으로 달성한 목표보다 이만큼(비율) 내려가면 비가 가장 많이 온다. */
export const FULL_RAIN_DROP = 0.2;

/**
 * 비 세기 (0~1). 시장 하락을 뜻한다 — 사용자가 할 일은 기다리는 것이라 식물(잎 색·처짐)은 바꾸지 않는다.
 * 마지막으로 달성한 목표(한 목표 성장에서는 마지막으로 이룬 단계 목표)보다 `RAIN_START_DROP` 넘게 내려가면
 * 오기 시작해 `FULL_RAIN_DROP` 에서 가장 많이 온다. 다시 오르면 그친다. 시세가 다 오기 전이나 달성한 목표가
 * 없으면 0.
 */
export function plantRain(
  value: number,
  lastGoalAmount: number | null,
  pricesComplete: boolean
): number {
  if (!pricesComplete || lastGoalAmount === null || lastGoalAmount <= 0) return 0;
  const drop = (lastGoalAmount - value) / lastGoalAmount;
  const strength = (drop - RAIN_START_DROP) / (FULL_RAIN_DROP - RAIN_START_DROP);
  return Math.min(1, Math.max(0, strength));
}

/** 연결 계좌 하나가 원금보다 이만큼(%) 손실이면 비가 가장 많이 온다. */
export const FULL_RAIN_LOSS_PERCENT = 20;

/**
 * 계좌 손실의 비 세기 (0~1). 포트폴리오 전체가 내리지 않았어도 연결 계좌 하나라도 원금 아래(수익률 < 0)면
 * 비가 오기 시작해, 가장 큰 손실이 `FULL_RAIN_LOSS_PERCENT` 일 때 가장 많이 온다 (사용자 결정 2026-11-28).
 * `worstReturnRate` 는 연결 계좌 중 가장 낮은 수익률 (%), 판정할 계좌가 없으면 null.
 */
export function accountLossRain(worstReturnRate: number | null): number {
  if (worstReturnRate === null || !(worstReturnRate < 0)) return 0;
  return Math.min(1, -worstReturnRate / FULL_RAIN_LOSS_PERCENT);
}

// ─── 한 평가 ────────────────────────────────────────────────────────────────

/**
 * 한 평가로 저장할 진행 — 목표를 이뤘으면 자라고(`advancePlant`), 이탈 시작일을 기록한다
 * (`trackDriftSince`). 시세가 다 오기 전에는 아무것도 바꾸지 않는다. 그대로면 같은 참조.
 */
export function evaluatePlant<T extends PlantProgress>(
  progress: T,
  evaluation: PlantEvaluation,
  now: string
): T {
  if (!evaluation.pricesComplete) return progress;
  return trackDriftSince(advancePlant(progress, evaluation, now), evaluation.drifting, now);
}

/** 화면이 그리는 식물 상태 (한 평가 뒤). */
export interface PlantStatus {
  /** 지금 단계 (이번 평가로 목표를 이뤘으면 자란 뒤의 단계). */
  stage: PlantStage;
  /**
   * 빈 화분 — 목표가 없는 포트폴리오 (씨앗 단계에서 목표가 없음). 목표를 더하면 씨앗이 심긴다.
   * 포트폴리오가 꼭 목표를 가질 필요는 없다.
   */
  empty: boolean;
  goalState: SeasonGoalState;
  /** 향하는 다음 단계 목표 (원). `set`·`blocked-by-drift` 일 때만. */
  goalAmount: number | null;
  /** 이번 수확 주기의 최종 목표 (원, 막대가 향하는 곳). `set`·`blocked-by-drift` 일 때만. */
  finalGoalAmount: number | null;
  /** 막대 — 심은 뒤 늘어난 금액이 최종 목표까지의 몇 % 인지 (`seasonGoalPercent`). 목표가 없으면 null. */
  goalPercent: number | null;
  /** 목표까지 남은 금액 (원). 목표가 없으면 null. */
  remainingToNextStage: number | null;
  /** 막대 위 단계 눈금 (%, `stageMarkPercents`). 목표가 없으면 빈 배열. */
  stageMarks: number[];
  /** 포트폴리오가 기준을 벗어났다 (연결 계좌·목표 비중이 없으면 false). */
  drifting: boolean;
  /** 이탈한 지 며칠 (이탈이 아니면 0). */
  driftDays: number;
  /** 시듦 (0·0.35·0.7·1) — 이탈 기간으로만. */
  wilt: number;
  /** 비 (0~1) — 시장 하락. */
  rain: number;
  /** 목표를 이뤘다 — 금꽃이 피었다 (바로 수확할 수 있다). */
  ripe: boolean;
  /** 이번 평가로 저장할 진행이 바뀌었다 — 호출측이 `evaluatePlant` 결과를 저장해야 한다. */
  changed: boolean;
}

export function computePlantStatus(
  progress: PlantProgress,
  evaluation: PlantEvaluation,
  now: string
): PlantStatus {
  const next = evaluatePlant(progress, evaluation, now);
  const goalState = seasonGoalState(next, evaluation);
  const goalAmount =
    goalState === "set" || goalState === "blocked-by-drift" ? next.goalAmount : null;
  const days = driftDays(next.driftSince, now);
  const lastGoal = next.fruitGoal ?? lastReachedGoal(next);
  return {
    stage: next.growthStage,
    empty: next.growthStage === 0 && next.goalAmount === null,
    goalState,
    goalAmount,
    finalGoalAmount: goalAmount === null ? null : finalGoalOf(next),
    goalPercent: goalAmount === null ? null : seasonGoalPercent(next, evaluation.value),
    remainingToNextStage: goalAmount === null ? null : Math.max(0, goalAmount - evaluation.value),
    stageMarks: goalAmount === null ? [] : stageMarkPercents(next),
    drifting: evaluation.drifting,
    driftDays: days,
    wilt: plantWilt(days),
    rain: plantRain(evaluation.value, lastGoal?.amount ?? null, evaluation.pricesComplete),
    ripe: next.fruitGoal !== null,
    changed: next !== progress,
  };
}

// ─── 씨앗 심기·소원 ────────────────────────────────────────────────────────
// 수확은 진행 중 목표를 끝내는 것이다 (`goal-progress.ts` `endOpenGoal`) — 끝난 목표가 그 기록이다.

export type WishError = "too-long";

/** 소원 검사 — 비워 둘 수 있고 최대 100자. */
export function wishError(wish: string): WishError | null {
  return wish.trim().length > WISH_MAX_LENGTH ? "too-long" : null;
}

/** 소원 이력에 하나를 더한다 (소원은 줄마다 남는다 — `wish` 레코드). */
function appendWish(history: readonly PlantWish[], entry: PlantWish): PlantWish[] {
  return [...history, entry];
}

/**
 * 씨앗 심기 — 식물 종류·소원을 정한다 (첫 목표는 `setSeasonGoal`). 새 목표라 소원 이력은 첫 소원부터
 * 다시 시작한다 (소원을 비워 두면 빈 이력).
 */
export function startPlantSeason<T extends PlantProgress>(
  progress: T,
  input: { plantKind: PlantKind; wish: string },
  now: string
): T {
  const wish = input.wish.trim();
  return {
    ...progress,
    plantKind: input.plantKind,
    wish,
    wishHistory: wish ? [{ wish, at: now }] : [],
  };
}

/**
 * 소원을 고친다 (언제든) — 이력 끝에 남긴다. 그대로면 같은 참조를 돌려준다 (저장·동기화할 것이 없다).
 * 이력이 생기기 전에 정한 소원은 정한 때를 모르는 항목(`at: null`)으로 먼저 남긴다.
 */
export function changePlantWish<T extends PlantProgress>(
  progress: T,
  wish: string,
  now: string
): T {
  const next = wish.trim();
  if (next === progress.wish) return progress;
  const history =
    progress.wishHistory.length === 0 && progress.wish
      ? [{ wish: progress.wish, at: null }]
      : progress.wishHistory;
  return { ...progress, wish: next, wishHistory: appendWish(history, { wish: next, at: now }) };
}

/** 화면의 소원 이력 — 최근이 앞. 이력이 생기기 전에 정한 소원만 있으면 그 하나 (`at: null`). */
export function wishHistoryNewestFirst(
  progress: Pick<PlantProgress, "wish" | "wishHistory">
): PlantWish[] {
  if (progress.wishHistory.length === 0) {
    return progress.wish ? [{ wish: progress.wish, at: null }] : [];
  }
  return [...progress.wishHistory].reverse();
}
