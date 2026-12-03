import type { ValueRecordsState } from "@mobile/features/investments/utils/account-value-records";
import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { PortfolioRecordsTab } from "./portfolio-records-tab";

let recordsState: ValueRecordsState = { status: "loading" };
const asked: string[] = [];

vi.mock("@mobile/features/portfolio/utils/portfolio-value-records", () => ({
  usePortfolioValueRecords: (portfolioId: string) => {
    asked.push(portfolioId);
    return recordsState;
  },
}));

beforeEach(() => {
  asked.length = 0;
  recordsState = { status: "loading" };
});

describe("PortfolioRecordsTab", () => {
  it("says records pile up after each market close when nothing is stored yet", () => {
    recordsState = { status: "ready", records: [] };

    render(<PortfolioRecordsTab portfolioId="p1" />);

    expect(screen.getByText("기록은 매일 장 마감 뒤에 쌓여요.")).toBeTruthy();
  });

  it("shows the stored totals of this portfolio by day", () => {
    recordsState = {
      status: "ready",
      records: [
        { accountId: "p1", date: "2026-11-20", totalValue: 1_500_000 },
        { accountId: "p1", date: "2026-11-19", totalValue: 1_200_000 },
      ],
    };

    render(<PortfolioRecordsTab portfolioId="p1" />);
    fireEvent.click(screen.getByRole("button", { name: "월별" }));
    fireEvent.click(screen.getByRole("button", { name: "일별" }));

    expect(asked).toContain("p1");
    expect(screen.getByText("150만원")).toBeTruthy();
    expect(screen.getByText("120만원")).toBeTruthy();
  });
});
