import { and, eq, inArray, isNotNull, isNull, or, sql } from "drizzle-orm";
import type { PgColumn, PgTable } from "drizzle-orm/pg-core";
import type { Database } from "./client";
import { type SortKeys, sortKeysByParent, type UpgradeRecordRow } from "./goals-backfill";
import * as schema from "./schema";
import { lockChangeSeqs, reserveChangeSeqs } from "./sync-state";

/**
 * 출시 전 데이터 구조 정리(스키마 v5) backfill — 옛 열의 값을 v5 열로 옮긴다. 변환은 기기·백업과 같은 `up`
 * 단계(`@seedbook/domain/upgrade` 의 4 → 5)를 스크립트가 넘겨 준다 — database 패키지는 여러 파일에 걸친 domain
 * 모듈을 import 하지 않는다 (`database-imports.test.ts`).
 *
 * - 계좌: `accountType` → `accountKind` (코드값), `initialInvestment` → `principal`.
 * - 리밸런싱: 계좌 칸(`accountId`·`accountName`·`cashDelta`·`result`) → 하위 표 `rebalancing_account` 한 줄.
 * - 정렬 키: 목록 순서(`sortKey`)가 빈 줄 (목표 backfill 이 키 없이 넣었다) 에 같은 부모의 마지막 키 뒤 키를 준다 —
 *   다음 PR 에서 `sortKey` 를 NOT NULL 로 조인다.
 * - 할 일: `accountId` 를 채우고 키를 uuidv5(rebalancingId, "<accountId>:<allocationId>") 로 바꾼다 (같은 행의 id 를
 *   바꾼다 — 다른 표가 가리키지 않는다), `action` 매수/매도 → buy/sell, `done`·`executed*` → `status`·`filled*`.
 *
 * 멱등: 아직 옮기지 않은 행만 본다 — 옮긴 계좌는 `accountType`, 옮긴 리밸런싱은 `accountId` 를 비우고(v5 앱이 만든
 * 행도 비어 있다), 옮긴 할 일은 `accountId` 가 있다. 그래서 옮긴 뒤 사용자가 바꾼 값을 다시 덮지 않는다. 바꾼
 * 레코드마다 `reserveChangeSeqs` 로 번호를 받아 기기가 pull 로 받는다. 옛 열·`investment_record` 표는 지우지 않는다
 * (다음 PR). 지운(톰스톤) 리밸런싱·할 일은 옮기지 않는다 — 기기도 지운 레코드는 보지 않는다.
 */

/** v4 레코드 → v5 레코드 (`upgradeRecords(records, 4, 5)`). */
export type V5Upgrade = (records: UpgradeRecordRow[]) => UpgradeRecordRow[];

export interface V5BackfillSummary {
  users: number;
  accounts: number;
  rebalancingAccounts: number;
  tasks: number;
  sortKeys: number;
}

type Tx = Parameters<Parameters<Database["transaction"]>[0]>[0];

export async function backfillV5(
  db: Database,
  upgrade: V5Upgrade,
  sortKeys: SortKeys
): Promise<V5BackfillSummary> {
  const a = schema.investmentAccount;
  const r = schema.rebalancing;
  const [accountUsers, rebalancingUsers] = await Promise.all([
    db
      .selectDistinct({ userId: a.userId })
      .from(a)
      .where(and(isNull(a.deletedAt), isNotNull(a.accountType))),
    db
      .selectDistinct({ userId: r.userId })
      .from(r)
      .where(and(isNull(r.deletedAt), isNotNull(r.accountId))),
  ]);
  const userIds = [...new Set([...accountUsers, ...rebalancingUsers].map((u) => u.userId))];
  const total: V5BackfillSummary = {
    users: 0,
    accounts: 0,
    rebalancingAccounts: 0,
    tasks: 0,
    sortKeys: 0,
  };
  for (const userId of userIds) {
    const summary = await db.transaction((tx) => backfillUserV5(tx, userId, upgrade, sortKeys));
    total.users += 1;
    total.accounts += summary.accounts;
    total.rebalancingAccounts += summary.rebalancingAccounts;
    total.tasks += summary.tasks;
  }
  for (const { userId } of await usersWithoutSortKeys(db)) {
    total.sortKeys += await db.transaction((tx) => fillSortKeys(tx, userId, sortKeys));
  }
  return total;
}

