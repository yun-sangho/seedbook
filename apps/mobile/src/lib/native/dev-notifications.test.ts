// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest";
import { devNotificationState, setDevNotificationState } from "./dev-notifications";

describe("devNotificationState", () => {
  it("acts like a fresh app install (permission not decided) on the app dev server", () => {
    expect(devNotificationState({ cookie: "", nodeEnv: "development" })).toBe("prompt");
  });

  it("is never on in a production build, whatever the cookie says", () => {
    expect(
      devNotificationState({ cookie: "seedbook.devNotifications=granted", nodeEnv: "production" })
    ).toBe("off");
  });

  it("follows the cookie: allowed, refused or off", () => {
    const state = (value: string) =>
      devNotificationState({
        cookie: `a=1; seedbook.devNotifications=${value}`,
        nodeEnv: "development",
      });
    expect(state("granted")).toBe("granted");
    expect(state("denied")).toBe("denied");
    expect(state("off")).toBe("off");
    expect(state("weird")).toBe("prompt");
  });

  it("stays off in tests unless the cookie turns it on", () => {
    expect(devNotificationState({ cookie: "", nodeEnv: "test" })).toBe("off");
    expect(
      devNotificationState({ cookie: "seedbook.devNotifications=prompt", nodeEnv: "test" })
    ).toBe("prompt");
  });
});

describe("setDevNotificationState", () => {
  afterEach(() => {
    // biome-ignore lint/suspicious/noDocumentCookie: 테스트가 남긴 개발용 쿠키를 지운다.
    document.cookie = "seedbook.devNotifications=; path=/; max-age=0";
  });

  it("keeps the state in the cookie for this browser", () => {
    setDevNotificationState("denied");
    expect(document.cookie).toContain("seedbook.devNotifications=denied");
  });
});
