import type { RebalancingSession } from "../types/types";
import { findInProgressForAccount } from "./rebalancing-session";

/** 기준을 벗어난 계좌를 리밸런싱하러 갈 화면 (`app/_stack/stackflow.ts` 의 화면 이름). */
export type RebalancingTarget =
  | { screen: "RebalancingSession"; id: string }
  | { screen: "RebalancingDetail"; id: string }
  | { screen: "RebalancingNew" };

/**
 * 벗어난 계좌가 하나면 그 계좌로 바로 — 진행 중인 리밸런싱이 있으면 이어서, 없으면 계산 화면. 여러 개이거나
 * 모르면 계좌를 고르는 "새 리밸런싱" (손볼 계좌가 맨 위에 묶인다).
 */
export function rebalancingTarget(
  accountIds: readonly string[],
  sessions: RebalancingSession[]
): RebalancingTarget {
  const [only] = accountIds;
  if (accountIds.length !== 1 || only === undefined) return { screen: "RebalancingNew" };
  const inProgress = findInProgressForAccount(sessions, only);
  return inProgress
    ? { screen: "RebalancingSession", id: inProgress.id }
    : { screen: "RebalancingDetail", id: only };
}
