import { useMemo } from "react";
import { ValueRecordsList } from "@mobile/app/accounts/[id]/_components/account-value-records";
import { EmptyLine } from "@mobile/components/mobile/detail-layout";
import {
  type AccountValueRecordsState,
  useAccountValueRecords,
} from "@mobile/features/investments/utils/account-value-records";
import { sumPortfolioValueRecords } from "@mobile/features/portfolio/utils/portfolio-value-records";
import { useCopyVersion } from "@mobile/lib/live-copy";
import { m } from "@seedbook/domain/copy";

/**
 * 포트폴리오 상세 "기록" 탭 — 지금 연결된 계좌들의 계좌 총액 일별 기록을 날짜별로 더해 월별·일별로
 * (`sumPortfolioValueRecords`). 기록을 읽는 길은 계좌 "기록" 탭과 같다 (local 기기 · cloud 서버).
 */
export function PortfolioRecordsTab({
  portfolioId,
  linkedAccountIds,
}: {
  portfolioId: string;
  linkedAccountIds: readonly string[];
}) {
  useCopyVersion();
  if (linkedAccountIds.length === 0) {
    return <EmptyLine>{m.portfolios_records_no_accounts()}</EmptyLine>;
  }
  return <LinkedRecords portfolioId={portfolioId} linkedAccountIds={linkedAccountIds} />;
}

function LinkedRecords({
  portfolioId,
  linkedAccountIds,
}: {
  portfolioId: string;
  linkedAccountIds: readonly string[];
}) {
  const all = useAccountValueRecords();
  const state = useMemo<AccountValueRecordsState>(
    () =>
      all.status === "ready"
        ? {
            status: "ready",
            records: sumPortfolioValueRecords(portfolioId, all.records, linkedAccountIds),
          }
        : all,
    [all, portfolioId, linkedAccountIds]
  );
  return <ValueRecordsList state={state} note={m.portfolios_records_note()} />;
}
