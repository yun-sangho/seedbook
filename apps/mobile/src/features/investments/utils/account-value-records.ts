import { useCallback, useEffect, useRef, useState } from "react";
import { getStorageMode } from "@mobile/lib/storage-mode";
import {
  type AccountValueRecord,
  compareRecordsLatestFirst,
  type PortfolioValueRecord,
  type TotalValueRecord,
  VALUE_RECORDS_PAGE_SIZE,
  type ValueRecordCursor,
  type ValueRecordsRange,
} from "@seedbook/domain/v1/value-record";
import {
  fetchServerAccountValueRecords,
  fetchServerPortfolioValueRecords,
  fetchServerTotalValueRecords,
  readLocalTotalValueRecords,
  readLocalValueRecords,
  type ValueRecordsSlice,
} from "./value-records-storage";

/**
 * 계좌·포트폴리오·총액 기록 (`@seedbook/domain/v1/value-record`). cloud 모드는 서버 기록(서버가 매일 23:59·행동마다 쓴다)을
 * 화면에 필요한 만큼만 받는다 — 월별은 대상·달마다 마지막 줄, "전체" 는 최근부터 한 쪽씩. local 모드는 기기 기록
 * (`value-records-storage.ts`)을 읽어 같은 모양으로 고른다. 두 기록은 모드를 바꿀 때 합쳐진다.
 */

/** 어떤 기록을 — 계좌 기록(`id` 가 null 이면 모든 계좌) 또는 포트폴리오 하나의 기록. */
export type ValueRecordSubject =
  | { only: "accounts"; id: string | null }
  | { only: "portfolios"; id: string };

/** 대상의 줄 모양. */
export type ValueRecordOf<S extends ValueRecordSubject> = S["only"] extends "accounts"
  ? AccountValueRecord
  : PortfolioValueRecord;

/** 최근부터 (같은 시각이면 나중에 만든 줄이 앞). */
export function latestFirst<T extends { occurredAt: string; id: string }>(
  records: readonly T[]
): T[] {
  return [...records].sort(compareRecordsLatestFirst);
}

/**
 * 기록 일부를 읽는다. 월별은 그 계산(`prepareMonthlyInvestmentSummary`)에 필요한 줄 — cloud 는 서버가 대상·달마다 마지막
 * 줄만 주고, local 은 기기 기록 전부 (계산이 같은 줄을 고른다). 쪽은 최근부터 `limit` 줄, `before` 뒤부터.
 */
export async function readValueRecordSlice<S extends ValueRecordSubject>(
  subject: S,
  slice: ValueRecordsRange,
  mode: "local" | "cloud" = getStorageMode()
): Promise<ValueRecordsSlice<ValueRecordOf<S>>> {
  if (mode === "cloud") {
    const request = { ...slice, subjectId: subject.id };
    return (
      subject.only === "accounts"
        ? fetchServerAccountValueRecords(request)
        : fetchServerPortfolioValueRecords(request)
    ) as Promise<ValueRecordsSlice<ValueRecordOf<S>>>;
  }
  const stored = await readLocalValueRecords();
  const all: Array<AccountValueRecord | PortfolioValueRecord> =
    subject.only === "accounts"
      ? stored.accounts.filter((r) => subject.id === null || r.accountId === subject.id)
      : stored.portfolios.filter((r) => r.portfolioId === subject.id);
  const records = all as ValueRecordOf<S>[];
  if (slice.view === "monthly") return { records, hasMore: false };
  const { before } = slice;
  const older = latestFirst(records).filter(
    (r) => before === null || compareRecordsLatestFirst(r, before) > 0
  );
  return { records: older.slice(0, slice.limit), hasMore: older.length > slice.limit };
}

/** 기록 목록 화면이 읽는 상태 (계좌·포트폴리오 "기록" 탭, 계좌 홈 "월별 내역"). 최근부터. */
export type ValueRecordsState<T> =
  | { status: "loading" }
  | { status: "error" }
  | { status: "ready"; records: T[] };

const subjectKey = (subject: ValueRecordSubject) => `${subject.only}:${subject.id ?? ""}`;

