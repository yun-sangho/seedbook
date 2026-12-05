import type { InvestmentItem, StockHolding } from "@mobile/features/investments/types/types";
import {
  type StockPricePoint,
  stockPriceKey,
} from "@mobile/features/investments/utils/use-stock-prices";
import { usePortfolioStore } from "@mobile/features/portfolio/stores/portfolio-store";
import type { PortfolioAllocation, PortfolioItem } from "@mobile/features/portfolio/types/types";
import { useRebalancingStore } from "@mobile/features/rebalancing/stores/rebalancing-store";
import type { RebalancingSession } from "@mobile/features/rebalancing/types/types";
import { usePreferencesStore } from "@mobile/lib/preferences-store";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { AccountPortfolioTab } from "./account-portfolio-tab";

const push = vi.fn();
vi.mock("@stackflow/react", () => ({ useFlow: () => ({ push }) }));

function holding(ticker: string, quantity: number): StockHolding {
  return { id: ticker, market: "KOSPI", ticker, name: `종목${ticker}`, quantity };
}

const account: InvestmentItem = {
  id: "acc-1",
  accountName: "내 ISA",
  country: "KR",
  accountKind: "isa",
  principal: 0,
  holdings: [holding("A", 60), holding("B", 40)],
  cashItems: [],
  color: "#000",
};

function allocation(ticker: string, targetPercent: number): PortfolioAllocation {
  return { id: ticker, market: "KOSPI", ticker, name: `종목${ticker}`, targetPercent };
}

function portfolio(partial: Partial<PortfolioItem> = {}): PortfolioItem {
  return {
    id: "p1",
    name: "안정형",
    color: "#111",
    allocations: [allocation("A", 50), allocation("B", 50)],
    accountIds: ["acc-1"],
    driftMode: "absolute",
    driftThresholdPercent: 5,
    goals: [],
    driftSince: null,
    createdAt: "",
    updatedAt: "",
    ...partial,
  };
}

const price = (close: number): StockPricePoint => ({
  close,
  date: "2026-11-27",
  asOf: "2026-11-27T06:30:00.000Z",
  kind: "close",
});
const prices = new Map([
  [stockPriceKey("KOSPI", "A"), price(1000)],
  [stockPriceKey("KOSPI", "B"), price(1000)],
]);

afterEach(() => {
  usePortfolioStore.setState({ portfolios: [] });
  useRebalancingStore.setState({ sessions: [] });
  usePreferencesStore.setState({ portfolioStockSortOption: "driftDesc" });
  push.mockClear();
});

