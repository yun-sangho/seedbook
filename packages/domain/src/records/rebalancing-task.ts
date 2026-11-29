import { defineRecord } from "../define-record";
import { f } from "../fields";

/** 사기·팔기 (코드값, 보여 줄 말은 화면이 정한다). */
export const REBALANCING_TASK_ACTIONS = ["buy", "sell"] as const;
/** 할 일 상태: 대기 → 주문 → 체결. 주문을 건너뛰고 바로 체결할 수도 있다. 값 추가는 확장 (예: 건너뜀). */
export const REBALANCING_TASK_STATUSES = ["pending", "ordered", "filled"] as const;
export const STOCK_PRICE_KINDS = ["realtime", "close"] as const;

const optionalNumber = () =>
  f.decimal({ nullable: true, default: null, normalize: ["finiteOrNull"] });

/**
 * 리밸런싱 할 일 (`rebalancing_task`) — 계좌 하나에서 종목 하나를 사거나 판다.
 * 키 = uuidv5(rebalancingId, "<accountId>:<allocationId>") — 같은 종목을 두 계좌에서 사고팔아도 겹치지 않는다.
 *
 * - `status`: `ordered` 면 `orderedQuantity`·`orderedPrice` 가 있다 (주문을 취소하면 둘 다 null).
 * - `filledQuantity`·`filledAmount`: 지금까지 체결된 누적 수량과 금액 (수량 × 체결가의 합). 주문 중에 0 보다
 *   크면 부분 체결이고, `filled` 면 실제로 사고판 수량·금액이다. `filled` 인데 null 이면 권장 수량·시작 가격대로
 *   거래한 것으로 본다 (값 없이 체크).
 */
export const rebalancingTask = defineRecord({
  type: "rebalancingTask",
  table: "rebalancing_task",
  parent: { type: "rebalancing", column: "rebalancingId", onParentDelete: "tombstone" },
  key: { kind: "derived", namespace: "parent", name: ["accountId", "allocationId"] },
  sortable: true,
  fields: {
    /** 사고팔 계좌 (기록, 리밸런싱의 `rebalancingAccount` 중 하나). */
    accountId: f.text(),
    /** 포트폴리오 배분 id. 리밸런싱 · 계좌 안에서 유일. */
    allocationId: f.text(),
    market: f.text(),
    ticker: f.text(),
    name: f.text(),
    action: f.enum(REBALANCING_TASK_ACTIONS),
    /** 사고팔 금액 (원, 양수). 권장 수량 × 가격이라 소수일 수 있다. */
    amount: f.decimal({ normalize: ["finiteOrZero"] }),
    /** 시작 시점 가격. 시세가 없었으면 null. */
    price: f.decimal({ nullable: true, normalize: ["finiteOrNull"] }),
    /** 권장 수량. 가격이 없으면 null. */
    quantity: f.decimal({ nullable: true, normalize: ["finiteOrNull"] }),
    priceAsOf: f.timestamp({ nullable: true, default: null }),
    priceKind: f.enum(STOCK_PRICE_KINDS, { nullable: true, default: null }),
    status: f.enum(REBALANCING_TASK_STATUSES, { default: "pending" }),
    orderedQuantity: optionalNumber(),
    orderedPrice: optionalNumber(),
    filledQuantity: optionalNumber(),
    filledAmount: optionalNumber(),
  },
});
