import { describe, expect, it } from "vitest";
import {
  type AccountRecordDetail,
  type AccountValueRecord,
  autoRecordId,
  dailyAutoRecordTime,
  type PortfolioRecordDetail,
  type PortfolioValueRecord,
  parseAccountValueRecords,
  parsePortfolioValueRecords,
  recordDate,
} from "./value-record";

const ACCOUNT = "11111111-1111-4111-8111-111111111111";
const PORTFOLIO = "22222222-2222-4222-8222-222222222222";

function accountRecord(detail: AccountRecordDetail): AccountValueRecord {
  return {
    id: "0193a1b2-c3d4-7e5f-8a9b-0c1d2e3f4a5b",
    accountId: ACCOUNT,
    occurredAt: "2026-12-03T05:14:00.000Z",
    totalValue: 12_340_000,
    detail,
  };
}

function portfolioRecord(detail: PortfolioRecordDetail): PortfolioValueRecord {
  return {
    id: "0193a1b2-c3d4-7e5f-8a9b-0c1d2e3f4a5b",
    portfolioId: PORTFOLIO,
    occurredAt: "2026-12-03T05:14:00.000Z",
    totalValue: 12_340_000,
    detail,
  };
}

const names = { accountName: "ISA 계좌", portfolioName: "노후" };
const stock = { market: "KOSPI", ticker: "005930", name: "삼성전자" };

describe("parseAccountValueRecords", () => {
  const every: AccountRecordDetail[] = [
    { kind: "auto", ...names },
    { kind: "account_added", ...names },
    { kind: "account_removed", ...names },
    { kind: "holding_added", ...stock, after: 3, ...names },
    { kind: "holding_removed", ...stock, before: 3, ...names },
    { kind: "quantity_changed", ...stock, before: 3, after: 5.5, ...names },
    { kind: "cash_added", name: "예수금", after: 5_000_000, ...names },
    { kind: "cash_removed", name: "예수금", before: 5_000_000, ...names },
    { kind: "cash_changed", name: "예수금", before: 5_000_000, after: 5_500_000, ...names },
    { kind: "portfolio_linked", ...names },
    { kind: "portfolio_unlinked", ...names },
  ];

  it.each(every.map((detail) => [detail.kind, detail]))(
    "keeps a well-formed %s line",
    (_, detail) => {
      expect(parseAccountValueRecords([accountRecord(detail)])).toEqual([accountRecord(detail)]);
    }
  );

  it("keeps a line of an account not linked to a portfolio", () => {
    const detail: AccountRecordDetail = { kind: "auto", accountName: "ISA", portfolioName: null };

    expect(parseAccountValueRecords([accountRecord(detail)])).toEqual([accountRecord(detail)]);
  });

  it("drops an action that is not on the list", () => {
    const line = accountRecord({ kind: "principal_changed", ...names } as never);

    expect(parseAccountValueRecords([line])).toEqual([]);
  });

  it("drops a line missing a field of its action", () => {
    const line = accountRecord({
      kind: "cash_changed",
      name: "예수금",
      before: 1,
      ...names,
    } as never);

    expect(parseAccountValueRecords([line])).toEqual([]);
  });

  it("leaves out fields that its action does not have", () => {
    const line = accountRecord({ kind: "account_added", ...names, before: 1 } as never);

    expect(parseAccountValueRecords([line])?.[0]?.detail).toEqual({
      kind: "account_added",
      ...names,
    });
  });

  it("drops a line without the account name or with a fractional total", () => {
    expect(
      parseAccountValueRecords([
        accountRecord({ kind: "auto", portfolioName: null } as never),
        { ...accountRecord({ kind: "auto", ...names }), totalValue: 1.5 },
      ])
    ).toEqual([]);
  });

  it("is null when the value is not a list", () => {
    expect(parseAccountValueRecords({ records: [] })).toBe(null);
  });
});

describe("parsePortfolioValueRecords", () => {
  const every: PortfolioRecordDetail[] = [
    { kind: "auto", portfolioName: "노후" },
    { kind: "account_linked", accountName: "ISA 계좌", portfolioName: "노후" },
    { kind: "account_unlinked", accountName: "ISA 계좌", portfolioName: "노후" },
    { kind: "rebalancing_completed", portfolioName: "노후" },
    { kind: "criteria_changed", portfolioName: "노후" },
  ];

  it.each(every.map((detail) => [detail.kind, detail]))(
    "keeps a well-formed %s line",
    (_, detail) => {
      expect(parsePortfolioValueRecords([portfolioRecord(detail)])).toEqual([
        portfolioRecord(detail),
      ]);
    }
  );

  it("drops an account's stock change — the portfolio does not record it", () => {
    const line = portfolioRecord({ kind: "quantity_changed", portfolioName: "노후" } as never);

    expect(parsePortfolioValueRecords([line])).toEqual([]);
  });
});

describe("autoRecordId", () => {
  it("is the same for the same subject and day, and differs across days", () => {
    expect(autoRecordId(ACCOUNT, "2026-12-03")).toBe(autoRecordId(ACCOUNT, "2026-12-03"));
    expect(autoRecordId(ACCOUNT, "2026-12-03")).not.toBe(autoRecordId(ACCOUNT, "2026-12-04"));
    expect(autoRecordId(ACCOUNT, "2026-12-03")).not.toBe(autoRecordId(PORTFOLIO, "2026-12-03"));
  });
});

describe("dailyAutoRecordTime", () => {
  it("is 23:59 KST of the day", () => {
    const time = dailyAutoRecordTime("2026-12-03");

    expect(time).toBe("2026-12-03T14:59:00.000Z");
    expect(recordDate({ occurredAt: time })).toBe("2026-12-03");
  });
});
