import { useMemo } from "react";
import {
  shortDay,
  useAccountRecordRow,
  type ValueRecordRow,
} from "@mobile/app/accounts/[id]/_components/account-value-records";
import { EmptyLine } from "@mobile/components/mobile/detail-layout";
import { MonthSummary } from "@mobile/components/mobile/month-summary";
import {
  useMonthValueRecords,
  type ValueRecordOf,
  type ValueRecordSubject,
} from "@mobile/features/investments/utils/account-value-records";
import { useCopyVersion } from "@mobile/lib/live-copy";
import { List, ListItem } from "@mobile/seed-design/ui/list";
import { prepareMonthlyInvestmentSummary } from "@mobile/utils/monthly-summary-utils";
import { numberToKorean } from "@mobile/utils/number-format";
import { m } from "@seedbook/domain/copy";
import { kstDateString } from "@seedbook/domain/kst";

/** `YYYY-MM-DD` → "12월 4일 (금)" (그달 화면이라 연도는 앱바 제목에 있다). */
export function dayLabel(date: string): string {
  return new Date(`${date}T12:00:00+09:00`).toLocaleDateString("ko-KR", {
    timeZone: "Asia/Seoul",
    month: "long",
    day: "numeric",
    weekday: "short",
  });
}

/** 줄의 시각 (KST) — "12월 3일 오후 2:14". */
function formatTime(occurredAt: string): string {
  return new Date(occurredAt).toLocaleString("ko-KR", {
    timeZone: "Asia/Seoul",
    month: "long",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

const kstMonthOf = (occurredAt: string) => kstDateString(new Date(occurredAt)).slice(0, 7);

/** 계좌의 그달 기록 화면 (`/accounts/:id/records/:month`, 계좌 "기록" 탭의 달을 누르면). */
export function AccountRecordsMonthMobile({ id, month }: { id: string; month: string }) {
  const toRow = useAccountRecordRow();
  return <ValueRecordsMonth subject={{ only: "accounts", id }} month={month} toRow={toRow} />;
}

/**
 * 그달 기록 — 맨 위에 그달 마지막 값과 이전 달 대비, 그 아래 그달의 모든 줄 (최근부터: 무엇이 바뀌었는지·언제·그 뒤 총액,
 * 하루 한 줄 자동 반영은 날짜와 금액만).
 * 계좌·포트폴리오의 그달 기록 화면이 같이 쓴다. 이전 달 대비는 그달 앞 마지막 줄로 계산한다 (월별 목록과 같은 값).
 */
export function ValueRecordsMonth<S extends ValueRecordSubject>({
  subject,
  month,
  toRow,
}: {
  subject: S;
  /** `YYYY-MM` (KST) — 주소에서 온 값은 화면(activity)이 먼저 확인한다. */
  month: string;
  /** 줄 하나를 목록 줄로 — 같은 함수를 넘긴다 (`useCallback`). */
  toRow: (record: ValueRecordOf<S>) => ValueRecordRow;
}) {
  useCopyVersion();
  const state = useMonthValueRecords(subject, month);
  const rows = useMemo(
    () => (state.status === "ready" ? state.records.map(toRow) : []),
    [state, toRow]
  );
  const summary = useMemo(
    () => prepareMonthlyInvestmentSummary(rows).find((row) => row.yearMonth === month) ?? null,
    [rows, month]
  );
  const inMonth = useMemo(
    () => rows.filter((row) => kstMonthOf(row.occurredAt) === month),
    [rows, month]
  );

  if (state.status === "loading") return null;
  if (state.status === "error") return <EmptyLine>{m.accounts_records_load_failed()}</EmptyLine>;
  if (!summary || inMonth.length === 0) return <EmptyLine>{m.accounts_records_empty()}</EmptyLine>;
  return (
    <>
      <MonthSummary
        value={summary.value}
        change={summary.change}
        changeRate={summary.changeRate}
        asOf={summary.beforeMonthEnd ? shortDay(summary.lastDate) : null}
      />
      <List>
        {inMonth.map((r) => (
          <ListItem
            key={r.id}
            title={r.title ?? dayLabel(kstDateString(new Date(r.occurredAt)))}
            detail={r.title === null ? undefined : formatTime(r.occurredAt)}
            suffix={
              <span className="t4-medium tabular-nums">
                {numberToKorean(r.totalValue) || m.common_zero_won()}
              </span>
            }
          />
        ))}
      </List>
    </>
  );
}
