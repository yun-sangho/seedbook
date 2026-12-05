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
import { withOpenGoalIncrease, withProgress } from "@mobile/features/portfolio/utils/goal-progress";
import {
  type PortfolioPlantView,
  portfolioPlantView,
} from "@mobile/features/portfolio/utils/portfolio-plant-view";
import type { RebalancingSession } from "@mobile/features/rebalancing/types/types";
import { describe, expect, it } from "vitest";
import { PLANT_KINDS, POT_COLOR_IDS } from "../plant-3d/plant-options";
import {
  gardenFocusIndex,
  gardenFocusReducer,
  gardenHandlesBack,
  gardenPlantOptions,
  grownSince,
  homeGoalRows,
  kindForPortfolio,
  plantConditionLabel,
  plantKindOf,
  plantStageLabel,
  potForPortfolio,
  shownPlantKind,
} from "./garden-home";

/** 목표 id 는 포트폴리오 id 로 만든다 (UUID). */
const P = "0b5e4e8c-5f3a-4c7e-9a51-6f0f2d1e8a11";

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
    "2026-11-01T00:00:00.000Z"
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

const balanced = account("balanced", [holding("A", 50), holding("B", 50)]); // 100,000원
const skewed = account("skewed", [holding("A", 90), holding("B", 10)]); // 100,000원

function _session(partial: Partial<RebalancingSession>): RebalancingSession {
  return {
    id: "s",
    accountId: "skewed",
    accountName: "skewed",
    portfolioId: P,
    portfolioName: "안정형",
    cashDelta: 0,
    tasks: [],
    startedAt: "2026-11-26T00:00:00.000Z",
    completedAt: null,
    ...partial,
  } as RebalancingSession;
}

describe("potForPortfolio", () => {
  it("gives the same pot to the same portfolio", () => {
    expect(potForPortfolio("abc")).toBe(potForPortfolio("abc"));
  });

  it("only picks known pot colors", () => {
    for (const id of ["a", "b", "c", "portfolio-1", "한글"]) {
      expect(POT_COLOR_IDS).toContain(potForPortfolio(id));
    }
  });
});

describe("kindForPortfolio", () => {
  it("keeps the same kind for the same portfolio", () => {
    expect(kindForPortfolio("abc")).toBe(kindForPortfolio("abc"));
  });

  it("gives both trees and ferns across random portfolio ids", () => {
    const ids = Array.from(
      { length: 40 },
      (_, i) => `00000000-0000-4000-8000-${String(i).padStart(12, "0")}`
    );
    const kinds = new Set(ids.map(kindForPortfolio));
    expect([...kinds].sort()).toEqual([...PLANT_KINDS].sort());
  });
});

describe("plantKindOf", () => {
  const goal = (seq: number, plantKind: "tree" | "fern" | null, endedAt: string | null) => ({
    id: `g${seq}`,
    seq,
    stages: [{ amount: 100, reachedAt: null }],
    startValue: null,
    startedAt: null,
    endedAt,
    plantKind,
    increaseUnit: null,
    increaseValue: null,
    wishes: [],
  });

  it("uses the kind chosen for the goal in progress", () => {
    const goals = [goal(1, "tree", "2026-06-01T00:00:00.000Z"), goal(2, "fern", null)];

    expect(plantKindOf({ id: P, goals })).toBe("fern");
  });

  it("uses the latest goal's kind when no goal is in progress", () => {
    const goals = [
      goal(1, "tree", "2026-06-01T00:00:00.000Z"),
      goal(2, "fern", "2026-09-01T00:00:00.000Z"),
    ];

    expect(plantKindOf({ id: P, goals })).toBe("fern");
  });

  it("falls back to the portfolio's own kind when none was chosen", () => {
    expect(plantKindOf({ id: P, goals: [] })).toBe(kindForPortfolio(P));
    expect(plantKindOf({ id: P, goals: [goal(1, null, null)] })).toBe(kindForPortfolio(P));
  });
});

const NOW = "2026-11-27T06:30:00.000Z";

