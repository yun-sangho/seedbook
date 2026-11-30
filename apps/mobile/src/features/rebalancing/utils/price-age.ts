import { m } from "@seedbook/domain/copy";

/** 기준 가격이 이만큼 이상 오래되면 배너로 경고한다. */
export const PRICE_AGE_WARNING_MS = 5 * 60 * 1000;

const MINUTE = 60 * 1000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

/**
 * 리밸런싱 권장 수량을 계산한 가격이 지금보다 5분 이상 오래됐으면 경고 문구, 아니면 null.
 */
export function priceAgeWarning(asOfIso: string, now: Date = new Date()): string | null {
  const asOf = Date.parse(asOfIso);
  if (Number.isNaN(asOf)) return null;
  const age = now.getTime() - asOf;
  if (age < PRICE_AGE_WARNING_MS) return null;
  // 분 → 시간 → 일 단위로 내림.
  if (age >= DAY) return m.rebalancing_price_age_days({ count: Math.floor(age / DAY) });
  if (age >= HOUR) return m.rebalancing_price_age_hours({ count: Math.floor(age / HOUR) });
  return m.rebalancing_price_age_minutes({ count: Math.floor(age / MINUTE) });
}
