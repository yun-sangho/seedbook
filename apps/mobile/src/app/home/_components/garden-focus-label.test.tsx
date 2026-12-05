import type { PortfolioPlantView } from "@mobile/features/portfolio/utils/portfolio-plant-view";
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { GardenFocusLabel } from "./garden-focus-label";

function plant(partial: Partial<PortfolioPlantView>): PortfolioPlantView {
  return {
    portfolioId: "p1",
    name: "안정형",
    color: "#111",
    kind: "tree",
    season: 1,
    wish: "",
    wishHistory: [],
    value: 0,
    pricesComplete: true,
    rebalancing: "unknown",
    stage: 1,
    goalState: "set",
    goalAmount: 1_000_000,
    finalGoalAmount: 1_000_000,
    goalPercent: 0,
    remainingToNextStage: 1_000_000,
    stageMarks: [],
    drifting: false,
    driftDays: 0,
    wilt: 0,
    rain: 0,
    ripe: false,
    empty: false,
    changed: false,
    ...partial,
  };
}

const noop = () => {};

describe("GardenFocusLabel", () => {
  it("names the portfolio of the focused plant", () => {
    render(<GardenFocusLabel plant={plant({ name: "공격형" })} portfolios={[]} onOpen={noop} />);

    expect(screen.getByText("공격형")).toBeTruthy();
  });

  it("names the goal in progress", () => {
    render(<GardenFocusLabel plant={plant({ goalPercent: 62.7 })} portfolios={[]} onOpen={noop} />);

    expect(screen.getByText("100만원 모으기")).toBeTruthy();
  });

  it("shows only the goal and portfolio names, not how far it has come", () => {
    render(<GardenFocusLabel plant={plant({ goalPercent: 62.7 })} portfolios={[]} onOpen={noop} />);

    expect(screen.getByRole("button").textContent).toBe("100만원 모으기안정형");
  });

  it("says there is no goal for an empty pot", () => {
    render(
      <GardenFocusLabel
        plant={plant({ empty: true, stage: 0, goalState: "needs-goal", goalPercent: null })}
        portfolios={[]}
        onOpen={noop}
      />
    );

    expect(screen.getByText("아직 설정된 목표가 없어요")).toBeTruthy();
  });

  it("calls an unnamed portfolio by the unnamed label", () => {
    render(<GardenFocusLabel plant={plant({ name: "" })} portfolios={[]} onOpen={noop} />);

    expect(screen.getByText("이름 없는 포트폴리오")).toBeTruthy();
  });

  it("opens the portfolio when pressed", () => {
    const onOpen = vi.fn();
    render(<GardenFocusLabel plant={plant({ name: "공격형" })} portfolios={[]} onOpen={onOpen} />);

    fireEvent.click(screen.getByRole("button", { name: "공격형 자세히 보기" }));

    expect(onOpen).toHaveBeenCalled();
  });
});
