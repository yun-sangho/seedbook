import type { AchievedGoal } from "@mobile/features/portfolio/utils/achieved-goals";
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { AchievedGoalList } from "./portfolio-goals-mobile";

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

describe("AchievedGoalList", () => {
  it("shows each goal with the plant it grew into, the day, the amount and the wish", () => {
    render(<AchievedGoalList goals={[goal()]} pot="terracotta" />);
    const row = screen.getByRole("listitem");
    expect(row.querySelector("svg")).toBeTruthy();
    expect(row.textContent).toContain("어린 잎");
    expect(row.textContent).toContain("2026.11.20");
    expect(row.textContent).toContain("926만원");
    expect(row.textContent).toContain("이루면 하고 싶었던 일: 가족 여행");
  });

  it("leaves out the wish when none was written", () => {
    render(<AchievedGoalList goals={[goal({ wish: "" })]} pot="terracotta" />);
    expect(screen.queryByText(/하고 싶었던 일/)).toBeNull();
  });

  it("says no goal has been achieved yet", () => {
    render(<AchievedGoalList goals={[]} pot="terracotta" />);
    expect(screen.getByText("아직 이룬 목표가 없어요")).toBeTruthy();
  });
});
