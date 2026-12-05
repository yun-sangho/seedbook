import { useMemo, useState } from "react";
import { HoldingsPriceAsOfBanner } from "@mobile/components/mobile/price-as-of-banner";
import { profitToneClass } from "@mobile/components/mobile/profit-tone";
import { useInvestmentStore } from "@mobile/features/investments/stores/investment-store";
import { useTotalValueRecords } from "@mobile/features/investments/utils/account-value-records";
import { summarizeAccounts } from "@mobile/features/investments/utils/summarize-accounts";
import {
  dailyTotalRows,
  monthlyTotalRows,
  type TotalValueRow,
} from "@mobile/features/investments/utils/total-value-rows";
import { useLiveAccounts } from "@mobile/features/investments/utils/use-live-accounts";
import { useCopyVersion } from "@mobile/lib/live-copy";
import {
  ChipTabsContent,
  ChipTabsList,
  ChipTabsRoot,
  ChipTabsTrigger,
} from "@mobile/seed-design/ui/chip-tabs";
import { List, ListItem } from "@mobile/seed-design/ui/list";
import {
  calculateReturnRate,
  formatReturnRate,
  formatSignedWon,
  numberToKorean,
} from "@mobile/utils/number-format";
import { formatProfitWon } from "@mobile/utils/profit-color";
import { m } from "@seedbook/domain/copy";
import { kstDateString } from "@seedbook/domain/kst";

type View = "daily" | "monthly";

/** `YYYY-MM-DD` → "12월 4일 (금)" (올해가 아니면 연도를 붙인다). */
function dayLabel(date: string): string {
  const at = new Date(`${date}T12:00:00+09:00`);
  const sameYear = date.slice(0, 4) === kstDateString(new Date()).slice(0, 4);
  return at.toLocaleDateString("ko-KR", {
    timeZone: "Asia/Seoul",
    ...(sameYear ? {} : { year: "numeric" }),
    month: "long",
    day: "numeric",
    weekday: "short",
  });
}

function monthLabel(yearMonth: string): string {
  const [year, month] = yearMonth.split("-");
  return m.accounts_monthly_month({ year: Number(year), month: Number(month) });
}

/**
 * 총 평가금액 화면 (`/accounts/total`, 홈 바텀시트의 총액 줄): 모든 자산을 합친 지금 총액·수익과 총액 기록
 * (`total_value_record` — 하루 한 줄, cloud 는 서버가 매일 밤, local 은 앱을 연 날). 지금 총액은 만원으로 줄인 값을 크게,
 * 원 단위 금액을 그 아래 작게, 기록은 원 단위까지 일별(기본)·월별로 보여준다.
 */
export function TotalValueMobile() {
  useCopyVersion();
  const storedInvestments = useInvestmentStore((s) => s.investments);
  // 저장된 평가금액이 아니라 지금 시세로 다시 계산한 금액 (홈·계좌 상세와 같은 값).
  const investments = useLiveAccounts(storedInvestments);
  const totals = useMemo(() => summarizeAccounts(investments), [investments]);
  const state = useTotalValueRecords();
  const [view, setView] = useState<View>("daily");
  const records = useMemo(() => (state.status === "ready" ? state.records : []), [state]);
  const daily = useMemo(() => dailyTotalRows(records), [records]);
  const monthly = useMemo(() => monthlyTotalRows(records), [records]);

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
      {state.status !== "loading" && (
        <ChipTabsRoot
          value={view}
          onValueChange={(value) => setView(value as View)}
          variant="neutralSolid"
          size="medium"
        >
          <ChipTabsList>
            <ChipTabsTrigger value="daily">{m.accounts_total_daily()}</ChipTabsTrigger>
            <ChipTabsTrigger value="monthly">{m.accounts_total_monthly()}</ChipTabsTrigger>
          </ChipTabsList>
          <ChipTabsContent value="daily">
            <TotalRows rows={daily} label={dayLabel} />
          </ChipTabsContent>
          <ChipTabsContent value="monthly">
            <TotalRows rows={monthly} label={monthLabel} />
          </ChipTabsContent>
        </ChipTabsRoot>
      )}
    </div>
  );
}

/** 총액 기록 줄 — 그날(그달) 총액과 이전 줄 대비 변화, 그때 수익. */
function TotalRows({ rows, label }: { rows: TotalValueRow[]; label: (key: string) => string }) {
  if (rows.length === 0) {
    return (
      <p className="t4-regular text-fg-neutral-subtle px-x4 py-x6 text-center">
        {m.accounts_total_empty()}
      </p>
    );
  }
  return (
    <List className="pt-x2">
      {rows.map((row) => {
        const profit = row.value - row.principal;
        return (
          <ListItem
            key={row.key}
            title={label(row.key)}
            detail={
              row.principal > 0 && (
                <span className={`tabular-nums ${profitToneClass(profit)}`}>
                  {m.accounts_total_row_profit({
                    profit: formatProfitWon(profit),
                    rate: formatReturnRate(calculateReturnRate(row.value, row.principal)),
                  })}
                </span>
              )
            }
            suffix={
              <div className="text-right">
                <p className="t4-medium text-fg-neutral tabular-nums">
                  {formatSignedWon(row.value)}
                </p>
                {row.change !== null && (
                  <p className={`t2-regular tabular-nums ${profitToneClass(row.change)}`}>
                    {formatProfitWon(row.change)}
                    {row.changeRate !== null && ` (${formatReturnRate(row.changeRate)})`}
                  </p>
                )}
              </div>
            }
          />
        );
      })}
    </List>
  );
}
