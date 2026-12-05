import { profitToneClass } from "@mobile/components/mobile/profit-tone";
import { useCopyVersion } from "@mobile/lib/live-copy";
import { formatReturnRate, formatSignedWon, numberToKorean } from "@mobile/utils/number-format";
import { formatProfitWon } from "@mobile/utils/profit-color";
import { m } from "@seedbook/domain/copy";

/**
 * 그달 기록 화면 맨 위 — 그달 마지막 기록의 금액(만원으로 줄인 값을 크게, 원 단위를 그 옆에 작게)과 이전 달 대비.
 * 마지막 기록이 그달 말 전이면(이번 달·기록이 끊긴 달) 그 날짜(`asOf`, "11/20 기준")를 붙인다.
 */
export function MonthSummary({
  value,
  change,
  changeRate,
  asOf,
}: {
  value: number;
  /** 이전 달 대비 늘어난 금액 (원). 비교할 달이 없으면 null. */
  change: number | null;
  changeRate: number | null;
  asOf: string | null;
}) {
  useCopyVersion();
  return (
    <section className="px-x4 pt-x4 pb-x4">
      <p className="flex flex-wrap items-baseline gap-x-x2">
        <span className="t9-bold tabular-nums">{numberToKorean(value) || m.common_zero_won()}</span>
        <span className="t4-regular text-fg-neutral-subtle tabular-nums">
          {formatSignedWon(value)}
        </span>
      </p>
      {asOf && (
        <p className="t3-regular text-fg-neutral-subtle">
          {m.accounts_records_month_as_of({ date: asOf })}
        </p>
      )}
      {change !== null && (
        <p className={`t4-medium mt-x1 tabular-nums ${profitToneClass(change)}`}>
          {m.accounts_records_month_change({ change: formatProfitWon(change) })}
          {changeRate !== null && ` (${formatReturnRate(changeRate)})`}
        </p>
      )}
    </section>
  );
}
