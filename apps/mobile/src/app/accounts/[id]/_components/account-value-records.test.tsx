import type { AccountValueSnapshot } from "@mobile/features/investments/utils/account-value-history";
import type { AccountValueRecordsState } from "@mobile/features/investments/utils/account-value-records";
import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { AccountValueRecords } from "./account-value-records";

let recordsState: AccountValueRecordsState = { status: "loading" };
let storageMode: "local" | "cloud" = "cloud";

vi.mock("@mobile/features/investments/utils/account-value-records", () => ({
  useAccountValueRecords: () => recordsState,
}));
vi.mock("@mobile/lib/storage-mode", () => ({ getStorageMode: () => storageMode }));

const snapshot = (date: string, totalValue: number): AccountValueSnapshot => ({
  accountId: "a1",
  date,
  totalValue,
  stockValue: totalValue,
  cashValue: 0,
  holdingCount: 1,
  missingPriceCount: 0,
  oldestPriceDate: date,
});

beforeEach(() => {
  storageMode = "cloud";
  recordsState = {
    status: "ready",
    records: [
      snapshot("2026-11-20", 1_200_000),
      snapshot("2026-11-19", 1_150_000),
      snapshot("2026-10-30", 1_000_000),
    ],
  };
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
    expect(screen.queryByText("10/30 기준")).toBeNull();
  });

  it("shows the change from the month before", () => {
    render(<AccountValueRecords accountId="a1" />);

    expect(screen.getByText(/\+20만원/)).toBeTruthy();
  });

  it("switches to the daily list", () => {
    render(<AccountValueRecords accountId="a1" />);

    fireEvent.click(screen.getByRole("button", { name: "월별" }));
    fireEvent.click(screen.getByRole("button", { name: "일별" }));
    expect(screen.queryByText("2026년 11월")).toBeNull();
    expect(screen.getByText("120만원")).toBeTruthy();
    expect(screen.getByText("115만원")).toBeTruthy();
  });

  it("explains cloud records are written after the market closes", () => {
    render(<AccountValueRecords accountId="a1" />);

    expect(screen.getByText("평일 장 마감 뒤 그날 종가로 하루에 한 번 기록돼요.")).toBeTruthy();
  });

  it("explains device records are written when the app opens", () => {
    storageMode = "local";
    render(<AccountValueRecords accountId="a1" />);

    expect(screen.getByText("앱을 열면 자동으로 기록돼요.")).toBeTruthy();
  });

  it("says there are no records yet", () => {
    recordsState = { status: "ready", records: [] };
    render(<AccountValueRecords accountId="a1" />);

    expect(screen.getByText("아직 기록이 없어요.")).toBeTruthy();
  });
});
