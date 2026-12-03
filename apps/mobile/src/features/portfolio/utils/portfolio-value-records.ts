import { useEffect, useState } from "react";
import type { ValueRecord } from "@mobile/features/investments/utils/account-value-history";
import {
  latestFirst,
  type ValueRecordsState,
} from "@mobile/features/investments/utils/account-value-records";
import { getStorageMode } from "@mobile/lib/storage-mode";
import type { PortfolioValueSnapshot } from "./portfolio-value-history";
import {
  fetchServerPortfolioSnapshots,
  readPortfolioSnapshots,
} from "./portfolio-value-history-storage";

/**
 * 포트폴리오들의 하루 총액 기록 (최근 날짜부터). cloud 모드는 서버 기록(`portfolio_snapshot`, 서버가 매일 23:59·금액을 바꾼 push 뒤 쓴다),
 * local 모드는 기기 기록 (`portfolio-value-history-storage`). 두 기록은 모드를 바꿀 때 합쳐진다.
 */
export async function readPortfolioValueRecords(
  mode: "local" | "cloud" = getStorageMode()
): Promise<PortfolioValueSnapshot[]> {
  const records =
    mode === "local" ? await readPortfolioSnapshots() : await fetchServerPortfolioSnapshots();
  return latestFirst(records);
}

/** 기록 목록이 읽는 모양 — `accountId` 자리에 포트폴리오 id. */
export function toValueRecord(s: PortfolioValueSnapshot): ValueRecord {
  return { accountId: s.portfolioId, date: s.date, totalValue: s.totalValue };
}

/** 포트폴리오 하나의 기록을 읽는다 (화면이 열릴 때 한 번) — 포트폴리오 상세 "기록" 탭. */
export function usePortfolioValueRecords(portfolioId: string): ValueRecordsState {
  const [state, setState] = useState<ValueRecordsState>({ status: "loading" });
  useEffect(() => {
    let cancelled = false;
    setState({ status: "loading" });
    readPortfolioValueRecords()
      .then((all) => {
        if (cancelled) return;
        const records = all.filter((s) => s.portfolioId === portfolioId).map(toValueRecord);
        setState({ status: "ready", records });
      })
      .catch(() => !cancelled && setState({ status: "error" }));
    return () => {
      cancelled = true;
    };
  }, [portfolioId]);
  return state;
}
