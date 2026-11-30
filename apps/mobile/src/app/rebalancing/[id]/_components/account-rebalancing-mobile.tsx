"use client";

import { Fragment, useMemo, useState } from "react";
import { BottomAction } from "@mobile/components/mobile/bottom-action";
import { MoneyField } from "@mobile/components/mobile/money-field";
import { PriceAsOfBanner } from "@mobile/components/mobile/price-as-of-banner";
import { useStockPriceStore } from "@mobile/features/investments/stores/stock-price-store";
import type { InvestmentItem, StockHolding } from "@mobile/features/investments/types/types";
import { stockPriceKey, useStockPrices } from "@mobile/features/investments/utils/use-stock-prices";
import type { PortfolioItem } from "@mobile/features/portfolio/types/types";
import { buildAllocationColors } from "@mobile/features/portfolio/utils/allocation-colors";
import { computeActualAllocation } from "@mobile/features/portfolio/utils/compute-actual-allocation";
import {
  computeDriftAlert,
  type DriftAlert,
  type DriftRule,
  isDriftBreached,
} from "@mobile/features/portfolio/utils/compute-drift-alert";
import {
  computeRebalancingGap,
  portfolioStockValue,
  type RebalancingGapRow,
  type RebalancingSummary,
} from "@mobile/features/portfolio/utils/compute-rebalancing-gap";
import {
  describeDriftRule,
  driftPercent,
  driftUnit,
  formatDriftPercent,
} from "@mobile/features/portfolio/utils/drift-percent";
import { sumCash } from "@mobile/features/portfolio/utils/linked-portfolio-status";
import { OutsideHoldingsNotice } from "@mobile/features/rebalancing/components/outside-holdings-notice";
import { RebalancingTaskList } from "@mobile/features/rebalancing/components/rebalancing-task-list";
import { UnpricedStocksNotice } from "@mobile/features/rebalancing/components/unpriced-stocks-notice";
import { useRebalancingStore } from "@mobile/features/rebalancing/stores/rebalancing-store";
import type { RebalancingTask } from "@mobile/features/rebalancing/types/types";
import { buildRebalancingTasks } from "@mobile/features/rebalancing/utils/build-rebalancing-tasks";
import { holdingQuantityFor } from "@mobile/features/rebalancing/utils/holding-quantity";
import { holdingsOutsidePortfolio } from "@mobile/features/rebalancing/utils/holdings-outside-portfolio";
import {
  type PlannedTradeValues,
  plannedTradeValues,
} from "@mobile/features/rebalancing/utils/planned-trade-values";
import { findInProgressForAccount } from "@mobile/features/rebalancing/utils/rebalancing-session";
import { sortRebalancingTasks } from "@mobile/features/rebalancing/utils/sort-rebalancing-tasks";
import {
  findUnpricedStocks,
  type RebalancingStartBlock,
  rebalancingStartBlock,
  type UnpricedStock,
} from "@mobile/features/rebalancing/utils/start-block";
import { useCopyVersion } from "@mobile/lib/live-copy";
import { usePreferencesStore } from "@mobile/lib/preferences-store";
import { cn } from "@mobile/lib/utils";
import { ActionButton } from "@mobile/seed-design/ui/action-button";
import { List, ListItem } from "@mobile/seed-design/ui/list";
import { ListHeader } from "@mobile/seed-design/ui/list-header";
import {
  formatSignedWon,
  formatWithCommas,
  numberToKorean,
  parseNumericString,
} from "@mobile/utils/number-format";
import { Divider } from "@seed-design/react";
import { m } from "@seedbook/domain/copy";
import { useFlow } from "@stackflow/react";
import { StartRebalancingSheet } from "./start-rebalancing-sheet";

/** 포트폴리오 밖 종목·현금의 점 색 (종목 색은 `buildAllocationColors`). */
const OTHER_HOLDING_COLOR = "var(--seed-color-palette-gray-600)";
const CASH_COLOR = "var(--seed-color-palette-gray-400)";

