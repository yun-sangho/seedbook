import type { AccountValueSnapshot } from "@mobile/features/investments/utils/account-value-history";
import { describe, expect, it } from "vitest";
import {
  appendLinksEntry,
  computeMissingPortfolioSnapshots,
  mergePortfolioSnapshots,
  type PortfolioLinksEntry,
  projectPortfolioLinks,
} from "./portfolio-value-history";

const account = (accountId: string, date: string, totalValue: number): AccountValueSnapshot => ({
  accountId,
  date,
  stockValue: totalValue,
  cashValue: 0,
  totalValue,
  holdingCount: 1,
  missingPriceCount: 0,
  oldestPriceDate: date,
});

describe("projectPortfolioLinks", () => {
  it("keeps each portfolio's accounts that still exist, in a fixed order", () => {
    const links = projectPortfolioLinks(
      [
        { id: "p2", accountIds: ["a3", "a1"] },
        { id: "p1", accountIds: ["gone"] },
      ],
      ["a1", "a3"]
    );

    expect(links).toEqual({ p2: ["a1", "a3"] });
    expect(Object.keys(links)).toEqual(["p2"]);
  });
});

describe("appendLinksEntry", () => {
  it("adds a day when the links change and skips unchanged links", () => {
    const first = appendLinksEntry([], { p1: ["a1"] }, "2026-11-24");
    expect(first).toEqual([{ date: "2026-11-24", portfolios: { p1: ["a1"] } }]);
    expect(appendLinksEntry(first ?? [], { p1: ["a1"] }, "2026-11-25")).toBe(null);
    expect(appendLinksEntry(first ?? [], { p1: ["a1", "a2"] }, "2026-11-25")).toEqual([
      { date: "2026-11-24", portfolios: { p1: ["a1"] } },
      { date: "2026-11-25", portfolios: { p1: ["a1", "a2"] } },
    ]);
  });

  it("does not start a history with a stop", () => {
    expect(appendLinksEntry([], null, "2026-11-24")).toBe(null);
  });
});

describe("computeMissingPortfolioSnapshots", () => {
  const entries: PortfolioLinksEntry[] = [
    { date: "2026-11-23", portfolios: { p1: ["a1", "a2"], p2: ["a3"] } },
    { date: "2026-11-25", portfolios: { p1: ["a1"] } },
  ];
  const accounts = [
    account("a1", "2026-11-24", 100),
    account("a2", "2026-11-24", 50),
    account("a3", "2026-11-24", 7),
    account("a1", "2026-11-25", 110),
    account("a2", "2026-11-25", 60),
    account("a3", "2026-11-25", 8),
  ];

  it("adds up the accounts linked on each day", () => {
    expect(
      computeMissingPortfolioSnapshots(entries, { from: "2026-11-24", to: "2026-11-25" }, accounts)
    ).toEqual([
      { portfolioId: "p1", date: "2026-11-24", totalValue: 150 },
      { portfolioId: "p2", date: "2026-11-24", totalValue: 7 },
      { portfolioId: "p1", date: "2026-11-25", totalValue: 110 },
    ]);
  });

  it("skips a day whose total is 0원", () => {
    expect(
      computeMissingPortfolioSnapshots(
        [{ date: "2026-11-23", portfolios: { p1: ["a1"], p2: ["a2"] } }],
        { from: "2026-11-24", to: "2026-11-24" },
        [account("a1", "2026-11-24", 0), account("a2", "2026-11-24", 5)]
      )
    ).toEqual([{ portfolioId: "p2", date: "2026-11-24", totalValue: 5 }]);
  });

  it("records weekends too, and skips stopped periods and days before the history starts", () => {
    expect(
      computeMissingPortfolioSnapshots(
        [
          { date: "2026-11-27", portfolios: { p1: ["a1"] } },
          { date: "2026-11-30", portfolios: null },
        ],
        { from: "2026-11-26", to: "2026-11-30" },
        ["2026-11-26", "2026-11-27", "2026-11-28", "2026-11-30"].map((d) => account("a1", d, 1))
      )
    ).toEqual([
      { portfolioId: "p1", date: "2026-11-27", totalValue: 1 },
      { portfolioId: "p1", date: "2026-11-28", totalValue: 1 },
    ]);
  });
});

describe("mergePortfolioSnapshots", () => {
  it("keeps the preferred record for the same portfolio and day, ordered by date", () => {
    expect(
      mergePortfolioSnapshots(
        [{ portfolioId: "p1", date: "2026-11-25", totalValue: 1 }],
        [
          { portfolioId: "p1", date: "2026-11-25", totalValue: 2 },
          { portfolioId: "p1", date: "2026-11-24", totalValue: 3 },
        ]
      )
    ).toEqual([
      { portfolioId: "p1", date: "2026-11-24", totalValue: 3 },
      { portfolioId: "p1", date: "2026-11-25", totalValue: 1 },
    ]);
  });
});
