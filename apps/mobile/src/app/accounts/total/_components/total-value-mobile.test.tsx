import type { PortfolioPlantView } from "@mobile/features/portfolio/utils/portfolio-plant-view";
import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { TotalValueMobile } from "./total-value-mobile";

const push = vi.fn();
let plants: PortfolioPlantView[] = [];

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
  usePortfolioStore: (select: (s: unknown) => unknown) =>
    select({ portfolios: plants.map((p) => ({ id: p.portfolioId, name: p.name })) }),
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
});

describe("TotalValueMobile summary tab", () => {
  it("lists only the goals in progress", () => {
    render(<TotalValueMobile />);

    expect(screen.getByText("노후")).toBeTruthy();
    expect(screen.getByText("목표 1,000만원")).toBeTruthy();
    expect(screen.getByText("42%")).toBeTruthy();
    expect(screen.getByText("여행")).toBeTruthy();
    expect(screen.getByText("수확할 수 있어요")).toBeTruthy();
    expect(screen.queryByText("빈 화분")).toBeNull();
  });

  it("opens the portfolio when a goal is tapped", () => {
    render(<TotalValueMobile />);

    fireEvent.click(screen.getByText("노후"));
    expect(push).toHaveBeenCalledWith("PortfolioDetail", { id: "p1" });
  });

  it("says there is no goal in progress", () => {
    plants = [];
    render(<TotalValueMobile />);

    expect(screen.getByText("진행 중인 목표가 없어요")).toBeTruthy();
  });
});