describe("gardenPlantOptions", () => {
  it("maps stage, rain, wilt, rebalancing and a stable pot", () => {
    const p = portfolio(
      { accountIds: ["skewed"] },
      {
        growthStage: 2,
        goalAmount: null,
        goalHistory: [
          { amount: 50_000, reachedAt: "x" },
          { amount: 110_000, reachedAt: "y" },
        ],
      }
    );
    // 기록의 이탈일 14일째.
    const plant = portfolioPlantView(p, [skewed], prices, NOW, "2026-11-12T15:00:00.000Z");

    expect(gardenPlantOptions(plant)).toEqual({
      stage: "sapling",
      // 마지막 목표보다 9.1% 아래 → (0.091 − 0.05) / 0.15 × 0.5
      rain: expect.closeTo((10_000 / 110_000 - 0.05) / 0.15, 6),
      wilt: 0.7,
      ripe: false,
      empty: false,
      needsRebalance: true,
      pot: potForPortfolio(P),
      seed: expect.any(Number),
      kind: kindForPortfolio(P),
    });
  });

  it("bears fruit when the fruit goal is reached", () => {
    const p = portfolio(
      {},
      {
        growthStage: 4,
        goalHistory: [1, 2, 3, 4].map((amount) => ({ amount, reachedAt: "x" })),
        fruitGoal: { amount: 5, reachedAt: "y" },
        plantKind: "fern",
      }
    );

    expect(gardenPlantOptions(portfolioPlantView(p, [], prices, NOW, null))).toMatchObject({
      stage: "bloom",
      ripe: true,
      kind: "fern",
    });
  });
});

describe("plantStageLabel", () => {
  it("names the stages of a tree", () => {
    expect([0, 1, 2, 3, 4].map((s) => plantStageLabel("tree", s as 0))).toEqual([
      "씨앗",
      "새싹",
      "묘목",
      "나무",
      "꽃·열매",
    ]);
  });

  it("names the stages of a fern, with flowers and fruit at the top", () => {
    expect([0, 1, 2, 3, 4].map((s) => plantStageLabel("fern", s as 0))).toEqual([
      "씨앗",
      "새순",
      "어린 잎",
      "고사리",
      "꽃·열매",
    ]);
  });
});

describe("plantStageLabel (empty pot)", () => {
  it("says a portfolio without a goal has no goal yet", () => {
    expect(plantStageLabel("fern", 0, true)).toBe("아직 설정된 목표가 없어요");
  });
});

describe("plantConditionLabel", () => {
  it("is empty for a calm plant", () => {
    expect(plantConditionLabel({ wilt: 0, rain: 0, ripe: false })).toBeNull();
  });

  it("names wilting by how long the weights have drifted", () => {
    expect(plantConditionLabel({ wilt: 0.35, rain: 0, ripe: false })).toBe("시들기 시작했어요");
    expect(plantConditionLabel({ wilt: 0.7, rain: 0, ripe: false })).toBe("시들해요");
    expect(plantConditionLabel({ wilt: 1, rain: 0, ripe: false })).toBe("많이 시들었어요");
  });

  it("calls a market drop rain, heavy once it is 20% below the last goal", () => {
    expect(plantConditionLabel({ wilt: 0, rain: 0.2, ripe: false })).toBe("비가 와요");
    expect(plantConditionLabel({ wilt: 0, rain: 0.99, ripe: false })).toBe("비가 와요");
    expect(plantConditionLabel({ wilt: 0, rain: 1, ripe: false })).toBe("비가 많이 와요");
  });

  it("names wilting before rain when both happen", () => {
    expect(plantConditionLabel({ wilt: 0.7, rain: 0.2, ripe: false })).toBe("시들해요 · 비가 와요");
  });

  it("leaves a ripe fruit to the goal bar, whatever the weather", () => {
    expect(plantConditionLabel({ wilt: 1, rain: 0.5, ripe: true })).toBeNull();
  });
});

describe("homeGoalRows", () => {
  it("is empty without portfolios", () => {
    expect(homeGoalRows([], [])).toEqual({ goals: [], withoutGoal: [] });
  });

  it("maps a plant with a goal in progress to a goal row", () => {
    const p = portfolio({ accountIds: ["skewed"] }, { goalAmount: 500_000 });
    const plant = portfolioPlantView(p, [skewed], prices, NOW, null);

    expect(homeGoalRows([plant], [p]).goals).toEqual([
      {
        portfolioId: P,
        name: "안정형",
        stage: 0,
        pot: potForPortfolio(P),
        kind: kindForPortfolio(P),
        needsRebalance: true,
        wilt: 0,
        rain: 0,
        ripe: false,
        goalState: "set",
        goalPercent: 20,
        stageMarks: [],
        title: "50만원 모으기",
        remaining: "목표까지 40만원 남았어요",
      },
    ]);
  });

  it("names the goal by how it was set", () => {
    const p = withOpenGoalIncrease(
      portfolio(
        { accountIds: ["balanced"] },
        { stageGoals: [110_000], goalAmount: 110_000, stageBase: 100_000 }
      ),
      { mode: "percent", value: 10 }
    );
    const plant = portfolioPlantView(p, [balanced], prices, NOW, null);

    expect(homeGoalRows([plant], [p]).goals[0]?.title).toBe("+10% 더 모으기");
  });

  it("puts a portfolio without a goal in progress apart, to set one", () => {
    const p = portfolio({ accountIds: ["skewed"] });
    const plant = portfolioPlantView(p, [skewed], prices, NOW, null);

    expect(homeGoalRows([plant], [p])).toEqual({
      goals: [],
      withoutGoal: [
        {
          portfolioId: P,
          name: "안정형",
          pot: potForPortfolio(P),
          kind: kindForPortfolio(P),
          needsRebalance: true,
        },
      ],
    });
  });

  it("lists reached goals first, then the closest to the goal", () => {
    const base = portfolioPlantView(
      portfolio({}, { goalAmount: 1_000_000 }),
      [],
      prices,
      NOW,
      null
    );
    const row = (
      portfolioId: string,
      partial: Partial<PortfolioPlantView>
    ): PortfolioPlantView => ({
      ...base,
      portfolioId,
      ...partial,
    });
    const plants = [
      row("far", { goalPercent: 10 }),
      row("near", { goalPercent: 90 }),
      row("reached", { ripe: true, goalPercent: null, goalState: "ripe" }),
      row("middle", { goalPercent: 50 }),
    ];

    expect(homeGoalRows(plants, []).goals.map((g) => g.portfolioId)).toEqual([
      "reached",
      "near",
      "middle",
      "far",
    ]);
  });

  it("says nothing is left once the next step is reached", () => {
    const p = portfolio({ accountIds: ["balanced"] }, { goalAmount: 100_000 });
    const plant = portfolioPlantView(p, [balanced], prices, NOW, null);

    expect(homeGoalRows([plant], [p]).goals[0]?.remaining).toBeNull();
  });

  it("names a portfolio without a name", () => {
    const p = portfolio({ name: "" });
    const plant = portfolioPlantView(p, [], prices, NOW, null);

    expect(homeGoalRows([plant], [p]).withoutGoal[0]?.name).toBe("이름 없는 포트폴리오");
  });
});

