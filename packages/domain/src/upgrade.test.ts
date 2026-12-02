import { describe, expect, it } from "vitest";
import { deriveRecordId } from "./define-record";
import { goal } from "./records/goal";
import { type UpgradeRecord, upgradeRecords } from "./upgrade";
import { uuidv5 } from "./uuid-v5";

const P = "0b5e4e8c-5f3a-4c7e-9a51-6f0f2d1e8a11";
const at = (day: string) => `2026-${day}T00:00:00.000Z`;
const reached = (amount: number, day: string) => ({ amount, reachedAt: at(day) });
const goalId = (seq: number) => deriveRecordId(goal, { parentId: P, fields: { seq } });

function portfolio(values: Record<string, unknown>): UpgradeRecord {
  return {
    type: "portfolio",
    id: P,
    parentId: null,
    values: { name: "안정형", color: "#000", driftSince: null, ...values },
  };
}

function harvest(values: Record<string, unknown>): UpgradeRecord {
  return {
    type: "harvest",
    id: uuidv5(P, `season:${values.season}`),
    parentId: null,
    values: {
      sourceType: "portfolio",
      sourceId: P,
      sourceName: "안정형",
      plantKind: "tree",
      wish: "",
      plantName: "",
      wishHistory: [],
      doneAt: null,
      ...values,
    },
  };
}

const byType = (records: UpgradeRecord[], type: string) => records.filter((r) => r.type === type);

describe("upgradeRecords 3 → 4 (goals)", () => {
  it("keeps the portfolio without its plant fields", () => {
    const [p] = upgradeRecords(
      [
        portfolio({
          goalAmount: null,
          growthStage: 0,
          season: 1,
          plantName: "몽글이",
          stageGoals: [],
        }),
      ],
      3,
      4
    );
    expect(p).toEqual(portfolio({}));
  });

  it("makes no goal for an empty pot", () => {
    const out = upgradeRecords(
      [portfolio({ goalAmount: null, growthStage: 0, stageGoals: [] })],
      3,
      4
    );
    expect(byType(out, "goal")).toEqual([]);
  });

  it("turns the growing plant into the goal in progress", () => {
    const out = upgradeRecords(
      [
        portfolio({
          season: 2,
          plantKind: "fern",
          growthStage: 2,
          goalAmount: 300,
          stageGoals: [100, 200, 300, 400, 500],
          stageBase: 50,
          goalHistory: [reached(100, "02-01"), reached(200, "03-01")],
          fruitGoal: null,
          wish: "제주",
          wishHistory: [{ wish: "제주", at: at("01-15") }],
        }),
      ],
      3,
      4
    );
    expect(byType(out, "goal")).toEqual([
      {
        type: "goal",
        id: goalId(2),
        parentId: P,
        values: {
          seq: 2,
          stages: [
            { amount: 100, reachedAt: at("02-01") },
            { amount: 200, reachedAt: at("03-01") },
            { amount: 300, reachedAt: null },
            { amount: 400, reachedAt: null },
            { amount: 500, reachedAt: null },
          ],
          startValue: 50,
          startedAt: at("01-15"),
          endedAt: null,
          plantKind: "fern",
        },
      },
    ]);
    expect(byType(out, "wish")).toEqual([
      {
        type: "wish",
        id: uuidv5(goalId(2), "wish:0"),
        parentId: goalId(2),
        values: { text: "제주", writtenAt: at("01-15"), doneAt: null },
      },
    ]);
  });

  it("keeps a ripe fruit as the fifth stage reached", () => {
    const out = upgradeRecords(
      [
        portfolio({
          growthStage: 4,
          goalAmount: null,
          stageGoals: [1, 2, 3, 4, 5],
          goalHistory: [
            reached(1, "01-01"),
            reached(2, "02-01"),
            reached(3, "03-01"),
            reached(4, "04-01"),
          ],
          fruitGoal: reached(5, "05-01"),
        }),
      ],
      3,
      4
    );
    const [g] = byType(out, "goal");
    const stages = (g?.values.stages ?? []) as { reachedAt: string | null }[];
    expect(stages.map((s) => s.reachedAt)).toEqual([
      at("01-01"),
      at("02-01"),
      at("03-01"),
      at("04-01"),
      at("05-01"),
    ]);
  });

  it("builds stages from the goals of a plant set one stage at a time", () => {
    const out = upgradeRecords(
      [
        portfolio({
          growthStage: 1,
          goalAmount: 250,
          stageGoals: [],
          goalHistory: [reached(100, "02-01")],
          fruitGoal: null,
        }),
      ],
      3,
      4
    );
    expect(byType(out, "goal")[0]?.values.stages).toEqual([
      { amount: 100, reachedAt: at("02-01") },
      { amount: 250, reachedAt: null },
    ]);
  });

  it("turns each harvest into a finished goal of its portfolio, with its wishes", () => {
    const out = upgradeRecords(
      [
        portfolio({ season: 3, goalAmount: null, growthStage: 0, stageGoals: [] }),
        harvest({
          season: 1,
          goals: [
            reached(1, "01-01"),
            reached(2, "02-01"),
            reached(3, "03-01"),
            reached(4, "04-01"),
            reached(5, "05-01"),
          ],
          harvestedAt: at("05-03"),
          wish: "노트북",
          wishHistory: [
            { wish: "가방", at: at("01-01") },
            { wish: "노트북", at: at("02-10") },
          ],
          doneAt: at("06-01"),
        }),
        harvest({ season: 2, goals: [reached(9, "08-01")], harvestedAt: at("09-01") }),
      ],
      3,
      4
    );
    const goals = byType(out, "goal");
    expect(goals.map((g) => [g.id, g.values.seq, g.values.endedAt, g.values.startedAt])).toEqual([
      [goalId(1), 1, at("05-03"), at("01-01")],
      // 앞 목표를 수확한 날부터 시작한 것으로 본다.
      [goalId(2), 2, at("09-01"), at("05-03")],
    ]);
    expect(byType(out, "wish").map((w) => [w.parentId, w.values])).toEqual([
      [goalId(1), { text: "가방", writtenAt: at("01-01"), doneAt: null }],
      [goalId(1), { text: "노트북", writtenAt: at("02-10"), doneAt: at("06-01") }],
    ]);
    expect(byType(out, "harvest")).toEqual([]);
  });

  it("drops harvests whose portfolio is gone (a deleted portfolio's goals go with it)", () => {
    const out = upgradeRecords(
      [harvest({ season: 1, goals: [reached(1, "01-01")], harvestedAt: at("02-01") })],
      3,
      4
    );
    expect(out).toEqual([]);
  });

  it("keeps a wish set before wish history existed", () => {
    const out = upgradeRecords(
      [
        portfolio({
          goalAmount: 100,
          stageGoals: [100],
          growthStage: 0,
          wish: "여행",
          wishHistory: [],
        }),
      ],
      3,
      4
    );
    expect(byType(out, "wish").map((w) => w.values)).toEqual([
      { text: "여행", writtenAt: null, doneAt: null },
    ]);
  });

  it("is a no-op for records already at the current version", () => {
    const records = [portfolio({})];
    expect(upgradeRecords(records, 9)).toBe(records);
  });

  it("is a no-op when a step has nothing to change", () => {
    const records = [portfolio({})];
    expect(upgradeRecords(records, 5)).toBe(records);
  });

  it("upgrades files from before goals existed too", () => {
    const out = upgradeRecords([portfolio({ goalAmount: 100, growthStage: 0 })], 1, 4);
    expect(byType(out, "goal")[0]?.values.stages).toEqual([{ amount: 100, reachedAt: null }]);
  });
});