const num = (value: bigint | number | null) => (value === null ? null : Number(value));

export async function backfillUserV5(
  tx: Tx,
  userId: string,
  upgrade: V5Upgrade,
  sortKeys: SortKeys
): Promise<Omit<V5BackfillSummary, "users" | "sortKeys">> {
  // push 와 같은 순서로 사용자를 잠근다 (판단에 쓴 읽기까지 직렬화).
  await lockChangeSeqs(tx, userId);
  const a = schema.investmentAccount;
  const r = schema.rebalancing;
  const t = schema.rebalancingTask;
  const [accounts, rebalancings] = await Promise.all([
    tx
      .select({
        id: a.id,
        accountType: a.accountType,
        initialInvestment: a.initialInvestment,
      })
      .from(a)
      .where(and(eq(a.userId, userId), isNull(a.deletedAt), isNotNull(a.accountType))),
    tx
      .select({
        id: r.id,
        accountId: r.accountId,
        accountName: r.accountName,
        cashDelta: r.cashDelta,
        result: r.result,
      })
      .from(r)
      .where(and(eq(r.userId, userId), isNull(r.deletedAt), isNotNull(r.accountId))),
  ]);
  const rebalancingIds = rebalancings.map((row) => row.id);
  const tasks =
    rebalancingIds.length === 0
      ? []
      : await tx
          .select({
            id: t.id,
            rebalancingId: t.rebalancingId,
            accountId: t.accountId,
            allocationId: t.allocationId,
            action: t.action,
            quantity: t.quantity,
            status: t.status,
            orderedQuantity: t.orderedQuantity,
            orderedPrice: t.orderedPrice,
            filledQuantity: t.filledQuantity,
            filledAmount: t.filledAmount,
            executedQuantity: t.executedQuantity,
            executedPrice: t.executedPrice,
            done: t.done,
          })
          .from(t)
          .where(
            and(
              inArray(t.rebalancingId, rebalancingIds),
              isNull(t.deletedAt),
              // 옮기지 않은 할 일 (계좌가 없다).
              or(isNull(t.accountId), eq(t.accountId, ""))
            )
          );

  // v4 모양 레코드로 만들어 `up` 에 넘긴다. v4 에 있던 필드만 넣는다 (v5 필드가 있으면 이미 옮긴 것으로 본다).
  const records: UpgradeRecordRow[] = [
    ...accounts.map((row) => ({
      type: "account",
      id: row.id,
      parentId: null,
      values: { accountType: row.accountType, initialInvestment: num(row.initialInvestment) },
    })),
    ...rebalancings.map((row) => ({
      type: "rebalancing",
      id: row.id,
      parentId: null,
      values: {
        accountId: row.accountId,
        accountName: row.accountName,
        cashDelta: num(row.cashDelta),
        result: row.result,
      },
    })),
    ...tasks.map((row) => ({
      type: "rebalancingTask",
      id: row.id,
      parentId: row.rebalancingId,
      values: {
        allocationId: row.allocationId,
        action: row.action,
        quantity: row.quantity,
        orderedQuantity: row.orderedQuantity,
        orderedPrice: row.orderedPrice,
        filledQuantity: row.filledQuantity,
        filledAmount: row.filledAmount,
        executedQuantity: row.executedQuantity,
        executedPrice: row.executedPrice,
        done: row.done === true,
      },
    })),
  ];
  const upgraded = upgrade(records);

  const accountUpdates = upgraded.filter((u) => u.type === "account");

  // 리밸런싱의 계좌: 아직 없는 줄만.
  const ra = schema.rebalancingAccount;
  const accountRows = upgraded.filter((u) => u.type === "rebalancingAccount");
  const existing =
    accountRows.length === 0
      ? []
      : await tx
          .select({ id: ra.id })
          .from(ra)
          .where(
            inArray(
              ra.id,
              accountRows.map((u) => u.id)
            )
          );
  const has = new Set(existing.map((row) => row.id));
  const newAccountRows = accountRows.filter((u) => !has.has(u.id));

  // 할 일: 옮긴 모든 줄 (위에서 옮기지 않은 줄만 읽었다).
  const taskRows = upgraded.filter((u) => u.type === "rebalancingTask");
  const oldTaskIdOf = new Map<string, string>();
  for (const row of tasks) {
    const moved = taskRows.find(
      (u) => u.parentId === row.rebalancingId && u.values.allocationId === row.allocationId
    );
    if (moved) oldTaskIdOf.set(moved.id, row.id);
  }

  // 옮긴 리밸런싱의 계좌 칸은 비운다 (레코드 필드가 아니라 번호를 받지 않는다).
  if (rebalancingIds.length > 0) {
    await tx
      .update(r)
      .set({ accountId: null, accountName: null, cashDelta: null, result: null })
      .where(inArray(r.id, rebalancingIds));
  }

  const count = accountUpdates.length + newAccountRows.length + taskRows.length;
  if (count === 0) return { accounts: 0, rebalancingAccounts: 0, tasks: 0 };
  const { first } = await reserveChangeSeqs(tx, userId, count);
  let seq = first;

  for (const u of accountUpdates) {
    await tx
      .update(a)
      .set({
        accountKind: u.values.accountKind as string,
        principal: u.values.principal as number,
        accountType: null,
        changeSeq: seq++,
        updatedAt: new Date(),
      })
      .where(eq(a.id, u.id));
  }

  const sortKeyOf = sortKeysByParent(newAccountRows, sortKeys);
  for (const u of newAccountRows) {
    await tx.insert(ra).values({
      id: u.id,
      rebalancingId: u.parentId as string,
      accountId: u.values.accountId as string,
      accountName: u.values.accountName as string,
      cashDelta: BigInt(u.values.cashDelta as number),
      result: u.values.result ?? null,
      userId,
      changeSeq: seq++,
      sortKey: sortKeyOf.get(u.id) as string,
    });
  }

  for (const u of taskRows) {
    const oldId = oldTaskIdOf.get(u.id);
    if (!oldId) continue;
    const v = u.values;
    await tx
      .update(t)
      .set({
        id: u.id,
        accountId: v.accountId as string,
        action: v.action as "buy" | "sell",
        status: v.status as string,
        filledQuantity: (v.filledQuantity as number | null) ?? null,
        filledAmount: (v.filledAmount as number | null) ?? null,
        changeSeq: seq++,
        updatedAt: new Date(),
      })
      .where(eq(t.id, oldId));
  }

  return {
    accounts: accountUpdates.length,
    rebalancingAccounts: newAccountRows.length,
    tasks: taskRows.length,
  };
}

