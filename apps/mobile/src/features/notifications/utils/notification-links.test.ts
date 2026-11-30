import { describe, expect, it } from "vitest";
import { notificationTarget } from "./notification-links";

const all = { portfolio: () => true, rebalancing: () => true };
const none = { portfolio: () => false, rebalancing: () => false };

describe("notificationTarget", () => {
  it("opens the garden for goal and merged notifications", () => {
    expect(notificationTarget({ kind: "goal", portfolioId: "p1" }, all).tab).toBe("home");
    expect(notificationTarget({ kind: "summary" }, all).tab).toBe("home");
  });
  it("opens the drifted portfolio over the garden (portfolios live on home)", () => {
    expect(notificationTarget({ kind: "drift", portfolioId: "p1" }, all)).toEqual({
      path: "/portfolios/p1",
      tab: "home",
      screen: "PortfolioDetail",
      id: "p1",
    });
  });
  it("opens the rebalancing in progress", () => {
    expect(notificationTarget({ kind: "rebalancing", rebalancingId: "r1" }, all)).toEqual({
      path: "/rebalancing/sessions/r1",
      tab: "rebalancing",
      screen: "RebalancingSession",
      id: "r1",
    });
  });
  it("falls back when the portfolio or rebalancing is gone, or the notification is old", () => {
    expect(notificationTarget({ kind: "drift", portfolioId: "p1" }, none).tab).toBe("home");
    expect(notificationTarget({ kind: "drift" }, all).tab).toBe("home");
    expect(notificationTarget({ kind: "rebalancing", rebalancingId: "r1" }, none)).toEqual({
      path: "/rebalancing",
      tab: "rebalancing",
    });
    expect(notificationTarget({ kind: "rebalancing" }, all).tab).toBe("rebalancing");
  });
  it("falls back to home for unknown kinds", () => {
    expect(notificationTarget({}, all).tab).toBe("home");
  });
});
