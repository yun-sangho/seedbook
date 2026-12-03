import {
  computeAccountSnapshot,
  type SnapshotHolding,
  type SnapshotPrice,
  snapshotPriceKey,
} from "@seedbook/domain/account-snapshot-values";
import { kstDateString } from "@seedbook/domain/kst";
import { and, asc, desc, eq, gt, inArray, isNull, lte, type SQL, sql } from "drizzle-orm";
import type { Database } from "./client";
import * as schema from "./schema";

/**
 * 계좌별 하루 평가 기록 (`investment_account_snapshot`).
 *
 * 서버 스케줄러의 일별 기록 작업(`apps/server/src/scheduler/jobs.ts` `value-records`)이 매일 KST 23:59 에 부르고,
 * 동기화 push 가 계좌·보유를 바꾸면 그 사용자만(`userId`) 그날 행을 남긴다 (`apps/server/src/account-snapshots/
 * record-after-push.ts`). 대상은 cloud 모드 사용자의 삭제되지 않은 계좌다 — local 모드 사용자의 서버 행은 예전에
 * 동기화하고 남은 것일 수 있어 기록하지 않는다. 같은 날 다시 돌면 그 날 행을 덮어쓴다 (멱등) — 23:59 기록이 그날
 * 마지막 값이 된다.
 *
 * 운영 crawler 는 연결 하나에 쿼리 제한 시간이 짧다 (`client.ts`). 계좌를 `batchSize` 개씩 끊어
 * 쿼리 하나가 사용자 수에 따라 길어지지 않게 한다.
 */

export interface RecordAccountSnapshotsResult {
  /** 기록한 계좌 수. */
  accounts: number;
  /** 가격을 못 찾은 종목이 하나라도 있는 계좌 수. */
  accountsWithMissingPrices: number;
}

const DEFAULT_BATCH_SIZE = 200;

export interface RecordSnapshotsOptions {
  batchSize?: number;
  /** 이 사용자만 기록한다 (동기화 push 뒤). 없으면 모든 cloud 사용자. */
  userId?: string | null;
}

/**
 * `date` (KST, YYYY-MM-DD) 의 계좌별 평가를 기록한다. 가격은 그 날까지의 가장 최근 종가.
 */
export async function recordAccountSnapshots(
  db: Database,
  date: string,
  { batchSize = DEFAULT_BATCH_SIZE, userId = null }: RecordSnapshotsOptions = {}
): Promise<RecordAccountSnapshotsResult> {
  const priceCache = new Map<string, SnapshotPrice | null>();
  const result: RecordAccountSnapshotsResult = { accounts: 0, accountsWithMissingPrices: 0 };
  let cursor: string | null = null;

  for (;;) {
    const accounts = await selectCloudAccounts(db, cursor, batchSize, userId);
    if (accounts.length === 0) break;
    cursor = accounts[accounts.length - 1]!.id;

    const ids = accounts.map((a) => a.id);
    const holdings = await db
      .select({
        accountId: schema.stockHolding.accountId,
        market: schema.stockHolding.market,
        ticker: schema.stockHolding.ticker,
        quantity: schema.stockHolding.quantity,
      })
      .from(schema.stockHolding)
      // 지운 보유 종목·현금은 톰스톤으로 남는다 (동기화 v2).
      .where(
        and(inArray(schema.stockHolding.accountId, ids), isNull(schema.stockHolding.deletedAt))
      );
    const cashItems = await db
      .select({ accountId: schema.cashItem.accountId, amount: schema.cashItem.amount })
      .from(schema.cashItem)
      .where(and(inArray(schema.cashItem.accountId, ids), isNull(schema.cashItem.deletedAt)));

    await loadPrices(db, date, holdings, priceCache);
    const prices = new Map<string, SnapshotPrice>();
    for (const [key, price] of priceCache) if (price) prices.set(key, price);

    const now = new Date();
    const rows = accounts.map((account) => {
      const values = computeAccountSnapshot(
        holdings.filter((h) => h.accountId === account.id),
        cashItems.filter((c) => c.accountId === account.id).map((c) => c.amount),
        prices
      );
      if (values.missingPriceCount > 0) result.accountsWithMissingPrices += 1;
      return {
        accountId: account.id,
        userId: account.userId,
        date,
        stockValue: values.stockValue,
        cashValue: values.cashValue,
        totalValue: values.totalValue,
        holdingCount: values.holdingCount,
        missingPriceCount: values.missingPriceCount,
        oldestPriceDate: values.oldestPriceDate,
        createdAt: now,
        updatedAt: now,
      };
    });

    const t = schema.investmentAccountSnapshot;
    await db
      .insert(t)
      .values(rows)
      .onConflictDoUpdate({
        target: [t.accountId, t.date],
        set: {
          stockValue: sql`excluded."stockValue"`,
          cashValue: sql`excluded."cashValue"`,
          totalValue: sql`excluded."totalValue"`,
          holdingCount: sql`excluded."holdingCount"`,
          missingPriceCount: sql`excluded."missingPriceCount"`,
          oldestPriceDate: sql`excluded."oldestPriceDate"`,
          updatedAt: now,
        },
      });

    result.accounts += rows.length;
    if (accounts.length < batchSize) break;
  }

  return result;
}

