import { DEFAULT_ACCOUNT_COUNTRY, pickableAccountKinds } from "@seedbook/domain";

/**
 * 새 계좌의 나라. 나라를 고르는 화면이 아직 없어 모든 새 계좌가 기본 나라(KR)다.
 */
export const NEW_ACCOUNT_COUNTRY = DEFAULT_ACCOUNT_COUNTRY;

/**
 * 새 계좌를 만들 때 고를 수 있는 계좌 종류 — 나라별 표(`ACCOUNT_KINDS_BY_COUNTRY`)의 `pickable` (보여 줄 이름은
 * `accountKindLabel`). 해외 투자 계좌(`foreign`, 옛 값)는 고를 수 없다 — 이미 그 종류로 만든 계좌는 그대로 보인다.
 */
export const NEW_ACCOUNT_KINDS = pickableAccountKinds(NEW_ACCOUNT_COUNTRY);

/**
 * 투자 계좌별 차트 색상 팔레트 (30가지)
 * 6가지 기본 색상 × 5단계 명도로 구성하여 시각적 구분 최대화
 *
 * 기본 색상: Red, Yellow, Green, Cyan, Blue, Purple
 * 각 색상당 5단계: 400, 500, 600, 700, 800
 *
 * 사용자가 고른 색이 계좌·포트폴리오 레코드(`color`)에 이 hex 그대로 저장되는 **데이터 색**이라 SEED 토큰으로 바꾸지
 * 않는다 (CLAUDE.md "UI 는 SEED Design 먼저" 예외). 저장값을 바꾸면 동기화 깨는 변경이고, SEED palette 에는 청록이
 * 없고 다크 모드에서 명도가 바뀌어 30색이 서로 구분되지 않는다 (사용자 결정 2026-11-30).
 */
export const ACCOUNT_COLORS = [
  // Red 계열 (빨강) - 5단계
  "#f87171", // seed-ignore: 계좌 색 데이터 (red-400)
  "#ef4444", // seed-ignore: 계좌 색 데이터 (red-500)
  "#dc2626", // seed-ignore: 계좌 색 데이터 (red-600)
  "#b91c1c", // seed-ignore: 계좌 색 데이터 (red-700)
  "#991b1b", // seed-ignore: 계좌 색 데이터 (red-800)

  // Yellow 계열 (노랑) - 5단계
  "#facc15", // seed-ignore: 계좌 색 데이터 (yellow-400)
  "#eab308", // seed-ignore: 계좌 색 데이터 (yellow-500)
  "#ca8a04", // seed-ignore: 계좌 색 데이터 (yellow-600)
  "#a16207", // seed-ignore: 계좌 색 데이터 (yellow-700)
  "#854d0e", // seed-ignore: 계좌 색 데이터 (yellow-800)

  // Green 계열 (초록) - 5단계
  "#4ade80", // seed-ignore: 계좌 색 데이터 (green-400)
  "#22c55e", // seed-ignore: 계좌 색 데이터 (green-500)
  "#16a34a", // seed-ignore: 계좌 색 데이터 (green-600)
  "#15803d", // seed-ignore: 계좌 색 데이터 (green-700)
  "#166534", // seed-ignore: 계좌 색 데이터 (green-800)

  // Cyan 계열 (청록) - 5단계
  "#22d3ee", // seed-ignore: 계좌 색 데이터 (cyan-400)
  "#06b6d4", // seed-ignore: 계좌 색 데이터 (cyan-500)
  "#0891b2", // seed-ignore: 계좌 색 데이터 (cyan-600)
  "#0e7490", // seed-ignore: 계좌 색 데이터 (cyan-700)
  "#155e75", // seed-ignore: 계좌 색 데이터 (cyan-800)

  // Blue 계열 (파랑) - 5단계
  "#60a5fa", // seed-ignore: 계좌 색 데이터 (blue-400)
  "#3b82f6", // seed-ignore: 계좌 색 데이터 (blue-500)
  "#2563eb", // seed-ignore: 계좌 색 데이터 (blue-600)
  "#1d4ed8", // seed-ignore: 계좌 색 데이터 (blue-700)
  "#1e40af", // seed-ignore: 계좌 색 데이터 (blue-800)

  // Purple 계열 (보라) - 5단계
  "#c084fc", // seed-ignore: 계좌 색 데이터 (purple-400)
  "#a855f7", // seed-ignore: 계좌 색 데이터 (purple-500)
  "#9333ea", // seed-ignore: 계좌 색 데이터 (purple-600)
  "#7e22ce", // seed-ignore: 계좌 색 데이터 (purple-700)
  "#6b21a8", // seed-ignore: 계좌 색 데이터 (purple-800)
];

/** 색이 없는 계좌·포트폴리오의 마지막 대비 색 (blue-500). */
export const DEFAULT_ACCOUNT_COLOR = "#3b82f6"; // seed-ignore: 계좌 색 데이터 (blue-500)

/**
 * 색상 계열 분류 (6개 그룹)
 * 각 계열당 5가지 색상 (명도 차이)
 */
export const COLOR_FAMILIES = {
  RED: ACCOUNT_COLORS.slice(0, 5), // 빨강 계열
  YELLOW: ACCOUNT_COLORS.slice(5, 10), // 노랑 계열
  GREEN: ACCOUNT_COLORS.slice(10, 15), // 초록 계열
  CYAN: ACCOUNT_COLORS.slice(15, 20), // 청록 계열
  BLUE: ACCOUNT_COLORS.slice(20, 25), // 파랑 계열
  PURPLE: ACCOUNT_COLORS.slice(25, 30), // 보라 계열
} as const;
