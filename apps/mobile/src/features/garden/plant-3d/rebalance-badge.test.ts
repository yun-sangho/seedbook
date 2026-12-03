// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest";
import { rebalanceBadgeColor } from "./rebalance-badge";

afterEach(() => {
  document.documentElement.style.removeProperty("--seed-color-fg-warning");
});

describe("rebalanceBadgeColor", () => {
  it("uses the SEED warning color of the current theme", () => {
    document.documentElement.style.setProperty("--seed-color-fg-warning", "#a15c00");
    expect(rebalanceBadgeColor()).toBe("#a15c00");
  });

  it("still draws something when the theme variable is missing", () => {
    expect(rebalanceBadgeColor()).not.toBe("");
  });
});
