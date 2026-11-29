import { randomUUID } from "node:crypto";
import { backfillUserGoals, schema } from "@seedbook/database";
import { deriveRecordId, goal, sortKeysAfter } from "@seedbook/domain";
import { upgradeRecords } from "@seedbook/domain/upgrade";
import { openTestDb } from "@web/test/db/test-db";
import { eq } from "drizzle-orm";
import { afterAll, describe, expect, it } from "vitest";

const { db, createTestUser, close } = openTestDb();
afterAll(close);

const upgrade = (records: Parameters<typeof upgradeRecords>[0]) => upgradeRecords(records, 3, 4);
const at = (day: string) => `2026-${day}T00:00:00.000Z`;

async function seedOldPlant(userId: string) {
  const portfolioId = randomUUID();
  await db.insert(schema.portfolio).values({
    id: portfolioId,
    userId,
    name: "연금",
    color: "#111",
    season: 2,
    plantKind: "fern",
    growthStage: 1,
    goalAmount: 200,
    stageGoals: [100, 200, 300, 400, 500],
    stageBase: 50,
    goalHistory: [{ amount: 100, reachedAt: at("08-01") }],
    wish: "여행",
    wishHistory: [{ wish: "여행", at: at("07-01") }],
    changeSeq: 1,
  });
  await db.insert(schema.plantHarvest).values({
    id: randomUUID(),
    userId,
    sourceId: portfolioId,
    sourceName: "연금",
    season: 1,
    plantKind: "tree",
    wish: "노트북",
    wishHistory: [{ wish: "노트북", at: at("01-01") }],
    goals: [1, 2, 3, 4, 5].map((amount, i) => ({ amount, reachedAt: at(`0${i + 2}-01`) })),
    harvestedAt: new Date(at("06-15")),
    doneAt: new Date(at("06-20")),
  });
  return portfolioId;
}

describe("backfillUserGoals (schema v4)", () => {
  it("moves the plant and its harvest into goal and wish rows", async () => {
    const userId = await createTestUser();
    const portfolioId = await seedOldPlant(userId);

    const summary = await db.transaction((tx) =>
      backfillUserGoals(tx, userId, upgrade, sortKeysAfter)
    );

    expect(summary).toEqual({ goals: 2, wishes: 2 });
    const goals = await db
      .select()
      .from(schema.portfolioGoal)
      .where(eq(schema.portfolioGoal.portfolioId, portfolioId));
    const bySeq = new Map(goals.map((g) => [g.seq, g]));
    expect(bySeq.get(1)).toMatchObject({
      id: deriveRecordId(goal, { parentId: portfolioId, fields: { seq: 1 } }),
      endedAt: new Date(at("06-15")),
      plantKind: "tree",
      userId,
    });
    expect(bySeq.get(2)).toMatchObject({
      endedAt: null,
      startValue: 50,
      // 시작일은 앞 목표를 수확한 날로 짐작한다.
      startedAt: new Date(at("06-15")),
      stages: [
        { amount: 100, reachedAt: at("08-01") },
        { amount: 200, reachedAt: null },
        { amount: 300, reachedAt: null },
        { amount: 400, reachedAt: null },
        { amount: 500, reachedAt: null },
      ],
    });
    const wishes = await db
      .select()
      .from(schema.goalWish)
      .where(eq(schema.goalWish.userId, userId));
    expect(wishes.map((w) => [w.text, w.doneAt]).sort()).toEqual([
      ["노트북", new Date(at("06-20"))],
      ["여행", null],
    ]);
    // pull 이 놓치지 않게 번호를 받았다.
    expect(goals.every((g) => g.changeSeq > 0)).toBe(true);
  });

  it("is idempotent", async () => {
    const userId = await createTestUser();
    await seedOldPlant(userId);
    await db.transaction((tx) => backfillUserGoals(tx, userId, upgrade, sortKeysAfter));

    expect(
      await db.transaction((tx) => backfillUserGoals(tx, userId, upgrade, sortKeysAfter))
    ).toEqual({
      goals: 0,
      wishes: 0,
    });
  });
});
