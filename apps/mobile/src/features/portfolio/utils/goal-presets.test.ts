import { INITIAL_PLANT_PROGRESS } from "@mobile/features/portfolio/types/constants";
import { describe, expect, it } from "vitest";
import {
  amountPresetSteps,
  GOAL_PERCENT_PRESETS,
  goalFromIncrease,
  goalPresetBase,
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

describe("amountPresetSteps", () => {
  it("is +100만 · +500만 · +1,000만 for a value in the 천만 range", () => {
    expect(amountPresetSteps(34_000_000)).toEqual([1_000_000, 5_000_000, 10_000_000]);
  });

  it("scales up for a value in the 억 range", () => {
    expect(amountPresetSteps(120_000_000)).toEqual([10_000_000, 50_000_000, 100_000_000]);
  });

  it("scales down for a value in the 백만 range", () => {
    expect(amountPresetSteps(3_200_000)).toEqual([100_000, 500_000, 1_000_000]);
  });

  it("is exact at a power of ten", () => {
    expect(amountPresetSteps(10_000_000)).toEqual([1_000_000, 5_000_000, 10_000_000]);
  });

  it("never goes below 1만 steps", () => {
    expect(amountPresetSteps(50_000)).toEqual([10_000, 50_000, 100_000]);
  });

  it("uses the 천만 range steps when there is no value", () => {
    expect(amountPresetSteps(0)).toEqual([1_000_000, 5_000_000, 10_000_000]);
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
    0, 1, 9_999, 10_000, 999_999, 1_000_000, 1_234_567.6, 9_740_000, 12_345_678, 99_999_999,
    100_000_000, 123_456_789_012,
  ])("every preset increase for a value of %s is above it", (value) => {
    const valuation = { value, pricesComplete: true };
    const base = goalPresetBase(valuation) ?? 0;
    const goals = [
      ...(base > 0 ? GOAL_PERCENT_PRESETS.map((p) => goalFromIncrease(base, "percent", p)) : []),
      ...amountPresetSteps(base).map((step) => goalFromIncrease(base, "amount", step / 10_000)),
    ];
    for (const goal of goals) {
      expect(nextGoalError(INITIAL_PLANT_PROGRESS, goal ?? 0, valuation)).toBeNull();
    }
  });
});
