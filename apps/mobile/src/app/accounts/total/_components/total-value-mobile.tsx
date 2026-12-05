import { useMemo } from "react";
import { IconChevronRightLine } from "@karrotmarket/react-monochrome-icon";
import { EmptyLine } from "@mobile/components/mobile/detail-layout";
import { HoldingsPriceAsOfBanner } from "@mobile/components/mobile/price-as-of-banner";
import { profitToneClass } from "@mobile/components/mobile/profit-tone";
import { useInvestmentStore } from "@mobile/features/investments/stores/investment-store";
import { useTotalValueRecords } from "@mobile/features/investments/utils/account-value-records";
import { summarizeAccounts } from "@mobile/features/investments/utils/summarize-accounts";
import {
  monthlyTotalRows,
  type TotalValueRow,
} from "@mobile/features/investments/utils/total-value-rows";
import { useLiveAccounts } from "@mobile/features/investments/utils/use-live-accounts";
import { useCopyVersion } from "@mobile/lib/live-copy";
import { List, ListButtonItem, ListItem } from "@mobile/seed-design/ui/list";
import {
  calculateReturnRate,
  formatReturnRate,
  formatSignedWon,
  numberToKorean,
} from "@mobile/utils/number-format";
import { formatProfitWon } from "@mobile/utils/profit-color";
import { Icon } from "@seed-design/react";
import { m } from "@seedbook/domain/copy";
import { useFlow } from "@stackflow/react";

/** `YYYY-MM` → "2026년 11월" (월별 줄·그달 총액 화면 제목). */
export function monthLabel(yearMonth: string): string {
  const [year, month] = yearMonth.split("-");
  return m.accounts_monthly_month({ year: Number(year), month: Number(month) });
}

/**
 * 총 평가금액 화면 (`/accounts/total`, 홈 바텀시트의 총액 줄): 모든 자산을 합친 지금 총액·수익과 월별 총액 기록
 * (`total_value_record` — 하루 한 줄, cloud 는 서버가 매일 밤, local 은 앱을 연 날). 지금 총액은 만원으로 줄인 값을 크게,
 * 원 단위 금액을 그 아래 작게. 달을 누르면 그달 일별 총액 화면(`/accounts/total/:month`).
 */
export function TotalValueMobile() {
  useCopyVersion();
  const { push } = useFlow();
  const storedInvestments = useInvestmentStore((s) => s.investments);
  // 저장된 평가금액이 아니라 지금 시세로 다시 계산한 금액 (홈·계좌 상세와 같은 값).
  const investments = useLiveAccounts(storedInvestments);
  const totals = useMemo(() => summarizeAccounts(investments), [investments]);
  const state = useTotalValueRecords({ view: "monthly" });
  const monthly = useMemo(
    () => monthlyTotalRows(state.status === "ready" ? state.records : []),
    [state]
  );

  return (
    <div className="pb-x4">
      <HoldingsPriceAsOfBanner investments={storedInvestments} />
      <section className="px-x4 pt-x4 pb-x4">
        <p className="t9-bold tabular-nums">
          {numberToKorean(totals.current) || m.common_zero_won()}
        </p>
        <p className="t4-regular text-fg-neutral-subtle tabular-nums">
          {formatSignedWon(totals.current)}
        </p>
        {storedInvestments.length > 0 && (
          <p className={`t4-medium mt-x1 tabular-nums ${profitToneClass(totals.profit)}`}>
            {formatProfitWon(totals.profit)} ({formatReturnRate(totals.returnRate)})
          </p>
        )}
      </section>
      {state.status === "error" ? (
        <EmptyLine>{m.accounts_records_load_failed()}</EmptyLine>
      ) : (
        state.status === "ready" && (
          <TotalRows
            rows={monthly}
            label={monthLabel}
            onOpen={(month) => push("TotalValueMonth", { month })}
          />
        )
      )}
    </div>
  );
}

/**
 * 총액 기록 줄 — 그날(그달) 총액과 이전 줄 대비 변화, 그때 수익. `onOpen` 이 있으면 줄을 누를 수 있다 (월별 → 그달 화면).
 */
export function TotalRows({
  rows,
  label,
  onOpen,
}: {
  rows: TotalValueRow[];
  label: (key: string) => string;
  onOpen?: (key: string) => void;
}) {
  useCopyVersion();
  if (rows.length === 0) return <EmptyLine>{m.accounts_total_empty()}</EmptyLine>;
  return (
    <List className="pt-x2">
      {rows.map((row) => {
        const profit = row.value - row.principal;
        const props = {
          title: label(row.key),
          detail: row.principal > 0 && (
            <span className={`tabular-nums ${profitToneClass(profit)}`}>
              {m.accounts_total_row_profit({
                profit: formatProfitWon(profit),
                rate: formatReturnRate(calculateReturnRate(row.value, row.principal)),
              })}
            </span>
          ),
          suffix: (
            <span className="flex items-center gap-x2">
              <span className="block text-right">
                <span className="t4-medium text-fg-neutral block tabular-nums">
                  {formatSignedWon(row.value)}
                </span>
                {row.change !== null && (
                  <span className={`t2-regular block tabular-nums ${profitToneClass(row.change)}`}>
                    {formatProfitWon(row.change)}
                    {row.changeRate !== null && ` (${formatReturnRate(row.changeRate)})`}
                  </span>
                )}
              </span>
              {onOpen && <Icon svg={<IconChevronRightLine />} size="x4" color="fg.neutralSubtle" />}
            </span>
          ),
        };
        return onOpen ? (
          <ListButtonItem key={row.key} {...props} onClick={() => onOpen(row.key)} />
        ) : (
          <ListItem key={row.key} {...props} />
        );
      })}
    </List>
  );
}
