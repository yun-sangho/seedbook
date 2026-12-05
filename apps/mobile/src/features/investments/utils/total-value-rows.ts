import { calculateReturnRate } from "@mobile/utils/number-format";
import type { TotalValueRecord } from "@seedbook/domain/v1/value-record";

/** 총 평가금액 화면의 한 줄 (하루 또는 한 달). */
export interface TotalValueRow {
  /** 일별은 `YYYY-MM-DD`, 월별은 `YYYY-MM`. */
  key: string;
  /** 그 줄의 기록 날짜 (`YYYY-MM-DD`, 월별은 그달 마지막 기록). */
  date: string;
  /** 총 평가금액 (원). */
  value: number;
  /** 총 투자원금 (원). */
  principal: number;
  /** 바로 아래(이전) 줄 대비 늘어난 금액 (원). 가장 오래된 줄이면 null. */
  change: number | null;
  /** 바로 아래 줄 대비 변화율 (%). 가장 오래된 줄이거나 이전 값이 0원이면 null. */
  changeRate: number | null;
}

function withChanges(lines: readonly { key: string; record: TotalValueRecord }[]): TotalValueRow[] {
  const rows = lines.map(({ key, record }, i) => {
    const before = i > 0 ? lines[i - 1]!.record.totalValue : null;
    const change = before === null ? null : record.totalValue - before;
    return {
      key,
      date: record.date,
      value: record.totalValue,
      principal: record.principal,
      change,
      changeRate:
        before === null || before === 0 ? null : calculateReturnRate(record.totalValue, before),
    };
  });
  return rows.reverse();
}

/** 총액 기록(날짜 순)을 일별 줄로 — 최근 날부터, 변화는 바로 이전 기록 날 대비. */
export function dailyTotalRows(records: readonly TotalValueRecord[]): TotalValueRow[] {
  const sorted = [...records].sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
  return withChanges(sorted.map((record) => ({ key: record.date, record })));
}

/** 총액 기록(날짜 순)을 월별 줄로 — 그달 마지막 기록, 최근 달부터, 변화는 바로 이전 기록 달 대비. */
export function monthlyTotalRows(records: readonly TotalValueRecord[]): TotalValueRow[] {
  const lastOfMonth = new Map<string, TotalValueRecord>();
  for (const record of records) {
    const month = record.date.slice(0, 7);
    const current = lastOfMonth.get(month);
    if (!current || record.date > current.date) lastOfMonth.set(month, record);
  }
  const months = [...lastOfMonth.keys()].sort();
  return withChanges(months.map((key) => ({ key, record: lastOfMonth.get(key)! })));
}
