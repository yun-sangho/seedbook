import { describe, expect, it } from "vitest";
import {
  type AccountValueEventPayload,
  parseValueEventPayloads,
} from "./account-value-event-record";

const EVENT: AccountValueEventPayload = {
  id: "0193a1b2-c3d4-7e5f-8a9b-0c1d2e3f4a5b",
  accountId: "11111111-1111-4111-8111-111111111111",
  portfolioId: null,
  date: "2026-12-03",
  occurredAt: "2026-12-03T12:00:00.000Z",
  kind: "quantity_changed",
  market: "KOSPI",
  ticker: "005930",
  name: "삼성전자",
  before: 3,
  after: 5,
  totalValue: 350_000,
};

describe("parseValueEventPayloads", () => {
  it("keeps well-formed events", () => {
    expect(parseValueEventPayloads([EVENT])).toEqual([EVENT]);
  });

  it("is null when the value is not a list", () => {
    expect(parseValueEventPayloads({ events: [] })).toBe(null);
  });

  it("drops events with a bad id, date, time or number", () => {
    expect(
      parseValueEventPayloads([
        { ...EVENT, id: "x" },
        { ...EVENT, date: "2026-13-01" },
        { ...EVENT, occurredAt: "yesterday" },
        { ...EVENT, before: Number.NaN },
        { ...EVENT, totalValue: 1.5 },
      ])
    ).toEqual([]);
  });

  it("keeps an event kind it does not know (a newer app may add kinds)", () => {
    expect(parseValueEventPayloads([{ ...EVENT, kind: "holding_renamed" }])).toHaveLength(1);
  });

  it("fills missing optional fields with null", () => {
    const { market, ticker, name, before, after, totalValue, portfolioId, ...required } = EVENT;
    expect(parseValueEventPayloads([required])).toEqual([
      {
        ...required,
        portfolioId: null,
        market: null,
        ticker: null,
        name: null,
        before: null,
        after: null,
        totalValue: null,
      },
    ]);
  });
});
