import { useMemo, useState } from "react";
import { IconChevronDownSmallLine } from "@karrotmarket/react-monochrome-icon";
import {
  type SortOptionList,
  SortSheet,
  sortOptionLabel,
} from "@mobile/app/accounts/_components/investment-sheets";
import { EmptyLine, TabToolbar } from "@mobile/components/mobile/detail-layout";
import { profitToneClass } from "@mobile/components/mobile/profit-tone";
import {
  useAccountValueRecords,
  type ValueRecordsState,
} from "@mobile/features/investments/utils/account-value-records";
import { accountRecordTitle } from "@mobile/features/investments/utils/value-record-text";
import { useCopyVersion } from "@mobile/lib/live-copy";
import { getStorageMode } from "@mobile/lib/storage-mode";
import { ActionButton } from "@mobile/seed-design/ui/action-button";
import { List, ListItem } from "@mobile/seed-design/ui/list";
import { prepareMonthlyInvestmentSummary } from "@mobile/utils/monthly-summary-utils";
import { formatReturnRate, numberToKorean } from "@mobile/utils/number-format";
import { formatProfitKorean } from "@mobile/utils/profit-color";
import { Icon } from "@seed-design/react";
import { m } from "@seedbook/domain/copy";
import { kstDateString } from "@seedbook/domain/kst";

const RECORDS_PREVIEW = 10;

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
 * (cloud 는 서버가 매일 밤, local 은 앱을 연 날 — 안내 문구가 저장 방식을 따른다). 손으로 더하거나 지우지 않는다.
 */
export function AccountValueRecords({ accountId }: { accountId: string }) {
  const copyVersion = useCopyVersion();
  const state = useAccountValueRecords(accountId);
  // biome-ignore lint/correctness/useExhaustiveDependencies: copyVersion — 문구가 바뀌면 줄 제목을 다시 만든다.
  const rows = useMemo(
    () =>
      state.status === "ready"
        ? state.records.map((r) => ({
            id: r.id,
            subjectId: r.accountId,
            occurredAt: r.occurredAt,
            totalValue: r.totalValue,
            title: accountRecordTitle(r.detail),
          }))
        : [],
    [state, copyVersion]
  );
  const note =
    getStorageMode() === "local" ? m.accounts_records_note_local() : m.accounts_records_note();
  return <ValueRecordsList state={withRows(state, rows)} note={note} />;
}

/** 읽기 상태에 목록 줄을 붙인다. */
export function withRows<T>(
  state: ValueRecordsState<T>,
  rows: ValueRecordRow[]
): ValueRecordsState<ValueRecordRow> {
  return state.status === "ready" ? { status: "ready", records: rows } : state;
}

/**
 * 기록 목록 — 월별(기본)·전체 전환. 계좌 상세와 포트폴리오 상세 "기록" 탭이 같이 쓴다. 줄은 최근부터.
 * `note` 는 보기 전환 왼쪽의 한 줄 안내, `empty` 는 기록이 없을 때의 한 줄 (기본 "아직 기록이 없어요.").
 */
export function ValueRecordsList({
  state,
  note,
  empty,
}: {
  state: ValueRecordsState<ValueRecordRow>;
  note: string;
  empty?: string;
}) {
  useCopyVersion();
  const [view, setView] = useState<RecordsView>("monthly");
  const [viewSheetOpen, setViewSheetOpen] = useState(false);
  const viewOptions: SortOptionList<RecordsView> = [
    { value: "monthly", label: m.accounts_records_view_monthly() },
    { value: "all", label: m.accounts_records_view_all() },
  ];
  const records = state.status === "ready" ? state.records : [];

  return (
    <>
      {/* 보기 전환은 보유 종목 정렬과 같은 작은 버튼 + 시트 — 목록보다 눈에 띄지 않게. 기록이 언제 남는지는 그 왼쪽 한 줄로. */}
      <TabToolbar meta={note}>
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
      ) : state.status === "ready" && records.length === 0 ? (
        <EmptyLine>{empty ?? m.accounts_records_empty()}</EmptyLine>
      ) : view === "monthly" ? (
        <MonthlyRecords records={records} />
      ) : (
        <AllRecords records={records} />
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

/** 전체 — 모든 줄 (최근부터, 10개 + 더 보기): 무엇이 바뀌었는지·언제·그 뒤 총액. */
function AllRecords({ records }: { records: ValueRecordRow[] }) {
  const [showAll, setShowAll] = useState(false);
  const visible = showAll ? records : records.slice(0, RECORDS_PREVIEW);
  return (
    <>
      <List>
        {visible.map((r) => (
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
      {records.length > RECORDS_PREVIEW && (
        <div className="px-x4 pt-x1">
          <ActionButton
            variant="neutralWeak"
            size="small"
            className="w-full"
            onClick={() => setShowAll((v) => !v)}
          >
            {showAll
              ? m.accounts_records_fold()
              : m.accounts_records_more({ count: records.length - RECORDS_PREVIEW })}
          </ActionButton>
        </div>
      )}
    </>
  );
}
