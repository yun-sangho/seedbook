import { defineRecord } from "../define-record";
import { f } from "../fields";

/** 리밸런싱 상태: 진행 중 → 완료 / 중단. 사용자가 끝낸 결정이라 하위 기록으로 알 수 없어 저장한다. */
export const REBALANCING_STATUSES = ["in_progress", "completed", "stopped"] as const;

/** 중단 이유: 사용자가 남은 매매를 두고 끝냄 / 진행 중 계좌가 바뀜 / 진행 중 목표 비중이 바뀜. */
export const REBALANCING_STOP_REASONS = ["user", "account_changed", "target_changed"] as const;

/**
 * 리밸런싱 (`rebalancing`) — 포트폴리오 하나의 비중을 맞춘 한 번. 계좌·포트폴리오가 지워져도 기록이 남도록
 * 포트폴리오 id 와 이름을 기록으로 둔다 (`portfolioId` 는 참조가 아니라 기록).
 *
 * 걸린 계좌는 하위 레코드 `rebalancingAccount`, 계좌 안 포트폴리오 종목마다 할 일 `rebalancingTask`, 할 일의
 * 증권사 주문은 `rebalancingOrder` 다. 지금 앱은 계좌 하나만 건다.
 *
 * - `status`: 진행 중이면 `endedAt`·`stopReason` 이 null. 완료·중단이면 `endedAt` 이 있고, 중단이면 `stopReason`.
 */
export const rebalancing = defineRecord({
  type: "rebalancing",
  table: "rebalancing",
  key: { kind: "uuid" },
  fields: {
    portfolioId: f.uuidRef(),
    portfolioName: f.text(),
    status: f.enum(REBALANCING_STATUSES, { default: "in_progress" }),
    startedAt: f.timestamp(),
    endedAt: f.timestamp({ nullable: true, default: null }),
    stopReason: f.enum(REBALANCING_STOP_REASONS, { nullable: true, default: null }),
  },
});

/**
 * 리밸런싱에 걸린 계좌 하나 (`rebalancingAccount`, 표 `rebalancing_account`). 키 = uuidv5(rebalancingId,
 * accountId) — 한 리밸런싱에 계좌마다 한 줄. 계좌가 지워져도 기록이 남도록 `accountId` 는 기록이고 이름을 함께
 * 둔다.
 *
 * `startCash` 는 시작 스냅샷 (계좌 바뀜 확인·결과의 "반영 전"), `tradableAmount` 는 사용자가 정한 거래 가능
 * 금액이다. 계좌에 반영한 뒤의 수량·예수금은 저장하지 않고 시작 스냅샷 + 체결로 다시 계산한다.
 */
export const rebalancingAccount = defineRecord({
  type: "rebalancingAccount",
  table: "rebalancing_account",
  parent: { type: "rebalancing", column: "rebalancingId", onParentDelete: "tombstone" },
  key: { kind: "derived", namespace: "parent", name: "accountId" },
  fields: {
    accountId: f.uuidRef(),
    accountName: f.text(),
    /** 시작 때 계좌 예수금 합 (계좌 통화 최소 단위, 지금은 원). */
    startCash: f.money({ normalize: ["finiteOrZero", "round"] }),
    /** 사용자가 정한 거래 가능 금액 (원). 넣은 돈/남긴 돈 = tradableAmount − startCash. */
    tradableAmount: f.money({ normalize: ["finiteOrZero", "round"] }),
    /** 완료하며 계좌에 반영했는지. */
    applied: f.bool({ default: false }),
  },
});
