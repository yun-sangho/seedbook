// @vitest-environment node

import { HOLDINGS_SORT_OPTION_VALUES } from "@mobile/features/investments/types/holdings-sort";
import type {
  CashItem,
  InvestmentItem,
  StockHolding,
} from "@mobile/features/investments/types/types";
import { normalizeInvestment } from "@mobile/features/investments/utils/normalize-investment";
import { ACCOUNT_SORT_OPTION_VALUES } from "@mobile/features/investments/utils/sort-accounts";
import {
  DEFAULT_DRIFT_MODE,
  DEFAULT_DRIFT_THRESHOLD_PERCENT,
  MAX_PLANT_STAGE as WEB_MAX_PLANT_STAGE,
} from "@mobile/features/portfolio/types/constants";
import type {
  GoalItem,
  PortfolioAllocation,
  PortfolioItem,
  WishItem,
} from "@mobile/features/portfolio/types/types";
import { normalizePortfolio } from "@mobile/features/portfolio/utils/normalize-portfolio";
import { PORTFOLIO_STOCK_SORT_OPTION_VALUES } from "@mobile/features/portfolio/utils/sort-portfolio-stock-rows";
import type {
  RebalancingHold,
  RebalancingOrder,
  RebalancingSession,
  RebalancingSessionAccount,
  RebalancingTask,
} from "@mobile/features/rebalancing/types/types";
import { parseCollapsedSections } from "@mobile/features/rebalancing/utils/collapsed-sections";
import { normalizeSession } from "@mobile/features/rebalancing/utils/normalize-session";
import { isRebalancingTaskSort } from "@mobile/features/rebalancing/utils/sort-rebalancing-tasks";
import {
  type AccountPreferences,
  DEFAULT_ACCOUNT_PREFERENCES,
  invalidPreferenceKeys,
  parseAccountPreferences,
} from "@mobile/features/settings/utils/account-preferences";
import {
  ACCOUNT_SORT_OPTIONS,
  account,
  allocation,
  cash,
  DRIFT_MODES,
  type FieldSpec,
  goal,
  HOLDINGS_SORT_OPTIONS,
  holding,
  MAX_PLANT_STAGE,
  PORTFOLIO_STOCK_SORT_OPTIONS,
  parseValue,
  portfolio,
  REBALANCING_TASK_ACTIONS,
  REBALANCING_TASK_SECTIONS,
  REBALANCING_TASK_SORTS,
  type RecordDefinition,
  type RecordType,
  type RecordValues,
  rebalancing,
  rebalancingAccount,
  rebalancingOrder,
  rebalancingTask,
  SAMPLE_UUID,
  sampleRecord,
  settings,
  wish,
} from "@seedbook/domain";
import { describe, expect, expectTypeOf, it } from "vitest";
import { PLANNED_CLIENT_FIELDS } from "./exceptions";

/**
 * 레코드 정의 ↔ 지금 클라이언트 코드 (store 타입, 저장 전 값 정리 `normalize*`) 와 계정 설정 검증
 * (`/api/me/preferences`). 필드 이름·타입이 어긋나면 실패한다. 아직 없는 필드는 `PLANNED_CLIENT_FIELDS`.
 */

type Fields = Record<string, unknown>;

function withoutPlanned(type: RecordType, values: Fields): Fields {
  const planned = PLANNED_CLIENT_FIELDS[type] ?? {};
  return Object.fromEntries(Object.entries(values).filter(([name]) => !(name in planned)));
}

const pick = (value: unknown, names: string[]): Fields =>
  Object.fromEntries(names.map((name) => [name, (value as Fields)[name]]));

const clientFieldNames = (definition: RecordDefinition) =>
  Object.keys(withoutPlanned(definition.type as RecordType, definition.fields));

const sample = (definition: RecordDefinition) =>
  withoutPlanned(definition.type as RecordType, sampleRecord(definition));

