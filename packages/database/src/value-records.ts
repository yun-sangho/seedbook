import {
  computeAccountSnapshot,
  type SnapshotHolding,
  type SnapshotPrice,
  snapshotPriceKey,
} from "@seedbook/domain/account-snapshot-values";
import { kstDateString } from "@seedbook/domain/kst";
import { DRIFT_RECORD_KINDS, driftSinceByPortfolio } from "@seedbook/domain/v1/drift-since";
import {
  type AccountValueRecord,
  autoRecordId,
  compareRecords,
  type DriftSince,
  dailyAutoRecordTime,
  kstMonthRange,
  type PortfolioValueRecord,
  type TotalValuePart,
  type TotalValueRecord,
  type TotalValueRecordsRequest,
  totalValueRecord,
  type ValueRecordCursor,
  type ValueRecordsRange,
} from "@seedbook/domain/v1/value-record";
import { and, asc, desc, eq, gt, gte, inArray, isNull, lt, lte, type SQL, sql } from "drizzle-orm";
import type { PgColumn } from "drizzle-orm/pg-core";
import type { Database } from "./client";
import * as schema from "./schema";

/**
 * 계좌·포트폴리오·총액 기록 (`account_value_record`·`portfolio_value_record`·`total_value_record`, 모양은
 * `@seedbook/domain/v1/value-record`).
 *
 * - **매일 자동 반영** (`recordDailyValues`): 서버 스케줄러의 매일 KST 23:59 작업(`apps/server/src/scheduler/jobs.ts`
 *   `value-records`)이 부른다. cloud 모드 사용자의 삭제되지 않은 계좌·포트폴리오마다 그날 한 줄 — 값이 어제와 같아도
 *   남긴다. 줄 id 가 (대상, 날짜)로 정해져(`autoRecordId`) 다시 돌면 같은 줄을 고쳐 쓴다 (멱등). 포트폴리오는 연결된
 *   계좌 총액의 합이고 0원이면 남기지 않는다 (다시 돌아 0원이 되면 그날 줄을 지운다). 총액 기록은 cloud 모드 사용자마다
 *   그날 한 줄 — 계좌 총액·투자원금의 합 (계좌가 없으면 0원).
 * - **사용자 행동** 줄은 동기화 push 뒤 서버가(`apps/server/src/value-records/record-after-push.ts`), local 기기 줄은
 *   모드 전환이(`saveValueRecords`) 넣는다.
 *
 * 총액은 포트폴리오 화면 총액과 같은 식 — 보유 종목 × 그날까지의 마지막 종가 + 현금 (`computeAccountSnapshot`).
 * 운영 crawler 는 연결 하나에 쿼리 제한 시간이 짧다 (`client.ts`) — 대상을 `batchSize` 개씩 끊어 쿼리 하나가 사용자
 * 수에 따라 길어지지 않게 한다.
 */

const DEFAULT_BATCH_SIZE = 200;
const INSERT_CHUNK = 500;

export interface RecordDailyValuesOptions {
  batchSize?: number;
  /** 이 사용자만. 없으면 모든 cloud 사용자. */
  userId?: string | null;
}

export interface RecordDailyValuesResult {
  /** 남긴 계좌 줄 수. */
  accounts: number;
  /** 남긴 포트폴리오 줄 수. */
  portfolios: number;
  /** 총액이 0원이라 건너뛴 포트폴리오 수. */
  skippedPortfolios: number;
  /** 남긴 총액 줄 수 (사용자마다 한 줄). */
  totals: number;
}

/** 시세 캐시 — 종목 키 → 그날까지의 마지막 종가 (없으면 null). 한 번의 작업 안에서 같이 쓴다. */
export type PriceCache = Map<string, SnapshotPrice | null>;

