import { describe, expect, it } from "vitest";
import {
  askDecision,
  askedNotificationKinds,
  LEGACY_PROMPTED_KEY,
  notificationAskKey,
  onNotificationAskRequest,
  requestNotificationAsk,
} from "./notification-asks";

describe("requestNotificationAsk", () => {
  it("tells every listener which kind to ask, until it stops listening", () => {
    const asks: string[] = [];
    const stop = onNotificationAskRequest((kind) => asks.push(kind));
    requestNotificationAsk("drift");
    stop();
    requestNotificationAsk("goal");
    expect(asks).toEqual(["drift"]);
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

  it("asks only while the system permission is undecided", () => {
    expect(askDecision("prompt", true)).toBe("ask");
  });

  it("does not ask when alerts are already allowed and the kind is on (it is already on)", () => {
    expect(askDecision("granted", true)).toBe("skip");
  });
});