/** 월별 묶음에 필요한 기록 (화면이 열릴 때 한 번). 최근부터. */
export function useMonthlyValueRecords<S extends ValueRecordSubject>(
  subject: S
): ValueRecordsState<ValueRecordOf<S>> {
  const [state, setState] = useState<ValueRecordsState<ValueRecordOf<S>>>({ status: "loading" });
  const key = subjectKey(subject);
  // biome-ignore lint/correctness/useExhaustiveDependencies: `subject` 는 `key` 로 정해진다 (매 렌더 새 객체).
  useEffect(() => {
    let cancelled = false;
    setState({ status: "loading" });
    readValueRecordSlice(subject, { subjectId: subject.id, view: "monthly" })
      .then(
        ({ records }) => !cancelled && setState({ status: "ready", records: latestFirst(records) })
      )
      .catch(() => !cancelled && setState({ status: "error" }));
    return () => {
      cancelled = true;
    };
  }, [key]);
  return state;
}

/** "전체" 보기에서 받은 것 — 줄(최근부터)과 다음 쪽. `more` 는 다음 쪽을 받는 중·실패. */
export type PageState<T> =
  | { status: "loading" }
  | { status: "error" }
  | { status: "ready"; records: T[]; hasMore: boolean; more: "idle" | "loading" | "error" };

export type PagedValueRecordsState<T> = PageState<T> & {
  /** 다음 쪽을 받는다 (첫 쪽이 실패했으면 첫 쪽부터 다시). 받는 중이거나 더 없으면 아무것도 하지 않는다. */
  loadMore: () => void;
};

/**
 * "전체" 보기의 기록을 최근부터 한 쪽(`VALUE_RECORDS_PAGE_SIZE`)씩 — `enabled` 가 처음 true 가 될 때 첫 쪽을 받고,
 * 목록 끝에서 `loadMore` 로 다음 쪽을 더한다. 대상이 바뀌면 처음부터 (앞 대상의 응답은 버린다).
 */
export function usePagedValueRecords<S extends ValueRecordSubject>(
  subject: S,
  enabled: boolean
): PagedValueRecordsState<ValueRecordOf<S>> {
  const [state, setState] = useState<PageState<ValueRecordOf<S>>>({ status: "loading" });
  const key = subjectKey(subject);
  // 지금 대상의 받기 — 대상이 바뀌면 새 객체라 앞 대상의 응답을 알아본다.
  const run = useRef({ key: "", busy: false });
  const latest = useRef({ subject, state });
  latest.current = { subject, state };

  const load = useCallback((before: ValueRecordCursor | null) => {
    const current = run.current;
    if (current.busy) return;
    current.busy = true;
    const { subject: target } = latest.current;
    if (before !== null) setState((s) => (s.status === "ready" ? { ...s, more: "loading" } : s));
    readValueRecordSlice(target, {
      subjectId: target.id,
      view: "page",
      before,
      limit: VALUE_RECORDS_PAGE_SIZE,
    })
      .then(({ records, hasMore }) => {
        if (run.current !== current) return;
        setState((s) => ({
          status: "ready",
          records: before !== null && s.status === "ready" ? [...s.records, ...records] : records,
          hasMore,
          more: "idle",
        }));
      })
      .catch(() => {
        if (run.current !== current) return;
        setState((s) =>
          before !== null && s.status === "ready" ? { ...s, more: "error" } : { status: "error" }
        );
      })
      .finally(() => {
        current.busy = false;
      });
  }, []);

  useEffect(() => {
    if (!enabled || run.current.key === key) return;
    run.current = { key, busy: false };
    setState({ status: "loading" });
    load(null);
  }, [enabled, key, load]);

  const loadMore = useCallback(() => {
    const { state: current } = latest.current;
    if (current.status === "error") {
      load(null);
      return;
    }
    if (current.status !== "ready" || !current.hasMore || current.more === "loading") return;
    const last = current.records[current.records.length - 1];
    if (last) load({ occurredAt: last.occurredAt, id: last.id });
  }, [load]);

  return { ...state, loadMore };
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
