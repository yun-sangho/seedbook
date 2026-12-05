import type { PortfolioItem } from "@mobile/features/portfolio/types/types";
import { describe, expect, it } from "vitest";
import { normalizePortfolio } from "./normalize-portfolio";

const item: PortfolioItem = {
  id: "p-1",
  name: "안정형",
  color: "#111111",
  allocations: [
    {
      id: "a-1",
      market: "KOSPI",
      ticker: "005930",
      name: "삼성전자",
      targetPercent: 50,
    },
  ],
  accountIds: ["acc-1"],
  driftMode: "relative",
  driftThresholdPercent: 5,
  goals: [
    {
      id: "g-1",
      seq: 1,
      stages: [
        { amount: 3_100_000, reachedAt: "2026-10-15T06:30:00.000Z" },
        { amount: 3_250_000, reachedAt: null },
        { amount: 3_450_000, reachedAt: null },
        { amount: 3_700_000, reachedAt: null },
        { amount: 4_000_000, reachedAt: null },
      ],
      startValue: 3_000_000,
      startedAt: "2026-10-01T00:00:00.000Z",
      endedAt: null,
      plantKind: "fern",
      increaseUnit: null,
      increaseValue: null,
      wishes: [
        {
          id: "w-1",
          text: "부모님과 제주 여행",
          writtenAt: "2026-10-01T00:00:00.000Z",
          doneAt: null,
        },
      ],
    },
  ],
  driftSince: "2026-11-20T15:00:00.000Z",
  createdAt: "2026-10-01T00:00:00.000Z",
  updatedAt: "2026-11-01T00:00:00.000Z",
};

describe("normalizePortfolio", () => {
  const broken = (patch: Record<string, unknown>) => ({ ...item, ...patch }) as PortfolioItem;

  it("turns a NaN or negative drift threshold into 0", () => {
    expect(normalizePortfolio(broken({ driftThresholdPercent: null })).driftThresholdPercent).toBe(
      0
    );
    expect(normalizePortfolio(broken({ driftThresholdPercent: -3 })).driftThresholdPercent).toBe(0);
  });

  it("turns a NaN target percent into 0", () => {
    const normalized = normalizePortfolio(
      broken({ allocations: [{ ...item.allocations[0], targetPercent: Number.NaN }] })
    );

    expect(normalized.allocations[0]?.targetPercent).toBe(0);
  });

  it("drops goals, stages and wishes the record definition cannot take", () => {
    const [goal] = item.goals;
    const normalized = normalizePortfolio(
      broken({
        goals: [
          {
            ...goal,
            stages: [{ amount: -1, reachedAt: null }, ...(goal?.stages ?? [])],
            wishes: [{ text: "id 없음" }, ...(goal?.wishes ?? [])],
          },
          { id: "g-broken", seq: 0 },
          null,
        ],
      })
    );

    expect(normalized.goals).toEqual(item.goals);
  });

  it("turns missing goals into none", () => {
    expect(normalizePortfolio(broken({ goals: undefined })).goals).toEqual([]);
  });

  it("leaves a valid portfolio as it is, including fields it does not know", () => {
    const withUnknown = { ...item, futureField: 1 } as PortfolioItem;

    expect(normalizePortfolio(withUnknown)).toEqual(withUnknown);
  });
});
