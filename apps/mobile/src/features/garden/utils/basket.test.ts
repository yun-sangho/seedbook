import type { GoalItem, PortfolioItem } from "@mobile/features/portfolio/types/types";
import { describe, expect, it } from "vitest";
import { basketCards } from "./basket";

type BasketPortfolio = Pick<PortfolioItem, "id" | "name" | "goals">;

/** 열매까지 이뤄 수확한 목표. */
function harvested(partial: Partial<GoalItem> = {}): GoalItem {
  return {
    id: "g1",
    seq: 1,
    stages: [
      { amount: 10_000_000, reachedAt: "2026-01-05T03:00:00.000Z" },
      { amount: 11_000_000, reachedAt: "2026-03-05T03:00:00.000Z" },
      { amount: 12_100_000, reachedAt: "2026-05-05T03:00:00.000Z" },
      { amount: 13_310_000, reachedAt: "2026-07-05T03:00:00.000Z" },
      { amount: 14_650_000, reachedAt: "2026-11-27T16:00:00.000Z" },
    ],
    startValue: null,
    startedAt: null,
    endedAt: "2026-11-27T16:00:00.000Z",
    plantKind: "tree",
    wishes: [
      { id: "w1", text: "부모님과 제주 여행", writtenAt: "2026-01-01T00:00:00.000Z", doneAt: null },
    ],
    ...partial,
  };
}

function portfolio(goals: GoalItem[], partial: Partial<BasketPortfolio> = {}): BasketPortfolio {
  return { id: "p1", name: "안정형", goals, ...partial };
}

describe("basketCards", () => {
  it("is empty without harvests", () => {
    expect(basketCards([])).toEqual([]);
  });

  it("leaves out the goal still in progress", () => {
    expect(basketCards([portfolio([harvested({ endedAt: null })])])).toEqual([]);
  });

  it("describes a harvest: wish, the time it took and the final goal", () => {
    expect(basketCards([portfolio([harvested()])])).toEqual([
      {
        id: "g1",
        portfolioId: "p1",
        kind: "tree",
        wish: "부모님과 제주 여행",
        source: "안정형",
        period: "2026.01.05 ~ 2026.11.28",
        goal: "1,465만원",
        doneOn: null,
      },
    ]);
  });

  it("counts the time from planting when the goal knows when it was planted", () => {
    const card = basketCards([portfolio([harvested({ startedAt: "2025-12-01T03:00:00.000Z" })])]);

    expect(card[0]?.period).toBe("2025.12.01 ~ 2026.11.28");
  });

  it("names the portfolio only, without counting harvests", () => {
    expect(basketCards([portfolio([harvested({ seq: 3 })])])[0]?.source).toBe("안정형");
  });

  it("names a portfolio without a name", () => {
    expect(basketCards([portfolio([harvested()], { name: "" })])[0]?.source).toBe(
      "이름 없는 포트폴리오"
    );
  });

  it("names a harvest without a wish", () => {
    expect(basketCards([portfolio([harvested({ wishes: [] })])])[0]?.wish).toBe(
      "하고 싶은 일 없이 수확했어요"
    );
  });

  it("shows the latest wish written for the goal", () => {
    const goal = harvested({
      wishes: [
        { id: "w2", text: "가족 여행", writtenAt: "2026-06-01T00:00:00.000Z", doneAt: null },
        { id: "w1", text: "제주 여행", writtenAt: "2026-01-01T00:00:00.000Z", doneAt: null },
      ],
    });

    expect(basketCards([portfolio([goal])])[0]?.wish).toBe("가족 여행");
  });

  it("shows the day the wish was done (KST)", () => {
    const goal = harvested({
      wishes: [
        {
          id: "w1",
          text: "부모님과 제주 여행",
          writtenAt: "2026-01-01T00:00:00.000Z",
          doneAt: "2026-12-24T15:30:00.000Z",
        },
      ],
    });

    expect(basketCards([portfolio([goal])])[0]?.doneOn).toBe("2026.12.25");
  });

  it("lists the latest harvest first, across portfolios", () => {
    const older = portfolio([harvested({ id: "old", endedAt: "2026-06-01T00:00:00.000Z" })]);
    const newer = portfolio([harvested({ id: "new", endedAt: "2026-11-01T00:00:00.000Z" })], {
      id: "p2",
    });

    expect(basketCards([older, newer]).map((card) => card.id)).toEqual(["new", "old"]);
  });
});