describe("AccountPortfolioTab", () => {
  it("shows the linked portfolio and how far it is off", () => {
    usePortfolioStore.setState({ portfolios: [portfolio()] });
    render(<AccountPortfolioTab account={account} prices={prices} />);

    // 벗어난 개수는 포트폴리오 행이 아니라 정렬 버튼이 있는 줄에.
    const row = screen.getByRole("button", { name: /안정형/ });
    expect(within(row).queryByText("기준 벗어남 2개")).toBeNull();
    const count = screen.getByText("기준 벗어남 2개");
    expect(count.closest("div")?.textContent).toContain("기준에서 먼 순");
  });

  it("says every stock is inside the rule in the same place, in a neutral color", () => {
    usePortfolioStore.setState({ portfolios: [portfolio({ driftThresholdPercent: 20 })] });
    render(<AccountPortfolioTab account={account} prices={prices} />);

    const ok = screen.getByText("모두 기준 안이에요");
    expect(ok.className).not.toContain("text-fg-warning");
    expect(ok.closest("div")?.textContent).toContain("기준에서 먼 순");
    expect(screen.queryByText(/기준 벗어남/)).toBeNull();
  });

  it("does not say inside the rule while a rebalancing is in progress", () => {
    usePortfolioStore.setState({ portfolios: [portfolio({ driftThresholdPercent: 20 })] });
    useRebalancingStore.setState({
      sessions: [
        {
          id: "s1",
          status: "in_progress",
          accounts: [{ accountId: "acc-1" }],
        } as unknown as RebalancingSession,
      ],
    });
    render(<AccountPortfolioTab account={account} prices={prices} />);

    expect(screen.queryByText("모두 기준 안이에요")).toBeNull();
    expect(screen.queryByText(/기준 벗어남/)).toBeNull();
  });

  it("does not say inside the rule when prices are unknown", () => {
    usePortfolioStore.setState({ portfolios: [portfolio({ driftThresholdPercent: 20 })] });
    render(<AccountPortfolioTab account={account} prices={new Map()} />);

    expect(screen.queryByText("모두 기준 안이에요")).toBeNull();
  });

  it("does not say inside the rule when there is nothing to weigh", () => {
    usePortfolioStore.setState({ portfolios: [portfolio({ driftThresholdPercent: 20 })] });
    render(
      <AccountPortfolioTab account={{ ...account, holdings: [], cashItems: [] }} prices={prices} />
    );

    expect(screen.queryByText("모두 기준 안이에요")).toBeNull();
  });

  it("compares each stock's target and current weight", () => {
    usePortfolioStore.setState({ portfolios: [portfolio()] });
    render(<AccountPortfolioTab account={account} prices={prices} />);

    expect(screen.getByText("비중 50.0% · 지금 60.0%")).toBeTruthy();
    expect(screen.getByText("비중 50.0% · 지금 40.0%")).toBeTruthy();
  });

  it("opens the portfolio", () => {
    usePortfolioStore.setState({ portfolios: [portfolio()] });
    render(<AccountPortfolioTab account={account} prices={prices} />);

    fireEvent.click(screen.getByRole("button", { name: /안정형/ }));
    expect(push).toHaveBeenCalledWith("PortfolioDetail", { id: "p1" });
  });

  it("goes to this account's rebalancing", () => {
    usePortfolioStore.setState({ portfolios: [portfolio()] });
    render(<AccountPortfolioTab account={account} prices={prices} />);

    fireEvent.click(screen.getByRole("button", { name: "리밸런싱 하러 가기" }));
    expect(push).toHaveBeenCalledWith("RebalancingDetail", { id: "acc-1" });
  });

  it("goes to the rebalancing in progress instead", () => {
    usePortfolioStore.setState({ portfolios: [portfolio()] });
    useRebalancingStore.setState({
      sessions: [
        {
          id: "s1",
          status: "in_progress",
          accounts: [{ accountId: "acc-1" }],
        } as unknown as RebalancingSession,
      ],
    });
    render(<AccountPortfolioTab account={account} prices={prices} />);

    fireEvent.click(screen.getByRole("button", { name: "진행 중인 리밸런싱 보기" }));
    expect(push).toHaveBeenCalledWith("RebalancingSession", { id: "s1" });
  });

  it("asks for prices before comparing weights", () => {
    usePortfolioStore.setState({ portfolios: [portfolio()] });
    render(<AccountPortfolioTab account={account} prices={new Map()} />);

    expect(screen.getByText("종목 시세를 모두 알아야 비중을 계산할 수 있어요.")).toBeTruthy();
  });

  it("says the portfolio has no target weights", () => {
    usePortfolioStore.setState({ portfolios: [portfolio({ allocations: [] })] });
    render(<AccountPortfolioTab account={account} prices={prices} />);

    expect(screen.getByText("목표 비중이 없어요")).toBeTruthy();
  });

  it("links a portfolio when none is linked", () => {
    usePortfolioStore.setState({ portfolios: [portfolio({ accountIds: [] })] });
    render(<AccountPortfolioTab account={account} prices={prices} />);

    expect(screen.getByText("연결된 포트폴리오가 없어요")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "포트폴리오 연결하기" }));
    fireEvent.click(screen.getByRole("button", { name: /안정형/ }));
    expect(usePortfolioStore.getState().portfolios[0]?.accountIds).toEqual(["acc-1"]);
  });

  it("opens portfolio create with this account picked when there is no portfolio", () => {
    render(<AccountPortfolioTab account={account} prices={prices} />);

    expect(screen.queryByRole("button", { name: "포트폴리오 연결하기" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "포트폴리오 만들기" }));
    // 만들기 단계에서 끝까지 가야 만든다 — 누르기만 해서는 빈 포트폴리오가 생기지 않는다.
    expect(usePortfolioStore.getState().portfolios).toEqual([]);
    expect(push).toHaveBeenCalledWith("PortfolioNew", { account: "acc-1" });
  });

  it("shows a sort control instead of the rule line", () => {
    usePortfolioStore.setState({ portfolios: [portfolio()] });
    render(<AccountPortfolioTab account={account} prices={prices} />);

    expect(screen.queryByText(/^기준:/)).toBeNull();
    expect(screen.getByRole("button", { name: /기준에서 먼 순/ })).toBeTruthy();
  });

  it("sorts the weight rows by name", () => {
    usePreferencesStore.setState({ portfolioStockSortOption: "nameDesc" });
    usePortfolioStore.setState({ portfolios: [portfolio()] });
    render(<AccountPortfolioTab account={account} prices={prices} />);

    const names = screen.getAllByText(/^종목[AB]$/).map((el) => el.textContent);
    expect(names).toEqual(["종목B", "종목A"]);
  });
});

describe("AccountPortfolioTab 연결", () => {
  it("does not let the account be linked to a portfolio missing some of its stocks", () => {
    usePortfolioStore.setState({
      portfolios: [
        portfolio({ id: "p1", name: "안정형", accountIds: [] }),
        portfolio({
          id: "p2",
          name: "공격형",
          accountIds: [],
          allocations: [allocation("A", 100)],
        }),
      ],
    });
    render(<AccountPortfolioTab account={account} prices={prices} />);
    fireEvent.click(screen.getByRole("button", { name: "포트폴리오 연결하기" }));

    expect((screen.getByRole("button", { name: /안정형/ }) as HTMLButtonElement).disabled).toBe(
      false
    );
    const blocked = screen.getByRole("button", { name: /공격형/ }) as HTMLButtonElement;
    expect(blocked.disabled).toBe(true);
    expect(within(blocked).getByText("포트폴리오에 없는 종목 1개")).toBeTruthy();
  });
});
