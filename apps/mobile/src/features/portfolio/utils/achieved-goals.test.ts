import { describe, expect, it } from "vitest";
import { achievedGoals } from "./achieved-goals";

const goal = (amount: number, reachedAt: string) => ({ amount, reachedAt });

describe("achievedGoals", () => {
  it("is empty before any goal is reached", () => {
    expect(achievedGoals({ kind: "tree", goalHistory: [], fruitGoal: null }, [])).toEqual([]);
  });

  it("lists this season's reached goals newest first with the stage each one grew into", () => {
    const rows = achievedGoals(
      {
        kind: "tree",
        goalHistory: [
          goal(1_000_000, "2026-10-01T06:00:00.000Z"),
          goal(2_000_000, "2026-11-02T06:00:00.000Z"),
        ],
        fruitGoal: null,
      },
      []
    );
    expect(rows).toEqual([
      { key: "now:1", amount: 2_000_000, day: "2026.11.02", label: "묘목" },
      { key: "now:0", amount: 1_000_000, day: "2026.10.01", label: "새싹" },
    ]);
  });

  it("uses the fern stage names and calls the fourth stage a flower", () => {
    const rows = achievedGoals(
      {
        kind: "fern",
        goalHistory: [
          goal(1, "2026-01-01T00:00:00.000Z"),
          goal(2, "2026-02-01T00:00:00.000Z"),
          goal(3, "2026-03-01T00:00:00.000Z"),
          goal(4, "2026-04-01T00:00:00.000Z"),
        ],
        fruitGoal: goal(5, "2026-05-01T00:00:00.000Z"),
      },
      []
    );
    expect(rows.map((row) => row.label)).toEqual(["열매", "꽃", "고사리", "어린 잎", "새순"]);
  });

  it("adds the goals of harvested seasons, marking the last one as harvested", () => {
    const rows = achievedGoals({ kind: "tree", goalHistory: [], fruitGoal: null }, [
      {
        id: "h1",
        season: 1,
        plantKind: "tree",
        goals: [
          goal(1, "2026-01-01T00:00:00.000Z"),
          goal(2, "2026-02-01T00:00:00.000Z"),
          goal(3, "2026-03-01T00:00:00.000Z"),
          goal(4, "2026-04-01T00:00:00.000Z"),
          goal(5, "2026-05-01T00:00:00.000Z"),
        ],
      },
    ]);
    expect(rows[0]).toEqual({ key: "h1:4", amount: 5, day: "2026.05.01", label: "열매 수확" });
    expect(rows.map((row) => row.label)).toEqual(["열매 수확", "꽃", "나무", "묘목", "새싹"]);
  });

  it("puts every goal in time order across seasons", () => {
    const rows = achievedGoals(
      {
        kind: "tree",
        goalHistory: [goal(10, "2026-08-01T00:00:00.000Z")],
        fruitGoal: null,
      },
      [
        {
          id: "h1",
          season: 1,
          plantKind: "tree",
          goals: [goal(1, "2026-01-01T00:00:00.000Z")],
        },
      ]
    );
    expect(rows.map((row) => row.amount)).toEqual([10, 1]);
  });
});
