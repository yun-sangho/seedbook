import { describe, expect, it } from "vitest";
import {
  type AccountRecordDetail,
  type AccountValueRecord,
  autoRecordId,
  dailyAutoRecordTime,
  kstMonthRange,
  type PortfolioRecordDetail,
  type PortfolioValueRecord,
  parseAccountValueRecords,
  parseDriftSince,
  parsePortfolioValueRecords,
  parseTotalValueRecords,
  parseValueRecordsRequest,
  recordDate,
  totalValueRecord,
  totalValueRecordsQuery,
  VALUE_RECORDS_PAGE_SIZE,
  valueRecordsQuery,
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
    { kind: "drift_started", portfolioName: "노후" },
    { kind: "drift_ended", portfolioName: "노후" },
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

describe("totalValueRecord", () => {
  it("sums every asset kind into the total value and principal", () => {
    const record = totalValueRecord("2026-12-03", "2026-12-03T14:59:00.000Z", {
      investments: { value: 1_000, principal: 800 },
      savings: { value: 500, principal: 500 },
    });

    expect([record.totalValue, record.principal]).toEqual([1_500, 1_300]);
  });
});

describe("parseTotalValueRecords", () => {
  const valid = {
    date: "2026-12-03",
    occurredAt: "2026-12-03T14:59:00.000Z",
    totalValue: 1_000,
    principal: 800,
    detail: { parts: { investments: { value: 1_000, principal: 800 } } },
  };

  it("keeps well-formed lines in date order", () => {
    const earlier = { ...valid, date: "2026-12-01" };

    expect(parseTotalValueRecords([valid, earlier])?.map((r) => r.date)).toEqual([
      "2026-12-01",
      "2026-12-03",
    ]);
  });

  it("recomputes the totals from the parts instead of trusting the sent totals", () => {
    expect(parseTotalValueRecords([{ ...valid, totalValue: 9, principal: 9 }])).toEqual([valid]);
  });

  it("accepts asset kinds it does not know yet (later apps add them)", () => {
    const parts = {
      investments: { value: 1_000, principal: 800 },
      pension: { value: 5, principal: 5 },
    };

    expect(parseTotalValueRecords([{ ...valid, detail: { parts } }])?.[0]?.totalValue).toBe(1_005);
  });

  it("keeps one line per date (the last one)", () => {
    const later = {
      ...valid,
      detail: { parts: { investments: { value: 2_000, principal: 800 } } },
    };

    expect(parseTotalValueRecords([valid, later])?.map((r) => r.totalValue)).toEqual([2_000]);
  });

  it.each([
    ["a bad date", { ...valid, date: "2026/12/03" }],
    ["a bad time", { ...valid, occurredAt: "어제" }],
    [
      "a non-integer amount",
      { ...valid, detail: { parts: { investments: { value: 1.5, principal: 0 } } } },
    ],
    [
      "a bad asset kind",
      { ...valid, detail: { parts: { "Investments!": { value: 1, principal: 0 } } } },
    ],
    ["no parts", { ...valid, detail: {} }],
  ])("drops a line with %s", (_, line) => {
    expect(parseTotalValueRecords([line])).toEqual([]);
  });

  it("returns null when the value is not a list", () => {
    expect(parseTotalValueRecords({})).toBeNull();
  });
});

describe("value records request", () => {
  const parse = (query: string) => parseValueRecordsRequest(new URLSearchParams(query));
  const CURSOR = { occurredAt: "2026-11-28T01:00:00.000Z", id: ACCOUNT };

  it("reads no `only` as everything and `only=totals` as every total (what the app sent before)", () => {
    expect(parse("")).toBe("all");
    expect(parse("only=totals")).toEqual({ only: "totals", view: "all" });
  });

  it("reads `only=drift` alone as the drift request", () => {
    expect(parse("only=drift")).toEqual({ only: "drift" });
    expect(parse("only=drift&view=monthly")).toBeNull();
  });

  it.each([
    { only: "totals", view: "monthly" },
    { only: "totals", view: "month", month: "2026-11" },
  ] as const)("reads back the totals query it writes ($view)", (request) => {
    expect(parse(totalValueRecordsQuery(request))).toEqual(request);
  });

  it.each([
    { only: "accounts", subjectId: ACCOUNT, view: "monthly" },
    { only: "portfolios", subjectId: null, view: "monthly" },
    { only: "accounts", subjectId: ACCOUNT, view: "month", month: "2026-11" },
    { only: "portfolios", subjectId: PORTFOLIO, view: "month", month: "2026-01" },
    { only: "accounts", subjectId: null, view: "page", before: null, limit: 20 },
    { only: "portfolios", subjectId: PORTFOLIO, view: "page", before: CURSOR, limit: 30 },
  ] as const)("reads back the query it writes ($only, $view)", (request) => {
    expect(parse(valueRecordsQuery(request))).toEqual(request);
  });

  it("takes the default page size without `limit`", () => {
    expect(parse("only=accounts")).toEqual({
      only: "accounts",
      subjectId: null,
      view: "page",
      before: null,
      limit: VALUE_RECORDS_PAGE_SIZE,
    });
  });

  it.each([
    ["an unknown only", "only=stocks"],
    ["the other subject's id", `only=accounts&portfolioId=${PORTFOLIO}`],
    ["an id that is not a uuid", "only=accounts&accountId=abc"],
    ["an unknown view", "only=accounts&view=daily"],
    [
      "a cursor on the monthly view",
      `only=accounts&view=monthly&before=${CURSOR.occurredAt}_${ACCOUNT}`,
    ],
    ["a month view without a month", "only=accounts&view=month"],
    ["a month that is not YYYY-MM", "only=accounts&view=month&month=2026-1"],
    ["month 13", "only=accounts&view=month&month=2026-13"],
    ["a limit on the month view", "only=accounts&view=month&month=2026-11&limit=5"],
    ["a totals month without a month", "only=totals&view=month"],
    ["an unknown totals view", "only=totals&view=page"],
    ["a broken cursor", "only=accounts&before=yesterday_x"],
    ["a cursor time that is not ISO", `only=accounts&before=2026-11-28_${ACCOUNT}`],
    ["a limit of 0", "only=accounts&limit=0"],
    ["a limit over the cap", "only=accounts&limit=101"],
    ["a limit that is not a number", "only=accounts&limit=ten"],
  ])("answers null to %s", (_, query) => {
    expect(parse(query)).toBeNull();
  });
});

describe("kstMonthRange", () => {
  it("spans the KST month from its first midnight to the next month's", () => {
    expect(kstMonthRange("2026-11")).toEqual({
      start: "2026-10-31T15:00:00.000Z",
      end: "2026-11-30T15:00:00.000Z",
    });
  });

  it("rolls December into January", () => {
    expect(kstMonthRange("2026-12").end).toBe("2026-12-31T15:00:00.000Z");
  });
});

describe("parseDriftSince", () => {
  it("keeps well-formed rows and drops the rest", () => {
    expect(
      parseDriftSince([
        { portfolioId: PORTFOLIO.toUpperCase(), driftSince: "2026-11-10" },
        { portfolioId: "not-a-uuid", driftSince: "2026-11-10" },
        { portfolioId: PORTFOLIO, driftSince: "2026-11-10T00:00:00Z" },
        null,
      ])
    ).toEqual([{ portfolioId: PORTFOLIO, driftSince: "2026-11-10" }]);
  });

  it("is null for a non-array", () => {
    expect(parseDriftSince({})).toBeNull();
  });
});
