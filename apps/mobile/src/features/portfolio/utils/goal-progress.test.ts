import { describe, expect, it } from "vitest";
import { INITIAL_PLANT_PROGRESS } from "../types/constants";
import type { GoalItem, PlantProgress, PortfolioItem } from "../types/types";
import { endOpenGoal, goalIdOf, openGoalOf, progressOf, withProgress } from "./goal-progress";

const P = "0b5e4e8c-5f3a-4c7e-9a51-6f0f2d1e8a11";
const NOW = "2026-11-30T03:00:00.000Z";
const at = (day: string) => `2026-${day}T00:00:00.000Z`;

function portfolio(goals: GoalItem[] = []): PortfolioItem {
  return {
    id: P,
    name: "안정형",
    color: "#000",
    allocations: [],
    accountIds: [],
    driftMode: "relative",
    driftThresholdPercent: 5,
    goals,
    driftSince: null,
    createdAt: NOW,
    updatedAt: NOW,
  };
}

function goal(partial: Partial<GoalItem> = {}): GoalItem {
  return {
    id: goalIdOf(P, 1),
    seq: 1,
    stages: [
      { amount: 100, reachedAt: at("02-01") },
      { amount: 200, reachedAt: null },
      { amount: 300, reachedAt: null },
      { amount: 400, reachedAt: null },
      { amount: 500, reachedAt: null },
    ],
    startValue: 50,
    startedAt: at("01-01"),
    endedAt: null,
    plantKind: "fern",
    increaseUnit: null,
    increaseValue: null,
    wishes: [{ id: "w1", text: "제주", writtenAt: at("01-01"), doneAt: null }],
    ...partial,
  };
}

const sequence = (ids: string[]) => {
  let i = 0;
  return () => ids[i++] ?? "extra";
};

describe("progressOf", () => {
  it("is an empty pot when there is no goal, ready to plant the next one", () => {
    const done = goal({ endedAt: at("06-01") });
    expect(progressOf(portfolio([done]))).toEqual({ ...INITIAL_PLANT_PROGRESS, season: 2 });
  });

  it("reads the goal in progress as plant progress", () => {
    expect(progressOf(portfolio([goal()]))).toEqual({
      ...INITIAL_PLANT_PROGRESS,
      goalAmount: 200,
      growthStage: 1,
      goalHistory: [{ amount: 100, reachedAt: at("02-01") }],
      season: 1,
      plantKind: "fern",
      wish: "제주",
      wishHistory: [{ wish: "제주", at: at("01-01") }],
      fruitGoal: null,
      stageGoals: [100, 200, 300, 400, 500],
      stageBase: 50,
    });
  });

  it("reads the fourth (last) stage reached as the goal reached, in flowers", () => {
    const stages = [1, 2, 3, 4].map((amount, i) => ({ amount, reachedAt: at(`0${i + 1}-01`) }));
    const progress = progressOf(portfolio([goal({ stages })]));
    expect(progress).toMatchObject({
      growthStage: 4,
      goalAmount: null,
      fruitGoal: { amount: 4, reachedAt: at("04-01") },
    });
    expect(progress.goalHistory).toEqual(stages);
  });
});

describe("withProgress", () => {
  it("keeps a reached goal as four reached stages", () => {
    const stages = [1, 2, 3, 4].map((amount, i) => ({ amount, reachedAt: at(`0${i + 1}-01`) }));
    const p = portfolio([goal({ stages })]);
    expect(withProgress(p, progressOf(p), NOW).goals[0]?.stages).toEqual(stages);
  });

  it("records a stage reached on the goal in progress", () => {
    const p = portfolio([goal()]);
    const grown: PlantProgress = {
      ...progressOf(p),
      growthStage: 2,
      goalHistory: [
        { amount: 100, reachedAt: at("02-01") },
        { amount: 200, reachedAt: at("03-01") },
      ],
      goalAmount: 300,
    };
    expect(withProgress(p, grown, NOW).goals[0]?.stages[1]).toEqual({
      amount: 200,
      reachedAt: at("03-01"),
    });
  });

  it("plants a new goal with its start, kind and first wish", () => {
    const p = portfolio();
    const planted: PlantProgress = {
      ...progressOf(p),
      plantKind: "tree",
      wish: "여행",
      wishHistory: [{ wish: "여행", at: NOW }],
      stageGoals: [10, 20, 30, 40],
      goalAmount: 10,
      stageBase: 5,
    };
    const [g] = withProgress(p, planted, NOW, sequence(["w-new"])).goals;
    expect(g).toEqual({
      id: goalIdOf(P, 1),
      seq: 1,
      stages: [10, 20, 30, 40].map((amount) => ({ amount, reachedAt: null })),
      startValue: 5,
      startedAt: NOW,
      endedAt: null,
      plantKind: "tree",
      increaseUnit: null,
      increaseValue: null,
      wishes: [{ id: "w-new", text: "여행", writtenAt: NOW, doneAt: null }],
    });
  });

  it("adds a wish row when the wish changes, keeping the earlier one", () => {
    const p = portfolio([goal()]);
    const changed: PlantProgress = {
      ...progressOf(p),
      wish: "부모님과 제주",
      wishHistory: [
        { wish: "제주", at: at("01-01") },
        { wish: "부모님과 제주", at: NOW },
      ],
    };
    const wishes = withProgress(p, changed, NOW, sequence(["w2"])).goals[0]?.wishes;
    expect(wishes?.map((w) => [w.id, w.text])).toEqual([
      ["w1", "제주"],
      ["w2", "부모님과 제주"],
    ]);
  });

  it("removes the goal of a seed when its goal is cleared (back to an empty pot)", () => {
    const seed = goal({ stages: [{ amount: 100, reachedAt: null }] });
    const p = portfolio([seed]);
    expect(withProgress(p, { ...INITIAL_PLANT_PROGRESS, season: 1 }, NOW).goals).toEqual([]);
  });

  it("does not write the drift day — the drift lines in the records decide it", () => {
    const p = portfolio([goal()]);
    expect(withProgress(p, { ...progressOf(p), driftSince: at("11-01") }, NOW).driftSince).toBe(
      p.driftSince
    );
  });
});

describe("endOpenGoal", () => {
  it("ends the goal in progress (harvest)", () => {
    const p = endOpenGoal(portfolio([goal()]), NOW);
    expect(p.goals[0]?.endedAt).toBe(NOW);
    expect(openGoalOf(p)).toBeNull();
  });
});
