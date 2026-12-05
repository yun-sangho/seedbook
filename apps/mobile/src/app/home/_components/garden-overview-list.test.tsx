import { usePortfolioStore } from "@mobile/features/portfolio/stores/portfolio-store";
import type { PortfolioItem } from "@mobile/features/portfolio/types/types";
import type { PortfolioPlantView } from "@mobile/features/portfolio/utils/portfolio-plant-view";
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { GardenOverviewList } from "./garden-overview-list";

const push = vi.fn();
vi.mock("@stackflow/react", () => ({ useFlow: () => ({ push }) }));
vi.mock("@mobile/app/_stack/stack-control", () => ({ switchTab: vi.fn() }));

function plant(partial: Partial<PortfolioPlantView>): PortfolioPlantView {
  return {
    portfolioId: "p1",
    name: "안정형",
    color: "#111",
    kind: "tree",
    season: 1,
    wish: "",
    wishHistory: [],
    value: 0,
    pricesComplete: true,
    rebalancing: "unknown",
    stage: 1,
    goalState: "set",
    goalAmount: 1_000_000,
    finalGoalAmount: 1_000_000,
    goalPercent: 0,
    remainingToNextStage: 1_000_000,
    stageMarks: [],
    drifting: false,
    driftDays: 0,
    wilt: 0,
    rain: 0,
    ripe: false,
    empty: false,
    changed: false,
    ...partial,
  };
}

const noop = () => {};

/** 열매를 수확한 목표 하나가 있는 포트폴리오. */
function harvestedPortfolio(): PortfolioItem {
  return {
    id: "p1",
    name: "안정형",
    color: "#111",
    allocations: [],
    accountIds: [],
    driftMode: "absolute",
    driftThresholdPercent: 5,
    goals: [
      {
        id: "g1",
        seq: 1,
        stages: [{ amount: 1_000_000, reachedAt: "2026-11-01T00:00:00.000Z" }],
        startValue: null,
        startedAt: "2026-10-01T00:00:00.000Z",
        endedAt: "2026-11-27T00:00:00.000Z",
        plantKind: "tree",
        increaseUnit: null,
        increaseValue: null,
        wishes: [
          {
            id: "w1",
            text: "부모님과 제주 여행",
            writtenAt: "2026-10-01T00:00:00.000Z",
            doneAt: null,
          },
        ],
      },
    ],
    driftSince: null,
    createdAt: "2026-10-01T00:00:00.000Z",
    updatedAt: "2026-10-01T00:00:00.000Z",
  };
}

