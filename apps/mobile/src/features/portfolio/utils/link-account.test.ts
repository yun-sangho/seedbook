import { useInvestmentStore } from "@mobile/features/investments/stores/investment-store";
import type { InvestmentItem } from "@mobile/features/investments/types/types";
import { usePortfolioStore } from "@mobile/features/portfolio/stores/portfolio-store";
import { beforeEach, describe, expect, it } from "vitest";
import { fillPortfolioStocks, linkAccountToPortfolio, saveAllocations } from "./link-account";

const account: InvestmentItem = {
  id: "acc-1",
  accountName: "ISA",
  country: "KR",
  accountKind: "isa",
  principal: 0,
  holdings: [{ id: "h1", market: "KOSPI", ticker: "A", name: "에이", quantity: 5 }],
  cashItems: [],
  color: "#000",
};

const holdingsOf = () =>
  (useInvestmentStore.getState().investments[0]?.holdings ?? []).map((h) => [h.ticker, h.quantity]);

beforeEach(() => {
  usePortfolioStore.getState().resetStore();
  useInvestmentStore.setState({ investments: [account] });
});

describe("linkAccountToPortfolio", () => {
  it("links the account and adds the portfolio's stocks it lacks at 0 shares", () => {
    const p = usePortfolioStore.getState().addPortfolio("안정형", {
      allocations: [
        { market: "KOSPI", ticker: "A", name: "에이", targetPercent: 50 },
        { market: "KOSPI", ticker: "B", name: "비", targetPercent: 50 },
      ],
    });

    linkAccountToPortfolio(p, "acc-1");

    expect(usePortfolioStore.getState().portfolios[0]?.accountIds).toEqual(["acc-1"]);
    expect(holdingsOf()).toEqual([
      ["A", 5],
      ["B", 0],
    ]);
  });

  it("does nothing when the account is already linked to that portfolio", () => {
    const p = usePortfolioStore.getState().addPortfolio("안정형", { accountIds: ["acc-1"] });

    linkAccountToPortfolio(p, "acc-1");

    expect(usePortfolioStore.getState().portfolios[0]?.accountIds).toEqual(["acc-1"]);
  });
});

describe("fillPortfolioStocks", () => {
  it("adds nothing when the account already holds every portfolio stock", () => {
    fillPortfolioStocks("acc-1", [{ market: "KOSPI", ticker: "A", name: "에이" }]);
    expect(holdingsOf()).toEqual([["A", 5]]);
  });
});

describe("saveAllocations", () => {
  it("adds a stock newly put in the portfolio to its linked accounts at 0 shares", () => {
    const p = usePortfolioStore.getState().addPortfolio("안정형", {
      allocations: [{ market: "KOSPI", ticker: "A", name: "에이", targetPercent: 100 }],
      accountIds: ["acc-1"],
    });

    saveAllocations(p, [
      { market: "KOSPI", ticker: "A", name: "에이", targetPercent: 50 },
      { market: "KOSPI", ticker: "C", name: "씨", targetPercent: 50 },
    ]);

    expect(usePortfolioStore.getState().portfolios[0]?.allocations.map((a) => a.ticker)).toEqual([
      "A",
      "C",
    ]);
    expect(holdingsOf()).toEqual([
      ["A", 5],
      ["C", 0],
    ]);
  });

  it("leaves accounts that are not linked alone", () => {
    const p = usePortfolioStore.getState().addPortfolio("안정형");

    saveAllocations(p, [{ market: "KOSPI", ticker: "C", name: "씨", targetPercent: 100 }]);

    expect(holdingsOf()).toEqual([["A", 5]]);
  });
});
