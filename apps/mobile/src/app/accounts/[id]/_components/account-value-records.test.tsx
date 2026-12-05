import type { ValueRecordsState } from "@mobile/features/investments/utils/account-value-records";
import type { AccountRecordDetail, AccountValueRecord } from "@seedbook/domain/v1/value-record";
import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { AccountValueRecords } from "./account-value-records";

let recordsState: ValueRecordsState<AccountValueRecord> = { status: "loading" };
const push = vi.fn();

vi.mock("@mobile/features/investments/utils/account-value-records", () => ({
  useMonthlyValueRecords: () => recordsState,
}));

vi.mock("@stackflow/react", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@stackflow/react")>()),
  useFlow: () => ({ push }),
}));

const names = { accountName: "ISA", portfolioName: null };
let seq = 0;
const line = (
  occurredAt: string,
  totalValue: number,
  detail: AccountRecordDetail = { kind: "auto", ...names }
): AccountValueRecord => ({
  id: `0193a1b2-c3d4-7e5f-8a9b-0c1d2e3f4a${String(seq++).padStart(2, "0")}`,
  accountId: "a1",
  occurredAt,
  totalValue,
  detail,
});

beforeEach(() => {
  push.mockReset();
  // 최근부터 (훅이 정렬해 준다).
  recordsState = {
    status: "ready",
    records: [
      line("2026-11-20T05:14:00.000Z", 1_200_000, {
        kind: "cash_changed",
        name: "예수금",
        before: 100_000,
        after: 300_000,
        ...names,
      }),
      line("2026-11-19T14:59:00.000Z", 1_150_000),
      line("2026-10-31T14:59:00.000Z", 1_000_000),
    ],
  };
});

describe("AccountValueRecords", () => {
  it("lists months, newest first", () => {
    render(<AccountValueRecords accountId="a1" />);

    const months = screen.getAllByText(/2026년 1\d월/).map((el) => el.textContent);
    expect(months).toEqual(["2026년 11월", "2026년 10월"]);
    expect(screen.queryByRole("button", { name: "월별" })).toBeNull();
  });

  it("says which day a month's value is from when it is before the month's end", () => {
    render(<AccountValueRecords accountId="a1" />);

    expect(screen.getByText("11/20 기준")).toBeTruthy();
    expect(screen.queryByText("10/31 기준")).toBeNull();
  });

  it("shows the change from the month before", () => {
    render(<AccountValueRecords accountId="a1" />);

    expect(screen.getByText(/\+20만원/)).toBeTruthy();
  });

  it("opens the month's records when a month is tapped", () => {
    render(<AccountValueRecords accountId="a1" />);

    fireEvent.click(screen.getByText("2026년 10월"));
    expect(push).toHaveBeenCalledWith("AccountRecordsMonth", { id: "a1", month: "2026-10" });
  });

  it("says the list shows each month's last record", () => {
    render(<AccountValueRecords accountId="a1" />);

    expect(screen.getByText("달마다 가장 마지막 기록을 보여 줘요.")).toBeTruthy();
  });

  it("says there are no records yet", () => {
    recordsState = { status: "ready", records: [] };
    render(<AccountValueRecords accountId="a1" />);

    expect(screen.getByText("아직 기록이 없어요.")).toBeTruthy();
  });
});
