/**
 * 실명·사진 대신 쓰는 씨앗 아바타. 이미지 파일 없이 변형 id 로 SVG 를 그린다.
 * `user.image` 에는 URL 이 아니라 `seed:<변형 id>` 키를 저장한다.
 */

export const SEED_AVATAR_FORMS = ["seed", "sprout", "pot"] as const;
export type SeedAvatarForm = (typeof SEED_AVATAR_FORMS)[number];

export const SEED_AVATAR_LEAF_COUNTS = [1, 2, 3] as const;
export type SeedAvatarLeafCount = (typeof SEED_AVATAR_LEAF_COUNTS)[number];

/**
 * 아바타 키의 색 id. 프로필은 동전으로 그려(`coin-avatar.ts`) 씨앗 아바타 색은 그리지 않는다 — 저장된 키를 읽고
 * 가입 때 키를 만드는 데만 쓴다. 순서·이름을 바꾸지 않는다 (서버 `auth-privacy.ts` 와 옛 앱이 같은 키를 읽는다).
 */
export const SEED_AVATAR_COLOR_IDS = [
  "green",
  "mint",
  "sun",
  "coral",
  "sky",
  "lavender",
  "pink",
  "olive",
] as const;
export type SeedAvatarColorId = (typeof SEED_AVATAR_COLOR_IDS)[number];

export interface SeedAvatarVariant {
  form: SeedAvatarForm;
  leaves: SeedAvatarLeafCount;
  color: SeedAvatarColorId;
}

export const SEED_AVATAR_KEY_PREFIX = "seed:";

/** `sprout-2-mint` 같은 변형 id. */
export function seedAvatarId({ form, leaves, color }: SeedAvatarVariant): string {
  return `${form}-${leaves}-${color}`;
}

export function seedAvatarKey(variant: SeedAvatarVariant): string {
  return `${SEED_AVATAR_KEY_PREFIX}${seedAvatarId(variant)}`;
}

/** `seed:<변형 id>` 를 읽는다. 모르는 값(옛 URL, null 등)이면 null. */
export function parseSeedAvatarKey(key: string | null | undefined): SeedAvatarVariant | null {
  if (!key?.startsWith(SEED_AVATAR_KEY_PREFIX)) return null;
  const [form, leaves, color, ...rest] = key.slice(SEED_AVATAR_KEY_PREFIX.length).split("-");
  if (form === undefined || color === undefined || rest.length > 0) return null;
  const leafCount = Number(leaves);
  if (!(SEED_AVATAR_FORMS as readonly string[]).includes(form)) return null;
  if (!(SEED_AVATAR_LEAF_COUNTS as readonly number[]).includes(leafCount)) return null;
  if (!(SEED_AVATAR_COLOR_IDS as readonly string[]).includes(color)) return null;
  return {
    form: form as SeedAvatarForm,
    leaves: leafCount as SeedAvatarLeafCount,
    color: color as SeedAvatarColorId,
  };
}

export const ALL_SEED_AVATAR_VARIANTS: readonly SeedAvatarVariant[] = SEED_AVATAR_FORMS.flatMap(
  (form) =>
    SEED_AVATAR_LEAF_COUNTS.flatMap((leaves) =>
      SEED_AVATAR_COLOR_IDS.map((color) => ({ form, leaves, color }))
    )
);

/** 비어 있지 않은 목록에서 하나를 고른다. `random` 은 [0, 1). */
export function pickRandom<T>(items: readonly T[], random: () => number): T {
  const item = items[Math.floor(random() * items.length)];
  if (item === undefined) throw new Error("pickRandom: empty list or random() out of [0, 1)");
  return item;
}

export function randomSeedAvatar(random: () => number = Math.random): SeedAvatarVariant {
  return pickRandom(ALL_SEED_AVATAR_VARIANTS, random);
}

/**
 * 첫 가입 때 정하는 아바타. 화분 모양은 뺀다 — 정원에서 화분은 포트폴리오 하나라, 프로필이 화분이면
 * 처음 온 사용자가 헷갈린다 (사용자 결정 2026-11-29).
 */
const SIGN_UP_AVATAR_VARIANTS = ALL_SEED_AVATAR_VARIANTS.filter((v) => v.form !== "pot");

export function randomSignUpAvatar(random: () => number = Math.random): SeedAvatarVariant {
  return pickRandom(SIGN_UP_AVATAR_VARIANTS, random);
}
