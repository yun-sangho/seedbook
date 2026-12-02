import { type CSSProperties, Fragment, useMemo, useState } from "react";
import {
  IconArrowDownHorizlineLine,
  IconChevronDownSmallLine,
  IconPlusLine,
} from "@karrotmarket/react-monochrome-icon";
import {
  type SortOptionList,
  SortSheet,
  sortOptionLabel,
} from "@mobile/app/accounts/_components/investment-sheets";
import { EditHint, EmptyLine, TabToolbar } from "@mobile/components/mobile/detail-layout";
import type { InvestmentItem } from "@mobile/features/investments/types/types";
import type { StockPricePoint } from "@mobile/features/investments/utils/use-stock-prices";
import type { PortfolioItem } from "@mobile/features/portfolio/types/types";
import { isDriftBreached } from "@mobile/features/portfolio/utils/compute-drift-alert";
import { driftUnit, formatDriftPercent } from "@mobile/features/portfolio/utils/drift-percent";
import {
  type PortfolioStockListRow,
  portfolioStockRows,
  withAllocationIds,
} from "@mobile/features/portfolio/utils/portfolio-stock-rows";
import {
  sortPortfolioStockRows,
  stockRowDrift,
} from "@mobile/features/portfolio/utils/sort-portfolio-stock-rows";
import type { AllocationValidationResult } from "@mobile/features/portfolio/utils/validate-allocations";
import { useCopyVersion } from "@mobile/lib/live-copy";
import { savePreferences } from "@mobile/lib/preferences";
import { usePreferencesStore } from "@mobile/lib/preferences-store";
import { cn } from "@mobile/lib/utils";
import { ActionButton } from "@mobile/seed-design/ui/action-button";
import { Callout } from "@mobile/seed-design/ui/callout";
import { List, ListButtonItem, ListDivider, ListItem } from "@mobile/seed-design/ui/list";
import { numberToKorean } from "@mobile/utils/number-format";
import { Icon } from "@seed-design/react";
import { m } from "@seedbook/domain/copy";
import type { PortfolioStockSortOption } from "@seedbook/domain/sort-options";

const stockSortOptions = (): SortOptionList<PortfolioStockSortOption> => [
  { value: "driftDesc", label: m.portfolios_detail_stocks_sort_drift_desc() },
  { value: "evalDesc", label: m.portfolios_detail_stocks_sort_value_desc() },
  { value: "evalAsc", label: m.portfolios_detail_stocks_sort_value_asc() },
  { value: "nameAsc", label: m.portfolios_detail_stocks_sort_name_asc() },
  { value: "nameDesc", label: m.portfolios_detail_stocks_sort_name_desc() },
];

// 종목 행: 계좌 상세의 보유 종목 행과 같은 여백.
const ROW_STYLE: CSSProperties = {
  paddingTop: "var(--seed-dimension-x4)",
  paddingBottom: "var(--seed-dimension-x4)",
};
const ROW_DIVIDER_STYLE: CSSProperties = {
  marginLeft: "var(--seed-dimension-x4)",
  marginRight: "var(--seed-dimension-x4)",
};

/** 합계 상태별 글자 색 (초과 critical / 미달 warning / 100% positive). */
function totalToneClass(totalPct: number, hasAllocations: boolean): string {
  if (totalPct > 100) return "text-fg-critical";
  if (totalPct < 100 && hasAllocations) return "text-fg-warning";
  return "text-fg-positive";
}

/**
 * 포트폴리오 상세 "종목" 탭: 목표 비중과 연결 계좌의 지금 비중을 한 목록에. 목표 종목은 누르면 비중을
 * 고치고, 목표에 없는 보유 종목은 보기만 한다. 지금 비중은 연결 계좌의 주식 평가금액 합 기준이라 계좌
 * 하나의 이격(예수금 포함)과는 다를 수 있다. 연결 계좌가 없으면 목표 비중만 보인다.
 */
