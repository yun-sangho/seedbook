import type { RecordDefinition } from "../define-record";
import { account } from "./account";
import { allocation } from "./allocation";
import { cash } from "./cash";
import { goal } from "./goal";
import { holding } from "./holding";
import { portfolio } from "./portfolio";
import { rebalancing, rebalancingAccount } from "./rebalancing";
import { rebalancingOrder, rebalancingTask } from "./rebalancing-task";
import { settings } from "./settings";
import { wish } from "./wish";

export * from "./account";
export * from "./allocation";
export * from "./cash";
export * from "./goal";
export * from "./holding";
export * from "./portfolio";
export * from "./rebalancing";
export * from "./rebalancing-task";
export * from "./settings";
export * from "./wish";

/** 동기화 레코드 12종 (설계 §2.1). 부모가 하위 레코드보다 먼저 온다. */
export const RECORDS = [
  account,
  holding,
  cash,
  portfolio,
  allocation,
  goal,
  wish,
  rebalancing,
  rebalancingAccount,
  rebalancingTask,
  rebalancingOrder,
  settings,
] as const satisfies readonly RecordDefinition[];

export type RecordType = (typeof RECORDS)[number]["type"];

/**
 * 레코드 타입이 있던 스키마 버전 구간 — 생긴 버전(없으면 1)과 없어진 버전(없으면 지금도 있음). 옛 버전 파일
 * (백업)에 없는 타입은 그 파일이 모르는 타입이라 불러오기에서 건드리지 않는다. 출시 스냅샷과의 대조는
 * `records.test.ts`. 순서는 스냅샷의 레코드 순서다 (없어진 타입은 있던 자리).
 */
const RECORD_TYPE_TIMELINE: readonly { type: string; added?: number; removed?: number }[] = [
  { type: "account" },
  { type: "holding" },
  { type: "cash" },
  // 계좌 금액 기록(v5 에서 지움): 일별 평가는 서버 계좌 기록·기기 기록 하나로.
  { type: "accountRecord", removed: 5 },
  { type: "portfolio" },
  { type: "allocation" },
  // 목표(v4): 포트폴리오의 식물 필드와 수확 기록(harvest)을 합쳤다.
  { type: "goal", added: 4 },
  { type: "wish", added: 4 },
  { type: "rebalancing" },
  // 리밸런싱에 걸린 계좌(v5): 계좌마다의 거래 가능 금액·결과를 리밸런싱에서 나눴다.
  { type: "rebalancingAccount", added: 5 },
  { type: "rebalancingTask" },
  // 할 일의 주문(v7): 할 일 하나에 주문 여러 개 (정정·부분 체결·다시 주문).
  { type: "rebalancingOrder", added: 7 },
  { type: "harvest", added: 2, removed: 4 },
  { type: "settings" },
];

/** 스키마 버전 `version` 에 있던 레코드 타입 (없어진 타입 포함). */
export function recordTypesAt(version: number): string[] {
  return RECORD_TYPE_TIMELINE.filter(
    (t) => (t.added ?? 1) <= version && (t.removed === undefined || version < t.removed)
  ).map((t) => t.type);
}
