import { randomUUID } from "node:crypto";
import { backfillV5, schema, v5BackfillRemaining } from "@seedbook/database";
import {
  deriveRecordId,
  rebalancingAccount,
  rebalancingTask,
  sortKeysAfter,
} from "@seedbook/domain";
import { upgradeRecords } from "@seedbook/domain/upgrade";
import { openTestDb } from "@web/test/db/test-db";
import { eq } from "drizzle-orm";
import { afterAll, describe, expect, it } from "vitest";

const { db, createTestUser, close } = openTestDb();
afterAll(close);

const upgrade = (records: Parameters<typeof upgradeRecords>[0]) => upgradeRecords(records, 4, 5);
/** 옛 행이 받아 둔 번호 — backfill 은 이보다 큰 번호를 준다. */
const OLD_SEQ = 5;

/** v4 서버 모양의 계좌·리밸런싱(할 일 둘)·정렬 키 없는 목표. */
async function seedV4(userId: string) {
  await db.insert(schema.userSyncState).values({ userId, seq: OLD_SEQ });
  const accountId = randomUUID();
  await db.insert(schema.investmentAccount).values({
    id: accountId,
    userId,
    accountName: "퇴직연금",
    accountType: "IRP 계좌",
    currency: "KRW",
    initialInvestment: 1_000_000n,
    currentValue: 1_100_000n,
    color: "#111",
    changeSeq: OLD_SEQ,
    sortKey: "a0",
  });

  const rebalancingId = randomUUID();
  await db.insert(schema.rebalancing).values({
    id: rebalancingId,
    userId,
    portfolioId: "pf",
    portfolioName: "안정형",
    startedAt: new Date("2026-11-20T00:00:00.000Z"),
    accountId,
    accountName: "퇴직연금",
    cashDelta: 5_000n,
    changeSeq: OLD_SEQ,
    sortKey: "a0",
  });
  const task = {
    userId,
    rebalancingId,
    market: "KOSPI",
    ticker: "005930",
    name: "삼성전자",
    amount: 30_000,
    price: 10_000,
    quantity: 3,
    changeSeq: OLD_SEQ,
  };
  const filledTaskId = randomUUID();
  const orderedTaskId = randomUUID();
  await db.insert(schema.rebalancingTask).values([
    {
      ...task,
      id: filledTaskId,
      allocationId: "al-buy",
      // v4 값 — 지금 열 타입은 buy/sell 만 받는다.
      action: "매수" as "buy",
      done: true,
      executedQuantity: 3,
      executedPrice: 9_900,
      sortKey: "a0",
    },
    {
      ...task,
      id: orderedTaskId,
      allocationId: "al-sell",
      action: "매도" as "sell",
      done: false,
      orderedQuantity: 2,
      orderedPrice: 20_000,
      sortKey: "a1",
    },
  ]);

  const portfolioId = randomUUID();
  await db.insert(schema.portfolio).values({
    id: portfolioId,
    userId,
    name: "안정형",
    color: "#222",
    changeSeq: OLD_SEQ,
    sortKey: "a0",
  });
  const goalId = randomUUID();
  await db.insert(schema.portfolioGoal).values({
    id: goalId,
    portfolioId,
    userId,
    seq: 1,
    stages: [{ amount: 100, reachedAt: null }],
    startedAt: new Date("2026-11-01T00:00:00.000Z"),
    changeSeq: OLD_SEQ,
  });
  return { accountId, rebalancingId, goalId };
}

async function rowsOf(userId: string) {
  const [accounts, rebalancings, rebalancingAccounts, tasks, goals] = await Promise.all([
    db.select().from(schema.investmentAccount).where(eq(schema.investmentAccount.userId, userId)),
    db.select().from(schema.rebalancing).where(eq(schema.rebalancing.userId, userId)),
    db.select().from(schema.rebalancingAccount).where(eq(schema.rebalancingAccount.userId, userId)),
    db.select().from(schema.rebalancingTask).where(eq(schema.rebalancingTask.userId, userId)),
    db.select().from(schema.portfolioGoal).where(eq(schema.portfolioGoal.userId, userId)),
  ]);
  return { accounts, rebalancings, rebalancingAccounts, tasks, goals };
}

