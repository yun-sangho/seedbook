import {
  type AccountValueSnapshot,
  addDays,
  type DateRange,
} from "@mobile/features/investments/utils/account-value-history";
import type { PortfolioSnapshotPayload } from "@seedbook/domain/v1/portfolio-snapshot-record";
import type { PortfolioItem } from "../types/types";

/**
 * local 모드의 포트폴리오 총액 일별 기록 (기기 저장). cloud 모드는 서버가 같은 식으로 기록한다 — 매일 23:59 작업과
 * 금액을 바꾼 push 뒤 (`packages/database/src/portfolio-snapshots.ts`). 계좌 총액 기록(`account-value-history.ts`)과
 * 같은 구조·같은 때다 (금액을 바꾸면 오늘 기록, 앱을 열면 마지막으로 채운 날 다음부터 어제까지).
 *
 *   - **연결 이력** (`PortfolioLinksEntry`): 포트폴리오에 연결된 계좌가 바뀐 날마다 그 날의 마지막 연결.
 *     그 날부터 다음 항목 전날까지 적용된다. `portfolios: null` 은 "기록 중단" (cloud 모드로 있던 기간).
 *   - **일별 기록** (`PortfolioValueSnapshot`): 서버 `portfolio_snapshot` 과 같은 모양. 계좌 기록을 남긴 뒤, 그
 *     날들을 그날 연결된 계좌들의 그날 기록(`totalValue` — 보유 종목 × 종가 + 현금,
 *     포트폴리오 화면 총액과 같은 식)을 더해 채운다. 총액이 0원인 날은 남기지 않는다. 연결 이력이 생기기 전 과거는
 *     채우지 않는다.
 */

/** 기기 저장 키 (`accountStorage` envelope — 앱은 `device_kv`). */
export const PORTFOLIO_LINKS_HISTORY_STORAGE_KEY = "portfolio-links-history-storage";
export const PORTFOLIO_SNAPSHOT_STORAGE_KEY = "portfolio-snapshot-storage";
/** 채우기를 마친 마지막 날 — 계좌 기록의 `ACCOUNT_SNAPSHOT_FILLED_STORAGE_KEY` 와 같다. */
export const PORTFOLIO_SNAPSHOT_FILLED_STORAGE_KEY = "portfolio-snapshot-filled-through";

/** 포트폴리오 id → 연결된 계좌 id (정렬). */
export type PortfolioLinks = Record<string, string[]>;

export interface PortfolioLinksEntry {
  date: string;
  portfolios: PortfolioLinks | null;
}

export type PortfolioValueSnapshot = PortfolioSnapshotPayload;

/** 지금 store 의 연결. 없는 계좌는 빼고, 연결된 계좌가 없는 포트폴리오는 넣지 않는다. 순서는 고정. */
export function projectPortfolioLinks(
  portfolios: ReadonlyArray<Pick<PortfolioItem, "id" | "accountIds">>,
  accountIds: readonly string[]
): PortfolioLinks {
  const existing = new Set(accountIds);
  const result: PortfolioLinks = {};
  for (const portfolio of [...portfolios].sort((a, b) => compare(a.id, b.id))) {
    const linked = portfolio.accountIds.filter((id) => existing.has(id)).sort(compare);
    if (linked.length > 0) result[portfolio.id] = linked;
  }
  return result;
}

/**
 * 연결 이력에 `date` 의 연결을 더한 새 이력. 마지막 항목과 같으면 null (저장할 것 없음). 같은 날이면 그 날 항목을
 * 바꾼다. 이력이 없을 때의 기록 중단은 남기지 않는다 (`appendHoldingsEntry` 와 같다).
 */
export function appendLinksEntry(
  entries: readonly PortfolioLinksEntry[],
  portfolios: PortfolioLinks | null,
  date: string
): PortfolioLinksEntry[] | null {
  const last = entries.at(-1);
  if (!last) return portfolios === null ? null : [{ date, portfolios }];
  if (JSON.stringify(last.portfolios) === JSON.stringify(portfolios)) return null;
  // 기기 시계가 뒤로 갔으면 마지막 날짜에 덮는다 — 이력은 날짜순이어야 한다.
  if (last.date >= date) return [...entries.slice(0, -1), { date: last.date, portfolios }];
  return [...entries, { date, portfolios }];
}

/**
 * 범위의 날마다 그 날 적용되는 연결로 포트폴리오별 총액을 만든다 — 연결된 계좌들의 그 날 기록을 더한다. 기록 중단
 * 기간·총액 0원인 날은 건너뛴다.
 */
export function computeMissingPortfolioSnapshots(
  entries: readonly PortfolioLinksEntry[],
  range: DateRange,
  accountSnapshots: readonly AccountValueSnapshot[]
): PortfolioValueSnapshot[] {
  const accountTotals = new Map<string, number>();
  for (const s of accountSnapshots) {
    if (s.date >= range.from && s.date <= range.to) {
      accountTotals.set(`${s.accountId}|${s.date}`, s.totalValue);
    }
  }

  const snapshots: PortfolioValueSnapshot[] = [];
  let index = -1;
  for (let day = range.from; day <= range.to; day = addDays(day, 1)) {
    while (index + 1 < entries.length && entries[index + 1]!.date <= day) index += 1;
    const portfolios = index >= 0 ? entries[index]!.portfolios : null;
    if (portfolios === null) continue;

    for (const [portfolioId, accountIds] of Object.entries(portfolios)) {
      const totalValue = accountIds.reduce(
        (sum, accountId) => sum + (accountTotals.get(`${accountId}|${day}`) ?? 0),
        0
      );
      if (totalValue !== 0) snapshots.push({ portfolioId, date: day, totalValue });
    }
  }
  return snapshots.sort(bySnapshotOrder);
}

/** 두 기록의 합집합. 같은 포트폴리오·날짜는 `preferred` 를 남긴다. 날짜·포트폴리오순. */
export function mergePortfolioSnapshots(
  preferred: readonly PortfolioValueSnapshot[],
  other: readonly PortfolioValueSnapshot[]
): PortfolioValueSnapshot[] {
  const merged = new Map<string, PortfolioValueSnapshot>();
  for (const s of other) merged.set(`${s.portfolioId}|${s.date}`, s);
  for (const s of preferred) merged.set(`${s.portfolioId}|${s.date}`, s);
  return [...merged.values()].sort(bySnapshotOrder);
}

function bySnapshotOrder(a: PortfolioValueSnapshot, b: PortfolioValueSnapshot): number {
  return compare(a.date, b.date) || compare(a.portfolioId, b.portfolioId);
}

function compare(a: string, b: string): number {
  if (a === b) return 0;
  return a < b ? -1 : 1;
}
