import { m } from "@seedbook/domain/copy";

/** "11월 8일" — 올해가 아니면 "2025년 11월 8일". 잘못된 값은 빈 문자열. */
export function formatRebalancingDate(iso: string, now: Date = new Date()): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  const month = date.getMonth() + 1;
  const day = date.getDate();
  return date.getFullYear() === now.getFullYear()
    ? m.rebalancing_date_month_day({ month, day })
    : m.rebalancing_date_with_year({ year: date.getFullYear(), month, day });
}
