import { randomUUID } from "node:crypto";
import {
  listAccountValueRecords,
  listPortfolioValueRecords,
  saveValueRecords,
  schema,
} from "@seedbook/database";
import { SCHEMA_VERSION, type SyncOp } from "@seedbook/domain";
import { handlePush } from "@server/sync/v2/push";
import { openTestDb } from "@test/db/test-db";
import { afterAll, describe, expect, it } from "vitest";

/**
 * 사용자가 기록할 행동을 하면(동기화 push 로 계좌·보유·현금·연결·기준·리밸런싱이 바뀌면) 서버가 그 사용자의 계좌·
 * 포트폴리오 기록에 한 줄씩 쌓는다 — cloud 모드만, 덮어쓰지 않는다.
 */

const { db, createTestUser, close } = openTestDb();
afterAll(close);

const HEADERS = { "x-seedbook-sync": "2", "x-seedbook-schema": String(SCHEMA_VERSION) };

async function push(userId: string, ops: SyncOp[]) {
  const res = await handlePush(
    new Request("http://localhost/api/sync/v2/push", {
      method: "POST",
      headers: HEADERS,
      body: JSON.stringify({ ops }),
    }),
    { db, resolveUserId: async () => userId, log: () => {} }
  );
  expect(res.status).toBe(200);
}

async function createUser(storageMode: "cloud" | "local") {
  const userId = await createTestUser();
  await db.insert(schema.userPreference).values({ userId, storageMode });
  return userId;
}

const accountOp = (id: string, portfolioId: string | null = null): SyncOp => ({
  type: "account",
  id,
  op: "create",
  fields: { accountName: "ISA", accountKind: "general", color: "#000000", portfolioId },
});

const portfolioOp = (id: string): SyncOp => ({
  type: "portfolio",
  id,
  op: "create",
  fields: { name: "노후", color: "#000000" },
});

const cashOp = (id: string, accountId: string, amount: number): SyncOp => ({
  type: "cash",
  id,
  parentId: accountId,
  op: "create",
  fields: { label: "예수금", amount },
});

const accountLines = async (userId: string) =>
  (await listAccountValueRecords(db, userId)).map(
    (r): Record<string, unknown> => ({
      ...r.detail,
      total: r.totalValue,
    })
  );

const portfolioLines = async (userId: string) =>
  (await listPortfolioValueRecords(db, userId)).map(
    (r): Record<string, unknown> => ({
      ...r.detail,
      total: r.totalValue,
    })
  );

describe("value records after a push", () => {
  it("piles up a line per action with the names of the moment and the account total after it", async () => {
    const userId = await createUser("cloud");
    const portfolioId = randomUUID();
    const accountId = randomUUID();
    const cashId = randomUUID();

    await push(userId, [
      portfolioOp(portfolioId),
      accountOp(accountId, portfolioId),
      cashOp(cashId, accountId, 1_000),
    ]);
    await push(userId, [{ type: "cash", id: cashId, op: "patch", fields: { amount: 2_500 } }]);
    await push(userId, [{ type: "cash", id: cashId, op: "patch", fields: { amount: 2_000 } }]);

    const names = { accountName: "ISA", portfolioName: "노후" };
    expect(await accountLines(userId)).toEqual([
      { kind: "account_added", ...names, total: 1_000 },
      { kind: "cash_added", name: "예수금", after: 1_000, ...names, total: 1_000 },
      { kind: "cash_changed", name: "예수금", before: 1_000, after: 2_500, ...names, total: 2_500 },
      { kind: "cash_changed", name: "예수금", before: 2_500, after: 2_000, ...names, total: 2_000 },
    ]);
    expect(await portfolioLines(userId)).toEqual([
      { kind: "account_linked", accountName: "ISA", portfolioName: "노후", total: 1_000 },
    ]);
  });

  it("records a criteria change and a completed rebalancing on the portfolio", async () => {
    const userId = await createUser("cloud");
    const portfolioId = randomUUID();
    const accountId = randomUUID();
    const rebalancingId = randomUUID();
    await push(userId, [
      portfolioOp(portfolioId),
      accountOp(accountId, portfolioId),
      cashOp(randomUUID(), accountId, 1_000),
    ]);

    await push(userId, [
      { type: "portfolio", id: portfolioId, op: "patch", fields: { driftThresholdPercent: 3 } },
      {
        type: "rebalancing",
        id: rebalancingId,
        op: "create",
        fields: { portfolioId, portfolioName: "노후", startedAt: new Date().toISOString() },
      },
    ]);
    await push(userId, [
      {
        type: "rebalancing",
        id: rebalancingId,
        op: "patch",
        fields: { status: "completed", endedAt: new Date().toISOString() },
      },
    ]);

    expect((await portfolioLines(userId)).map((line) => line.kind)).toEqual([
      "account_linked",
      "criteria_changed",
      "rebalancing_completed",
    ]);
  });

  it("does not add lines when the same push is sent again", async () => {
    const userId = await createUser("cloud");
    const accountId = randomUUID();
    const ops = [accountOp(accountId), cashOp(randomUUID(), accountId, 1_000)];
    await push(userId, ops);

    await push(userId, ops);

    expect(await accountLines(userId)).toHaveLength(2);
  });

  it("does not record a local-mode user (the device keeps its own)", async () => {
    const userId = await createUser("local");
    const accountId = randomUUID();

    await push(userId, [accountOp(accountId), cashOp(randomUUID(), accountId, 1_000)]);

    expect(await accountLines(userId)).toEqual([]);
  });

  it("does not record a push that touched nothing on the list", async () => {
    const userId = await createUser("cloud");

    await push(userId, [
      { type: "settings", id: userId, op: "create", fields: { accountSortOption: "evalDesc" } },
    ]);

    expect(await accountLines(userId)).toEqual([]);
  });
});

describe("saveValueRecords", () => {
  const line = (id: string, accountId: string, totalValue: number) => ({
    id,
    accountId,
    occurredAt: "2026-12-03T05:00:00.000Z",
    totalValue,
    detail: { kind: "auto" as const, accountName: "ISA", portfolioName: null },
  });

  it("keeps one line per id and takes the value sent again (the device wins on a mode switch)", async () => {
    const userId = await createTestUser();
    const id = randomUUID();
    const accountId = randomUUID();
    await saveValueRecords(db, userId, { accounts: [line(id, accountId, 1)] });

    await saveValueRecords(db, userId, { accounts: [line(id, accountId, 2)] });

    expect((await listAccountValueRecords(db, userId)).map((r) => r.totalValue)).toEqual([2]);
  });

  it("does not touch another user's line with the same id", async () => {
    const owner = await createTestUser();
    const other = await createTestUser();
    const id = randomUUID();
    const accountId = randomUUID();
    await saveValueRecords(db, owner, { accounts: [line(id, accountId, 1)] });

    await saveValueRecords(db, other, { accounts: [line(id, accountId, 9)] });

    expect((await listAccountValueRecords(db, owner)).map((r) => r.totalValue)).toEqual([1]);
    expect(await listAccountValueRecords(db, other)).toEqual([]);
  });
});
