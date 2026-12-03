import { uuidv7 } from "@seedbook/domain";
import type { RecordChange } from "@server/sync/v2/record-repo";
import { describe, expect, it } from "vitest";
import { type RecordContext, recordsFromChanges } from "./records-from-changes";

const ACCOUNT = "11111111-1111-4111-8111-111111111111";
const PORTFOLIO = "22222222-2222-4222-8222-222222222222";
const OTHER_PORTFOLIO = "33333333-3333-4333-8333-333333333333";
const NOW = new Date("2026-12-03T03:00:00.000Z");

/** 지금(push 뒤) ISA 계좌는 "노후" 에 연결돼 있고 계좌 총액 50만원, 노후 총액 80만원. */
const context: RecordContext = {
  occurredAt: NOW,
  account: (id) => (id === ACCOUNT ? { name: "ISA", portfolioId: PORTFOLIO } : null),
  portfolioName: (id) => ({ [PORTFOLIO]: "노후", [OTHER_PORTFOLIO]: "여행" })[id] ?? null,
  accountTotal: (id) => (id === ACCOUNT ? 500_000 : 0),
  portfolioTotal: (id) => ({ [PORTFOLIO]: 800_000, [OTHER_PORTFOLIO]: 300_000 })[id] ?? 0,
  newId: uuidv7,
};

const change = (c: Partial<RecordChange> & Pick<RecordChange, "type" | "op">): RecordChange => ({
  id: "44444444-4444-4444-8444-444444444444",
  parentId: ACCOUNT,
  before: null,
  changed: {},
  ...c,
});

const accountLines = (changes: RecordChange[], ctx = context) =>
  recordsFromChanges(changes, ctx).accounts.map(
    (r): Record<string, unknown> => ({ ...r.detail, total: r.totalValue })
  );
const portfolioLines = (changes: RecordChange[], ctx = context) =>
  recordsFromChanges(changes, ctx).portfolios.map((r) => ({
    portfolioId: r.portfolioId,
    ...r.detail,
    total: r.totalValue,
  }));

describe("recordsFromChanges — account lines", () => {
  it("records a stock added with its quantity, the names of the moment and the total after", () => {
    const { accounts } = recordsFromChanges(
      [
        change({
          type: "holding",
          op: "create",
          changed: { market: "KOSPI", ticker: "005930", name: "삼성전자", quantity: 3 },
        }),
      ],
      context
    );

    expect(accounts).toEqual([
      {
        id: expect.any(String),
        accountId: ACCOUNT,
        occurredAt: NOW.toISOString(),
        totalValue: 500_000,
        detail: {
          kind: "holding_added",
          market: "KOSPI",
          ticker: "005930",
          name: "삼성전자",
          after: 3,
          accountName: "ISA",
          portfolioName: "노후",
        },
      },
    ]);
  });

  it("records a quantity change and a removed stock with the quantities before and after", () => {
    const stock = { market: "KOSPI", ticker: "005930", name: "삼성전자", quantity: 3 };

    expect(
      accountLines([
        change({ type: "holding", op: "patch", before: stock, changed: { quantity: 5 } }),
        change({ type: "holding", op: "delete", before: stock }),
      ]).map(({ kind, before, after }) => ({ kind, before, after }))
    ).toEqual([
      { kind: "quantity_changed", before: 3, after: 5 },
      { kind: "holding_removed", before: 3, after: undefined },
    ]);
  });

  it("records cash added, changed and removed by its label", () => {
    const cash = { label: "예수금", amount: 5_000_000 };

    expect(
      accountLines([
        change({ type: "cash", op: "create", changed: cash }),
        change({ type: "cash", op: "patch", before: cash, changed: { amount: 5_500_000 } }),
        change({ type: "cash", op: "delete", before: cash }),
      ]).map(({ kind, name, before, after }) => ({ kind, name, before, after }))
    ).toEqual([
      { kind: "cash_added", name: "예수금", before: undefined, after: 5_000_000 },
      { kind: "cash_changed", name: "예수금", before: 5_000_000, after: 5_500_000 },
      { kind: "cash_removed", name: "예수금", before: 5_000_000, after: undefined },
    ]);
  });

  it("does not record a change that does not move the amount (name, principal)", () => {
    expect(
      recordsFromChanges(
        [
          change({
            type: "cash",
            op: "patch",
            before: { label: "a", amount: 1 },
            changed: { label: "b" },
          }),
          change({
            type: "account",
            op: "patch",
            id: ACCOUNT,
            parentId: null,
            before: { accountName: "ISA", portfolioId: PORTFOLIO },
            changed: { principal: 1_000, accountName: "ISA 2" },
          }),
        ],
        context
      )
    ).toEqual({ accounts: [], portfolios: [] });
  });

  it("records a removed account at 0원 with its name from before", () => {
    const ctx = { ...context, account: () => null };

    expect(
      accountLines(
        [
          change({
            type: "account",
            op: "delete",
            id: ACCOUNT,
            parentId: null,
            before: { accountName: "ISA", portfolioId: PORTFOLIO },
          }),
        ],
        ctx
      )
    ).toEqual([{ kind: "account_removed", accountName: "ISA", portfolioName: "노후", total: 0 }]);
  });

  it("records moving an account between portfolios as unlinked from one and linked to the other", () => {
    expect(
      accountLines([
        change({
          type: "account",
          op: "patch",
          id: ACCOUNT,
          parentId: null,
          before: { accountName: "ISA", portfolioId: OTHER_PORTFOLIO },
          changed: { portfolioId: PORTFOLIO },
        }),
      ]).map(({ kind, portfolioName }) => ({ kind, portfolioName }))
    ).toEqual([
      { kind: "portfolio_unlinked", portfolioName: "여행" },
      { kind: "portfolio_linked", portfolioName: "노후" },
    ]);
  });
});

