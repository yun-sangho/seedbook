import { useMemo } from "react";
import {
  ValueRecordsList,
  withRows,
} from "@mobile/app/accounts/[id]/_components/account-value-records";
import { usePortfolioValueRecords } from "@mobile/features/investments/utils/account-value-records";
import { portfolioRecordTitle } from "@mobile/features/investments/utils/value-record-text";
import { useCopyVersion } from "@mobile/lib/live-copy";
import { getStorageMode } from "@mobile/lib/storage-mode";
import { m } from "@seedbook/domain/copy";

/**
 * 포트폴리오 상세 "기록" 탭 — 포트폴리오 기록을 월별·전체로 (`usePortfolioValueRecords`). 줄은 계좌 연결·해제,
 * 리밸런싱 완료, 기준 변경과 하루 한 줄 자동 반영(연결된 계좌 총액의 합)이다 — 계좌 안의 종목·현금 변경은 계좌 기록에만.
 * 안내 문구는 계좌 "기록" 탭과 같다.
 */
export function PortfolioRecordsTab({ portfolioId }: { portfolioId: string }) {
  const copyVersion = useCopyVersion();
  const state = usePortfolioValueRecords(portfolioId);
  // biome-ignore lint/correctness/useExhaustiveDependencies: copyVersion — 문구가 바뀌면 줄 제목을 다시 만든다.
  const rows = useMemo(
    () =>
      state.status === "ready"
        ? state.records.map((r) => ({
            id: r.id,
            subjectId: r.portfolioId,
            occurredAt: r.occurredAt,
            totalValue: r.totalValue,
            title: portfolioRecordTitle(r.detail),
          }))
        : [],
    [state, copyVersion]
  );
  const note =
    getStorageMode() === "local" ? m.accounts_records_note_local() : m.accounts_records_note();
  return (
    <ValueRecordsList
      state={withRows(state, rows)}
      note={note}
      empty={m.portfolios_records_empty()}
    />
  );
}
