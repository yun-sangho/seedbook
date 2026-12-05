import type { GoalIncreaseValue } from "@mobile/features/portfolio/utils/goal-presets";
import type { PortfolioPlantView } from "@mobile/features/portfolio/utils/portfolio-plant-view";
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

// 3D 캔버스는 jsdom 에서 그리지 않는다 (WebGL 없음).
vi.mock("@mobile/features/garden/components/garden-canvas", () => ({
  GardenCanvas: () => <div data-testid="plant-3d" />,
}));

import { PortfolioGoalTab } from "./portfolio-goal-tab";

function plant(partial: Partial<PortfolioPlantView> = {}): PortfolioPlantView {
  return {
    portfolioId: "p",
    name: "안정형",
    color: "#111",
    kind: "tree",
    season: 1,
    wish: "",
    wishHistory: [],
    value: 8_000_000,
    pricesComplete: true,
    stage: 1,
    goalState: "set",
    goalAmount: 10_000_000,
    finalGoalAmount: 10_000_000,
    goalPercent: 80,
    remainingToNextStage: 2_000_000,
    drifting: false,
    driftDays: 0,
    wilt: 0,
    rain: 0,
    ripe: false,
    empty: false,
    changed: false,
    rebalancing: "ok",
    ...partial,
  };
}

function renderTab({
  plantView = plant(),
  increase = null,
  onPlantAction = vi.fn(),
  hasPastGoals = false,
  onOpenPastGoals = vi.fn(),
  onStopGoal = vi.fn(),
}: {
  plantView?: PortfolioPlantView;
  increase?: GoalIncreaseValue | null;
  onPlantAction?: () => void;
  hasPastGoals?: boolean;
  onOpenPastGoals?: () => void;
  onStopGoal?: () => void;
} = {}) {
  return render(
    <PortfolioGoalTab
      plant={plantView}
      increase={increase}
      onPlantAction={onPlantAction}
      hasPastGoals={hasPastGoals}
      onOpenPastGoals={onOpenPastGoals}
      onStopGoal={onStopGoal}
    />
  );
}

/** 그 제목 행의 글자 전체 (제목 + 옆 값). */
const rowText = (title: string) => screen.getByText(title).closest("li")?.textContent;

