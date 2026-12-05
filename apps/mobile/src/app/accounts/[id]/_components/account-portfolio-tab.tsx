import { useMemo, useState } from "react";
import {
  IconChevronDownSmallLine,
  IconChevronRightLine,
} from "@karrotmarket/react-monochrome-icon";
import {
  type SortOptionList,
  SortSheet,
  sortOptionLabel,
} from "@mobile/app/accounts/_components/investment-sheets";
import { EmptyLine, TabToolbar } from "@mobile/components/mobile/detail-layout";
import type { InvestmentItem } from "@mobile/features/investments/types/types";
import {
  type StockPricePoint,
  stockPriceKey,
} from "@mobile/features/investments/utils/use-stock-prices";
import { DriftValue, PercentLine } from "@mobile/features/portfolio/components/drift-row-parts";
import { PortfolioPlantAvatar } from "@mobile/features/portfolio/components/portfolio-plant-avatar";
import { usePortfolioStore } from "@mobile/features/portfolio/stores/portfolio-store";
import type { PortfolioItem } from "@mobile/features/portfolio/types/types";
import { accountDrift } from "@mobile/features/portfolio/utils/account-drift";
import type { RebalancingGapRow } from "@mobile/features/portfolio/utils/compute-rebalancing-gap";
import { linkAccountToPortfolio } from "@mobile/features/portfolio/utils/link-account";
import { stocksOutsidePortfolio } from "@mobile/features/portfolio/utils/link-eligibility";
import { sortGapRows } from "@mobile/features/portfolio/utils/sort-portfolio-stock-rows";
import { useRebalancingStore } from "@mobile/features/rebalancing/stores/rebalancing-store";
import { findInProgressForAccount } from "@mobile/features/rebalancing/utils/rebalancing-session";
import { useCopyVersion } from "@mobile/lib/live-copy";
import { savePreferences } from "@mobile/lib/preferences";
import { usePreferencesStore } from "@mobile/lib/preferences-store";
import { ActionButton } from "@mobile/seed-design/ui/action-button";
import {
  BottomSheetBody,
  BottomSheetContent,
  BottomSheetRoot,
} from "@mobile/seed-design/ui/bottom-sheet";
import { List, ListButtonItem, ListItem } from "@mobile/seed-design/ui/list";
import { Icon } from "@seed-design/react";
import { m } from "@seedbook/domain/copy";
import type { PortfolioStockSortOption } from "@seedbook/domain/sort-options";
import { useFlow } from "@stackflow/react";

/** 포트폴리오 상세 종목 탭과 같은 정렬 (계정 설정 `portfolioStockSortOption` 을 같이 쓴다). */
const weightSortOptions = (): SortOptionList<PortfolioStockSortOption> => [
  { value: "driftDesc", label: m.portfolios_detail_stocks_sort_drift_desc() },
  { value: "evalDesc", label: m.portfolios_detail_stocks_sort_value_desc() },
  { value: "evalAsc", label: m.portfolios_detail_stocks_sort_value_asc() },
  { value: "nameAsc", label: m.portfolios_detail_stocks_sort_name_asc() },
  { value: "nameDesc", label: m.portfolios_detail_stocks_sort_name_desc() },
];

/**
 * 계좌 상세 "포트폴리오" 탭 — 이 계좌가 연결된 포트폴리오(누르면 포트폴리오 상세)와, 이 계좌의 종목별 목표
 * 비중 대비 지금 비중, 리밸런싱으로 가는 버튼. 계산은 리밸런싱 화면과 같다 (`accountDrift`). 연결이 없으면
 * 포트폴리오를 골라 연결한다.
 */
export function AccountPortfolioTab({
  account,
  prices,
}: {
  account: InvestmentItem;
  prices: Map<string, StockPricePoint>;
}) {
  useCopyVersion();
  const portfolios = usePortfolioStore((s) => s.portfolios);
  const portfolio = portfolios.find((p) => p.accountIds.includes(account.id));
  if (!portfolio) return <NotLinked account={account} portfolios={portfolios} />;
  return <Linked account={account} portfolio={portfolio} prices={prices} />;
}

