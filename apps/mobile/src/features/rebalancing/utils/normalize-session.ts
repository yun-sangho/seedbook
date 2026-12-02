import {
  listOf,
  finiteNumberOrNull as nullableNum,
  finiteNumber as num,
  text,
} from "@mobile/lib/sync/normalize-values";
import {
  REBALANCING_ORDER_STATUSES,
  REBALANCING_STATUSES,
  REBALANCING_STOP_REASONS,
} from "@seedbook/domain";
import type {
  RebalancingHold,
  RebalancingOrder,
  RebalancingSession,
  RebalancingSessionAccount,
  RebalancingStock,
  RebalancingTask,
} from "../types/types";

const oneOf = <T extends string>(values: readonly T[], value: unknown, fallback: T): T =>
  values.find((v) => v === value) ?? fallback;

function toStock(value: unknown): RebalancingStock {
  const v = (value ?? {}) as Record<string, unknown>;
  return {
    id: text(v.id),
    accountId: text(v.accountId),
    allocationId: text(v.allocationId),
    market: text(v.market),
    ticker: text(v.ticker),
    name: text(v.name),
    targetPercent: num(v.targetPercent),
    startQuantity: num(v.startQuantity),
    price: nullableNum(v.price),
    priceAsOf: typeof v.priceAsOf === "string" ? v.priceAsOf : null,
    priceKind: v.priceKind === "realtime" || v.priceKind === "close" ? v.priceKind : null,
    resultPrice: nullableNum(v.resultPrice),
  };
}

function toOrder(value: unknown): RebalancingOrder {
  const v = (value ?? {}) as Record<string, unknown>;
  return {
    id: text(v.id),
    quantity: num(v.quantity),
    price: num(v.price),
    filledQuantity: num(v.filledQuantity),
    filledAmount: num(v.filledAmount),
    status: oneOf(REBALANCING_ORDER_STATUSES, v.status, "open"),
    orderedAt: text(v.orderedAt),
  };
}

function toTask(value: RebalancingTask): RebalancingTask {
  const v = (value ?? {}) as unknown as Record<string, unknown>;
  return {
    ...value,
    ...toStock(value),
    action: v.action === "sell" ? "sell" : "buy",
    amount: Math.round(num(v.amount)),
    quantity: nullableNum(v.quantity),
    orders: listOf(value?.orders).map((o) => ({ ...o, ...toOrder(o) })),
  };
}

const toHold = (value: RebalancingHold): RebalancingHold => ({ ...value, ...toStock(value) });

function toAccount(item: RebalancingSessionAccount): RebalancingSessionAccount {
  return {
    ...item,
    accountId: text(item.accountId),
    accountName: text(item.accountName),
    startCash: Math.round(num(item.startCash)),
    tradableAmount: Math.round(num(item.tradableAmount)),
    applied: item.applied === true,
  };
}

/** 저장 전 값 정리 — 레코드 정의가 받는 값으로. 모르는 필드는 남긴다. */
export function normalizeSession(item: RebalancingSession): RebalancingSession {
  return {
    ...item,
    portfolioId: text(item.portfolioId),
    portfolioName: text(item.portfolioName),
    status: oneOf(REBALANCING_STATUSES, item.status, "in_progress"),
    endedAt: typeof item.endedAt === "string" ? item.endedAt : null,
    stopReason: REBALANCING_STOP_REASONS.find((r) => r === item.stopReason) ?? null,
    accounts: listOf(item.accounts).map(toAccount),
    tasks: listOf(item.tasks).map(toTask),
    holds: listOf(item.holds).map(toHold),
  };
}
