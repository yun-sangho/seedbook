import { useEffect, useState } from "react";
import { accountFetch } from "@mobile/lib/account-storage";
import { getStorageMode } from "@mobile/lib/storage-mode";
import { parseSnapshotPayloads } from "@seedbook/domain/v1/account-snapshot-record";
import type { AccountValueSnapshot, ValueRecord } from "./account-value-history";
import { readAccountSnapshots } from "./account-value-history-storage";

/**
 * 계좌들의 하루 평가 기록 (최근 날짜부터). cloud 모드는 서버 기록(`investment_account_snapshot`, 서버가 매일 23:59·
 * 금액을 바꾼 push 뒤 쓴다), local 모드는 기기 기록 (`account-value-history-storage`). 두 기록은 모드를 바꿀 때 합쳐진다.
 */
export async function readAccountValueRecords(
  mode: "local" | "cloud" = getStorageMode()
): Promise<AccountValueSnapshot[]> {
  if (mode === "local") return latestFirst(await readAccountSnapshots());
  const res = await accountFetch("/api/account-snapshots", { credentials: "include" });
  if (!res.ok) throw new Error(`account snapshots ${res.status}`);
  const body = (await res.json()) as { snapshots?: unknown };
  return latestFirst(parseSnapshotPayloads(body.snapshots) ?? []);
}

/** 최근 날짜부터. */
export function latestFirst<T extends Pick<ValueRecord, "date">>(snapshots: readonly T[]): T[] {
  return [...snapshots].sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));
}

/** 기록 목록 화면이 읽는 상태 (계좌·포트폴리오 "기록" 탭). */
export type ValueRecordsState<T extends ValueRecord = ValueRecord> =
  | { status: "loading" }
  | { status: "error" }
  | { status: "ready"; records: T[] };

export type AccountValueRecordsState = ValueRecordsState<AccountValueSnapshot>;

/**
 * 계좌 기록을 읽는다 (화면이 열릴 때 한 번). `accountId` 를 주면 그 계좌만 — 계좌 상세 "기록" 탭, 없으면 모든 계좌 —
 * 계좌 홈 "월별 내역".
 */
export function useAccountValueRecords(accountId?: string): AccountValueRecordsState {
  const [state, setState] = useState<AccountValueRecordsState>({ status: "loading" });
  useEffect(() => {
    let cancelled = false;
    setState({ status: "loading" });
    readAccountValueRecords()
      .then((all) => {
        if (cancelled) return;
        const records = accountId ? all.filter((s) => s.accountId === accountId) : all;
        setState({ status: "ready", records });
      })
      .catch(() => !cancelled && setState({ status: "error" }));
    return () => {
      cancelled = true;
    };
  }, [accountId]);
  return state;
}
