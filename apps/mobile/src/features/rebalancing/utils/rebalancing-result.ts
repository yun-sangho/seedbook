import { defaultCashLabel } from "@mobile/features/investments/stores/investment-store";
import type { InvestmentItem } from "@mobile/features/investments/types/types";
import { stockPriceKey } from "@mobile/features/investments/utils/use-stock-prices";
import type { PortfolioAllocation } from "@mobile/features/portfolio/types/types";
import { sumCash } from "@mobile/features/portfolio/utils/linked-portfolio-status";
import { DEFAULT_ACCOUNT_COUNTRY } from "@seedbook/domain";
import type { RebalancingResult, RebalancingSession, RebalancingStock } from "../types/types";
import { applyRebalancingToAccount } from "./apply-rebalancing-to-account";
import { executedPriceOf, sessionAccount } from "./rebalancing-session";

/** 매매 한 건의 보유 수량 변화 (`applyRebalancingToAccount` 의 `holdingChanges`). */
export interface QuantityChange {
  task: { market: string; ticker: string };
  before: number;
  after: number;
}

/**
 * 리밸런싱을 반영한 계좌의 포트폴리오 종목별 수량·변화량·비중 스냅샷.
 * 비중은 리밸런싱 계산과 같은 기준으로 포트폴리오 종목 + 예수금만 분모에 넣는다
 * (포트폴리오 밖 보유 종목은 제외). 가격을 모르는 보유 종목은 비중 null, 분모에서 빠진다.
 */
export function computeRebalancingResult(
  account: InvestmentItem,
  allocations: Pick<PortfolioAllocation, "market" | "ticker" | "name" | "targetPercent">[],
  prices: Map<string, number>,
  changes: QuantityChange[],
  /** `cashBefore`: 반영 전 계좌의 예수금 합 — 결과에 예수금 변화를 보여주려고 함께 남긴다. */
  options: { cashBefore?: number } = {}
): RebalancingResult {
  const changeByKey = new Map<string, number>();
  for (const c of changes) {
    const key = stockPriceKey(c.task.market, c.task.ticker);
    changeByKey.set(key, (changeByKey.get(key) ?? 0) + c.after - c.before);
  }

  const seen = new Set<string>();
  const stocks = allocations.flatMap((allocation) => {
    const key = stockPriceKey(allocation.market, allocation.ticker);
    if (seen.has(key)) return [];
    seen.add(key);

    const held = account.holdings.filter((h) => stockPriceKey(h.market, h.ticker) === key);
    const quantity = held.reduce((sum, h) => sum + h.quantity, 0);
    const price = prices.get(key);
    // 보유하지 않은 종목은 시세를 몰라도 0원이다.
    let value: number | null = null;
    if (quantity === 0) value = 0;
    else if (price !== undefined) value = price * quantity;
    return [
      {
        market: allocation.market,
        ticker: allocation.ticker,
        name: held[0]?.name || allocation.name || allocation.ticker,
        quantity,
        change: changeByKey.get(key) ?? 0,
        value,
        targetPercent: allocation.targetPercent,
      },
    ];
  });

  const cash = sumCash(account);
  const total = stocks.reduce((sum, s) => sum + (s.value ?? 0), cash);
  const percentOf = (value: number | null) =>
    value === null || total <= 0 ? null : (value / total) * 100;

  return {
    holdings: stocks.map(({ value, ...s }) => ({ ...s, percent: percentOf(value) })),
    cash,
    cashPercent: percentOf(cash),
    cashBefore: options.cashBefore ?? cash,
  };
}

/**
 * 완료하며 계좌에 반영할 때 결과 비중에 쓸 가격 (할 일·유지 종목 id → 주당 가격). 매매한 종목은 실제 체결
 * 평균가, 체결하지 않은 매매는 시작 시점 가격, 유지 종목은 지금 시세(`livePrices`, 없으면 시작 시점 가격).
 */
export function resultPricesFor(
  session: RebalancingSession,
  livePrices: ReadonlyMap<string, number>
): Map<string, number> {
  const prices = new Map<string, number>();
  const live = (s: RebalancingStock) => livePrices.get(stockPriceKey(s.market, s.ticker));
  for (const task of session.tasks) {
    const price = executedPriceOf(task) ?? task.price ?? live(task) ?? null;
    if (price !== null) prices.set(task.id, price);
  }
  for (const hold of session.holds) {
    const price = live(hold) ?? hold.price;
    if (price !== null) prices.set(hold.id, price);
  }
  return prices;
}

/**
 * 계좌에 반영한 리밸런싱의 결과 — 시작 스냅샷(종목별 보유 수량·예수금)에 체결을 반영하고(`applyRebalancingToAccount`
 * 와 같은 계산) 반영할 때 적은 가격(`resultPrice`)과 시작 때 목표 비중으로 비중을 낸다. 반영하지 않았으면 null.
 * 종목은 목표 비중이 큰 순.
 */
export function sessionResult(session: RebalancingSession): RebalancingResult | null {
  const account = sessionAccount(session);
  if (!account?.applied) return null;
  const stocks: RebalancingStock[] = [...session.tasks, ...session.holds].sort(
    (a, b) => b.targetPercent - a.targetPercent
  );
  const start: InvestmentItem = {
    id: account.accountId,
    accountName: account.accountName,
    country: DEFAULT_ACCOUNT_COUNTRY,
    accountKind: "other",
    principal: 0,
    color: "",
    holdings: stocks.map((s) => ({
      id: s.id,
      market: s.market,
      ticker: s.ticker,
      name: s.name,
      quantity: s.startQuantity,
    })),
    cashItems: [{ id: "cash", label: defaultCashLabel(), amount: account.startCash }],
  };
  const applied = applyRebalancingToAccount(start, session);
  const prices = new Map<string, number>();
  for (const s of stocks) {
    if (s.resultPrice !== null) prices.set(stockPriceKey(s.market, s.ticker), s.resultPrice);
  }
  const allocations = stocks.map((s) => ({
    id: s.allocationId,
    market: s.market,
    ticker: s.ticker,
    name: s.name,
    targetPercent: s.targetPercent,
  }));
  return computeRebalancingResult(applied.account, allocations, prices, applied.holdingChanges, {
    cashBefore: account.startCash,
  });
}
