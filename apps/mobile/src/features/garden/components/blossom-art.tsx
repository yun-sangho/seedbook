import { BLOSSOM_ART } from "@mobile/lib/art-colors";

/**
 * 2D 아바타의 금꽃 (목표 달성 — 나무·고사리 공용, 3D `plant-3d/blossom.ts` 와 같은 색). 64×64 좌표에 그린다.
 * 3D 처럼 반짝이지는 않고, 꽃 둘레에 네 갈래 별을 그려 둔다.
 */

const PETAL = BLOSSOM_ART.petal;
const PETAL_CENTER = BLOSSOM_ART.petalCenter;
const SPARKLE = BLOSSOM_ART.sparkle;

export function GoldFlower({ x, y, scale = 1 }: { x: number; y: number; scale?: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${scale})`} data-testid="gold-flower">
      {[0, 72, 144, 216, 288].map((a) => (
        <circle
          key={a}
          cx={Math.cos((a * Math.PI) / 180) * 1.7}
          cy={Math.sin((a * Math.PI) / 180) * 1.7}
          r="1.5"
          fill={PETAL}
        />
      ))}
      <circle r="1.1" fill={PETAL_CENTER} />
    </g>
  );
}

/** 네 갈래 별 (`size` = 가운데에서 갈래 끝까지). */
export function Sparkle({ x, y, size = 2 }: { x: number; y: number; size?: number }) {
  const w = size * 0.28;
  return (
    <path
      d={`M${x} ${y - size} L${x + w} ${y - w} L${x + size} ${y} L${x + w} ${y + w} L${x} ${y + size} L${x - w} ${y + w} L${x - size} ${y} L${x - w} ${y - w}Z`}
      fill={SPARKLE}
    />
  );
}
