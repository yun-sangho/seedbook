import { useEffect, useState } from "react";
import { getStorageMode } from "@mobile/lib/storage-mode";
import { kstDateString } from "@seedbook/domain/kst";
import {
  type AccountValueRecord,
  compareRecords,
  compareRecordsLatestFirst,
  type PortfolioValueRecord,
  type TotalValueRecord,
} from "@seedbook/domain/v1/value-record";
import {
  fetchServerAccountValueRecords,
  fetchServerPortfolioValueRecords,
  fetchServerTotalValueRecords,
  readLocalTotalValueRecords,
  readLocalValueRecords,
  type TotalValueRecordsRange,
} from "./value-records-storage";

/**
 * 계좌·포트폴리오·총액 기록 (`@seedbook/domain/v1/value-record`). cloud 모드는 서버 기록(서버가 매일 23:59·행동마다 쓴다)을
 * 화면에 필요한 만큼만 받는다 — 월별 목록은 대상·달마다 마지막 줄, 그달 기록 화면은 그달 줄과 그 앞 마지막 줄. local
 * 모드는 기기 기록(`value-records-storage.ts`)을 읽어 같은 모양으로 고른다. 두 기록은 모드를 바꿀 때 합쳐진다.
 */

/** 어떤 기록을 — 계좌 기록(`id` 가 null 이면 모든 계좌) 또는 포트폴리오 하나의 기록. */
export type ValueRecordSubject =
  | { only: "accounts"; id: string | null }
  | { only: "portfolios"; id: string };

/** 대상의 줄 모양. */
export type ValueRecordOf<S extends ValueRecordSubject> = S["only"] extends "accounts"
  ? AccountValueRecord
  : PortfolioValueRecord;

/** 받을 범위 — 월별(그 계산이 쓰는 줄) 또는 그달(`YYYY-MM`, KST). */
export type RecordsRange = { view: "monthly" } | { view: "month"; month: string };

/** 최근부터 (같은 시각이면 나중에 만든 줄이 앞). */
export function latestFirst<T extends { occurredAt: string; id: string }>(
  records: readonly T[]
): T[] {
  return [...records].sort(compareRecordsLatestFirst);
}

/**
 * 그달 줄과 대상마다 그달 앞 마지막 줄 (서버 `view=month` 와 같다). 앞 줄은 그달 첫 줄의 이전 대비·직전 달 대비를 계산하는
 * 데 쓴다. `records` 는 시간 순.
 */
export function monthWithPrevious<T>(
  records: readonly T[],
  month: string,
  monthOf: (record: T) => string,
  subjectOf: (record: T) => string
): T[] {
  const lastBefore = new Map<string, T>();
  const inMonth: T[] = [];
  for (const record of records) {
    const recordMonth = monthOf(record);
    if (recordMonth === month) inMonth.push(record);
    else if (recordMonth < month) lastBefore.set(subjectOf(record), record);
  }
  return [...lastBefore.values(), ...inMonth];
}

const kstMonthOf = (record: { occurredAt: string }) =>
  kstDateString(new Date(record.occurredAt)).slice(0, 7);

/**
 * 기록 일부를 읽는다 (시간 순). 월별은 그 계산(`prepareMonthlyInvestmentSummary`)에 필요한 줄 — cloud 는 서버가 대상·달마다
 * 마지막 줄만 주고, local 은 기기 기록 전부 (계산이 같은 줄을 고른다). 그달은 그달 줄과 대상마다 그 앞 마지막 줄.
 */
