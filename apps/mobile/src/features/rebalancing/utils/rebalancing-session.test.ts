import { describe, expect, it } from "vitest";
import {
  accountFixture,
  cancelledOrder,
  filledOrder,
  holdFixture,
  openOrder,
  sessionFixture,
  taskFixture,
} from "../testing/fixtures";
import type { RebalancingSession, RebalancingTask } from "../types/types";
import {
  canCompleteRebalancing,
  cancelRebalancingTaskOrder,
  cashDeltaOf,
  completeRebalancing,
  completeRebalancingTaskWith,
  currentOrderOf,
  executedPriceFor,
  executedPriceOf,
  executedQuantityOf,
  fillRebalancingTaskOrder,
  findInProgressForAccount,
  groupRebalancingTasks,
  inProgressAccountIds,
  isPartiallyFilled,
  isRebalancingStopped,
  openOrderOf,
  orderRebalancingTaskWith,
  rebalancingProgress,
  rebalancingTaskStatus,
  remainingOrderQuantity,
  sessionAccount,
  toggleRebalancingTask,
  visibleRebalancingTasks,
} from "./rebalancing-session";

/** 할 일 — 권장 1주 × 1,000원. `filled` 면 그대로 체결한 주문이 있다. */
function task(id: string, filled = false): RebalancingTask {
  return taskFixture({
    id,
    price: 1_000,
    quantity: 1,
    orders: filled ? [filledOrder(1, 1_000)] : [],
  });
}

const account = (accountId = "acc") => accountFixture({ accountId });

function session(overrides: Partial<RebalancingSession> = {}): RebalancingSession {
  return sessionFixture({ tasks: [task("a"), task("b")], ...overrides });
}

const NOW = "2026-11-08T09:00:00.000Z";
const ended = { status: "completed", endedAt: NOW } as const;
const statuses = (s: RebalancingSession) => s.tasks.map(rebalancingTaskStatus);

describe("toggleRebalancingTask", () => {
  it("marks a task filled without completing while others remain", () => {
    const result = toggleRebalancingTask(session(), "a", NOW);

    expect(statuses(result)).toEqual(["filled", "pending"]);
    expect(result.status).toBe("in_progress");
  });

  it("keeps the rebalancing in progress when the last task is done", () => {
    const result = toggleRebalancingTask(session({ tasks: [task("a", true), task("b")] }), "b");

    expect(statuses(result)).toEqual(["filled", "filled"]);
    expect(result.status).toBe("in_progress");
    expect(result.endedAt).toBeNull();
  });

  it("ignores toggles on an ended rebalancing", () => {
    const completed = session({ tasks: [task("a", true), task("b", true)], ...ended });

    expect(toggleRebalancingTask(completed, "a")).toBe(completed);
  });

  it("returns the same session for an unknown task id", () => {
    const original = session();

    expect(toggleRebalancingTask(original, "missing")).toBe(original);
  });

  it("cannot check an unpriced task without a recorded trade", () => {
    const unpriced = taskFixture({ id: "a", price: null, quantity: null });
    const result = toggleRebalancingTask(session({ tasks: [unpriced] }), "a");

    expect(statuses(result)).toEqual(["pending"]);
  });
});

describe("rebalancingProgress", () => {
  it("counts done tasks out of the total", () => {
    expect(rebalancingProgress(session({ tasks: [task("a", true), task("b")] }))).toEqual({
      done: 1,
      total: 2,
    });
  });

  it("does not count hold rows", () => {
    const s = session({ tasks: [task("a", true)], holds: [holdFixture()] });
    expect(rebalancingProgress(s)).toEqual({ done: 1, total: 1 });
  });
});

