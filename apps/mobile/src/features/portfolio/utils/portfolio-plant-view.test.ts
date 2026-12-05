import { kindForPortfolio } from "@mobile/features/garden/utils/garden-home";
import type { InvestmentItem, StockHolding } from "@mobile/features/investments/types/types";
import {
  type StockPricePoint,
  stockPriceKey,
} from "@mobile/features/investments/utils/use-stock-prices";
import { INITIAL_PLANT_PROGRESS } from "@mobile/features/portfolio/types/constants";
import type {
  PlantProgress,
  PortfolioAllocation,
  PortfolioItem,
} from "@mobile/features/portfolio/types/types";
import { withProgress } from "@mobile/features/portfolio/utils/goal-progress";
import { describe, expect, it } from "vitest";
import { portfolioPlantView, portfolioRebalancingState } from "./portfolio-plant-view";

function holding(ticker: string, quantity: number): StockHolding {
  return { id: ticker, market: "KOSPI", ticker, name: ticker, quantity };
}

function account(id: string, holdings: StockHolding[], cash = 0): InvestmentItem {
  return {
    id,
    accountName: id,
    country: "KR",
    accountKind: "isa",
    principal: 0,
    holdings,
    cashItems: cash !== 0 ? [{ id: `${id}-cash`, label: "예수금", amount: cash }] : [],
    color: "#000",
  };
}

function allocation(ticker: string, targetPercent: number): PortfolioAllocation {
  return { id: ticker, market: "KOSPI", ticker, name: ticker, targetPercent };
}

/** 목표 id 는 포트폴리오 id 로 만든다 (UUID). */
const P = "0b5e4e8c-5f3a-4c7e-9a51-6f0f2d1e8a11";
const PLANTED_AT = "2026-11-01T00:00:00.000Z";

/** `plant` = 진행 중 목표를 식물 진행 모양으로 (`withProgress` 가 목표로 옮긴다). */
function portfolio(
  partial: Partial<PortfolioItem> = {},
  plant: Partial<PlantProgress> = {}
): PortfolioItem {
  const base: PortfolioItem = {
    id: P,
    name: "안정형",
    color: "#111",
    allocations: [allocation("A", 50), allocation("B", 50)],
    accountIds: [],
    driftMode: "absolute",
    driftThresholdPercent: 5,
    goals: [],
    driftSince: null,
    createdAt: "",
    updatedAt: "",
    ...partial,
  };
  return withProgress(
    base,
    { ...INITIAL_PLANT_PROGRESS, driftSince: base.driftSince, ...plant },
    PLANTED_AT
  );
}

const price = (close: number): StockPricePoint => ({
  close,
  date: "2026-11-26",
  asOf: "2026-11-26T06:30:00.000Z",
  kind: "close",
});
const prices = new Map([
  [stockPriceKey("KOSPI", "A"), price(1000)],
  [stockPriceKey("KOSPI", "B"), price(1000)],
]);

const balanced = account("balanced", [holding("A", 50), holding("B", 50)]);
const skewed = account("skewed", [holding("A", 90), holding("B", 10)]);

describe("portfolioRebalancingState", () => {
  it("is unknown for a portfolio with no linked accounts", () => {
    expect(portfolioRebalancingState(portfolio(), [balanced], prices)).toBe("unknown");
  });

  it("is ok when every linked account is within the threshold", () => {
    const p = portfolio({ accountIds: ["balanced"] });

    expect(portfolioRebalancingState(p, [balanced], prices)).toBe("ok");
  });

  it("needs rebalancing when any linked account drifts past the threshold", () => {
    const p = portfolio({ accountIds: ["balanced", "skewed"] });

    expect(portfolioRebalancingState(p, [balanced, skewed], prices)).toBe("needs-rebalancing");
  });

  it("is unknown when the linked account has nothing to value", () => {
    const p = portfolio({ accountIds: ["empty"] });

    expect(portfolioRebalancingState(p, [account("empty", [])], prices)).toBe("unknown");
  });

  it("skips linked account ids that no longer exist", () => {
    const p = portfolio({ accountIds: ["gone", "balanced"] });

    expect(portfolioRebalancingState(p, [balanced], prices)).toBe("ok");
  });
});

