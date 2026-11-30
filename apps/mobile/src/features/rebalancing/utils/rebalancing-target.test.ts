import { describe, expect, it } from "vitest";
import type { RebalancingSession } from "../types/types";
import { rebalancingTarget } from "./rebalancing-target";

function session(id: string, accountId: string, completedAt: string | null): RebalancingSession {
  return {
    id,
    accounts: [{ accountId, accountName: accountId }],
    completedAt,
  } as unknown as RebalancingSession;
}

describe("rebalancingTarget", () => {
  it("opens the account's rebalancing when one account is outside the rule", () => {
    expect(rebalancingTarget(["a"], [])).toEqual({ screen: "RebalancingDetail", id: "a" });
  });

  it("continues the account's rebalancing in progress", () => {
    const sessions = [session("s1", "a", null)];

    expect(rebalancingTarget(["a"], sessions)).toEqual({ screen: "RebalancingSession", id: "s1" });
  });

  it("starts a new one when the account's last rebalancing is done", () => {
    const sessions = [session("s1", "a", "2026-11-01T00:00:00.000Z")];

    expect(rebalancingTarget(["a"], sessions)).toEqual({ screen: "RebalancingDetail", id: "a" });
  });

  it("lets the user pick an account when several are outside the rule", () => {
    expect(rebalancingTarget(["a", "b"], [])).toEqual({ screen: "RebalancingNew" });
  });

  it("lets the user pick an account when none is known", () => {
    expect(rebalancingTarget([], [])).toEqual({ screen: "RebalancingNew" });
  });
});