/**
 * 리밸런싱 단계. 정보가 한 화면에 몰리지 않게 둘로 나눈다.
 * - `status`: 이격 기준을 넘은 종목 (왜 리밸런싱하는지) → "리밸런싱 계산"
 * - `plan`: 거래 가능 금액과 권장 매매 (금액을 바꾸면 매매가 바로 바뀐다) → "리밸런싱 시작"
 */
export type RebalancingStep = "status" | "plan";

/**
 * 계좌 하나를 대상으로 한 리밸런싱. 포트폴리오가 여러 계좌에 연결돼 있어도 이 계좌의
 * 보유만으로 목표 비중을 맞춘다. 계산은 데스크탑 `PortfolioComparison` 과 같은 util 을
 * 쓰고, 표 대신 종목별 리스트 행으로 보여준다.
 */
export function AccountRebalancingMobile({
  portfolio,
  account,
  step,
}: {
  portfolio: PortfolioItem;
  account: InvestmentItem;
  step: RebalancingStep;
}) {
  useCopyVersion();
  const holdings = useMemo(() => account.holdings ?? [], [account.holdings]);
  const { prices } = useStockPrices(holdings);
  const outsideHoldings = useMemo(
    () => holdingsOutsidePortfolio(account, portfolio, prices),
    [account, portfolio, prices]
  );
  // 아직 보유하지 않은 목표 종목도 할 일의 예상 수량을 적으려면 시세가 필요하다.
  const allocationHoldings = useMemo(
    () => portfolio.allocations.map(allocationAsHolding),
    [portfolio.allocations]
  );
  const { prices: allocationPrices } = useStockPrices(allocationHoldings);

  const colors = useMemo(
    () => buildAllocationColors(portfolio.allocations.length),
    [portfolio.allocations.length]
  );
  const colorMap = useMemo(() => {
    const m = new Map<string, string>();
    portfolio.allocations.forEach((a, i) =>
      m.set(stockPriceKey(a.market, a.ticker), colors[i] ?? OTHER_HOLDING_COLOR)
    );
    return m;
  }, [portfolio.allocations, colors]);

  const actual = useMemo(() => computeActualAllocation([account], prices), [account, prices]);
  // 예수금도 리밸런싱 대상 (목표 0원 — 목표 비중대로 모두 투자).
  const cashBalance = useMemo(() => sumCash(account), [account]);
  // 거래 가능 금액 — 기본은 현금성 자산. 고치기 전(null)에는 현금성 자산을 따라간다. 수수료 등으로
  // 남겨 둘 돈이 있으면 줄이고, 더 넣을 돈이 있으면 늘린다. 그 차이가 cashDelta 다.
  const [tradableDraft, setTradableDraft] = useState<string | null>(null);
  const tradableInput = tradableDraft ?? formatWithCommas(cashBalance);
  const parsedTradable = parseNumericString(tradableInput);
  const tradable = Number.isFinite(parsedTradable) ? parsedTradable : 0;
  const cashDelta = tradable - cashBalance;
  const summary = useMemo(
    () =>
      computeRebalancingGap(
        portfolio.allocations,
        actual.perStock,
        // 기준 금액은 포트폴리오 종목만 — 목표에 없는 보유 종목은 리밸런싱에서 제외한다.
        portfolioStockValue(portfolio.allocations, actual.perStock),
        cashDelta,
        { cashBalance }
      ),
    [portfolio.allocations, actual.perStock, cashDelta, cashBalance]
  );
  // 권장 매매 목록과 "리밸런싱 시작" 이 같은 스냅샷을 쓰도록 여기서 한 번 만든다.
  const tasks = useMemo(
    () => buildRebalancingTasks(summary, allocationPrices, account.id),
    [summary, allocationPrices, account.id]
  );
  // 행 금액과 총 매수·총 매도는 할 일의 수량 × 시작 시점 가격 — 진행 중 화면과 같은 기준.
  const tradeValues = useMemo(() => plannedTradeValues(tasks), [tasks]);
  // 진행 중 단계와 같은 순서 (팔기 → 사기, 그 안에서 고른 정렬) — 미리 본 순서대로 하나씩 하게 된다.
  const sort = usePreferencesStore((s) => s.rebalancingTaskSort);
  const orderedTasks = useMemo(
    () => sortRebalancingTasks(tasks, sort, (task) => holdingQuantityFor(holdings, task)),
    [tasks, sort, holdings]
  );
  const isEmpty = actual.totalStockValue === 0 && tradable === 0;
  // 시세를 모르면 보유해도 0원으로 계산돼 권장 매매가 크게 틀린다 — 시작을 막고 계산도 보이지 않는다.
  const priceEntries = useStockPriceStore((s) => s.entries);
  const priceErrors = useStockPriceStore((s) => s.errors);
  const unpriced = useMemo(
    () => findUnpricedStocks(portfolio.allocations, { entries: priceEntries, errors: priceErrors }),
    [portfolio.allocations, priceEntries, priceErrors]
  );
  const pricesKnown = unpriced.length === 0;
  const hasInProgress = useRebalancingStore(
    (s) => findInProgressForAccount(s.sessions, account.id) !== undefined
  );
  const drift = useMemo(() => computeDriftAlert(summary, portfolio), [summary, portfolio]);

  return (
    // 카드 대신 한 장의 표면 위에 섹션을 이어 붙이고 디바이더로 구분한다.
    <div>
      <PriceAsOfBanner prices={prices} />
      {/* 목표에 없는 종목은 리밸런싱으로 맞출 수 없다 — 시작 전에 정리하도록 막는다. */}
      {step === "status" && outsideHoldings.length > 0 && (
        <div className="px-x4 pt-x4">
          <OutsideHoldingsNotice holdings={outsideHoldings} blocking />
        </div>
      )}
      {step === "status" && unpriced.some((stock) => stock.reason !== "loading") && (
        <div className="px-x4 pt-x4">
          <UnpricedStocksNotice stocks={unpriced} blocking={!hasInProgress} />
        </div>
      )}
      {step === "status" &&
        (pricesKnown ? (
          <div className="pb-x4">
            <DriftRows drift={drift} summary={summary} colorMap={colorMap} rule={portfolio} />
          </div>
        ) : (
          <p className="t4-regular text-fg-neutral-subtle px-x4 py-x6 text-center">
            {m.rebalancing_account_prices_needed_for_weights()}
          </p>
        ))}

      {step === "plan" && (
        <>
          <section className="flex flex-col gap-x2 px-x4 py-x4">
            <h2 className="t5-bold">{m.rebalancing_account_tradable_title()}</h2>
            <MoneyField
              ariaLabel={m.rebalancing_account_tradable_title()}
              value={tradableInput}
              onValueChange={setTradableDraft}
              hints={
                tradable === cashBalance
                  ? [m.rebalancing_account_tradable_all_cash()]
                  : [
                      m.rebalancing_account_tradable_cash({
                        amount: numberToKorean(cashBalance) || formatSignedWon(cashBalance),
                      }),
                      <ActionButton
                        key="reset"
                        variant="ghost"
                        size="xsmall"
                        bleed="asPadding"
                        fontWeight="medium"
                        onClick={() => setTradableDraft(null)}
                      >
                        {m.rebalancing_account_tradable_reset()}
                      </ActionButton>,
                    ]
              }
            />
            {tradable < 0 && (
              // 주문가능금액이 모자란 채로 매수해 현금이 마이너스(미수)다 — 기준 금액에서 빠져 매도로 메운다.
              <p className="t3-regular text-fg-critical">{m.rebalancing_account_negative_cash()}</p>
            )}
          </section>

          <Divider />

          {!pricesKnown ? (
            <p className="t4-regular text-fg-neutral-subtle px-x4 py-x6 text-center">
              {m.rebalancing_account_prices_needed_for_plan()}
            </p>
          ) : isEmpty ? (
            <p className="t4-regular text-fg-neutral-subtle px-x4 py-x6 text-center">
              {m.rebalancing_account_empty()}
            </p>
          ) : (
            <TradeSections tasks={orderedTasks} values={tradeValues} />
          )}
        </>
      )}

      <StartRebalancingSection
        account={account}
        portfolio={portfolio}
        summary={summary}
        tasks={tasks}
        unpriced={unpriced}
        hasOutsideHoldings={outsideHoldings.length > 0}
        step={step}
      />
    </div>
  );
}