export function PortfolioStocksTab({
  portfolio,
  linkedAccounts,
  prices,
  validation,
  onEditAllocation,
  onAdd,
  onImport,
}: {
  portfolio: PortfolioItem;
  linkedAccounts: InvestmentItem[];
  prices: Map<string, StockPricePoint>;
  validation: AllocationValidationResult;
  onEditAllocation: (allocationId: string) => void;
  onAdd: () => void;
  onImport: () => void;
}) {
  useCopyVersion();
  // 정렬은 계정 설정 — 화면을 다시 열거나 다른 기기에서도 이어진다.
  const sortOption = usePreferencesStore((s) => s.portfolioStockSortOption);
  const setSortOption = (option: PortfolioStockSortOption) =>
    void savePreferences({ portfolioStockSortOption: option });
  const [sortOpen, setSortOpen] = useState(false);
  const hasLinked = linkedAccounts.length > 0;
  const rows = useMemo(
    () =>
      withAllocationIds(
        sortPortfolioStockRows(
          portfolioStockRows(portfolio.allocations, linkedAccounts, prices),
          sortOption,
          portfolio.driftMode
        ),
        portfolio.allocations
      ),
    [portfolio.allocations, portfolio.driftMode, linkedAccounts, prices, sortOption]
  );
  const allocationCount = portfolio.allocations.length;
  const totalPct = validation.totalPercent;

  return (
    <>
      <TabToolbar
        meta={
          allocationCount > 0 ? (
            <>
              {m.portfolios_detail_stocks_summary({ count: allocationCount })}{" "}
              <span className={cn("tabular-nums", totalToneClass(totalPct, allocationCount > 0))}>
                {m.portfolios_detail_stocks_total({ percent: totalPct.toFixed(1) })}
              </span>
            </>
          ) : undefined
        }
      >
        {hasLinked && rows.length > 1 && (
          <ActionButton
            variant="ghost"
            size="small"
            bleedX="asPadding"
            onClick={() => setSortOpen(true)}
          >
            {sortOptionLabel(stockSortOptions(), sortOption)}
            <Icon svg={<IconChevronDownSmallLine />} />
          </ActionButton>
        )}
      </TabToolbar>
      {validation.code !== "OK" && allocationCount > 0 && (
        <div className="px-x4 pb-x2">
          <Callout
            tone={validation.code === "UNDER_100" ? "warning" : "critical"}
            description={validation.message}
          />
        </div>
      )}
      {rows.length === 0 ? (
        <EmptyLine>{m.portfolios_detail_stocks_empty()}</EmptyLine>
      ) : (
        <List>
          {rows.map((row, index) => (
            <Fragment key={row.key}>
              {index > 0 && <ListDivider style={ROW_DIVIDER_STYLE} />}
              <StockRow
                row={row}
                portfolio={portfolio}
                showActual={hasLinked}
                onEdit={onEditAllocation}
              />
            </Fragment>
          ))}
        </List>
      )}
      {/* 종목 추가는 목록 맨 아래에 둔다 (계좌 상세와 같은 흐름). 검색 또는 계좌·포트폴리오에서 가져오기. */}
      <div className="flex justify-center gap-x2 pt-x2">
        <ActionButton variant="ghost" size="medium" onClick={onAdd}>
          <Icon svg={<IconPlusLine />} />
          {m.portfolios_detail_stocks_add()}
        </ActionButton>
        <ActionButton variant="ghost" size="medium" onClick={onImport}>
          <Icon svg={<IconArrowDownHorizlineLine />} />
          {m.portfolios_detail_stocks_import()}
        </ActionButton>
      </div>

      <SortSheet
        open={sortOpen}
        onOpenChange={setSortOpen}
        title={m.portfolios_detail_stocks_sort_title()}
        options={stockSortOptions()}
        value={sortOption}
        onChange={setSortOption}
      />
    </>
  );
}

/**
 * 종목 한 줄: 이름, "비중 20% · 지금 25.9% · +5.9%p" (포트폴리오에 없는 보유 종목은 "포트폴리오 밖") (기준을 벗어난 차이는 강조), 평가액.
 * 연결 계좌가 없으면 정한 비중만 보인다.
 */
function StockRow({
  row,
  portfolio,
  showActual,
  onEdit,
}: {
  row: PortfolioStockListRow;
  portfolio: PortfolioItem;
  showActual: boolean;
  onEdit: (allocationId: string) => void;
}) {
  useCopyVersion();
  const name = row.name || row.ticker || m.portfolios_detail_stocks_unselected();
  // 비중 쪽 말에는 "목표" 를 쓰지 않는다 (식물의 목표와 헷갈리지 않게).
  const target =
    row.targetPercent === null
      ? m.portfolios_detail_stocks_outside()
      : m.portfolios_detail_stocks_target({ percent: String(row.targetPercent) });
  const breached = isDriftBreached(
    { targetPercent: row.targetPercent ?? 0, actualPercent: row.percent },
    portfolio
  );
  const detailText = showActual ? (
    <>
      {m.portfolios_detail_stocks_now({ target, percent: row.percent.toFixed(1) })}{" "}
      <span className={cn(breached && "t4-bold text-fg-warning")}>
        {formatDriftPercent(
          stockRowDrift(row, portfolio.driftMode),
          driftUnit({ targetPercent: row.targetPercent ?? 0 }, portfolio.driftMode)
        )}
      </span>
    </>
  ) : (
    target
  );
  const title = <span className="t5-medium">{name}</span>;
  const suffix = showActual ? (
    <span className="t5-bold text-fg-neutral tabular-nums">
      {numberToKorean(row.value) || m.common_zero_won()}
    </span>
  ) : undefined;

  const { allocationId } = row;
  if (allocationId === null) {
    return (
      <ListItem
        title={title}
        detail={
          <span className="t4-regular text-fg-neutral-muted mt-x0_5 tabular-nums">
            {detailText}
          </span>
        }
        suffix={suffix}
        alignItems="center"
        style={ROW_STYLE}
      />
    );
  }
  return (
    <ListButtonItem
      title={title}
      detail={
        <span className="t4-regular text-fg-neutral-muted mt-x0_5 inline-flex items-center gap-x1 tabular-nums">
          <span>{detailText}</span>
          <EditHint />
        </span>
      }
      suffix={suffix}
      alignItems="center"
      rootProps={{ style: ROW_STYLE }}
      aria-label={m.portfolios_detail_stocks_edit_label({
        name: row.name || m.portfolios_detail_stocks_stock(),
      })}
      onClick={() => onEdit(allocationId)}
    />
  );
}
