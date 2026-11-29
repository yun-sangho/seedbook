import {
  ALL_SEED_AVATAR_VARIANTS,
  pickRandom,
  type SeedAvatarVariant,
  seedAvatarId,
} from "./seed-avatar";

/**
 * 프로필 사진은 동전이다 (사용자 결정 2026-11-29 — 화분·식물은 정원에서 포트폴리오·목표를 뜻해 프로필로
 * 쓰면 헷갈린다).
 *
 * 저장 값은 바꾸지 않는다: `user.image` 에는 지금처럼 씨앗 아바타 키(`seed:…`)를 두고, 앱이 그 키에서
 * 동전을 골라 그린다. 서버 검사(`apps/web/lib/auth-privacy.ts`)와 옛 앱(`needsProfileSetup`)이 그대로 읽는다 —
 * 옛 앱에는 씨앗 아바타로 보인다.
 *
 * **동전 종류는 `COIN_VARIANTS` 목록 하나로 정한다.** 아바타 키가 목록에서 한 칸을 고르므로(`coinOf`), 목록에
 * 동전을 더하면 가입 닉네임·"다른 모양" 이 저절로 새 동전까지 나눠 준다. 새 금속은 `CoinMetal` 과 그 색
 * (`components/coin-avatar.tsx` `METAL_TONES`)을 더한다. 동전은 저장하지 않고 키에서 계산하므로, 목록이 바뀌면
 * 기존 사용자의 동전도 일부 바뀐다 — 고정해야 하면 서버에 동전을 저장하는 변경(확장)이 필요하다.
 */
export type CoinMetal = "bronze" | "silver" | "gold";
export type CoinRim = "reeded" | "smooth";

export interface CoinVariant {
  metal: CoinMetal;
  rim: CoinRim;
}

/** 지금 나눠 주는 동전. 처음에는 동 한 개 동전에 테두리(톱니·매끈)만 다르다. */
export const COIN_VARIANTS: readonly CoinVariant[] = [
  { metal: "bronze", rim: "reeded" },
  { metal: "bronze", rim: "smooth" },
];

const METAL_LABELS: Record<CoinMetal, string> = { bronze: "동", silver: "은", gold: "금" };
const RIM_LABELS: Record<CoinRim, string> = { reeded: "톱니", smooth: "매끈" };

/** 스크린리더용 이름 — "동 동전 (톱니)". */
export function coinLabel({ metal, rim }: CoinVariant): string {
  return `${METAL_LABELS[metal]} 동전 (${RIM_LABELS[rim]})`;
}

/** 문자열의 간단한 해시 — 같은 값은 늘 같은 칸. */
function hashKey(key: string): number {
  let hash = 0;
  for (let i = 0; i < key.length; i++) hash = (hash * 31 + key.charCodeAt(i)) >>> 0;
  return hash;
}

function coinIndexOf(seed: SeedAvatarVariant, catalog: readonly CoinVariant[]): number {
  return hashKey(seedAvatarId(seed)) % catalog.length;
}

/** 저장한 아바타 키가 고르는 동전. `catalog` 는 테스트에서 목록이 늘었을 때를 흉내 낼 때만 넘긴다. */
export function coinOf(
  seed: SeedAvatarVariant,
  catalog: readonly CoinVariant[] = COIN_VARIANTS
): CoinVariant {
  const coin = catalog[coinIndexOf(seed, catalog)];
  if (!coin) throw new Error("coinOf: empty coin catalog");
  return coin;
}

/** 가입 때 쓰는 아바타 키 — 화분 모양은 뺀다 (옛 앱에는 씨앗 아바타로 보이므로). */
const SIGN_UP_VARIANTS = ALL_SEED_AVATAR_VARIANTS.filter((v) => v.form !== "pot");

/**
 * 목록의 다음 동전이 되는 아바타 키를 뽑는다 (프로필 편집 "다른 모양" — 누를 때마다 목록을 차례로 돈다).
 */
export function otherCoinAvatar(
  current: SeedAvatarVariant,
  catalog: readonly CoinVariant[] = COIN_VARIANTS,
  random: () => number = Math.random
): SeedAvatarVariant {
  const next = (coinIndexOf(current, catalog) + 1) % catalog.length;
  const candidates = SIGN_UP_VARIANTS.filter((v) => coinIndexOf(v, catalog) === next);
  return candidates.length > 0 ? pickRandom(candidates, random) : current;
}

/**
 * 가입 닉네임 화면의 첫 프로필 동전: 닉네임에서 아바타 키를 정한다 (사용자 결정 2026-11-29). 같은 닉네임이면
 * 늘 같은 동전, 닉네임을 바꾸면 동전도 바뀔 수 있다. 저장하는 키도 이것이다.
 */
export function signUpAvatarFor(nickname: string): SeedAvatarVariant {
  const variant = SIGN_UP_VARIANTS[hashKey(nickname.trim()) % SIGN_UP_VARIANTS.length];
  if (!variant) throw new Error("signUpAvatarFor: no sign-up avatar");
  return variant;
}
