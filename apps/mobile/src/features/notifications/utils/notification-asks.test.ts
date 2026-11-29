import { describe, expect, it } from "vitest";
import {
  askDecision,
  askedNotificationKinds,
  dueNotificationAsk,
  LEGACY_PROMPTED_KEY,
  notificationAskKey,
} from "./notification-asks";

const seed = { goals: [], allocations: [] };
const goal = (endedAt: string | null) => ({
  id: "g1",
  seq: 1,
  stages: [{ amount: 10_000_000, reachedAt: null }],
  startValue: null,
  startedAt: null,
  endedAt,
  plantKind: null,
  wishes: [],
});
const withGoal = { ...seed, goals: [goal(null)] };
const withWeights = { ...seed, allocations: [{ targetPercent: 60 }] };
const noneAsked = new Set<never>();

describe("dueNotificationAsk", () => {
  it("asks nothing before a goal, weights or rebalancing", () => {
    expect(dueNotificationAsk({ portfolios: [seed], sessionCount: 0, asked: noneAsked })).toBe(
      null
    );
  });

  it("asks about goals once a goal is set", () => {
    expect(dueNotificationAsk({ portfolios: [withGoal], sessionCount: 0, asked: noneAsked })).toBe(
      "goal"
    );
  });

  it("treats a harvested goal as a set goal", () => {
    const harvested = { ...seed, goals: [goal("2026-06-01T00:00:00.000Z")] };
    expect(dueNotificationAsk({ portfolios: [harvested], sessionCount: 0, asked: noneAsked })).toBe(
      "goal"
    );
  });

  it("asks about drift once target weights are set", () => {
    expect(
      dueNotificationAsk({ portfolios: [withWeights], sessionCount: 0, asked: noneAsked })
    ).toBe("drift");
  });

  it("ignores allocations whose weights are all zero", () => {
    const zero = { ...seed, allocations: [{ targetPercent: 0 }] };
    expect(dueNotificationAsk({ portfolios: [zero], sessionCount: 0, asked: noneAsked })).toBe(
      null
    );
  });

  it("asks about rebalancing once one has started", () => {
    expect(dueNotificationAsk({ portfolios: [], sessionCount: 1, asked: noneAsked })).toBe(
      "rebalancing"
    );
  });

  it("skips asks already made and moves to the next one", () => {
    const all = { ...withGoal, allocations: [{ targetPercent: 50 }] };
    expect(dueNotificationAsk({ portfolios: [all], sessionCount: 1, asked: noneAsked })).toBe(
      "goal"
    );
    expect(
      dueNotificationAsk({ portfolios: [all], sessionCount: 1, asked: new Set(["goal"]) })
    ).toBe("drift");
    expect(
      dueNotificationAsk({
        portfolios: [all],
        sessionCount: 1,
        asked: new Set(["goal", "drift", "rebalancing"]),
      })
    ).toBe(null);
  });
});

describe("askedNotificationKinds", () => {
  const storage = (entries: Record<string, string>) => ({
    getItem: (key: string) => entries[key] ?? null,
  });

  it("reads each ask from its own key", () => {
    const asked = askedNotificationKinds(storage({ [notificationAskKey("drift")]: "1" }));
    expect([...asked]).toEqual(["drift"]);
  });

  it("counts the old single prompt as the goal ask", () => {
    const asked = askedNotificationKinds(storage({ [LEGACY_PROMPTED_KEY]: "1" }));
    expect([...asked]).toEqual(["goal"]);
  });
});

describe("askDecision", () => {
  it("waits where notifications are unavailable (browser)", () => {
    expect(askDecision("unavailable", true)).toBe("wait");
  });

  it("does not ask when the system permission was refused", () => {
    expect(askDecision("denied", true)).toBe("skip");
  });

  it("does not ask when the kind is already turned off in settings", () => {
    expect(askDecision("prompt", false)).toBe("skip");
    expect(askDecision("granted", false)).toBe("skip");
  });

  it("asks before the system popup and when already allowed", () => {
    expect(askDecision("prompt", true)).toBe("ask");
    expect(askDecision("granted", true)).toBe("ask");
  });
});
