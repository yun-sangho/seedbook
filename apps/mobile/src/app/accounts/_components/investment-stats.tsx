import { useMemo, useState } from "react";
import { IconChevronDownSmallLine } from "@karrotmarket/react-monochrome-icon";
import { TabToolbar } from "@mobile/components/mobile/detail-layout";
import { profitToneClass } from "@mobile/components/mobile/profit-tone";
import type { InvestmentItem } from "@mobile/features/investments/types/types";
import { useMonthlyValueRecords } from "@mobile/features/investments/utils/account-value-records";
import { aggregateHoldings } from "@mobile/features/investments/utils/aggregate-holdings";
import { sortByHoldingsOption } from "@mobile/features/investments/utils/sort-holdings";
import { useStockPrices } from "@mobile/features/investments/utils/use-stock-prices";
import { useCopyVersion } from "@mobile/lib/live-copy";
import { savePreferences } from "@mobile/lib/preferences";
import { usePreferencesStore } from "@mobile/lib/preferences-store";
import { ActionButton } from "@mobile/seed-design/ui/action-button";
import { List, ListItem } from "@mobile/seed-design/ui/list";
import { prepareMonthlyInvestmentSummary } from "@mobile/utils/monthly-summary-utils";
import { formatReturnRate, numberToKorean } from "@mobile/utils/number-format";
import { formatProfitKorean } from "@mobile/utils/profit-color";
import { Icon } from "@seed-design/react";
import { m } from "@seedbook/domain/copy";
import type { HoldingsSortOption } from "@seedbook/domain/holdings-sort";
import { holdingsSortOptions, SortSheet, sortOptionLabel } from "./investment-sheets";

const ALL_ACCOUNTS = { only: "accounts", id: null } as const;

/**
 * 홈 "월별 내역" 탭: 계좌 기록(`useMonthlyValueRecords` — 모든 계좌, 계좌·달마다 마지막 줄)으로 각 달 마지막 값의 합과 직전 달 대비 변화 (최신순).
 * 지운 계좌의 기록은 뺀다. 그달에 있던 계좌 중 하나라도 기록이 없는 달은 보이지 않는다.
 */
export function MonthlySummaryList({ investments }: { investments: InvestmentItem[] }) {
  useCopyVersion();
  const state = useMonthlyValueRecords(ALL_ACCOUNTS);
  const accountIds = useMemo(() => new Set(investments.map((inv) => inv.id)), [investments]);
  const monthly = useMemo(
    () =>
      state.status === "ready"
        ? prepareMonthlyInvestmentSummary(
            state.records.map((r) => ({ ...r, subjectId: r.accountId })),
            accountIds
          )
        : [],
    [state, accountIds]
  );

  if (state.status === "loading") return null;
  if (monthly.length === 0) {
    return (
      <p className="t4-regular text-fg-neutral-subtle px-x4 py-x6 text-center">
        {m.accounts_list_monthly_empty()}
      </p>
    );
  }

  return (
    <List>
      {monthly.map((row) => (
        <ListItem
          key={row.yearMonth}
          title={row.displayMonth}
          suffix={
            <div className="text-right">
              <p className="t4-medium tabular-nums">
                {numberToKorean(row.value) || m.common_zero_won()}
              </p>
              {row.change !== null && row.changeRate !== null && (
                <p className={`t2-regular tabular-nums ${profitToneClass(row.change)}`}>
                  {formatProfitKorean(row.change)} ({formatReturnRate(row.changeRate)})
                </p>
              )}
            </div>
          }
        />
      ))}
    </List>
  );
}

/**
 * 홈 "종목" 탭: 모든 계좌의 보유 종목을 종목별로 합친 수량·주당 가격·평가금액.
 * 정렬은 계좌 상세의 보유 종목과 같은 설정(`holdingsSortOption`)을 쓴다.
 */
export function HoldingsSummaryList({ investments }: { investments: InvestmentItem[] }) {
  useCopyVersion();
  const holdings = useMemo(() => investments.flatMap((inv) => inv.holdings ?? []), [investments]);
  const { prices, isLoading } = useStockPrices(holdings);
  const sortOption = usePreferencesStore((s) => s.holdingsSortOption);
  const setSortOption = (option: HoldingsSortOption) =>
    void savePreferences({ holdingsSortOption: option });
  const [sortOpen, setSortOpen] = useState(false);
  const rows = useMemo(
    () => sortByHoldingsOption(aggregateHoldings(investments, prices), sortOption, (row) => row),
    [investments, prices, sortOption]
  );

  if (rows.length === 0) {
    return (
      <p className="t4-regular text-fg-neutral-subtle px-x4 py-x6 text-center">
        {m.accounts_list_holdings_empty()}
      </p>
    );
  }

  return (
    <>
      <TabToolbar meta={m.accounts_list_holdings_count({ count: rows.length })}>
        {rows.length > 1 && (
          <ActionButton
            variant="ghost"
            size="small"
            bleedX="asPadding"
            onClick={() => setSortOpen(true)}
          >
            {sortOptionLabel(holdingsSortOptions(), sortOption)}
            <Icon svg={<IconChevronDownSmallLine />} />
          </ActionButton>
        )}
      </TabToolbar>
      <List>
        {rows.map((row) => {
          const priceText =
            row.price !== null
              ? m.accounts_list_holdings_price({ price: row.price.toLocaleString() })
              : isLoading
                ? "..."
                : m.accounts_list_holdings_no_price();
          return (
            <ListItem
              key={row.key}
              title={row.name}
              detail={
                <span className="tabular-nums">
                  {m.accounts_list_holdings_line({
                    quantity: row.quantity.toLocaleString(),
                    price: priceText,
                  })}
                </span>
              }
              suffix={
                <span className="t4-bold tabular-nums">
                  {row.value !== null ? numberToKorean(row.value) || m.common_zero_won() : "-"}
                </span>
              }
            />
          );
        })}
      </List>
      <SortSheet
        open={sortOpen}
        onOpenChange={setSortOpen}
        title={m.accounts_list_holdings_sort_title()}
        options={holdingsSortOptions()}
        value={sortOption}
        onChange={setSortOption}
      />
    </>
  );
}
