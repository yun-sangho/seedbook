import { randomUUID } from "node:crypto";
import { backfillDriftLines, queryDriftSince, schema } from "@seedbook/database";
import { openTestDb } from "@test/db/test-db";
import { eq } from "drizzle-orm";
import { afterAll, describe, expect, it } from "vitest";

const { db, createTestUser, close } = openTestDb();
afterAll(close);

/** 서버 이탈 상태가 `driftSince` 인 포트폴리오 하나 (그 전날 자동 반영 줄 120만원). */
async function setup(driftSince: string | null, { deleted = false } = {}) {
  const userId = await createTestUser();
  const portfolioId = randomUUID();
  await db.insert(schema.portfolio).values({
    id: portfolioId,
    userId,
    name: "연금",
    color: "#111",
    driftMode: "absolute",
    driftThresholdPercent: 5,
    changeSeq: 1,
    sortKey: "a0",
    deletedAt: deleted ? new Date() : null,
  });
  await db.insert(schema.portfolioValueRecord).values({
    id: randomUUID(),
    userId,
    portfolioId,
    occurredAt: new Date("2026-11-19T14:59:00.000Z"),
    totalValue: 1_200_000,
    detail: { kind: "auto", portfolioName: "연금" },
  });
  await db.insert(schema.driftNotificationState).values({
    userId,
    portfolioId,
    driftSince,
    lastOkOn: null,
    notifiedDays: 0,
    updatedAt: new Date(),
  });
  return { userId, portfolioId };
}

const driftLinesOf = (userId: string) =>
  db
    .select({
      totalValue: schema.portfolioValueRecord.totalValue,
      detail: schema.portfolioValueRecord.detail,
    })
    .from(schema.portfolioValueRecord)
    .where(eq(schema.portfolioValueRecord.userId, userId))
    .then((rows) => rows.filter((r) => r.detail.kind === "drift_started"));

describe("backfillDriftLines", () => {
  it("writes the old drift day as a start line, once however many runs", async () => {
    const { userId, portfolioId } = await setup("2026-11-20");

    await backfillDriftLines(db);
    await backfillDriftLines(db);

    expect(await queryDriftSince(db, userId)).toEqual([{ portfolioId, driftSince: "2026-11-20" }]);
    expect(await driftLinesOf(userId)).toEqual([
      { totalValue: 1_200_000, detail: { kind: "drift_started", portfolioName: "연금" } },
    ]);
  });

  it("writes nothing for a portfolio back in range, a deleted one, or on a dry run", async () => {
    const ok = await setup(null);
    const deleted = await setup("2026-11-20", { deleted: true });
    const dry = await setup("2026-11-20");

    await backfillDriftLines(db, { dryRun: true });
    expect(await driftLinesOf(dry.userId)).toEqual([]);

    await backfillDriftLines(db);
    expect(await driftLinesOf(ok.userId)).toEqual([]);
    expect(await driftLinesOf(deleted.userId)).toEqual([]);
  });
});
