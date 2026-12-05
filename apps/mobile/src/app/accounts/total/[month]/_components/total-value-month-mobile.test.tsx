import type { ValueRecordsState } from "@mobile/features/investments/utils/account-value-records";
import { type TotalValueRecord, totalValueRecord } from "@seedbook/domain/v1/value-record";
import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { TotalValueMonthMobile } from "./total-value-month-mobile";

let recordsState: ValueRecordsState<TotalValueRecord> = { status: "loading" };
const asked: unknown[] = [];

vi.mock("@mobile/features/investments/utils/account-value-records", () => ({
  useTotalValueRecords: (range: unknown) => {
    asked.push(range);
    return recordsState;
  },
}));

const total = (date: string, value: number) =>
  totalValueRecord(date, `${date}T14:59:00.000Z`, { investments: { value, principal: 0 } });

beforeEach(() => {
  asked.length = 0;
  // 날짜 순 — 그달 앞 마지막 날 (10/31) 과 11월 두 날.
  recordsState = {
    status: "ready",
    records: [
      total("2026-10-31", 1_000_000),
      total("2026-11-02", 1_100_000),
      total("2026-11-30", 1_300_000),
    ],
  };
});

describe("TotalValueMonthMobile", () => {
  it("asks for the month's totals", () => {
    render(<TotalValueMonthMobile month="2026-11" />);

    expect(asked).toContainEqual({ view: "month", month: "2026-11" });
  });

  it("shows the month-end total and the change from the month before on top", () => {
    render(<TotalValueMonthMobile month="2026-11" />);

    expect(screen.getByText("1,300,000원")).toBeTruthy();
    expect(screen.getByText(/이전 달보다 \+300,000원/)).toBeTruthy();
  });

  it("lists the month's days latest first with the change from the day before", () => {
    render(<TotalValueMonthMobile month="2026-11" />);

    const days = screen.getAllByText(/11월 \d+일/).map((el) => el.textContent);
    expect(days).toEqual(["11월 30일 (월)", "11월 2일 (월)"]);
    expect(screen.getByText("+20만원 (+18.18%)")).toBeTruthy();
    expect(screen.getByText("+10만원 (+10.00%)")).toBeTruthy();
    expect(screen.queryByText(/수익/)).toBeNull();
    expect(screen.queryByText(/10월 31일/)).toBeNull();
  });

  it("says there are no records when the month has none", () => {
    render(<TotalValueMonthMobile month="2026-09" />);

    expect(screen.getByText("아직 기록이 없어요. 하루에 한 줄씩 남아요.")).toBeTruthy();
  });
});
