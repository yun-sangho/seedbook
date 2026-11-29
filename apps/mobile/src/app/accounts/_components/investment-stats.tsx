"use client";

import { useMemo, useState } from "react";
import { IconChevronDownSmallLine } from "@karrotmarket/react-monochrome-icon";
import { TabToolbar } from "@mobile/components/mobile/detail-layout";
import { profitToneClass } from "@mobile/components/mobile/profit-tone";
import type { HoldingsSortOption } from "@mobile/features/investments/types/holdings-sort";
import type { InvestmentItem } from "@mobile/features/investments/types/types";
import { useAccountValueRecords } from "@mobile/features/investments/utils/account-value-records";
import { aggregateHoldings } from "@mobile/features/investments/utils/aggregate-holdings";
import { sortByHoldingsOption } from "@mobile/features/investments/utils/sort-holdings";
import { useStockPrices } from "@mobile/features/investments/utils/use-stock-prices";
import { savePreferences } from "@mobile/lib/preferences";
import { usePreferencesStore } from "@mobile/lib/preferences-store";
import { ActionButton } from "@mobile/seed-design/ui/action-button";
import { List, ListItem } from "@mobile/seed-design/ui/list";
import { prepareMonthlyInvestmentSummary } from "@mobile/utils/monthly-summary-utils";
import { formatReturnRate, numberToKorean } from "@mobile/utils/number-format";
import { formatProfitKorean } from "@mobile/utils/profit-color";
import { Icon } from "@seed-design/react";
import { HOLDINGS_SORT_OPTIONS, SortSheet, sortOptionLabel } from "./investment-sheets";

/**
 * 홈 "월별 내역" 탭: 계좌 하루 평가 기록(`useAccountValueRecords`)으로 각 달 말 평가금액과 직전 달 대비 변화 (최신순).
 * 지운 계좌의 기록은 뺀다.
 */
export function MonthlySummaryList({ investments }: { investments: InvestmentItem[] }) {
  const state = useAccountValueRecords();
  const accountIds = useMemo(() => new Set(investments.map((inv) => inv.id)), [investments]);
  const monthly = useMemo(
    () =>
      state.status === "ready" ? prepareMonthlyInvestmentSummary(state.records, accountIds) : [],
    [state, accountIds]
  );

  if (state.status === "loading") return null;
  if (monthly.length === 0) {
    return (
      <p className="t4-regular text-fg-neutral-subtle px-x4 py-x6 text-center">기록이 없습니다.</p>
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
              <p className="t4-medium tabular-nums">{numberToKorean(row.value) || "0원"}</p>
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
        보유 종목이 없습니다.
      </p>
    );
  }

  return (
    <>
      <TabToolbar meta={`${rows.length}종목`}>
        {rows.length > 1 && (
          <ActionButton
            variant="ghost"
            size="small"
            bleedX="asPadding"
            onClick={() => setSortOpen(true)}
          >
            {sortOptionLabel(HOLDINGS_SORT_OPTIONS, sortOption)}
            <Icon svg={<IconChevronDownSmallLine />} />
          </ActionButton>
        )}
      </TabToolbar>
      <List>
        {rows.map((row) => {
          const priceText =
            row.price !== null
              ? `주당 ${row.price.toLocaleString()}원`
              : isLoading
                ? "..."
                : "시세 없음";
          return (
            <ListItem
              key={row.key}
              title={row.name}
              detail={
                <span className="tabular-nums">
                  {row.quantity.toLocaleString()}주 · {priceText}
                </span>
              }
              suffix={
                <span className="t4-bold tabular-nums">
                  {row.value !== null ? numberToKorean(row.value) || "0원" : "-"}
                </span>
              }
            />
          );
        })}
      </List>
      <SortSheet
        open={sortOpen}
        onOpenChange={setSortOpen}
        title="보유 종목 정렬"
        options={HOLDINGS_SORT_OPTIONS}
        value={sortOption}
        onChange={setSortOption}
      />
    </>
  );
}
