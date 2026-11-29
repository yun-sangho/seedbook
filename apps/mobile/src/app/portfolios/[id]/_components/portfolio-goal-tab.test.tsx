import type { PortfolioItem } from "@mobile/features/portfolio/types/types";
import type { PortfolioPlantView } from "@mobile/features/portfolio/utils/portfolio-plant-view";
import type { PortfolioDriftSummary } from "@mobile/features/portfolio/utils/summarize-portfolio-drift";
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { PortfolioGoalTab } from "./portfolio-goal-tab";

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

const rule = { driftMode: "absolute", driftThresholdPercent: 15 } as PortfolioItem;

function renderTab({
  plantView = plant(),
  summary = { breachedCount: 0, okCount: 1 },
  linkedCount = 1,
  onPlantAction = vi.fn(),
  onEditDrift = vi.fn(),
  onRebalance = vi.fn(),
}: {
  plantView?: PortfolioPlantView;
  summary?: PortfolioDriftSummary;
  linkedCount?: number;
  onPlantAction?: () => void;
  onEditDrift?: () => void;
  onRebalance?: () => void;
} = {}) {
  return render(
    <PortfolioGoalTab
      plant={plantView}
      portfolio={rule}
      driftSummary={summary}
      linkedCount={linkedCount}
      onPlantAction={onPlantAction}
      onEditDrift={onEditDrift}
      onRebalance={onRebalance}
    />
  );
}

/** 그 제목 행의 글자 전체 (제목 + 옆 값). */
const rowText = (title: string) => screen.getByText(title).closest("li")?.textContent;

describe("PortfolioGoalTab — plant", () => {
  it("shows the stage name and fills the bar toward the goal", () => {
    renderTab();
    expect(screen.getByText("새싹")).toBeTruthy();
    expect(screen.getByRole("progressbar").getAttribute("aria-valuenow")).toBe("80");
  });

  it("uses the fern stage names", () => {
    renderTab({ plantView: plant({ kind: "fern", stage: 2 }) });
    expect(screen.getByText("어린 잎")).toBeTruthy();
  });

  it("names the plant before its stage", () => {
    renderTab({ plantView: plant({ plantName: "몽글이" }) });
    expect(screen.getByText("몽글이 · 새싹")).toBeTruthy();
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

  it("says what is left to the next stage", () => {
    renderTab({
      plantView: plant({
        goalAmount: 55_000_000,
        finalGoalAmount: 100_000_000,
        remainingToNextStage: 7_200_000,
      }),
    });
    expect(rowText("다음 단계 5,500만원까지")).toBe("다음 단계 5,500만원까지720만원 남음");
  });

  it("says what is left to the goal when the next stage is the last one", () => {
    renderTab();
    expect(rowText("목표까지")).toBe("목표까지200만원 남음");
  });

  it("says the amount is reached when only the weights hold the plant back", () => {
    renderTab({
      plantView: plant({ goalState: "blocked-by-drift", drifting: true, remainingToNextStage: 0 }),
      summary: { breachedCount: 1, okCount: 0 },
    });
    expect(screen.getByText("비중을 맞추면 자라요")).toBeTruthy();
    expect(rowText("목표까지")).toBe("목표까지닿았어요");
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
});

describe("PortfolioGoalTab — rule", () => {
  it("shows the rule and opens it to change", () => {
    const onEditDrift = vi.fn();
    renderTab({ onEditDrift });
    expect(screen.getByText("목표 ±15%p")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /기준.*목표 ±15%p/ }));
    expect(onEditDrift).toHaveBeenCalled();
  });

  it("says the portfolio is within the rule", () => {
    renderTab({ summary: { breachedCount: 0, okCount: 2 }, linkedCount: 2 });
    expect(screen.getByText("기준 안")).toBeTruthy();
    expect(screen.queryByText(/기준을 벗어났어요/)).toBeNull();
  });

  it("counts the accounts outside the rule and opens rebalancing", () => {
    const onRebalance = vi.fn();
    renderTab({ summary: { breachedCount: 1, okCount: 1 }, linkedCount: 2, onRebalance });
    expect(screen.getByText("기준 벗어남")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /계좌 2개 중 1개가 기준을 벗어났어요/ }));
    expect(onRebalance).toHaveBeenCalled();
  });

  it("shows no status without linked accounts", () => {
    renderTab({ summary: { breachedCount: 0, okCount: 0 }, linkedCount: 0 });
    expect(screen.queryByText("기준 안")).toBeNull();
    expect(screen.queryByText("기준 벗어남")).toBeNull();
  });
});