function allocationAsHolding(a: PortfolioItem["allocations"][number]): StockHolding {
  return {
    id: a.id,
    market: a.market,
    ticker: a.ticker,
    name: a.name,
    quantity: 0,
  };
}

/**
 * 지금 계산된 권장 매매를 할 일 목록으로 만들어 리밸런싱을 시작한다. 계좌에 진행 중인
 * 리밸런싱이 있으면 새로 만들지 않고 그쪽으로 보낸다 (한 계좌에 하나씩).
 */
function StartRebalancingSection({
  account,
  portfolio,
  summary,
  tasks,
  unpriced,
  hasOutsideHoldings,
  step,
}: {
  account: InvestmentItem;
  portfolio: PortfolioItem;
  summary: RebalancingSummary;
  tasks: RebalancingTask[];
  /** 시세를 모르는 (받는 중 포함) 종목이 있으면 막는다 — 가격 없이 할 일이 스냅샷되지 않도록. */
  unpriced: UnpricedStock[];
  /** 계좌에 포트폴리오에 없는 종목이 있으면 시작을 막는다. */
  hasOutsideHoldings: boolean;
  /** `status` 는 다음 단계(`plan`)로, `plan` 은 확인 뒤 리밸런싱을 시작한다. */
  step: RebalancingStep;
}) {
  const inProgress = useRebalancingStore((s) => findInProgressForAccount(s.sessions, account.id));
  const startRebalancing = useRebalancingStore((s) => s.startRebalancing);
  const { replace, push, pop } = useFlow();
  const [confirming, setConfirming] = useState(false);

  const block = rebalancingStartBlock({ hasOutsideHoldings, unpriced, taskCount: tasks.length });

  if (inProgress) {
    return (
      <BottomAction>
        <p className="t3-regular text-fg-neutral-subtle">
          {m.rebalancing_account_in_progress_notice()}
        </p>
        <ActionButton
          size="large"
          className="w-full"
          onClick={() => replace("RebalancingSession", { id: inProgress.id })}
        >
          {m.rebalancing_account_in_progress_action()}
        </ActionButton>
      </BottomAction>
    );
  }

  if (block === "outside-holdings") {
    return (
      <BottomAction>
        <p className="t3-regular text-fg-neutral-subtle">{blockMessage(block)}</p>
        <ActionButton
          size="large"
          variant="neutralSolid"
          className="w-full"
          onClick={() => push("AccountDetail", { id: account.id })}
        >
          {m.rebalancing_account_clean_up_holdings()}
        </ActionButton>
      </BottomAction>
    );
  }

  if (block === "prices-missing" || block === "prices-failed") {
    return (
      <UnpricedStartAction
        block={block}
        unpriced={unpriced}
        onEditPortfolio={() => push("PortfolioDetail", { id: portfolio.id })}
      />
    );
  }

  if (step === "status") {
    return (
      <BottomAction>
        {block && <p className="t3-regular text-fg-neutral-subtle">{blockMessage(block)}</p>}
        <ActionButton
          size="large"
          className="w-full"
          disabled={block !== null}
          loading={block === "prices-loading"}
          onClick={() => push("RebalancingPlan", { id: account.id })}
        >
          {m.rebalancing_account_calculate()}
        </ActionButton>
      </BottomAction>
    );
  }

  return (
    <BottomAction>
      {block && <p className="t3-regular text-fg-neutral-subtle">{blockMessage(block)}</p>}
      <ActionButton
        size="large"
        className="w-full"
        disabled={block !== null}
        loading={block === "prices-loading"}
        onClick={() => setConfirming(true)}
      >
        {m.rebalancing_account_start()}
      </ActionButton>
      {/* 추천이 아니라는 것·씨드북은 매매하지 않는다는 것·수수료와 세금을 확인받고 시작한다. */}
      <StartRebalancingSheet
        open={confirming}
        onOpenChange={setConfirming}
        onStart={() => {
          setConfirming(false);
          const id = startRebalancing({
            portfolioId: portfolio.id,
            portfolioName: portfolio.name,
            accounts: [
              {
                accountId: account.id,
                accountName: account.accountName,
                cashDelta: summary.cashDelta,
                result: null,
              },
            ],
            tasks,
          });
          // 현황·계산 화면은 스택에서 빼고 할 일 목록으로 바꾼다.
          pop({ animate: false });
          replace("RebalancingSession", { id });
        }}
      />
    </BottomAction>
  );
}

