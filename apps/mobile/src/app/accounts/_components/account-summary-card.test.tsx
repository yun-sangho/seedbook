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

    expect(screen.getByRole("img", { name: "기준 벗어남" })).toBeTruthy();
    expect(row().textContent).not.toContain("기준 벗어남");
    expect(row().textContent).not.toContain("안정형");
  });

  it.each([
    ["without spaces", "연금저축계좌12312312312312312312312312312"],
    ["with spaces", "아주 긴 이름의 일반 투자 계좌 노후 대비 장기 투자용"],
  ])("keeps the amount visible next to a long name %s", (_, accountName) => {
    const longName = { ...account, accountName };
    render(
      <AccountSummaryCard
        item={longName as ValuedAccount}
        linkedPortfolio={linked({ state: "needs-rebalancing" })}
      />
    );

    // 이름은 남는 폭에서 말줄임하고, 금액·뱃지는 줄어들지 않는다. 행 버튼이 이름 길이만큼 늘어나지 않아야 한다.
    expect(screen.getByRole("button").className).toContain("min-w-0");
    expect(screen.getByRole("button").style.alignItems).toBe("stretch");
    expect(screen.getByText(longName.accountName).className).toContain("truncate");
    expect(screen.getByText("110만원").closest("[data-amount]")?.className).toContain("shrink-0");
    expect(
      screen.getByRole("img", { name: "기준 벗어남" }).closest("[data-name]")?.className
    ).toContain("min-w-0");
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
