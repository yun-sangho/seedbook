import type { ValuedAccount } from "@mobile/features/investments/types/types";
import type { LinkedPortfolioStatus } from "@mobile/features/portfolio/utils/linked-portfolio-status";
import { useRebalancingStore } from "@mobile/features/rebalancing/stores/rebalancing-store";
import type { RebalancingSession } from "@mobile/features/rebalancing/types/types";
import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { AccountSummaryCard } from "./account-summary-card";

const push = vi.fn();
vi.mock("@stackflow/react", () => ({ useFlow: () => ({ push }) }));

const account = {
  id: "a1",
  accountName: "내 ISA",
  country: "KR",
  accountKind: "isa",
  color: "#ff0000",
  principal: 1_000_000,
  value: 1_100_000,
} as unknown as ValuedAccount;

function linked(partial: Partial<LinkedPortfolioStatus> = {}): LinkedPortfolioStatus {
  return {
    portfolioId: "p1",
    name: "안정형",
    color: "#111",
    state: "ok",
    breachedCount: 0,
    maxAbsGapPercent: 0,
    ...partial,
  };
}

function row() {
  return screen.getByRole("button", { name: /내 ISA/ });
}

afterEach(() => {
  useRebalancingStore.setState({ sessions: [] });
  push.mockClear();
});

describe("AccountSummaryCard", () => {
  it("shows only the name when no portfolio is linked", () => {
    render(<AccountSummaryCard item={account} linkedPortfolio={null} />);

    expect(row().textContent).not.toContain("ISA 계좌");
    expect(screen.queryByText("연결된 포트폴리오 없음")).toBeNull();
  });

  it("shows only the name for a linked account within its weights", () => {
    render(<AccountSummaryCard item={account} linkedPortfolio={linked()} />);

    expect(row().textContent).not.toContain("ISA 계좌");
    expect(row().textContent).not.toContain("안정형");
    expect(row().textContent).not.toContain("기준 안");
  });

  it("adds a warning when the linked portfolio is off its weights", () => {
    render(
      <AccountSummaryCard item={account} linkedPortfolio={linked({ state: "needs-rebalancing" })} />
    );

    expect(screen.getByText("기준 벗어남").className).toContain("text-fg-warning");
    expect(row().textContent).not.toContain("안정형");
  });

  it("says rebalancing is in progress instead of the warning", () => {
    useRebalancingStore.setState({
      sessions: [
        {
          id: "s1",
          status: "in_progress",
          accounts: [{ accountId: "a1" }],
        } as unknown as RebalancingSession,
      ],
    });
    render(
      <AccountSummaryCard item={account} linkedPortfolio={linked({ state: "needs-rebalancing" })} />
    );

    expect(screen.getByText("리밸런싱 진행 중")).toBeTruthy();
    expect(screen.queryByText("기준 벗어남")).toBeNull();
  });

  it("has no color dot and no separate portfolio shortcut", () => {
    const { container } = render(<AccountSummaryCard item={account} linkedPortfolio={linked()} />);

    expect(container.querySelector('[style*="background-color"]')).toBeNull();
    expect(screen.getAllByRole("button")).toHaveLength(1);
  });

  it("opens the account detail", () => {
    render(<AccountSummaryCard item={account} linkedPortfolio={linked()} />);

    fireEvent.click(row());
    expect(push).toHaveBeenCalledWith("AccountDetail", { id: "a1" });
  });
});
