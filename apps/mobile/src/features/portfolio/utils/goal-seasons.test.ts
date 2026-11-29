import { describe, expect, it } from "vitest";
import { goalPeriod, goalSeasons } from "./goal-seasons";

const goal = (amount: number, reachedAt: string) => ({ amount, reachedAt });
const wish = (text: string, at: string | null) => ({ wish: text, at });

function portfolio(partial: Partial<Parameters<typeof goalSeasons>[0]> = {}) {
  return {
    kind: "tree" as const,
    season: 1,
    growthStage: 0 as const,
    goalAmount: null,
    stageGoals: [],
    goalHistory: [],
    fruitGoal: null,
    wish: "",
    wishHistory: [],
    ...partial,
  };
}

function harvest(partial: Partial<Parameters<typeof goalSeasons>[1][number]> = {}) {
  return {
    id: "h1",
    season: 1,
    plantKind: "tree" as const,
    wish: "노트북",
    wishHistory: [wish("노트북", "2026-01-01T00:00:00.000Z")],
    goals: [
      goal(100, "2026-02-01T00:00:00.000Z"),
      goal(200, "2026-03-01T00:00:00.000Z"),
      goal(300, "2026-04-01T00:00:00.000Z"),
      goal(400, "2026-05-01T00:00:00.000Z"),
      goal(500, "2026-06-01T00:00:00.000Z"),
    ],
    harvestedAt: "2026-06-03T00:00:00.000Z",
    ...partial,
  };
}

describe("goalSeasons", () => {
  it("has no goal before a seed is planted", () => {
    expect(goalSeasons(portfolio(), [])).toEqual([]);
  });

  it("makes one goal of a whole season — its final amount, with the stages as its progress", () => {
    const [current] = goalSeasons(
      portfolio({
        growthStage: 2,
        goalAmount: 3_000_000,
        stageGoals: [1_000_000, 2_000_000, 3_000_000, 4_000_000, 5_000_000],
        goalHistory: [
          goal(1_000_000, "2026-10-01T00:00:00.000Z"),
          goal(2_000_000, "2026-11-01T00:00:00.000Z"),
        ],
        wish: "제주 여행",
        wishHistory: [wish("제주 여행", "2026-09-01T00:00:00.000Z")],
      }),
      []
    );
    expect(current).toEqual({
      key: "current",
      amount: 5_000_000,
      status: "in-progress",
      startDay: "2026.09.01",
      endDay: null,
      steps: [
        { label: "새싹", amount: 1_000_000, day: "2026.10.01" },
        { label: "묘목", amount: 2_000_000, day: "2026.11.01" },
      ],
      stage: "sapling",
      kind: "tree",
      ripe: false,
      wish: "제주 여행",
    });
  });

  it("says the current goal can be harvested once the fruit is ripe", () => {
    const [current] = goalSeasons(
      portfolio({
        growthStage: 4,
        stageGoals: [1, 2, 3, 4, 5],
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
    expect(current).toEqual(
      expect.objectContaining({ amount: 5, status: "ripe", ripe: true, stage: "bloom" })
    );
    expect(current?.steps.map((step) => step.label)).toEqual([
      "새싹",
      "묘목",
      "나무",
      "꽃",
      "열매",
    ]);
  });

  it("lists each harvested season as a reached goal, from planting to harvest", () => {
    const [past] = goalSeasons(portfolio(), [harvest()]);
    expect(past).toEqual(
      expect.objectContaining({
        key: "h1",
        amount: 500,
        status: "harvested",
        startDay: "2026.01.01",
        endDay: "2026.06.03",
        stage: "bloom",
        ripe: true,
        wish: "노트북",
      })
    );
    expect(past?.steps.map((step) => step.label)).toEqual(["새싹", "묘목", "나무", "꽃", "열매"]);
  });

  it("starts a later season when the one before it was harvested", () => {
    const rows = goalSeasons(portfolio({ season: 3, goalAmount: 900, stageGoals: [900] }), [
      harvest({ id: "h1", season: 1 }),
      harvest({ id: "h2", season: 2, wishHistory: [], harvestedAt: "2026-09-01T00:00:00.000Z" }),
    ]);
    expect(rows.find((row) => row.key === "current")?.startDay).toBe("2026.09.01");
    expect(rows.find((row) => row.key === "h2")?.startDay).toBe("2026.06.03");
  });

  it("leaves the start unknown when nothing tells it", () => {
    const [past] = goalSeasons(portfolio(), [harvest({ wishHistory: [] })]);
    expect(past?.startDay).toBeNull();
  });

  it("puts the goal in progress first, then harvested goals newest first", () => {
    const rows = goalSeasons(portfolio({ season: 3, goalAmount: 900, stageGoals: [900] }), [
      harvest({ id: "h1", season: 1 }),
      harvest({ id: "h2", season: 2, harvestedAt: "2026-09-01T00:00:00.000Z" }),
    ]);
    expect(rows.map((row) => row.key)).toEqual(["current", "h2", "h1"]);
  });
});

describe("goalPeriod", () => {
  it("runs from the start to 진행 중 while in progress", () => {
    expect(goalPeriod({ startDay: "2026.09.01", endDay: null, status: "in-progress" })).toBe(
      "2026.09.01 ~ 진행 중"
    );
  });

  it("runs from the start to the harvest", () => {
    expect(goalPeriod({ startDay: "2026.01.01", endDay: "2026.06.03", status: "harvested" })).toBe(
      "2026.01.01 ~ 2026.06.03"
    );
  });

  it("says the fruit can be harvested", () => {
    expect(goalPeriod({ startDay: "2026.01.01", endDay: null, status: "ripe" })).toBe(
      "2026.01.01 ~ 수확할 수 있어요"
    );
  });

  it("shows only the end when the start is unknown", () => {
    expect(goalPeriod({ startDay: null, endDay: "2026.06.03", status: "harvested" })).toBe(
      "~ 2026.06.03"
    );
  });
});
