import type { ValueRecordsState } from "@mobile/features/investments/utils/account-value-records";
import type { AccountRecordDetail, AccountValueRecord } from "@seedbook/domain/v1/value-record";
import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { AccountRecordsMonthMobile } from "./value-records-month";

let recordsState: ValueRecordsState<AccountValueRecord> = { status: "loading" };
const asked: unknown[] = [];

vi.mock("@mobile/features/investments/utils/account-value-records", () => ({
  useMonthValueRecords: (subject: unknown, month: string) => {
    asked.push([subject, month]);
    return recordsState;
  },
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
  asked.length = 0;
  // 최근부터 — 11월 두 줄과 그 앞 마지막 줄 (10/31).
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

describe("AccountRecordsMonthMobile", () => {
  it("asks for the account's month", () => {
    render(<AccountRecordsMonthMobile id="a1" month="2026-11" />);

    expect(asked).toContainEqual([{ only: "accounts", id: "a1" }, "2026-11"]);
  });

  it("shows the month's last value and the change from the month before on top", () => {
    render(<AccountRecordsMonthMobile id="a1" month="2026-11" />);

    expect(screen.getByText("1,200,000원 · 11/20 기준")).toBeTruthy();
    expect(screen.getByText(/이전 달보다 \+200,000원/)).toBeTruthy();
  });

  it("lists every line of the month without the line before it", () => {
    render(<AccountRecordsMonthMobile id="a1" month="2026-11" />);

    expect(screen.getByText("예수금 10만원 → 30만원")).toBeTruthy();
    // 자동 반영 줄은 날짜와 금액만.
    expect(screen.getByText("11월 19일 (목)")).toBeTruthy();
    expect(screen.queryByText("자동 반영")).toBeNull();
    expect(screen.queryByText("100만원")).toBeNull();
  });

  it("says there are no records when the month has none", () => {
    render(<AccountRecordsMonthMobile id="a1" month="2026-09" />);

    expect(screen.getByText("아직 기록이 없어요.")).toBeTruthy();
  });
});