const ALLOCATION_ID = "a1f0c3d2-6b7e-4f81-9c2d-3e4f5a6b7c8d";

// ─── 타입 ───────────────────────────────────────────────────────────────────

describe("client types", () => {
  it("investments match account, holding and cash", () => {
    type Account = Omit<RecordValues<typeof account>, "portfolioId">;
    type ClientAccount = Omit<InvestmentItem, "id" | "holdings" | "cashItems">;
    expectTypeOf<ClientAccount>().toEqualTypeOf<Account>();
    expectTypeOf<Omit<StockHolding, "id">>().toEqualTypeOf<RecordValues<typeof holding>>();
    expectTypeOf<Omit<CashItem, "id">>().toEqualTypeOf<RecordValues<typeof cash>>();
  });

  it("portfolios match portfolio, allocation, goal and wish", () => {
    type ClientPortfolio = Omit<
      PortfolioItem,
      // driftSince 는 기기 상태 (레코드 필드가 아니다).
      "id" | "allocations" | "goals" | "accountIds" | "createdAt" | "updatedAt" | "driftSince"
    >;
    type Portfolio = RecordValues<typeof portfolio>;
    expectTypeOf<keyof ClientPortfolio>().toEqualTypeOf<keyof Portfolio>();
    expectTypeOf<ClientPortfolio>().toExtend<Portfolio>();
    type ClientGoal = Omit<GoalItem, "id" | "wishes">;
    expectTypeOf<keyof ClientGoal>().toEqualTypeOf<keyof RecordValues<typeof goal>>();
    expectTypeOf<ClientGoal>().toExtend<RecordValues<typeof goal>>();
    expectTypeOf<Omit<WishItem, "id">>().toEqualTypeOf<RecordValues<typeof wish>>();
    expectTypeOf<Omit<PortfolioAllocation, "id">>().toEqualTypeOf<
      RecordValues<typeof allocation>
    >();
  });

  it("rebalancing sessions match rebalancing, rebalancingAccount, rebalancingTask and rebalancingOrder", () => {
    type ClientSession = Omit<RebalancingSession, "id" | "tasks" | "holds" | "accounts">;
    expectTypeOf<ClientSession>().toEqualTypeOf<RecordValues<typeof rebalancing>>();

    expectTypeOf<RebalancingSessionAccount>().toEqualTypeOf<
      RecordValues<typeof rebalancingAccount>
    >();

    // 할 일의 계좌는 계좌 줄에서 온다 (레코드 칸이 아니다). 화면의 할 일은 사고팔 것(buy·sell)만이다.
    type Task = RecordValues<typeof rebalancingTask>;
    type ClientTask = Omit<RebalancingTask, "id" | "accountId" | "orders">;
    expectTypeOf<keyof ClientTask>().toEqualTypeOf<keyof Task>();
    expectTypeOf<ClientTask>().toExtend<Task>();
    // 유지 종목은 같은 레코드에서 매매 칸(action·amount·quantity)을 뺀 것이다.
    type ClientHold = Omit<RebalancingHold, "id" | "accountId">;
    expectTypeOf<ClientHold>().toEqualTypeOf<Omit<Task, "action" | "amount" | "quantity">>();

    expectTypeOf<Omit<RebalancingOrder, "id">>().toEqualTypeOf<
      RecordValues<typeof rebalancingOrder>
    >();
  });

  it("account preferences match settings", () => {
    type ClientSettings = Required<AccountPreferences>;
    type Settings = RecordValues<typeof settings>;
    expectTypeOf<keyof ClientSettings>().toEqualTypeOf<keyof Settings>();
    expectTypeOf<ClientSettings>().toExtend<Settings>();
  });
});

// ─── 값 목록·기본값 ─────────────────────────────────────────────────────────

const defaultOf = (definition: RecordDefinition, field: string) =>
  definition.fields[field]?.spec.default?.value;

