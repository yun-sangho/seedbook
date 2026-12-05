import { useId } from "react";
import { PLANT_ART } from "@mobile/lib/art-colors";
import {
  type PlantKind,
  type PlantStage,
  POT_COLORS,
  type PotColor,
} from "../plant-3d/plant-options";
import { GoldFlower, Sparkle } from "./blossom-art";
import { FernArt } from "./fern-art";

/**
 * 식물 2D 아바타 (SVG). 3D 식물과 같은 색·모양 규칙(화분, 씨앗 아바타 잎 모양)으로 단계별로 그린다.
 * 3D 의 툰 셰이딩처럼 면마다 그늘·중간·밝은 면 세 단계로 칠한다.
 * 프로필 동전(`components/coin-avatar.tsx`)과 같은 64×64 원형.
 */

const LEAF_PATH = "M0 0 C-7.5 -4 -7.5 -12.5 0 -18 C7.5 -12.5 7.5 -4 0 0Z";
/** 원형 배경: 라이트는 밝은 연두, 다크는 정원 밤하늘에 맞춘 어두운 초록 (SEED 브랜드 토큰 값, `seed-brand.css`). */
const BG = "var(--seed-color-bg-brand-weak-pressed)";
const LEAF = PLANT_ART.leaf;
const LEAF_LIGHT = PLANT_ART.leafLight;
const LEAF_DARK = PLANT_ART.leafDark;
const VEIN = PLANT_ART.vein;
const STEM = PLANT_ART.stem;
const TRUNK = PLANT_ART.trunk;
const SOIL = PLANT_ART.soil;
const SEED = PLANT_ART.seed;
const SEED_HIGHLIGHT = PLANT_ART.seedHighlight;

/** 색을 검정(음수)·흰색(양수) 쪽으로 섞는다. 툰 그늘·밝은 면용. */
function shade(hex: string, amount: number): string {
  const n = Number.parseInt(hex.slice(1), 16);
  const target = amount < 0 ? 0 : 255;
  const t = Math.abs(amount);
  const mix = (c: number) => Math.round(c + (target - c) * t);
  const r = mix((n >> 16) & 255);
  const g = mix((n >> 8) & 255);
  const b = mix(n & 255);
  return `#${((r << 16) | (g << 8) | b).toString(16).padStart(6, "0")}`;
}

/** 툰 덩어리: 아래 오른쪽 그늘 + 중간 면 + 왼쪽 위 밝은 점. */
function ToonBlob({ cx, cy, r, color }: { cx: number; cy: number; r: number; color: string }) {
  return (
    <>
      <circle cx={cx} cy={cy} r={r} fill={shade(color, -0.22)} />
      <circle cx={cx - r * 0.12} cy={cy - r * 0.14} r={r * 0.86} fill={color} />
      <ellipse
        cx={cx - r * 0.4}
        cy={cy - r * 0.42}
        rx={r * 0.3}
        ry={r * 0.2}
        fill={shade(color, 0.35)}
        transform={`rotate(-30 ${cx - r * 0.4} ${cy - r * 0.42})`}
      />
    </>
  );
}

function Leaf({
  x,
  y,
  angle,
  scale,
  color = LEAF,
}: {
  x: number;
  y: number;
  angle: number;
  scale: number;
  color?: string;
}) {
  return (
    <g transform={`translate(${x} ${y}) rotate(${angle}) scale(${scale})`}>
      <path d={LEAF_PATH} fill={color} />
      {/* 잎맥 오른쪽 반은 그늘 (접힌 잎) */}
      <path d="M0 0 C7.5 -4 7.5 -12.5 0 -18Z" fill={shade(color, -0.18)} />
      <path d="M0 -2.5 L0 -13" stroke={VEIN} strokeWidth="1.6" strokeLinecap="round" />
    </g>
  );
}

function Pot({ pot }: { pot: PotColor }) {
  const colors = POT_COLORS[pot];
  return (
    <>
      <path d="M22 50 H42 L39.5 66 H24.5Z" fill={colors.body} />
      <path d="M36 50 H42 L39.5 66 H34.5Z" fill={shade(colors.body, -0.15)} />
      <rect x="19.5" y="46" width="25" height="5.5" rx="2" fill={colors.rim} />
      <ellipse cx="32" cy="46.6" rx="10.5" ry="1.6" fill={SOIL} />
    </>
  );
}

