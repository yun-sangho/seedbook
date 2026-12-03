import {
  computeAccountSnapshot,
  type SnapshotPrice,
} from "@seedbook/domain/account-snapshot-values";
import { and, asc, eq, gt, inArray, isNull, type SQL, sql } from "drizzle-orm";
import { loadPrices, type RecordSnapshotsOptions } from "./account-snapshots";
import type { Database } from "./client";
import * as schema from "./schema";

/**
 * 포트폴리오별 하루 총액 기록 (`portfolio_snapshot`).
 *
 * 계좌 기록(`account-snapshots.ts`)과 같은 때 그 다음에 부른다 — 매일 KST 23:59 작업, 그리고 동기화 push 가 계좌·
 * 보유·연결을 바꾸면 그 사용자만(`userId`). 대상은 cloud 모드 사용자의 삭제되지 않은 포트폴리오다 (계좌 기록과 같은
 * 이유로 local 모드는 기록하지 않는다). 총액은 포트폴리오 화면의 총액과 같은 식 — 지금 연결된(삭제되지 않은) 계좌마다
 * 보유 종목 × 그날(없으면 직전) 종가 + 현금 (`computeAccountSnapshot`, 화면의 `computeAccountValuation` 과 같은
 * 규칙)을 더한다. 총액이 0원이면 (연결 계좌가 없을 때 포함) 그날은 남기지 않는다 — 그날 먼저 남긴 행이 있으면 지운다
 * (연결을 모두 끊은 날). 같은 날 다시 돌면 그 날 행을 덮어쓴다 (멱등).
 */

export interface RecordPortfolioSnapshotsResult {
  /** 기록한 포트폴리오 수. */
  portfolios: number;
  /** 총액이 0원이라 건너뛴 포트폴리오 수. */
  skipped: number;
}

const DEFAULT_BATCH_SIZE = 200;

export async function recordPortfolioSnapshots(
  db: Database,
  date: string,
  { batchSize = DEFAULT_BATCH_SIZE, userId = null }: RecordSnapshotsOptions = {}
): Promise<RecordPortfolioSnapshotsResult> {
  const priceCache = new Map<string, SnapshotPrice | null>();
  const result: RecordPortfolioSnapshotsResult = { portfolios: 0, skipped: 0 };
  let cursor: string | null = null;

  for (;;) {
    const portfolios = await selectCloudPortfolios(db, cursor, batchSize, userId);
    if (portfolios.length === 0) break;
    cursor = portfolios[portfolios.length - 1]!.id;

    const a = schema.investmentAccount;
    const accounts = await db
      .select({ id: a.id, portfolioId: a.portfolioId })
      .from(a)
      .where(
        and(
          inArray(
            a.portfolioId,
            portfolios.map((p) => p.id)
          ),
          isNull(a.deletedAt)
        )
      );
    const accountIds = accounts.map((acc) => acc.id);
    const holdings =
      accountIds.length === 0
        ? []
        : await db
            .select({
              accountId: schema.stockHolding.accountId,
              market: schema.stockHolding.market,
              ticker: schema.stockHolding.ticker,
              quantity: schema.stockHolding.quantity,
            })
            .from(schema.stockHolding)
            .where(
              and(
                inArray(schema.stockHolding.accountId, accountIds),
                isNull(schema.stockHolding.deletedAt)
              )
            );
    const cashItems =
      accountIds.length === 0
        ? []
        : await db
            .select({ accountId: schema.cashItem.accountId, amount: schema.cashItem.amount })
            .from(schema.cashItem)
            .where(
              and(inArray(schema.cashItem.accountId, accountIds), isNull(schema.cashItem.deletedAt))
            );

    await loadPrices(db, date, holdings, priceCache);
    const prices = new Map<string, SnapshotPrice>();
    for (const [key, price] of priceCache) if (price) prices.set(key, price);

    const totals = new Map<string, number>();
    for (const account of accounts) {
      if (!account.portfolioId) continue;
      const { totalValue } = computeAccountSnapshot(
        holdings.filter((h) => h.accountId === account.id),
        cashItems.filter((c) => c.accountId === account.id).map((c) => c.amount),
        prices
      );
      totals.set(account.portfolioId, (totals.get(account.portfolioId) ?? 0) + totalValue);
    }

    const now = new Date();
    const emptyIds: string[] = [];
    const rows = portfolios.flatMap((portfolio) => {
      const totalValue = totals.get(portfolio.id) ?? 0;
      if (totalValue === 0) {
        result.skipped += 1;
        emptyIds.push(portfolio.id);
        return [];
      }
      return [
        {
          portfolioId: portfolio.id,
          userId: portfolio.userId,
          date,
          totalValue,
          createdAt: now,
          updatedAt: now,
        },
      ];
    });

    if (rows.length > 0) {
      const t = schema.portfolioSnapshot;
      await db
        .insert(t)
        .values(rows)
        .onConflictDoUpdate({
          target: [t.portfolioId, t.date],
          set: { totalValue: sql`excluded."totalValue"`, updatedAt: now },
        });
    }

    if (emptyIds.length > 0) {
      const t = schema.portfolioSnapshot;
      await db.delete(t).where(and(inArray(t.portfolioId, emptyIds), eq(t.date, date)));
    }

    result.portfolios += rows.length;
    if (portfolios.length < batchSize) break;
  }

  return result;
}

/** cloud 모드 사용자(`userId` 면 그 사용자만)의 삭제되지 않은 포트폴리오를 id 순으로 `cursor` 다음부터 `limit` 개. */
function selectCloudPortfolios(
  db: Database,
  cursor: string | null,
  limit: number,
  userId: string | null
) {
  const p = schema.portfolio;
  const pref = schema.userPreference;
  const conditions: SQL[] = [eq(pref.storageMode, "cloud"), isNull(p.deletedAt)];
  if (cursor !== null) conditions.push(gt(p.id, cursor));
  if (userId !== null) conditions.push(eq(p.userId, userId));
  return db
    .select({ id: p.id, userId: p.userId })
    .from(p)
    .innerJoin(pref, eq(pref.userId, p.userId))
    .where(and(...conditions))
    .orderBy(asc(p.id))
    .limit(limit);
}
