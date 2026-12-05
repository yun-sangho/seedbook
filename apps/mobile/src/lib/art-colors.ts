import type { CoinMetal } from "@mobile/lib/seed-identity/coin-avatar";

/**
 * 2D 그림 색 — 식물 아바타·꽃·고사리(`features/garden/components/`)와 프로필 동전(`components/coin-avatar.tsx`).
 *
 * 그림 색은 SEED 토큰으로 나타낼 수 없어(잎·흙·금속의 그늘·밝은 면, 3D `plant-3d/` 와 같은 색) 이곳 한곳에 모은다.
 * 색 모드와 상관없이 같은 색으로 그린다. 그림의 배경 원처럼 앱 색을 따라야 하는 것은 여기 두지 않고 SEED 토큰을 쓴다.
 * CLAUDE.md "UI 는 SEED Design 먼저" 의 예외(식물 그림 색) — 줄마다 `seed-ignore` 를 단다.
 */

/** 식물 아바타 (`plant-avatar.tsx`). */
export const PLANT_ART = {
  leaf: "#3E9F4C", // seed-ignore: 식물 그림 색
  leafLight: "#5DB565", // seed-ignore: 식물 그림 색
  leafDark: "#2F8A40", // seed-ignore: 식물 그림 색
  vein: "#B9E3B5", // seed-ignore: 식물 그림 색
  stem: "#4E9A48", // seed-ignore: 식물 그림 색
  trunk: "#8B5E3C", // seed-ignore: 식물 그림 색
  soil: "#5E3F2A", // seed-ignore: 식물 그림 색
  seed: "#F0C070", // seed-ignore: 식물 그림 색
  seedHighlight: "#FFE3B0", // seed-ignore: 식물 그림 색
  rain: "#6F9FCC", // seed-ignore: 식물 그림 색 (비)
} as const;

/** 금꽃·반짝이 (`blossom-art.tsx`, 3D `plant-3d/blossom.ts` 와 같은 색). */
export const BLOSSOM_ART = {
  petal: "#FFD84A", // seed-ignore: 식물 그림 색
  petalCenter: "#F0A81E", // seed-ignore: 식물 그림 색
  sparkle: "#FFF3B0", // seed-ignore: 식물 그림 색
} as const;

/** 보스턴고사리 (`fern-art.tsx`). */
export const FERN_ART = {
  frond: "#3E9F4C", // seed-ignore: 식물 그림 색
  frondLight: "#5DB565", // seed-ignore: 식물 그림 색
  frondDark: "#2F8A40", // seed-ignore: 식물 그림 색
  frondTip: "#76C463", // seed-ignore: 식물 그림 색
  rachis: "#3F8C3E", // seed-ignore: 식물 그림 색
  fiddlehead: "#7CC05F", // seed-ignore: 식물 그림 색
  fiddleheadLight: "#A8DB7E", // seed-ignore: 식물 그림 색
  seed: "#9BD38A", // seed-ignore: 식물 그림 색
  seedHighlight: "#DDF4D2", // seed-ignore: 식물 그림 색
} as const;

export interface CoinMetalTones {
  bg: string;
  ground: string;
  mid: string;
  dark: string;
  deep: string;
  light: string;
}

/**
 * 프로필 동전의 금속 색 (`coin-avatar.tsx`). 금속마다 중간 색 하나에서 `shade` 와 같은 비율
 * (-0.22·-0.38·+0.45, 바닥 -0.08)로 뽑은 색. 배경 원까지 그려 색 모드와 무관하다.
 */
export const COIN_METAL_TONES = {
  bronze: {
    bg: "#FBE4D3", // seed-ignore: 동전 그림 색
    ground: "#E7D2C2", // seed-ignore: 동전 그림 색
    mid: "#D08A55", // seed-ignore: 동전 그림 색
    dark: "#A26C42", // seed-ignore: 동전 그림 색
    deep: "#815635", // seed-ignore: 동전 그림 색
    light: "#E5BFA2", // seed-ignore: 동전 그림 색
  },
  silver: {
    bg: "#E4EBF3", // seed-ignore: 동전 그림 색
    ground: "#D2D8E0", // seed-ignore: 동전 그림 색
    mid: "#B9C3CF", // seed-ignore: 동전 그림 색
    dark: "#9098A1", // seed-ignore: 동전 그림 색
    deep: "#737980", // seed-ignore: 동전 그림 색
    light: "#D9DEE5", // seed-ignore: 동전 그림 색
  },
  gold: {
    bg: "#FFF1C9", // seed-ignore: 동전 그림 색
    ground: "#EBDEB9", // seed-ignore: 동전 그림 색
    mid: "#F0C070", // seed-ignore: 동전 그림 색
    dark: "#BB9657", // seed-ignore: 동전 그림 색
    deep: "#957745", // seed-ignore: 동전 그림 색
    light: "#F7DCB0", // seed-ignore: 동전 그림 색
  },
} as const satisfies Record<CoinMetal, CoinMetalTones>;
