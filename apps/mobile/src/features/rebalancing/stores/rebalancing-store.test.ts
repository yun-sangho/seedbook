import { onNotificationAskRequest } from "@mobile/features/notifications/utils/notification-asks";
import type { NotificationKind } from "@seedbook/domain/notifications";
import { rebalancingAccountIdFor, rebalancingTaskIdFor } from "@seedbook/domain/upgrade";
import { beforeEach, describe, expect, it } from "vitest";
import type { RebalancingTask } from "../types/types";
import { useRebalancingStore } from "./rebalancing-store";

function task(allocationId: string): RebalancingTask {
  return {
    // 시작 전에는 배분 id 를 임시 id 로 쓴다 (`buildRebalancingTasks`).
    id: allocationId,
    accountId: "acc",
    allocationId,
    market: "KOSPI",
    ticker: allocationId,
    name: allocationId,
    action: "buy",
    amount: 1_000,
    price: 1_000,
    quantity: 1,
    priceAsOf: null,
    priceKind: null,
    targetPercent: 0,
    startQuantity: 0,
    resultPrice: null,
    orders: [],
  };
}

const START = {
  portfolioId: "p",
  portfolioName: "안정형",
  accounts: [
    { accountId: "acc", accountName: "연금", startCash: 0, tradableAmount: 0, applied: false },
  ],
  tasks: [task("al-1"), task("al-2")],
  holds: [{ ...task("al-3"), id: "al-3" }],
};

describe("useRebalancingStore", () => {
  beforeEach(() => {
    useRebalancingStore.setState({ sessions: [] });
  });

  it("starts an account rebalancing and gives each task its record id", () => {
    const id = useRebalancingStore.getState().startRebalancing(START);

    const [session] = useRebalancingStore.getState().sessions;
    expect(session).toMatchObject({ id, status: "in_progress", endedAt: null, stopReason: null });
    const row = rebalancingAccountIdFor(id, "acc");
    expect(session?.tasks.map((t) => t.id)).toEqual([
      rebalancingTaskIdFor(row, "al-1"),
      rebalancingTaskIdFor(row, "al-2"),
    ]);
    expect(session?.holds.map((h) => h.id)).toEqual([rebalancingTaskIdFor(row, "al-3")]);
  });

  it("asks about rebalancing reminders right after starting one", () => {
    const asks: NotificationKind[] = [];
    const stop = onNotificationAskRequest((kind) => asks.push(kind));
    useRebalancingStore.getState().startRebalancing(START);
    stop();
    expect(asks).toEqual(["rebalancing"]);
  });

  it("gives the rebalancing a time-ordered uuid v7 id", () => {
    const id = useRebalancingStore.getState().startRebalancing(START);

    expect(id).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
  });

  it("marks the account applied and keeps the result prices when completing with them", () => {
    const id = useRebalancingStore.getState().startRebalancing(START);
    const [started] = useRebalancingStore.getState().sessions;
    const prices = new Map([[started?.holds[0]?.id ?? "", 1_500]]);

    useRebalancingStore.getState().completeRebalancing(id, prices);

    const [session] = useRebalancingStore.getState().sessions;
    // 매매가 남았으니 사용자가 남은 매매를 두고 끝낸 중단이다.
    expect(session).toMatchObject({ status: "stopped", stopReason: "user" });
    expect(session?.endedAt).not.toBeNull();
    expect(session?.accounts[0]?.applied).toBe(true);
    expect(session?.holds[0]?.resultPrice).toBe(1_500);
  });
});
