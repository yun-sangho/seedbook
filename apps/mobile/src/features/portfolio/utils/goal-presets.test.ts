import { INITIAL_PLANT_PROGRESS } from "@mobile/features/portfolio/types/constants";
import { describe, expect, it } from "vitest";
import { amountPresetSteps, goalPresetBase, goalPresets } from "./goal-presets";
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

describe("goalPresets", () => {
  it("lists +5% · +10% · +20% · +50% and three amounts, rounded up to 만원", () => {
    expect(goalPresets(12_345_678).map((p) => [p.key, p.amount])).toEqual([
      ["percent-5", 12_970_000],
      ["percent-10", 13_590_000],
      ["percent-20", 14_820_000],
      ["percent-50", 18_520_000],
      ["amount-1000000", 13_350_000],
      ["amount-5000000", 17_350_000],
      ["amount-10000000", 22_350_000],
    ]);
  });

  it("does not round an exact 만원 amount up (no float error)", () => {
    expect(goalPresets(1_000_000).find((p) => p.key === "percent-10")?.amount).toBe(1_100_000);
  });

  it("leaves out percent presets when there is no value", () => {
    expect(goalPresets(0).map((p) => p.key)).toEqual([
      "amount-1000000",
      "amount-5000000",
      "amount-10000000",
    ]);
  });
});

describe("goal presets and the goal rule", () => {
  it.each([
    0, 1, 9_999, 10_000, 999_999, 1_000_000, 1_234_567.6, 9_740_000, 12_345_678, 99_999_999,
    100_000_000, 123_456_789_012,
  ])("every preset for a value of %s is above it", (value) => {
    const valuation = { value, pricesComplete: true };
    const base = goalPresetBase(valuation);
    expect(base).not.toBeNull();
    for (const preset of goalPresets(base ?? 0)) {
      expect(nextGoalError(INITIAL_PLANT_PROGRESS, preset.amount, valuation)).toBeNull();
    }
  });
});
