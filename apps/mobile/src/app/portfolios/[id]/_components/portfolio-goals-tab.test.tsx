import type { AchievedGoal } from "@mobile/features/portfolio/utils/achieved-goals";
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { type CurrentGoal, PortfolioGoalsTab } from "./portfolio-goals-tab";

function goal(partial: Partial<AchievedGoal> = {}): AchievedGoal {
  return {
    key: "now-1",
    amount: 9_260_000,
    day: "2026.11.20",
    label: "어린 잎",
    stage: "sapling",
    kind: "fern",
    ripe: false,
    wish: "가족 여행",
    ...partial,
  };
}

const current: CurrentGoal = {
  amount: 10_500_000,
  stage: "sapling",
  kind: "tree",
  ripe: false,
  wish: "제주 여행",
};

const rows = () => screen.getAllByRole("listitem");

describe("PortfolioGoalsTab", () => {
  it("lists the goal in progress first, then the achieved goals, one short line each", () => {
    render(<PortfolioGoalsTab current={current} achieved={[goal()]} onOpenGoal={vi.fn()} />);
    expect(rows().map((row) => row.textContent)).toEqual([
      "진행 중1,050만원",
      "어린 잎2026.11.20926만원",
    ]);
  });

  it("keeps the wish and the plant for the goal's own page", () => {
    render(<PortfolioGoalsTab current={current} achieved={[goal()]} onOpenGoal={vi.fn()} />);
    expect(screen.queryByText(/하고 싶/)).toBeNull();
  });

  it("opens an achieved goal's page", () => {
    const onOpenGoal = vi.fn();
    render(<PortfolioGoalsTab current={null} achieved={[goal()]} onOpenGoal={onOpenGoal} />);
    fireEvent.click(screen.getByRole("button", { name: /어린 잎/ }));
    expect(onOpenGoal).toHaveBeenCalledWith("now-1");
  });

  it("says no goal has been set or achieved yet", () => {
    render(<PortfolioGoalsTab current={null} achieved={[]} onOpenGoal={vi.fn()} />);
    expect(screen.getByText("아직 정한 목표가 없어요")).toBeTruthy();
  });
});
