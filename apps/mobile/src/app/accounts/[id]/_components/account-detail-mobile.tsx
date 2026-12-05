import { type CSSProperties, Fragment, useMemo, useState } from "react";
import { IconChevronDownSmallLine, IconPlusLine } from "@karrotmarket/react-monochrome-icon";
import { usePopThenRemove } from "@mobile/app/_stack/use-pop-then-remove";
import { EmptyLine, TabToolbar } from "@mobile/components/mobile/detail-layout";
import { HeaderAction } from "@mobile/components/mobile/header-action";
import { PriceAsOfBanner } from "@mobile/components/mobile/price-as-of-banner";
import { RebalanceMark } from "@mobile/features/garden/components/rebalance-mark";
import {
  defaultCashLabel,
  useInvestmentStore,
} from "@mobile/features/investments/stores/investment-store";
import type { Stock } from "@mobile/features/investments/types/stock";
import type { InvestmentItem } from "@mobile/features/investments/types/types";
import { useAccountValuation } from "@mobile/features/investments/utils/use-account-valuation";
import { stockPriceKey } from "@mobile/features/investments/utils/use-stock-prices";
import { usePortfolioStore } from "@mobile/features/portfolio/stores/portfolio-store";
import { breachedHoldingKeys } from "@mobile/features/portfolio/utils/account-drift";
import { useRebalancingStore } from "@mobile/features/rebalancing/stores/rebalancing-store";
import { findInProgressForAccount } from "@mobile/features/rebalancing/utils/rebalancing-session";
import { useCopyVersion } from "@mobile/lib/live-copy";
import { savePreferences } from "@mobile/lib/preferences";
import { usePreferencesStore } from "@mobile/lib/preferences-store";
import { ActionButton } from "@mobile/seed-design/ui/action-button";
import {
  ChipTabsContent,
  ChipTabsList,
  ChipTabsRoot,
  ChipTabsTrigger,
} from "@mobile/seed-design/ui/chip-tabs";
import { List, ListButtonItem, ListDivider } from "@mobile/seed-design/ui/list";
import { ResultSection } from "@mobile/seed-design/ui/result-section";
import { numberToKorean, parseNumericString } from "@mobile/utils/number-format";
import { Icon } from "@seed-design/react";
import { m } from "@seedbook/domain/copy";
import type { HoldingsSortOption } from "@seedbook/domain/holdings-sort";
import { useFlow } from "@stackflow/react";
import {
  AddHoldingFlow,
  holdingsSortOptions,
  SortSheet,
  sortOptionLabel,
} from "../../_components/investment-sheets";
import { AccountSettingsSheet, EditAmountSheet, EditHoldingSheet } from "./account-edit-sheets";
import { AccountOverview } from "./account-overview";
import { AccountPortfolioTab } from "./account-portfolio-tab";
import { AccountValueRecords } from "./account-value-records";

type Editing =
  | { kind: "initial" }
  | { kind: "cash" }
  | { kind: "settings" }
  | { kind: "holding"; id: string }
  | { kind: "add-holding" }
  | { kind: "holdings-sort" };

type Tab = "holdings" | "portfolio" | "records";

// 보유 종목 행: 위아래 16px, 구분선은 좌우 16px 들여서 (SEED 기본 12px / 전체 폭보다 여유 있게).
const HOLDING_ROW_STYLE: CSSProperties = {
  paddingTop: "var(--seed-dimension-x4)",
  paddingBottom: "var(--seed-dimension-x4)",
};
/** 종목 이름 옆 `!` 크기 — 정원 목록 배지와 같다. */
const HOLDING_MARK_SIZE = 16;
const HOLDING_DIVIDER_STYLE: CSSProperties = {
  marginLeft: "var(--seed-dimension-x4)",
  marginRight: "var(--seed-dimension-x4)",
};

/** 모바일 계좌 상세 (`/accounts/[id]`). */
export function AccountDetailMobile({ id }: { id: string }) {
  useCopyVersion();
  const item = useInvestmentStore((s) => s.investments.find((inv) => inv.id === id));
  const { pop } = useFlow();

  if (!item) {
    return (
      <div
        // seed-ignore: 빈 화면을 세로 가운데 두는 높이 — SEED 에 화면 높이 토큰이 없고, 감싼 화면이 높이를 주지 않아 ResultSection 의 grow 만으로는 채워지지 않는다
        className="flex min-h-[60dvh] flex-col"
      >
        <ResultSection
          title={m.accounts_detail_not_found_title()}
          description={m.common_not_found_description()}
          primaryActionProps={{
            children: m.common_go_back(),
            onClick: () => pop(),
          }}
        />
      </div>
    );
  }

  return <AccountDetailBody item={item} />;
}

