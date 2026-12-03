import { ValueRecordsList } from "@mobile/app/accounts/[id]/_components/account-value-records";
import { usePortfolioValueRecords } from "@mobile/features/portfolio/utils/portfolio-value-records";
import { useCopyVersion } from "@mobile/lib/live-copy";
import { getStorageMode } from "@mobile/lib/storage-mode";
import { m } from "@seedbook/domain/copy";

/**
 * 포트폴리오 상세 "기록" 탭 — 날마다 저장한 포트폴리오 총액 기록을 월별·일별로 (`usePortfolioValueRecords`).
 * cloud 는 서버가 평일 장 마감 뒤, local 은 기기가 앱을 열 때 빠진 날을 채운다 — 안내 문구가 저장 방식을 따른다
 * (계좌 "기록" 탭과 같다). 저장 기록이 없으면 빈 화면이다 — 과거를 계좌 기록 합으로 채우지 않는다.
 */
export function PortfolioRecordsTab({ portfolioId }: { portfolioId: string }) {
  useCopyVersion();
  const state = usePortfolioValueRecords(portfolioId);
  const note =
    getStorageMode() === "local" ? m.accounts_records_note_local() : m.accounts_records_note();
  return <ValueRecordsList state={state} note={note} empty={m.portfolios_records_empty()} />;
}
