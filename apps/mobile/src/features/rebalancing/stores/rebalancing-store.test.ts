import { onNotificationAskRequest } from "@mobile/features/notifications/utils/notification-asks";
import type { NotificationKind } from "@seedbook/domain/notifications";
import { rebalancingTaskIdFor } from "@seedbook/domain/upgrade";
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
    status: "pending",
    orderedQuantity: null,
    orderedPrice: null,
    filledQuantity: null,
    filledAmount: null,
  };
}

const START = {
  portfolioId: "p",
  portfolioName: "안정형",
  accounts: [{ accountId: "acc", accountName: "연금", cashDelta: 0, result: null }],
  tasks: [task("al-1"), task("al-2")],
};

describe("useRebalancingStore", () => {
  beforeEach(() => {
    useRebalancingStore.setState({ sessions: [] });
  });

  it("starts an account rebalancing and gives each task its record id", () => {
    const id = useRebalancingStore.getState().startRebalancing(START);

    const [session] = useRebalancingStore.getState().sessions;
    expect(session).toMatchObject({ id, scope: "account", completedAt: null });
    expect(session?.tasks.map((t) => t.id)).toEqual([
      rebalancingTaskIdFor(id, "acc", "al-1"),
      rebalancingTaskIdFor(id, "acc", "al-2"),
    ]);
  });

  it("asks about rebalancing reminders right after starting one", () => {
    const asks: NotificationKind[] = [];
    const stop = onNotificationAskRequest((kind) => asks.push(kind));
    useRebalancingStore.getState().startRebalancing(START);
    stop();
    expect(asks).toEqual(["rebalancing"]);
  });

  it("stores the result on the account when completing", () => {
    const id = useRebalancingStore.getState().startRebalancing(START);
    const result = { holdings: [], cash: 1_000, cashPercent: 100 };

    useRebalancingStore.getState().completeRebalancing(id, result);

    const [session] = useRebalancingStore.getState().sessions;
    expect(session?.completedAt).not.toBeNull();
    expect(session?.accounts[0]?.result).toEqual(result);
  });
});
