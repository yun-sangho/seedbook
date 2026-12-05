import { m } from "@seedbook/domain/copy";
import type { DriftMode, PlantProgress } from "./types";

/**
 * 포트폴리오 합계 비중 상한 (단위: %).
 * 합이 이 값을 초과하면 validation 에서 하드 에러로 처리한다.
 */
export const MAX_TOTAL_PERCENT = 100;

/**
 * 리밸런싱 권장 액션 판정 기본 임계값 (단위: %).
 * |gapPercent| 가 이 값보다 작으면 "유지" 로 판정한다.
 */
export const DEFAULT_REBALANCE_THRESHOLD_PERCENT = 1;

/**
 * 이격률 경고 기본 임계값 (단위: %).
 * 포트폴리오별로 오버라이드 가능. `driftMode` 로 잰 |이격률| 이 이 값보다 크면 경고 배지 노출.
 */
export const DEFAULT_DRIFT_THRESHOLD_PERCENT = 5;

/** 이격률 계산 방식 (고르는 순서). */
export const DRIFT_MODES: readonly DriftMode[] = ["relative", "absolute"];

/** 이격률 계산 방식 표시 이름. */
export function driftModeLabel(mode: DriftMode): string {
  return mode === "relative"
    ? m.portfolios_drift_mode_relative()
    : m.portfolios_drift_mode_absolute();
}

/** 포트폴리오의 이격률 계산 방식 기본값 — 목표 비중의 % (relative, 레코드 정의·서버 컬럼 기본값과 같다). */
export const DEFAULT_DRIFT_MODE: DriftMode = "relative";

export { MAX_PLANT_STAGE } from "@seedbook/domain/v1/portfolio-types";

/**
 * 목표 하나의 단계 수 — 새싹·묘목·나무·꽃. 마지막(꽃, 금꽃이 핀다)이 목표 달성이다. 레코드 정의는 예전
 * 다섯 단계(꽃·열매)까지 받지만(`GOAL_STAGE_COUNT`), 앱은 읽을 때 넷으로 맞춘다 (`read-goals.ts`).
 */
export const GOAL_STEP_COUNT = 4;

/** 목표를 정하기 전의 식물 — 씨앗. */
export const INITIAL_PLANT_PROGRESS: PlantProgress = {
  goalAmount: null,
  growthStage: 0,
  goalHistory: [],
  season: 1,
  plantKind: null,
  wish: "",
  wishHistory: [],
  fruitGoal: null,
  stageGoals: [],
  stageBase: null,
  driftSince: null,
};