export async function recordDailyValues(
  db: Database,
  date: string,
  { batchSize = DEFAULT_BATCH_SIZE, userId = null }: RecordDailyValuesOptions = {}
): Promise<RecordDailyValuesResult> {
  const priceCache: PriceCache = new Map();
  const occurredAt = new Date(dailyAutoRecordTime(date));
  const result: RecordDailyValuesResult = {
    accounts: 0,
    portfolios: 0,
    skippedPortfolios: 0,
    totals: 0,
  };
  // 사용자 → 투자 계좌 총액·투자원금의 합 (총액 기록).
  const investmentsByUser = new Map<string, TotalValuePart>();

  let cursor: string | null = null;
  for (;;) {
    const accounts = await selectCloudAccounts(db, cursor, batchSize, userId);
    if (accounts.length === 0) break;
    cursor = accounts[accounts.length - 1]!.id;

    const totals = await computeAccountTotals(
      db,
      accounts.map((a) => a.id),
      date,
      priceCache
    );
    const rows = accounts.map((account) => ({
      id: autoRecordId(account.id, date),
      userId: account.userId,
      accountId: account.id,
      occurredAt,
      totalValue: totals.get(account.id) ?? 0,
      detail: {
        kind: "auto" as const,
        accountName: account.accountName,
        portfolioName: account.portfolioName,
      },
    }));
    const t = schema.accountValueRecord;
    await db
      .insert(t)
      .values(rows)
      .onConflictDoUpdate({
        target: t.id,
        set: { totalValue: sql`excluded."totalValue"`, detail: sql`excluded."detail"` },
      });
    result.accounts += rows.length;
    for (const account of accounts) {
      const sum = investmentsByUser.get(account.userId) ?? { value: 0, principal: 0 };
      investmentsByUser.set(account.userId, {
        value: sum.value + (totals.get(account.id) ?? 0),
        principal: sum.principal + account.principal,
      });
    }
    if (accounts.length < batchSize) break;
  }

  cursor = null;
  for (;;) {
    const portfolios = await selectCloudPortfolios(db, cursor, batchSize, userId);
    if (portfolios.length === 0) break;
    cursor = portfolios[portfolios.length - 1]!.id;

    const totals = await computePortfolioTotals(
      db,
      portfolios.map((p) => p.id),
      date,
      priceCache
    );
    const emptyIds: string[] = [];
    const rows = portfolios.flatMap((portfolio) => {
      const totalValue = totals.get(portfolio.id) ?? 0;
      if (totalValue === 0) {
        emptyIds.push(autoRecordId(portfolio.id, date));
        return [];
      }
      return [
        {
          id: autoRecordId(portfolio.id, date),
          userId: portfolio.userId,
          portfolioId: portfolio.id,
          occurredAt,
          totalValue,
          detail: { kind: "auto" as const, portfolioName: portfolio.name },
        },
      ];
    });
    const t = schema.portfolioValueRecord;
    if (rows.length > 0) {
      await db
        .insert(t)
        .values(rows)
        .onConflictDoUpdate({
          target: t.id,
          set: { totalValue: sql`excluded."totalValue"`, detail: sql`excluded."detail"` },
        });
    }
    if (emptyIds.length > 0) await db.delete(t).where(inArray(t.id, emptyIds));
    result.portfolios += rows.length;
    result.skippedPortfolios += emptyIds.length;
    if (portfolios.length < batchSize) break;
  }

  cursor = null;
  for (;;) {
    const users = await selectCloudUsers(db, cursor, batchSize, userId);
    if (users.length === 0) break;
    cursor = users[users.length - 1]!.userId;
    const rows = users.map(({ userId: id }) => ({
      userId: id,
      ...totalValueRecord(date, occurredAt.toISOString(), {
        investments: investmentsByUser.get(id) ?? { value: 0, principal: 0 },
      }),
      occurredAt,
    }));
    const t = schema.totalValueRecord;
    await db
      .insert(t)
      .values(rows)
      .onConflictDoUpdate({
        target: [t.userId, t.date],
        set: {
          occurredAt: sql`excluded."occurredAt"`,
          totalValue: sql`excluded."totalValue"`,
          principal: sql`excluded."principal"`,
          detail: sql`excluded."detail"`,
        },
      });
    result.totals += rows.length;
    if (users.length < batchSize) break;
  }

  return result;
}

