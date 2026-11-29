import { useId } from "react";
import { type CoinMetal, type CoinVariant, coinLabel } from "@mobile/lib/seed-identity/coin-avatar";

/**
 * 동전 하나 (프로필 사진). 식물 2D 아바타(`features/garden/components/plant-avatar.tsx`)와 같은 그림 규칙:
 * 파스텔 원 배경, 테두리선 없음, 그라데이션 없이 그늘·중간·밝은 면 세 단계 툰 칠, 작은 하이라이트.
 * 앞면에는 원화 기호(₩)만 둔다. 어떤 동전을 그릴지는 `lib/seed-identity/coin-avatar.ts` 의 목록이 정한다.
 * 배경 원까지 그려 색 모드와 무관하다.
 */
interface MetalTones {
  bg: string;
  ground: string;
  mid: string;
  dark: string;
  deep: string;
  light: string;
}

/** 금속마다 중간 색 하나에서 `shade` 와 같은 비율(-0.22·-0.38·+0.45, 바닥 -0.08)로 뽑은 색. */
const METAL_TONES: Record<CoinMetal, MetalTones> = {
  bronze: {
    bg: "#FBE4D3",
    ground: "#E7D2C2",
    mid: "#D08A55",
    dark: "#A26C42",
    deep: "#815635",
    light: "#E5BFA2",
  },
  silver: {
    bg: "#E4EBF3",
    ground: "#D2D8E0",
    mid: "#B9C3CF",
    dark: "#9098A1",
    deep: "#737980",
    light: "#D9DEE5",
  },
  gold: {
    bg: "#FFF1C9",
    ground: "#EBDEB9",
    mid: "#F0C070",
    dark: "#BB9657",
    deep: "#957745",
    light: "#F7DCB0",
  },
};

const CX = 32;
const CY = 30.5;
const R = 21;
const TICK_COUNT = 28;

/** 톱니 테두리의 눈금 (동전 가장자리를 따라 바깥쪽을 향한 짧은 막대). */
const TICKS = Array.from({ length: TICK_COUNT }, (_, i) => {
  const angle = (i / TICK_COUNT) * Math.PI * 2;
  const x = CX + Math.cos(angle) * (R - 1.3);
  const y = CY + Math.sin(angle) * (R - 1.3);
  return { x, y, rotate: (angle * 180) / Math.PI + 90 };
});

/** ₩ 를 글꼴 없이 선으로 (동전 가운데, 반지름 R 기준). */
const WON_SCALE = (R * 0.82) / 21;
const won = (x: number, y: number) => `${CX + x * WON_SCALE} ${CY + y * WON_SCALE}`;
const WON_V = `M${won(-8, -7)} L${won(-4, 7)} L${won(0, -3)} L${won(4, 7)} L${won(8, -7)}`;
const WON_BARS = `M${won(-9.5, -0.5)} L${won(9.5, -0.5)} M${won(-9.5, 3.5)} L${won(9.5, 3.5)}`;

export function CoinAvatar({
  coin,
  size,
  className,
}: {
  coin: CoinVariant;
  size: number;
  className?: string;
}) {
  const clipId = useId();
  const tone = METAL_TONES[coin.metal];
  return (
    <svg
      viewBox="0 0 64 64"
      width={size}
      height={size}
      className={className}
      role="img"
      aria-label={coinLabel(coin)}
      focusable="false"
    >
      <defs>
        <clipPath id={clipId}>
          <circle cx="32" cy="32" r="32" />
        </clipPath>
      </defs>
      <g clipPath={`url(#${clipId})`}>
        <rect width="64" height="64" fill={tone.bg} />
        <ellipse cx="32" cy="54" rx="19" ry="3" fill={tone.ground} />
        {/* 두께: 아래로 비킨 그늘 면 */}
        <circle cx={CX} cy={CY + R * 0.14} r={R} fill={tone.deep} />
        <circle cx={CX} cy={CY} r={R} fill={tone.mid} />
        {/* 왼쪽 위 밝은 면 */}
        <path
          d={`M${CX - R + 3} ${CY - 1} A${R - 3} ${R - 3} 0 0 1 ${CX + 1} ${CY - R + 3} A${R + 6} ${R + 6} 0 0 0 ${CX - R + 3} ${CY - 1} Z`}
          fill={tone.light}
        />
        <circle
          cx={CX}
          cy={CY}
          r={R * 0.78}
          fill="none"
          stroke={tone.dark}
          strokeWidth={R * 0.075}
        />
        {coin.rim === "reeded" &&
          TICKS.map(({ x, y, rotate }) => (
            <rect
              key={rotate}
              x={x - 0.75}
              y={y - R * 0.07}
              width="1.5"
              height={R * 0.14}
              rx="0.75"
              fill={tone.dark}
              transform={`rotate(${rotate} ${x} ${y})`}
            />
          ))}
        <path
          d={WON_V}
          fill="none"
          stroke={tone.deep}
          strokeWidth={2.8 * WON_SCALE}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path d={WON_BARS} stroke={tone.deep} strokeWidth={2.2 * WON_SCALE} strokeLinecap="round" />
        <ellipse
          cx={CX - R * 0.38}
          cy={CY - R * 0.48}
          rx={R * 0.12}
          ry={R * 0.08}
          fill={tone.light}
          transform={`rotate(-35 ${CX - R * 0.38} ${CY - R * 0.48})`}
        />
      </g>
    </svg>
  );
}
