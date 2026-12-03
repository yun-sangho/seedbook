import { uuidv7 } from "@seedbook/domain";
import { recordsFromChanges } from "@seedbook/domain/v1/value-records-from-changes";
import { describe, expect, it } from "vitest";
import {
  type BaselineAccount,
  type BaselinePortfolio,
  baselineChanges,
  projectValueBaseline,
  type ValueBaseline,
} from "./value-record-baseline";

const A = "11111111-1111-4111-8111-111111111111";
const P1 = "33333333-3333-4333-8333-333333333333";
const P2 = "44444444-4444-4444-8444-444444444444";

function account(overrides: Partial<BaselineAccount> = {}): BaselineAccount {
  return {
    accountName: "연금",
    portfolioId: P1,
    holdings: { h1: { market: "KOSPI", ticker: "005930", name: "삼성전자", quantity: 3 } },
    cash: { c1: { label: "예수금", amount: 100 } },
    ...overrides,
  };
}

function portfolio(overrides: Partial<BaselinePortfolio> = {}): BaselinePortfolio {
  return {
    name: "노후",
    driftMode: "absolute",
    driftThresholdPercent: 5,
    allocations: { a1: { market: "KOSPI", ticker: "005930", targetPercent: 100 } },
    ...overrides,
  };
}

function baseline(overrides: Partial<ValueBaseline> = {}): ValueBaseline {
  return {
    accounts: { [A]: account() },
    portfolios: { [P1]: portfolio(), [P2]: portfolio({ name: "여행", allocations: {} }) },
    completedRebalancings: {},
    ...overrides,
  };
}

/** 두 상태 사이의 줄 종류 (지금 계좌는 `next` 에 있는 대로, 총액은 모두 1원). */
function kinds(previous: ValueBaseline, next: ValueBaseline) {
  const { accounts, portfolios } = recordsFromChanges(baselineChanges(previous, next), {
    occurredAt: new Date("2026-12-03T03:00:00.000Z"),
    account: (id) => {
      const a = next.accounts[id];
      return a ? { name: a.accountName, portfolioId: a.portfolioId } : null;
    },
    portfolioName: (id) => next.portfolios[id]?.name ?? previous.portfolios[id]?.name ?? null,
    accountTotal: () => 1,
    portfolioTotal: () => 1,
    newId: uuidv7,
  });
  return {
    accounts: accounts.map((r) => r.detail.kind),
    portfolios: portfolios.map((r) => r.detail.kind),
  };
}

describe("projectValueBaseline", () => {
  it("keeps holdings and cash by id, the linked portfolio, criteria and completed rebalancings", () => {
    expect(
      projectValueBaseline(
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
        [
          {
            id: P1,
            name: "노후",
            accountIds: [A],
            driftMode: "absolute",
            driftThresholdPercent: 5,
            allocations: [
              { id: "a1", market: "KOSPI", ticker: "005930", name: "삼성전자", targetPercent: 100 },
            ],
          },
        ],
        [
          { id: "r1", status: "completed", portfolioId: P1, portfolioName: "노후" },
          { id: "r2", status: "in_progress", portfolioId: P1, portfolioName: "노후" },
        ]
      )
    ).toEqual({
      accounts: { [A]: account() },
      portfolios: { [P1]: portfolio() },
      completedRebalancings: { r1: { portfolioId: P1, portfolioName: "노후" } },
    });
  });
});

describe("baselineChanges", () => {
  it("is empty when nothing changed", () => {
    expect(baselineChanges(baseline(), baseline())).toEqual([]);
  });

  it("makes stock and cash lines on the account only", () => {
    const next = baseline({
      accounts: {
        [A]: account({
          holdings: {
            h1: { market: "KOSPI", ticker: "005930", name: "삼성전자", quantity: 5 },
            h2: { market: "KOSPI", ticker: "000660", name: "SK하이닉스", quantity: 1 },
          },
          cash: {},
        }),
      },
    });

    expect(kinds(baseline(), next)).toEqual({
      accounts: ["quantity_changed", "holding_added", "cash_removed"],
      portfolios: [],
    });
  });

  it("makes an added account with its holdings, linked on its portfolio", () => {
    expect(kinds(baseline({ accounts: {} }), baseline())).toEqual({
      accounts: ["account_added", "holding_added", "cash_added"],
      portfolios: ["account_linked"],
    });
  });

  it("makes one line for a removed account, unlinked on its portfolio", () => {
    expect(kinds(baseline(), baseline({ accounts: {} }))).toEqual({
      accounts: ["account_removed"],
      portfolios: ["account_unlinked"],
    });
  });

  it("makes a move between portfolios as unlinked then linked", () => {
    expect(
      kinds(baseline(), baseline({ accounts: { [A]: account({ portfolioId: P2 }) } }))
    ).toEqual({
      accounts: ["portfolio_unlinked", "portfolio_linked"],
      portfolios: ["account_unlinked", "account_linked"],
    });
  });

  it("makes one criteria line for the threshold and weights changed together", () => {
    const next = baseline({
      portfolios: {
        [P1]: portfolio({
          driftThresholdPercent: 3,
          allocations: { a1: { market: "KOSPI", ticker: "005930", targetPercent: 60 } },
        }),
        [P2]: portfolio({ name: "여행", allocations: {} }),
      },
    });

    expect(kinds(baseline(), next)).toEqual({ accounts: [], portfolios: ["criteria_changed"] });
  });

  it("does not take a renamed portfolio as a criteria change", () => {
    const next = baseline({
      portfolios: {
        [P1]: portfolio({ name: "은퇴" }),
        [P2]: portfolio({ name: "여행", allocations: {} }),
      },
    });

    expect(baselineChanges(baseline(), next)).toEqual([]);
  });

  it("makes a line for a rebalancing completed since the last look", () => {
    const next = baseline({
      completedRebalancings: { r1: { portfolioId: P1, portfolioName: "노후" } },
    });

    expect(kinds(baseline(), next)).toEqual({
      accounts: [],
      portfolios: ["rebalancing_completed"],
    });
  });
});
