import { useCallback } from "react";
import {
  type ValueRecordRow,
  ValueRecordsList,
} from "@mobile/app/accounts/[id]/_components/account-value-records";
import { portfolioRecordTitle } from "@mobile/features/investments/utils/value-record-text";
import { useCopyVersion } from "@mobile/lib/live-copy";
import { m } from "@seedbook/domain/copy";
import type { PortfolioValueRecord } from "@seedbook/domain/v1/value-record";
import { useFlow } from "@stackflow/react";

/** 포트폴리오 기록 줄을 목록 줄로 — 문구가 바뀌면 새 함수. */
export function usePortfolioRecordRow(): (r: PortfolioValueRecord) => ValueRecordRow {
  const copyVersion = useCopyVersion();
  // biome-ignore lint/correctness/useExhaustiveDependencies: copyVersion — 문구가 바뀌면 줄 제목을 다시 만든다.
  return useCallback(
    (r: PortfolioValueRecord): ValueRecordRow => ({
      id: r.id,
      subjectId: r.portfolioId,
      occurredAt: r.occurredAt,
      totalValue: r.totalValue,
      title: portfolioRecordTitle(r.detail),
    }),
    [copyVersion]
  );
}

/**
 * 포트폴리오 상세 "기록" 탭 — 포트폴리오 기록을 월별로 (`ValueRecordsList`), 달을 누르면 그달 기록 화면
 * (`/portfolios/:id/records/:month`). 줄은 계좌 연결·해제, 리밸런싱 완료, 기준 변경과 하루 한 줄 자동 반영(연결된 계좌
 * 총액의 합)이다 — 계좌 안의 종목·현금 변경은 계좌 기록에만. 안내 문구는 계좌 "기록" 탭과 같다.
 */
export function PortfolioRecordsTab({ portfolioId }: { portfolioId: string }) {
  useCopyVersion();
  const toRow = usePortfolioRecordRow();
  const { push } = useFlow();
  return (
    <ValueRecordsList
      subject={{ only: "portfolios", id: portfolioId }}
      toRow={toRow}
      onOpenMonth={(month) => push("PortfolioRecordsMonth", { id: portfolioId, month })}
      empty={m.portfolios_records_empty()}
    />
  );
}
