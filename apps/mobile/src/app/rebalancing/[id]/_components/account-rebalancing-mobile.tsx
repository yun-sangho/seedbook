"use client";

import { useMemo, useState } from "react";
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
  formatDriftPercent,
} from "@mobile/features/portfolio/utils/drift-percent";
import { sumCash } from "@mobile/features/portfolio/utils/linked-portfolio-status";
import { OutsideHoldingsNotice } from "@mobile/features/rebalancing/components/outside-holdings-notice";
import { UnpricedStocksNotice } from "@mobile/features/rebalancing/components/unpriced-stocks-notice";
import { useRebalancingStore } from "@mobile/features/rebalancing/stores/rebalancing-store";
import type { RebalancingTask } from "@mobile/features/rebalancing/types/types";
import { buildRebalancingTasks } from "@mobile/features/rebalancing/utils/build-rebalancing-tasks";
import { holdingsOutsidePortfolio } from "@mobile/features/rebalancing/utils/holdings-outside-portfolio";
import {
  type PlannedTradeValues,
  plannedTradeValues,
} from "@mobile/features/rebalancing/utils/planned-trade-values";
import { findInProgressForAccount } from "@mobile/features/rebalancing/utils/rebalancing-session";
import {
  findUnpricedStocks,
  type RebalancingStartBlock,
  rebalancingStartBlock,
  type UnpricedStock,
} from "@mobile/features/rebalancing/utils/start-block";
import { cn } from "@mobile/lib/utils";
import { ActionButton } from "@mobile/seed-design/ui/action-button";
import {
  AlertDialogAction,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogRoot,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@mobile/seed-design/ui/alert-dialog";
import { Badge } from "@mobile/seed-design/ui/badge";
import { List, ListItem } from "@mobile/seed-design/ui/list";
import { ListHeader } from "@mobile/seed-design/ui/list-header";
import {
  formatSignedWon,
  formatWithCommas,
  numberToKorean,
  parseNumericString,
} from "@mobile/utils/number-format";
import { Divider, ResponsivePair } from "@seed-design/react";
import { useFlow } from "@stackflow/react";

const OTHER_HOLDING_COLOR = "#94a3b8";
const CASH_COLOR = "#e2e8f0";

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
      m.set(stockPriceKey(a.market, a.ticker), colors[i] ?? "#3b82f6")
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
    () => buildRebalancingTasks(summary, allocationPrices),
    [summary, allocationPrices]
  );
  // 행 금액과 총 매수·총 매도는 할 일의 수량 × 시작 시점 가격 — 진행 중 화면과 같은 기준.
  const tradeValues = useMemo(() => plannedTradeValues(tasks), [tasks]);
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
            종목 시세를 모두 알아야 비중을 계산할 수 있어요.
          </p>
        ))}

      {step === "plan" && (
        <>
          <section className="flex flex-col gap-x2 px-x4 py-x4">
            <h2 className="t5-bold">거래 가능 금액</h2>
            <MoneyField
              ariaLabel="거래 가능 금액"
              value={tradableInput}
              onValueChange={setTradableDraft}
              hints={
                tradable === cashBalance
                  ? ["현금성 자산 전부"]
                  : [
                      `현금성 자산 ${numberToKorean(cashBalance) || formatSignedWon(cashBalance)}`,
                      <button
                        key="reset"
                        type="button"
                        className="text-fg-neutral-muted underline underline-offset-2"
                        onClick={() => setTradableDraft(null)}
                      >
                        되돌리기
                      </button>,
                    ]
              }
            />
            {tradable < 0 && (
              // 주문가능금액이 모자란 채로 매수해 현금이 마이너스(미수)다 — 기준 금액에서 빠져 매도로 메운다.
              <p className="t3-regular text-fg-critical">
                현금이 마이너스(미수)예요. 그만큼 매수는 줄이고 매도는 늘려 계산해요.
              </p>
            )}
          </section>

          <Divider />

          {!pricesKnown ? (
            <p className="t4-regular text-fg-neutral-subtle px-x4 py-x6 text-center">
              종목 시세를 모두 알아야 계산할 수 있어요.
            </p>
          ) : isEmpty ? (
            <p className="t4-regular text-fg-neutral-subtle px-x4 py-x6 text-center">
              이 계좌에 보유 종목과 거래 가능 금액이 없습니다. 종목을 추가하거나 거래 가능 금액을
              입력하세요.
            </p>
          ) : (
            <section className="py-x4">
              <div className="flex items-center gap-x2 px-x4 pb-x3">
                <h2 className="t5-bold">계산 결과</h2>
              </div>
              <SummaryGrid
                className="pt-0"
                items={[
                  { label: "총 매수", value: tradeValues.totalBuy, tone: "buy" },
                  { label: "총 매도", value: tradeValues.totalSell, tone: "sell" },
                ]}
              />
              <TradeRows tasks={tasks} values={tradeValues} colorMap={colorMap} />
            </section>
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
    currency: a.currency,
    quantity: 0,
    memo: "",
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

  const block = rebalancingStartBlock({ hasOutsideHoldings, unpriced, taskCount: tasks.length });

  if (inProgress) {
    return (
      <BottomAction>
        <p className="t3-regular text-fg-neutral-subtle">
          이 계좌에 진행 중인 리밸런싱이 있어요. 먼저 마치거나 삭제한 뒤 새로 시작할 수 있어요.
        </p>
        <ActionButton
          size="large"
          className="w-full"
          onClick={() => replace("RebalancingSession", { id: inProgress.id })}
        >
          진행 중인 리밸런싱 보기
        </ActionButton>
      </BottomAction>
    );
  }

  if (block === "outside-holdings") {
    return (
      <BottomAction>
        <p className="t3-regular text-fg-neutral-subtle">{BLOCK_MESSAGE[block]}</p>
        <ActionButton
          size="large"
          variant="neutralSolid"
          className="w-full"
          onClick={() => push("AccountDetail", { id: account.id })}
        >
          계좌에서 종목 정리하기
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
        {block && <p className="t3-regular text-fg-neutral-subtle">{BLOCK_MESSAGE[block]}</p>}
        <ActionButton
          size="large"
          className="w-full"
          disabled={block !== null}
          loading={block === "prices-loading"}
          onClick={() => push("RebalancingPlan", { id: account.id })}
        >
          리밸런싱 계산
        </ActionButton>
      </BottomAction>
    );
  }

  return (
    <BottomAction>
      {block && <p className="t3-regular text-fg-neutral-subtle">{BLOCK_MESSAGE[block]}</p>}
      {/* 수수료·세금은 계산하지 않는다 — 시작 전에 한 번 알린다. */}
      <AlertDialogRoot>
        <AlertDialogTrigger asChild>
          <ActionButton
            size="large"
            className="w-full"
            disabled={block !== null}
            loading={block === "prices-loading"}
          >
            리밸런싱 시작
          </ActionButton>
        </AlertDialogTrigger>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>리밸런싱을 시작할까요?</AlertDialogTitle>
            <AlertDialogDescription>
              {/* 투자 권유가 아니라 사용자가 정한 목표 비중의 계산 결과라는 것을 시작할 때 한 번 알린다. */}
              내가 정한 목표 비중으로 계산한 결과예요. 매매는 직접 판단해 주세요.
              <br />
              수수료와 세금 때문에 실제 거래 가능 금액과 차이가 있을 수 있어요.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <ResponsivePair gap="x2">
              <AlertDialogAction variant="neutralWeak" size="large">
                취소
              </AlertDialogAction>
              <AlertDialogAction
                variant="neutralSolid"
                size="large"
                onClick={() => {
                  const id = startRebalancing({
                    accountId: account.id,
                    accountName: account.accountName,
                    portfolioId: portfolio.id,
                    portfolioName: portfolio.name,
                    cashDelta: summary.cashDelta,
                    tasks,
                  });
                  // 현황·계산 화면은 스택에서 빼고 할 일 목록으로 바꾼다.
                  pop({ animate: false });
                  replace("RebalancingSession", { id });
                }}
              >
                시작
              </AlertDialogAction>
            </ResponsivePair>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialogRoot>
    </BottomAction>
  );
}

const BLOCK_MESSAGE: Record<RebalancingStartBlock, string> = {
  "outside-holdings": "포트폴리오에 없는 종목을 정리한 뒤 시작할 수 있어요.",
  "prices-missing": "시세를 찾을 수 없는 종목을 바꾸거나 뺀 뒤 시작할 수 있어요.",
  "prices-failed": "시세를 다시 확인한 뒤 시작할 수 있어요.",
  "prices-loading": "시세를 불러오는 중이에요.",
  "no-trades": "지금은 사고팔 종목이 없어요.",
};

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
    children: "시세 다시 확인",
    loading: checking,
    onClick: () => refreshPrices(requestableKeys(unpriced)),
  };
  const edit = { children: "포트폴리오 수정", onClick: onEditPortfolio };
  const [primary, secondary] = block === "prices-missing" ? [edit, recheck] : [recheck, edit];

  return (
    <BottomAction>
      <p className="t3-regular text-fg-neutral-subtle">{BLOCK_MESSAGE[block]}</p>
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
      목표 {row.targetPercent.toFixed(1)}% · 지금 {row.actualPercent.toFixed(1)}%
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
      {formatDriftPercent(driftPercent(row, rule.driftMode))}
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
          <span className="size-[10px] block rounded-full" style={{ backgroundColor: color }} />
        }
        title={isCash ? "거래 가능 금액" : row.name || "(미선택)"}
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
            ? "모든 종목이 정한 비중 안에 있어요"
            : `정한 비중에서 많이 벗어난 종목 ${breached.length}개`}
        </h2>
        <p className="t4-regular text-fg-neutral-subtle">
          {breached.length === 0
            ? `${describeDriftRule(rule)} 벗어나면 여기에 보여요.`
            : `${describeDriftRule(rule)} 벗어난 종목이에요.`}
        </p>
      </div>
      {breached.length > 0 && <List>{breached.map(renderRow)}</List>}
      {expanded && withinRows.length > 0 && (
        <>
          <ListHeader>기준 안의 종목</ListHeader>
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
            {expanded ? "접기" : `나머지 ${withinRows.length}개 보기`}
          </ActionButton>
        </div>
      )}
    </div>
  );
}