/** 계좌(삭제되지 않은 보유·현금)마다 `date` 까지의 마지막 종가로 계산한 총액. */
export async function computeAccountTotals(
  db: Database,
  accountIds: readonly string[],
  date: string,
  priceCache: PriceCache = new Map()
): Promise<Map<string, number>> {
  const totals = new Map<string, number>();
  if (accountIds.length === 0) return totals;
  const ids = [...accountIds];
  const holdings = await db
    .select({
      accountId: schema.stockHolding.accountId,
      market: schema.stockHolding.market,
      ticker: schema.stockHolding.ticker,
      quantity: schema.stockHolding.quantity,
    })
    .from(schema.stockHolding)
    // 지운 보유 종목·현금은 톰스톤으로 남는다 (동기화 v2).
    .where(and(inArray(schema.stockHolding.accountId, ids), isNull(schema.stockHolding.deletedAt)));
  const cashItems = await db
    .select({ accountId: schema.cashItem.accountId, amount: schema.cashItem.amount })
    .from(schema.cashItem)
    .where(and(inArray(schema.cashItem.accountId, ids), isNull(schema.cashItem.deletedAt)));

  await loadPrices(db, date, holdings, priceCache);
  const prices = new Map<string, SnapshotPrice>();
  for (const [key, price] of priceCache) if (price) prices.set(key, price);

  for (const accountId of ids) {
    const { totalValue } = computeAccountSnapshot(
      holdings.filter((h) => h.accountId === accountId),
      cashItems.filter((c) => c.accountId === accountId).map((c) => c.amount),
      prices
    );
    totals.set(accountId, totalValue);
  }
  return totals;
}

/** 포트폴리오마다 지금 연결된(삭제되지 않은) 계좌 총액의 합. 연결된 계좌가 없으면 0. */
export async function computePortfolioTotals(
  db: Database,
  portfolioIds: readonly string[],
  date: string,
  priceCache: PriceCache = new Map()
): Promise<Map<string, number>> {
  const totals = new Map<string, number>(portfolioIds.map((id) => [id, 0]));
  if (portfolioIds.length === 0) return totals;
  const a = schema.investmentAccount;
  const accounts = await db
    .select({ id: a.id, portfolioId: a.portfolioId })
    .from(a)
    .where(and(inArray(a.portfolioId, [...portfolioIds]), isNull(a.deletedAt)));
  const accountTotals = await computeAccountTotals(
    db,
    accounts.map((acc) => acc.id),
    date,
    priceCache
  );
  for (const account of accounts) {
    if (!account.portfolioId) continue;
    totals.set(
      account.portfolioId,
      (totals.get(account.portfolioId) ?? 0) + (accountTotals.get(account.id) ?? 0)
    );
  }
  return totals;
}

/** cloud 모드 사용자(`userId` 면 그 사용자만)의 삭제되지 않은 계좌를 id 순으로 `cursor` 다음부터 `limit` 개. */
function selectCloudAccounts(
  db: Database,
  cursor: string | null,
  limit: number,
  userId: string | null
) {
  const a = schema.investmentAccount;
  const p = schema.portfolio;
  const pref = schema.userPreference;
  const conditions: SQL[] = [eq(pref.storageMode, "cloud"), isNull(a.deletedAt)];
  if (cursor !== null) conditions.push(gt(a.id, cursor));
  if (userId !== null) conditions.push(eq(a.userId, userId));
  return db
    .select({
      id: a.id,
      userId: a.userId,
      accountName: a.accountName,
      principal: a.principal,
      portfolioName: p.name,
    })
    .from(a)
    .innerJoin(pref, eq(pref.userId, a.userId))
    .leftJoin(p, and(eq(p.id, a.portfolioId), isNull(p.deletedAt)))
    .where(and(...conditions))
    .orderBy(asc(a.id))
    .limit(limit);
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
    .select({ id: p.id, userId: p.userId, name: p.name })
    .from(p)
    .innerJoin(pref, eq(pref.userId, p.userId))
    .where(and(...conditions))
    .orderBy(asc(p.id))
    .limit(limit);
}

