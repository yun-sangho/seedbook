import type { REBALANCING_SCOPES } from "../records/rebalancing";
import type { REBALANCING_TASK_STATUSES } from "../records/rebalancing-task";

/** `realtime` = 장중 현재가, `close` = 해당 거래일 종가. */
export type StockPriceKind = "realtime" | "close";

/** 할 일의 진행 상태: 대기 → 주문 → 체결. 주문을 건너뛰고 바로 체결할 수도 있다. */
export type RebalancingTaskStatus = (typeof REBALANCING_TASK_STATUSES)[number];

/** 리밸런싱 범위 (`account` = 계좌 하나의 비중을 맞춘다). */
export type RebalancingScope = (typeof REBALANCING_SCOPES)[number];

/**
 * 리밸런싱 할 일 한 건 — 계좌 하나에서 종목 하나를 사거나 판다 (레코드 `rebalancingTask`).
 *
 * 시작 시점의 권장 매매를 그대로 스냅샷한다. 이후 시세가 바뀌어도 할 일은 바뀌지 않는다.
 */
export interface RebalancingTask {
  /** 레코드 id — uuidv5(리밸런싱 id, "<accountId>:<allocationId>") (`rebalancingTaskIdFor`). */
  id: string;
  /** 사고팔 계좌. */
  accountId: string;
  /** 포트폴리오 배분 id (리밸런싱 · 계좌 안에서 유일). */
  allocationId: string;
  market: string;
  ticker: string;
  name: string;
  action: RebalancingTaskAction;
  /** 사고팔 금액 (원, 양수) */
  amount: number;
  /** 시작 시점 종가 (원). 시세가 없었으면 null */
  price: number | null;
  /** 권장 수량 (주). 시작 시점 가격으로 고정. 가격이 없으면 null */
  quantity: number | null;
  /** 대기 / 주문 / 체결. */
  status: RebalancingTaskStatus;
  /**
   * 증권사에 넣은 주문 수량 (주) 과 주문 가격 (원, 주당) — 주문 중(`ordered`)이면 둘 다 있고, 매수 주문 금액은
   * 예수금에서 묶인다. 주문을 취소하면 null.
   */
  orderedQuantity: number | null;
  orderedPrice: number | null;
  /**
   * 지금까지 체결된 누적 수량 (주) 과 누적 체결 금액 (원, 수량 × 체결가의 합). 주문 중이면서 수량이 0 보다
   * 크면 "부분 체결" — 체결된 만큼은 거래한 것으로 보고 잔량(주문 수량 − 누적 수량)은 주문 중으로 남는다.
   * 체결(`filled`)이면 실제로 사고판 수량·금액이고, null 이면 권장 수량·시작 가격대로 거래한 것으로 본다.
   */
  filledQuantity: number | null;
  filledAmount: number | null;
  /** `price` 의 기준 시각 (ISO). 가격이 없거나 기록 전에 시작한 리밸런싱이면 null */
  priceAsOf: string | null;
  /** `price` 가 장중 시세인지 종가인지. `priceAsOf` 와 함께 null */
  priceKind: StockPriceKind | null;
}

/** 사기 · 팔기 (저장 값). 보여 줄 말은 화면이 정한다. */
export type RebalancingTaskAction = "buy" | "sell";

/**
 * 리밸런싱에 걸린 계좌 하나 (레코드 `rebalancingAccount`). 계좌가 지워져도 기록을 보여 줄 수 있도록 이름을
 * 함께 보관한다.
 */
export interface RebalancingSessionAccount {
  accountId: string;
  accountName: string;
  /**
   * 시작할 때 정한 거래 가능 금액 − 계좌 예수금 (원). + 면 새로 넣은 돈, − 면 매매에 쓰지 않고 남겨
   * 둔 돈 (계좌에서 빠지지 않는다).
   */
  cashDelta: number;
  /** 완료하며 계좌에 반영한 뒤의 구성 스냅샷. 계좌에 반영하지 않았으면 null. */
  result: RebalancingResult | null;
}

/**
 * 포트폴리오의 비중을 맞춘 한 번 (레코드 `rebalancing`).
 *
 * `completedAt` 이 null 이면 진행 중, 아니면 완료된 기록이다. 계좌/포트폴리오가 지워져도
 * 기록을 보여줄 수 있도록 이름을 함께 보관한다. 지금 앱은 계좌 하나(`accounts` 하나)만 만든다.
 */
export interface RebalancingSession {
  id: string;
  portfolioId: string;
  portfolioName: string;
  scope: RebalancingScope;
  /** 걸린 계좌 (지금은 하나). */
  accounts: RebalancingSessionAccount[];
  tasks: RebalancingTask[];
  startedAt: string; // ISO timestamp
  completedAt: string | null; // ISO timestamp
}

/** 리밸런싱 결과의 포트폴리오 종목 한 줄 (목표 순서). */
export interface RebalancingResultHolding {
  market: string;
  ticker: string;
  name: string;
  /** 반영 후 보유 수량 (주) */
  quantity: number;
  /** 이번 리밸런싱으로 바뀐 수량 (주). 매수 +, 매도 - */
  change: number;
  /** 포트폴리오 종목 + 예수금 중 비중 (%). 가격을 몰랐으면 null */
  percent: number | null;
  targetPercent: number;
}

export interface RebalancingResult {
  holdings: RebalancingResultHolding[];
  /** 반영 후 예수금 합 (원) */
  cash: number;
  /** 반영 전 예수금 합 (원). 이 필드가 생기기 전에 완료한 기록이면 없다. */
  cashBefore?: number | null;
  cashPercent: number | null;
}
