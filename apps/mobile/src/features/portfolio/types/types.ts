import type { GoalIncreaseUnit } from "@seedbook/domain";
import type { GoalStage, PlantKind, PlantStage } from "@seedbook/domain/v1/portfolio-types";

export type { GoalStage, PlantKind, PlantStage } from "@seedbook/domain/v1/portfolio-types";

/** 이루면 하고 싶은 일 한 줄 (`wish` 레코드). 가장 최근에 적은 줄이 그 목표의 지금 소원. */
export interface WishItem {
  id: string;
  text: string;
  writtenAt: string | null;
  doneAt: string | null;
}

/**
 * 목표 한 건 (`goal` 레코드) — 씨앗을 심어 열매를 수확하기까지. `endedAt` 이 null 이면 진행 중이다.
 * id = uuidv5(포트폴리오 id, "goal:<seq>") (`goalIdOf`).
 */
export interface GoalItem {
  id: string;
  seq: number;
  stages: GoalStage[];
  startValue: number | null;
  startedAt: string | null;
  endedAt: string | null;
  plantKind: PlantKind | null;
  /** 목표를 정한 방식과 적은 값 — percent 면 더할 % (10 = 10%), amount 면 더할 금액(원). 읽기는 `storedGoalIncrease`. */
  increaseUnit: GoalIncreaseUnit | null;
  increaseValue: number | null;
  wishes: WishItem[];
}

/** 이룬 목표 하나 (단계). `amount` 는 원, `reachedAt` 은 이룬 ISO 시각. */
export interface PlantGoal {
  amount: number;
  reachedAt: string;
}

/** 적은 소원 하나. `at` 이 null 이면 적은 때를 모른다. */
export interface PlantWish {
  wish: string;
  at: string | null;
}

/**
 * 진행 중 목표를 식물 성장 규칙(`plant-season.ts`)이 다루는 모양으로 본 것 (`goal-progress.ts` 가 목표 ↔ 이
 * 모양을 옮긴다). 저장하지 않는다 — 원본은 `PortfolioItem.goals` 다.
 */
export interface PlantProgress {
  /** 향하는 다음 단계 목표 (원). 목표가 없거나 목표를 이뤘으면 null. */
  goalAmount: number | null;
  growthStage: PlantStage;
  /** 이룬 단계 목표 (새싹~꽃, 최대 4). */
  goalHistory: PlantGoal[];
  /** 목표 순번 (`GoalItem.seq`). 목표가 없으면 다음에 심을 순번. */
  season: number;
  plantKind: PlantKind | null;
  wish: string;
  wishHistory: PlantWish[];
  /**
   * 이룬 마지막 단계 목표 (네 번째, 꽃 — 금꽃이 핀다). 있으면 목표 달성이라 수확할 수 있다. `goalHistory` 의
   * 마지막과 같다. (이름은 예전 "열매" 그대로.)
   */
  fruitGoal: PlantGoal | null;
  stageGoals: number[];
  stageBase: number | null;
  driftSince: string | null;
}

/**
 * 포트폴리오 종목 비중 항목.
 *
 * 한 종목에 대한 목표 비중(%)을 정의한다. 실제 보유 수량/금액은 별도
 * `features/investments` 데이터에서 산출하며, 여기서는 보관하지 않는다.
 */
export interface PortfolioAllocation {
  id: string; // `uuidv7()` 로 생성 (옛 데이터는 v4)
  market: string; // "KOSPI" | "KOSDAQ"
  ticker: string;
  name: string;
  targetPercent: number; // 0~100, 소수 허용 (예: 12.5)
}

/**
 * 이격률 계산 방식.
 * - `relative`: 목표 비중의 % — (현재 − 목표) ÷ 목표. 목표 20% → 현재 25% 면 25%.
 * - `absolute`: 비중 차이 (%p) — 현재 − 목표. 목표 20% → 현재 25% 면 5%.
 */
export type DriftMode = "relative" | "absolute";

/**
 * 모델 포트폴리오 정의.
 *
 * 사용자가 원하는 자산 배분(allocations) + 메타데이터를 묶는 단위.
 * 여러 개를 만들고 비교할 수 있다.
 */
export interface PortfolioItem {
  id: string;
  name: string; // "안정형", "공격형", "AI 테마" 등
  color: string; // ACCOUNT_COLORS 에서 자동 할당
  allocations: PortfolioAllocation[];
  /**
   * 이 포트폴리오가 적용되는 `InvestmentItem.id` 목록.
   * 빈 배열이면 적용 계좌가 없는 것 — 리밸런싱 비교가 불가능한 상태.
   */
  accountIds: string[];
  /** 이격률 계산 방식 (`driftThresholdPercent` 를 이 방식으로 잰 값과 비교한다). */
  driftMode: DriftMode;
  /**
   * 이격률 경고 임계값 (%). `driftMode` 로 잰 |이격률| 이 이 값보다 크면 이격 초과로 판정.
   * 매수/매도 action 판정용 임계값과는 별개 (그쪽은 `DEFAULT_REBALANCE_THRESHOLD_PERCENT`).
   */
  driftThresholdPercent: number;
  /** 목표들 (오래된 순, `seq`). 진행 중은 `endedAt` 이 null 인 하나. */
  goals: GoalItem[];
  /**
   * 비중 이탈을 처음 본 시각 (KST 날짜 시작, 식물 시듦). 기준 안이면 null. 레코드 필드가 아닌 기기 상태다 — 보는 순간의
   * 판정이라 기기마다 다를 수 있다 (사용자 결정 2026-11-30). 알림의 이탈은 서버가 따로 센다.
   */
  driftSince: string | null;
  createdAt: string; // ISO timestamp
  updatedAt: string; // ISO timestamp
}
