import type { RecordDefinition } from "../define-record";
import { account } from "./account";
import { accountRecord } from "./account-record";
import { allocation } from "./allocation";
import { cash } from "./cash";
import { goal } from "./goal";
import { holding } from "./holding";
import { portfolio } from "./portfolio";
import { rebalancing } from "./rebalancing";
import { rebalancingTask } from "./rebalancing-task";
import { settings } from "./settings";
import { wish } from "./wish";

export * from "./account";
export * from "./account-record";
export * from "./allocation";
export * from "./cash";
export * from "./goal";
export * from "./holding";
export * from "./portfolio";
export * from "./rebalancing";
export * from "./rebalancing-task";
export * from "./settings";
export * from "./wish";

/** 동기화 레코드 11종 (설계 §2.1). 부모가 하위 레코드보다 먼저 온다. */
export const RECORDS = [
  account,
  holding,
  cash,
  accountRecord,
  portfolio,
  allocation,
  goal,
  wish,
  rebalancing,
  rebalancingTask,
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
  { type: "accountRecord" },
  { type: "portfolio" },
  { type: "allocation" },
  // 목표(v4): 포트폴리오의 식물 필드와 수확 기록(harvest)을 합쳤다.
  { type: "goal", added: 4 },
  { type: "wish", added: 4 },
  { type: "rebalancing" },
  { type: "rebalancingTask" },
  { type: "harvest", added: 2, removed: 4 },
  { type: "settings" },
];

/** 스키마 버전 `version` 에 있던 레코드 타입 (없어진 타입 포함). */
export function recordTypesAt(version: number): string[] {
  return RECORD_TYPE_TIMELINE.filter(
    (t) => (t.added ?? 1) <= version && (t.removed === undefined || version < t.removed)
  ).map((t) => t.type);
}
