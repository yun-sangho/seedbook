import { randomUUID } from "node:crypto";
import { schema } from "@seedbook/database";
import type { PortfolioSnapshotPayload } from "@seedbook/domain/v1/portfolio-snapshot-record";
import { openTestDb } from "@test/db/test-db";
import { afterAll, describe, expect, it } from "vitest";
import { listPortfolioSnapshots, savePortfolioSnapshots } from "./portfolio-snapshot-transfer";

const { db, createTestUser, close } = openTestDb();
afterAll(close);

async function createPortfolio(userId: string, deleted = false) {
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

const snapshot = (
  portfolioId: string,
  date: string,
  totalValue: number
): PortfolioSnapshotPayload => ({ portfolioId, date, totalValue });

describe("portfolio snapshot transfer", () => {
  it("round-trips the user's portfolio records, including deleted portfolios, by date", async () => {
    const userId = await createTestUser();
    const live = await createPortfolio(userId);
    const deleted = await createPortfolio(userId, true);

    const saved = await savePortfolioSnapshots(db, userId, [
      snapshot(live, "2026-11-25", 1_000),
      snapshot(live, "2026-11-24", 900),
      snapshot(deleted, "2026-11-24", 5),
    ]);

    expect(saved).toBe(3);
    expect(await listPortfolioSnapshots(db, userId)).toEqual(
      [
        snapshot(live, "2026-11-24", 900),
        snapshot(deleted, "2026-11-24", 5),
        snapshot(live, "2026-11-25", 1_000),
      ].sort((a, b) => a.date.localeCompare(b.date) || a.portfolioId.localeCompare(b.portfolioId))
    );
  });

  it("lists only the user's own records", async () => {
    const userId = await createTestUser();
    const other = await createTestUser();
    const mine = await createPortfolio(userId);
    const theirs = await createPortfolio(other);
    await savePortfolioSnapshots(db, userId, [snapshot(mine, "2026-11-25", 1)]);
    await savePortfolioSnapshots(db, other, [snapshot(theirs, "2026-11-25", 2)]);

    expect(await listPortfolioSnapshots(db, userId)).toEqual([snapshot(mine, "2026-11-25", 1)]);
  });

  it("overwrites the same portfolio and day — the device wins on a mode switch", async () => {
    const userId = await createTestUser();
    const portfolio = await createPortfolio(userId);
    await savePortfolioSnapshots(db, userId, [snapshot(portfolio, "2026-11-25", 1)]);

    await savePortfolioSnapshots(db, userId, [snapshot(portfolio, "2026-11-25", 2)]);

    expect((await listPortfolioSnapshots(db, userId)).map((s) => s.totalValue)).toEqual([2]);
  });

  it("skips portfolios the server does not have or that belong to someone else", async () => {
    const userId = await createTestUser();
    const other = await createTestUser();
    const othersPortfolio = await createPortfolio(other);

    const saved = await savePortfolioSnapshots(db, userId, [
      snapshot(randomUUID(), "2026-11-25", 1),
      snapshot(othersPortfolio, "2026-11-25", 1),
    ]);

    expect(saved).toBe(0);
    expect(await listPortfolioSnapshots(db, other)).toEqual([]);
  });
});