describe("findInProgressForAccount", () => {
  it("finds the in-progress rebalancing for the account and skips ended ones", () => {
    const done = session({ id: "done", ...ended });
    const active = session({ id: "active" });
    const other = session({ id: "other", accounts: [account("other-acc")] });

    expect(findInProgressForAccount([done, other, active], "acc")?.id).toBe("active");
  });

  it("returns undefined when the account has nothing in progress", () => {
    expect(findInProgressForAccount([session(ended)], "acc")).toBeUndefined();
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

  it("shows every task of an ended rebalancing even without show-all", () => {
    const result = visibleRebalancingTasks(
      session({ tasks: [task("a", true), task("b", true)], ...ended }),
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

  it("is false once ended", () => {
    expect(
      canCompleteRebalancing(session({ tasks: [task("a", true), task("b", true)], ...ended }))
    ).toBe(false);
  });
});

describe("completeRebalancing", () => {
  it("completes when every task is done", () => {
    const result = completeRebalancing(session({ tasks: [task("a", true), task("b", true)] }), NOW);

    expect(result).toMatchObject({ status: "completed", endedAt: NOW, stopReason: null });
  });

  it("stops (by the user) with unchecked tasks, leaving them unchecked", () => {
    const result = completeRebalancing(session({ tasks: [task("a", true), task("b")] }), NOW);

    expect(result).toMatchObject({ status: "stopped", endedAt: NOW, stopReason: "user" });
    expect(statuses(result)).toEqual(["filled", "pending"]);
  });

  it("does nothing to an already ended rebalancing", () => {
    const completed = session({ status: "completed", endedAt: "2026-11-01T00:00:00.000Z" });

    expect(completeRebalancing(completed, NOW)).toBe(completed);
  });

  it("marks the account applied and keeps the result price of each task and hold", () => {
    const s = session({ tasks: [task("a", true)], holds: [holdFixture({ id: "h" })] });
    const prices = new Map([
      ["a", 1_010],
      ["h", 2_000],
    ]);

    const result = completeRebalancing(s, NOW, prices);

    expect(sessionAccount(result)?.applied).toBe(true);
    expect(result.tasks[0]?.resultPrice).toBe(1_010);
    expect(result.holds[0]?.resultPrice).toBe(2_000);
  });

  it("is not applied and keeps no result price when it was not applied to the account", () => {
    const result = completeRebalancing(session({ tasks: [task("a", true)] }), NOW);

    expect(sessionAccount(result)?.applied).toBe(false);
    expect(result.tasks[0]?.resultPrice).toBeNull();
  });
});

describe("cashDeltaOf", () => {
  it("is the tradable amount minus the start cash", () => {
    expect(cashDeltaOf(accountFixture({ startCash: 1_000, tradableAmount: 1_500 }))).toBe(500);
    expect(cashDeltaOf(accountFixture({ startCash: 1_000, tradableAmount: 700 }))).toBe(-300);
  });

  it("is 0 without an account", () => {
    expect(cashDeltaOf(null)).toBe(0);
  });
});

describe("inProgressAccountIds", () => {
  it("collects accounts that have a rebalancing in progress, skipping ended ones", () => {
    const sessions = [
      session({ id: "1", accounts: [account("acc-a")] }),
      session({ id: "2", accounts: [account("acc-b")], ...ended }),
    ];

    expect(inProgressAccountIds(sessions)).toEqual(new Set(["acc-a"]));
  });

  it("counts an account whose tasks are all checked but not yet completed", () => {
    const sessions = [session({ accounts: [account("acc-a")], tasks: [task("a", true)] })];

    expect(inProgressAccountIds(sessions).has("acc-a")).toBe(true);
  });
});

describe("isRebalancingStopped", () => {
  it("is true for a stopped rebalancing", () => {
    expect(
      isRebalancingStopped(
        session({ tasks: [task("a", true), task("b")], status: "stopped", stopReason: "user" })
      )
    ).toBe(true);
  });

  it("is false for a completed one", () => {
    expect(isRebalancingStopped(session({ tasks: [task("a", true)], ...ended }))).toBe(false);
  });

  it("is false while still in progress", () => {
    expect(isRebalancingStopped(session({ tasks: [task("a")] }))).toBe(false);
  });
});

describe("groupRebalancingTasks", () => {
  const ordered = (id: string): RebalancingTask => ({ ...task(id), orders: [openOrder(3, 1_000)] });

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
    const filled: RebalancingTask = { ...task("a"), orders: [filledOrder(3, 1_000)] };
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

  it("is ordered while an order is open, even with part of it filled", () => {
    expect(rebalancingTaskStatus({ ...task("a"), orders: [openOrder(3, 1_000)] })).toBe("ordered");
    expect(rebalancingTaskStatus({ ...task("a"), orders: [openOrder(3, 1_000, 1)] })).toBe(
      "ordered"
    );
  });

  it("is pending again when the only order was cancelled with nothing filled", () => {
    expect(rebalancingTaskStatus({ ...task("a"), orders: [cancelledOrder(3, 1_000)] })).toBe(
      "pending"
    );
  });

  it("is filled once something filled and no order is open", () => {
    expect(rebalancingTaskStatus(task("a", true))).toBe("filled");
    expect(rebalancingTaskStatus({ ...task("a"), orders: [cancelledOrder(3, 1_000, 1)] })).toBe(
      "filled"
    );
  });
});

describe("orderRebalancingTaskWith", () => {
  it("records a new open order, keeping the recommendation", () => {
    const result = orderRebalancingTaskWith(session(), "a", 4, 1_050, NOW);
    const ordered = result.tasks.find((t) => t.id === "a")!;

    expect(ordered.orders).toEqual([
      expect.objectContaining({
        quantity: 4,
        price: 1_050,
        filledQuantity: 0,
        status: "open",
        orderedAt: NOW,
      }),
    ]);
    expect(ordered.orders[0]?.id).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-7/);
    expect(ordered.amount).toBe(1000);
    expect(rebalancingTaskStatus(ordered)).toBe("ordered");
  });

  it("amends an order that is still waiting to fill (주문 정정)", () => {
    const ordered = orderRebalancingTaskWith(session(), "a", 4, 1_050);

    const amended = orderRebalancingTaskWith(ordered, "a", 6, 1_000);
    const t = amended.tasks.find((x) => x.id === "a")!;

    expect(t.orders).toHaveLength(1);
    expect(openOrderOf(t)).toMatchObject({ quantity: 6, price: 1_000, status: "open" });
  });

  it("places a new order after a cancelled one", () => {
    const cancelled = cancelRebalancingTaskOrder(
      orderRebalancingTaskWith(session(), "a", 4, 1_050),
      "a"
    );

    const t = orderRebalancingTaskWith(cancelled, "a", 5, 1_000).tasks[0]!;

    expect(t.orders.map((o) => o.status)).toEqual(["cancelled", "open"]);
    expect(currentOrderOf(t)).toMatchObject({ quantity: 5, price: 1_000 });
  });

  it("does not change a filled task", () => {
    const s = session({ tasks: [task("a", true)] });
    expect(orderRebalancingTaskWith(s, "a", 4, 1_050)).toBe(s);
  });

  it("does not change an ended rebalancing", () => {
    const s = session(ended);
    expect(orderRebalancingTaskWith(s, "a", 4, 1_050)).toBe(s);
  });
});

describe("cancelRebalancingTaskOrder", () => {
  it("returns an ordered task to pending, keeping the cancelled order", () => {
    const ordered = orderRebalancingTaskWith(session(), "a", 4, 1_050);
    const result = cancelRebalancingTaskOrder(ordered, "a");

    expect(rebalancingTaskStatus(result.tasks[0]!)).toBe("pending");
    expect(result.tasks[0]?.orders.map((o) => o.status)).toEqual(["cancelled"]);
    expect(openOrderOf(result.tasks[0]!)).toBeNull();
  });

  it("does not change a filled task", () => {
    const s = session({ tasks: [task("a", true)] });
    expect(cancelRebalancingTaskOrder(s, "a")).toBe(s);
  });
});

describe("unfilling a task (toggleRebalancingTask on a filled task)", () => {
  const filledWith = (...orders: RebalancingTask["orders"]): RebalancingSession =>
    session({ tasks: [{ ...task("a"), orders }] });

  it("removes a fully filled order — the task goes back to pending", () => {
    const s = filledWith(filledOrder(4, 1_050));

    const result = toggleRebalancingTask(s, "a").tasks[0]!;

    expect(result.orders).toEqual([]);
    expect(rebalancingTaskStatus(result)).toBe("pending");
  });

  it("removes an order that filled through partial fills too", () => {
    const s = filledWith({ ...openOrder(4, 1_050, 4, 1_000), status: "filled" });

    expect(rebalancingTaskStatus(toggleRebalancingTask(s, "a").tasks[0]!)).toBe("pending");
  });

  it("reopens an order whose remainder was cancelled, keeping the partial fill", () => {
    const s = filledWith(cancelledOrder(10, 1_000, 4, 990));

    const result = toggleRebalancingTask(s, "a").tasks[0]!;

    expect(rebalancingTaskStatus(result)).toBe("ordered");
    expect(isPartiallyFilled(result)).toBe(true);
    expect(remainingOrderQuantity(result)).toBe(6);
  });

  it("keeps earlier cancelled orders with nothing filled", () => {
    const s = filledWith(cancelledOrder(3, 1_000), filledOrder(1, 1_000));

    const result = toggleRebalancingTask(s, "a").tasks[0]!;

    expect(result.orders.map((o) => o.status)).toEqual(["cancelled"]);
  });
});

describe("filling a task (toggleRebalancingTask on a pending or ordered task)", () => {
  it("fills a pending task with an order at the recommendation (기록 없이 체크)", () => {
    const s = session({ tasks: [{ ...task("a"), quantity: 5, price: 1_000 }] });

    const result = toggleRebalancingTask(s, "a", NOW).tasks[0]!;

    expect(result.orders).toEqual([
      expect.objectContaining({
        quantity: 5,
        price: 1_000,
        filledQuantity: 5,
        filledAmount: 5_000,
        status: "filled",
        orderedAt: NOW,
      }),
    ]);
    expect([executedQuantityOf(result), executedPriceOf(result)]).toEqual([5, 1_000]);
  });

  it("fills the rest of an open order at the order price, keeping what was filled so far", () => {
    const s = session({ tasks: [{ ...task("a"), orders: [openOrder(10, 1_000, 4, 990)] }] });

    const result = toggleRebalancingTask(s, "a").tasks[0]!;

    expect(result.orders[0]).toMatchObject({
      quantity: 10,
      filledQuantity: 10,
      filledAmount: 3_960 + 6 * 1_000,
      status: "filled",
    });
    expect(rebalancingTaskStatus(result)).toBe("filled");
  });
});

describe("completeRebalancingTaskWith", () => {
  const planned = { ...task("a"), quantity: 54, price: 104_010 };

  it("fills the task with the quantity actually traded at the snapshot price when no price is given", () => {
    const result = completeRebalancingTaskWith(session({ tasks: [planned] }), "a", 50).tasks[0]!;

    expect(result.quantity).toBe(54);
    expect(rebalancingTaskStatus(result)).toBe("filled");
    expect(executedQuantityOf(result)).toBe(50);
    expect(executedPriceOf(result)).toBe(104_010);
  });

  it("records the amount actually traded (quantity × price), keeping the snapshot price", () => {
    const result = completeRebalancingTaskWith(session({ tasks: [planned] }), "a", 50, 103_500)
      .tasks[0]!;

    expect(result.price).toBe(104_010);
    expect(result.orders[0]).toMatchObject({ filledQuantity: 50, filledAmount: 50 * 103_500 });
    expect(executedPriceOf(result)).toBe(103_500);
  });

  it("changes the recorded quantity of a filled task, keeping the recorded price", () => {
    const filled = completeRebalancingTaskWith(session({ tasks: [planned] }), "a", 50, 103_500);

    const result = completeRebalancingTaskWith(filled, "a", 54).tasks[0]!;

    expect(result.orders).toHaveLength(1);
    expect(result.orders[0]).toMatchObject({
      status: "filled",
      filledQuantity: 54,
      filledAmount: 54 * 103_500,
    });
  });

  it("fills an open order with the traded values instead of adding another", () => {
    const s = session({ tasks: [{ ...planned, orders: [openOrder(54, 104_000, 10)] }] });

    const result = completeRebalancingTaskWith(s, "a", 54, 103_900).tasks[0]!;

    expect(result.orders).toEqual([
      expect.objectContaining({
        quantity: 54,
        filledQuantity: 54,
        filledAmount: 54 * 103_900,
        status: "filled",
      }),
    ]);
  });

  it("does nothing without any price to record", () => {
    const s = session({ tasks: [{ ...planned, price: null }] });

    expect(completeRebalancingTaskWith(s, "a", 50).tasks[0]?.orders).toEqual([]);
  });

  it("does not change an ended rebalancing", () => {
    const completed = session({ tasks: [planned], ...ended });

    expect(completeRebalancingTaskWith(completed, "a", 50)).toBe(completed);
  });

  it("ignores an unknown task", () => {
    const s = session({ tasks: [planned] });

    expect(completeRebalancingTaskWith(s, "nope", 50)).toBe(s);
  });
});

describe("executedQuantityOf", () => {
  it("is null for a task with nothing filled", () => {
    expect(executedQuantityOf({ ...task("a"), quantity: 54 })).toBeNull();
  });

  it("is the quantity actually traded, summed over its orders", () => {
    const t = {
      ...task("a"),
      quantity: 54,
      orders: [cancelledOrder(30, 1_000, 20), filledOrder(30, 1_000)],
    };
    expect(executedQuantityOf(t)).toBe(50);
  });
});

describe("executedPriceOf", () => {
  it("is null for a task with nothing filled", () => {
    expect(executedPriceOf({ ...task("a"), price: 104_010 })).toBeNull();
  });

  it("is the average price actually traded at", () => {
    const t = {
      ...task("a"),
      price: 104_010,
      orders: [filledOrder(1, 103_000), filledOrder(1, 104_000)],
    };
    expect(executedPriceOf(t)).toBe(103_500);
  });
});

describe("executedPriceFor", () => {
  const traded = (id: string, ticker: string, price: number): RebalancingTask => ({
    ...task(id),
    ticker,
    orders: [filledOrder(1, price)],
  });

  it("is the traded price of the stock's filled task", () => {
    const tasks = [traded("a", "A", 10_050), traded("b", "B", 20_000)];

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

    expect(result.orders[0]).toMatchObject({
      status: "open",
      filledQuantity: 4,
      filledAmount: 3_960,
    });
    expect(rebalancingTaskStatus(result)).toBe("ordered");
    expect(isPartiallyFilled(result)).toBe(true);
    expect(remainingOrderQuantity(result)).toBe(6);
  });

  it("keeps the order quantity and price as placed", () => {
    const result = taskA(fillRebalancingTaskOrder(ordered(), "a", 4, 990));

    expect(openOrderOf(result)).toMatchObject({ quantity: 10, price: 1_000 });
  });

  it("adds a further partial fill to what was filled before", () => {
    const once = fillRebalancingTaskOrder(ordered(), "a", 4, 990);

    const result = taskA(fillRebalancingTaskOrder(once, "a", 3, 1_000));

    expect(result.orders[0]).toMatchObject({
      status: "open",
      filledQuantity: 7,
      filledAmount: 6_960,
    });
    expect(remainingOrderQuantity(result)).toBe(3);
  });

  it("fills the task once the remainder is filled, at the average price", () => {
    const once = fillRebalancingTaskOrder(ordered(), "a", 4, 900);

    const result = taskA(fillRebalancingTaskOrder(once, "a", 6, 1_000));

    expect(result.orders[0]).toMatchObject({
      status: "filled",
      filledQuantity: 10,
      filledAmount: 9_600,
    });
    expect(rebalancingTaskStatus(result)).toBe("filled");
    expect(executedPriceOf(result)).toBe(960);
  });

  it("fills the task at the entered values when the whole order fills at once", () => {
    const result = taskA(fillRebalancingTaskOrder(ordered(), "a", 10, 990));

    expect(result.orders[0]).toMatchObject({
      status: "filled",
      filledQuantity: 10,
      filledAmount: 9_900,
    });
  });

  it("fills the task when more than the remainder is entered", () => {
    const once = fillRebalancingTaskOrder(ordered(), "a", 4, 1_000);

    const result = taskA(fillRebalancingTaskOrder(once, "a", 8, 1_000));

    expect(result.orders[0]).toMatchObject({ status: "filled", filledQuantity: 12 });
  });

  it("does not record a fill on a task that has no order", () => {
    const s = session();
    expect(fillRebalancingTaskOrder(s, "a", 4, 1_000)).toBe(s);
  });

  it("does not record a fill on an ended rebalancing", () => {
    const s = { ...ordered(), ...ended };
    expect(fillRebalancingTaskOrder(s, "a", 4, 1_000)).toBe(s);
  });

  it("cancelling the remainder fills the task with what was filled (잔량 취소)", () => {
    const once = fillRebalancingTaskOrder(ordered(), "a", 4, 990);

    const result = taskA(cancelRebalancingTaskOrder(once, "a"));

    expect(result.orders[0]).toMatchObject({
      status: "cancelled",
      filledQuantity: 4,
      filledAmount: 3_960,
    });
    expect(rebalancingTaskStatus(result)).toBe("filled");
    expect(executedPriceOf(result)).toBe(990);
  });

  it("unfilling a fully filled order removes it — the task goes back to pending", () => {
    const once = fillRebalancingTaskOrder(ordered(), "a", 4, 990);
    const filled = fillRebalancingTaskOrder(once, "a", 6, 1_000);

    const result = taskA(toggleRebalancingTask(filled, "a"));

    expect(rebalancingTaskStatus(result)).toBe("pending");
    expect(result.orders).toEqual([]);
  });

  it("unfilling a task whose remainder was cancelled returns it to the partial order", () => {
    const once = fillRebalancingTaskOrder(ordered(), "a", 4, 990);
    const cancelled = cancelRebalancingTaskOrder(once, "a");

    const result = taskA(toggleRebalancingTask(cancelled, "a"));

    expect(rebalancingTaskStatus(result)).toBe("ordered");
    expect(result.orders[0]).toMatchObject({ filledQuantity: 4, filledAmount: 3_960 });
    expect(remainingOrderQuantity(result)).toBe(6);
  });

  it("amends the order of a partially filled task to more than was filled", () => {
    const once = fillRebalancingTaskOrder(ordered(), "a", 4, 990);

    const result = taskA(orderRebalancingTaskWith(once, "a", 8, 1_010));

    expect(openOrderOf(result)).toMatchObject({ quantity: 8, price: 1_010, filledQuantity: 4 });
    expect(remainingOrderQuantity(result)).toBe(4);
  });

  it("does not amend the order to no more than was already filled", () => {
    const once = fillRebalancingTaskOrder(ordered(), "a", 4, 990);
    const result = orderRebalancingTaskWith(once, "a", 4, 1_000);

    expect(result).toBe(once);
  });

  it("counts the partial fill as traded so far", () => {
    const result = taskA(fillRebalancingTaskOrder(ordered(), "a", 4, 990));

    expect(executedQuantityOf(result)).toBe(4);
    expect(executedPriceOf(result)).toBe(990);
  });

  it("does not treat an order with nothing filled as a partial fill", () => {
    const nothingFilled: RebalancingTask = { ...task("a"), orders: [openOrder(10, 1_000)] };

    expect(isPartiallyFilled(nothingFilled)).toBe(false);
    expect(executedQuantityOf(nothingFilled)).toBeNull();
    expect(remainingOrderQuantity(nothingFilled)).toBe(10);
  });

  it("has no remainder when the task is not ordered", () => {
    expect(remainingOrderQuantity(task("a"))).toBe(0);
    expect(remainingOrderQuantity(task("a", true))).toBe(0);
  });
});

describe("filled amounts are whole won (rebalancingOrder.filledAmount is money)", () => {
  const halfWonTask = () =>
    sessionFixture({ tasks: [taskFixture({ id: "a", price: 1_000.5, quantity: 3, orders: [] })] });
  const amountOf = (s: RebalancingSession) => s.tasks[0]?.orders[0]?.filledAmount;

  it("rounds when a task is checked off at the recommended price", () => {
    expect(amountOf(toggleRebalancingTask(halfWonTask(), "a", NOW))).toBe(3_002);
  });

  it("rounds when an open order is checked off", () => {
    const ordered = orderRebalancingTaskWith(halfWonTask(), "a", 3, 1_000.5, NOW);
    expect(amountOf(toggleRebalancingTask(ordered, "a", NOW))).toBe(3_002);
  });

  it("rounds each recorded fill", () => {
    const ordered = orderRebalancingTaskWith(halfWonTask(), "a", 3, 1_000, NOW);
    expect(amountOf(fillRebalancingTaskOrder(ordered, "a", 1, 1_000.5))).toBe(1_001);
  });

  it("rounds when a task is completed with what was traded", () => {
    expect(amountOf(completeRebalancingTaskWith(halfWonTask(), "a", 3, 1_000.5, NOW))).toBe(3_002);
  });
});
