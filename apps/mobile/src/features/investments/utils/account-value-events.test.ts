import { uuidv7 } from "@seedbook/domain";
import { describe, expect, it } from "vitest";
import {
  type BaselineAccount,
  diffBaselines,
  projectBaseline,
  type ValueBaseline,
} from "./account-value-events";

const A = "11111111-1111-4111-8111-111111111111";
const B = "22222222-2222-4222-8222-222222222222";
const P1 = "33333333-3333-4333-8333-333333333333";
const P2 = "44444444-4444-4444-8444-444444444444";
const NOW = new Date("2026-12-03T03:00:00.000Z");

const context = {
  date: "2026-12-03",
  occurredAt: NOW,
  totalOf: (accountId: string) => (accountId === A ? 700 : null),
  newId: uuidv7,
};

function account(overrides: Partial<BaselineAccount> = {}): BaselineAccount {
  return {
    name: "연금",
    portfolioId: P1,
    holdings: { h1: { market: "KOSPI", ticker: "005930", name: "삼성전자", quantity: 3 } },
    cash: { c1: { label: "예수금", amount: 100 } },
    ...overrides,
  };
}

const summary = (previous: ValueBaseline, next: ValueBaseline) =>
  diffBaselines(previous, next, context).map((e) => [e.kind, e.name, e.before, e.after]);

describe("projectBaseline", () => {
  it("keeps each account's holdings and cash by id and its linked portfolio", () => {
    expect(
      projectBaseline(
        [
          {
            id: A,
            accountName: "연금",
            holdings: [
              { id: "h1", market: "KOSPI", ticker: "005930", name: "삼성전자", quantity: 3 },
            ],
            cashItems: [{ id: "c1", label: "예수금", amount: 100 }],
          },
        ],
        (id) => (id === A ? P1 : null)
      )
    ).toEqual({ [A]: account() });
  });
});

describe("diffBaselines", () => {
  it("is empty when nothing changed", () => {
    expect(diffBaselines({ [A]: account() }, { [A]: account() }, context)).toEqual([]);
  });

  it("names the stock added, with its quantity, portfolio and the account total after it", () => {
    const next = account({
      holdings: {
        ...account().holdings,
        h2: { market: "KOSDAQ", ticker: "035720", name: "카카오", quantity: 2 },
      },
    });
    expect(diffBaselines({ [A]: account() }, { [A]: next }, context)).toEqual([
      {
        id: expect.any(String),
        accountId: A,
        portfolioId: P1,
        date: "2026-12-03",
        occurredAt: NOW.toISOString(),
        kind: "holding_added",
        market: "KOSDAQ",
        ticker: "035720",
        name: "카카오",
        before: null,
        after: 2,
        totalValue: 700,
      },
    ]);
  });

  it("records a quantity change and a removed stock", () => {
    const changed = account({
      holdings: { h1: { market: "KOSPI", ticker: "005930", name: "삼성전자", quantity: 5 } },
    });
    expect(summary({ [A]: account() }, { [A]: changed })).toEqual([
      ["quantity_changed", "삼성전자", 3, 5],
    ]);
    expect(summary({ [A]: account() }, { [A]: account({ holdings: {} }) })).toEqual([
      ["holding_removed", "삼성전자", 3, null],
    ]);
  });

  it("records cash added, changed and removed with the item's label", () => {
    const next = account({
      cash: { c1: { label: "예수금", amount: 250 }, c2: { label: "CMA", amount: 40 } },
    });
    expect(summary({ [A]: account() }, { [A]: next })).toEqual([
      ["cash_changed", "예수금", 100, 250],
      ["cash_added", "CMA", null, 40],
    ]);
    expect(summary({ [A]: account() }, { [A]: account({ cash: {} }) })).toEqual([
      ["cash_removed", "예수금", 100, null],
    ]);
  });

  it("records an account added with its contents, and an account removed", () => {
    expect(summary({}, { [A]: account() })).toEqual([
      ["account_added", "연금", null, null],
      ["holding_added", "삼성전자", null, 3],
      ["cash_added", "예수금", null, 100],
    ]);
    const [removed] = diffBaselines({ [B]: account() }, {}, context);
    expect(removed).toMatchObject({
      kind: "account_removed",
      accountId: B,
      portfolioId: P1,
      totalValue: null,
    });
  });

  it("records moving an account between portfolios as unlinked then linked", () => {
    const events = diffBaselines(
      { [A]: account() },
      { [A]: account({ portfolioId: P2 }) },
      context
    );
    expect(events.map((e) => [e.kind, e.portfolioId])).toEqual([
      ["portfolio_unlinked", P1],
      ["portfolio_linked", P2],
    ]);
  });

  it("does not record a rename (the value did not change)", () => {
    const renamed = account({
      name: "연금저축",
      cash: { c1: { label: "증권 예수금", amount: 100 } },
    });
    expect(summary({ [A]: account() }, { [A]: renamed })).toEqual([]);
  });

  it("gives events from one change ids in the order they happened (they share a time)", () => {
    const descending = ["c", "b", "a"].map((x) => `00000000-0000-7000-8000-00000000000${x}`);
    const events = diffBaselines(
      {},
      { [A]: account() },
      {
        ...context,
        newId: () => descending.shift() as string,
      }
    );
    const ids = events.map((e) => e.id);
    expect(ids).toEqual([...ids].sort());
  });
});
