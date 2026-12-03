import type { PortfolioValueRecordsState } from "@mobile/features/investments/utils/account-value-records";
import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { PortfolioRecordsTab } from "./portfolio-records-tab";

let recordsState: PortfolioValueRecordsState = { status: "loading" };
const asked: string[] = [];

vi.mock("@mobile/features/investments/utils/account-value-records", () => ({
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
  it("says records pile up once an account is linked when nothing is stored yet", () => {
    recordsState = { status: "ready", records: [] };

    render(<PortfolioRecordsTab portfolioId="p1" />);

    expect(screen.getByText("연결한 계좌가 있으면 기록이 쌓여요.")).toBeTruthy();
  });

  it("lists this portfolio's lines with what happened and the total after it", () => {
    recordsState = {
      status: "ready",
      records: [
        {
          id: "0193a1b2-c3d4-7e5f-8a9b-0c1d2e3f4a52",
          portfolioId: "p1",
          occurredAt: "2026-11-20T05:00:00.000Z",
          totalValue: 1_500_000,
          detail: { kind: "rebalancing_completed", portfolioName: "노후" },
        },
        {
          id: "0193a1b2-c3d4-7e5f-8a9b-0c1d2e3f4a51",
          portfolioId: "p1",
          occurredAt: "2026-11-19T05:00:00.000Z",
          totalValue: 1_200_000,
          detail: { kind: "account_linked", accountName: "ISA 계좌", portfolioName: "노후" },
        },
      ],
    };

    render(<PortfolioRecordsTab portfolioId="p1" />);
    fireEvent.click(screen.getByRole("button", { name: "월별" }));
    fireEvent.click(screen.getByRole("button", { name: "전체" }));

    expect(asked).toContain("p1");
    expect(screen.getByText("리밸런싱 완료")).toBeTruthy();
    expect(screen.getByText("ISA 계좌 연결")).toBeTruthy();
    expect(screen.getByText("150만원")).toBeTruthy();
    expect(screen.getByText("120만원")).toBeTruthy();
  });

  it("says which records each view shows", () => {
    recordsState = {
      status: "ready",
      records: [
        {
          id: "0193a1b2-c3d4-7e5f-8a9b-0c1d2e3f4a53",
          portfolioId: "p1",
          occurredAt: "2026-11-20T05:00:00.000Z",
          totalValue: 1_500_000,
          detail: { kind: "rebalancing_completed", portfolioName: "노후" },
        },
      ],
    };

    render(<PortfolioRecordsTab portfolioId="p1" />);
    expect(screen.getByText("달마다 가장 마지막 기록을 보여 줘요.")).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "월별" }));
    fireEvent.click(screen.getByRole("button", { name: "전체" }));
    expect(screen.getByText("모든 기록을 보여 줘요.")).toBeTruthy();
  });
});