describe("client constants", () => {
  it("settings enums and defaults match the account preferences", () => {
    expect([...HOLDINGS_SORT_OPTIONS]).toEqual([...HOLDINGS_SORT_OPTION_VALUES]);
    expect([...ACCOUNT_SORT_OPTIONS]).toEqual([...ACCOUNT_SORT_OPTION_VALUES]);
    expect([...PORTFOLIO_STOCK_SORT_OPTIONS]).toEqual([...PORTFOLIO_STOCK_SORT_OPTION_VALUES]);
    expect(REBALANCING_TASK_SORTS.every(isRebalancingTaskSort)).toBe(true);
    expect(parseCollapsedSections([...REBALANCING_TASK_SECTIONS])).toEqual([
      ...REBALANCING_TASK_SECTIONS,
    ]);
    const defaults = Object.fromEntries(
      Object.keys(settings.fields).map((name) => [name, defaultOf(settings, name)])
    );
    expect(defaults).toEqual(DEFAULT_ACCOUNT_PREFERENCES);
  });

  it("rejects values the client does not know", () => {
    expect(isRebalancingTaskSort("unknown")).toBe(false);
    expect(parseCollapsedSections(["unknown"])).toEqual([]);
  });

  it("portfolio limits and defaults match", () => {
    expect([...DRIFT_MODES].sort()).toEqual(["absolute", "relative"]);
    expect(defaultOf(portfolio, "driftMode")).toBe(DEFAULT_DRIFT_MODE);
    expect(defaultOf(portfolio, "driftThresholdPercent")).toBe(DEFAULT_DRIFT_THRESHOLD_PERCENT);
    expect(MAX_PLANT_STAGE).toBe(WEB_MAX_PLANT_STAGE);
  });

  it("rebalancing limits match", () => {
    expect([...REBALANCING_TASK_ACTIONS]).toEqual(["buy", "sell", "hold"]);
  });
});

// ─── 저장 전 값 정리 (normalize) ────────────────────────────────────────────

interface ClientAdapter {
  definition: RecordDefinition;
  /** 정의 샘플 대신 쓸 값 (샘플이 화면 규칙의 불변식을 어기는 레코드). */
  values?: Fields;
  normalize(item: { id: string }): unknown;
  /** 이 레코드의 필드를 `fields` 로 채운 store 항목. */
  item(fields: Fields): { id: string };
  /** store 항목에서 이 레코드의 필드. */
  read(value: unknown): Fields;
}

const accountItem = (overrides: Partial<InvestmentItem>) => ({
  id: SAMPLE_UUID,
  ...(sample(account) as Omit<InvestmentItem, "id" | "holdings" | "cashItems">),
  holdings: [],
  cashItems: [],
  ...overrides,
});

const portfolioItem = (overrides: Partial<PortfolioItem>) => ({
  id: SAMPLE_UUID,
  ...(sample(portfolio) as Omit<PortfolioItem, "id" | "allocations" | "accountIds">),
  accountIds: [],
  allocations: [],
  driftSince: null,
  createdAt: "2026-11-28T00:00:00.000Z",
  updatedAt: "2026-11-28T00:00:00.000Z",
  ...overrides,
});

const sessionItem = (overrides: Partial<RebalancingSession>) => ({
  id: SAMPLE_UUID,
  ...(sample(rebalancing) as Omit<RebalancingSession, "id" | "tasks" | "holds" | "accounts">),
  accounts: [],
  tasks: [],
  holds: [],
  ...overrides,
});

const first = (list: unknown) => (list as unknown[])[0];
const investmentNormalize = (item: { id: string }) => normalizeInvestment(item as InvestmentItem);
const portfolioNormalize = (item: { id: string }) => normalizePortfolio(item as PortfolioItem);
const sessionNormalize = (item: { id: string }) => normalizeSession(item as RebalancingSession);

