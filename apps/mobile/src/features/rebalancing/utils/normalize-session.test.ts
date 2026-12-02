import { describe, expect, it } from "vitest";
import {
  accountFixture,
  filledOrder,
  holdFixture,
  sessionFixture,
  taskFixture,
} from "../testing/fixtures";
import type { RebalancingSession } from "../types/types";
import { normalizeSession } from "./normalize-session";

const session: RebalancingSession = sessionFixture({
  id: "11111111-1111-4111-8111-111111111111",
  accounts: [accountFixture({ startCash: 10_000, tradableAmount: 8_800 })],
  tasks: [
    taskFixture({
      id: "task-1",
      price: 70_000,
      quantity: 1,
      amount: 70_000,
      targetPercent: 50,
      startQuantity: 2,
      orders: [filledOrder(1, 70_000)],
    }),
  ],
  holds: [holdFixture({ id: "hold-1", targetPercent: 50, startQuantity: 3, price: 10_000 })],
});

const account = session.accounts[0]!;
const task = session.tasks[0]!;

describe("normalizeSession", () => {
  const broken = (patch: Record<string, unknown>) =>
    ({ ...session, ...patch }) as RebalancingSession;

  it("turns NaN account amounts into 0", () => {
    const normalized = normalizeSession(
      broken({ accounts: [{ ...account, startCash: null, tradableAmount: Number.NaN }] })
    );

    expect(normalized.accounts[0]).toMatchObject({ startCash: 0, tradableAmount: 0 });
  });

  it("turns a NaN task amount into 0 and a NaN optional number into null", () => {
    const [normalized] = normalizeSession(
      broken({ tasks: [{ ...task, amount: null, price: Number.NaN }] })
    ).tasks;

    expect([normalized?.amount, normalized?.price]).toEqual([0, null]);
  });

  it("turns an unknown action into buy and an unknown order status into open", () => {
    const order = { ...task.orders[0], status: "done", filledAmount: Number.NaN };
    const [normalized] = normalizeSession(
      broken({ tasks: [{ ...task, action: "매수", orders: [order] }] })
    ).tasks;

    expect(normalized?.action).toBe("buy");
    expect(normalized?.orders[0]).toMatchObject({ status: "open", filledAmount: 0 });
  });

  it("turns an unknown status into in progress and an unknown stop reason into null", () => {
    const normalized = normalizeSession(broken({ status: "paused", stopReason: "nope" }));

    expect(normalized).toMatchObject({ status: "in_progress", stopReason: null });
  });

  it("fixes NaN numbers in a hold", () => {
    const [hold] = normalizeSession(
      broken({ holds: [{ ...session.holds[0], startQuantity: Number.NaN }] })
    ).holds;

    expect(hold?.startQuantity).toBe(0);
  });

  it("leaves a valid session as it is, including fields it does not know", () => {
    const withUnknown = { ...session, futureField: true } as RebalancingSession;

    expect(normalizeSession(withUnknown)).toEqual(withUnknown);
  });
});