describe("GardenOverviewList", () => {
  function renderList(
    plants: PortfolioPlantView[],
    handlers: { onOpenPortfolio?: (id: string) => void; onSetGoal?: (id: string) => void } = {}
  ) {
    render(
      <GardenOverviewList
        plants={plants}
        portfolios={[]}
        investments={[]}
        onOpenPortfolio={handlers.onOpenPortfolio ?? noop}
        onSetGoal={handlers.onSetGoal ?? noop}
        onPlantFirstSeed={noop}
      />
    );
  }

  it("offers to plant the first seed when there are no portfolios", () => {
    const onPlantFirstSeed = vi.fn();
    render(
      <GardenOverviewList
        plants={[]}
        portfolios={[]}
        investments={[]}
        onOpenPortfolio={noop}
        onSetGoal={noop}
        onPlantFirstSeed={onPlantFirstSeed}
      />
    );

    fireEvent.click(screen.getByRole("button", { name: "포트폴리오 만들기" }));

    expect(onPlantFirstSeed).toHaveBeenCalled();
  });

  it("counts the goals in progress", () => {
    renderList([plant({ portfolioId: "p1" }), plant({ portfolioId: "p2", name: "성장형" })]);

    expect(screen.getByText("진행 중인 목표 2개")).toBeTruthy();
  });

  it("opens the portfolio of a tapped goal", () => {
    const onOpenPortfolio = vi.fn();
    renderList([plant({ rebalancing: "needs-rebalancing" })], { onOpenPortfolio });

    fireEvent.click(screen.getByRole("button", { name: "안정형 목표 보기" }));

    expect(onOpenPortfolio).toHaveBeenCalledWith("p1");
    expect(screen.getByRole("img", { name: "기준 벗어남" })).toBeTruthy();
  });

  it("shows the bar and what is left, not the value or a percent", () => {
    renderList([
      plant({
        value: 750_000,
        goalAmount: 1_000_000,
        finalGoalAmount: 1_000_000,
        goalPercent: 75,
        remainingToNextStage: 250_000,
      }),
    ]);

    const row = screen.getByRole("button", { name: "안정형 목표 보기" }).closest("li");
    expect(row?.textContent).not.toContain("75%");
    expect(row?.textContent).toContain("목표까지 25만원 남았어요");
    expect(row?.textContent).not.toContain("75만원");
    expect(
      screen.getByRole("progressbar", { name: "안정형 목표 도달" }).getAttribute("aria-valuenow")
    ).toBe("75");
  });

  it("names a goal set without a known way by its final amount, above the portfolio", () => {
    renderList([plant({ stage: 0, finalGoalAmount: 37_070_000 })]);

    const row = screen.getByRole("button", { name: "안정형 목표 보기" });
    expect(row.textContent).toContain("3,707만원 모으기안정형");
  });

  it("says only how much is left to the next step", () => {
    renderList([
      plant({ goalAmount: 1_000_000, finalGoalAmount: 2_000_000, remainingToNextStage: 250_000 }),
    ]);

    expect(screen.getByText("다음 단계까지 25만원 남았어요")).toBeTruthy();
  });

  it("says a reached goal is reached, without a percent", () => {
    renderList([plant({ ripe: true, goalState: "ripe", goalPercent: null, stage: 4 })]);

    expect(screen.getByText("목표를 달성했어요")).toBeTruthy();
    expect(screen.queryByText(/\d+%$/)).toBeNull();
  });

  it("names a wilting plant and the rain next to the portfolio", () => {
    renderList([plant({ wilt: 0.7, rain: 0.2 })]);

    const row = screen.getByRole("button", { name: "안정형 목표 보기" });
    expect(row.textContent).toContain("안정형 · 시들해요 · 비가 와요");
    expect(row.textContent?.match(/비가 와요/g)).toHaveLength(1);
  });

  it("offers to set a goal for a portfolio without one", () => {
    const onSetGoal = vi.fn();
    renderList(
      [
        plant({ portfolioId: "p1" }),
        plant({
          portfolioId: "p2",
          name: "성장형",
          stage: 0,
          goalState: "needs-goal",
          goalAmount: null,
          goalPercent: null,
          empty: true,
        }),
      ],
      { onSetGoal }
    );

    expect(screen.getByText("목표를 정하지 않은 포트폴리오")).toBeTruthy();
    expect(screen.getByText("진행 중인 목표 1개")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "성장형 목표 정하기" }));

    expect(onSetGoal).toHaveBeenCalledWith("p2");
  });

  it("shows only the portfolios to set goals for when no goal is in progress", () => {
    renderList([
      plant({ goalState: "needs-goal", goalAmount: null, goalPercent: null, empty: true }),
    ]);

    expect(screen.queryByText(/진행 중인 목표/)).toBeNull();
    expect(screen.queryByRole("progressbar")).toBeNull();
    expect(screen.getByRole("button", { name: "안정형 목표 정하기" })).toBeTruthy();
  });

  it("does not list portfolios by value or offer to add one", () => {
    renderList([plant({ value: 11_000_000 })]);

    expect(screen.queryByText("1,100만원")).toBeNull();
    expect(screen.queryByRole("button", { name: "포트폴리오 추가" })).toBeNull();
  });

  it("has no basket even after a harvest", () => {
    usePortfolioStore.setState({ portfolios: [harvestedPortfolio()] });
    renderList([plant({})]);

    expect(screen.queryByRole("button", { name: /바구니/ })).toBeNull();
  });
});