describe("portfolioPlantView", () => {
  const NOW = "2026-11-27T06:30:00.000Z";

  it("combines the portfolio value, plant status and rebalancing state", () => {
    const p = portfolio(
      { accountIds: ["balanced"] },
      {
        goalAmount: 150_000,
        wish: "제주 여행",
        wishHistory: [{ wish: "제주 여행", at: PLANTED_AT }],
      }
    );

    expect(portfolioPlantView(p, [balanced], prices, NOW, null)).toEqual({
      portfolioId: P,
      name: "안정형",
      color: "#111",
      kind: kindForPortfolio(P),
      season: 1,
      wish: "제주 여행",
      wishHistory: [{ wish: "제주 여행", at: PLANTED_AT }],
      value: 100_000,
      pricesComplete: true,
      stage: 0,
      goalState: "set",
      goalAmount: 150_000,
      finalGoalAmount: 150_000,
      goalPercent: 66,
      remainingToNextStage: 50_000,
      stageMarks: [],
      drifting: false,
      driftDays: 0,
      wilt: 0,
      rain: 0,
      ripe: false,
      empty: false,
      changed: false,
      rebalancing: "ok",
    });
  });

  it("shows a seed for a portfolio without accounts or a goal", () => {
    expect(portfolioPlantView(portfolio(), [], prices, NOW, null)).toMatchObject({
      value: 0,
      stage: 0,
      goalState: "needs-goal",
      drifting: false,
      rebalancing: "unknown",
    });
  });

  it("waits for the weights when a linked account drifts past the threshold", () => {
    const p = portfolio({ accountIds: ["skewed"] }, { goalAmount: 100_000 });

    expect(portfolioPlantView(p, [skewed], prices, NOW, null)).toMatchObject({
      stage: 0,
      goalState: "blocked-by-drift",
      drifting: true,
      // 자라지 않았고 이탈일은 기록이 정한다 — 저장할 것이 없다.
      changed: false,
    });
  });

  it("grows on the amount alone when the portfolio has no target weights", () => {
    const p = portfolio({ accountIds: ["skewed"], allocations: [] }, { goalAmount: 100_000 });

    expect(portfolioPlantView(p, [skewed], prices, NOW, null)).toMatchObject({
      stage: 1,
      drifting: false,
    });
  });

  it("has no rain without linked accounts (no market to drop)", () => {
    const p = portfolio({}, { growthStage: 1, goalHistory: [{ amount: 100_000, reachedAt: "x" }] });

    expect(portfolioPlantView(p, [], prices, NOW, null).rain).toBe(0);
  });

  it("rains when one linked account is below its principal, even if the portfolio is up", () => {
    // 평가 100,000원씩: 하나는 원금 80,000 (+25%), 하나는 원금 110,000 (-9.1%).
    const up = { ...balanced, id: "up", principal: 80_000 };
    const down = { ...balanced, id: "down", principal: 110_000 };
    const p = portfolio({ accountIds: ["up", "down"] });

    expect(portfolioPlantView(p, [up, down], prices, NOW, null).rain).toBeGreaterThan(0);
  });

  it("stays dry when every linked account is at or above its principal", () => {
    const even = { ...balanced, id: "even", principal: 100_000 };
    const noPrincipal = { ...balanced, id: "none", principal: 0 };
    const p = portfolio({ accountIds: ["even", "none"] });

    expect(portfolioPlantView(p, [even, noPrincipal], prices, NOW, null).rain).toBe(0);
  });

  it("does not judge an account's loss before its prices arrive", () => {
    const unpriced = {
      ...account("unpriced", [holding("Z", 10)]),
      principal: 1_000_000,
    };
    const p = portfolio({ accountIds: ["unpriced"] });

    expect(portfolioPlantView(p, [unpriced], prices, NOW, null).rain).toBe(0);
  });

  it("uses the plant kind chosen at planting", () => {
    const p = portfolio({}, { plantKind: "fern", goalAmount: 100_000 });

    expect(portfolioPlantView(p, [], prices, NOW, null).kind).toBe("fern");
  });
});
