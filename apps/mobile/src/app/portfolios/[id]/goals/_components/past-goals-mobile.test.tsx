import type { SeasonGoal } from "@mobile/features/portfolio/utils/goal-seasons";
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { PastGoalList } from "./past-goals-mobile";

function goal(partial: Partial<SeasonGoal> = {}): SeasonGoal {
  return {
    key: "h1",
    amount: 8_000_000,
    status: "harvested",
    startDay: "2026.01.01",
    endDay: "2026.06.03",
    steps: [],
    stage: "bloom",
    kind: "tree",
    ripe: true,
    wish: "제주 여행",
    ...partial,
  };
}

const older = goal({
  key: "h0",
  amount: 5_000_000,
  startDay: "2025.06.01",
  endDay: "2025.12.20",
});

describe("PastGoalList", () => {
  it("shows one row per past goal: the amount first, then its period", () => {
    render(<PastGoalList goals={[goal(), older]} onOpenGoal={vi.fn()} />);
    expect(screen.getAllByRole("listitem").map((row) => row.textContent)).toEqual([
      "800만원2026.01.01 ~ 2026.06.03",
      "500만원2025.06.01 ~ 2025.12.20",
    ]);
  });

  it("keeps the wish for the goal's own page", () => {
    render(<PastGoalList goals={[goal()]} onOpenGoal={vi.fn()} />);
    expect(screen.queryByText(/제주 여행/)).toBeNull();
  });

  it("opens a goal's page", () => {
    const onOpenGoal = vi.fn();
    render(<PastGoalList goals={[goal(), older]} onOpenGoal={onOpenGoal} />);
    fireEvent.click(screen.getByRole("button", { name: /800만원/ }));
    fireEvent.click(screen.getByRole("button", { name: /500만원/ }));
    expect(onOpenGoal.mock.calls).toEqual([["h1"], ["h0"]]);
  });

  it("marks a stopped goal", () => {
    render(<PastGoalList goals={[goal({ status: "stopped" }), older]} onOpenGoal={vi.fn()} />);
    expect(screen.getAllByRole("listitem").map((row) => row.textContent)).toEqual([
      "800만원중지함2026.01.01 ~ 2026.06.03",
      "500만원2025.06.01 ~ 2025.12.20",
    ]);
  });

  it("says there is no past goal yet", () => {
    render(<PastGoalList goals={[]} onOpenGoal={vi.fn()} />);
    expect(screen.getByText("아직 지난 목표가 없어요")).toBeTruthy();
  });
});
