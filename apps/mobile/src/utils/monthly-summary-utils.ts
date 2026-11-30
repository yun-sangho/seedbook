import type { AccountValueSnapshot } from "@mobile/features/investments/utils/account-value-history";
import { calculateReturnRate } from "@mobile/utils/number-format";
import { m } from "@seedbook/domain/copy";

/** 월별 요약 한 줄 (각 계좌의 그달 마지막 기록을 더한 값). */
export interface MonthlySummaryRow {
  yearMonth: string; // "YYYY-MM"
  displayMonth: string; // "2024년 1월"
  /** 그달 말 평가금액 합 (원). */
  value: number;
  /** 직전 달 대비 늘어난 금액 (원). 첫 달이면 null. */
  change: number | null;
  /** 직전 달 대비 변화율 (%). 첫 달이면 null. */
  changeRate: number | null;
}

/**
 * 계좌 하루 평가 기록(`AccountValueSnapshot`)을 월별 요약으로 (최근 달부터). 각 계좌의 그달 마지막 기록을 더하고,
 * 직전 달과 비교한다. `accountIds` 를 주면 그 계좌만 센다 (지운 계좌의 기록은 빼고 본다).
 */
export function prepareMonthlyInvestmentSummary(
  snapshots: readonly AccountValueSnapshot[],
  accountIds?: ReadonlySet<string>
): MonthlySummaryRow[] {
  // 월 → 계좌 → 그달 마지막 기록.
  const months = new Map<string, Map<string, AccountValueSnapshot>>();
  for (const s of snapshots) {
    if (accountIds && !accountIds.has(s.accountId)) continue;
    const yearMonth = s.date.substring(0, 7);
    const byAccount = months.get(yearMonth) ?? new Map<string, AccountValueSnapshot>();
    const existing = byAccount.get(s.accountId);
    if (!existing || s.date > existing.date) byAccount.set(s.accountId, s);
    months.set(yearMonth, byAccount);
  }

  const rows: MonthlySummaryRow[] = [];
  let previous: number | null = null;
  for (const yearMonth of [...months.keys()].sort()) {
    const byAccount = months.get(yearMonth) as Map<string, AccountValueSnapshot>;
    const value = [...byAccount.values()].reduce((sum, s) => sum + s.totalValue, 0);
    const [year, month] = yearMonth.split("-");
    rows.push({
      yearMonth,
      displayMonth: m.accounts_monthly_month({
        year: String(year),
        month: parseInt(month ?? "1", 10),
      }),
      value,
      change: previous === null ? null : value - previous,
      changeRate: previous === null ? null : calculateReturnRate(value, previous),
    });
    previous = value;
  }
  return rows.reverse();
}