/** 정렬하는 레코드 표 — 표, 부모 id 열 (없으면 사용자 단위 목록). */
function sortedTables(): Array<{
  table: PgTable;
  parent: PgColumn | null;
  sortKey: PgColumn;
  userId: PgColumn;
  id: PgColumn;
  deletedAt: PgColumn;
  createdAt: PgColumn;
}> {
  const t = schema;
  return [
    { table: t.investmentAccount, parent: null, ...cols(t.investmentAccount) },
    { table: t.stockHolding, parent: t.stockHolding.accountId, ...cols(t.stockHolding) },
    { table: t.cashItem, parent: t.cashItem.accountId, ...cols(t.cashItem) },
    { table: t.portfolio, parent: null, ...cols(t.portfolio) },
    {
      table: t.portfolioAllocation,
      parent: t.portfolioAllocation.portfolioId,
      ...cols(t.portfolioAllocation),
    },
    { table: t.portfolioGoal, parent: t.portfolioGoal.portfolioId, ...cols(t.portfolioGoal) },
    { table: t.goalWish, parent: t.goalWish.goalId, ...cols(t.goalWish) },
    { table: t.rebalancing, parent: null, ...cols(t.rebalancing) },
    {
      table: t.rebalancingAccount,
      parent: t.rebalancingAccount.rebalancingId,
      ...cols(t.rebalancingAccount),
    },
    {
      table: t.rebalancingTask,
      parent: t.rebalancingTask.rebalancingId,
      ...cols(t.rebalancingTask),
    },
  ];
}

