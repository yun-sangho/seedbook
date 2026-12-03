import { randomUUID } from "node:crypto";
import { recordDailyValues, schema } from "@seedbook/database";
import { autoRecordId } from "@seedbook/domain/v1/value-record";
import { openTestDb } from "@test/db/test-db";
import { eq, inArray } from "drizzle-orm";
import { afterAll, describe, expect, it } from "vitest";

/** 매일 23:59 자동 반영 — cloud 사용자의 계좌·포트폴리오마다 그날 한 줄 (값이 같아도), 다시 돌면 같은 줄을 고친다. */

const { db, createTestUser, close } = openTestDb();

// StockPrice 는 사용자에 묶이지 않은 공용 표라, 이 파일만 쓰는 시장 이름으로 넣고 끝에 지운다.
const MARKET = `TEST-${randomUUID().slice(0, 8)}`;
afterAll(async () => {
  await db.delete(schema.stockPrice).where(eq(schema.stockPrice.stockMarket, MARKET));
  await close();
});

const DAY = "2026-11-27";

async function addPrice(ticker: string, date: string, close: number) {
  await db.insert(schema.stockPrice).values({
    stockMarket: MARKET,
    stockTicker: ticker,
    date: new Date(`${date}T00:00:00+09:00`),
    open: close,
    high: close,
    low: close,
    close,
    volume: 0,
  });
}

async function createUser(storageMode: "cloud" | "local") {
  const userId = await createTestUser();
  await db.insert(schema.userPreference).values({ userId, storageMode });
  return userId;
}

async function createPortfolio(userId: string, name = "노후") {
  const id = randomUUID();
  await db
    .insert(schema.portfolio)
    .values({ id, userId, name, color: "#000000", changeSeq: 1, sortKey: "a0" });
  return id;
}

async function createAccount(
  userId: string,
  {
    name = "ISA",
    holdings = [],
    cash = [],
    portfolioId = null,
    deleted = false,
  }: {
    name?: string;
    holdings?: Array<[ticker: string, quantity: number]>;
    cash?: number[];
    portfolioId?: string | null;
    deleted?: boolean;
  }
) {
  const id = randomUUID();
  await db.insert(schema.investmentAccount).values({
    id,
    userId,
    accountName: name,
    accountKind: "general",
    color: "#000000",
    portfolioId,
    changeSeq: 1,
    deletedAt: deleted ? new Date() : null,
  });
  for (const [ticker, quantity] of holdings) {
    await db.insert(schema.stockHolding).values({
      id: randomUUID(),
      accountId: id,
      market: MARKET,
      ticker,
      name: ticker,
      quantity,
      userId,
      changeSeq: 1,
    });
  }
  for (const amount of cash) {
    await db.insert(schema.cashItem).values({
      id: randomUUID(),
      accountId: id,
      label: "예수금",
      amount,
      userId,
      changeSeq: 1,
    });
  }
  return id;
}

const accountLines = (accountIds: string[]) => {
  const t = schema.accountValueRecord;
  return db.select().from(t).where(inArray(t.accountId, accountIds));
};

const portfolioLines = (portfolioIds: string[]) => {
  const t = schema.portfolioValueRecord;
  return db.select().from(t).where(inArray(t.portfolioId, portfolioIds));
};

describe("recordDailyValues", () => {
  it("records one auto line per live account of a cloud user at that day's close, at 23:59 KST", async () => {
    await addPrice("A1", DAY, 1_000);
    const userId = await createUser("cloud");
    const portfolioId = await createPortfolio(userId);
    const accountId = await createAccount(userId, {
      holdings: [["A1", 3]],
      cash: [500],
      portfolioId,
    });
    const removed = await createAccount(userId, { cash: [1], deleted: true });

    await recordDailyValues(db, DAY, { userId });

    expect(await accountLines([accountId, removed])).toEqual([
      {
        id: autoRecordId(accountId, DAY),
        userId,
        accountId,
        occurredAt: new Date("2026-11-27T14:59:00.000Z"),
        totalValue: 3_500,
        detail: { kind: "auto", accountName: "ISA", portfolioName: "노후" },
      },
    ]);
  });

  it("records the portfolio as the sum of its linked accounts", async () => {
    await addPrice("B1", DAY, 100);
    const userId = await createUser("cloud");
    const portfolioId = await createPortfolio(userId);
    await createAccount(userId, { holdings: [["B1", 2]], portfolioId });
    await createAccount(userId, { name: "연금", cash: [50], portfolioId });

    await recordDailyValues(db, DAY, { userId });

    expect(
      (await portfolioLines([portfolioId])).map((r) => [r.id, r.totalValue, r.detail])
    ).toEqual([[autoRecordId(portfolioId, DAY), 250, { kind: "auto", portfolioName: "노후" }]]);
  });

  it("records a line every day even when the value did not change", async () => {
    const userId = await createUser("cloud");
    const accountId = await createAccount(userId, { cash: [500] });

    await recordDailyValues(db, "2026-11-28", { userId });
    await recordDailyValues(db, "2026-11-29", { userId });

    expect((await accountLines([accountId])).map((r) => r.totalValue)).toEqual([500, 500]);
  });

  it("rewrites the same line when the day runs again", async () => {
    const userId = await createUser("cloud");
    const accountId = await createAccount(userId, { cash: [500] });
    await recordDailyValues(db, DAY, { userId });
    await db
      .update(schema.cashItem)
      .set({ amount: 700 })
      .where(eq(schema.cashItem.accountId, accountId));

    await recordDailyValues(db, DAY, { userId });

    expect((await accountLines([accountId])).map((r) => r.totalValue)).toEqual([700]);
  });

  it("leaves out a portfolio worth 0원 and drops the day's line when it falls to 0원", async () => {
    const userId = await createUser("cloud");
    const empty = await createPortfolio(userId, "빈 화분");
    const portfolioId = await createPortfolio(userId);
    const accountId = await createAccount(userId, { cash: [500], portfolioId });
    await recordDailyValues(db, DAY, { userId });
    await db
      .update(schema.investmentAccount)
      .set({ portfolioId: null })
      .where(eq(schema.investmentAccount.id, accountId));

    await recordDailyValues(db, DAY, { userId });

    expect(await portfolioLines([empty, portfolioId])).toEqual([]);
  });

  it("does not record local users", async () => {
    const userId = await createUser("local");
    const accountId = await createAccount(userId, { cash: [500] });

    await recordDailyValues(db, DAY, { userId });

    expect(await accountLines([accountId])).toEqual([]);
  });

  it("records every account across batches", async () => {
    const userId = await createUser("cloud");
    const ids = [
      await createAccount(userId, { cash: [1] }),
      await createAccount(userId, { cash: [2] }),
      await createAccount(userId, { cash: [3] }),
    ];

    await recordDailyValues(db, DAY, { userId, batchSize: 2 });

    expect(await accountLines(ids)).toHaveLength(3);
  });
});
