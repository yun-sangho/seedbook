import type { InvestmentItem } from "@mobile/features/investments/types/types";
import type { StockPricePoint } from "@mobile/features/investments/utils/use-stock-prices";
import type { PortfolioItem } from "@mobile/features/portfolio/types/types";
import { validateAllocations } from "@mobile/features/portfolio/utils/validate-allocations";
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { PortfolioStocksTab } from "./portfolio-stocks-tab";

const price = (close: number): StockPricePoint => ({
  close,
  date: "2026-12-04",
  asOf: "2026-12-04T06:30:00.000Z",
  kind: "close",
});

const account: InvestmentItem = {
  id: "acc-1",
  accountName: "ISA",
  country: "KR",
  accountKind: "isa",
  principal: 0,
  holdings: [
    { id: "h1", market: "KOSPI", ticker: "A", name: "에이", quantity: 6 },
    { id: "h2", market: "KOSPI", ticker: "B", name: "비", quantity: 4 },
  ],
  cashItems: [],
  color: "#000",
};

const portfolio: PortfolioItem = {
  id: "p1",
  name: "노후 준비",
  color: "#000",
  allocations: [{ id: "a1", market: "KOSPI", ticker: "A", name: "에이", targetPercent: 100 }],
  accountIds: ["acc-1"],
  driftMode: "relative",
  driftThresholdPercent: 5,
  goals: [],
  driftSince: null,
  createdAt: "2026-12-01T00:00:00.000Z",
  updatedAt: "2026-12-01T00:00:00.000Z",
};

describe("PortfolioStocksTab", () => {
  it("lists only the portfolio's stocks, not ones only the linked accounts hold", () => {
    render(
      <PortfolioStocksTab
        portfolio={portfolio}
        linkedAccounts={[account]}
        prices={
          new Map([
            ["KOSPI:A", price(1_000)],
            ["KOSPI:B", price(1_000)],
          ])
        }
        validation={validateAllocations(portfolio.allocations)}
        onAdd={() => {}}
        onEditWeights={() => {}}
      />
    );

    expect(screen.getByText("에이")).toBeTruthy();
    expect(screen.queryByText("비")).toBeNull();
  });
});