describe("upgradeRecords — device-only portfolios", () => {
  it("gives a goal id to a portfolio whose id is not a UUID", () => {
    const out = upgradeRecords(
      [
        {
          type: "portfolio",
          id: "local-1",
          parentId: null,
          values: {
            name: "기기",
            color: "#000",
            goalAmount: 100,
            stageGoals: [100],
            growthStage: 0,
          },
        },
      ],
      3,
      4
    );
    const [g] = out.filter((r) => r.type === "goal");
    expect(g?.id).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-5[0-9a-f]{3}-/);
    expect(g?.parentId).toBe("local-1");
  });
});

// ─── 4 → 5 ──────────────────────────────────────────────────────────────────

const A = "1c2d3e4f-5a6b-4c7d-8e9f-0a1b2c3d4e5f";
const R = "4f9d2c1a-7b3e-4e2f-8a6d-1c5b9e7f3a20";

const v4Account = (values: Record<string, unknown> = {}): UpgradeRecord => ({
  type: "account",
  id: A,
  parentId: null,
  values: {
    accountName: "연금",
    accountType: "연금저축 계좌",
    currency: "원",
    initialInvestment: 1_000_000,
    currentValue: 1_200_000,
    note: "",
    color: "#3b82f6",
    portfolioId: P,
    ...values,
  },
});

const v4Rebalancing = (values: Record<string, unknown> = {}): UpgradeRecord => ({
  type: "rebalancing",
  id: R,
  parentId: null,
  sortKey: "a0",
  values: {
    accountId: A,
    accountName: "연금",
    portfolioId: P,
    portfolioName: "안정형",
    cashDelta: 50_000,
    startedAt: at("11-20"),
    completedAt: null,
    result: null,
    ...values,
  },
});

