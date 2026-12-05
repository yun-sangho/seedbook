import { INITIAL_PLANT_PROGRESS } from "@mobile/features/portfolio/types/constants";
import { describe, expect, it } from "vitest";
import { goalFromIncrease, goalPresetBase } from "./goal-presets";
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
