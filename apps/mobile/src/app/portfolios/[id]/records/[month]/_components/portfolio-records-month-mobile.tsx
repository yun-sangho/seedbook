import { ValueRecordsMonth } from "@mobile/app/accounts/[id]/records/[month]/_components/value-records-month";
import { usePortfolioRecordRow } from "@mobile/app/portfolios/[id]/_components/portfolio-records-tab";

/** 포트폴리오의 그달 기록 화면 (`/portfolios/:id/records/:month`, 포트폴리오 "기록" 탭의 달을 누르면). */
export function PortfolioRecordsMonthMobile({ id, month }: { id: string; month: string }) {
  const toRow = usePortfolioRecordRow();
  return <ValueRecordsMonth subject={{ only: "portfolios", id }} month={month} toRow={toRow} />;
}
