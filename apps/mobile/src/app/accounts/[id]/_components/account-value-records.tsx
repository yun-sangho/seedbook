import { useMemo, useState } from "react";
import { IconChevronDownSmallLine } from "@karrotmarket/react-monochrome-icon";
import {
  type SortOptionList,
  SortSheet,
  sortOptionLabel,
} from "@mobile/app/accounts/_components/investment-sheets";
import { EmptyLine, TabToolbar } from "@mobile/components/mobile/detail-layout";
import { profitToneClass } from "@mobile/components/mobile/profit-tone";
import type { ValueRecord } from "@mobile/features/investments/utils/account-value-history";
import {
  useAccountValueRecords,
  type ValueRecordsState,
} from "@mobile/features/investments/utils/account-value-records";
import { useCopyVersion } from "@mobile/lib/live-copy";
import { getStorageMode } from "@mobile/lib/storage-mode";
import { ActionButton } from "@mobile/seed-design/ui/action-button";
import { List, ListItem } from "@mobile/seed-design/ui/list";
import { prepareMonthlyInvestmentSummary } from "@mobile/utils/monthly-summary-utils";
import { formatReturnRate, numberToKorean } from "@mobile/utils/number-format";
import { formatProfitKorean } from "@mobile/utils/profit-color";
import { Icon } from "@seed-design/react";
import { m } from "@seedbook/domain/copy";

const RECORDS_PREVIEW = 10;

type RecordsView = "monthly" | "daily";

/** `YYYY-MM-DD` (KST 날짜) → 화면 날짜. 날짜 문자열을 그대로 읽는다 (시간대 변환 없이). */
function formatDay(date: string): string {
  const [y, mo, d] = date.split("-").map(Number);
  return new Date(Date.UTC(y ?? 1970, (mo ?? 1) - 1, d ?? 1)).toLocaleDateString("ko-KR", {
    timeZone: "UTC",
  });
}

/** `YYYY-MM-DD` → `M/D` (월별 행의 "11/20 기준"). */
function shortDay(date: string): string {
  const [, mo, d] = date.split("-").map(Number);
  return `${mo}/${d}`;
}

/**
 * 계좌 상세 "기록" 탭 — 계좌의 하루 평가 기록을 월별(기본)·일별로. cloud 는 서버가 평일 장 마감 뒤 그날 종가로,
 * local 은 기기가 앱을 열 때 빠진 날을 채운다 (`useAccountValueRecords`) — 안내 문구가 저장 방식을 따른다.
 * 기록이 없는 기간은 따로 보이지 않는다. 손으로 더하거나 지우지 않는다.
 */
export function AccountValueRecords({ accountId }: { accountId: string }) {
  useCopyVersion();
  const state = useAccountValueRecords(accountId);
  const note =
    getStorageMode() === "local" ? m.accounts_records_note_local() : m.accounts_records_note();
  return <ValueRecordsList state={state} note={note} />;
}

/**
 * 하루 평가 기록 목록 — 월별(기본)·일별 전환. 계좌 상세와 포트폴리오 상세 "기록" 탭이 같이 쓴다.
 * `note` 는 보기 전환 왼쪽의 한 줄 안내, `empty` 는 기록이 없을 때의 한 줄 (기본 "아직 기록이 없어요.").
 */
export function ValueRecordsList({
  state,
  note,
  empty,
}: {
  state: ValueRecordsState;
  note: string;
  empty?: string;
}) {
  useCopyVersion();
  const [view, setView] = useState<RecordsView>("monthly");
  const [viewSheetOpen, setViewSheetOpen] = useState(false);
  const viewOptions: SortOptionList<RecordsView> = [
    { value: "monthly", label: m.accounts_records_view_monthly() },
    { value: "daily", label: m.accounts_records_view_daily() },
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
        <DailyRecords records={records} />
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

/** 월별 — 그달 마지막 기록의 평가금액과 직전 달 대비. 달 말 전 기록이면 그 날짜를 붙인다. */
function MonthlyRecords({ records }: { records: ValueRecord[] }) {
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

/** 일별 — 날짜별 평가금액 (최근부터, 10개 + 더 보기). */
function DailyRecords({ records }: { records: ValueRecord[] }) {
  const [showAll, setShowAll] = useState(false);
  const visible = showAll ? records : records.slice(0, RECORDS_PREVIEW);
  return (
    <>
      <List>
        {visible.map((r) => (
          <ListItem
            key={r.date}
            title={formatDay(r.date)}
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