describe("gardenFocusReducer", () => {
  it("focuses the picked plant", () => {
    expect(gardenFocusReducer(null, { type: "pick", portfolioId: "a" })).toBe("a");
  });

  it("moves focus from one plant to another", () => {
    expect(gardenFocusReducer("a", { type: "pick", portfolioId: "b" })).toBe("b");
  });

  it("returns to the whole garden on an empty-spot tap", () => {
    expect(gardenFocusReducer("a", { type: "pick", portfolioId: null })).toBeNull();
  });

  it("returns to the whole garden from the list", () => {
    expect(gardenFocusReducer("a", { type: "overview" })).toBeNull();
  });

  it("returns to the whole garden on back", () => {
    expect(gardenFocusReducer("a", { type: "back" })).toBeNull();
  });

  it("drops focus when the focused portfolio is deleted", () => {
    expect(gardenFocusReducer("a", { type: "sync", portfolioIds: ["b"] })).toBeNull();
  });

  it("keeps focus when the focused portfolio still exists", () => {
    expect(gardenFocusReducer("a", { type: "sync", portfolioIds: ["b", "a"] })).toBe("a");
  });
});

describe("gardenHandlesBack", () => {
  it("handles back while a plant is focused", () => {
    expect(gardenHandlesBack("a")).toBe(true);
  });

  it("lets the screen handle back on the whole garden", () => {
    expect(gardenHandlesBack(null)).toBe(false);
  });
});

describe("gardenFocusIndex", () => {
  const plants = [{ portfolioId: "a" }, { portfolioId: "b" }];

  it("is null for the whole garden", () => {
    expect(gardenFocusIndex(null, plants)).toBeNull();
  });

  it("finds the focused plant by portfolio id", () => {
    expect(gardenFocusIndex("b", plants)).toBe(1);
  });

  it("is null for a portfolio that is gone", () => {
    expect(gardenFocusIndex("c", plants)).toBeNull();
  });
});

describe("grownSince", () => {
  const plant = (portfolioId: string, stage: 0 | 1 | 2 | 3 | 4) => ({
    portfolioId,
    name: portfolioId,
    kind: "tree" as const,
    stage,
  });

  it("celebrates nothing on the first look", () => {
    expect(grownSince(null, [plant("a", 2)])).toEqual([]);
  });

  it("finds plants that grew since the last look", () => {
    const before = new Map([
      ["a", 1],
      ["b", 2],
    ]);

    expect(grownSince(before, [plant("a", 2), plant("b", 2)])).toEqual([plant("a", 2)]);
  });

  it("does not celebrate a newly added portfolio", () => {
    expect(grownSince(new Map(), [plant("new", 0)])).toEqual([]);
  });
});

describe("shownPlantKind", () => {
  it("draws a kind this app knows as it is", () => {
    expect(shownPlantKind("fern", "p")).toBe("fern");
  });

  it("falls back to the portfolio's kind for an unknown or unset kind", () => {
    expect(shownPlantKind("cactus", "p")).toBe(kindForPortfolio("p"));
    expect(shownPlantKind(null, "p")).toBe(kindForPortfolio("p"));
  });
});
