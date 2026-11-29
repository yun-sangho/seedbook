import type { SeasonGoal } from "@mobile/features/portfolio/utils/goal-seasons";
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { PortfolioGoalsTab } from "./portfolio-goals-tab";

function goal(partial: Partial<SeasonGoal> = {}): SeasonGoal {
  return {
    key: "current",
    amount: 15_660_000,
    status: "in-progress",
    startDay: "2026.09.01",
    endDay: null,
    steps: [],
    stage: "sapling",
    kind: "tree",
    ripe: false,
    wish: "제주 여행",
    ...partial,
  };
}

const harvested = goal({
  key: "h1",
  amount: 8_000_000,
  status: "harvested",
  startDay: "2026.01.01",
  endDay: "2026.06.03",
});

describe("PortfolioGoalsTab", () => {
  it("shows one row per goal: the amount first, then its period", () => {
    render(<PortfolioGoalsTab goals={[goal(), harvested]} onOpenGoal={vi.fn()} />);
    expect(screen.getAllByRole("listitem").map((row) => row.textContent)).toEqual([
      "1,566만원2026.09.01 ~ 진행 중",
      "800만원2026.01.01 ~ 2026.06.03",
    ]);
  });

  it("keeps the wish and the progress for the goal's own page", () => {
    render(<PortfolioGoalsTab goals={[goal()]} onOpenGoal={vi.fn()} />);
    expect(screen.queryByText(/제주 여행/)).toBeNull();
  });

  it("opens a goal's page, the one in progress included", () => {
    const onOpenGoal = vi.fn();
    render(<PortfolioGoalsTab goals={[goal(), harvested]} onOpenGoal={onOpenGoal} />);
    fireEvent.click(screen.getByRole("button", { name: /1,566만원/ }));
    fireEvent.click(screen.getByRole("button", { name: /800만원/ }));
    expect(onOpenGoal.mock.calls).toEqual([["current"], ["h1"]]);
  });

  it("says no goal has been set yet", () => {
    render(<PortfolioGoalsTab goals={[]} onOpenGoal={vi.fn()} />);
    expect(screen.getByText("아직 정한 목표가 없어요")).toBeTruthy();
  });
});
