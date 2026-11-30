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
  /** 그달 마지막 기록 날짜 (`YYYY-MM-DD`, 계좌가 여럿이면 가장 늦은 날). */
  lastDate: string;
  /** 마지막 기록이 그달 마지막 평일보다 앞이다 — 달 말 값이 아니다 (이번 달·기록이 끊긴 달). */
  beforeMonthEnd: boolean;
}

/** 그달(`YYYY-MM`)의 마지막 평일 (`YYYY-MM-DD`). 공휴일은 보지 않는다. */
export function lastWeekdayOfMonth(yearMonth: string): string {
  const [year, month] = yearMonth.split("-").map(Number);
  // 다음 달 0일 = 이 달 마지막 날 (UTC 로 계산해 시간대와 상관없다).
  const day = new Date(Date.UTC(year ?? 1970, month ?? 1, 0));
  while (day.getUTCDay() === 0 || day.getUTCDay() === 6) day.setUTCDate(day.getUTCDate() - 1);
  return day.toISOString().slice(0, 10);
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
    const records = [...byAccount.values()];
    const value = records.reduce((sum, s) => sum + s.totalValue, 0);
    const lastDate = records.reduce((latest, s) => (s.date > latest ? s.date : latest), "");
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
      lastDate,
      beforeMonthEnd: lastDate < lastWeekdayOfMonth(yearMonth),
    });
    previous = value;
  }
  return rows.reverse();
}
