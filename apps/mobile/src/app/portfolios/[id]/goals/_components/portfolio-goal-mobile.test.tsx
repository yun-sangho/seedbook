import type { AchievedGoal } from "@mobile/features/portfolio/utils/achieved-goals";
import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { AchievedGoalDetail } from "./portfolio-goal-mobile";

// 3D 캔버스는 jsdom 에서 그리지 않는다 (WebGL 없음).
vi.mock("@mobile/features/garden/components/garden-canvas", () => ({
  GardenCanvas: () => <div data-testid="plant-3d" />,
}));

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

const rowText = (title: string) => screen.getByText(title).closest("li")?.textContent;

describe("AchievedGoalDetail", () => {
  it("shows the plant it grew into in 3D", () => {
    render(<AchievedGoalDetail goal={goal()} portfolioId="p" />);
    expect(screen.getByTestId("plant-3d")).toBeTruthy();
    expect(screen.getByText("어린 잎")).toBeTruthy();
  });

  it("shows the day, the amount and the wish written then", () => {
    render(<AchievedGoalDetail goal={goal()} portfolioId="p" />);
    expect(rowText("이룬 날")).toBe("이룬 날2026.11.20");
    expect(rowText("목표 금액")).toBe("목표 금액926만원");
    expect(rowText("이루면 하고 싶었던 일")).toBe("이루면 하고 싶었던 일가족 여행");
  });

  it("says when no wish was written", () => {
    render(<AchievedGoalDetail goal={goal({ wish: "" })} portfolioId="p" />);
    expect(rowText("이루면 하고 싶었던 일")).toBe("이루면 하고 싶었던 일적지 않았어요");
  });
});
