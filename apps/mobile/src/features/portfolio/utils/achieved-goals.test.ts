import { describe, expect, it } from "vitest";
import { achievedGoals } from "./achieved-goals";

const goal = (amount: number, reachedAt: string) => ({ amount, reachedAt });
const wish = (text: string, at: string | null) => ({ wish: text, at });
const now = (partial: Partial<Parameters<typeof achievedGoals>[0]> = {}) => ({
  kind: "tree" as const,
  goalHistory: [],
  fruitGoal: null,
  wish: "",
  wishHistory: [],
  ...partial,
});

describe("achievedGoals", () => {
  it("is empty before any goal is reached", () => {
    expect(achievedGoals(now(), [])).toEqual([]);
  });

  it("lists this season's reached goals newest first with the stage each one grew into", () => {
    const rows = achievedGoals(
      now({
        goalHistory: [
          goal(1_000_000, "2026-10-01T06:00:00.000Z"),
          goal(2_000_000, "2026-11-02T06:00:00.000Z"),
        ],
      }),
      []
    );
    expect(rows).toEqual([
      expect.objectContaining({
        key: "now-1",
        amount: 2_000_000,
        day: "2026.11.02",
        label: "묘목",
        stage: "sapling",
        kind: "tree",
        ripe: false,
      }),
      expect.objectContaining({ key: "now-0", amount: 1_000_000, label: "새싹", stage: "sprout" }),
    ]);
  });

  it("uses the fern stage names and calls the fourth stage a flower", () => {
    const rows = achievedGoals(
      now({
        kind: "fern",
        goalHistory: [
          goal(1, "2026-01-01T00:00:00.000Z"),
          goal(2, "2026-02-01T00:00:00.000Z"),
          goal(3, "2026-03-01T00:00:00.000Z"),
          goal(4, "2026-04-01T00:00:00.000Z"),
        ],
        fruitGoal: goal(5, "2026-05-01T00:00:00.000Z"),
      }),
      []
    );
    expect(rows.map((row) => row.label)).toEqual(["열매", "꽃", "고사리", "어린 잎", "새순"]);
    expect(rows[0]).toEqual(expect.objectContaining({ stage: "bloom", ripe: true, kind: "fern" }));
    expect(rows[1]).toEqual(expect.objectContaining({ stage: "bloom", ripe: false }));
  });

  it("names the wish that was written when each goal was reached", () => {
    const rows = achievedGoals(
      now({
        goalHistory: [goal(1, "2026-02-01T00:00:00.000Z"), goal(2, "2026-04-01T00:00:00.000Z")],
        wish: "제주 한 달",
        wishHistory: [
          wish("제주 여행", "2026-01-01T00:00:00.000Z"),
          wish("제주 한 달", "2026-03-01T00:00:00.000Z"),
        ],
      }),
      []
    );
    expect(rows.map((row) => row.wish)).toEqual(["제주 한 달", "제주 여행"]);
  });

  it("falls back to the current wish when there is no history", () => {
    const rows = achievedGoals(
      now({ goalHistory: [goal(1, "2026-02-01T00:00:00.000Z")], wish: "가족 여행" }),
      []
    );
    expect(rows[0]?.wish).toBe("가족 여행");
  });

  it("adds the goals of harvested seasons with that season's plant and wish", () => {
    const rows = achievedGoals(now(), [
      {
        id: "h1",
        season: 1,
        plantKind: "fern",
        wish: "노트북",
        wishHistory: [],
        goals: [
          goal(1, "2026-01-01T00:00:00.000Z"),
          goal(2, "2026-02-01T00:00:00.000Z"),
          goal(3, "2026-03-01T00:00:00.000Z"),
          goal(4, "2026-04-01T00:00:00.000Z"),
          goal(5, "2026-05-01T00:00:00.000Z"),
        ],
      },
    ]);
    expect(rows[0]).toEqual(
      expect.objectContaining({
        key: "h1-4",
        amount: 5,
        day: "2026.05.01",
        label: "열매 수확",
        stage: "bloom",
        ripe: true,
        kind: "fern",
        wish: "노트북",
      })
    );
    expect(rows.map((row) => row.label)).toEqual(["열매 수확", "꽃", "고사리", "어린 잎", "새순"]);
  });

  it("puts every goal in time order across seasons", () => {
    const rows = achievedGoals(now({ goalHistory: [goal(10, "2026-08-01T00:00:00.000Z")] }), [
      {
        id: "h1",
        season: 1,
        plantKind: "tree",
        wish: "",
        wishHistory: [],
        goals: [goal(1, "2026-01-01T00:00:00.000Z")],
      },
    ]);
    expect(rows.map((row) => row.amount)).toEqual([10, 1]);
  });
});
