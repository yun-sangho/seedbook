import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { GoalBar, goalBarState } from "./goal-bar";

const calm = { wilt: 0 };

describe("goalBarState", () => {
  it("fills to the goal progress while growing, without a caption", () => {
    expect(goalBarState({ stage: 1, goalState: "set", goalPercent: 42, ...calm })).toEqual({
      percent: 42,
      label: null,
      tone: "brand",
    });
  });

  it("shows nothing for a seed without a goal", () => {
    expect(
      goalBarState({ stage: 0, goalState: "needs-goal", goalPercent: null, ...calm })
    ).toMatchObject({ percent: null, label: null });
  });

  it("is full with a cheer right after a goal is reached", () => {
    expect(
      goalBarState({ stage: 2, goalState: "needs-goal", goalPercent: null, ...calm })
    ).toMatchObject({ percent: 100, label: "목표 달성!" });
  });

  it("is full and waits for the weights when the goal is reached while drifting", () => {
    expect(
      goalBarState({ stage: 2, goalState: "blocked-by-drift", goalPercent: 100, ...calm })
    ).toMatchObject({ percent: 100, label: "비중을 맞추면 자라요" });
  });

  it("is full once the goal is reached (gold flowers)", () => {
    expect(goalBarState({ stage: 4, goalState: "ripe", goalPercent: null, wilt: 1 })).toEqual({
      percent: 100,
      label: "목표를 달성했어요",
      tone: "brand",
    });
  });

  it("turns to a warning bar while wilting", () => {
    expect(goalBarState({ stage: 1, goalState: "set", goalPercent: 40, wilt: 0.35 }).tone).toBe(
      "warning"
    );
  });
});

describe("GoalBar", () => {
  it("exposes the progress to assistive tech", () => {
    render(
      <GoalBar stage={1} goalState="set" goalPercent={30} wilt={0} ariaLabel="안정형 목표 도달" />
    );
    expect(
      screen.getByRole("progressbar", { name: "안정형 목표 도달" }).getAttribute("aria-valuenow")
    ).toBe("30");
  });
});

describe("GoalBar stage marks", () => {
  it("marks where each next step starts on the bar", () => {
    render(
      <GoalBar
        stage={1}
        goalState="set"
        goalPercent={20}
        {...calm}
        marks={[15, 35, 65]}
        ariaLabel="목표 도달"
      />
    );

    const marks = screen.getAllByTestId("goal-bar-mark");
    expect(marks.map((mark) => mark.style.left)).toEqual(["15%", "35%", "65%"]);
  });

  it("has no marks without steps", () => {
    render(<GoalBar stage={1} goalState="set" goalPercent={20} {...calm} ariaLabel="목표 도달" />);

    expect(screen.queryAllByTestId("goal-bar-mark")).toHaveLength(0);
  });
});
