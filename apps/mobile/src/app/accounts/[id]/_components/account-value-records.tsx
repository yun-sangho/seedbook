import { useCallback, useMemo } from "react";
import { IconChevronRightLine } from "@karrotmarket/react-monochrome-icon";
import { EmptyLine, TabToolbar } from "@mobile/components/mobile/detail-layout";
import { profitToneClass } from "@mobile/components/mobile/profit-tone";
import {
  useMonthlyValueRecords,
  type ValueRecordOf,
  type ValueRecordSubject,
} from "@mobile/features/investments/utils/account-value-records";
import { accountRecordTitle } from "@mobile/features/investments/utils/value-record-text";
import { useCopyVersion } from "@mobile/lib/live-copy";
import { List, ListButtonItem } from "@mobile/seed-design/ui/list";
import { prepareMonthlyInvestmentSummary } from "@mobile/utils/monthly-summary-utils";
import { formatReturnRate, numberToKorean } from "@mobile/utils/number-format";
import { formatProfitKorean } from "@mobile/utils/profit-color";
import { Icon } from "@seed-design/react";
import { m } from "@seedbook/domain/copy";
import type { AccountValueRecord } from "@seedbook/domain/v1/value-record";
import { useFlow } from "@stackflow/react";

/** 기록 목록 한 줄 — 계좌·포트폴리오 기록을 같은 모양으로 (`subjectId` 는 계좌 또는 포트폴리오 id). */
export interface ValueRecordRow {
  id: string;
  subjectId: string;
  occurredAt: string;
  totalValue: number;
  /** 무엇이 바뀌었는지 (줄에 남은 그때 이름으로). 하루 한 줄 자동 반영은 null. */
  title: string | null;
}

/** `YYYY-MM-DD` → `M/D` (월별 행의 "11/20 기준"). */
export function shortDay(date: string): string {
  const [, mo, d] = date.split("-").map(Number);
  return `${mo}/${d}`;
}

/** 계좌 기록 줄을 목록 줄로 — 문구가 바뀌면 새 함수. */
export function useAccountRecordRow(): (r: AccountValueRecord) => ValueRecordRow {
  const copyVersion = useCopyVersion();
  // biome-ignore lint/correctness/useExhaustiveDependencies: copyVersion — 문구가 바뀌면 줄 제목을 다시 만든다.
  return useCallback(
    (r: AccountValueRecord): ValueRecordRow => ({
      id: r.id,
      subjectId: r.accountId,
      occurredAt: r.occurredAt,
      totalValue: r.totalValue,
      title: accountRecordTitle(r.detail),
    }),
    [copyVersion]
  );
}

/**
 * 계좌 상세 "기록" 탭 — 계좌의 기록을 월별로. 달을 누르면 그달 기록 화면(`/accounts/:id/records/:month`). 기록은 사용자
 * 행동마다 한 줄, 그리고 하루 한 줄 자동 반영이다 (cloud 는 서버가 매일 밤, local 은 앱을 연 날). 손으로 더하거나 지우지 않는다.
 */
export function AccountValueRecords({ accountId }: { accountId: string }) {
  const toRow = useAccountRecordRow();
  const { push } = useFlow();
  return (
    <ValueRecordsList
      subject={{ only: "accounts", id: accountId }}
      toRow={toRow}
      onOpenMonth={(month) => push("AccountRecordsMonth", { id: accountId, month })}
    />
  );
}

/**
 * 기록 목록 — 월별 (최근 달부터). 계좌 상세와 포트폴리오 상세 "기록" 탭이 같이 쓴다. 열 때 그 계산에 필요한 줄만 받고,
 * 달을 누르면 `onOpenMonth` (그달 기록 화면). `empty` 는 기록이 없을 때의 한 줄 (기본 "아직 기록이 없어요.").
 */
export function ValueRecordsList<S extends ValueRecordSubject>({
  subject,
  toRow,
  onOpenMonth,
  empty,
}: {
  subject: S;
  /** 줄 하나를 목록 줄로 — 같은 함수를 넘긴다 (`useCallback`). */
  toRow: (record: ValueRecordOf<S>) => ValueRecordRow;
  onOpenMonth: (month: string) => void;
  empty?: string;
}) {
  useCopyVersion();
  const state = useMonthlyValueRecords(subject);
  const rows = useMemo(
    () => (state.status === "ready" ? state.records.map(toRow) : []),
    [state, toRow]
  );

  if (state.status === "loading") return null;
  if (state.status === "error") return <EmptyLine>{m.accounts_records_load_failed()}</EmptyLine>;
  if (rows.length === 0) return <EmptyLine>{empty ?? m.accounts_records_empty()}</EmptyLine>;
  return (
    <>
      <TabToolbar meta={m.accounts_records_note_monthly()} />
      <MonthlyRecords records={rows} onOpenMonth={onOpenMonth} />
    </>
  );
}

/** 월별 — 그달 마지막 줄의 값과 직전 달 대비. 달 말 전 줄이면 그 날짜를 붙인다. 누르면 그달 기록. */
function MonthlyRecords({
  records,
  onOpenMonth,
}: {
  records: ValueRecordRow[];
  onOpenMonth: (month: string) => void;
}) {
  const months = useMemo(() => prepareMonthlyInvestmentSummary(records), [records]);
  return (
    <List>
      {months.map((row) => (
        <ListButtonItem
          key={row.yearMonth}
          onClick={() => onOpenMonth(row.yearMonth)}
          title={row.displayMonth}
          detail={
            row.beforeMonthEnd
              ? m.accounts_records_month_as_of({ date: shortDay(row.lastDate) })
              : undefined
          }
          suffix={
            <span className="flex items-center gap-x2">
              <span className="block text-right">
                <span className="t4-medium text-fg-neutral block tabular-nums">
                  {numberToKorean(row.value) || m.common_zero_won()}
                </span>
                {row.change !== null && row.changeRate !== null && (
                  <span className={`t2-regular block tabular-nums ${profitToneClass(row.change)}`}>
                    {formatProfitKorean(row.change)} ({formatReturnRate(row.changeRate)})
                  </span>
                )}
              </span>
              <Icon svg={<IconChevronRightLine />} size="x4" color="fg.neutralSubtle" />
            </span>
          }
        />
      ))}
    </List>
  );
}
