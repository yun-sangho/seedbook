import { useMemo } from "react";
import { shortDay } from "@mobile/app/accounts/[id]/_components/account-value-records";
import { TotalRows } from "@mobile/app/accounts/total/_components/total-value-mobile";
import { EmptyLine } from "@mobile/components/mobile/detail-layout";
import { MonthSummary } from "@mobile/components/mobile/month-summary";
import { useTotalValueRecords } from "@mobile/features/investments/utils/account-value-records";
import {
  dailyTotalRows,
  monthlyTotalRows,
} from "@mobile/features/investments/utils/total-value-rows";
import { useCopyVersion } from "@mobile/lib/live-copy";
import { lastDayOfMonth } from "@mobile/utils/monthly-summary-utils";
import { m } from "@seedbook/domain/copy";

/** `YYYY-MM-DD` → "12월 4일 (금)" (그달 화면이라 연도는 앱바 제목에 있다). */
function dayLabel(date: string): string {
  return new Date(`${date}T12:00:00+09:00`).toLocaleDateString("ko-KR", {
    timeZone: "Asia/Seoul",
    month: "long",
    day: "numeric",
    weekday: "short",
  });
}

/**
 * 그달 총액 화면 (`/accounts/total/:month`, 총 평가금액 화면의 달을 누르면): 맨 위에 그달 마지막 날 총액과 이전 달 대비
 * (월별 목록과 같은 값), 그 아래 날짜별 총액과 전날(바로 이전 기록 날) 대비. 그달 앞 마지막 날 줄로 첫날의 변화를 계산한다.
 */
export function TotalValueMonthMobile({ month }: { month: string }) {
  useCopyVersion();
  const state = useTotalValueRecords({ view: "month", month });
  const records = useMemo(() => (state.status === "ready" ? state.records : []), [state]);
  const summary = useMemo(
    () => monthlyTotalRows(records).find((row) => row.key === month) ?? null,
    [records, month]
  );
  const days = useMemo(
    () => dailyTotalRows(records).filter((row) => row.key.startsWith(`${month}-`)),
    [records, month]
  );

  if (state.status === "loading") return null;
  if (state.status === "error") return <EmptyLine>{m.accounts_records_load_failed()}</EmptyLine>;
  if (!summary) return <EmptyLine>{m.accounts_total_empty()}</EmptyLine>;
  return (
    <div className="pb-x4">
      <MonthSummary
        value={summary.value}
        change={summary.change}
        changeRate={summary.changeRate}
        asOf={summary.date < lastDayOfMonth(month) ? shortDay(summary.date) : null}
      />
      <TotalRows rows={days} label={dayLabel} />
    </div>
  );
}
