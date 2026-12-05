import { driftLineId, marketCloseTime } from "@seedbook/domain/v1/drift-since";
import { and, desc, eq, isNotNull, isNull, lte } from "drizzle-orm";
import type { Database } from "./client";
import * as schema from "./schema";

export interface DriftLinesBackfillResult {
  /** 이탈 중인 서버 이탈 상태 (`drift_notification_state.driftSince`, 지운 포트폴리오 제외). */
  drifting: number;
  /** 새로 쓴 “기준 벗어남” 줄 (dry-run 이면 0). */
  written: number;
}

/**
 * 일회성 옮기기: 서버가 따로 두던 이탈 시작일(`drift_notification_state.driftSince`)을 포트폴리오 기록의 “기준 벗어남”
 * 줄로 쓴다 (`@seedbook/domain/v1/drift-since`). 그날 장 마감 시각, 총액은 그 시각 전 마지막 기록 (없으면 0).
 *
 * 멱등 — 줄 id 가 (포트폴리오, 날짜, 종류)로 정해져 다시 돌려도 한 줄이다. 장 마감 작업이 먼저 돌아 오늘 줄을 썼어도
 * 이탈일은 첫 “기준 벗어남” 이라 이 줄이 이탈일이 된다.
 *
 *   pnpm --filter @seedbook/database db:backfill:drift-lines [--dry-run]
 *   운영: docker compose exec web node apps/server/dist/cli.js backfill:drift-lines [--dry-run]
 */
export async function backfillDriftLines(
  db: Database,
  { dryRun = false }: { dryRun?: boolean } = {}
): Promise<DriftLinesBackfillResult> {
  const s = schema.driftNotificationState;
  const p = schema.portfolio;
  const r = schema.portfolioValueRecord;
  const states = await db
    .select({
      userId: s.userId,
      portfolioId: s.portfolioId,
      driftSince: s.driftSince,
      name: p.name,
    })
    .from(s)
    .innerJoin(p, and(eq(p.id, s.portfolioId), eq(p.userId, s.userId), isNull(p.deletedAt)))
    .where(isNotNull(s.driftSince));
  let written = 0;
  if (dryRun) return { drifting: states.length, written };
  for (const state of states) {
    const since = state.driftSince as string;
    const occurredAt = new Date(marketCloseTime(since));
    const [last] = await db
      .select({ totalValue: r.totalValue })
      .from(r)
      .where(
        and(
          eq(r.userId, state.userId),
          eq(r.portfolioId, state.portfolioId),
          lte(r.occurredAt, occurredAt)
        )
      )
      .orderBy(desc(r.occurredAt))
      .limit(1);
    const inserted = await db
      .insert(r)
      .values({
        id: driftLineId(state.portfolioId, since, "drift_started"),
        userId: state.userId,
        portfolioId: state.portfolioId,
        occurredAt,
        totalValue: last?.totalValue ?? 0,
        detail: { kind: "drift_started", portfolioName: state.name },
      })
      .onConflictDoNothing()
      .returning({ id: r.id });
    written += inserted.length;
  }
  return { drifting: states.length, written };
}
