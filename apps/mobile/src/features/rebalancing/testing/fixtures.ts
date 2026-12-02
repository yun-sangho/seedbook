import type {
  RebalancingHold,
  RebalancingOrder,
  RebalancingSession,
  RebalancingSessionAccount,
  RebalancingTask,
} from "../types/types";

/** 테스트용 할 일 — 주문 없음(대기). */
export function taskFixture(overrides: Partial<RebalancingTask> = {}): RebalancingTask {
  const id = overrides.id ?? "t1";
  return {
    id,
    accountId: "acc",
    allocationId: id,
    market: "KOSPI",
    ticker: id,
    name: id,
    targetPercent: 0,
    startQuantity: 0,
    action: "buy",
    amount: 1000,
    price: null,
    quantity: null,
    priceAsOf: null,
    priceKind: null,
    resultPrice: null,
    orders: [],
    ...overrides,
  };
}

/** 테스트용 유지 종목. */
export function holdFixture(overrides: Partial<RebalancingHold> = {}): RebalancingHold {
  const id = overrides.id ?? "h1";
  return {
    id,
    accountId: "acc",
    allocationId: id,
    market: "KOSPI",
    ticker: id,
    name: id,
    targetPercent: 0,
    startQuantity: 0,
    price: null,
    priceAsOf: null,
    priceKind: null,
    resultPrice: null,
    ...overrides,
  };
}

let orderSeq = 0;
const orderId = () => `00000000-0000-7000-8000-${String(++orderSeq).padStart(12, "0")}`;

/** 다 체결된 주문 (수량 × 가격). */
export function filledOrder(quantity: number, price: number): RebalancingOrder {
  return {
    id: orderId(),
    quantity,
    price,
    filledQuantity: quantity,
    filledAmount: quantity * price,
    status: "filled",
    orderedAt: "2026-11-01T01:00:00.000Z",
  };
}

/** 열린 주문. `filledQuantity` 만큼 `fillPrice` 로 부분 체결됐을 수 있다. */
export function openOrder(
  quantity: number,
  price: number,
  filledQuantity = 0,
  fillPrice = price
): RebalancingOrder {
  return {
    id: orderId(),
    quantity,
    price,
    filledQuantity,
    filledAmount: filledQuantity * fillPrice,
    status: "open",
    orderedAt: "2026-11-01T01:00:00.000Z",
  };
}

/** 잔량을 취소한 주문 (부분 체결분은 남는다). */
export function cancelledOrder(
  quantity: number,
  price: number,
  filledQuantity = 0,
  fillPrice = price
): RebalancingOrder {
  return { ...openOrder(quantity, price, filledQuantity, fillPrice), status: "cancelled" };
}

export function accountFixture(
  overrides: Partial<RebalancingSessionAccount> = {}
): RebalancingSessionAccount {
  return {
    accountId: "acc",
    accountName: "연금",
    startCash: 0,
    tradableAmount: 0,
    applied: false,
    ...overrides,
  };
}

/** 계좌 하나에 걸린 진행 중 리밸런싱. */
export function sessionFixture(overrides: Partial<RebalancingSession> = {}): RebalancingSession {
  return {
    id: "s1",
    portfolioId: "p",
    portfolioName: "안정형",
    status: "in_progress",
    accounts: [accountFixture()],
    tasks: [],
    holds: [],
    startedAt: "2026-11-01T00:00:00.000Z",
    endedAt: null,
    stopReason: null,
    ...overrides,
  };
}
