import { useEffect, useState } from "react";
import { getStorageMode } from "@mobile/lib/storage-mode";
import type {
  AccountValueRecord,
  PortfolioValueRecord,
  TotalValueRecord,
} from "@seedbook/domain/v1/value-record";
import {
  fetchServerTotalValueRecords,
  fetchServerValueRecords,
  type LocalValueRecords,
  readLocalTotalValueRecords,
  readLocalValueRecords,
} from "./value-records-storage";

/**
 * 계좌·포트폴리오·총액 기록 (`@seedbook/domain/v1/value-record`). cloud 모드는 서버 기록(서버가 매일 23:59·행동마다 쓴다),
 * local 모드는 기기 기록 (`value-records-storage.ts`). 두 기록은 모드를 바꿀 때 합쳐진다.
 */
export function readValueRecords(
  mode: "local" | "cloud" = getStorageMode()
): Promise<LocalValueRecords> {
  return mode === "local" ? readLocalValueRecords() : fetchServerValueRecords();
}

/** 최근부터 (같은 시각이면 나중에 만든 줄이 앞). */
export function latestFirst<T extends { occurredAt: string; id: string }>(
  records: readonly T[]
): T[] {
  return [...records].sort((a, b) =>
    a.occurredAt !== b.occurredAt ? (a.occurredAt < b.occurredAt ? 1 : -1) : a.id < b.id ? 1 : -1
  );
}

/** 기록 목록 화면이 읽는 상태 (계좌·포트폴리오 "기록" 탭, 계좌 홈 "월별 내역"). 최근부터. */
export type ValueRecordsState<T> =
  | { status: "loading" }
  | { status: "error" }
  | { status: "ready"; records: T[] };

export type AccountValueRecordsState = ValueRecordsState<AccountValueRecord>;
export type PortfolioValueRecordsState = ValueRecordsState<PortfolioValueRecord>;

/** 기록을 읽어 고른다 (화면이 열릴 때 한 번). */
function useValueRecords<T extends { occurredAt: string; id: string }>(
  pick: (records: LocalValueRecords) => T[],
  key: string
): ValueRecordsState<T> {
  const [state, setState] = useState<ValueRecordsState<T>>({ status: "loading" });
  // biome-ignore lint/correctness/useExhaustiveDependencies: `pick` 은 `key` 로 정해진다 (매 렌더 새 함수).
  useEffect(() => {
    let cancelled = false;
    setState({ status: "loading" });
    readValueRecords()
      .then((all) => !cancelled && setState({ status: "ready", records: latestFirst(pick(all)) }))
      .catch(() => !cancelled && setState({ status: "error" }));
    return () => {
      cancelled = true;
    };
  }, [key]);
  return state;
}

/** 계좌 기록. `accountId` 를 주면 그 계좌만 — 계좌 상세 "기록" 탭, 없으면 모든 계좌 — 계좌 홈 "월별 내역". */
export function useAccountValueRecords(accountId?: string): AccountValueRecordsState {
  return useValueRecords(
    ({ accounts }) => (accountId ? accounts.filter((r) => r.accountId === accountId) : accounts),
    accountId ?? ""
  );
}

/** 포트폴리오 하나의 기록 — 포트폴리오 상세 "기록" 탭. */
export function usePortfolioValueRecords(portfolioId: string): PortfolioValueRecordsState {
  return useValueRecords(
    ({ portfolios }) => portfolios.filter((r) => r.portfolioId === portfolioId),
    portfolioId
  );
}

/** 총액 기록 (날짜 순) — cloud 는 서버의 총액 기록만, local 은 기기 기록. */
export function readTotalValueRecords(
  mode: "local" | "cloud" = getStorageMode()
): Promise<TotalValueRecord[]> {
  return mode === "local" ? readLocalTotalValueRecords() : fetchServerTotalValueRecords();
}

/** 총액 기록 — 총 평가금액 화면 (화면이 열릴 때 한 번). 날짜 순. */
export function useTotalValueRecords(): ValueRecordsState<TotalValueRecord> {
  const [state, setState] = useState<ValueRecordsState<TotalValueRecord>>({ status: "loading" });
  useEffect(() => {
    let cancelled = false;
    readTotalValueRecords()
      .then((records) => !cancelled && setState({ status: "ready", records }))
      .catch(() => !cancelled && setState({ status: "error" }));
    return () => {
      cancelled = true;
    };
  }, []);
  return state;
}
