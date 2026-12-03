import {
  type Database,
  recordAccountSnapshots,
  recordPortfolioSnapshots,
} from "@seedbook/database";
import { kstDateString } from "@seedbook/domain/kst";
import type { AppliedOp } from "@server/sync/v2/record-repo";

/**
 * 사용자가 계좌 금액을 바꾸면(동기화 push 가 계좌·보유·현금·포트폴리오를 바꾸면) 그 사용자의 그날(KST) 계좌·포트폴리오
 * 기록을 지금 값으로 남긴다 — 매일 23:59 작업(`value-records`)이 같은 행을 덮어 그날 마지막 값이 된다.
 *
 * - 그 사용자 것만 계산한다 (`userId`) — 요청마다 다른 사용자까지 보지 않는다. cloud 모드가 아니면 아무것도 쓰지 않는다
 *   (`recordAccountSnapshots` 의 모드 조건).
 * - 금액과 무관한 레코드(설정·목표·리밸런싱 등)만 바꾼 push 는 건너뛴다. 투자원금 같은 계좌 필드도 계좌 레코드라 다시
 *   쓰지만, 같은 값을 덮을 뿐이다.
 * - 실패는 로그만 남기고 던지지 않는다 — push 는 이미 커밋됐고, 그날 기록은 23:59 작업이 채운다.
 */

const VALUE_RECORD_TYPES = new Set(["account", "holding", "cash", "portfolio"]);

/** 계좌·포트폴리오 금액을 바꿀 수 있는 op 가 하나라도 적용됐는지. */
export function changesValues(applied: readonly AppliedOp[]): boolean {
  return applied.some(
    ({ type, result }) =>
      type !== null && VALUE_RECORD_TYPES.has(type) && result.status !== "rejected"
  );
}

export async function recordValuesAfterPush(
  db: Database,
  userId: string,
  applied: readonly AppliedOp[],
  now: Date = new Date()
): Promise<void> {
  if (!changesValues(applied)) return;
  const date = kstDateString(now);
  try {
    await recordAccountSnapshots(db, date, { userId });
    await recordPortfolioSnapshots(db, date, { userId });
  } catch (error) {
    console.error("[sync] recording today's values after a push failed", String(error));
  }
}
