import type { AccountValueSnapshot } from "@mobile/features/investments/utils/account-value-history";
import { latestFirst } from "@mobile/features/investments/utils/account-value-records";

/**
 * 포트폴리오 "기록" 탭 — 지금 연결된 계좌들의 계좌 총액 일별 기록을 날짜별로 더한다 (최근 날짜부터).
 *
 *   - 날짜는 연결 계좌 중 하나라도 기록이 있는 날이다.
 *   - 그 날 기록이 없는 계좌는 그 전의 마지막 기록을 그대로 센다 (월별 요약이 각 계좌의 그달 마지막
 *     기록을 더하는 것과 같은 생각 — 빈 날 때문에 합이 출렁이지 않게). 첫 기록 전에는 세지 않는다.
 *   - 연결이 바뀌면 지금 연결 기준으로 다시 계산된다 (기록은 계좌별로만 남는다).
 *
 * 결과의 `accountId` 는 포트폴리오 id — 계좌 기록과 같은 모양이라 월별 요약·목록을 그대로 쓴다.
 */
export function sumPortfolioValueRecords(
  portfolioId: string,
  snapshots: readonly AccountValueSnapshot[],
  linkedAccountIds: readonly string[]
): AccountValueSnapshot[] {
  const linked = new Set(linkedAccountIds);
  const byDate = new Map<string, AccountValueSnapshot[]>();
  for (const s of snapshots) {
    if (!linked.has(s.accountId)) continue;
    const day = byDate.get(s.date) ?? [];
    day.push(s);
    byDate.set(s.date, day);
  }

  const latestByAccount = new Map<string, AccountValueSnapshot>();
  const rows: AccountValueSnapshot[] = [];
  for (const date of [...byDate.keys()].sort()) {
    for (const s of byDate.get(date) ?? []) latestByAccount.set(s.accountId, s);
    rows.push(sumDay(portfolioId, date, [...latestByAccount.values()]));
  }
  return latestFirst(rows);
}

function sumDay(
  portfolioId: string,
  date: string,
  records: AccountValueSnapshot[]
): AccountValueSnapshot {
  let oldestPriceDate: string | null = null;
  for (const r of records) {
    if (r.oldestPriceDate && (oldestPriceDate === null || r.oldestPriceDate < oldestPriceDate)) {
      oldestPriceDate = r.oldestPriceDate;
    }
  }
  return {
    accountId: portfolioId,
    date,
    stockValue: records.reduce((sum, r) => sum + r.stockValue, 0),
    cashValue: records.reduce((sum, r) => sum + r.cashValue, 0),
    totalValue: records.reduce((sum, r) => sum + r.totalValue, 0),
    holdingCount: records.reduce((sum, r) => sum + r.holdingCount, 0),
    missingPriceCount: records.reduce((sum, r) => sum + r.missingPriceCount, 0),
    oldestPriceDate,
  };
}