function blockMessage(block: RebalancingStartBlock): string {
  switch (block) {
    case "outside-holdings":
      return m.rebalancing_account_block_outside_holdings();
    case "prices-missing":
      return m.rebalancing_account_block_prices_missing();
    case "prices-failed":
      return m.rebalancing_account_block_prices_failed();
    case "prices-loading":
      return m.rebalancing_account_block_prices_loading();
    case "no-trades":
      return m.rebalancing_account_block_no_trades();
  }
}

/**
 * 시세를 몰라 시작할 수 없을 때의 다음 행동. 일시 실패면 다시 확인이, 서버에도 시세가 없으면
 * 포트폴리오 수정이 먼저다. 둘 다 언제나 할 수 있게 둔다.
 */
function UnpricedStartAction({
  block,
  unpriced,
  onEditPortfolio,
}: {
  block: "prices-missing" | "prices-failed";
  unpriced: UnpricedStock[];
  onEditPortfolio: () => void;
}) {
  const refreshPrices = useStockPriceStore((s) => s.refreshPrices);
  const checking = useStockPriceStore((s) => unpriced.some((stock) => s.inFlight[stock.key]));
  const recheck = {
    children: m.rebalancing_account_recheck_prices(),
    loading: checking,
    onClick: () => refreshPrices(requestableKeys(unpriced)),
  };
  const edit = { children: m.rebalancing_account_edit_portfolio(), onClick: onEditPortfolio };
  const [primary, secondary] = block === "prices-missing" ? [edit, recheck] : [recheck, edit];

  return (
    <BottomAction>
      <p className="t3-regular text-fg-neutral-subtle">{blockMessage(block)}</p>
      <ActionButton size="large" variant="neutralSolid" className="w-full" {...primary} />
      <ActionButton size="large" variant="neutralWeak" className="w-full" {...secondary} />
    </BottomAction>
  );
}

