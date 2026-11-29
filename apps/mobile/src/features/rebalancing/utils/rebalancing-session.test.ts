import { describe, expect, it } from "vitest";
import type {
  RebalancingSession,
  RebalancingSessionAccount,
  RebalancingTask,
} from "../types/types";
import {
  canCompleteRebalancing,
  cancelRebalancingTaskOrder,
  completeRebalancing,
  completeRebalancingTaskWith,
  executedPriceFor,
  executedPriceOf,
  executedQuantityOf,
  fillRebalancingTaskOrder,
  findInProgressForAccount,
  groupRebalancingTasks,
  inProgressAccountIds,
  isPartiallyFilled,
  isRebalancingStopped,
  orderRebalancingTaskWith,
  rebalancingProgress,
  rebalancingTaskStatus,
  remainingOrderQuantity,
  sessionAccount,
  toggleRebalancingTask,
  visibleRebalancingTasks,
} from "./rebalancing-session";

function task(id: string, filled = false): RebalancingTask {
  return {
    id,
    accountId: "acc",
    allocationId: id,
    market: "KOSPI",
    ticker: id,
    name: id,
    action: "buy",
    amount: 1000,
    price: null,
    quantity: null,
    priceAsOf: null,
    priceKind: null,
    status: filled ? "filled" : "pending",
    orderedQuantity: null,
    orderedPrice: null,
    filledQuantity: null,
    filledAmount: null,
  };
}

function account(accountId = "acc"): RebalancingSessionAccount {
  return { accountId, accountName: "연금", cashDelta: 0, result: null };
}

function session(overrides: Partial<RebalancingSession> = {}): RebalancingSession {
  return {
    id: "s1",
    portfolioId: "p",
    portfolioName: "안정형",
    scope: "account",
    accounts: [account()],
    tasks: [task("a"), task("b")],
    startedAt: "2026-11-01T00:00:00.000Z",
    completedAt: null,
    ...overrides,
  };
}

const NOW = "2026-11-08T09:00:00.000Z";

describe("toggleRebalancingTask", () => {
  it("marks a task filled without completing while others remain", () => {
    const result = toggleRebalancingTask(session(), "a");

    expect(result.tasks.map((t) => t.status)).toEqual(["filled", "pending"]);
    expect(result.completedAt).toBeNull();
  });

  it("keeps the rebalancing in progress when the last task is done", () => {
    const result = toggleRebalancingTask(session({ tasks: [task("a", true), task("b")] }), "b");

    expect(result.tasks.every((t) => t.status === "filled")).toBe(true);
    expect(result.completedAt).toBeNull();
  });

  it("ignores toggles on a completed rebalancing", () => {
    const completed = session({ tasks: [task("a", true), task("b", true)], completedAt: NOW });

    expect(toggleRebalancingTask(completed, "a")).toBe(completed);
  });

  it("returns the same session for an unknown task id", () => {
    const original = session();

    expect(toggleRebalancingTask(original, "missing")).toBe(original);
  });
});

describe("rebalancingProgress", () => {
  it("counts done tasks out of the total", () => {
    expect(rebalancingProgress(session({ tasks: [task("a", true), task("b")] }))).toEqual({
      done: 1,
      total: 2,
    });
  });
});

describe("findInProgressForAccount", () => {
  it("finds the in-progress rebalancing for the account and skips completed ones", () => {
    const done = session({ id: "done", completedAt: NOW });
    const active = session({ id: "active" });
    const other = session({ id: "other", accounts: [account("other-acc")] });

    expect(findInProgressForAccount([done, other, active], "acc")?.id).toBe("active");
  });

  it("returns undefined when the account has nothing in progress", () => {
    expect(findInProgressForAccount([session({ completedAt: NOW })], "acc")).toBeUndefined();
  });
});

