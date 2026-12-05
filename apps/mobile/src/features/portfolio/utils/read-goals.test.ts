import type { GoalItem } from "@mobile/features/portfolio/types/types";
import { describe, expect, it } from "vitest";
import { readGoals } from "./read-goals";

const AT = "2026-11-01T00:00:00.000Z";

function goal(partial: Partial<GoalItem> = {}): GoalItem {
  return {
    id: "g1",
    seq: 1,
    stages: [
      { amount: 1_000_000, reachedAt: AT },
      { amount: 2_000_000, reachedAt: null },
    ],
    startValue: 500_000,
    startedAt: AT,
    endedAt: null,
    plantKind: "fern",
    increaseUnit: null,
    increaseValue: null,
    wishes: [{ id: "w1", text: "여행", writtenAt: AT, doneAt: null }],
    ...partial,
  };
}

describe("readGoals", () => {
  it("is no goal for a portfolio saved before goals existed", () => {
    expect(readGoals(undefined)).toEqual([]);
  });

  it("reads saved goals", () => {
    expect(readGoals([goal()])).toEqual([goal()]);
  });

  it("lists goals oldest first (by sequence)", () => {
    const read = readGoals([goal({ id: "g2", seq: 2 }), goal()]);

    expect(read.map((g) => g.seq)).toEqual([1, 2]);
  });

  it("drops goals without an id or a valid sequence", () => {
    expect(readGoals([goal(), { ...goal(), id: 3 }, { ...goal(), seq: 0 }, null])).toEqual([
      goal(),
    ]);
  });

  it("drops broken stages and keeps at most four, ending at the final goal", () => {
    const stages = [
      { amount: 1, reachedAt: AT },
      { amount: -5, reachedAt: AT },
      { amount: "x" },
      ...[2, 3, 4, 5, 6].map((amount) => ({ amount, reachedAt: null })),
    ];

    const [read] = readGoals([{ ...goal(), stages }]);

    expect(read?.stages.map((s) => s.amount)).toEqual([1, 2, 3, 5]);
  });

  describe("an older five-stage goal (sprout, sapling, tree, flowers, fruit)", () => {
    const LATER = "2026-12-01T00:00:00.000Z";
    const fiveStages = (reachedCount: number) =>
      [100, 200, 300, 400, 500].map((amount, i) => ({
        amount,
        reachedAt: i < reachedCount ? (i === 4 ? LATER : AT) : null,
      }));

    it("drops the flower stage and keeps the final goal as the fourth", () => {
      const [read] = readGoals([{ ...goal(), stages: fiveStages(2) }]);

      expect(read?.stages).toEqual([
        { amount: 100, reachedAt: AT },
        { amount: 200, reachedAt: AT },
        { amount: 300, reachedAt: null },
        { amount: 500, reachedAt: null },
      ]);
    });

    it("goes back to the tree, heading for the final goal, when only the flowers were reached", () => {
      const [read] = readGoals([{ ...goal(), stages: fiveStages(4) }]);

      expect(read?.stages.map((s) => s.reachedAt)).toEqual([AT, AT, AT, null]);
    });

    it("is a reached goal when the fruit was reached", () => {
      const [read] = readGoals([{ ...goal(), stages: fiveStages(5) }]);

      expect(read?.stages.map((s) => s.reachedAt)).toEqual([AT, AT, AT, LATER]);
    });
  });

  it("drops wishes without an id and broken dates", () => {
    const wishes = [
      { id: "w1", text: "여행", writtenAt: "어제", doneAt: AT },
      { text: "id 없음" },
      null,
    ];

    const [read] = readGoals([{ ...goal(), wishes }]);

    expect(read?.wishes).toEqual([{ id: "w1", text: "여행", writtenAt: null, doneAt: AT }]);
  });

  it("drops broken values to their defaults", () => {
    const [read] = readGoals([
      {
        ...goal(),
        startValue: -1,
        startedAt: "not-a-date",
        endedAt: 3,
        plantKind: 3,
        increaseUnit: null,
        increaseValue: null,
      },
    ]);

    expect(read).toMatchObject({
      startValue: null,
      startedAt: null,
      endedAt: null,
      plantKind: null,
      increaseUnit: null,
      increaseValue: null,
    });
  });

  it("keeps a plant kind this app does not know (added by a newer app)", () => {
    const newer = { ...goal(), plantKind: "cactus" };
    expect(readGoals([newer])[0]?.plantKind).toBe("cactus");
  });
});
