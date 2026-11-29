import type { AchievedGoal } from "@mobile/features/portfolio/utils/achieved-goals";
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { type CurrentGoal, PortfolioGoalsTab } from "./portfolio-goals-tab";

function goal(partial: Partial<AchievedGoal> = {}): AchievedGoal {
  return {
    key: "g1",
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
  it("puts the goal in progress first, then the achieved goals", () => {
    render(<PortfolioGoalsTab current={current} achieved={[goal()]} pot="terracotta" />);
    expect(rows().map((row) => row.textContent)).toEqual([
      "진행 중이루면 하고 싶은 일: 제주 여행1,050만원",
      "어린 잎2026.11.20이루면 하고 싶었던 일: 가족 여행926만원",
    ]);
  });

  it("shows each goal with the plant it grew into", () => {
    render(<PortfolioGoalsTab current={null} achieved={[goal()]} pot="terracotta" />);
    expect(rows()[0]?.querySelector("svg")).toBeTruthy();
  });

  it("leaves out the wish when none was written", () => {
    render(<PortfolioGoalsTab current={null} achieved={[goal({ wish: "" })]} pot="terracotta" />);
    expect(screen.queryByText(/하고 싶었던 일/)).toBeNull();
  });

  it("says no goal has been set or achieved yet", () => {
    render(<PortfolioGoalsTab current={null} achieved={[]} pot="terracotta" />);
    expect(screen.getByText("아직 정한 목표가 없어요")).toBeTruthy();
  });
});