describe("visibleRebalancingTasks", () => {
  it("hides done tasks while the rebalancing is in progress", () => {
    const result = visibleRebalancingTasks(session({ tasks: [task("a", true), task("b")] }), false);

    expect(result.map((t) => t.id)).toEqual(["b"]);
  });

  it("shows every task when show-all is on", () => {
    const result = visibleRebalancingTasks(session({ tasks: [task("a", true), task("b")] }), true);

    expect(result.map((t) => t.id)).toEqual(["a", "b"]);
  });

  it("shows nothing once every task is checked, before completing", () => {
    const result = visibleRebalancingTasks(
      session({ tasks: [task("a", true), task("b", true)] }),
      false
    );

    expect(result).toEqual([]);
  });

  it("shows every task of a completed rebalancing even without show-all", () => {
    const result = visibleRebalancingTasks(
      session({ tasks: [task("a", true), task("b", true)], completedAt: NOW }),
      false
    );

    expect(result.map((t) => t.id)).toEqual(["a", "b"]);
  });
});

describe("canCompleteRebalancing", () => {
  it("is true while tasks remain unchecked", () => {
    expect(canCompleteRebalancing(session({ tasks: [task("a", true), task("b")] }))).toBe(true);
  });

  it("is true when every task is done and it is still in progress", () => {
    expect(canCompleteRebalancing(session({ tasks: [task("a", true), task("b", true)] }))).toBe(
      true
    );
  });

  it("is false once completed", () => {
    expect(
      canCompleteRebalancing(
        session({ tasks: [task("a", true), task("b", true)], completedAt: NOW })
      )
    ).toBe(false);
  });
});

describe("completeRebalancing", () => {
  it("stamps completedAt when every task is done", () => {
    const result = completeRebalancing(session({ tasks: [task("a", true), task("b", true)] }), NOW);

    expect(result.completedAt).toBe(NOW);
  });

  it("stamps completedAt even with unchecked tasks, leaving them unchecked", () => {
    const result = completeRebalancing(session({ tasks: [task("a", true), task("b")] }), NOW);

    expect(result.completedAt).toBe(NOW);
    expect(result.tasks.map((t) => t.status)).toEqual(["filled", "pending"]);
  });

  it("does nothing to an already completed rebalancing", () => {
    const completed = session({ completedAt: "2026-11-01T00:00:00.000Z" });

    expect(completeRebalancing(completed, NOW)).toBe(completed);
  });

  it("keeps the result snapshot taken when it was applied, on the session's account", () => {
    const snapshot = { holdings: [], cash: 1_000, cashPercent: 100 };

    const result = completeRebalancing(session(), NOW, snapshot);

    expect(result.accounts).toEqual([{ ...account(), result: snapshot }]);
    expect(sessionAccount(result)?.result).toEqual(snapshot);
  });

  it("records no result when it was not applied to the account", () => {
    expect(sessionAccount(completeRebalancing(session(), NOW))?.result).toBeNull();
  });
});

describe("inProgressAccountIds", () => {
  it("collects accounts that have a rebalancing in progress, skipping completed ones", () => {
    const sessions = [
      session({ id: "1", accounts: [account("acc-a")] }),
      session({ id: "2", accounts: [account("acc-b")], completedAt: NOW }),
    ];

    expect(inProgressAccountIds(sessions)).toEqual(new Set(["acc-a"]));
  });

  it("counts an account whose tasks are all checked but not yet completed", () => {
    const sessions = [session({ accounts: [account("acc-a")], tasks: [task("a", true)] })];

    expect(inProgressAccountIds(sessions).has("acc-a")).toBe(true);
  });
});

describe("isRebalancingStopped", () => {
  it("is true for a completed rebalancing with unchecked tasks", () => {
    expect(
      isRebalancingStopped(session({ tasks: [task("a", true), task("b")], completedAt: NOW }))
    ).toBe(true);
  });

  it("is false when every task was done", () => {
    expect(
      isRebalancingStopped(session({ tasks: [task("a", true), task("b", true)], completedAt: NOW }))
    ).toBe(false);
  });

  it("is false while still in progress", () => {
    expect(isRebalancingStopped(session({ tasks: [task("a")] }))).toBe(false);
  });
});

