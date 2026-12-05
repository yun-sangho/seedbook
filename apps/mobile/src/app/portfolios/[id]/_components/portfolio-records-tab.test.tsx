import type { ValueRecordsState } from "@mobile/features/investments/utils/account-value-records";
import type { PortfolioValueRecord } from "@seedbook/domain/v1/value-record";
import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { PortfolioRecordsTab } from "./portfolio-records-tab";

let recordsState: ValueRecordsState<PortfolioValueRecord> = { status: "loading" };
const asked: unknown[] = [];
const push = vi.fn();

vi.mock("@mobile/features/investments/utils/account-value-records", () => ({
  useMonthlyValueRecords: (subject: unknown) => {
    asked.push(subject);
    return recordsState;
  },
}));

vi.mock("@stackflow/react", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@stackflow/react")>()),
  useFlow: () => ({ push }),
}));

beforeEach(() => {
  asked.length = 0;
  push.mockReset();
  recordsState = { status: "loading" };
});

describe("PortfolioRecordsTab", () => {
  it("says records pile up once an account is linked when nothing is stored yet", () => {
    recordsState = { status: "ready", records: [] };

    render(<PortfolioRecordsTab portfolioId="p1" />);

    expect(screen.getByText("연결한 계좌가 있으면 기록이 쌓여요.")).toBeTruthy();
  });

  it("lists this portfolio's months and opens one when tapped", () => {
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
      ],
    };

    render(<PortfolioRecordsTab portfolioId="p1" />);
    fireEvent.click(screen.getByText("2026년 11월"));

    expect(asked).toContainEqual({ only: "portfolios", id: "p1" });
    expect(screen.getByText("150만원")).toBeTruthy();
    expect(push).toHaveBeenCalledWith("PortfolioRecordsMonth", { id: "p1", month: "2026-11" });
  });
});
