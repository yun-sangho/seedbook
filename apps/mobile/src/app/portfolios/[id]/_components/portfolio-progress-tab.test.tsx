import type { PortfolioPlantView } from "@mobile/features/portfolio/utils/portfolio-plant-view";
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

// 3D 캔버스는 jsdom 에서 그리지 않는다 (WebGL 없음).
vi.mock("@mobile/features/garden/components/garden-canvas", () => ({
  GardenCanvas: () => <div data-testid="plant-3d" />,
}));

import { PortfolioProgressTab } from "./portfolio-progress-tab";

function plant(partial: Partial<PortfolioPlantView> = {}): PortfolioPlantView {
  return {
    portfolioId: "p",
    name: "안정형",
    color: "#111",
    kind: "tree",
    season: 1,
    plantName: "",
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
  onPlantAction = vi.fn(),
}: {
  plantView?: PortfolioPlantView;
  onPlantAction?: () => void;
} = {}) {
  return render(<PortfolioProgressTab plant={plantView} onPlantAction={onPlantAction} />);
}

/** 그 제목 행의 글자 전체 (제목 + 옆 값). */
const rowText = (title: string) => screen.getByText(title).closest("li")?.textContent;

describe("PortfolioProgressTab", () => {
  it("shows the stage name and fills the bar toward the goal", () => {
    renderTab();
    expect(screen.getByText("새싹")).toBeTruthy();
    expect(screen.getByRole("progressbar").getAttribute("aria-valuenow")).toBe("80");
  });

  it("uses the fern stage names", () => {
    renderTab({ plantView: plant({ kind: "fern", stage: 2 }) });
    expect(screen.getByText("어린 잎")).toBeTruthy();
  });

  it("names only the stage, not a plant name given earlier", () => {
    renderTab({ plantView: plant({ plantName: "균형나무" }) });
    expect(screen.getByText("새싹")).toBeTruthy();
    expect(screen.queryByText(/균형나무/)).toBeNull();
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
    fireEvent.click(screen.getByRole("button", { name: "열매 목표 정하기" }));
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
    expect(screen.getByText("열매가 열렸어요")).toBeTruthy();
    expect(screen.queryByRole("progressbar")).toBeNull();
    expect(screen.queryByText("이루면 하고 싶은 일")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "수확하기" }));
    expect(onPlantAction).toHaveBeenCalledWith("harvest");
  });

  it("asks to plant a seed that has no goal yet, without a wish row", () => {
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
    expect(screen.getByText("빈 화분")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "씨앗 심기" }));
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

  it("shows the plant in 3D", () => {
    renderTab();
    expect(screen.getByTestId("plant-3d")).toBeTruthy();
  });

  it("always shows the goal in progress under 지금 목표", () => {
    renderTab();
    expect(screen.getByRole("region", { name: "지금 목표" })).toBeTruthy();
  });
});
