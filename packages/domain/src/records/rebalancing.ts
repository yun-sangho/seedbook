import { defineRecord } from "../define-record";
import { f, shape } from "../fields";

/** 결과 스냅샷에 담을 수 있는 종목 수. */
export const MAX_RESULT_HOLDINGS = 200;

/**
 * 리밸런싱 범위. `account` = 계좌 하나의 비중을 맞춘다 (지금 앱). 연결 계좌를 합쳐 포트폴리오 전체로 맞추는
 * 방식은 나중에 값을 더한다 (open enum, 확장).
 */
export const REBALANCING_SCOPES = ["account"] as const;

/**
 * 리밸런싱 (`rebalancing`) — 포트폴리오 하나의 비중을 맞춘 한 번. 계좌·포트폴리오가 지워져도 기록이 남도록 부모
 * 없이 포트폴리오 id 와 이름을 기록으로 둔다 (`portfolioId` 는 참조가 아니라 기록).
 *
 * 걸린 계좌는 하위 레코드 `rebalancingAccount` (계좌마다 거래 가능 금액·반영 결과), 사고팔 일은
 * `rebalancingTask` (계좌 × 종목) 다. 지금 앱은 계좌 하나만 만든다 (`scope` = `account`).
 */
export const rebalancing = defineRecord({
  type: "rebalancing",
  table: "rebalancing",
  key: { kind: "uuid" },
  sortable: true,
  fields: {
    portfolioId: f.text(),
    portfolioName: f.text(),
    scope: f.enum(REBALANCING_SCOPES, { default: "account" }),
    startedAt: f.timestamp(),
    completedAt: f.timestamp({ nullable: true, default: null }),
  },
});

const resultHolding = shape.object({
  market: f.text(),
  ticker: f.text(),
  name: f.text(),
  quantity: f.decimal(),
  change: f.decimal(),
  percent: f.decimal({ nullable: true }),
  targetPercent: f.decimal(),
});

/**
 * 리밸런싱에 걸린 계좌 하나 (`rebalancingAccount`, 표 `rebalancing_account`). 키 = uuidv5(rebalancingId,
 * accountId) — 한 리밸런싱에 계좌마다 한 줄. 계좌가 지워져도 기록이 남도록 `accountId` 는 기록이고 이름을 함께
 * 둔다.
 */
export const rebalancingAccount = defineRecord({
  type: "rebalancingAccount",
  table: "rebalancing_account",
  parent: { type: "rebalancing", column: "rebalancingId", onParentDelete: "tombstone" },
  key: { kind: "derived", namespace: "parent", name: "accountId" },
  sortable: true,
  fields: {
    accountId: f.text(),
    accountName: f.text(),
    /** 거래 가능 금액 − 시작 때 예수금 (계좌 통화 최소 단위, 지금은 원). */
    cashDelta: f.money({ normalize: ["finiteOrZero", "round"] }),
    /** 완료하며 계좌에 반영한 뒤의 구성. 반영하지 않았으면 null. */
    result: f.json(
      shape.object({
        holdings: f.json(shape.list(resultHolding, { maxItems: MAX_RESULT_HOLDINGS })),
        cash: f.decimal(),
        cashPercent: f.decimal({ nullable: true }),
        cashBefore: f.decimal({ nullable: true, default: null }),
      }),
      { nullable: true, default: null }
    ),
  },
});
