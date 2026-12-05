import { useCallback, useMemo, useState } from "react";
import { IconChevronDownSmallLine } from "@karrotmarket/react-monochrome-icon";
import {
  type SortOptionList,
  SortSheet,
  sortOptionLabel,
} from "@mobile/app/accounts/_components/investment-sheets";
import { EmptyLine, TabToolbar } from "@mobile/components/mobile/detail-layout";
import { profitToneClass } from "@mobile/components/mobile/profit-tone";
import {
  type PagedValueRecordsState,
  useMonthlyValueRecords,
  usePagedValueRecords,
  type ValueRecordOf,
  type ValueRecordSubject,
  type ValueRecordsState,
} from "@mobile/features/investments/utils/account-value-records";
import { accountRecordTitle } from "@mobile/features/investments/utils/value-record-text";
import { useCopyVersion } from "@mobile/lib/live-copy";
import { useWhenVisible } from "@mobile/lib/use-when-visible";
import { ActionButton } from "@mobile/seed-design/ui/action-button";
import { List, ListItem } from "@mobile/seed-design/ui/list";
import { ProgressCircle } from "@mobile/seed-design/ui/progress-circle";
import { prepareMonthlyInvestmentSummary } from "@mobile/utils/monthly-summary-utils";
import { formatReturnRate, numberToKorean } from "@mobile/utils/number-format";
import { formatProfitKorean } from "@mobile/utils/profit-color";
import { Icon } from "@seed-design/react";
import { m } from "@seedbook/domain/copy";
import { kstDateString } from "@seedbook/domain/kst";
import type { AccountValueRecord } from "@seedbook/domain/v1/value-record";

type RecordsView = "monthly" | "all";

/** 기록 목록 한 줄 — 계좌·포트폴리오 기록을 같은 모양으로 (`subjectId` 는 계좌 또는 포트폴리오 id). */
export interface ValueRecordRow {
  id: string;
  subjectId: string;
  occurredAt: string;
  totalValue: number;
  /** 무엇이 바뀌었는지 (줄에 남은 그때 이름으로). */
  title: string;
}

