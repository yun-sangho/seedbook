import { defineRecord } from "../define-record";
import { f } from "../fields";

/** 사기·팔기·유지 (코드값, 보여 줄 말은 화면이 정한다). 유지(`hold`)는 사고팔 것이 없는 포트폴리오 종목이다. */
export const REBALANCING_TASK_ACTIONS = ["buy", "sell", "hold"] as const;
/** 주문 상태: 주문 중 → 체결 / 취소. 취소해도 그 전까지 체결된 수량·금액은 남는다 (잔량 취소). */
export const REBALANCING_ORDER_STATUSES = ["open", "filled", "cancelled"] as const;
export const STOCK_PRICE_KINDS = ["realtime", "close"] as const;

const optionalNumber = () =>
  f.decimal({ nullable: true, default: null, normalize: ["finiteOrNull"] });

/**
 * 리밸런싱 할 일 (`rebalancing_task`) — 계좌 줄 아래 포트폴리오 종목 하나. 사고팔 것이 없는 종목도 유지(`hold`)
 * 줄로 둔다 (결과에 포트폴리오 종목 전부를 보여 주려고). 키 = uuidv5(rebalancingAccountId, allocationId).
 *
 * 시작 때 정한 값(목표 비중·보유 수량·시세·권장 매매)은 바꾸지 않는다 — 시작 스냅샷이다. 할 일의 진행 상태
 * (대기·주문 중·체결)는 저장하지 않고 주문(`rebalancingOrder`)으로 계산한다. `resultPrice` 만 완료하며 계좌에
 * 반영할 때 적는다.
 */
export const rebalancingTask = defineRecord({
  type: "rebalancingTask",
  table: "rebalancing_task",
  parent: {
    type: "rebalancingAccount",
    column: "rebalancingAccountId",
    onParentDelete: "tombstone",
  },
  key: { kind: "derived", namespace: "parent", name: "allocationId" },
  fields: {
    /** 포트폴리오 배분 id (기록, 참조 아님). 계좌 줄 안에서 유일. */
    allocationId: f.uuidRef(),
    market: f.text(),
    ticker: f.text(),
    name: f.text(),
    /** 시작 때 목표 비중 (%). 이후 포트폴리오를 바꿔도 이 리밸런싱은 이 값으로 본다. */
    targetPercent: f.decimal({ normalize: ["finiteOrZero"] }),
    /** 시작 때 계좌의 이 종목 보유 수량 합 (주). */
    startQuantity: f.decimal({ normalize: ["finiteOrZero"] }),
    action: f.enum(REBALANCING_TASK_ACTIONS, { open: false }),
    /** 권장 금액 (원, 양수, 유지는 0). */
    amount: f.money({ normalize: ["finiteOrZero", "round"] }),
    /** 시작 시점 가격 (주당). 시세가 없었으면 null. */
    price: f.decimal({ nullable: true, normalize: ["finiteOrNull"] }),
    /** 권장 수량. 가격이 없으면 null. */
    quantity: f.decimal({ nullable: true, normalize: ["finiteOrNull"] }),
    priceAsOf: f.timestamp({ nullable: true, default: null }),
    priceKind: f.enum(STOCK_PRICE_KINDS, { nullable: true, default: null }),
    /** 계좌에 반영할 때 결과 비중에 쓴 가격 (매매한 종목은 체결 평균가, 아니면 그때 시세). 몰랐으면 null. */
    resultPrice: optionalNumber(),
  },
});

/**
 * 리밸런싱 주문 (`rebalancing_order`) — 할 일 하나에 증권사 주문 여러 개. 키 = 기기가 만든 uuid (v7).
 *
 * - `quantity`·`price`: 주문 수량·가격 (정정하면 바꾼다).
 * - `filledQuantity`·`filledAmount`: 지금까지 체결된 누적 수량과 금액 (수량 × 체결가의 합, 금액은 원 정수로 반올림 — v9).
 *   평균가 = 금액 ÷ 수량.
 * - "기록 없이 체크"는 권장 수량·시작 가격으로 바로 체결된 주문 하나다.
 */
export const rebalancingOrder = defineRecord({
  type: "rebalancingOrder",
  table: "rebalancing_order",
  parent: { type: "rebalancingTask", column: "rebalancingTaskId", onParentDelete: "tombstone" },
  key: { kind: "uuid" },
  fields: {
    quantity: f.decimal({ normalize: ["finiteOrZero"] }),
    price: f.decimal({ normalize: ["finiteOrZero"] }),
    filledQuantity: f.decimal({ default: 0, normalize: ["finiteOrZero"] }),
    filledAmount: f.money({ default: 0, normalize: ["finiteOrZero", "round"] }),
    status: f.enum(REBALANCING_ORDER_STATUSES, { default: "open" }),
    orderedAt: f.timestamp(),
  },
});