const CLIENT_ADAPTERS: ClientAdapter[] = [
  {
    definition: account,
    normalize: investmentNormalize,
    item: (fields) => accountItem(fields),
    read: (value) => pick(value, clientFieldNames(account)),
  },
  {
    definition: holding,
    normalize: investmentNormalize,
    item: (fields) => accountItem({ holdings: [{ id: SAMPLE_UUID, ...fields } as StockHolding] }),
    read: (value) => pick(first((value as InvestmentItem).holdings), clientFieldNames(holding)),
  },
  {
    definition: cash,
    normalize: investmentNormalize,
    item: (fields) => accountItem({ cashItems: [{ id: SAMPLE_UUID, ...fields } as CashItem] }),
    read: (value) => pick(first((value as InvestmentItem).cashItems), clientFieldNames(cash)),
  },
  {
    definition: portfolio,
    normalize: portfolioNormalize,
    item: (fields) => portfolioItem(fields),
    read: (value) => pick(value, clientFieldNames(portfolio)),
  },
  {
    definition: allocation,
    normalize: portfolioNormalize,
    item: (fields) =>
      portfolioItem({ allocations: [{ id: SAMPLE_UUID, ...fields } as PortfolioAllocation] }),
    read: (value) =>
      pick(first((value as PortfolioItem).allocations), clientFieldNames(allocation)),
  },
  {
    definition: rebalancing,
    normalize: sessionNormalize,
    item: (fields) => sessionItem(fields),
    read: (value) => pick(value, clientFieldNames(rebalancing)),
  },
  {
    definition: rebalancingAccount,
    normalize: sessionNormalize,
    item: (fields) => sessionItem({ accounts: [fields as unknown as RebalancingSessionAccount] }),
    read: (value) =>
      pick(first((value as RebalancingSession).accounts), clientFieldNames(rebalancingAccount)),
  },
  {
    definition: rebalancingTask,
    normalize: sessionNormalize,
    item: (fields) => sessionItem({ tasks: [{ id: ALLOCATION_ID, ...fields } as RebalancingTask] }),
    read: (value) =>
      pick(first((value as RebalancingSession).tasks), clientFieldNames(rebalancingTask)),
  },
  {
    definition: rebalancingOrder,
    normalize: sessionNormalize,
    item: (fields) =>
      sessionItem({
        tasks: [
          {
            id: ALLOCATION_ID,
            ...sample(rebalancingTask),
            orders: [{ id: SAMPLE_UUID, ...fields } as RebalancingOrder],
          } as RebalancingTask,
        ],
      }),
    read: (value) =>
      pick(
        first((first((value as RebalancingSession).tasks) as RebalancingTask | undefined)?.orders),
        clientFieldNames(rebalancingOrder)
      ),
  },
  {
    definition: goal,
    normalize: portfolioNormalize,
    item: (fields) =>
      portfolioItem({ goals: [{ id: SAMPLE_UUID, wishes: [], ...fields } as unknown as GoalItem] }),
    read: (value) => pick(first((value as PortfolioItem).goals), clientFieldNames(goal)),
  },
  {
    definition: wish,
    normalize: portfolioNormalize,
    item: (fields) =>
      portfolioItem({
        goals: [
          {
            id: SAMPLE_UUID,
            ...sample(goal),
            wishes: [{ id: SAMPLE_UUID, ...fields } as WishItem],
          } as GoalItem,
        ],
      }),
    read: (value) =>
      pick(
        first((first((value as PortfolioItem).goals) as GoalItem | undefined)?.wishes),
        clientFieldNames(wish)
      ),
  },
];

/** 숫자 정리 규칙이 있는 필드 — 클라이언트 normalize 와 같은 값을 내야 한다. */
const numericNormalized = (definition: RecordDefinition) =>
  Object.entries(definition.fields).filter(([, field]) =>
    field.spec.normalize?.some((rule) => rule === "finiteOrZero" || rule === "finiteOrNull")
  );

