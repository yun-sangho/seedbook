import { calculateReturnRate } from "@mobile/utils/number-format";
import { m } from "@seedbook/domain/copy";
import { kstDateString } from "@seedbook/domain/kst";

/** 월별 요약이 읽는 기록 한 줄 — 계좌 기록이면 계좌 id, 포트폴리오 기록이면 포트폴리오 id 가 `subjectId`. */
export interface MonthlyInput {
  subjectId: string;
  occurredAt: string;
  totalValue: number;
}

/** 월별 요약 한 줄 (계좌·포트폴리오마다 그달 마지막 기록을 더한 값). */
export interface MonthlySummaryRow {
  yearMonth: string; // "YYYY-MM"
  displayMonth: string; // "2024년 1월"
  /** 그달 마지막 기록 값의 합 (원). */
  value: number;
  /** 직전 달 대비 늘어난 금액 (원). 첫 달이면 null. */
  change: number | null;
  /** 직전 달 대비 변화율 (%). 첫 달이면 null. */
  changeRate: number | null;
  /** 그달 마지막 기록 날짜 (`YYYY-MM-DD` KST, 여럿이면 가장 늦은 날). */
  lastDate: string;
  /** 마지막 기록이 그달 마지막 날보다 앞이다 — 달 말 값이 아니다 (이번 달·기록이 끊긴 달). */
  beforeMonthEnd: boolean;
}

/** 그달(`YYYY-MM`)의 마지막 날 (`YYYY-MM-DD`). */
export function lastDayOfMonth(yearMonth: string): string {
  const [year, month] = yearMonth.split("-").map(Number);
  // 다음 달 0일 = 이 달 마지막 날 (UTC 로 계산해 시간대와 상관없다).
  return new Date(Date.UTC(year ?? 1970, month ?? 1, 0)).toISOString().slice(0, 10);
}

/** `YYYY-MM` 의 바로 앞 달 (`YYYY-MM`). */
function previousYearMonth(yearMonth: string): string {
  const [year, month] = yearMonth.split("-").map(Number);
  return new Date(Date.UTC(year ?? 1970, (month ?? 1) - 2, 1)).toISOString().slice(0, 7);
}

/**
 * 기록을 월별 요약으로 (최근 달부터). 계좌·포트폴리오마다 그달(KST) 마지막 줄의 값을 더하고 직전 달과 비교한다.
 * `subjectIds` 를 주면 그 계좌·포트폴리오만 센다 (지운 계좌의 기록은 빼고 본다).
 * 그달에 있던 대상(첫 기록이 그달이나 그 전) 중 하나라도 그달 기록이 없으면 그 달은 빼고 — 합계가 줄어 보이지 않게,
 * 직전 값을 이어 쓰지도 않는다. 직전 달 대비는 바로 앞 달력 달이 보일 때만 계산한다.
 */
export function prepareMonthlyInvestmentSummary(
  records: readonly MonthlyInput[],
  subjectIds?: ReadonlySet<string>
): MonthlySummaryRow[] {
  // 월 → 대상 → 그달 마지막 줄.
  const months = new Map<string, Map<string, MonthlyInput>>();
  for (const r of records) {
    if (subjectIds && !subjectIds.has(r.subjectId)) continue;
    const yearMonth = kstDateString(new Date(r.occurredAt)).substring(0, 7);
    const bySubject = months.get(yearMonth) ?? new Map<string, MonthlyInput>();
    const existing = bySubject.get(r.subjectId);
    if (!existing || r.occurredAt >= existing.occurredAt) bySubject.set(r.subjectId, r);
    months.set(yearMonth, bySubject);
  }

  const rows: MonthlySummaryRow[] = [];
  // 지금까지 기록이 나온 대상 — 그달에 있던 대상.
  const started = new Set<string>();
  let previous: { yearMonth: string; value: number } | null = null;
  for (const yearMonth of [...months.keys()].sort()) {
    const bySubject = months.get(yearMonth) as Map<string, MonthlyInput>;
    for (const subjectId of bySubject.keys()) started.add(subjectId);
    if (bySubject.size < started.size) continue;
    const lasts = [...bySubject.values()];
    const value = lasts.reduce((sum, r) => sum + r.totalValue, 0);
    const lastDate = lasts.reduce((latest, r) => {
      const date = kstDateString(new Date(r.occurredAt));
      return date > latest ? date : latest;
    }, "");
    const before = previous?.yearMonth === previousYearMonth(yearMonth) ? previous.value : null;
    const [year, month] = yearMonth.split("-");
    rows.push({
      yearMonth,
      displayMonth: m.accounts_monthly_month({
        year: String(year),
        month: parseInt(month ?? "1", 10),
      }),
      value,
      change: before === null ? null : value - before,
      changeRate: before === null ? null : calculateReturnRate(value, before),
      lastDate,
      beforeMonthEnd: lastDate < lastDayOfMonth(yearMonth),
    });
    previous = { yearMonth, value };
  }
  return rows.reverse();
}
