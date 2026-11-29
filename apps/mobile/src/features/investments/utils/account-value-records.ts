"use client";

import { useEffect, useState } from "react";
import { accountFetch } from "@mobile/lib/account-storage";
import { getStorageMode } from "@mobile/lib/storage-mode";
import { parseSnapshotPayloads } from "@seedbook/domain/v1/account-snapshot-record";
import type { AccountValueSnapshot } from "./account-value-history";
import { readAccountSnapshots } from "./account-value-history-storage";

/**
 * 계좌들의 하루 평가 기록 (최근 날짜부터). cloud 모드는 서버 기록(`investment_account_snapshot`, stock-crawler 가
 * 평일 종가로 쓴다), local 모드는 기기 기록 (`account-value-history-storage`). 두 기록은 모드를 바꿀 때 합쳐진다.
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
export function latestFirst(snapshots: AccountValueSnapshot[]): AccountValueSnapshot[] {
  return [...snapshots].sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));
}

export type AccountValueRecordsState =
  | { status: "loading" }
  | { status: "error" }
  | { status: "ready"; records: AccountValueSnapshot[] };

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