function Linked({
  account,
  portfolio,
  prices,
}: {
  account: InvestmentItem;
  portfolio: PortfolioItem;
  prices: Map<string, StockPricePoint>;
}) {
  const { push } = useFlow();
  const inProgress = useRebalancingStore((s) => findInProgressForAccount(s.sessions, account.id));
  // 시세를 모르는 보유 종목이 있으면 0원으로 계산돼 비중이 크게 틀린다 — 비교를 보이지 않는다.
  const pricesKnown = (account.holdings ?? []).every(
    (h) => h.quantity <= 0 || prices.has(stockPriceKey(h.market, h.ticker))
  );
  const result = useMemo(
    () => (pricesKnown ? accountDrift(account, portfolio, prices) : null),
    [pricesKnown, account, portfolio, prices]
  );
  // 진행 중이면 포트폴리오 행 아래에, 벗어난 개수는 비중 목록 위 정렬 줄 왼쪽에.
  const breachedCount =
    !inProgress && result?.drift.hasBreach ? result.drift.breachedRows.length : 0;
  // 판정한 결과가 있을 때만 "모두 기준 안" — 시세를 모르거나 값을 매길 게 없으면(result null) 말하지 않는다.
  const allInside = !inProgress && result !== null && !result.drift.hasBreach;
  const sortOption = usePreferencesStore((s) => s.portfolioStockSortOption);
  const [sortOpen, setSortOpen] = useState(false);
  // 현금성 자산 행은 정렬과 상관없이 맨 아래.
  const rows: RebalancingGapRow[] = useMemo(
    () =>
      result
        ? [
            ...sortGapRows(result.summary.rows, sortOption, portfolio.driftMode),
            ...(result.summary.cashRow ? [result.summary.cashRow] : []),
          ]
        : [],
    [result, sortOption, portfolio.driftMode]
  );
  const cashRow = result?.summary.cashRow;

  return (
    <>
      <List>
        <ListButtonItem
          onClick={() => push("PortfolioDetail", { id: portfolio.id })}
          prefix={<PortfolioPlantAvatar portfolio={portfolio} size={40} />}
          title={<span className="t5-bold block truncate">{portfolio.name}</span>}
          detail={
            inProgress ? (
              <span className="t3-regular text-fg-positive">
                {m.accounts_list_row_in_progress()}
              </span>
            ) : undefined
          }
          suffix={<Icon svg={<IconChevronRightLine />} size="x4" color="fg.neutralSubtle" />}
        />
      </List>
      {portfolio.allocations.length === 0 ? (
        <EmptyLine>{m.rebalancing_detail_no_targets_title()}</EmptyLine>
      ) : !pricesKnown ? (
        <EmptyLine>{m.rebalancing_account_prices_needed_for_weights()}</EmptyLine>
      ) : (
        <>
          <TabToolbar
            meta={
              breachedCount > 0 ? (
                <span className="text-fg-warning">
                  {m.accounts_detail_portfolio_outside({ count: breachedCount })}
                </span>
              ) : allInside ? (
                m.accounts_detail_portfolio_all_inside()
              ) : undefined
            }
          >
            <ActionButton
              variant="ghost"
              size="small"
              bleedX="asPadding"
              onClick={() => setSortOpen(true)}
            >
              {sortOptionLabel(weightSortOptions(), sortOption)}
              <Icon svg={<IconChevronDownSmallLine />} />
            </ActionButton>
          </TabToolbar>
          <List>
            {rows.map((row) => (
              <ListItem
                key={row.allocationId}
                title={
                  row === cashRow
                    ? m.accounts_detail_cash_label()
                    : row.name || m.rebalancing_task_unnamed()
                }
                detail={<PercentLine row={row} />}
                suffix={<DriftValue row={row} rule={portfolio} />}
              />
            ))}
          </List>
        </>
      )}
      <div className="px-x4 pt-x3">
        <ActionButton
          variant={inProgress || breachedCount > 0 ? "neutralSolid" : "neutralWeak"}
          size="medium"
          className="w-full"
          onClick={() =>
            inProgress
              ? push("RebalancingSession", { id: inProgress.id })
              : push("RebalancingDetail", { id: account.id })
          }
        >
          {inProgress
            ? m.rebalancing_account_in_progress_action()
            : m.portfolios_detail_rule_go_rebalance()}
        </ActionButton>
      </div>
      <SortSheet
        open={sortOpen}
        onOpenChange={setSortOpen}
        title={m.portfolios_detail_stocks_sort_title()}
        options={weightSortOptions()}
        value={sortOption}
        onChange={(option) => void savePreferences({ portfolioStockSortOption: option })}
      />
    </>
  );
}

function NotLinked({
  account,
  portfolios,
}: {
  account: InvestmentItem;
  portfolios: PortfolioItem[];
}) {
  const [picking, setPicking] = useState(false);
  const { push } = useFlow();
  // 포트폴리오가 하나도 없으면 고를 것이 없다 — 이 계좌를 골라 둔 채 포트폴리오 만들기로 간다.
  const createLinked = () => push("PortfolioNew", { account: account.id });
  return (
    <>
      <EmptyLine>{m.rebalancing_detail_no_portfolio_title()}</EmptyLine>
      <div className="px-x4">
        <ActionButton
          variant="neutralWeak"
          size="medium"
          className="w-full"
          onClick={portfolios.length > 0 ? () => setPicking(true) : createLinked}
        >
          {portfolios.length > 0
            ? m.accounts_detail_portfolio_link()
            : m.accounts_detail_portfolio_create()}
        </ActionButton>
      </div>
      <BottomSheetRoot open={picking} onOpenChange={setPicking}>
        <BottomSheetContent title={m.accounts_detail_portfolio_link()} showHandle>
          <BottomSheetBody>
            <List>
              {portfolios.map((p) => {
                // 이 계좌에 포트폴리오에 없는 종목이 있으면 연결할 수 없다.
                const outside = stocksOutsidePortfolio(account, p.allocations).length;
                return (
                  <ListButtonItem
                    key={p.id}
                    prefix={<PortfolioPlantAvatar portfolio={p} size={32} />}
                    title={p.name}
                    detail={
                      outside > 0
                        ? m.portfolios_link_blocked_outside({ count: outside })
                        : undefined
                    }
                    disabled={outside > 0}
                    onClick={() => {
                      linkAccountToPortfolio(p.id, account.id);
                      setPicking(false);
                    }}
                  />
                );
              })}
            </List>
          </BottomSheetBody>
        </BottomSheetContent>
      </BottomSheetRoot>
    </>
  );
}
