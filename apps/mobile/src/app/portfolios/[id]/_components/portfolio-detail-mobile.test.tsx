import { usePortfolioStore } from "@mobile/features/portfolio/stores/portfolio-store";
import type { GoalItem, PortfolioItem } from "@mobile/features/portfolio/types/types";
import { goalIdOf } from "@mobile/features/portfolio/utils/goal-progress";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const push = vi.fn();
vi.mock("@stackflow/react", () => ({ useFlow: () => ({ push, pop: vi.fn() }) }));
vi.mock("@mobile/app/_stack/stack-control", () => ({ switchTab: vi.fn() }));
vi.mock("@mobile/app/_stack/use-pop-then-remove", () => ({ usePopThenRemove: () => vi.fn() }));
// 3D 캔버스는 jsdom 에서 그리지 않는다 (WebGL 없음).
vi.mock("@mobile/features/garden/components/garden-canvas", () => ({
  GardenCanvas: () => <div data-testid="plant-3d" />,
}));

import { PortfolioDetailMobile } from "./portfolio-detail-mobile";

const P = "0b5e4e8c-5f3a-4c7e-9a51-6f0f2d1e8a11";

function goal(partial: Partial<GoalItem> = {}): GoalItem {
  const seq = partial.seq ?? 1;
  return {
    id: goalIdOf(P, seq),
    seq,
    stages: [{ amount: 10_000_000, reachedAt: null }],
    startValue: null,
    startedAt: "2026-09-01T00:00:00.000Z",
    endedAt: null,
    plantKind: "tree",
    increaseUnit: null,
    increaseValue: null,
    wishes: [],
    ...partial,
  };
}

const harvestedGoal = goal({
  seq: 1,
  stages: [{ amount: 5_000_000, reachedAt: "2026-05-01T00:00:00.000Z" }],
  startedAt: "2026-01-01T00:00:00.000Z",
  endedAt: "2026-06-01T00:00:00.000Z",
});

function setPortfolio(goals: GoalItem[], allocations: PortfolioItem["allocations"] = []) {
  const portfolio: PortfolioItem = {
    id: P,
    name: "안정형",
    color: "#111",
    allocations,
    accountIds: [],
    driftMode: "absolute",
    driftThresholdPercent: 5,
    goals,
    driftSince: null,
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
  } as PortfolioItem;
  usePortfolioStore.setState({ portfolios: [portfolio] });
}

async function renderDetail() {
  await act(async () => {
    render(<PortfolioDetailMobile id={P} />);
  });
}

beforeEach(() => {
  push.mockClear();
  vi.stubGlobal("fetch", async () => Response.json({}));
});

describe("PortfolioDetailMobile tabs", () => {
  it("has one 목표 tab first, then 종목 · 계좌 · 기록", async () => {
    setPortfolio([goal()]);
    await renderDetail();
    expect(screen.getAllByRole("tab").map((tab) => tab.textContent)).toEqual([
      "목표",
      "종목 0",
      "계좌 0",
      "기록",
    ]);
    expect(screen.getByRole("tab", { name: "목표" }).getAttribute("aria-selected")).toBe("true");
  });

  it("opens the past goals page from the 목표 tab once a goal has been harvested", async () => {
    setPortfolio([harvestedGoal, goal({ seq: 2 })]);
    await renderDetail();
    fireEvent.click(screen.getByRole("button", { name: /지난 목표 보기/ }));
    expect(push).toHaveBeenCalledWith("PortfolioGoals", { id: P });
  });

  it("hides 지난 목표 보기 while the first goal is still in progress", async () => {
    setPortfolio([goal()]);
    await renderDetail();
    expect(screen.queryByRole("button", { name: /지난 목표 보기/ })).toBeNull();
  });
});

describe("PortfolioDetailMobile 종목 탭", () => {
  const allocations = [
    { id: "a1", market: "KOSPI", ticker: "069500", name: "KODEX 200", targetPercent: 60 },
  ];

  it("opens 종목 추가 and 비중 수정 as their own pages", async () => {
    setPortfolio([goal()], allocations);
    await renderDetail();
    fireEvent.click(screen.getByRole("tab", { name: /종목/ }));
    fireEvent.click(screen.getByRole("button", { name: "종목 추가" }));
    expect(push).toHaveBeenCalledWith("PortfolioStocksEdit", { id: P });
    fireEvent.click(screen.getByRole("button", { name: "비중 수정" }));
    expect(push).toHaveBeenCalledWith("PortfolioWeightsEdit", { id: P });
  });

  it("does not offer 비중 수정 before there is any stock", async () => {
    setPortfolio([goal()]);
    await renderDetail();
    fireEvent.click(screen.getByRole("tab", { name: /종목/ }));
    expect(screen.queryByRole("button", { name: "비중 수정" })).toBeNull();
  });
});