/** cloud 모드 사용자(`userId` 면 그 사용자만)를 id 순으로 `cursor` 다음부터 `limit` 명. */
function selectCloudUsers(
  db: Database,
  cursor: string | null,
  limit: number,
  userId: string | null
) {
  const pref = schema.userPreference;
  const conditions: SQL[] = [eq(pref.storageMode, "cloud")];
  if (cursor !== null) conditions.push(gt(pref.userId, cursor));
  if (userId !== null) conditions.push(eq(pref.userId, userId));
  return db
    .select({ userId: pref.userId })
    .from(pref)
    .where(and(...conditions))
    .orderBy(asc(pref.userId))
    .limit(limit);
}

/** 아직 캐시에 없는 종목의 `date` 까지 가장 최근 종가를 읽어 캐시에 넣는다 (없으면 null). */
export async function loadPrices(
  db: Database,
  date: string,
  holdings: SnapshotHolding[],
  cache: PriceCache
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

// ─── 읽기·넣기 (기록 탭·모드 전환) ───────────────────────────────────────────

/** 사용자의 계좌 기록 전부, 시간 순. */
export async function listAccountValueRecords(
  db: Database,
  userId: string
): Promise<AccountValueRecord[]> {
  const t = schema.accountValueRecord;
  const rows = await db
    .select({
      id: t.id,
      accountId: t.accountId,
      occurredAt: t.occurredAt,
      totalValue: t.totalValue,
      detail: t.detail,
    })
    .from(t)
    .where(eq(t.userId, userId))
    .orderBy(asc(t.occurredAt), asc(t.id));
  return rows.map((row) => ({ ...row, occurredAt: row.occurredAt.toISOString() }));
}

/** 사용자의 포트폴리오 기록 전부, 시간 순. */
export async function listPortfolioValueRecords(
  db: Database,
  userId: string
): Promise<PortfolioValueRecord[]> {
  const t = schema.portfolioValueRecord;
  const rows = await db
    .select({
      id: t.id,
      portfolioId: t.portfolioId,
      occurredAt: t.occurredAt,
      totalValue: t.totalValue,
      detail: t.detail,
    })
    .from(t)
    .where(eq(t.userId, userId))
    .orderBy(asc(t.occurredAt), asc(t.id));
  return rows.map((row) => ({ ...row, occurredAt: row.occurredAt.toISOString() }));
}

/**
 * 이 사용자의 이탈 중인 포트폴리오와 이탈일 (`only=drift` — 포트폴리오 기록의 이탈 줄·기준 변경으로 계산,
 * `@seedbook/domain/v1/drift-since`). 지운 포트폴리오는 뺀다.
 */
export async function queryDriftSince(db: Database, userId: string): Promise<DriftSince[]> {
  const t = schema.portfolioValueRecord;
  const p = schema.portfolio;
  const rows = await db
    .select({ id: t.id, portfolioId: t.portfolioId, occurredAt: t.occurredAt, detail: t.detail })
    .from(t)
    .innerJoin(p, and(eq(p.id, t.portfolioId), eq(p.userId, t.userId), isNull(p.deletedAt)))
    .where(
      and(eq(t.userId, userId), inArray(sql<string>`${t.detail}->>'kind'`, [...DRIFT_RECORD_KINDS]))
    );
  const since = driftSinceByPortfolio(
    rows.map((row) => ({ ...row, occurredAt: row.occurredAt.toISOString() }))
  );
  return [...since].map(([portfolioId, driftSince]) => ({ portfolioId, driftSince }));
}

/** 쪽으로 받은 줄 (최근부터) — `hasMore` 면 마지막 줄의 `valueRecordCursor` 로 다음 쪽을 받는다. */
export interface ValueRecordsPage<T> {
  records: T[];
  hasMore: boolean;
}

/**
 * 이 사용자의 계좌 기록 일부 — 월별(계좌·달마다 마지막 줄, 시간 순), 그달(그달 줄 전부와 계좌마다 그달 앞 마지막 줄, 시간 순)
 * 또는 한 쪽(최근부터).
 */
export async function queryAccountValueRecords(
  db: Database,
  userId: string,
  slice: ValueRecordsRange
): Promise<ValueRecordsPage<AccountValueRecord>> {
  const t = schema.accountValueRecord;
  const columns = {
    id: t.id,
    accountId: t.accountId,
    occurredAt: t.occurredAt,
    totalValue: t.totalValue,
    detail: t.detail,
  };
  const where = and(
    eq(t.userId, userId),
    slice.subjectId === null ? undefined : eq(t.accountId, slice.subjectId),
    slice.view === "page" ? olderThan(t.occurredAt, t.id, slice.before) : undefined
  );
  if (slice.view === "monthly") {
    const month = kstMonth(t.occurredAt);
    const rows = await db
      .selectDistinctOn([t.accountId, month], columns)
      .from(t)
      .where(where)
      .orderBy(t.accountId, month, desc(t.occurredAt), desc(t.id));
    return { records: rows.map(withIsoTime).sort(compareRecords), hasMore: false };
  }
  if (slice.view === "month") {
    const { start, end } = kstMonthRange(slice.month);
    const [inMonth, before] = await Promise.all([
      db
        .select(columns)
        .from(t)
        .where(and(where, gte(t.occurredAt, new Date(start)), lt(t.occurredAt, new Date(end)))),
      db
        .selectDistinctOn([t.accountId], columns)
        .from(t)
        .where(and(where, lt(t.occurredAt, new Date(start))))
        .orderBy(t.accountId, desc(t.occurredAt), desc(t.id)),
    ]);
    const records = [...before, ...inMonth].map(withIsoTime).sort(compareRecords);
    return { records, hasMore: false };
  }
  const rows = await db
    .select(columns)
    .from(t)
    .where(where)
    .orderBy(desc(t.occurredAt), desc(t.id))
    .limit(slice.limit + 1);
  return pageOf(rows.map(withIsoTime), slice.limit);
}

/** 이 사용자의 포트폴리오 기록 일부 — 계좌 기록(`queryAccountValueRecords`)과 같게, 포트폴리오마다. */
export async function queryPortfolioValueRecords(
  db: Database,
  userId: string,
  slice: ValueRecordsRange
): Promise<ValueRecordsPage<PortfolioValueRecord>> {
  const t = schema.portfolioValueRecord;
  const columns = {
    id: t.id,
    portfolioId: t.portfolioId,
    occurredAt: t.occurredAt,
    totalValue: t.totalValue,
    detail: t.detail,
  };
  const where = and(
    eq(t.userId, userId),
    slice.subjectId === null ? undefined : eq(t.portfolioId, slice.subjectId),
    slice.view === "page" ? olderThan(t.occurredAt, t.id, slice.before) : undefined
  );
  if (slice.view === "monthly") {
    const month = kstMonth(t.occurredAt);
    const rows = await db
      .selectDistinctOn([t.portfolioId, month], columns)
      .from(t)
      .where(where)
      .orderBy(t.portfolioId, month, desc(t.occurredAt), desc(t.id));
    return { records: rows.map(withIsoTime).sort(compareRecords), hasMore: false };
  }
  if (slice.view === "month") {
    const { start, end } = kstMonthRange(slice.month);
    const [inMonth, before] = await Promise.all([
      db
        .select(columns)
        .from(t)
        .where(and(where, gte(t.occurredAt, new Date(start)), lt(t.occurredAt, new Date(end)))),
      db
        .selectDistinctOn([t.portfolioId], columns)
        .from(t)
        .where(and(where, lt(t.occurredAt, new Date(start))))
        .orderBy(t.portfolioId, desc(t.occurredAt), desc(t.id)),
    ]);
    const records = [...before, ...inMonth].map(withIsoTime).sort(compareRecords);
    return { records, hasMore: false };
  }
  const rows = await db
    .select(columns)
    .from(t)
    .where(where)
    .orderBy(desc(t.occurredAt), desc(t.id))
    .limit(slice.limit + 1);
  return pageOf(rows.map(withIsoTime), slice.limit);
}

/** 그 시각의 KST 달 (월별 묶음의 키 — 앱의 `kstDateString(...).substring(0, 7)` 과 같은 달). */
const kstMonth = (occurredAt: PgColumn) =>
  sql`date_trunc('month', ${occurredAt} AT TIME ZONE 'Asia/Seoul')`;

/**
 * `(occurredAt, id) < before` — 커서 줄보다 오래된 줄. `occurredAt <= 시각` 을 따로 두어 `(userId, occurredAt)` 인덱스를
 * 범위로 탄다. `OR` 로 풀어 쓰지 않는다 — 플래너가 `id < …` 를 기본 키로 따로 훑어 다른 사용자의 줄까지 읽는다 (EXPLAIN).
 */
function olderThan(
  occurredAt: PgColumn,
  id: PgColumn,
  before: ValueRecordCursor | null
): SQL | undefined {
  if (before === null) return undefined;
  const at = new Date(before.occurredAt);
  return and(
    lte(occurredAt, at),
    sql`(${occurredAt}, ${id}) < (${before.occurredAt}::timestamptz, ${before.id}::uuid)`
  );
}

const withIsoTime = <T extends { occurredAt: Date }>(row: T) => ({
  ...row,
  occurredAt: row.occurredAt.toISOString(),
});

/** `limit + 1` 줄을 받아 한 쪽과 다음 쪽이 있는지로. */
function pageOf<T>(rows: T[], limit: number): ValueRecordsPage<T> {
  return { records: rows.slice(0, limit), hasMore: rows.length > limit };
}

/** 사용자의 총액 기록 전부, 날짜 순. */
export async function listTotalValueRecords(
  db: Database,
  userId: string
): Promise<TotalValueRecord[]> {
  const t = schema.totalValueRecord;
  const rows = await db
    .select({
      date: t.date,
      occurredAt: t.occurredAt,
      totalValue: t.totalValue,
      principal: t.principal,
      detail: t.detail,
    })
    .from(t)
    .where(eq(t.userId, userId))
    .orderBy(asc(t.date));
  return rows.map((row) => ({ ...row, occurredAt: row.occurredAt.toISOString() }));
}

/**
 * 이 사용자의 총액 기록 일부 (날짜 순) — 전부, 월별(달마다 그달 마지막 날 줄) 또는 그달(그달 줄 전부와 그달 앞 마지막 줄
 * 하나 — 그달 첫 기록 날의 전날 대비·직전 달 대비를 계산한다).
 */
export async function queryTotalValueRecords(
  db: Database,
  userId: string,
  request: TotalValueRecordsRequest
): Promise<TotalValueRecord[]> {
  const t = schema.totalValueRecord;
  const columns = {
    date: t.date,
    occurredAt: t.occurredAt,
    totalValue: t.totalValue,
    principal: t.principal,
    detail: t.detail,
  };
  if (request.view === "all") return listTotalValueRecords(db, userId);
  const mine = eq(t.userId, userId);
  const month = request.view === "month" ? request.month : null;
  const rows =
    month === null
      ? await db
          .selectDistinctOn([sql`date_trunc('month', ${t.date})`], columns)
          .from(t)
          .where(mine)
          .orderBy(sql`date_trunc('month', ${t.date})`, desc(t.date))
      : (
          await Promise.all([
            db
              .select(columns)
              .from(t)
              .where(and(mine, lt(t.date, `${month}-01`)))
              .orderBy(desc(t.date))
              .limit(1),
            db
              .select(columns)
              .from(t)
              .where(and(mine, gte(t.date, `${month}-01`), lt(t.date, nextMonthFirst(month)))),
          ])
        ).flat();
  return rows
    .map((row) => ({ ...row, occurredAt: row.occurredAt.toISOString() }))
    .sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
}

/** 다음 달 1일 (`YYYY-MM-DD`). */
function nextMonthFirst(month: string): string {
  const [year, mon] = month.split("-").map(Number) as [number, number];
  return new Date(Date.UTC(year, mon, 1)).toISOString().slice(0, 10);
}

/**
 * 줄을 넣는다. 같은 id(총액 기록은 같은 날짜)는 한 줄 — 다시 넣으면 받은 값으로 고친다 (모드 전환은 기기 우선, 자동 반영은 같은 날 한 줄).
 * 다른 사용자의 줄은 건드리지 않는다. 넣거나 고친 줄 수.
 */
export async function saveValueRecords(
  db: Database,
  userId: string,
  {
    accounts = [],
    portfolios = [],
    totals = [],
  }: {
    accounts?: readonly AccountValueRecord[];
    portfolios?: readonly PortfolioValueRecord[];
    totals?: readonly TotalValueRecord[];
  }
): Promise<number> {
  let saved = 0;
  const at = schema.accountValueRecord;
  for (let i = 0; i < accounts.length; i += INSERT_CHUNK) {
    const rows = accounts
      .slice(i, i + INSERT_CHUNK)
      .map((r) => ({ ...r, userId, occurredAt: new Date(r.occurredAt) }));
    const written = await db
      .insert(at)
      .values(rows)
      .onConflictDoUpdate({
        target: at.id,
        set: {
          occurredAt: sql`excluded."occurredAt"`,
          totalValue: sql`excluded."totalValue"`,
          detail: sql`excluded."detail"`,
        },
        setWhere: sql`${at.userId} = excluded."userId" AND ${at.accountId} = excluded."accountId"`,
      })
      .returning({ id: at.id });
    saved += written.length;
  }
  const pt = schema.portfolioValueRecord;
  for (let i = 0; i < portfolios.length; i += INSERT_CHUNK) {
    const rows = portfolios
      .slice(i, i + INSERT_CHUNK)
      .map((r) => ({ ...r, userId, occurredAt: new Date(r.occurredAt) }));
    const written = await db
      .insert(pt)
      .values(rows)
      .onConflictDoUpdate({
        target: pt.id,
        set: {
          occurredAt: sql`excluded."occurredAt"`,
          totalValue: sql`excluded."totalValue"`,
          detail: sql`excluded."detail"`,
        },
        setWhere: sql`${pt.userId} = excluded."userId" AND ${pt.portfolioId} = excluded."portfolioId"`,
      })
      .returning({ id: pt.id });
    saved += written.length;
  }
  const tt = schema.totalValueRecord;
  for (let i = 0; i < totals.length; i += INSERT_CHUNK) {
    const rows = totals
      .slice(i, i + INSERT_CHUNK)
      .map((r) => ({ ...r, userId, occurredAt: new Date(r.occurredAt) }));
    const written = await db
      .insert(tt)
      .values(rows)
      .onConflictDoUpdate({
        target: [tt.userId, tt.date],
        set: {
          occurredAt: sql`excluded."occurredAt"`,
          totalValue: sql`excluded."totalValue"`,
          principal: sql`excluded."principal"`,
          detail: sql`excluded."detail"`,
        },
      })
      .returning({ date: tt.date });
    saved += written.length;
  }
  return saved;
}
