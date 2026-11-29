import { describe, expect, it } from "vitest";
import { coinRimOf, otherCoinAvatar } from "./coin-avatar";
import { ALL_SEED_AVATAR_VARIANTS, parseSeedAvatarKey, randomSignUpAvatar } from "./seed-avatar";

const seed = (key: string) => {
  const variant = parseSeedAvatarKey(key);
  if (!variant) throw new Error(key);
  return variant;
};

describe("coinRimOf", () => {
  it("always gives the same rim for the same saved avatar", () => {
    for (const variant of ALL_SEED_AVATAR_VARIANTS) {
      expect(coinRimOf({ ...variant })).toBe(coinRimOf(variant));
    }
  });

  it("gives both rims across sign-up avatars", () => {
    const steps = ALL_SEED_AVATAR_VARIANTS.length;
    const rims = new Set(
      Array.from({ length: steps }, (_, i) => coinRimOf(randomSignUpAvatar(() => i / steps)))
    );
    expect([...rims].sort()).toEqual(["reeded", "smooth"]);
  });
});

describe("otherCoinAvatar", () => {
  it.each(["seed:sprout-2-green", "seed:seed-1-sun", "seed:pot-3-sky"])(
    "switches %s to the other rim",
    (key) => {
      const current = seed(key);
      expect(coinRimOf(otherCoinAvatar(current))).not.toBe(coinRimOf(current));
    }
  );
});