describe("backfillV5 (schema v5)", () => {
  it("moves the account kind and principal into the v5 columns", async () => {
    const userId = await createTestUser();
    await seedV4(userId);

    await backfillV5(db, upgrade, sortKeysAfter);

    const [account] = (await rowsOf(userId)).accounts;
    expect(account).toMatchObject({ accountKind: "irp", principal: 1_000_000, accountType: null });
    expect(account!.changeSeq).toBeGreaterThan(OLD_SEQ);
  });

  it("moves the rebalancing's account into a rebalancing_account row", async () => {
    const userId = await createTestUser();
    const { accountId, rebalancingId } = await seedV4(userId);

    await backfillV5(db, upgrade, sortKeysAfter);

    const { rebalancings, rebalancingAccounts } = await rowsOf(userId);
    expect(rebalancings[0]).toMatchObject({ accountId: null, accountName: null, cashDelta: null });
    expect(rebalancingAccounts).toEqual([
      expect.objectContaining({
        id: deriveRecordId(rebalancingAccount, {
          parentId: rebalancingId,
          fields: { accountId },
        }),
        rebalancingId,
        accountId,
        accountName: "퇴직연금",
        cashDelta: 5_000n,
        result: null,
      }),
    ]);
    expect(rebalancingAccounts[0]!.changeSeq).toBeGreaterThan(OLD_SEQ);
    expect(rebalancingAccounts[0]!.sortKey).not.toBeNull();
  });

  it("re-keys the tasks under the account and maps action, status and fills", async () => {
    const userId = await createTestUser();
    const { accountId, rebalancingId } = await seedV4(userId);

    await backfillV5(db, upgrade, sortKeysAfter);

    const { tasks } = await rowsOf(userId);
    const taskId = (allocationId: string) =>
      deriveRecordId(rebalancingTask, {
        parentId: rebalancingId,
        fields: { accountId, allocationId },
      });
    const byId = new Map(tasks.map((t) => [t.id, t]));
    expect(byId.get(taskId("al-buy"))).toMatchObject({
      accountId,
      action: "buy",
      status: "filled",
      filledQuantity: 3,
      filledAmount: 3 * 9_900,
    });
    expect(byId.get(taskId("al-sell"))).toMatchObject({
      accountId,
      action: "sell",
      status: "ordered",
      orderedQuantity: 2,
      orderedPrice: 20_000,
      filledQuantity: null,
    });
    expect(tasks.every((t) => t.changeSeq > OLD_SEQ)).toBe(true);
  });

  it("gives a sort key to rows that had none", async () => {
    const userId = await createTestUser();
    const { goalId } = await seedV4(userId);

    await backfillV5(db, upgrade, sortKeysAfter);

    const goal = (await rowsOf(userId)).goals.find((g) => g.id === goalId);
    expect(goal?.sortKey).not.toBeNull();
    expect(goal!.changeSeq).toBeGreaterThan(OLD_SEQ);
  });

  it("leaves nothing to move", async () => {
    const userId = await createTestUser();
    await seedV4(userId);

    await backfillV5(db, upgrade, sortKeysAfter);

    expect(await v5BackfillRemaining(db)).toEqual({
      accounts: 0,
      rebalancings: 0,
      tasks: 0,
      sortKeys: 0,
    });
  });

  it("is idempotent", async () => {
    const userId = await createTestUser();
    await seedV4(userId);
    await backfillV5(db, upgrade, sortKeysAfter);
    const after = await rowsOf(userId);

    expect(await backfillV5(db, upgrade, sortKeysAfter)).toEqual({
      users: 0,
      accounts: 0,
      rebalancingAccounts: 0,
      tasks: 0,
      sortKeys: 0,
    });
    expect(await rowsOf(userId)).toEqual(after);
  });
});
