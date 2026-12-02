import { describe, expect, it } from "vitest";
import { INITIAL_PLANT_PROGRESS } from "./constants";
import { planStageGoals, setSeasonGoal } from "./plant-stage-goals";
import type { PlantProgress } from "./types";

function progress(partial: Partial<PlantProgress> = {}): PlantProgress {
  return { ...INITIAL_PLANT_PROGRESS, ...partial };
}

const reached = (amount: number) => ({ amount, reachedAt: "2026-11-01T00:00:00.000Z" });

describe("planStageGoals", () => {
  it("spreads the steps from today's amount to the goal, small first and larger later", () => {
    expect(planStageGoals(progress(), 2_000_000, 1_000_000)).toEqual([
      1_100_000, 1_250_000, 1_450_000, 1_700_000, 2_000_000,
    ]);
  });

  it("keeps the goals already reached and spreads only the rest", () => {
    const grown = progress({
      growthStage: 2,
      goalHistory: [reached(1_100_000), reached(1_250_000)],
    });

    const goals = planStageGoals(grown, 2_000_000, 1_300_000);

    expect(goals.slice(0, 2)).toEqual([1_100_000, 1_250_000]);
    expect(goals.at(-1)).toBe(2_000_000);
    expect(goals).toHaveLength(5);
    const steps = goals.slice(2).map((g, i, all) => g - (all[i - 1] ?? 1_300_000));
    expect(steps).toEqual([...steps].sort((a, b) => a - b));
  });

  it("puts every step at the goal when the goal is below today's amount", () => {
    expect(planStageGoals(progress(), 900_000, 1_000_000)).toEqual([
      900_000, 900_000, 900_000, 900_000, 900_000,
    ]);
  });

  it("rounds the steps up to 10,000 won", () => {
    const goals = planStageGoals(progress(), 1_234_567, 1_000_000);

    expect(goals.slice(0, 4).every((g) => g % 10_000 === 0)).toBe(true);
    expect(goals.at(-1)).toBe(1_234_567);
  });

  it("never lets a step pass the final goal", () => {
    const goals = planStageGoals(progress(), 15_000, 10_000);

    expect(goals.every((g, i) => g <= 15_000 && g >= (goals[i - 1] ?? 0))).toBe(true);
  });
});

describe("setSeasonGoal", () => {
  it("sets the final goal and heads for the first stage", () => {
    const next = setSeasonGoal(progress(), 2_000_000, 1_000_000);

    expect(next.stageGoals).toEqual([1_100_000, 1_250_000, 1_450_000, 1_700_000, 2_000_000]);
    expect(next.goalAmount).toBe(1_100_000);
  });

  it("remembers the amount the stages start from", () => {
    expect(setSeasonGoal(progress(), 2_000_000, 1_000_000).stageBase).toBe(1_000_000);
  });

  it("clears the goals", () => {
    const next = setSeasonGoal(
      progress({ goalAmount: 5, stageGoals: [1, 2, 3, 4, 5], stageBase: 0 }),
      null,
      0
    );

    expect(next).toMatchObject({ goalAmount: null, stageGoals: [], stageBase: null });
  });
});
