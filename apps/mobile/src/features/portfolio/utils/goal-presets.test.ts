import { INITIAL_PLANT_PROGRESS } from "@mobile/features/portfolio/types/constants";
import { describe, expect, it } from "vitest";
import {
  goalFromIncrease,
  goalIncreaseFields,
  goalPresetBase,
  storedGoalIncrease,
} from "./goal-presets";
import { nextGoalError } from "./plant-season";

describe("goalPresetBase", () => {
  it("is the current value", () => {
    expect(goalPresetBase({ value: 12_345_678, pricesComplete: true })).toBe(12_345_678);
  });

  it("waits for prices", () => {
    expect(goalPresetBase({ value: 1_000_000, pricesComplete: false })).toBeNull();
  });

  it("is 0 without linked accounts", () => {
    expect(goalPresetBase({ value: 0, pricesComplete: true })).toBe(0);
  });
});

describe("goalFromIncrease", () => {
  it("adds a percent to the current value, rounded up to 만원", () => {
    expect(goalFromIncrease(12_345_678, "percent", 10)).toBe(13_590_000);
    expect(goalFromIncrease(12_345_678, "percent", 2.5)).toBe(12_660_000);
  });

  it("does not round an exact 만원 amount up (no float error)", () => {
    expect(goalFromIncrease(1_000_000, "percent", 10)).toBe(1_100_000);
  });

  it("adds an amount in 만원 to the current value, rounded up to 만원", () => {
    expect(goalFromIncrease(12_345_678, "amount", 100)).toBe(13_350_000);
    expect(goalFromIncrease(0, "amount", 50)).toBe(500_000);
  });

  it("has no goal without something to add", () => {
    expect(goalFromIncrease(1_000_000, "amount", 0)).toBeNull();
    expect(goalFromIncrease(1_000_000, "percent", Number.NaN)).toBeNull();
  });
});

describe("goal increases and the goal rule", () => {
  it.each([
    1, 9_999, 10_000, 999_999, 1_000_000, 1_234_567.6, 9_740_000, 12_345_678, 99_999_999,
    100_000_000, 123_456_789_012,
  ])("a goal from any increase on a value of %s is above it", (value) => {
    const valuation = { value, pricesComplete: true };
    const base = goalPresetBase(valuation) ?? 0;
    const goals = [
      goalFromIncrease(base, "percent", 0.1),
      goalFromIncrease(base, "percent", 10),
      goalFromIncrease(base, "amount", 1),
      goalFromIncrease(base, "amount", 1_000),
    ];
    for (const goal of goals) {
      expect(nextGoalError(INITIAL_PLANT_PROGRESS, goal ?? 0, valuation)).toBeNull();
    }
  });
});

describe("storedGoalIncrease", () => {
  const goalOf = (
    finalGoal: number,
    fields: { increaseUnit: "percent" | "amount" | null; increaseValue: number | null }
  ) => ({
    startValue: 9_636_970,
    stages: [{ amount: finalGoal, reachedAt: null }],
    ...fields,
  });

  it("reads the percent the goal was set with", () => {
    const goal = goalOf(10_610_000, { increaseUnit: "percent", increaseValue: 10 });
    expect(storedGoalIncrease(goal)).toEqual({ mode: "percent", value: 10 });
  });

  it("reads the amount the goal was set with, in 만원", () => {
    const goal = goalOf(10_640_000, { increaseUnit: "amount", increaseValue: 1_000_000 });
    expect(storedGoalIncrease(goal)).toEqual({ mode: "amount", value: 100 });
  });

  it("does not know how a goal from before v10 was set", () => {
    const goal = goalOf(10_610_000, { increaseUnit: null, increaseValue: null });
    expect(storedGoalIncrease(goal)).toBeNull();
  });

  it("ignores an amount that is not whole 원", () => {
    const goal = goalOf(10_640_000, { increaseUnit: "amount", increaseValue: 1_000_000.5 });
    expect(storedGoalIncrease(goal)).toBeNull();
  });

  it("ignores a percent above the highest one a goal can be set with", () => {
    const goal = { ...goalOf(1_002_000_000, { increaseUnit: "percent", increaseValue: 10_000 }) };
    expect(storedGoalIncrease({ ...goal, startValue: 10_000_000 })).toBeNull();
  });

  it("ignores a stale value after an older app changed the goal amount", () => {
    const goal = goalOf(12_000_000, { increaseUnit: "percent", increaseValue: 10 });
    expect(storedGoalIncrease(goal)).toBeNull();
  });
});

describe("goalIncreaseFields", () => {
  it("keeps a percent as typed and an amount in 원", () => {
    expect(goalIncreaseFields({ mode: "percent", value: 12.5 })).toEqual({
      increaseUnit: "percent",
      increaseValue: 12.5,
    });
    expect(goalIncreaseFields({ mode: "amount", value: 150 })).toEqual({
      increaseUnit: "amount",
      increaseValue: 1_500_000,
    });
  });
});
