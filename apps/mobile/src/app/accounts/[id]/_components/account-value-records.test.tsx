import type {
  PageState,
  ValueRecordsState,
} from "@mobile/features/investments/utils/account-value-records";
import type { AccountRecordDetail, AccountValueRecord } from "@seedbook/domain/v1/value-record";
import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { AccountValueRecords } from "./account-value-records";

let recordsState: ValueRecordsState<AccountValueRecord> = { status: "loading" };
let pageState: PageState<AccountValueRecord> = { status: "loading" };
const loadMore = vi.fn();
/** "전체" 쪽 받기가 켜졌는지 (렌더마다). */
const pagedEnabled: boolean[] = [];

vi.mock("@mobile/features/investments/utils/account-value-records", () => ({
  useMonthlyValueRecords: () => recordsState,
  usePagedValueRecords: (_subject: unknown, enabled: boolean) => {
    pagedEnabled.push(enabled);
    return { ...pageState, loadMore };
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
  pagedEnabled.length = 0;
  loadMore.mockReset();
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
  pageState = { status: "ready", records: recordsState.records, hasMore: false, more: "idle" };
});

describe("AccountValueRecords", () => {
  it("opens on the monthly view, newest month first", () => {
    render(<AccountValueRecords accountId="a1" />);

    expect(screen.getByRole("button", { name: "월별" })).toBeTruthy();
    const months = screen.getAllByText(/2026년 1\d월/).map((el) => el.textContent);
    expect(months).toEqual(["2026년 11월", "2026년 10월"]);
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

  it("lists every line with what changed and the total after it", () => {
    render(<AccountValueRecords accountId="a1" />);

    fireEvent.click(screen.getByRole("button", { name: "월별" }));
    fireEvent.click(screen.getByRole("button", { name: "전체" }));
    expect(screen.queryByText("2026년 11월")).toBeNull();
    expect(screen.getByText("예수금 10만원 → 30만원")).toBeTruthy();
    expect(screen.getAllByText("자동 반영")).toHaveLength(2);
    expect(screen.getByText("120만원")).toBeTruthy();
  });

  it("reads the all view's pages only once it is shown", () => {
    render(<AccountValueRecords accountId="a1" />);
    expect(pagedEnabled.every((enabled) => !enabled)).toBe(true);

    fireEvent.click(screen.getByRole("button", { name: "월별" }));
    fireEvent.click(screen.getByRole("button", { name: "전체" }));
    expect(pagedEnabled.at(-1)).toBe(true);
  });

  it("shows a loading end while more lines follow", () => {
    if (pageState.status === "ready") pageState = { ...pageState, hasMore: true };
    render(<AccountValueRecords accountId="a1" />);

    fireEvent.click(screen.getByRole("button", { name: "월별" }));
    fireEvent.click(screen.getByRole("button", { name: "전체" }));
    expect(screen.getByLabelText("데이터를 불러오는 중...")).toBeTruthy();
  });

  it("offers a retry when the next page fails", () => {
    if (pageState.status === "ready") pageState = { ...pageState, hasMore: true, more: "error" };
    render(<AccountValueRecords accountId="a1" />);

    fireEvent.click(screen.getByRole("button", { name: "월별" }));
    fireEvent.click(screen.getByRole("button", { name: "전체" }));
    fireEvent.click(screen.getByRole("button", { name: "다시 시도" }));
    expect(loadMore).toHaveBeenCalled();
  });

  it("says the monthly view shows each month's last record", () => {
    render(<AccountValueRecords accountId="a1" />);

    expect(screen.getByText("달마다 가장 마지막 기록을 보여 줘요.")).toBeTruthy();
    expect(screen.queryByText("모든 기록을 보여 줘요.")).toBeNull();
  });

  it("says the all view shows every record once switched", () => {
    render(<AccountValueRecords accountId="a1" />);

    fireEvent.click(screen.getByRole("button", { name: "월별" }));
    fireEvent.click(screen.getByRole("button", { name: "전체" }));
    expect(screen.getByText("모든 기록을 보여 줘요.")).toBeTruthy();
    expect(screen.queryByText("달마다 가장 마지막 기록을 보여 줘요.")).toBeNull();
  });

  it("says there are no records yet", () => {
    recordsState = { status: "ready", records: [] };
    render(<AccountValueRecords accountId="a1" />);

    expect(screen.getByText("아직 기록이 없어요.")).toBeTruthy();
  });
});