describe("groupRebalancingTasks", () => {
  const ordered = (id: string): RebalancingTask => ({
    ...task(id),
    status: "ordered",
    orderedQuantity: 3,
    orderedPrice: 1_000,
  });

  it("splits tasks into pending, ordered and filled, keeping their order", () => {
    const result = groupRebalancingTasks([task("a", true), ordered("b"), task("c"), ordered("d")]);

    expect(result.pending.map((t) => t.id)).toEqual(["c"]);
    expect(result.ordered.map((t) => t.id)).toEqual(["b", "d"]);
    expect(result.filled.map((t) => t.id)).toEqual(["a"]);
  });

  it("keeps a just-ordered task in pending while it animates out", () => {
    const result = groupRebalancingTasks([ordered("a"), task("b")], new Map([["a", "pending"]]));

    expect(result.pending.map((t) => t.id)).toEqual(["a", "b"]);
    expect(result.ordered).toEqual([]);
  });

  it("keeps a just-filled order in ordered while it animates out", () => {
    const filled: RebalancingTask = { ...ordered("a"), status: "filled" };
    const result = groupRebalancingTasks([filled], new Map([["a", "ordered"]]));

    expect(result.ordered.map((t) => t.id)).toEqual(["a"]);
    expect(result.filled).toEqual([]);
  });

  it("returns empty groups for no tasks", () => {
    expect(groupRebalancingTasks([])).toEqual({ pending: [], ordered: [], filled: [] });
  });
});

describe("rebalancingTaskStatus", () => {
  it("is pending before an order is recorded", () => {
    expect(rebalancingTaskStatus(task("a"))).toBe("pending");
  });

  it("is the stored status, not guessed from the order values", () => {
    const ordered: RebalancingTask = { ...task("a"), status: "ordered" };
    const pendingWithLeftovers = { ...task("a"), orderedQuantity: 3, orderedPrice: 1_000 };

    expect(rebalancingTaskStatus(ordered)).toBe("ordered");
    expect(rebalancingTaskStatus(pendingWithLeftovers)).toBe("pending");
  });

  it("is filled once filled, whether or not it was ordered first", () => {
    expect(rebalancingTaskStatus(task("a", true))).toBe("filled");
  });
});

describe("orderRebalancingTaskWith", () => {
  it("records the order quantity and price, keeping the recommendation", () => {
    const result = orderRebalancingTaskWith(session(), "a", 4, 1_050);
    const ordered = result.tasks.find((t) => t.id === "a");

    expect(ordered).toMatchObject({ orderedQuantity: 4, orderedPrice: 1_050, status: "ordered" });
    expect(ordered?.amount).toBe(1000);
  });

  it("amends an order that is still waiting to fill (주문 정정)", () => {
    const ordered = orderRebalancingTaskWith(session(), "a", 4, 1_050);

    const amended = orderRebalancingTaskWith(ordered, "a", 6, 1_000);
    const task = amended.tasks.find((t) => t.id === "a");

    expect(task).toMatchObject({ orderedQuantity: 6, orderedPrice: 1_000, status: "ordered" });
    expect(rebalancingTaskStatus(task!)).toBe("ordered");
  });

  it("does not change a filled task", () => {
    const s = session({ tasks: [task("a", true)] });
    expect(orderRebalancingTaskWith(s, "a", 4, 1_050)).toBe(s);
  });

  it("does not change a completed rebalancing", () => {
    const s = session({ completedAt: NOW });
    expect(orderRebalancingTaskWith(s, "a", 4, 1_050)).toBe(s);
  });
});

describe("cancelRebalancingTaskOrder", () => {
  it("returns an ordered task to pending", () => {
    const ordered = orderRebalancingTaskWith(session(), "a", 4, 1_050);
    const result = cancelRebalancingTaskOrder(ordered, "a");

    expect(rebalancingTaskStatus(result.tasks[0]!)).toBe("pending");
    expect(result.tasks[0]).toMatchObject({ orderedQuantity: null, orderedPrice: null });
  });

  it("does not change a filled task", () => {
    const s = session({ tasks: [{ ...task("a", true), orderedQuantity: 4, orderedPrice: 1_050 }] });
    expect(cancelRebalancingTaskOrder(s, "a")).toBe(s);
  });
});

