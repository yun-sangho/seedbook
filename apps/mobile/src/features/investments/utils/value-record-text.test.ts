import { describe, expect, it } from "vitest";
import { accountRecordTitle, portfolioRecordTitle } from "./value-record-text";

const names = { accountName: "ISA 계좌", portfolioName: "노후" };
const stock = { market: "KOSPI", ticker: "005930", name: "삼성전자" };

describe("accountRecordTitle", () => {
  it.each([
    [{ kind: "auto", ...names } as const, "자동 반영"],
    [
      { kind: "quantity_changed", ...stock, before: 3, after: 5, ...names } as const,
      "삼성전자 3주 → 5주",
    ],
    [{ kind: "holding_added", ...stock, after: 1.5, ...names } as const, "삼성전자 1.5주 추가"],
    [
      {
        kind: "cash_changed",
        name: "예수금",
        before: 5_000_000,
        after: 5_500_000,
        ...names,
      } as const,
      "예수금 500만원 → 550만원",
    ],
    [{ kind: "portfolio_linked", ...names } as const, "노후에 연결"],
  ])("describes %o", (detail, title) => {
    expect(accountRecordTitle(detail)).toBe(title);
  });
});

describe("portfolioRecordTitle", () => {
  it("names the account linked with its name of the moment", () => {
    expect(
      portfolioRecordTitle({
        kind: "account_linked",
        accountName: "ISA 계좌",
        portfolioName: "노후",
      })
    ).toBe("ISA 계좌 연결");
  });

  it("describes a completed rebalancing and a criteria change", () => {
    expect(portfolioRecordTitle({ kind: "rebalancing_completed", portfolioName: "노후" })).toBe(
      "리밸런싱 완료"
    );
    expect(portfolioRecordTitle({ kind: "criteria_changed", portfolioName: "노후" })).toBe(
      "기준 변경"
    );
  });
});
