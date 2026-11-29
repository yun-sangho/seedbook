import { describe, expect, it } from "vitest";
import { scenarioOfUserId } from "./dev-login";

describe("scenarioOfUserId", () => {
  it.each([
    ["dev-user-v1", "dev"],
    ["dev-dev-1a2b3c4d", "dev"],
    ["dev-new-user-7feed3e8", "new-user"],
    ["dev-seed-planted-610cc88b", "seed-planted"],
  ])("reads the scenario of %s", (userId, scenario) => {
    expect(scenarioOfUserId(userId)).toBe(scenario);
  });

  it.each(["u-1", "dev-", "kakao-123", "dev-new-user-xyz"])("is null for %s", (userId) => {
    expect(scenarioOfUserId(userId)).toBeNull();
  });
});