function StageArt({ stage, ripe }: { stage: PlantStage; ripe: boolean }) {
  switch (stage) {
    case "seed":
      return (
        <>
          <ellipse cx="32" cy="42.5" rx="8" ry="6" fill={SEED} transform="rotate(-25 32 42.5)" />
          <ellipse cx="29" cy="40" rx="2.2" ry="1.4" fill={SEED_HIGHLIGHT} />
        </>
      );
    case "sprout":
      return (
        <>
          <line
            x1="32"
            y1="46"
            x2="32"
            y2="34"
            stroke={STEM}
            strokeWidth="2.4"
            strokeLinecap="round"
          />
          <Leaf x={32} y={34} angle={-58} scale={0.75} />
          <Leaf x={32} y={34} angle={58} scale={0.75} color={LEAF_LIGHT} />
        </>
      );
    case "sapling":
      return (
        <>
          <path
            d="M32 46 Q31 34 33 18"
            stroke={STEM}
            strokeWidth="2.2"
            fill="none"
            strokeLinecap="round"
          />
          <Leaf x={31.6} y={38} angle={-68} scale={0.6} />
          <Leaf x={31.8} y={32} angle={64} scale={0.6} color={LEAF_LIGHT} />
          <Leaf x={32.3} y={26} angle={-60} scale={0.55} color={LEAF_LIGHT} />
          <Leaf x={32.7} y={21} angle={55} scale={0.5} />
          <Leaf x={33} y={18} angle={8} scale={0.45} color={LEAF_LIGHT} />
        </>
      );
    case "tree":
    case "bloom":
      return (
        <>
          <path d="M30 46.5 L31 30 H33 L34 46.5Z" fill={TRUNK} />
          <path d="M32 36 L24 29" stroke={TRUNK} strokeWidth="1.8" strokeLinecap="round" />
          <path d="M32 33 L40 27" stroke={TRUNK} strokeWidth="1.8" strokeLinecap="round" />
          <ToonBlob cx={23} cy={27} r={7} color={LEAF_LIGHT} />
          <ToonBlob cx={41} cy={25} r={7} color={LEAF_DARK} />
          <ToonBlob cx={32} cy={22} r={10.5} color={LEAF} />
          <ToonBlob cx={33.5} cy={13.5} r={6} color={LEAF_LIGHT} />
          {/* 꽃 단계는 더 무성하다 (3D 처럼 가지·잎 뭉치 하나 더). */}
          {stage === "bloom" && <ToonBlob cx={21} cy={18} r={5} color={LEAF} />}
          {stage === "bloom" && ripe && (
            <>
              <GoldFlower x={27} y={17} />
              <GoldFlower x={38} y={14} />
              <GoldFlower x={19} y={25} />
              <GoldFlower x={43} y={23} />
              <GoldFlower x={32} y={27} />
              <Sparkle x={45} y={12} size={2.4} />
              <Sparkle x={15} y={17} size={1.8} />
              <Sparkle x={34} y={6} size={1.6} />
            </>
          )}
        </>
      );
  }
}

const RAIN = PLANT_ART.rain;
/** 빗줄기 자리 (위 끝 x, y, 길이) — 식물 뒤 하늘에 고르게. 약한 비는 앞의 몇 개만. */
const RAIN_DROPS: ReadonlyArray<readonly [number, number, number]> = [
  [12, 8, 8],
  [50, 12, 8],
  [20, 30, 7],
  [46, 34, 7],
  [30, 2, 6],
  [8, 22, 7],
  [56, 26, 6],
  [38, 44, 5],
];
const LIGHT_RAIN_DROPS = 3;

/** 시장 하락의 비 (식물 뒤, `plantRain` 0~1). 셀수록 빗줄기가 많고 굵다. */
function RainArt({ rain }: { rain: number }) {
  const s = Math.min(1, rain);
  const count = Math.round(LIGHT_RAIN_DROPS + (RAIN_DROPS.length - LIGHT_RAIN_DROPS) * s);
  const width = 1.2 + 1 * s;
  return (
    <g data-rain stroke={RAIN} strokeWidth={width} strokeLinecap="round" opacity={0.55 + 0.3 * s}>
      {RAIN_DROPS.slice(0, count).map(([x, y, length]) => (
        <line key={`${x}-${y}`} x1={x} y1={y} x2={x - length * 0.25} y2={y + length} />
      ))}
    </g>
  );
}

export function PlantAvatar({
  stage,
  pot = "terracotta",
  size,
  kind = "tree",
  ripe = false,
  empty = false,
  rain = 0,
}: {
  stage: PlantStage;
  pot?: PotColor;
  size: number;
  /** 식물 종류 (`plantKindOf`). 없으면 나무. */
  kind?: PlantKind;
  /** 목표 달성 — 꽃 단계에서 금꽃이 핀다. */
  ripe?: boolean;
  /** 빈 화분 — 씨앗 단계에서 씨앗을 그리지 않는다. */
  empty?: boolean;
  /** 비 (시장 하락, `plantRain` 0~1). 있으면 식물 뒤로 빗줄기가 내린다. */
  rain?: number;
}) {
  const fern = kind === "fern";
  const plantShown = !(empty && stage === "seed");
  const clipId = useId();
  return (
    <svg viewBox="0 0 64 64" width={size} height={size} aria-hidden focusable="false">
      <defs>
        <clipPath id={clipId}>
          <circle cx="32" cy="32" r="32" />
        </clipPath>
      </defs>
      <g clipPath={`url(#${clipId})`}>
        <rect width="64" height="64" fill={BG} />
        {rain > 0 && <RainArt rain={rain} />}
        {plantShown &&
          (fern ? <FernArt stage={stage} layer="back" /> : <StageArt stage={stage} ripe={ripe} />)}
        <Pot pot={pot} />
        {plantShown && fern && <FernArt stage={stage} layer="front" ripe={ripe} />}
      </g>
    </svg>
  );
}