export async function readValueRecordSlice<S extends ValueRecordSubject>(
  subject: S,
  range: RecordsRange,
  mode: "local" | "cloud" = getStorageMode()
): Promise<ValueRecordOf<S>[]> {
  if (mode === "cloud") {
    const request = { ...range, subjectId: subject.id };
    return (
      subject.only === "accounts"
        ? fetchServerAccountValueRecords(request)
        : fetchServerPortfolioValueRecords(request)
    ) as Promise<ValueRecordOf<S>[]>;
  }
  const stored = await readLocalValueRecords();
  if (subject.only === "accounts") {
    const records = stored.accounts.filter(
      (r) => subject.id === null || r.accountId === subject.id
    );
    return (
      range.view === "monthly"
        ? records
        : monthWithPrevious(records, range.month, kstMonthOf, (r) => r.accountId).sort(
            compareRecords
          )
    ) as ValueRecordOf<S>[];
  }
  const records = stored.portfolios.filter((r) => r.portfolioId === subject.id);
  return (
    range.view === "monthly"
      ? records
      : monthWithPrevious(records, range.month, kstMonthOf, (r) => r.portfolioId).sort(
          compareRecords
        )
  ) as ValueRecordOf<S>[];
}

/** 기록 화면이 읽는 상태 (계좌·포트폴리오 "기록" 탭과 그달 기록, 계좌 홈 "월별 내역", 총 평가금액). */
export type ValueRecordsState<T> =
  | { status: "loading" }
  | { status: "error" }
  | { status: "ready"; records: T[] };

/** `key` 가 바뀔 때마다 한 번 읽는다 (앞 key 의 응답은 버린다). */
function useLoadedRecords<T>(key: string, load: () => Promise<T[]>): ValueRecordsState<T> {
  const [state, setState] = useState<ValueRecordsState<T>>({ status: "loading" });
  // biome-ignore lint/correctness/useExhaustiveDependencies: `load` 는 `key` 로 정해진다 (매 렌더 새 함수).
  useEffect(() => {
    let cancelled = false;
    setState({ status: "loading" });
    load()
      .then((records) => !cancelled && setState({ status: "ready", records }))
      .catch(() => !cancelled && setState({ status: "error" }));
    return () => {
      cancelled = true;
    };
  }, [key]);
  return state;
}

const subjectKey = (subject: ValueRecordSubject) => `${subject.only}:${subject.id ?? ""}`;

/** 월별 묶음에 필요한 기록 (화면이 열릴 때 한 번). 최근부터. */
export function useMonthlyValueRecords<S extends ValueRecordSubject>(
  subject: S
): ValueRecordsState<ValueRecordOf<S>> {
  return useLoadedRecords(`${subjectKey(subject)}:monthly`, async () =>
    latestFirst(await readValueRecordSlice(subject, { view: "monthly" }))
  );
}

/** 그달(`YYYY-MM`) 기록과 대상마다 그 앞 마지막 줄 (그달 기록 화면). 최근부터. */
export function useMonthValueRecords<S extends ValueRecordSubject>(
  subject: S,
  month: string
): ValueRecordsState<ValueRecordOf<S>> {
  return useLoadedRecords(`${subjectKey(subject)}:${month}`, async () =>
    latestFirst(await readValueRecordSlice(subject, { view: "month", month }))
  );
}

/**
 * 총액 기록 일부 (날짜 순) — cloud 는 서버의 총액 기록만, local 은 기기 기록. 월별은 그 계산(`monthlyTotalRows`)에 필요한
 * 줄(local 은 전부), 그달은 그달 줄과 그 앞 마지막 줄 하나.
 */
export async function readTotalValueRecords(
  range: TotalValueRecordsRange,
  mode: "local" | "cloud" = getStorageMode()
): Promise<TotalValueRecord[]> {
  if (mode === "cloud") return fetchServerTotalValueRecords(range);
  const records = await readLocalTotalValueRecords();
  if (range.view === "monthly") return records;
  return monthWithPrevious(
    records,
    range.month,
    (r) => r.date.slice(0, 7),
    () => ""
  );
}

/** 총액 기록 — 총 평가금액 화면(월별)·그달 총액 화면 (화면이 열릴 때 한 번). 날짜 순. */
export function useTotalValueRecords(
  range: TotalValueRecordsRange
): ValueRecordsState<TotalValueRecord> {
  const key = range.view === "month" ? range.month : range.view;
  return useLoadedRecords(`totals:${key}`, () => readTotalValueRecords(range));
}
