/** 비중을 나누는 단위 (0.1%) 로 센 100%. */
const TENTHS_OF_HUNDRED = 1000;

/**
 * 종목 n 개에 100% 를 똑같이 나눈다 (0.1% 단위). 나누어떨어지지 않으면 남는 0.1% 를 앞 종목부터 하나씩
 * 더해 합계가 정확히 100% 가 되게 한다 — 예: 3개 → 33.4 · 33.3 · 33.3.
 */
export function splitEvenly(count: number): number[] {
  if (count <= 0) return [];
  const base = Math.floor(TENTHS_OF_HUNDRED / count);
  const extra = TENTHS_OF_HUNDRED - base * count;
  return Array.from({ length: count }, (_, i) => (base + (i < extra ? 1 : 0)) / 10);
}