describe("PortfolioGoalTab", () => {
  it("stops the goal in progress only after confirming", () => {
    const onStopGoal = vi.fn();
    renderTab({ onStopGoal });

    fireEvent.click(screen.getByRole("button", { name: "목표 중지" }));
    expect(screen.getByText("목표를 중지할까요?")).toBeTruthy();
    expect(onStopGoal).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole("button", { name: "중지하기" }));
    expect(onStopGoal).toHaveBeenCalledTimes(1);
  });

  it("keeps the goal when the stop is cancelled", () => {
    const onStopGoal = vi.fn();
    renderTab({ onStopGoal });

    fireEvent.click(screen.getByRole("button", { name: "목표 중지" }));
    fireEvent.click(screen.getByRole("button", { name: "취소" }));

    expect(onStopGoal).not.toHaveBeenCalled();
  });

  it("does not offer to stop an achieved goal or an empty pot", () => {
    const { unmount } = renderTab({
      plantView: plant({ stage: 4, goalState: "ripe", ripe: true, finalGoalAmount: null }),
    });
    expect(screen.queryByRole("button", { name: "목표 중지" })).toBeNull();
    unmount();

    renderTab({
      plantView: plant({ stage: 0, goalState: "needs-goal", empty: true, finalGoalAmount: null }),
    });
    expect(screen.queryByRole("button", { name: "목표 중지" })).toBeNull();
  });

  it("shows the stage name and fills the bar toward the goal", () => {
    renderTab();
    expect(screen.getByText("새싹")).toBeTruthy();
    expect(screen.getByRole("progressbar").getAttribute("aria-valuenow")).toBe("80");
  });

  it("shows the goal as the percent it was set with", () => {
    renderTab({ increase: { mode: "percent", value: 10 } });
    expect(screen.getByText("+10% 더 모으기")).toBeTruthy();
    expect(screen.queryByText("새싹")).toBeNull();
  });

  it("shows the goal as the amount it was set with", () => {
    renderTab({ increase: { mode: "amount", value: 100 } });
    expect(screen.getByText("+100만원 더 모으기")).toBeTruthy();
  });

  it("uses the fern stage names", () => {
    renderTab({ plantView: plant({ kind: "fern", stage: 2 }) });
    expect(screen.getByText("어린 잎")).toBeTruthy();
  });

  it("names wilting and rain once", () => {
    const { container } = renderTab({ plantView: plant({ wilt: 0.7, rain: 0.2 }) });
    expect(screen.getByText("시들해요 · 비가 와요")).toBeTruthy();
    expect(container.textContent?.match(/비가 와요/g)).toHaveLength(1);
  });

  it("opens the goal amount to change it", () => {
    const onPlantAction = vi.fn();
    renderTab({ plantView: plant({ finalGoalAmount: 100_000_000 }), onPlantAction });
    expect(rowText("목표 금액")).toBe("목표 금액1억원");
    fireEvent.click(screen.getByRole("button", { name: /목표 금액/ }));
    expect(onPlantAction).toHaveBeenCalledWith("goal");
  });

  it("says what is left to the next stage right under the bar", () => {
    renderTab({
      plantView: plant({
        goalAmount: 55_000_000,
        finalGoalAmount: 100_000_000,
        remainingToNextStage: 7_200_000,
      }),
    });
    const caption = screen.getByText("다음 단계 5,500만원까지 720만원 남았어요");
    // 막대와 같은 묶음 — 목록 행이 아니다.
    expect(caption.closest("li")).toBeNull();
    expect(caption.parentElement?.querySelector("[role=progressbar]")).toBeTruthy();
  });

  it("says what is left to the goal when the next stage is the last one", () => {
    renderTab();
    expect(screen.getByText("목표까지 200만원 남았어요")).toBeTruthy();
  });

  it("says the amount is reached when only the weights hold the plant back", () => {
    renderTab({
      plantView: plant({ goalState: "blocked-by-drift", drifting: true, remainingToNextStage: 0 }),
    });
    expect(screen.getByText("비중을 맞추면 자라요")).toBeTruthy();
    expect(screen.queryByText(/남았어요/)).toBeNull();
  });

  it("offers to set the next goal after one is reached", () => {
    const onPlantAction = vi.fn();
    renderTab({
      plantView: plant({
        goalState: "needs-goal",
        goalAmount: null,
        finalGoalAmount: null,
        remainingToNextStage: null,
      }),
      onPlantAction,
    });
    expect(screen.getByText("목표 달성!")).toBeTruthy();
    expect(screen.queryByText("목표 금액")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "목표 정하기" }));
    expect(onPlantAction).toHaveBeenCalledWith("goal");
  });

  it("asks for the fruit goal once in flower", () => {
    const onPlantAction = vi.fn();
    renderTab({
      plantView: plant({ stage: 4, goalState: "needs-fruit-goal", goalAmount: null }),
      onPlantAction,
    });
    fireEvent.click(screen.getByRole("button", { name: "다음 목표 정하기" }));
    expect(onPlantAction).toHaveBeenCalledWith("goal");
  });

  it("shows only the ripe fruit and the harvest button once ripe", () => {
    const onPlantAction = vi.fn();
    renderTab({
      plantView: plant({
        stage: 4,
        goalState: "ripe",
        goalAmount: null,
        finalGoalAmount: null,
        remainingToNextStage: null,
        ripe: true,
        wish: "여행",
      }),
      onPlantAction,
    });
    expect(screen.getByText("목표를 달성했어요")).toBeTruthy();
    expect(screen.queryByRole("progressbar")).toBeNull();
    expect(screen.queryByText("이루면 하고 싶은 일")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "다음 목표 정하기" }));
    expect(onPlantAction).toHaveBeenCalledWith("harvest");
  });

  it("invites the wish once the goal is achieved", () => {
    renderTab({
      plantView: plant({
        stage: 4,
        goalState: "ripe",
        goalAmount: null,
        finalGoalAmount: null,
        remainingToNextStage: null,
        ripe: true,
        wish: "제주 여행",
      }),
    });

    expect(screen.getByText('이제 "제주 여행" 해 보세요')).toBeTruthy();
  });

  it("says nothing more about a wish when an achieved goal had none", () => {
    renderTab({
      plantView: plant({
        stage: 4,
        goalState: "ripe",
        goalAmount: null,
        finalGoalAmount: null,
        remainingToNextStage: null,
        ripe: true,
        wish: "",
      }),
    });

    expect(screen.queryByText(/해 보세요/)).toBeNull();
  });

  it("asks to set a goal for a seed that has no goal yet, in one line without a wish row", () => {
    const onPlantAction = vi.fn();
    renderTab({
      plantView: plant({
        stage: 0,
        goalState: "needs-goal",
        goalAmount: null,
        finalGoalAmount: null,
        remainingToNextStage: null,
        empty: true,
      }),
      onPlantAction,
    });
    expect(screen.getByText("아직 설정된 목표가 없어요")).toBeTruthy();
    expect(screen.queryByText("목표를 더하면 씨앗을 심어요")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "목표 정하기" }));
    expect(onPlantAction).toHaveBeenCalledWith("season");
    expect(screen.queryByText("이루면 하고 싶은 일")).toBeNull();
  });

  it("opens the wish to change it", () => {
    const onPlantAction = vi.fn();
    renderTab({ plantView: plant({ wish: "제주 여행" }), onPlantAction });
    fireEvent.click(screen.getByRole("button", { name: /이루면 하고 싶은 일/ }));
    expect(screen.getByText("제주 여행")).toBeTruthy();
    expect(onPlantAction).toHaveBeenCalledWith("wish");
  });

  it("invites a wish on a plant without one", () => {
    renderTab();
    expect(screen.getByText("아직 적지 않았어요")).toBeTruthy();
  });

  it("leaves the 3D plant to the header — no second plant in the tab", () => {
    renderTab();
    expect(screen.queryByTestId("plant-3d")).toBeNull();
  });

  it("needs no 지금 목표 heading — the tab itself is the goal in progress", () => {
    renderTab();
    expect(screen.queryByText("지금 목표")).toBeNull();
  });

  it("hides the past goals row when no goal has been harvested yet", () => {
    renderTab({ hasPastGoals: false });
    expect(screen.queryByRole("button", { name: /지난 목표 보기/ })).toBeNull();
  });

  it("opens the past goals page from the row below the goal", () => {
    const onOpenPastGoals = vi.fn();
    renderTab({ hasPastGoals: true, onOpenPastGoals });
    fireEvent.click(screen.getByRole("button", { name: /지난 목표 보기/ }));
    expect(onOpenPastGoals).toHaveBeenCalledOnce();
  });

  it("keeps the past goals row on a ripe plant and an empty pot", () => {
    const ripe = plant({ goalState: "ripe", ripe: true, stage: 4 });
    const { unmount } = renderTab({ plantView: ripe, hasPastGoals: true });
    expect(screen.getByRole("button", { name: /지난 목표 보기/ })).toBeTruthy();
    unmount();
    const empty = plant({ stage: 0, goalState: "needs-goal", empty: true, finalGoalAmount: null });
    renderTab({ plantView: empty, hasPastGoals: true });
    expect(screen.getByRole("button", { name: /지난 목표 보기/ })).toBeTruthy();
  });
});