/** 줄의 시각 (KST) — 올해면 "12월 3일 오후 2:14", 아니면 연도를 붙인다. */
function formatTime(occurredAt: string): string {
  const at = new Date(occurredAt);
  const sameYear = kstDateString(at).slice(0, 4) === kstDateString(new Date()).slice(0, 4);
  return at.toLocaleString("ko-KR", {
    timeZone: "Asia/Seoul",
    ...(sameYear ? {} : { year: "numeric" }),
    month: "long",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

/** `YYYY-MM-DD` → `M/D` (월별 행의 "11/20 기준"). */
function shortDay(date: string): string {
  const [, mo, d] = date.split("-").map(Number);
  return `${mo}/${d}`;
}

/**
 * 계좌 상세 "기록" 탭 — 계좌의 기록을 월별(기본)·전체로. 기록은 사용자 행동마다 한 줄, 그리고 하루 한 줄 자동 반영이다
 * (cloud 는 서버가 매일 밤, local 은 앱을 연 날). 손으로 더하거나 지우지 않는다.
 */
export function AccountValueRecords({ accountId }: { accountId: string }) {
  const copyVersion = useCopyVersion();
  // biome-ignore lint/correctness/useExhaustiveDependencies: copyVersion — 문구가 바뀌면 줄 제목을 다시 만든다.
  const toRow = useCallback(
    (r: AccountValueRecord): ValueRecordRow => ({
      id: r.id,
      subjectId: r.accountId,
      occurredAt: r.occurredAt,
      totalValue: r.totalValue,
      title: accountRecordTitle(r.detail),
    }),
    [copyVersion]
  );
  return <ValueRecordsList subject={{ only: "accounts", id: accountId }} toRow={toRow} />;
}

/** 읽은 기록을 목록 줄로. */
function useRows<T>(
  records: readonly T[] | null,
  toRow: (record: T) => ValueRecordRow
): ValueRecordRow[] {
  return useMemo(() => (records ? records.map(toRow) : []), [records, toRow]);
}

/**
 * 기록 목록 — 월별(기본)·전체 전환. 계좌 상세와 포트폴리오 상세 "기록" 탭이 같이 쓴다. 줄은 최근부터. 월별은 열 때 그
 * 계산에 필요한 줄만, 전체는 처음 볼 때 최근 한 쪽을 받고 끝까지 내리면 다음 쪽을 더 받는다.
 * 보기 전환 왼쪽 한 줄은 지금 보기가 어떤 기록을 보여 주는지, `empty` 는 기록이 없을 때의 한 줄 (기본 "아직 기록이 없어요.").
 */
export function ValueRecordsList<S extends ValueRecordSubject>({
  subject,
  toRow,
  empty,
}: {
  subject: S;
  /** 줄 하나를 목록 줄로 — 같은 함수를 넘긴다 (`useCallback`). */
  toRow: (record: ValueRecordOf<S>) => ValueRecordRow;
  empty?: string;
}) {
  useCopyVersion();
  const [view, setView] = useState<RecordsView>("monthly");
  const [viewSheetOpen, setViewSheetOpen] = useState(false);
  const viewOptions: SortOptionList<RecordsView> = [
    { value: "monthly", label: m.accounts_records_view_monthly() },
    { value: "all", label: m.accounts_records_view_all() },
  ];
  const monthly = useMonthlyValueRecords(subject);
  const paged = usePagedValueRecords(subject, view === "all");
  const state: ValueRecordsState<unknown> | PagedValueRecordsState<unknown> =
    view === "monthly" ? monthly : paged;
  const monthlyRows = useRows(monthly.status === "ready" ? monthly.records : null, toRow);
  const pagedRows = useRows(paged.status === "ready" ? paged.records : null, toRow);

  return (
    <>
      {/* 보기 전환은 보유 종목 정렬과 같은 작은 버튼 + 시트 — 목록보다 눈에 띄지 않게. 지금 보기가 무엇을 보여 주는지는 그 왼쪽 한 줄로. */}
      <TabToolbar
        meta={
          view === "monthly" ? m.accounts_records_note_monthly() : m.accounts_records_note_all()
        }
      >
        <ActionButton
          variant="ghost"
          size="small"
          bleedX="asPadding"
          onClick={() => setViewSheetOpen(true)}
        >
          {sortOptionLabel(viewOptions, view)}
          <Icon svg={<IconChevronDownSmallLine />} />
        </ActionButton>
      </TabToolbar>
      {state.status === "error" ? (
        <EmptyLine>{m.accounts_records_load_failed()}</EmptyLine>
      ) : state.status === "loading" ? null : (view === "monthly" ? monthlyRows : pagedRows)
          .length === 0 ? (
        <EmptyLine>{empty ?? m.accounts_records_empty()}</EmptyLine>
      ) : view === "monthly" ? (
        <MonthlyRecords records={monthlyRows} />
      ) : (
        <AllRecords records={pagedRows} paged={paged} />
      )}
      <SortSheet
        open={viewSheetOpen}
        onOpenChange={setViewSheetOpen}
        title={m.accounts_records_view_label()}
        options={viewOptions}
        value={view}
        onChange={setView}
      />
    </>
  );
}
/** 월별 — 그달 마지막 줄의 값과 직전 달 대비. 달 말 전 줄이면 그 날짜를 붙인다. */
function MonthlyRecords({ records }: { records: ValueRecordRow[] }) {
  const months = useMemo(() => prepareMonthlyInvestmentSummary(records), [records]);
  return (
    <List>
      {months.map((row) => (
        <ListItem
          key={row.yearMonth}
          title={row.displayMonth}
          detail={
            row.beforeMonthEnd
              ? m.accounts_records_month_as_of({ date: shortDay(row.lastDate) })
              : undefined
          }
          suffix={
            <span className="block text-right">
              <span className="t4-medium block tabular-nums">
                {numberToKorean(row.value) || m.common_zero_won()}
              </span>
              {row.change !== null && row.changeRate !== null && (
                <span className={`t2-regular block tabular-nums ${profitToneClass(row.change)}`}>
                  {formatProfitKorean(row.change)} ({formatReturnRate(row.changeRate)})
                </span>
              )}
            </span>
          }
        />
      ))}
    </List>
  );
}

/** 전체 — 받은 줄 (최근부터): 무엇이 바뀌었는지·언제·그 뒤 총액. 끝이 보이면 다음 쪽을 받는다. */
function AllRecords({
  records,
  paged,
}: {
  records: ValueRecordRow[];
  paged: PagedValueRecordsState<unknown>;
}) {
  return (
    <>
      <List>
        {records.map((r) => (
          <ListItem
            key={r.id}
            title={r.title}
            detail={formatTime(r.occurredAt)}
            suffix={
              <span className="t4-medium tabular-nums">
                {numberToKorean(r.totalValue) || m.common_zero_won()}
              </span>
            }
          />
        ))}
      </List>
      {paged.status === "ready" && paged.hasMore && (
        <LoadMore more={paged.more} loadMore={paged.loadMore} />
      )}
    </>
  );
}

/** 목록 끝 — 화면에 들어오면 이전 기록을 더 받는다. 받지 못하면 "다시 시도" (알림함 끝과 같은 모양). */
function LoadMore({
  more,
  loadMore,
}: {
  more: "idle" | "loading" | "error";
  loadMore: () => void;
}) {
  const ref = useWhenVisible(loadMore, more === "idle");
  return (
    <div ref={ref} className="flex flex-col items-center gap-x3 px-x4 py-x6">
      {more === "error" ? (
        <>
          <p className="t4-regular text-fg-neutral-muted">{m.accounts_records_load_failed()}</p>
          <ActionButton variant="neutralWeak" size="small" onClick={loadMore}>
            {m.common_retry()}
          </ActionButton>
        </>
      ) : (
        <ProgressCircle size="24" tone="neutral" aria-label={m.common_data_loading()} />
      )}
    </div>
  );
}