/** 숫자 요약. 배경 타일 없이 2열 그리드로만 나열한다. */
function SummaryGrid({
  items,
  className,
}: {
  items: Array<{ label: string; value: number; tone?: "buy" | "sell" }>;
  className?: string;
}) {
  return (
    <div className={cn("grid grid-cols-2 gap-x-x4 gap-y-x3 px-x4 py-x4", className)}>
      {items.map((item) => (
        <div key={item.label}>
          <p className="t3-regular text-fg-neutral-muted">{item.label}</p>
          <p
            className={cn(
              "t5-bold mt-[2px] tabular-nums",
              item.tone === "buy" && "text-fg-positive",
              item.tone === "sell" && "text-fg-critical"
            )}
          >
            {numberToKorean(item.value) || "0원"}
          </p>
        </div>
      ))}
    </div>
  );
}

/**
 * 권장 매매: 사고팔 종목마다 예상 수량과 금액만 보여준다 (매도 → 매수, 권장 금액 큰 순).
 * "리밸런싱 시작" 을 누르면 이 목록이 그대로 할 일이 된다. 금액은 위 합계와 같은 기준
 * (`plannedTradeValues`).
 */
function TradeRows({
  tasks,
  values,
  colorMap,
}: {
  tasks: RebalancingTask[];
  values: PlannedTradeValues;
  colorMap: Map<string, string>;
}) {
  if (tasks.length === 0) return null;
  return (
    <List>
      {tasks.map((task) => (
        <ListItem
          key={task.id}
          prefix={
            <span
              className="size-[10px] block rounded-full"
              style={{
                backgroundColor:
                  colorMap.get(stockPriceKey(task.market, task.ticker)) ?? OTHER_HOLDING_COLOR,
              }}
            />
          }
          title={task.name || task.ticker || "(미선택)"}
          detail={
            task.quantity !== null && (
              <span className="tabular-nums">약 {formatWithCommas(task.quantity)}주</span>
            )
          }
          suffix={
            <div className="flex flex-col items-end gap-x1">
              {/* 진행 중 화면과 같은 표기·모양 */}
              <Badge tone={task.action === "매수" ? "positive" : "critical"} variant="outline">
                {task.action === "매수" ? "사기" : "팔기"}
              </Badge>
              <span className="t3-medium tabular-nums">
                {formatWithCommas(values.byTaskId.get(task.id) ?? task.amount)}원
              </span>
            </div>
          }
        />
      ))}
    </List>
  );
}
