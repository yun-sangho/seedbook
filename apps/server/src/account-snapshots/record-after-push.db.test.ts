import { randomUUID } from "node:crypto";
import { schema } from "@seedbook/database";
import { SCHEMA_VERSION, type SyncOp } from "@seedbook/domain";
import { kstDateString } from "@seedbook/domain/kst";
import { handlePush } from "@server/sync/v2/push";
import { openTestDb } from "@test/db/test-db";
import { and, eq } from "drizzle-orm";
import { afterAll, describe, expect, it } from "vitest";

/**
 * 사용자가 금액을 바꾸면(동기화 push 로 계좌·보유·현금·연결이 바뀌면) 서버가 그 사용자의 그날 계좌·포트폴리오 기록을
 * 지금 값으로 남긴다 — cloud 모드만. 23:59 작업이 같은 행을 덮어 그날 마지막 값이 된다.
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

const today = () => kstDateString(new Date());

async function accountTotal(accountId: string) {
  const t = schema.investmentAccountSnapshot;
  const [row] = await db
    .select({ totalValue: t.totalValue })
    .from(t)
    .where(and(eq(t.accountId, accountId), eq(t.date, today())));
  return row?.totalValue;
}

async function portfolioTotal(portfolioId: string) {
  const t = schema.portfolioSnapshot;
  const [row] = await db
    .select({ totalValue: t.totalValue })
    .from(t)
    .where(and(eq(t.portfolioId, portfolioId), eq(t.date, today())));
  return row?.totalValue;
}

const accountOp = (id: string, portfolioId: string | null = null): SyncOp => ({
  type: "account",
  id,
  op: "create",
  fields: { accountName: "계좌", accountKind: "general", color: "#000000", portfolioId },
});

const portfolioOp = (id: string): SyncOp => ({
  type: "portfolio",
  id,
  op: "create",
  fields: { name: "포트폴리오", color: "#000000" },
});

const cashOp = (id: string, accountId: string, amount: number): SyncOp => ({
  type: "cash",
  id,
  parentId: accountId,
  op: "create",
  fields: { label: "예수금", amount },
});

describe("value records after a push", () => {
  it("records today's account and portfolio totals when a cloud user changes an amount", async () => {
    const userId = await createUser("cloud");
    const portfolioId = randomUUID();
    const accountId = randomUUID();
    const cashId = randomUUID();

    await push(userId, [
      portfolioOp(portfolioId),
      accountOp(accountId, portfolioId),
      cashOp(cashId, accountId, 1_000),
    ]);

    expect(await accountTotal(accountId)).toBe(1_000);
    expect(await portfolioTotal(portfolioId)).toBe(1_000);
  });

  it("overwrites today's record with the new amount", async () => {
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

    expect(await accountTotal(accountId)).toBe(2_500);
    expect(await portfolioTotal(portfolioId)).toBe(2_500);
  });

  it("drops today's portfolio record when its accounts are unlinked (0원)", async () => {
    const userId = await createUser("cloud");
    const portfolioId = randomUUID();
    const accountId = randomUUID();
    await push(userId, [
      portfolioOp(portfolioId),
      accountOp(accountId, portfolioId),
      cashOp(randomUUID(), accountId, 1_000),
    ]);

    await push(userId, [
      { type: "account", id: accountId, op: "patch", fields: { portfolioId: null } },
    ]);

    expect(await portfolioTotal(portfolioId)).toBeUndefined();
    expect(await accountTotal(accountId)).toBe(1_000);
  });

  it("does not record a local-mode user", async () => {
    const userId = await createUser("local");
    const accountId = randomUUID();

    await push(userId, [accountOp(accountId), cashOp(randomUUID(), accountId, 1_000)]);

    expect(await accountTotal(accountId)).toBeUndefined();
  });

  it("does not record when the push touched nothing that changes an amount", async () => {
    const userId = await createUser("cloud");
    const accountId = randomUUID();
    await db.insert(schema.investmentAccount).values({
      id: accountId,
      userId,
      accountName: "계좌",
      accountKind: "general",
      color: "#000000",
      changeSeq: 1,
    });

    await push(userId, [
      { type: "settings", id: userId, op: "create", fields: { accountSortOption: "evalDesc" } },
    ]);

    expect(await accountTotal(accountId)).toBeUndefined();
  });

  it("does not record other users", async () => {
    const userId = await createUser("cloud");
    const otherId = await createUser("cloud");
    const otherAccount = randomUUID();
    await db.insert(schema.investmentAccount).values({
      id: otherAccount,
      userId: otherId,
      accountName: "계좌",
      accountKind: "general",
      color: "#000000",
      changeSeq: 1,
    });

    await push(userId, [accountOp(randomUUID())]);

    expect(await accountTotal(otherAccount)).toBeUndefined();
  });
});
