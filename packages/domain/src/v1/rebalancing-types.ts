import type { REBALANCING_STATUSES, REBALANCING_STOP_REASONS } from "../records/rebalancing";
import type { REBALANCING_ORDER_STATUSES } from "../records/rebalancing-task";

/** `realtime` = 장중 현재가, `close` = 해당 거래일 종가. */
export type StockPriceKind = "realtime" | "close";

/** 리밸런싱 상태: 진행 중 → 완료 / 중단. */
export type RebalancingStatus = (typeof REBALANCING_STATUSES)[number];

/** 중단 이유 (사용자 / 계좌 바뀜 / 목표 비중 바뀜). */
export type RebalancingStopReason = (typeof REBALANCING_STOP_REASONS)[number];

/** 주문 상태 (저장 값): 주문 중 / 체결 / 취소. */
export type RebalancingOrderStatus = (typeof REBALANCING_ORDER_STATUSES)[number];

/**
 * 할 일의 진행 상태 — 저장하지 않고 주문으로 계산한다 (`rebalancingTaskStatus`): 열린 주문이 있으면 주문 중,
 * 없고 체결된 수량이 있으면 체결, 그 밖은 대기.
 */
export type RebalancingTaskStatus = "pending" | "ordered" | "filled";

/** 사기 · 팔기 (저장 값). 보여 줄 말은 화면이 정한다. */
export type RebalancingTaskAction = "buy" | "sell";

/**
 * 할 일의 증권사 주문 하나 (레코드 `rebalancingOrder`). 체결 수량·금액은 이 주문의 누적이다 (평균가 = 금액 ÷
 * 수량). 취소해도 그 전까지 체결된 것은 남는다.
 */
export interface RebalancingOrder {
  /** 레코드 id — 기기가 만든 uuid v7. */
  id: string;
  quantity: number;
  price: number;
  filledQuantity: number;
  filledAmount: number;
  status: RebalancingOrderStatus;
  /** 주문한 시각 (ISO). */
  orderedAt: string;
}

/**
 * 포트폴리오 종목 하나의 시작 스냅샷 (레코드 `rebalancingTask` 의 공통 칸). 사고팔 할 일(`RebalancingTask`)과
 * 사고팔 것이 없는 종목(`RebalancingHold`) 모두 갖는다.
 */
export interface RebalancingStock {
  /** 레코드 id — uuidv5(계좌 줄 id, allocationId) (`rebalancingTaskIdFor`). */
  id: string;
  /** 이 종목을 사고팔 계좌 (계좌 줄에서 온 값 — 레코드 칸이 아니다). */
  accountId: string;
  /** 포트폴리오 배분 id (계좌 안에서 유일). */
  allocationId: string;
  market: string;
  ticker: string;
  name: string;
  /** 시작 때 목표 비중 (%). */
  targetPercent: number;
  /** 시작 때 계좌의 이 종목 보유 수량 합 (주). */
  startQuantity: number;
  /** 시작 시점 가격 (원). 시세가 없었으면 null */
  price: number | null;
  /** `price` 의 기준 시각 (ISO). 가격이 없으면 null */
  priceAsOf: string | null;
  /** `price` 가 장중 시세인지 종가인지. `priceAsOf` 와 함께 null */
  priceKind: StockPriceKind | null;
  /** 계좌에 반영할 때 결과 비중에 쓴 가격. 반영하지 않았거나 몰랐으면 null. */
  resultPrice: number | null;
}

/**
 * 리밸런싱 할 일 한 건 — 계좌 하나에서 종목 하나를 사거나 판다 (레코드 `rebalancingTask`, `buy`·`sell`).
 *
 * 시작 시점의 권장 매매를 그대로 스냅샷한다. 이후 시세가 바뀌어도 할 일은 바뀌지 않는다. 진행은 주문
 * (`orders`)으로 기록한다.
 */
export interface RebalancingTask extends RebalancingStock {
  action: RebalancingTaskAction;
  /** 사고팔 금액 (원, 양수) */
  amount: number;
  /** 권장 수량 (주). 시작 시점 가격으로 고정. 가격이 없으면 null */
  quantity: number | null;
  /** 주문 (주문한 순서). */
  orders: RebalancingOrder[];
}

/** 사고팔 것이 없는 포트폴리오 종목 (레코드 `rebalancingTask`, `hold`) — 결과에 종목 전부를 보이려고 둔다. */
export type RebalancingHold = RebalancingStock;

/**
 * 리밸런싱에 걸린 계좌 하나 (레코드 `rebalancingAccount`). 계좌가 지워져도 기록을 보여 줄 수 있도록 이름을
 * 함께 보관한다.
 */
export interface RebalancingSessionAccount {
  accountId: string;
  accountName: string;
  /** 시작 때 계좌 예수금 합 (원). */
  startCash: number;
  /**
   * 시작할 때 정한 거래 가능 금액 (원). 예수금보다 많으면 그만큼 새로 넣은 돈, 적으면 매매에 쓰지 않고 남겨 둔
   * 돈 (계좌에서 빠지지 않는다).
   */
  tradableAmount: number;
  /** 완료하며 계좌에 반영했는지. */
  applied: boolean;
}

/**
 * 포트폴리오의 비중을 맞춘 한 번 (레코드 `rebalancing`).
 *
 * 계좌/포트폴리오가 지워져도 기록을 보여줄 수 있도록 이름을 함께 보관한다. 지금 앱은 계좌 하나(`accounts`
 * 하나)만 만든다. 할 일·유지 종목은 레코드로는 계좌 줄 아래에 있지만 화면은 리밸런싱 단위로 펼쳐 본다
 * (`accountId` 로 계좌를 안다).
 */
export interface RebalancingSession {
  id: string;
  portfolioId: string;
  portfolioName: string;
  status: RebalancingStatus;
  /** 걸린 계좌 (지금은 하나). */
  accounts: RebalancingSessionAccount[];
  /** 사고팔 할 일. */
  tasks: RebalancingTask[];
  /** 사고팔 것이 없는 포트폴리오 종목. */
  holds: RebalancingHold[];
  startedAt: string; // ISO timestamp
  /** 끝낸 시각 (완료·중단). 진행 중이면 null. */
  endedAt: string | null;
  /** 중단 이유. 중단이 아니면 null. */
  stopReason: RebalancingStopReason | null;
}

/** 리밸런싱 결과의 포트폴리오 종목 한 줄 (목표 순서) — 시작 스냅샷 + 체결로 계산한다. */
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
  /** 반영 전 예수금 합 (원) */
  cashBefore: number;
  cashPercent: number | null;
}
