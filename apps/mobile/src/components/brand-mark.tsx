/** 원본(0 0 100 100)에서 여백을 줄여 그림(x 18~82, y 15~82)에 맞춘 상자 — size 가 그림 크기에 가깝다. */
const TIGHT_VIEW_BOX = "14 14 72 72";

/** 동전 톱니 테두리: 위쪽 눈금 하나를 동전 가운데(50,47)를 돌며 12°마다 찍는다. */
const TICK_ANGLES = Array.from({ length: 30 }, (_, i) => i * 12);

/** 동전 테두리 고리·톱니·새싹 아래 흙 (금 동전의 어두운 면). */
const COIN_DARK = "#BB9657";

const LEAF = "M0 0 C-7.5 -4 -7.5 -12.5 0 -18 C7.5 -12.5 7.5 -4 0 0Z";
const LEAF_SHADE = "M0 0 C7.5 -4 7.5 -12.5 0 -18Z";

/**
 * Seedbook 마크 (새싹을 새긴 금화). 원본은 apps/server/brand/mark.svg — 앱 아이콘·스플래시와 같은 그림이라
 * 스플래시에서 로그인 화면으로 넘어가도 같은 마크가 남는다. 원본과 같은지는 `brand-mark.test.tsx` 가 본다.
 */
export function BrandMark({ size, className }: { size: number; className?: string }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox={TIGHT_VIEW_BOX}
      aria-hidden="true"
      focusable="false"
      className={className}
    >
      <circle cx="50" cy="50.2" r="32" fill="#957745" />
      <circle cx="50" cy="47" r="32" fill="#F0C070" />
      <path d="M21 46 A29 29 0 0 1 51 18 A38 38 0 0 0 21 46 Z" fill="#F7DCB0" />
      <circle cx="50" cy="47" r="24.96" fill="none" stroke={COIN_DARK} strokeWidth="2.4" />
      {TICK_ANGLES.map((angle) => (
        <rect
          key={angle}
          x="48.88"
          y="15.6"
          width="2.24"
          height="4.48"
          rx="1.12"
          fill={COIN_DARK}
          transform={`rotate(${angle} 50 47)`}
        />
      ))}
      <path
        d="M50 62 Q49 55 50 47"
        stroke="#4E9A48"
        strokeWidth="4.5"
        fill="none"
        strokeLinecap="round"
      />
      <g transform="translate(50 48) rotate(-50) scale(1.05)">
        <path d={LEAF} fill="#3E9F4C" />
        <path d={LEAF_SHADE} fill="#33823E" />
        <path d="M0 -2.5 L0 -13" stroke="#B9E3B5" strokeWidth="1.6" strokeLinecap="round" />
      </g>
      <g transform="translate(50 48) rotate(50) scale(1.05)">
        <path d={LEAF} fill="#5DB565" />
        <path d={LEAF_SHADE} fill="#4C9453" />
        <path d="M0 -2.5 L0 -13" stroke="#B9E3B5" strokeWidth="1.6" strokeLinecap="round" />
      </g>
      <ellipse cx="50" cy="63" rx="9" ry="3.2" fill={COIN_DARK} />
    </svg>
  );
}