function cols(table: {
  id: PgColumn;
  userId: PgColumn;
  sortKey: PgColumn;
  deletedAt: PgColumn;
  createdAt: PgColumn;
}) {
  return {
    id: table.id,
    userId: table.userId,
    sortKey: table.sortKey,
    deletedAt: table.deletedAt,
    createdAt: table.createdAt,
  };
}

async function usersWithoutSortKeys(db: Database): Promise<Array<{ userId: string }>> {
  const users = new Set<string>();
  for (const t of sortedTables()) {
    const rows = (await db
      .selectDistinct({ userId: t.userId })
      .from(t.table as never)
      .where(isNull(t.sortKey))) as Array<{ userId: string | null }>;
    for (const row of rows) if (row.userId) users.add(row.userId);
  }
  return [...users].map((userId) => ({ userId }));
}

/**
 * 사용자의 `sortKey` 가 빈 줄에 키를 준다 — 같은 부모(없으면 사용자) 목록의 마지막 키 뒤에, 만든 순서대로. 키는
 * 레코드 필드가 아니지만 pull 이 목록 순서를 주므로 번호를 받는다.
 */
async function fillSortKeys(tx: Tx, userId: string, sortKeys: SortKeys): Promise<number> {
  await lockChangeSeqs(tx, userId);
  let filled = 0;
  for (const t of sortedTables()) {
    const missing = (await tx
      .select({ id: t.id, parent: t.parent ?? sql<string>`''`, deletedAt: t.deletedAt })
      .from(t.table as never)
      .where(and(eq(t.userId, userId), isNull(t.sortKey)))
      .orderBy(t.createdAt, t.id)) as Array<{ id: string; parent: string }>;
    if (missing.length === 0) continue;
    const groups = new Map<string, string[]>();
    for (const row of missing) groups.set(row.parent, [...(groups.get(row.parent) ?? []), row.id]);
    const { first } = await reserveChangeSeqs(tx, userId, missing.length);
    let seq = first;
    for (const [parent, ids] of groups) {
      const scope = t.parent ? eq(t.parent, parent) : eq(t.userId, userId);
      const last = (await tx
        .select({ sortKey: t.sortKey })
        .from(t.table as never)
        .where(and(scope, isNotNull(t.sortKey)))
        .orderBy(sql`${t.sortKey} COLLATE "C" DESC`)
        .limit(1)) as Array<{ sortKey: string }>;
      const keys = sortKeys(last[0]?.sortKey ?? null, ids.length);
      for (const [i, id] of ids.entries()) {
        await tx
          .update(t.table)
          .set({ sortKey: keys[i], changeSeq: seq++, updatedAt: new Date() } as never)
          .where(eq(t.id, id));
      }
    }
    filled += missing.length;
  }
  return filled;
}

/** 운영 점검용 — 아직 옮기지 않은 줄 수 (backfill 전후로 본다). 모두 0 이면 다 옮긴 것이다. */
export async function v5BackfillRemaining(db: Database) {
  const a = schema.investmentAccount;
  const r = schema.rebalancing;
  const t = schema.rebalancingTask;
  let sortKeys = 0;
  for (const t of sortedTables()) {
    const rows = (await db
      .select({ id: t.id })
      .from(t.table as never)
      .where(isNull(t.sortKey))) as unknown[];
    sortKeys += rows.length;
  }
  const [accounts, rebalancings, tasks] = await Promise.all([
    db
      .select({ id: a.id })
      .from(a)
      .where(and(isNull(a.deletedAt), isNotNull(a.accountType))),
    db
      .select({ id: r.id })
      .from(r)
      .where(and(isNull(r.deletedAt), isNotNull(r.accountId))),
    db
      .select({ id: t.id })
      .from(t)
      .where(and(isNull(t.deletedAt), or(isNull(t.accountId), eq(t.accountId, "")))),
  ]);
  return {
    accounts: accounts.length,
    rebalancings: rebalancings.length,
    tasks: tasks.length,
    sortKeys,
  };
}
