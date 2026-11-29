import { deriveRecordId, goal } from "@seedbook/domain";
import { describe, expect, it } from "vitest";
import { withLegacyGoals } from "./legacy-goals";
import { type LocalRecord, type RecordMap, recordKey } from "./records";

const P = "0b5e4e8c-5f3a-4c7e-9a51-6f0f2d1e8a11";
const goalId = (seq: number) => deriveRecordId(goal, { parentId: P, fields: { seq } });

const map = (records: LocalRecord[]): RecordMap =>
  new Map(records.map((r) => [recordKey(r.type, r.id), r]));

const oldPortfolio: LocalRecord = {
  type: "portfolio",
  id: P,
  parentId: null,
  sortKey: "a0",
  fields: {
    name: "안정형",
    color: "#000",
    season: 1,
    growthStage: 0,
    goalAmount: 100,
    stageGoals: [100],
    goalHistory: [],
    fruitGoal: null,
    wish: "여행",
    wishHistory: [{ wish: "여행", at: "2026-01-01T00:00:00.000Z" }],
  },
};

describe("withLegacyGoals", () => {
  it("adds the goal and wish of a portfolio saved before goals existed", () => {
    const out = withLegacyGoals(map([oldPortfolio]));
    expect(out.get(recordKey("goal", goalId(1)))).toMatchObject({
      type: "goal",
      parentId: P,
      fields: { seq: 1, stages: [{ amount: 100, reachedAt: null }], endedAt: null },
    });
    expect([...out.values()].filter((r) => r.type === "wish").map((r) => r.fields.text)).toEqual([
      "여행",
    ]);
  });

  it("leaves records alone when the portfolio already has goals", () => {
    const existing: LocalRecord = {
      type: "goal",
      id: goalId(1),
      parentId: P,
      sortKey: null,
      fields: { seq: 1, stages: [{ amount: 300, reachedAt: null }] },
    };
    const records = map([oldPortfolio, existing]);
    expect(withLegacyGoals(records)).toBe(records);
  });

  it("leaves new-shape portfolios alone", () => {
    const records = map([{ ...oldPortfolio, fields: { name: "안정형", color: "#000" } }]);
    expect(withLegacyGoals(records)).toBe(records);
  });
});