function AccountDetailBody({ item }: { item: InvestmentItem }) {
  const [tab, setTab] = useState<Tab>("holdings");
  const [editing, setEditing] = useState<Editing | null>(null);
  // 계좌의 현금 항목 합계를 부르는 이름. 예수금·주문가능금액·CMA 등을 따로 구분하지 않는다.
  const cashLabel = m.accounts_detail_cash_label();

  const updateInvestment = useInvestmentStore((s) => s.updateInvestment);
  const removeInvestment = useInvestmentStore((s) => s.removeInvestment);
  const deleteAccount = usePopThenRemove(() => removeInvestment(item.id));
  const addStockHolding = useInvestmentStore((s) => s.addStockHolding);
  const updateStockHolding = useInvestmentStore((s) => s.updateStockHolding);
  const removeStockHolding = useInvestmentStore((s) => s.removeStockHolding);
  const addCashItem = useInvestmentStore((s) => s.addCashItem);
  const updateCashItem = useInvestmentStore((s) => s.updateCashItem);
  const removeCashItem = useInvestmentStore((s) => s.removeCashItem);
  const holdingsSortOption = usePreferencesStore((s) => s.holdingsSortOption);
  const setHoldingsSortOption = (option: HoldingsSortOption) =>
    void savePreferences({ holdingsSortOption: option });

  const {
    cashItems,
    sortedHoldings,
    prices,
    pricesLoading,
    validHoldingCount,
    stocksTotal,
    cashTotal,
    totalValue,
  } = useAccountValuation(item);

  // 모바일은 현금 항목을 나누지 않고 "현금성 자산" 합계 하나로 다룬다 — 증권사 앱의 예수금과
  // 주문가능금액이 서로 다를 수 있어 둘 중 하나로 부르지 않는다. PC 에서 항목을 여러 개 만들었으면
  // 합계를 고칠 때 첫 항목 하나로 합친다.
  const [firstCash, ...otherCash] = cashItems;

  // 기준을 벗어난 종목 행 이름 옆 `!` (포트폴리오 탭과 같은 계산). 리밸런싱이 진행 중이면 붙이지 않는다.
  const linkedPortfolio = usePortfolioStore((s) =>
    s.portfolios.find((p) => p.accountIds.includes(item.id))
  );
  const inProgress = useRebalancingStore(
    (s) => findInProgressForAccount(s.sessions, item.id) !== undefined
  );
  const breachedKeys = useMemo(
    () => (inProgress ? new Set<string>() : breachedHoldingKeys(item, linkedPortfolio, prices)),
    [inProgress, item, linkedPortfolio, prices]
  );

  const existingHoldingKeys = useMemo(
    () =>
      new Set(
        (item.holdings ?? [])
          .filter((h) => h.market && h.ticker)
          .map((h) => stockPriceKey(h.market, h.ticker))
      ),
    [item.holdings]
  );
  // 연결된 계좌가 더할 수 있는 종목 — 포트폴리오 종목 중 아직 없는 것 (연결이 없으면 검색으로 아무 종목이나).
  const holdingChoices = useMemo(
    () =>
      linkedPortfolio
        ? linkedPortfolio.allocations
            .filter((a) => !existingHoldingKeys.has(stockPriceKey(a.market, a.ticker)))
            // 금액은 모두 원화다 (AGENTS.md "Monetary unit").
            .map(({ market, ticker, name }): Stock => ({ market, ticker, name, currency: "KRW" }))
        : null,
    [linkedPortfolio, existingHoldingKeys]
  );

  const close = () => setEditing(null);
  const sheetProps = (open: boolean) => ({
    open,
    onOpenChange: (next: boolean) => !next && close(),
  });

  const editingHolding =
    editing?.kind === "holding" ? sortedHoldings.find((h) => h.id === editing.id) : undefined;

  const holdingPrice = (market: string, ticker: string) =>
    market && ticker ? (prices.get(stockPriceKey(market, ticker))?.close ?? null) : null;

  const saveCashTotal = (draft: string) => {
    if (firstCash) {
      updateCashItem(item.id, firstCash.id, "amount", draft);
      for (const cash of otherCash) removeCashItem(item.id, cash.id);
    } else {
      const amount = parseNumericString(draft);
      addCashItem(item.id, {
        label: defaultCashLabel(),
        amount: Number.isFinite(amount) ? amount : 0,
      });
    }
  };

  return (
    <div className="pb-x4">
      <PriceAsOfBanner prices={prices} />
      <AccountOverview
        value={totalValue}
        principal={item.principal}
        cashTotal={cashTotal}
        onEditPrincipal={() => setEditing({ kind: "initial" })}
        onEditCash={() => setEditing({ kind: "cash" })}
      />

      <ChipTabsRoot
        value={tab}
        onValueChange={(value) => setTab(value as Tab)}
        variant="neutralSolid"
        size="medium"
      >
        <div className="pt-x3">
          <ChipTabsList>
            <ChipTabsTrigger value="holdings">{m.accounts_detail_tab_holdings()}</ChipTabsTrigger>
            <ChipTabsTrigger value="portfolio">{m.accounts_detail_tab_portfolio()}</ChipTabsTrigger>
            <ChipTabsTrigger value="records">{m.accounts_detail_tab_records()}</ChipTabsTrigger>
          </ChipTabsList>
        </div>

        <ChipTabsContent value="holdings">
          <TabToolbar
            meta={
              [
                validHoldingCount > 0
                  ? m.accounts_detail_holdings_summary({
                      count: validHoldingCount,
                      value: numberToKorean(stocksTotal),
                    })
                  : null,
                // 가격 기준 시각은 화면 상단 PriceAsOfBanner 가 보여준다.
                pricesLoading ? m.accounts_detail_prices_loading() : null,
              ]
                .filter(Boolean)
                .join(" · ") || undefined
            }
          >
            {sortedHoldings.length > 1 && (
              <ActionButton
                variant="ghost"
                size="small"
                bleedX="asPadding"
                onClick={() => setEditing({ kind: "holdings-sort" })}
              >
                {sortOptionLabel(holdingsSortOptions(), holdingsSortOption)}
                <Icon svg={<IconChevronDownSmallLine />} />
              </ActionButton>
            )}
          </TabToolbar>
          {sortedHoldings.length === 0 ? (
            <EmptyLine>{m.accounts_detail_holdings_empty()}</EmptyLine>
          ) : (
            <List>
              {sortedHoldings.map((h, index) => {
                const price = holdingPrice(h.market, h.ticker);
                const status =
                  !h.market || !h.ticker
                    ? m.accounts_detail_holding_unselected()
                    : price === null
                      ? pricesLoading
                        ? "..."
                        : m.accounts_detail_holding_no_price()
                      : m.accounts_detail_holding_price({ price: price.toLocaleString() });
                const detail = m.accounts_detail_holding_line({
                  quantity: h.quantity.toLocaleString(),
                  status,
                });
                return (
                  <Fragment key={h.id}>
                    {/* 종목 사이에만 구분선 (맨 위·맨 아래 제외). */}
                    {index > 0 && <ListDivider style={HOLDING_DIVIDER_STYLE} />}
                    <ListButtonItem
                      // 종목명 16px medium, 평가액 16px bold (행 가운데 정렬).
                      title={
                        <span className="flex min-w-0 items-center gap-x1">
                          <span className="t5-medium min-w-0 truncate">
                            {h.name || h.ticker || m.accounts_detail_holding_unnamed()}
                          </span>
                          {breachedKeys.has(stockPriceKey(h.market, h.ticker)) && (
                            <RebalanceMark size={HOLDING_MARK_SIZE} />
                          )}
                        </span>
                      }
                      detail={
                        <span className="t4-regular text-fg-neutral-muted mt-x0_5 block">
                          {detail}
                        </span>
                      }
                      suffix={
                        <span className="t5-bold text-fg-neutral tabular-nums">
                          {price !== null
                            ? numberToKorean(price * h.quantity) || m.common_zero_won()
                            : "-"}
                        </span>
                      }
                      alignItems="center"
                      rootProps={{ style: HOLDING_ROW_STYLE }}
                      aria-label={m.accounts_detail_holding_edit_label({
                        name: h.name || h.ticker || m.accounts_detail_holding_fallback_name(),
                      })}
                      onClick={() => setEditing({ kind: "holding", id: h.id })}
                    />
                  </Fragment>
                );
              })}
            </List>
          )}
          {/* 종목 추가는 목록 맨 아래에 둔다 (목록을 다 본 뒤 이어서 추가하는 흐름). 포트폴리오에 연결된
              계좌는 포트폴리오 종목만 더하고 빼지는 못한다 — 포트폴리오와 종목이 늘 맞게. */}
          {(!linkedPortfolio || (holdingChoices?.length ?? 0) > 0) && (
            <div className="flex justify-center pt-x2">
              <ActionButton
                variant="ghost"
                size="medium"
                onClick={() => setEditing({ kind: "add-holding" })}
              >
                <Icon svg={<IconPlusLine />} />
                {m.accounts_detail_add_holding()}
              </ActionButton>
            </div>
          )}
          {linkedPortfolio && (
            <p className="px-x4 pt-x3 t4-regular text-fg-neutral-subtle text-center">
              {m.accounts_detail_holdings_locked({
                portfolio: linkedPortfolio.name || m.portfolios_detail_accounts_other_portfolio(),
              })}
            </p>
          )}
        </ChipTabsContent>

        <ChipTabsContent value="portfolio">
          <AccountPortfolioTab account={item} prices={prices} />
        </ChipTabsContent>

        <ChipTabsContent value="records">
          <AccountValueRecords accountId={item.id} />
        </ChipTabsContent>
      </ChipTabsRoot>

      <HeaderAction>
        <ActionButton
          variant="ghost"
          size="small"
          aria-label={m.accounts_detail_edit_label()}
          onClick={() => setEditing({ kind: "settings" })}
        >
          {m.accounts_detail_edit()}
        </ActionButton>
      </HeaderAction>

      <SortSheet
        {...sheetProps(editing?.kind === "holdings-sort")}
        title={m.accounts_detail_holdings_sort_title()}
        options={holdingsSortOptions()}
        value={holdingsSortOption}
        onChange={setHoldingsSortOption}
      />

      <EditAmountSheet
        key={`initial-${editing?.kind === "initial"}`}
        {...sheetProps(editing?.kind === "initial")}
        title={m.accounts_detail_principal_label()}
        description={m.accounts_detail_principal_description()}
        value={item.principal}
        onSave={(value) => updateInvestment(item.id, "principal", value)}
      />
      <EditAmountSheet
        key={`cash-${editing?.kind === "cash"}`}
        {...sheetProps(editing?.kind === "cash")}
        title={cashLabel}
        description={
          otherCash.length > 0
            ? m.accounts_detail_cash_merge_notice({ count: cashItems.length })
            : m.accounts_detail_cash_description()
        }
        value={cashTotal}
        onSave={saveCashTotal}
        allowNegative
      />
      {editingHolding && (
        <EditHoldingSheet
          key={editingHolding.id}
          {...sheetProps(true)}
          holding={editingHolding}
          price={holdingPrice(editingHolding.market, editingHolding.ticker)}
          onSave={(quantity) => {
            updateStockHolding(item.id, editingHolding.id, "quantity", quantity);
          }}
          // 포트폴리오에 연결된 계좌는 종목을 빼지 못한다 (포트폴리오와 종목이 늘 맞게).
          onDelete={linkedPortfolio ? null : () => removeStockHolding(item.id, editingHolding.id)}
        />
      )}
      <AccountSettingsSheet
        key={`settings-${editing?.kind === "settings"}`}
        {...sheetProps(editing?.kind === "settings")}
        item={item}
        onRename={(name) => updateInvestment(item.id, "accountName", name)}
        onDelete={deleteAccount}
      />
      <AddHoldingFlow
        {...sheetProps(editing?.kind === "add-holding")}
        existingHoldingKeys={existingHoldingKeys}
        choices={holdingChoices}
        onAdd={(stock: Stock, quantity: number) => {
          addStockHolding(item.id, {
            market: stock.market,
            ticker: stock.ticker,
            name: stock.name,
            quantity,
          });
        }}
      />
    </div>
  );
}
