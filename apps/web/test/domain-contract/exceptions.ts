import type { RecordType } from "@seedbook/domain";

/**
 * 레코드 정의(`packages/domain`) 와 지금 코드의 대조에서 뺄 것. 이유 없이 넣지 않는다.
 *
 * - `PLANNED`: 정의(설계)에는 있지만 아직 코드에 없는 것. 그 단계 PR 이 코드를 추가하면 대조 테스트가
 *   "이미 있다" 로 실패하니 여기서 지운다.
 * - `LEGACY`: 코드에는 있지만 정의에 넣지 않는 것 (이유를 적는다).
 */

/** 아직 서버 테이블이 없는 레코드 → 만들 단계. */
export const PLANNED_SERVER_TABLES: Partial<Record<RecordType, string>> = {};

/** 아직 서버에 없는 컬럼 (레코드 → 컬럼 → 단계). */
export const PLANNED_SERVER_COLUMNS: Partial<Record<RecordType, Record<string, string>>> = {};

/** 서버에 있지만 정의에 넣지 않는 컬럼 (레코드 → 컬럼 → 이유). */
export const LEGACY_SERVER_COLUMNS: Partial<Record<RecordType, Record<string, string>>> = {
  portfolio: {
    goalAmount: "v4 에서 portfolio_goal 로 옮김 (db:backfill:goals) — 다음 PR 에서 지운다",
    growthStage: "v4 에서 portfolio_goal 로 옮김 (db:backfill:goals) — 다음 PR 에서 지운다",
    goalHistory: "v4 에서 portfolio_goal 로 옮김 (db:backfill:goals) — 다음 PR 에서 지운다",
    season: "v4 에서 portfolio_goal 로 옮김 (db:backfill:goals) — 다음 PR 에서 지운다",
    plantKind: "v4 에서 portfolio_goal 로 옮김 (db:backfill:goals) — 다음 PR 에서 지운다",
    plantName: "v4 에서 portfolio_goal 로 옮김 (db:backfill:goals) — 다음 PR 에서 지운다",
    wish: "v4 에서 portfolio_goal 로 옮김 (db:backfill:goals) — 다음 PR 에서 지운다",
    wishHistory: "v4 에서 portfolio_goal 로 옮김 (db:backfill:goals) — 다음 PR 에서 지운다",
    fruitGoal: "v4 에서 portfolio_goal 로 옮김 (db:backfill:goals) — 다음 PR 에서 지운다",
    stageGoals: "v4 에서 portfolio_goal 로 옮김 (db:backfill:goals) — 다음 PR 에서 지운다",
    stageBase: "v4 에서 portfolio_goal 로 옮김 (db:backfill:goals) — 다음 PR 에서 지운다",
    note: "v5 에서 지움 (화면에 없다) — 다음 PR 에서 지운다",
    driftSince: "v5 에서 기기 상태로 (식물 시듦) — 다음 PR 에서 지운다",
  },
  account: {
    accountType: "v5 에서 accountKind 로 옮김 (db:backfill:v5) — 다음 PR 에서 지운다",
    currency: "v5 에서 지움 (금액은 원 하나) — 다음 PR 에서 지운다",
    initialInvestment: "v5 에서 principal 로 옮김 (db:backfill:v5) — 다음 PR 에서 지운다",
    currentValue: "v5 에서 지움 (평가금액은 계산한다) — 다음 PR 에서 지운다",
    note: "v5 에서 지움 (화면에 없다) — 다음 PR 에서 지운다",
  },
  holding: {
    currency: "v5 에서 지움 (금액은 원 하나) — 다음 PR 에서 지운다",
    memo: "v5 에서 지움 (화면에 없다) — 다음 PR 에서 지운다",
  },
  allocation: { currency: "v5 에서 지움 (금액은 원 하나) — 다음 PR 에서 지운다" },
  rebalancing: {
    accountId: "v5 에서 rebalancing_account 로 옮김 (db:backfill:v5) — 다음 PR 에서 지운다",
    accountName: "v5 에서 rebalancing_account 로 옮김 (db:backfill:v5) — 다음 PR 에서 지운다",
    cashDelta: "v5 에서 rebalancing_account 로 옮김 (db:backfill:v5) — 다음 PR 에서 지운다",
    result: "v5 에서 rebalancing_account 로 옮김 (db:backfill:v5) — 다음 PR 에서 지운다",
  },
  rebalancingTask: {
    executedQuantity: "v5 에서 filledQuantity 로 옮김 (db:backfill:v5) — 다음 PR 에서 지운다",
    executedPrice: "v5 에서 filledAmount 로 옮김 (db:backfill:v5) — 다음 PR 에서 지운다",
    done: "v5 에서 status 로 옮김 (db:backfill:v5) — 다음 PR 에서 지운다",
  },
  settings: {
    storageMode: "저장 모드는 동기화 밖 계정 상태 (사용자 결정)",
    storageModeChosenAt: "저장 모드는 동기화 밖 계정 상태 (사용자 결정)",
  },
};

/**
 * 지금 클라이언트·서버 검증에 없는 필드 (레코드 → 필드 → 단계). 클라이언트 타입·동기화 설정·
 * 서버 검증 대조에서 뺀다.
 */
export const PLANNED_CLIENT_FIELDS: Partial<Record<RecordType, Record<string, string>>> = {
  account: { portfolioId: "v2-4b: 지금은 portfolio.accountIds 가 원본" },
};

/**
 * 서버 컬럼이 정의보다 느슨한 필드 (레코드 → 필드 → 이유). 깨는 변경으로 더한 필수 필드인데 옛 행이 있어 컬럼을
 * nullable 로 두고 backfill 로 채운 것 — 다음 PR 에서 NOT NULL 로 조인다.
 */
export const NULLABLE_UNTIL_BACKFILL: Partial<Record<RecordType, Record<string, string>>> = {
  rebalancingTask: { accountId: "v5 — db:backfill:v5 가 옛 할 일에 채운다" },
};
