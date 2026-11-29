import {
  ALL_SEED_AVATAR_VARIANTS,
  pickRandom,
  type SeedAvatarVariant,
  seedAvatarId,
} from "./seed-avatar";

/**
 * 프로필 사진은 동전이다 (사용자 결정 2026-11-29 — 화분·식물은 정원에서 포트폴리오·목표를 뜻해 프로필로
 * 쓰면 헷갈린다). 처음에는 동 한 개 동전 하나에 테두리(톱니·매끈)만 다르다.
 *
 * 저장 값은 바꾸지 않는다: `user.image` 에는 지금처럼 씨앗 아바타 키(`seed:…`)를 두고, 앱이 그 키에서
 * 테두리를 정해 동전으로 그린다. 서버 검사(`apps/web/lib/auth-privacy.ts`)와 옛 앱(`needsProfileSetup`)이
 * 그대로 읽는다 — 옛 앱에는 씨앗 아바타로 보인다.
 */
export type CoinRim = "reeded" | "smooth";

export const COIN_RIM_LABELS: Record<CoinRim, string> = { reeded: "톱니", smooth: "매끈" };

/** 키 문자열의 간단한 해시 — 같은 키는 늘 같은 테두리. */
function hashKey(key: string): number {
  let hash = 0;
  for (let i = 0; i < key.length; i++) hash = (hash * 31 + key.charCodeAt(i)) >>> 0;
  return hash;
}

export function coinRimOf(seed: SeedAvatarVariant): CoinRim {
  return hashKey(seedAvatarId(seed)) % 2 === 0 ? "reeded" : "smooth";
}

/** 지금과 다른 테두리의 동전이 되는 아바타 키를 뽑는다 (프로필 편집 "다른 모양"). */
export function otherCoinAvatar(
  current: SeedAvatarVariant,
  random: () => number = Math.random
): SeedAvatarVariant {
  const rim = coinRimOf(current);
  return pickRandom(
    ALL_SEED_AVATAR_VARIANTS.filter((v) => coinRimOf(v) !== rim),
    random
  );
}
