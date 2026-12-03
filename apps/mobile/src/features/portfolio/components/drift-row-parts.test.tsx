import type { RebalancingGapRow } from "@mobile/features/portfolio/utils/compute-rebalancing-gap";
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { DriftValue, PercentLine } from "./drift-row-parts";

function row(targetPercent: number, actualPercent: number): RebalancingGapRow {
  return {
    allocationId: "a",
    market: "KOSPI",
    ticker: "A",
    name: "A",
    targetPercent,
    actualPercent,
    gapPercent: targetPercent - actualPercent,
    targetValue: 0,
    actualValue: 0,
    gapValue: 0,
    action: "hold",
  };
}

const rule = { driftMode: "absolute" as const, driftThresholdPercent: 5 };

describe("PercentLine", () => {
  it("says 비중 for the set weight", () => {
    render(<PercentLine row={row(30, 36.2)} />);
    expect(screen.getByText("비중 30.0% · 지금 36.2%")).toBeTruthy();
  });
});

describe("DriftValue", () => {
  it("warns only when the drift is outside the rule", () => {
    render(<DriftValue row={row(30, 40)} rule={rule} />);
    expect(screen.getByText("+10.0%p").className).toContain("text-fg-warning");
  });

  it("stays neutral within the rule", () => {
    render(<DriftValue row={row(30, 31)} rule={rule} />);
    expect(screen.getByText("+1.0%p").className).not.toContain("text-fg-warning");
  });
});
