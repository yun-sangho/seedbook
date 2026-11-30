"use client";

import { useMemo, useState } from "react";
import { IconChevronRightLine } from "@karrotmarket/react-monochrome-icon";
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
import { describeDriftRule } from "@mobile/features/portfolio/utils/drift-percent";
import { useRebalancingStore } from "@mobile/features/rebalancing/stores/rebalancing-store";
import { findInProgressForAccount } from "@mobile/features/rebalancing/utils/rebalancing-session";
import { useCopyVersion } from "@mobile/lib/live-copy";
import { ActionButton } from "@mobile/seed-design/ui/action-button";
import {
  BottomSheetBody,
  BottomSheetContent,
  BottomSheetRoot,
} from "@mobile/seed-design/ui/bottom-sheet";
import { List, ListButtonItem, ListItem } from "@mobile/seed-design/ui/list";
import { Icon } from "@seed-design/react";
import { m } from "@seedbook/domain/copy";
import { useFlow } from "@stackflow/react";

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
  const status = inProgress
    ? { text: m.accounts_list_row_in_progress(), className: "text-fg-positive" }
    : result?.drift.hasBreach
      ? {
          text: m.accounts_detail_portfolio_outside({ count: result.drift.breachedRows.length }),
          className: "text-fg-warning",
        }
      : null;
  const rows: RebalancingGapRow[] = result
    ? [...result.summary.rows, ...(result.summary.cashRow ? [result.summary.cashRow] : [])]
    : [];
  const cashRow = result?.summary.cashRow;

  return (
    <>
      <List>
        <ListButtonItem
          onClick={() => push("PortfolioDetail", { id: portfolio.id })}
          prefix={<PortfolioPlantAvatar portfolio={portfolio} size={40} />}
          title={<span className="t5-bold block truncate">{portfolio.name}</span>}
          detail={
            status ? (
              <span className={`t3-regular ${status.className}`}>{status.text}</span>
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
            meta={m.rebalancing_account_drift_rule({ rule: describeDriftRule(portfolio) })}
          />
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
          variant={status ? "neutralSolid" : "neutralWeak"}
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
  const toggleAccountLink = usePortfolioStore((s) => s.toggleAccountLink);
  return (
    <>
      <EmptyLine>{m.rebalancing_detail_no_portfolio_title()}</EmptyLine>
      {portfolios.length > 0 && (
        <div className="px-x4">
          <ActionButton
            variant="neutralWeak"
            size="medium"
            className="w-full"
            onClick={() => setPicking(true)}
          >
            {m.accounts_detail_portfolio_link()}
          </ActionButton>
        </div>
      )}
      <BottomSheetRoot open={picking} onOpenChange={setPicking}>
        <BottomSheetContent title={m.accounts_detail_portfolio_link()} showHandle>
          <BottomSheetBody>
            <List>
              {portfolios.map((p) => (
                <ListButtonItem
                  key={p.id}
                  prefix={<PortfolioPlantAvatar portfolio={p} size={32} />}
                  title={p.name}
                  onClick={() => {
                    toggleAccountLink(p.id, account.id);
                    setPicking(false);
                  }}
                />
              ))}
            </List>
          </BottomSheetBody>
        </BottomSheetContent>
      </BottomSheetRoot>
    </>
  );
}
