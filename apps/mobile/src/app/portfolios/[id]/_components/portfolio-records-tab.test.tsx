import type { AccountValueSnapshot } from "@mobile/features/investments/utils/account-value-history";
import type { AccountValueRecordsState } from "@mobile/features/investments/utils/account-value-records";
import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { PortfolioRecordsTab } from "./portfolio-records-tab";

let recordsState: AccountValueRecordsState = { status: "loading" };

vi.mock("@mobile/features/investments/utils/account-value-records", async (importOriginal) => ({
  ...(await importOriginal<object>()),
  useAccountValueRecords: () => recordsState,
}));

const snapshot = (accountId: string, date: string, totalValue: number): AccountValueSnapshot => ({
  accountId,
  date,
  totalValue,
  stockValue: totalValue,
  cashValue: 0,
  holdingCount: 1,
  missingPriceCount: 0,
  oldestPriceDate: date,
});

beforeEach(() => {
  recordsState = {
    status: "ready",
    records: [
      snapshot("a1", "2026-11-20", 1_000_000),
      snapshot("a2", "2026-11-20", 500_000),
      snapshot("other", "2026-11-20", 9_000_000),
    ],
  };
});

describe("PortfolioRecordsTab", () => {
  it("says no account is linked when none is", () => {
    render(<PortfolioRecordsTab portfolioId="p1" linkedAccountIds={[]} />);

    expect(screen.getByText("연결된 계좌가 없어요.")).toBeTruthy();
  });

  it("shows the linked accounts' records added by day", () => {
    render(<PortfolioRecordsTab portfolioId="p1" linkedAccountIds={["a1", "a2"]} />);

    fireEvent.click(screen.getByRole("button", { name: "월별" }));
    fireEvent.click(screen.getByRole("button", { name: "일별" }));
    expect(screen.getByText("150만원")).toBeTruthy();
  });

  it("explains the records follow the accounts linked now", () => {
    render(<PortfolioRecordsTab portfolioId="p1" linkedAccountIds={["a1"]} />);

    expect(screen.getByText("지금 연결된 계좌들의 기록을 더했어요.")).toBeTruthy();
  });
});
