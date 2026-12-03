import { uuidv7 } from "@seedbook/domain";
import type { RecordChange } from "@server/sync/v2/record-repo";
import { describe, expect, it } from "vitest";
import { eventsFromChanges } from "./value-events";

const ACCOUNT = "11111111-1111-4111-8111-111111111111";
const PORTFOLIO = "22222222-2222-4222-8222-222222222222";
const OTHER_PORTFOLIO = "33333333-3333-4333-8333-333333333333";
const NOW = new Date("2026-12-03T03:00:00.000Z");

const context = {
  date: "2026-12-03",
  occurredAt: NOW,
  portfolioOf: (accountId: string) => (accountId === ACCOUNT ? PORTFOLIO : null),
  totalOf: (accountId: string) => (accountId === ACCOUNT ? 500_000 : null),
  newId: uuidv7,
};

const change = (c: Partial<RecordChange> & Pick<RecordChange, "type" | "op">): RecordChange => ({
  id: "44444444-4444-4444-8444-444444444444",
  parentId: ACCOUNT,
  before: null,
  changed: {},
  ...c,
});

const summary = (changes: RecordChange[]) =>
  eventsFromChanges(changes, context).map(({ kind, name, before, after }) => ({
    kind,
    name,
    before,
    after,
  }));

describe("eventsFromChanges", () => {
  it("names the stock added, with its quantity, the account's portfolio and total", () => {
    const [event] = eventsFromChanges(
      [
        change({
          type: "holding",
          op: "create",
          changed: { market: "KOSPI", ticker: "005930", name: "삼성전자", quantity: 3 },
        }),
      ],
      context
    );
    expect(event).toMatchObject({
      accountId: ACCOUNT,
      portfolioId: PORTFOLIO,
      date: "2026-12-03",
      occurredAt: NOW.toISOString(),
      kind: "holding_added",
      market: "KOSPI",
      ticker: "005930",
      name: "삼성전자",
      before: null,
      after: 3,
      totalValue: 500_000,
    });
  });

  it("records a quantity change with the quantity before and after", () => {
    expect(
      summary([
        change({
          type: "holding",
          op: "patch",
          before: { market: "KOSPI", ticker: "005930", name: "삼성전자", quantity: 3 },
          changed: { quantity: 5 },
        }),
      ])
    ).toEqual([{ kind: "quantity_changed", name: "삼성전자", before: 3, after: 5 }]);
  });

  it("records a removed stock with the quantity it had", () => {
    expect(
      summary([
        change({
          type: "holding",
          op: "delete",
          before: { market: "KOSPI", ticker: "005930", name: "삼성전자", quantity: 3 },
        }),
      ])
    ).toEqual([{ kind: "holding_removed", name: "삼성전자", before: 3, after: null }]);
  });

  it("ignores a holding edit that does not change the quantity (a name refresh)", () => {
    expect(
      summary([
        change({
          type: "holding",
          op: "patch",
          before: { market: "KOSPI", ticker: "005930", name: "삼성전자", quantity: 3 },
          changed: { name: "삼성전자보통주" },
        }),
      ])
    ).toEqual([]);
  });

  it("records cash added, changed and removed with the item's label and amounts", () => {
    expect(
      summary([
        change({ type: "cash", op: "create", changed: { label: "예수금", amount: 1_000 } }),
        change({
          type: "cash",
          op: "patch",
          before: { label: "예수금", amount: 1_000 },
          changed: { amount: 2_000 },
        }),
        change({ type: "cash", op: "delete", before: { label: "CMA", amount: 300 } }),
      ])
    ).toEqual([
      { kind: "cash_added", name: "예수금", before: null, after: 1_000 },
      { kind: "cash_changed", name: "예수금", before: 1_000, after: 2_000 },
      { kind: "cash_removed", name: "CMA", before: 300, after: null },
    ]);
  });

  it("records an account added and removed, with the portfolio it was linked to", () => {
    const events = eventsFromChanges(
      [
        change({
          type: "account",
          op: "create",
          id: ACCOUNT,
          parentId: null,
          changed: { accountName: "연금", portfolioId: PORTFOLIO, principal: 0 },
        }),
        change({
          type: "account",
          op: "delete",
          id: ACCOUNT,
          parentId: null,
          before: { accountName: "연금", portfolioId: OTHER_PORTFOLIO },
        }),
      ],
      context
    );
    expect(events.map((e) => [e.kind, e.portfolioId, e.name, e.totalValue])).toEqual([
      ["account_added", PORTFOLIO, "연금", 500_000],
      ["account_removed", OTHER_PORTFOLIO, "연금", null],
    ]);
  });

  it("records moving an account between portfolios as unlinked then linked", () => {
    const events = eventsFromChanges(
      [
        change({
          type: "account",
          op: "patch",
          id: ACCOUNT,
          parentId: null,
          before: { accountName: "연금", portfolioId: OTHER_PORTFOLIO },
          changed: { portfolioId: PORTFOLIO },
        }),
      ],
      context
    );
    expect(events.map((e) => [e.kind, e.portfolioId])).toEqual([
      ["portfolio_unlinked", OTHER_PORTFOLIO],
      ["portfolio_linked", PORTFOLIO],
    ]);
  });

  it("does not record account edits that do not change the value (principal, name)", () => {
    expect(
      summary([
        change({
          type: "account",
          op: "patch",
          id: ACCOUNT,
          parentId: null,
          before: { accountName: "연금", portfolioId: null, principal: 0 },
          changed: { principal: 1_000_000, accountName: "연금저축" },
        }),
      ])
    ).toEqual([]);
  });

  it("ignores records that do not hold value (settings, goals, portfolios)", () => {
    expect(
      summary([
        change({ type: "settings", op: "patch", changed: { accountSortOption: "nameAsc" } }),
        change({ type: "portfolio", op: "delete", parentId: null }),
      ])
    ).toEqual([]);
  });

  it("gives events from one push ids in the order they happened (they share a time)", () => {
    const descending = ["c", "b", "a"].map((x) => `00000000-0000-7000-8000-00000000000${x}`);
    const events = eventsFromChanges(
      [
        change({ type: "cash", op: "create", changed: { label: "예수금", amount: 1 } }),
        change({ type: "cash", op: "create", changed: { label: "CMA", amount: 2 } }),
        change({ type: "cash", op: "create", changed: { label: "MMF", amount: 3 } }),
      ],
      { ...context, newId: () => descending.shift() as string }
    );
    const ids = events.map((e) => e.id);
    expect(ids).toEqual([...ids].sort());
  });
});