describe("unfilling a task (toggleRebalancingTask on a filled task)", () => {
  const filled = (values: Partial<RebalancingTask>): RebalancingSession =>
    session({ tasks: [{ ...task("a", true), ...values }] });

  it("returns it to ordered when it had been ordered", () => {
    const s = filled({ orderedQuantity: 4, orderedPrice: 1_050 });
    expect(rebalancingTaskStatus(toggleRebalancingTask(s, "a").tasks[0]!)).toBe("ordered");
  });

  it("clears the filled values when the whole order had filled", () => {
    const s = filled({
      orderedQuantity: 4,
      orderedPrice: 1_050,
      filledQuantity: 4,
      filledAmount: 4_200,
    });

    const result = toggleRebalancingTask(s, "a").tasks[0]!;

    expect(result).toMatchObject({
      status: "ordered",
      orderedQuantity: 4,
      filledQuantity: null,
      filledAmount: null,
    });
    expect(remainingOrderQuantity(result)).toBe(4);
  });

  it("keeps a partial fill (less than the order) as a partially filled order", () => {
    const s = filled({
      orderedQuantity: 10,
      orderedPrice: 1_000,
      filledQuantity: 4,
      filledAmount: 3_960,
    });

    const result = toggleRebalancingTask(s, "a").tasks[0]!;

    expect(result).toMatchObject({ status: "ordered", filledQuantity: 4, filledAmount: 3_960 });
    expect(isPartiallyFilled(result)).toBe(true);
  });

  it("returns it to pending with no filled values when it had not been ordered", () => {
    const s = filled({ filledQuantity: 50, filledAmount: 5_000 });

    expect(toggleRebalancingTask(s, "a").tasks[0]).toMatchObject({
      status: "pending",
      filledQuantity: null,
      filledAmount: null,
    });
  });
});

describe("filling a task (toggleRebalancingTask on a pending or ordered task)", () => {
  it("fills a pending task without values — traded at the recommendation", () => {
    const s = session({ tasks: [{ ...task("a"), quantity: 5, price: 1_000 }] });

    const result = toggleRebalancingTask(s, "a").tasks[0]!;

    expect(result).toMatchObject({ status: "filled", filledQuantity: null, filledAmount: null });
    expect([executedQuantityOf(result), executedPriceOf(result)]).toEqual([5, 1_000]);
  });

  it("fills an ordered task, keeping the order and what was filled so far", () => {
    const s = session({
      tasks: [
        {
          ...task("a"),
          status: "ordered",
          orderedQuantity: 10,
          orderedPrice: 1_000,
          filledQuantity: 4,
          filledAmount: 3_960,
        },
      ],
    });

    expect(toggleRebalancingTask(s, "a").tasks[0]).toMatchObject({
      status: "filled",
      orderedQuantity: 10,
      filledQuantity: 4,
      filledAmount: 3_960,
    });
  });
});

describe("completeRebalancingTaskWith", () => {
  const planned = { ...task("a"), quantity: 54, price: 104_010 };

  it("fills the task with the quantity actually traded, keeping the recommendation", () => {
    const result = completeRebalancingTaskWith(session({ tasks: [planned] }), "a", 50);

    expect(result.tasks[0]).toMatchObject({
      status: "filled",
      quantity: 54,
      filledQuantity: 50,
      filledAmount: null,
    });
    // 가격 없이 기록하면 시작 시점 가격으로 본다.
    expect(executedPriceOf(result.tasks[0]!)).toBe(104_010);
  });

  it("records the amount actually traded (quantity × price), keeping the snapshot price", () => {
    const result = completeRebalancingTaskWith(session({ tasks: [planned] }), "a", 50, 103_500);

    expect(result.tasks[0]).toMatchObject({ price: 104_010, filledAmount: 50 * 103_500 });
    expect(executedPriceOf(result.tasks[0]!)).toBe(103_500);
  });

  it("changes the recorded quantity of a filled task, keeping the recorded price", () => {
    const filled = completeRebalancingTaskWith(session({ tasks: [planned] }), "a", 50, 103_500);

    const result = completeRebalancingTaskWith(filled, "a", 54);

    expect(result.tasks[0]).toMatchObject({
      status: "filled",
      filledQuantity: 54,
      filledAmount: 54 * 103_500,
    });
  });

  it("does not change a completed rebalancing", () => {
    const completed = session({ tasks: [planned], completedAt: NOW });

    expect(completeRebalancingTaskWith(completed, "a", 50)).toBe(completed);
  });

  it("ignores an unknown task", () => {
    const s = session({ tasks: [planned] });

    expect(completeRebalancingTaskWith(s, "nope", 50)).toBe(s);
  });
});

