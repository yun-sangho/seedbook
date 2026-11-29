import { describe, expect, it } from "vitest";
import { initialOnboardingStep } from "./onboarding-flow";

describe("initialOnboardingStep", () => {
  it("starts with the nickname when the profile is not set", () => {
    expect(initialOnboardingStep({ needsProfile: true })).toBe("nickname");
  });

  it("goes straight to where to save when the nickname is already set", () => {
    expect(initialOnboardingStep({ needsProfile: false })).toBe("storage");
  });
});