const v4Task = (values: Record<string, unknown> = {}): UpgradeRecord => ({
  type: "rebalancingTask",
  id: uuidv5(R, "alloc-1"),
  parentId: R,
  sortKey: "a1",
  values: {
    allocationId: "alloc-1",
    market: "KOSPI",
    ticker: "005930",
    name: "삼성전자",
    action: "매수",
    amount: 70_000,
    price: 70_000,
    quantity: 1,
    priceAsOf: null,
    priceKind: null,
    executedQuantity: null,
    executedPrice: null,
    orderedQuantity: null,
    orderedPrice: null,
    filledQuantity: null,
    filledAmount: null,
    done: false,
    ...values,
  },
});

describe("upgradeRecords 4 → 5", () => {
  it("turns the account type into a code and keeps the principal", () => {
    const [account] = upgradeRecords([v4Account()], 4, 5);
    expect(account).toEqual({
      type: "account",
      id: A,
      parentId: null,
      values: {
        accountName: "연금",
        accountKind: "pension",
        principal: 1_000_000,
        color: "#3b82f6",
        portfolioId: P,
      },
    });
  });

  it("maps every old account type and anything else to other", () => {
    const kinds = ["일반 투자 계좌", "ISA 계좌", "IRP 계좌", "해외 투자 계좌", "주식 계좌"].map(
      (accountType) => upgradeRecords([v4Account({ accountType })], 4, 5)[0]?.values.accountKind
    );
    expect(kinds).toEqual(["general", "isa", "irp", "foreign", "other"]);
  });

  it("drops the account amount records", () => {
    const record: UpgradeRecord = {
      type: "accountRecord",
      id: uuidv5(A, "2026-11-20"),
      parentId: A,
      values: { date: "2026-11-20", initialInvestment: 1, currentValue: 2 },
    };
    expect(upgradeRecords([v4Account(), record], 4, 5).map((r) => r.type)).toEqual(["account"]);
  });

  it("drops currency, memo, note and the synced drift start", () => {
    const out = upgradeRecords(
      [
        {
          type: "holding",
          id: "h1",
          parentId: A,
          values: {
            market: "KOSPI",
            ticker: "005930",
            name: "삼성전자",
            currency: "KRW",
            quantity: 3,
            memo: "",
          },
        },
        {
          type: "allocation",
          id: "al1",
          parentId: P,
          values: {
            market: "KOSPI",
            ticker: "005930",
            name: "삼성전자",
            currency: "KRW",
            targetPercent: 50,
          },
        },
        portfolio({
          note: "",
          driftMode: "absolute",
          driftThresholdPercent: 5,
          driftSince: at("11-20"),
        }),
      ],
      4
    );
    expect(out.map((r) => r.values)).toEqual([
      { market: "KOSPI", ticker: "005930", name: "삼성전자", quantity: 3 },
      { market: "KOSPI", ticker: "005930", name: "삼성전자", targetPercent: 50 },
      { name: "안정형", color: "#000", driftMode: "absolute", driftThresholdPercent: 5 },
    ]);
  });

  it("moves the account of a rebalancing into its own child record", () => {
    const result = { holdings: [], cash: 10, cashPercent: 100, cashBefore: 0 };
    const out = upgradeRecords([v4Rebalancing({ result })], 4, 5);
    expect(out).toEqual([
      {
        type: "rebalancing",
        id: R,
        parentId: null,
        sortKey: "a0",
        values: {
          portfolioId: P,
          portfolioName: "안정형",
          scope: "account",
          startedAt: at("11-20"),
          completedAt: null,
        },
      },
      {
        type: "rebalancingAccount",
        id: uuidv5(R, A),
        parentId: R,
        sortKey: null,
        values: { accountId: A, accountName: "연금", cashDelta: 50_000, result },
      },
    ]);
  });

  it("re-keys a task by its account and gives it a code action and a status", () => {
    const out = upgradeRecords([v4Rebalancing(), v4Task()], 4, 5);
    const task = byType(out, "rebalancingTask")[0];
    expect(task?.id).toBe(uuidv5(R, `${A}:alloc-1`));
    expect(task?.sortKey).toBe("a1");
    expect(task?.values).toMatchObject({ accountId: A, action: "buy", status: "pending" });
    expect(task?.values).not.toHaveProperty("done");
    expect(
      upgradeRecords([v4Rebalancing(), v4Task({ action: "매도" })], 4, 5)[2]?.values.action
    ).toBe("sell");
  });

  it("reads the status the way the app guessed it", () => {
    const status = (values: Record<string, unknown>) =>
      upgradeRecords([v4Rebalancing(), v4Task(values)], 4, 5)[2]?.values;
    expect(status({ orderedQuantity: 1, orderedPrice: 70_000 })).toMatchObject({
      status: "ordered",
    });
    expect(
      status({ orderedQuantity: 2, orderedPrice: 70_000, filledQuantity: 1, filledAmount: 69_000 })
    ).toMatchObject({ status: "ordered", filledQuantity: 1, filledAmount: 69_000 });
    // 체결: 실제로 사고판 수량·가격을 누적 수량·금액으로.
    expect(status({ done: true, executedQuantity: 2, executedPrice: 69_000 })).toMatchObject({
      status: "filled",
      filledQuantity: 2,
      filledAmount: 138_000,
    });
    // 값 없이 체크: 권장 수량·시작 가격대로 (비워 둔다).
    expect(status({ done: true })).toMatchObject({
      status: "filled",
      filledQuantity: null,
      filledAmount: null,
    });
    // 가격만 적었으면 권장 수량으로.
    expect(status({ done: true, executedPrice: 68_000 })).toMatchObject({
      status: "filled",
      filledQuantity: 1,
      filledAmount: 68_000,
    });
  });

  it("drops tasks whose rebalancing is gone", () => {
    expect(upgradeRecords([v4Task()], 4, 5)).toEqual([]);
  });

  it("leaves records already in the v5 shape alone (old fields may linger on a device)", () => {
    const once = upgradeRecords([v4Account(), v4Rebalancing(), v4Task({ done: true })], 4, 5);
    // 기기는 정의 밖 필드를 남긴다 — 옛 필드가 남은 v5 레코드를 다시 올려도 같다.
    const lingering = once.map((r) =>
      r.type === "account"
        ? { ...r, values: { ...r.values, accountType: "IRP 계좌" } }
        : r.type === "rebalancing"
          ? { ...r, values: { ...r.values, accountId: "someone-else" } }
          : r.type === "rebalancingTask"
            ? { ...r, values: { ...r.values, done: false } }
            : r
    );
    const twice = upgradeRecords(lingering, 4, 5);
    expect(twice.map((r) => [r.type, r.id])).toEqual(once.map((r) => [r.type, r.id]));
    expect(twice.find((r) => r.type === "account")?.values.accountKind).toBe("pension");
    expect(twice.find((r) => r.type === "rebalancingTask")?.values.status).toBe("filled");
  });
});

