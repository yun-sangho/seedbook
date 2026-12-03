import { isDateString } from "./account-snapshot-record";

/**
 * 포트폴리오 총액 일별 기록(`portfolio_snapshot`) 한 행의 주고받는 모양 (금액은 원). 기기 기록
 * (local 모드, `features/portfolio/utils/portfolio-value-history.ts`)·기록 API (`/api/portfolio-snapshots`)가
 * 같은 모양과 검증을 쓴다. 클라이언트도 쓰므로 DB 를 import 하지 않는다.
 */
export interface PortfolioSnapshotPayload {
  portfolioId: string;
  date: string;
  totalValue: number;
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** 모양이 맞는 기록만 남긴다. 배열이 아니면 null. */
export function parsePortfolioSnapshotPayloads(value: unknown): PortfolioSnapshotPayload[] | null {
  if (!Array.isArray(value)) return null;
  return value.flatMap((item): PortfolioSnapshotPayload[] => {
    const s = item as Partial<PortfolioSnapshotPayload> | null;
    if (
      typeof s !== "object" ||
      s === null ||
      typeof s.portfolioId !== "string" ||
      !UUID_RE.test(s.portfolioId) ||
      !isDateString(s.date) ||
      !Number.isSafeInteger(s.totalValue)
    ) {
      return [];
    }
    return [{ portfolioId: s.portfolioId, date: s.date, totalValue: s.totalValue as number }];
  });
}