describe("executedQuantityOf", () => {
  it("is null for a task that is not filled", () => {
    expect(executedQuantityOf({ ...task("a"), quantity: 54 })).toBeNull();
  });

  it("is the quantity actually traded once recorded", () => {
    expect(executedQuantityOf({ ...task("a", true), quantity: 54, filledQuantity: 50 })).toBe(50);
  });

  it("treats a task checked without a quantity as traded at the recommendation", () => {
    expect(executedQuantityOf({ ...task("a", true), quantity: 54 })).toBe(54);
  });
});

describe("executedPriceOf", () => {
  it("is null for a task that is not filled", () => {
    expect(executedPriceOf({ ...task("a"), price: 104_010 })).toBeNull();
  });

  it("is the price actually traded at once recorded", () => {
    expect(
      executedPriceOf({
        ...task("a", true),
        price: 104_010,
        filledQuantity: 2,
        filledAmount: 207_000,
      })
    ).toBe(103_500);
  });

  it("uses the snapshot price when a quantity was recorded without a price", () => {
    expect(
      executedPriceOf({ ...task("a", true), price: 104_010, filledQuantity: 2, filledAmount: null })
    ).toBe(104_010);
  });

  it("treats a task checked without a price as traded at the snapshot price", () => {
    expect(executedPriceOf({ ...task("a", true), price: 104_010 })).toBe(104_010);
  });
});

describe("executedPriceFor", () => {
  const traded = (
    id: string,
    ticker: string,
    price: number,
    executedPrice?: number
  ): RebalancingTask => ({
    ...task(id, true),
    ticker,
    price,
    filledQuantity: executedPrice === undefined ? null : 1,
    filledAmount: executedPrice ?? null,
  });

  it("is the traded price of the stock's filled task", () => {
    const tasks = [traded("a", "A", 10_000, 10_050), traded("b", "B", 20_000)];

    expect(executedPriceFor(tasks, "KOSPI", "A")).toBe(10_050);
    expect(executedPriceFor(tasks, "KOSPI", "B")).toBe(20_000);
  });

  it("is null for a stock that was not traded", () => {
    const tasks = [{ ...task("a"), ticker: "A", price: 10_000 }];

    expect(executedPriceFor(tasks, "KOSPI", "A")).toBeNull();
    expect(executedPriceFor(tasks, "KOSPI", "Z")).toBeNull();
  });
});

