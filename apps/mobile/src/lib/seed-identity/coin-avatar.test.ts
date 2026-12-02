import {
  ALL_SEED_AVATAR_VARIANTS,
  parseSeedAvatarKey,
} from "@seedbook/domain/seed-identity/seed-avatar";
import { describe, expect, it } from "vitest";
import {
  COIN_VARIANTS,
  type CoinVariant,
  coinLabel,
  coinOf,
  otherCoinAvatar,
  signUpAvatarFor,
} from "./coin-avatar";

const seed = (key: string) => {
  const variant = parseSeedAvatarKey(key);
  if (!variant) throw new Error(key);
  return variant;
};
const sameCoin = (a: CoinVariant, b: CoinVariant) => a.metal === b.metal && a.rim === b.rim;
/** 가입 닉네임처럼 서로 다른 이름 여럿. */
const NICKNAMES = Array.from({ length: 300 }, (_, i) => `닉네임 ${i}`);

/** 앞으로 동전이 늘었을 때를 흉내 낸 목록 — 구조가 목록 길이에 따라 그대로 동작하는지 본다. */
const BIGGER_CATALOG: readonly CoinVariant[] = [
  { metal: "bronze", rim: "reeded" },
  { metal: "bronze", rim: "smooth" },
  { metal: "silver", rim: "reeded" },
  { metal: "silver", rim: "smooth" },
  { metal: "gold", rim: "reeded" },
];

describe("coinOf", () => {
  it("always gives the same coin from the catalog for the same saved avatar", () => {
    for (const variant of ALL_SEED_AVATAR_VARIANTS) {
      const coin = coinOf({ ...variant });
      expect(coin).toEqual(coinOf(variant));
      expect(COIN_VARIANTS.some((c) => sameCoin(c, coin))).toBe(true);
    }
  });

  it.each([
    ["the current catalog", COIN_VARIANTS],
    ["a bigger catalog", BIGGER_CATALOG],
  ])("reaches every coin of %s from sign-up nicknames", (_name, catalog) => {
    const reached = NICKNAMES.map((name) => coinOf(signUpAvatarFor(name), catalog));
    for (const coin of catalog) expect(reached.some((r) => sameCoin(r, coin))).toBe(true);
  });

  it("starts with a bronze coin, reeded or smooth", () => {
    expect(COIN_VARIANTS).toEqual([
      { metal: "bronze", rim: "reeded" },
      { metal: "bronze", rim: "smooth" },
    ]);
  });

  it("names the coin for screen readers", () => {
    expect(coinLabel({ metal: "bronze", rim: "reeded" })).toBe("동 동전 (톱니)");
  });
});

describe("otherCoinAvatar", () => {
  it.each(["seed:sprout-2-green", "seed:seed-1-sun", "seed:pot-3-sky"])(
    "switches %s to the next coin in the catalog",
    (key) => {
      const current = seed(key);
      const index = COIN_VARIANTS.findIndex((c) => sameCoin(c, coinOf(current)));
      const next = COIN_VARIANTS[(index + 1) % COIN_VARIANTS.length];
      expect(coinOf(otherCoinAvatar(current))).toEqual(next);
    }
  );

  it("walks through every coin of a bigger catalog in order", () => {
    let avatar = signUpAvatarFor("꾸준한 데이지");
    const seen = [coinOf(avatar, BIGGER_CATALOG)];
    for (let i = 1; i < BIGGER_CATALOG.length; i++) {
      avatar = otherCoinAvatar(avatar, BIGGER_CATALOG);
      seen.push(coinOf(avatar, BIGGER_CATALOG));
    }
    for (const coin of BIGGER_CATALOG) expect(seen.some((s) => sameCoin(s, coin))).toBe(true);
  });
});

describe("signUpAvatarFor", () => {
  it("gives the same avatar for the same nickname, ignoring spaces around it", () => {
    expect(signUpAvatarFor("꾸준한 데이지")).toEqual(signUpAvatarFor("  꾸준한 데이지 "));
  });

  it("never gives the pot form", () => {
    for (const name of NICKNAMES) expect(signUpAvatarFor(name).form).not.toBe("pot");
  });
});
