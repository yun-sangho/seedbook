import type { PortfolioPlantView } from "@mobile/features/portfolio/utils/portfolio-plant-view";
import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { TotalValueMobile } from "./total-value-mobile";

const push = vi.fn();
let plants: PortfolioPlantView[] = [];
let portfolios: unknown[] = [];

vi.mock("@stackflow/react", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@stackflow/react")>()),
  useFlow: () => ({ push }),
}));
vi.mock("@mobile/features/investments/utils/account-value-records", () => ({
  useTotalValueRecords: () => ({ status: "ready", records: [] }),
}));
vi.mock("@mobile/features/portfolio/utils/use-portfolio-plants", () => ({
  usePortfolioPlantViews: () => ({ plants, isFetching: false }),
}));
vi.mock("@mobile/features/portfolio/stores/portfolio-store", () => ({
  usePortfolioStore: (select: (s: unknown) => unknown) => select({ portfolios }),
}));
vi.mock("@mobile/features/portfolio/components/portfolio-plant-avatar", () => ({
  PortfolioPlantAvatar: () => null,
}));
vi.mock("@mobile/components/mobile/price-as-of-banner", () => ({
  HoldingsPriceAsOfBanner: () => null,
}));

const plant = (id: string, name: string, over: Partial<PortfolioPlantView>): PortfolioPlantView =>
  ({
    portfolioId: id,
    name,
    empty: false,
    ripe: false,
    goalState: "set",
    finalGoalAmount: 10_000_000,
    goalPercent: 42,
    rebalancing: "ok",
    ...over,
  }) as PortfolioPlantView;

/** 목표가 끝난(수확한) 것 하나를 가진 포트폴리오 줄. */
const portfolioWith = (
  id: string,
  name: string,
  harvested: { endedAt: string; amount: number }[]
) => ({
  id,
  name,
  goals: harvested.map((h, i) => ({
    id: `${id}-g${i}`,
    seq: i + 1,
    stages: [{ amount: h.amount, reachedAt: h.endedAt }],
    startValue: null,
    startedAt: "2026-01-01T00:00:00.000Z",
    endedAt: h.endedAt,
    plantKind: "tree",
    wishes: [],
  })),
});

beforeEach(() => {
  push.mockReset();
  plants = [
    plant("p1", "노후", {}),
    plant("p2", "여행", {
      ripe: true,
      goalState: "ripe",
      finalGoalAmount: null,
      goalPercent: null,
    }),
    plant("p3", "빈 화분", {
      empty: true,
      goalState: "needs-goal",
      finalGoalAmount: null,
      goalPercent: null,
    }),
  ];
  portfolios = [
    portfolioWith("p1", "노후", [{ endedAt: "2026-03-10T00:00:00.000Z", amount: 5_000_000 }]),
    portfolioWith("p2", "여행", [{ endedAt: "2026-06-03T00:00:00.000Z", amount: 3_000_000 }]),
    portfolioWith("p3", "빈 화분", []),
  ];
});

describe("TotalValueMobile goals tab", () => {
  it("lists only the goals in progress", () => {
    render(<TotalValueMobile />);

    expect(screen.getByText("진행 중인 목표")).toBeTruthy();
    expect(screen.getByText("목표 1,000만원")).toBeTruthy();
    expect(screen.getByText("42%")).toBeTruthy();
    expect(screen.getByText("수확할 수 있어요")).toBeTruthy();
    expect(screen.queryByText("빈 화분")).toBeNull();
  });

  it("lists achieved goals, latest harvest first", () => {
    render(<TotalValueMobile />);

    expect(screen.getByText("이룬 목표")).toBeTruthy();
    const periods = screen.getAllByText(/2026\.01\.01 ~/).map((el) => el.textContent);
    expect(periods).toEqual(["2026.01.01 ~ 2026.06.03", "2026.01.01 ~ 2026.03.10"]);
    expect(screen.getByText("300만원")).toBeTruthy();
  });

  it("opens an achieved goal's page", () => {
    render(<TotalValueMobile />);

    fireEvent.click(screen.getByText("2026.01.01 ~ 2026.06.03"));
    expect(push).toHaveBeenCalledWith("PortfolioGoal", { id: "p2", goal: "p2-g0" });
  });

  it("opens the portfolio when a goal is tapped", () => {
    render(<TotalValueMobile />);

    fireEvent.click(screen.getByText("목표 1,000만원"));
    expect(push).toHaveBeenCalledWith("PortfolioDetail", { id: "p1" });
  });

  it("says there is no goal yet", () => {
    plants = [];
    portfolios = [];
    render(<TotalValueMobile />);

    expect(screen.getByText("아직 목표가 없어요")).toBeTruthy();
  });
});