describe("partial fills (부분 체결)", () => {
  // 10주 × 1,000원 매수 주문
  const ordered = () => orderRebalancingTaskWith(session(), "a", 10, 1_000);
  const taskA = (s: RebalancingSession) => s.tasks.find((t) => t.id === "a")!;

  it("records a fill short of the order and keeps the rest ordered", () => {
    const result = taskA(fillRebalancingTaskOrder(ordered(), "a", 4, 990));

    expect(result).toMatchObject({ status: "ordered", filledQuantity: 4, filledAmount: 3_960 });
    expect(rebalancingTaskStatus(result)).toBe("ordered");
    expect(isPartiallyFilled(result)).toBe(true);
    expect(remainingOrderQuantity(result)).toBe(6);
  });

  it("keeps the order quantity and price as placed", () => {
    const result = taskA(fillRebalancingTaskOrder(ordered(), "a", 4, 990));

    expect(result).toMatchObject({ orderedQuantity: 10, orderedPrice: 1_000 });
  });

  it("adds a further partial fill to what was filled before", () => {
    const once = fillRebalancingTaskOrder(ordered(), "a", 4, 990);

    const result = taskA(fillRebalancingTaskOrder(once, "a", 3, 1_000));

    expect(result).toMatchObject({ status: "ordered", filledQuantity: 7, filledAmount: 6_960 });
    expect(remainingOrderQuantity(result)).toBe(3);
  });

  it("fills the task once the remainder is filled, at the average price", () => {
    const once = fillRebalancingTaskOrder(ordered(), "a", 4, 900);

    const result = taskA(fillRebalancingTaskOrder(once, "a", 6, 1_000));

    expect(result).toMatchObject({ status: "filled", filledQuantity: 10, filledAmount: 9_600 });
    expect(executedPriceOf(result)).toBe(960);
  });

  it("fills the task at the entered values when the whole order fills at once", () => {
    const result = taskA(fillRebalancingTaskOrder(ordered(), "a", 10, 990));

    expect(result).toMatchObject({ status: "filled", filledQuantity: 10, filledAmount: 9_900 });
  });

  it("fills the task when more than the remainder is entered", () => {
    const once = fillRebalancingTaskOrder(ordered(), "a", 4, 1_000);

    const result = taskA(fillRebalancingTaskOrder(once, "a", 8, 1_000));

    expect(result).toMatchObject({ status: "filled", filledQuantity: 12 });
  });

  it("does not record a fill on a task that has no order", () => {
    const s = session();
    expect(fillRebalancingTaskOrder(s, "a", 4, 1_000)).toBe(s);
  });

  it("does not record a fill on a completed rebalancing", () => {
    const s = { ...ordered(), completedAt: NOW };
    expect(fillRebalancingTaskOrder(s, "a", 4, 1_000)).toBe(s);
  });

  it("cancelling the remainder fills the task with what was filled (잔량 취소)", () => {
    const once = fillRebalancingTaskOrder(ordered(), "a", 4, 990);

    const result = taskA(cancelRebalancingTaskOrder(once, "a"));

    expect(result).toMatchObject({ status: "filled", filledQuantity: 4, filledAmount: 3_960 });
    expect(executedPriceOf(result)).toBe(990);
  });

  it("unfilling a fully filled order returns it to the order with nothing filled", () => {
    const once = fillRebalancingTaskOrder(ordered(), "a", 4, 990);
    const filled = fillRebalancingTaskOrder(once, "a", 6, 1_000);

    const result = taskA(toggleRebalancingTask(filled, "a"));

    expect(rebalancingTaskStatus(result)).toBe("ordered");
    expect(result).toMatchObject({ filledQuantity: null, filledAmount: null });
    expect(remainingOrderQuantity(result)).toBe(10);
  });

  it("unfilling a task whose remainder was cancelled returns it to the partial order", () => {
    const once = fillRebalancingTaskOrder(ordered(), "a", 4, 990);
    const cancelled = cancelRebalancingTaskOrder(once, "a");

    const result = taskA(toggleRebalancingTask(cancelled, "a"));

    expect(rebalancingTaskStatus(result)).toBe("ordered");
    expect(result).toMatchObject({ filledQuantity: 4, filledAmount: 3_960 });
    expect(remainingOrderQuantity(result)).toBe(6);
  });

  it("amends the order of a partially filled task to more than was filled", () => {
    const once = fillRebalancingTaskOrder(ordered(), "a", 4, 990);

    const result = taskA(orderRebalancingTaskWith(once, "a", 8, 1_010));

    expect(result).toMatchObject({ orderedQuantity: 8, orderedPrice: 1_010, filledQuantity: 4 });
    expect(remainingOrderQuantity(result)).toBe(4);
  });

  it("does not amend the order to no more than was already filled", () => {
    const once = fillRebalancingTaskOrder(ordered(), "a", 4, 990);

    expect(orderRebalancingTaskWith(once, "a", 4, 1_000)).toBe(once);
  });

  it("counts the partial fill as traded so far", () => {
    const result = taskA(fillRebalancingTaskOrder(ordered(), "a", 4, 990));

    expect(executedQuantityOf(result)).toBe(4);
    expect(executedPriceOf(result)).toBe(990);
  });

  it("does not treat an order with nothing filled as a partial fill", () => {
    const nothingFilled: RebalancingTask = {
      ...task("a"),
      status: "ordered",
      orderedQuantity: 10,
      orderedPrice: 1_000,
      filledQuantity: 0,
      filledAmount: 0,
    };

    expect(isPartiallyFilled(nothingFilled)).toBe(false);
    expect(executedQuantityOf(nothingFilled)).toBeNull();
    expect(remainingOrderQuantity(nothingFilled)).toBe(10);
  });

  it("has no remainder when the task is not ordered", () => {
    expect(remainingOrderQuantity(task("a"))).toBe(0);
    expect(remainingOrderQuantity(task("a", true))).toBe(0);
  });
});