describe.each(CLIENT_ADAPTERS.map((a) => [a.definition.type, a] as const))(
  "%s ↔ store normalize",
  (_, adapter) => {
    const values = adapter.values ?? sample(adapter.definition);

    it("keeps every defined field of a valid item", () => {
      expect(adapter.read(adapter.normalize(adapter.item(values)))).toEqual(values);
    });

    const cases = numericNormalized(adapter.definition).flatMap(([name, field]) =>
      [Number.NaN, Number.POSITIVE_INFINITY].map((bad) => [name, bad, field.spec] as const)
    );
    if (cases.length === 0) return;
    it.each(cases)("normalizes %s = %s like the definition", (name, bad, spec) => {
      const normalized = adapter.normalize(adapter.item({ ...values, [name]: bad }));
      const expected = parseValue(spec as FieldSpec, bad);

      expect(expected.ok).toBe(true);
      expect(adapter.read(normalized)[name]).toEqual(expected.ok ? expected.value : undefined);
    });
  }
);

// ─── 계정 설정 검증 (`/api/me/preferences`) ─────────────────────────────────

interface ServerAdapter {
  definition: RecordDefinition;
  /** 이 레코드의 필드를 `fields` 로 채운 전송 값. */
  payload(fields: Fields): Fields;
  /** 서버 검증. 거부면 null. */
  parse(payload: Fields): unknown;
  read(parsed: unknown): Fields;
}

const parseSettings = (payload: Fields) =>
  invalidPreferenceKeys(payload).length > 0 ? null : parseAccountPreferences(payload);

const SERVER_ADAPTERS: ServerAdapter[] = [
  {
    definition: settings,
    payload: (fields) => fields,
    parse: parseSettings,
    read: (parsed) => pick(parsed, clientFieldNames(settings)),
  },
];

/** 종류마다 정의가 받지 않는 값. */
const WRONG_KIND: Record<FieldSpec["kind"], unknown> = {
  text: 123,
  enum: "__unknown__",
  int: 1.5,
  decimal: "x",
  money: "x",
  date: "not-a-date",
  timestamp: "not-a-time",
  uuidRef: "not-a-uuid",
  bool: "yes",
  json: "not-json",
};

describe.each(SERVER_ADAPTERS.map((a) => [a.definition.type, a] as const))(
  "%s ↔ server validation",
  (type, adapter) => {
    const values = sample(adapter.definition);
    const fields = Object.entries(adapter.definition.fields).filter(
      ([name]) => !(name in (PLANNED_CLIENT_FIELDS[type as RecordType] ?? {}))
    );

    it("accepts a valid record and keeps every field", () => {
      const parsed = adapter.parse(adapter.payload(values));

      expect(parsed).not.toBeNull();
      expect(adapter.read(parsed)).toEqual(values);
    });

    it.each(fields)(
      "treats a missing %s like the definition (default ↔ optional)",
      (name, field) => {
        const { [name]: _, ...rest } = values;

        const accepted = adapter.parse(adapter.payload(rest)) !== null;

        expect(accepted).toBe(field.spec.default !== undefined);
      }
    );

    // 정리 규칙으로 고쳐 받는 필드 (finiteOrZero 등) 는 뺀다.
    const strictFields = fields.filter(([, field]) => !field.spec.normalize?.length);
    if (strictFields.length === 0) return;
    it.each(strictFields)("rejects a %s of the wrong kind like the definition", (name, field) => {
      const bad = field.spec.list ? "not-a-list" : WRONG_KIND[field.spec.kind];

      expect(parseValue(field.spec, bad).ok).toBe(false);
      expect(adapter.parse(adapter.payload({ ...values, [name]: bad }))).toBeNull();
    });

    const nullable = fields.filter(([, field]) => field.spec.nullable);
    if (nullable.length === 0) return;
    it.each(nullable)("accepts null for %s like the definition", (name) => {
      expect(adapter.parse(adapter.payload({ ...values, [name]: null }))).not.toBeNull();
    });
  }
);