describe("upgradeRecords 6 → 7", () => {
  const v6 = (type: string, id: string, parentId: string | null): UpgradeRecord => ({
    type,
    id,
    parentId,
    values: {},
  });

  it("drops every v6 rebalancing record (they lack the start snapshot the new shape needs)", () => {
    const records = [
      v6("account", A, null),
      v6("rebalancing", R, null),
      v6("rebalancingAccount", uuidv5(R, A), R),
      v6("rebalancingTask", uuidv5(R, `${A}:al1`), R),
    ];
    expect(upgradeRecords(records, 6).map((r) => r.type)).toEqual(["account"]);
  });

  it("keeps the same array when there is no rebalancing", () => {
    const records = [v6("account", A, null)];
    expect(upgradeRecords(records, 6)).toBe(records);
  });
});

describe("upgradeRecords 7 → 8", () => {
  const v7 = (type: string, sortKey: string | null): UpgradeRecord => ({
    type,
    id: `${type}-1`,
    parentId: null,
    sortKey,
    values: {},
  });

  it("clears the sortKey of every type that lost it", () => {
    const types = ["account", "holding", "cash", "allocation", "goal", "wish"];
    const out = upgradeRecords(
      types.map((type) => v7(type, "a0")),
      7
    );
    expect(out.map((r) => [r.type, r.sortKey])).toEqual(types.map((type) => [type, null]));
  });

  it("keeps the portfolio sortKey", () => {
    expect(upgradeRecords([v7("portfolio", "a0"), v7("account", "a1")], 7)[0]?.sortKey).toBe("a0");
  });

  it("keeps the same array when no sortKey is left to clear", () => {
    const records = [v7("portfolio", "a0"), v7("account", null)];
    expect(upgradeRecords(records, 7)).toBe(records);
  });
});

describe("upgradeRecords 8 → 9", () => {
  const order = (filledAmount: unknown, id = "order-1"): UpgradeRecord => ({
    type: "rebalancingOrder",
    id,
    parentId: "task-1",
    values: { quantity: 3, price: 1000.5, filledQuantity: 3, filledAmount, status: "filled" },
  });

  it("rounds the filled amount of an order to a whole won", () => {
    const [out] = upgradeRecords([order(3001.5)], 8);
    expect(out?.values.filledAmount).toBe(3002);
  });

  it("keeps the other order fields", () => {
    const [out] = upgradeRecords([order(3001.5)], 8);
    expect(out?.values).toEqual({
      quantity: 3,
      price: 1000.5,
      filledQuantity: 3,
      filledAmount: 3002,
      status: "filled",
    });
  });

  it("keeps the same array when every filled amount is already whole", () => {
    const records = [order(3000), order(0, "order-2")];
    expect(upgradeRecords(records, 8)).toBe(records);
  });
});
