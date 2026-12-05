import type { SeasonGoal } from "@mobile/features/portfolio/utils/goal-seasons";
import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { GoalDetail } from "./portfolio-goal-mobile";

// 3D 캔버스는 jsdom 에서 그리지 않는다 (WebGL 없음).
vi.mock("@mobile/features/garden/components/garden-canvas", () => ({
  GardenCanvas: () => <div data-testid="plant-3d" />,
}));

function goal(partial: Partial<SeasonGoal> = {}): SeasonGoal {
  return {
    key: "h1",
    amount: 8_000_000,
    status: "harvested",
    startDay: "2026.01.01",
    endDay: "2026.06.03",
    steps: [
      { label: "새싹", amount: 3_000_000, day: "2026.02.01" },
      { label: "열매", amount: 8_000_000, day: "2026.06.01" },
    ],
    stage: "bloom",
    kind: "tree",
    ripe: true,
    wish: "비상금 모으기",
    ...partial,
  };
}

const rowText = (title: string) => screen.getByText(title).closest("li")?.textContent;

describe("GoalDetail", () => {
  it("shows the plant in 3D, the goal amount and its period", () => {
    const { container } = render(<GoalDetail goal={goal()} portfolioId="p" />);
    expect(screen.getByTestId("plant-3d")).toBeTruthy();
    const [amount, period] = container.querySelectorAll("p");
    expect(amount?.textContent).toBe("800만원");
    expect(period?.textContent).toBe("2026.01.01 ~ 2026.06.03");
  });

  it("shows the wish written for this goal", () => {
    render(<GoalDetail goal={goal()} portfolioId="p" />);
    expect(rowText("이루면 하고 싶었던 일")).toBe("이루면 하고 싶었던 일비상금 모으기");
  });

  it("lists the achievements newest first: each stage reached, its day and amount", () => {
    render(<GoalDetail goal={goal()} portfolioId="p" />);
    const records = screen.getByRole("region", { name: "달성 기록" });
    expect([...records.querySelectorAll("li")].map((row) => row.textContent)).toEqual([
      "열매2026.06.01800만원",
      "새싹2026.02.01300만원",
    ]);
  });

  it("shows the goal in progress the same way", () => {
    render(
      <GoalDetail
        goal={goal({ key: "current", status: "in-progress", endDay: null, wish: "", steps: [] })}
        portfolioId="p"
      />
    );
    expect(screen.getByText("2026.01.01 ~ 진행 중")).toBeTruthy();
    expect(rowText("이루면 하고 싶은 일")).toBe("이루면 하고 싶은 일적지 않았어요");
    expect(screen.getByText("아직 이룬 단계가 없어요")).toBeTruthy();
  });

  it("marks a stopped goal and talks about its wish in the past", () => {
    render(
      <GoalDetail
        goal={goal({ status: "stopped", ripe: false, stage: "sprout" })}
        portfolioId="p"
      />
    );
    expect(screen.getByText("중지함")).toBeTruthy();
    expect(rowText("이루면 하고 싶었던 일")).toBe("이루면 하고 싶었던 일비상금 모으기");
  });

  it("does not mark a harvested goal as stopped", () => {
    render(<GoalDetail goal={goal()} portfolioId="p" />);
    expect(screen.queryByText("중지함")).toBeNull();
  });
});
