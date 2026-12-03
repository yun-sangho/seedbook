import { type Database, schema } from "@seedbook/database";
import type { PortfolioSnapshotPayload } from "@seedbook/domain/v1/portfolio-snapshot-record";
import { and, asc, eq, inArray, sql } from "drizzle-orm";

/**
 * 포트폴리오 총액 일별 기록을 읽고 (cloud 모드 "기록" 탭), 저장소 모드를 바꿀 때 기기와 서버 사이에서 옮긴다
 * (`/api/portfolio-snapshots`). 계좌 기록(`account-snapshot-transfer.ts`)과 같은 규칙이다.
 */

/** 한 요청에서 받는 기록 수 상한. 클라이언트는 이보다 작게 나눠 보낸다. */
export const MAX_PORTFOLIO_SNAPSHOTS_PER_REQUEST = 1000;

const INSERT_CHUNK = 500;

/** 사용자의 기록 전부 (지운 포트폴리오 것 포함), 날짜·포트폴리오순. */
export async function listPortfolioSnapshots(
  db: Database,
  userId: string
): Promise<PortfolioSnapshotPayload[]> {
  const t = schema.portfolioSnapshot;
  return db
    .select({ portfolioId: t.portfolioId, date: t.date, totalValue: t.totalValue })
    .from(t)
    .where(eq(t.userId, userId))
    .orderBy(asc(t.date), asc(t.portfolioId));
}

/**
 * 기기 기록을 서버에 넣는다. 같은 포트폴리오·날짜는 덮어쓴다 (모드 전환은 로컬 우선). 이 사용자의 포트폴리오
 * (지운 것 포함)가 아닌 기록은 건너뛴다. 저장한 수를 돌려준다.
 */
export async function savePortfolioSnapshots(
  db: Database,
  userId: string,
  snapshots: readonly PortfolioSnapshotPayload[]
): Promise<number> {
  const portfolioIds = [...new Set(snapshots.map((s) => s.portfolioId))];
  if (portfolioIds.length === 0) return 0;
  const p = schema.portfolio;
  const owned = new Set(
    (
      await db
        .select({ id: p.id })
        .from(p)
        .where(and(eq(p.userId, userId), inArray(p.id, portfolioIds)))
    ).map((row) => row.id)
  );

  const now = new Date();
  const rows = snapshots
    .filter((s) => owned.has(s.portfolioId))
    .map((s) => ({
      portfolioId: s.portfolioId,
      userId,
      date: s.date,
      totalValue: s.totalValue,
      createdAt: now,
      updatedAt: now,
    }));

  const t = schema.portfolioSnapshot;
  for (let i = 0; i < rows.length; i += INSERT_CHUNK) {
    await db
      .insert(t)
      .values(rows.slice(i, i + INSERT_CHUNK))
      .onConflictDoUpdate({
        target: [t.portfolioId, t.date],
        set: { totalValue: sql`excluded."totalValue"`, updatedAt: now },
      });
  }
  return rows.length;
}
