import type { PortfolioItem } from "@mobile/features/portfolio/types/types";
import type { PortfolioPlantView } from "@mobile/features/portfolio/utils/portfolio-plant-view";
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

// 3D 캔버스는 jsdom 에서 그리지 않는다 (WebGL 없음).
vi.mock("@mobile/features/garden/components/garden-canvas", () => ({
  GardenCanvas: () => <div data-testid="plant-3d" />,
}));

import { PortfolioSummaryHeader } from "./portfolio-summary-header";

const portfolio = { id: "p", goals: [] } as unknown as PortfolioItem;

const plant = {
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
} as PortfolioPlantView;

function renderHeader() {
  return render(
    <PortfolioSummaryHeader
      portfolio={portfolio}
      plant={plant}
      linkedCount={1}
      linkedTotals={{ current: 8_000_000, initial: 7_000_000, profit: 1_000_000, returnRate: 14.3 }}
    />
  );
}

const toggle = () => screen.getByRole("button", { name: /식물 크게 보기/ });

describe("PortfolioSummaryHeader", () => {
  it("starts folded, without drawing the 3D plant", () => {
    renderHeader();
    expect(toggle().getAttribute("aria-expanded")).toBe("false");
    expect(screen.queryByTestId("plant-3d")).toBeNull();
  });

  it("shows the total of the linked accounts on the pressable row", () => {
    renderHeader();
    expect(toggle().textContent).toContain("8,000,000원");
  });

  it("unfolds the 3D plant when pressed, and folds it again", () => {
    renderHeader();
    fireEvent.click(toggle());
    expect(toggle().getAttribute("aria-expanded")).toBe("true");
    expect(screen.getByTestId("plant-3d")).toBeTruthy();
    fireEvent.click(toggle());
    expect(toggle().getAttribute("aria-expanded")).toBe("false");
  });
});