/** 종목을 고르지 않은 항목은 물을 시세가 없다. */
function requestableKeys(unpriced: UnpricedStock[]): string[] {
  return unpriced
    .map((stock) => stock.key)
    .filter((key) => !key.startsWith(":") && !key.endsWith(":"));
}

/** "목표 30.0% · 현재 36.2%". 이격은 행 오른쪽에 따로 둔다 (`DriftValue`). */
function PercentLine({ row }: { row: RebalancingGapRow }) {
  return (
    <span className="tabular-nums">
      {m.rebalancing_account_percent_line({
        target: row.targetPercent.toFixed(1),
        actual: row.actualPercent.toFixed(1),
      })}
    </span>
  );
}

/**
 * 이격률 "+20.7%". 포트폴리오의 계산 방식(`driftMode`)을 따르고 목표보다 많으면 +.
 * 부호와 상관없이 경고 색으로 보여주고, 이격 기준을 넘으면 굵게.
 */
function DriftValue({ row, rule }: { row: RebalancingGapRow; rule: DriftRule }) {
  return (
    <span
      className={cn(
        "t4-regular tabular-nums text-fg-warning",
        isDriftBreached(row, rule) && "font-bold"
      )}
    >
      {formatDriftPercent(driftPercent(row, rule.driftMode), driftUnit(row, rule.driftMode))}
    </span>
  );
}

/**
 * 이격 기준을 넘은 종목을 먼저 보여주고, 맨 아래 "나머지 N개 보기" 로 기준 안의 종목과
 * 예수금(거래 가능 금액)을 펼친다.
 */