/** cloud 모드 사용자(`userId` 면 그 사용자만)의 삭제되지 않은 계좌를 id 순으로 `cursor` 다음부터 `limit` 개. */
function selectCloudAccounts(
  db: Database,
  cursor: string | null,
  limit: number,
  userId: string | null
) {
  const a = schema.investmentAccount;
  const p = schema.userPreference;
  const conditions: SQL[] = [eq(p.storageMode, "cloud"), isNull(a.deletedAt)];
  if (cursor !== null) conditions.push(gt(a.id, cursor));
  if (userId !== null) conditions.push(eq(a.userId, userId));
  return db
    .select({ id: a.id, userId: a.userId })
    .from(a)
    .innerJoin(p, eq(p.userId, a.userId))
    .where(and(...conditions))
    .orderBy(asc(a.id))
    .limit(limit);
}

/** 아직 캐시에 없는 종목의 `date` 까지 가장 최근 종가를 읽어 캐시에 넣는다 (없으면 null). */
export async function loadPrices(
  db: Database,
  date: string,
  holdings: SnapshotHolding[],
  cache: Map<string, SnapshotPrice | null>
): Promise<void> {
  const wanted = new Map<string, { market: string; ticker: string }>();
  for (const h of holdings) {
    if (!h.market || !h.ticker) continue;
    const key = snapshotPriceKey(h.market, h.ticker);
    if (!cache.has(key)) wanted.set(key, { market: h.market, ticker: h.ticker });
  }
  if (wanted.size === 0) return;

  const sp = schema.stockPrice;
  const pairs = sql.join(
    [...wanted.values()].map((s) => sql`(${s.market}, ${s.ticker})`),
    sql`, `
  );
  // StockPrice.date 는 그 거래일의 KST 자정이다.
  const until = new Date(`${date}T00:00:00+09:00`);
  const rows = await db
    .selectDistinctOn([sp.stockMarket, sp.stockTicker], {
      market: sp.stockMarket,
      ticker: sp.stockTicker,
      close: sp.close,
      date: sp.date,
    })
    .from(sp)
    .where(and(sql`(${sp.stockMarket}, ${sp.stockTicker}) IN (${pairs})`, lte(sp.date, until)))
    .orderBy(sp.stockMarket, sp.stockTicker, desc(sp.date));

  for (const key of wanted.keys()) cache.set(key, null);
  for (const row of rows) {
    cache.set(snapshotPriceKey(row.market, row.ticker), {
      close: row.close,
      date: kstDateString(row.date),
    });
  }
}