describe("recordsFromChanges — portfolio lines", () => {
  it("records an account linked and unlinked on each portfolio, with that portfolio's total", () => {
    expect(
      portfolioLines([
        change({
          type: "account",
          op: "patch",
          id: ACCOUNT,
          parentId: null,
          before: { accountName: "ISA", portfolioId: OTHER_PORTFOLIO },
          changed: { portfolioId: PORTFOLIO },
        }),
      ])
    ).toEqual([
      {
        portfolioId: OTHER_PORTFOLIO,
        kind: "account_unlinked",
        accountName: "ISA",
        portfolioName: "여행",
        total: 300_000,
      },
      {
        portfolioId: PORTFOLIO,
        kind: "account_linked",
        accountName: "ISA",
        portfolioName: "노후",
        total: 800_000,
      },
    ]);
  });

  it("records a new account linked right away, and a removed account as unlinked", () => {
    expect(
      portfolioLines([
        change({
          type: "account",
          op: "create",
          id: ACCOUNT,
          parentId: null,
          changed: { accountName: "ISA", portfolioId: PORTFOLIO },
        }),
        change({
          type: "account",
          op: "delete",
          id: ACCOUNT,
          parentId: null,
          before: { accountName: "ISA", portfolioId: PORTFOLIO },
        }),
      ]).map(({ kind }) => kind)
    ).toEqual(["account_linked", "account_unlinked"]);
  });

  it("does not record the account's stock and cash changes", () => {
    expect(
      portfolioLines([
        change({ type: "cash", op: "create", changed: { label: "예수금", amount: 1 } }),
      ])
    ).toEqual([]);
  });

  it("records one criteria change per portfolio for weights and the drift threshold changed together", () => {
    expect(
      portfolioLines([
        change({
          type: "portfolio",
          op: "patch",
          id: PORTFOLIO,
          parentId: null,
          before: { name: "노후", driftThresholdPercent: 5 },
          changed: { driftThresholdPercent: 3 },
        }),
        change({
          type: "allocation",
          op: "patch",
          parentId: PORTFOLIO,
          before: { targetPercent: 50 },
          changed: { targetPercent: 60 },
        }),
        change({
          type: "allocation",
          op: "create",
          parentId: PORTFOLIO,
          changed: { targetPercent: 40 },
        }),
      ])
    ).toEqual([
      { portfolioId: PORTFOLIO, kind: "criteria_changed", portfolioName: "노후", total: 800_000 },
    ]);
  });

  it("does not take a renamed portfolio as a criteria change", () => {
    expect(
      portfolioLines([
        change({
          type: "portfolio",
          op: "patch",
          id: PORTFOLIO,
          parentId: null,
          before: { name: "노후" },
          changed: { name: "은퇴", color: "#000000" },
        }),
      ])
    ).toEqual([]);
  });

  it("records a completed rebalancing, but not one started or stopped", () => {
    const rebalancing = (status: string) =>
      change({
        type: "rebalancing",
        op: "patch",
        parentId: null,
        before: { portfolioId: PORTFOLIO, portfolioName: "노후", status: "in_progress" },
        changed: { status },
      });

    expect(
      portfolioLines([
        change({
          type: "rebalancing",
          op: "create",
          parentId: null,
          changed: { portfolioId: PORTFOLIO, portfolioName: "노후", status: "in_progress" },
        }),
        rebalancing("stopped"),
        rebalancing("completed"),
      ]).map(({ kind }) => kind)
    ).toEqual(["rebalancing_completed"]);
  });

  it("does not record a line for a portfolio worth 0원", () => {
    const ctx = { ...context, portfolioTotal: () => 0 };

    expect(
      portfolioLines(
        [
          change({
            type: "account",
            op: "patch",
            id: ACCOUNT,
            parentId: null,
            before: { accountName: "ISA", portfolioId: PORTFOLIO },
            changed: { portfolioId: null },
          }),
        ],
        ctx
      )
    ).toEqual([]);
  });
});

describe("recordsFromChanges — order", () => {
  it("gives the lines of one push ids in the order they happened", () => {
    const { accounts } = recordsFromChanges(
      [
        change({ type: "cash", op: "create", changed: { label: "a", amount: 1 } }),
        change({ type: "cash", op: "create", changed: { label: "b", amount: 2 } }),
        change({ type: "cash", op: "create", changed: { label: "c", amount: 3 } }),
      ],
      {
        ...context,
        newId: (() => {
          const ids = ["c", "a", "b"].map((x) => `0193a1b2-c3d4-7e5f-8a9b-0c1d2e3f4a5${x}`);
          return () => ids.shift()!;
        })(),
      }
    );

    expect(accounts.map((r) => (r.detail as { name: string }).name)).toEqual(["a", "b", "c"]);
    expect(accounts.map((r) => r.id)).toEqual([...accounts.map((r) => r.id)].sort());
  });
});