function DriftRows({
  drift,
  summary,
  colorMap,
  rule,
}: {
  drift: DriftAlert;
  summary: RebalancingSummary;
  colorMap: Map<string, string>;
  rule: DriftRule;
}) {
  const [expanded, setExpanded] = useState(false);
  const cashRow = summary.cashRow;
  const allRows = cashRow ? [...summary.rows, cashRow] : summary.rows;
  const breached = drift.breachedRows;
  const withinRows = allRows.filter((row) => !breached.includes(row));

  const renderRow = (row: RebalancingGapRow) => {
    const isCash = row === cashRow;
    const color = isCash
      ? CASH_COLOR
      : (colorMap.get(stockPriceKey(row.market, row.ticker)) ?? OTHER_HOLDING_COLOR);
    return (
      <ListItem
        key={row.allocationId}
        prefix={
          <span className="size-x2_5 block rounded-full" style={{ backgroundColor: color }} />
        }
        title={
          isCash ? m.rebalancing_account_tradable_title() : row.name || m.rebalancing_task_unnamed()
        }
        detail={<PercentLine row={row} />}
        suffix={<DriftValue row={row} rule={rule} />}
      />
    );
  };

  return (
    <div className="flex flex-col">
      {/* 1단계는 이 목록이 전부라, 무엇을 보는 화면인지 제목으로 크게 알린다. */}
      <div className="flex flex-col gap-x1 px-x4 pt-x5 pb-x3">
        <h2 className="t7-bold">
          {breached.length === 0
            ? m.rebalancing_account_drift_all_within()
            : m.rebalancing_account_drift_breached({ count: breached.length })}
        </h2>
        <p className="t4-regular text-fg-neutral-subtle">
          {m.rebalancing_account_drift_rule({ rule: describeDriftRule(rule) })}
        </p>
      </div>
      {breached.length > 0 && <List>{breached.map(renderRow)}</List>}
      {expanded && withinRows.length > 0 && (
        <>
          <ListHeader>{m.rebalancing_account_drift_within_header()}</ListHeader>
          <List>{withinRows.map(renderRow)}</List>
        </>
      )}
      {withinRows.length > 0 && (
        <div className="px-x4 pt-x2">
          <ActionButton
            variant="neutralWeak"
            size="medium"
            className="w-full"
            aria-expanded={expanded}
            onClick={() => setExpanded((v) => !v)}
          >
            {expanded
              ? m.rebalancing_account_drift_fold()
              : m.rebalancing_account_drift_show_rest({ count: withinRows.length })}
          </ActionButton>
        </div>
      )}
    </div>
  );
}

/**
 * 권장 매매를 팔기 → 사기 두 묶음으로 — 하는 순서대로, 묶음마다 건수와 총 금액을 머리에 둔다.
 * 행은 진행 중 화면과 같고 순서도 같다 — 시작하면 이 목록이 그대로 할 일이 된다.
 * 총 금액은 행 금액을 더한 값 (`plannedTradeValues`).
 */
function TradeSections({
  tasks,
  values,
}: {
  tasks: RebalancingTask[];
  values: PlannedTradeValues;
}) {
  const buys = tasks.filter((task) => task.action === "buy");
  const sells = tasks.filter((task) => !buys.includes(task));
  const sections = [
    {
      key: "sell",
      label: m.rebalancing_task_sell(),
      tasks: sells,
      total: values.totalSell,
      tone: "text-fg-critical",
    },
    {
      key: "buy",
      label: m.rebalancing_task_buy(),
      tasks: buys,
      total: values.totalBuy,
      tone: "text-fg-positive",
    },
  ].filter((section) => section.tasks.length > 0);
  return (
    <>
      {sections.map((section, i) => (
        <Fragment key={section.key}>
          {i > 0 && <Divider />}
          <section className="pb-x2">
            {/* SEED 목록 머리 — 묶음 이름·건수 왼쪽, 묶음의 총 금액 오른쪽. */}
            <ListHeader
              as="h2"
              variant="boldSolid"
              className="flex items-baseline justify-between gap-x2"
            >
              <span>
                {section.label}{" "}
                <span className="text-fg-neutral-subtle tabular-nums">
                  {m.rebalancing_plan_section_count({ count: String(section.tasks.length) })}
                </span>
              </span>
              <span className={cn("tabular-nums", section.tone)}>
                {m.rebalancing_plan_section_total({ total: formatWithCommas(section.total) })}
              </span>
            </ListHeader>
            <RebalancingTaskList tasks={section.tasks} mode="plan" />
          </section>
        </Fragment>
      ))}
    </>
  );
}
