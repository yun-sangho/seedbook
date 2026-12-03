import { randomUUID } from "node:crypto";
import { recordPortfolioSnapshots, schema } from "@seedbook/database";
import { openTestDb } from "@test/db/test-db";
import { and, eq, inArray } from "drizzle-orm";
import { afterAll, describe, expect, it } from "vitest";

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

async function createUser(storageMode: "cloud" | "local" | null) {
  const userId = await createTestUser();
  if (storageMode) await db.insert(schema.userPreference).values({ userId, storageMode });
  return userId;
}

async function createPortfolio(userId: string, { deleted = false } = {}) {
  const id = randomUUID();
  await db.insert(schema.portfolio).values({
    id,
    userId,
    name: "포트폴리오",
    color: "#000000",
    changeSeq: 1,
    sortKey: "a",
    deletedAt: deleted ? new Date() : null,
  });
  return id;
}

async function createAccount(
  userId: string,
  {
    portfolioId = null,
    holdings = [],
    cash = [],
    deleted = false,
  }: {
    portfolioId?: string | null;
    holdings?: Array<[ticker: string, quantity: number]>;
    cash?: number[];
    deleted?: boolean;
  }
) {
  const id = randomUUID();
  await db.insert(schema.investmentAccount).values({
    id,
    userId,
    portfolioId,
    accountName: "계좌",
    accountKind: "general",
    color: "#000000",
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

function snapshotsOf(portfolioIds: string[]) {
  const t = schema.portfolioSnapshot;
  return db.select().from(t).where(inArray(t.portfolioId, portfolioIds));
}

async function totalOf(portfolioId: string, date = DAY) {
  const t = schema.portfolioSnapshot;
  const [row] = await db
    .select()
    .from(t)
    .where(and(eq(t.portfolioId, portfolioId), eq(t.date, date)));
  return row?.totalValue;
}

describe("recordPortfolioSnapshots", () => {
  it("records the sum of the linked accounts' holdings at that day's close plus cash", async () => {
    await addPrice("P1", DAY, 1_000);
    const userId = await createUser("cloud");
    const portfolioId = await createPortfolio(userId);
    await createAccount(userId, { portfolioId, holdings: [["P1", 3]], cash: [500] });
    await createAccount(userId, { portfolioId, cash: [200] });
    await createAccount(userId, { cash: [9_999] });

    await recordPortfolioSnapshots(db, DAY);

    expect(await totalOf(portfolioId)).toBe(3_700);
  });

  it("records each portfolio of a user with its own accounts", async () => {
    const userId = await createUser("cloud");
    const first = await createPortfolio(userId);
    const second = await createPortfolio(userId);
    await createAccount(userId, { portfolioId: first, cash: [100] });
    await createAccount(userId, { portfolioId: second, cash: [300] });

    await recordPortfolioSnapshots(db, DAY);

    expect(await totalOf(first)).toBe(100);
    expect(await totalOf(second)).toBe(300);
  });

  it("skips a portfolio with no linked account", async () => {
    const userId = await createUser("cloud");
    const portfolioId = await createPortfolio(userId);

    await recordPortfolioSnapshots(db, DAY);

    expect(await snapshotsOf([portfolioId])).toEqual([]);
  });

  it("skips a day whose total is 0원", async () => {
    const userId = await createUser("cloud");
    const portfolioId = await createPortfolio(userId);
    await createAccount(userId, { portfolioId, holdings: [["NONE", 5]], cash: [0] });

    await recordPortfolioSnapshots(db, DAY);

    expect(await snapshotsOf([portfolioId])).toEqual([]);
  });

  it("leaves out deleted accounts and skips deleted portfolios", async () => {
    const userId = await createUser("cloud");
    const live = await createPortfolio(userId);
    const deleted = await createPortfolio(userId, { deleted: true });
    await createAccount(userId, { portfolioId: live, cash: [100] });
    await createAccount(userId, { portfolioId: live, cash: [5_000], deleted: true });
    await createAccount(userId, { portfolioId: deleted, cash: [100] });

    await recordPortfolioSnapshots(db, DAY);

    expect(await totalOf(live)).toBe(100);
    expect(await snapshotsOf([deleted])).toEqual([]);
  });

  it("skips local-mode users and users who never chose a mode", async () => {
    const localUser = await createUser("local");
    const unchosenUser = await createUser(null);
    const localPortfolio = await createPortfolio(localUser);
    const unchosenPortfolio = await createPortfolio(unchosenUser);
    await createAccount(localUser, { portfolioId: localPortfolio, cash: [100] });
    await createAccount(unchosenUser, { portfolioId: unchosenPortfolio, cash: [100] });

    await recordPortfolioSnapshots(db, DAY);

    expect(await snapshotsOf([localPortfolio, unchosenPortfolio])).toEqual([]);
  });

  it("overwrites the same day's row when run again", async () => {
    await addPrice("P2", DAY, 100);
    const userId = await createUser("cloud");
    const portfolioId = await createPortfolio(userId);
    await createAccount(userId, { portfolioId, holdings: [["P2", 1]] });
    await recordPortfolioSnapshots(db, DAY);

    await db
      .update(schema.stockPrice)
      .set({ close: 120 })
      .where(
        and(eq(schema.stockPrice.stockMarket, MARKET), eq(schema.stockPrice.stockTicker, "P2"))
      );
    await recordPortfolioSnapshots(db, DAY);

    expect(await snapshotsOf([portfolioId])).toHaveLength(1);
    expect(await totalOf(portfolioId)).toBe(120);
  });

  it("drops that day's row when the total falls to 0원 (accounts unlinked after an earlier record)", async () => {
    const userId = await createUser("cloud");
    const portfolioId = await createPortfolio(userId);
    const accountId = await createAccount(userId, { portfolioId, cash: [100] });
    await recordPortfolioSnapshots(db, DAY);
    await recordPortfolioSnapshots(db, "2026-11-28");

    await db
      .update(schema.investmentAccount)
      .set({ portfolioId: null })
      .where(eq(schema.investmentAccount.id, accountId));
    await recordPortfolioSnapshots(db, "2026-11-28");

    expect(await totalOf(portfolioId)).toBe(100);
    expect(await totalOf(portfolioId, "2026-11-28")).toBeUndefined();
  });

  it("records only the given user's portfolios when asked", async () => {
    const userId = await createUser("cloud");
    const otherId = await createUser("cloud");
    const mine = await createPortfolio(userId);
    const theirs = await createPortfolio(otherId);
    await createAccount(userId, { portfolioId: mine, cash: [100] });
    await createAccount(otherId, { portfolioId: theirs, cash: [100] });

    await recordPortfolioSnapshots(db, DAY, { userId });

    expect(await totalOf(mine)).toBe(100);
    expect(await snapshotsOf([theirs])).toEqual([]);
  });

  it("covers every portfolio when they span several batches", async () => {
    const userId = await createUser("cloud");
    const portfolioIds: string[] = [];
    for (let i = 0; i < 5; i += 1) {
      const portfolioId = await createPortfolio(userId);
      await createAccount(userId, { portfolioId, cash: [(i + 1) * 10] });
      portfolioIds.push(portfolioId);
    }

    await recordPortfolioSnapshots(db, DAY, { batchSize: 2 });

    const rows = await snapshotsOf(portfolioIds);
    expect(rows).toHaveLength(5);
    expect(rows.reduce((sum, r) => sum + r.totalValue, 0)).toBe(150);
  });
});
