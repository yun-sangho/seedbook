import { deriveRecordId, goal } from "@seedbook/domain";
import { rebalancingAccountIdFor, rebalancingTaskIdFor } from "@seedbook/domain/upgrade";

/** 기기 저장소 테스트용 store envelope (`{ state, version }`) — 지금 화면 store 의 모양. */

export const ACCOUNT_A = "11111111-1111-4111-8111-111111111111";
export const ACCOUNT_B = "22222222-2222-4222-8222-222222222222";
export const HOLDING_A = "33333333-3333-4333-8333-333333333333";
export const HOLDING_B = "33333333-3333-4333-8333-33333333333b";
export const CASH_A = "44444444-4444-4444-8444-444444444444";
export const PORTFOLIO = "55555555-5555-4555-8555-555555555555";
export const ALLOCATION = "66666666-6666-4666-8666-666666666666";
export const SESSION = "77777777-7777-4777-8777-777777777777";
/** 포트폴리오의 첫 목표 — id 는 포트폴리오·순번으로 정해진다. */
export const GOAL = deriveRecordId(goal, { parentId: PORTFOLIO, fields: { seq: 1 } });
export const WISH = "88888888-8888-4888-8888-888888888888";

export function envelope(state: Record<string, unknown>, version: number): string {
  return JSON.stringify({ state, version });
}

export function accountItem(id: string, name: string, extra: Record<string, unknown> = {}) {
  return {
    id,
    accountName: name,
    accountKind: "general",
    principal: 1_000_000,
    color: "#ff0000",
    holdings: [] as unknown[],
    cashItems: [] as unknown[],
    ...extra,
  };
}

export const holdingItem = (id: string, ticker: string, quantity = 10) => ({
  id,
  market: "KRX",
  ticker,
  name: `종목 ${ticker}`,
  quantity,
});

export const investmentState = () => ({
  investments: [
    accountItem(ACCOUNT_A, "증권 계좌", {
      holdings: [holdingItem(HOLDING_A, "005930"), holdingItem(HOLDING_B, "000660", 2.5)],
      cashItems: [{ id: CASH_A, label: "예수금", amount: 50_000 }],
    }),
    accountItem(ACCOUNT_B, "연금 계좌"),
  ],
});

/** 진행 중 목표 — 첫 단계(새싹)를 이뤘다. */
export const goalItem = (extra: Record<string, unknown> = {}) => ({
  id: GOAL,
  seq: 1,
  stages: [
    { amount: 5_000_000, reachedAt: "2026-09-01T00:00:00.000Z" },
    { amount: 10_000_000, reachedAt: null },
  ],
  startValue: 1_000_000,
  startedAt: "2026-08-01T00:00:00.000Z",
  endedAt: null,
  plantKind: "tree",
  wishes: [
    { id: WISH, text: "제주 여행", writtenAt: "2026-08-01T00:00:00.000Z", doneAt: null },
  ] as unknown[],
  ...extra,
});

export const portfolioItem = (extra: Record<string, unknown> = {}) => ({
  id: PORTFOLIO,
  name: "안정형",
  color: "#00ff00",
  accountIds: [ACCOUNT_A],
  driftMode: "relative",
  driftThresholdPercent: 5,
  driftSince: null,
  goals: [goalItem()],
  allocations: [
    {
      id: ALLOCATION,
      market: "KRX",
      ticker: "005930",
      name: "삼성전자",
      targetPercent: 60,
    },
  ],
  createdAt: "2026-08-01T00:00:00.000Z",
  updatedAt: "2026-11-01T00:00:00.000Z",
  ...extra,
});

export const portfolioState = () => ({ portfolios: [portfolioItem()] });

/** 리밸런싱에 걸린 계좌 줄 — id 는 리밸런싱·계좌로 정해진다. */
export const ACCOUNT_ROW = rebalancingAccountIdFor(SESSION, ACCOUNT_A);
/** 할 일 — id 는 계좌 줄·배분으로 정해진다. */
export const TASK = rebalancingTaskIdFor(ACCOUNT_ROW, ALLOCATION);
/** 할 일의 주문 — id 는 기기가 만든 uuid (v7). */
export const ORDER = "0195a1b2-c3d4-7e5f-8a6b-7c8d9e0f1a2b";

export const orderItem = (extra: Record<string, unknown> = {}) => ({
  id: ORDER,
  quantity: 2,
  price: 50_000,
  filledQuantity: 2,
  filledAmount: 100_000,
  status: "filled",
  orderedAt: "2026-11-01T01:00:00.000Z",
  ...extra,
});

export const taskItem = (allocationId: string, extra: Record<string, unknown> = {}) => ({
  id: rebalancingTaskIdFor(ACCOUNT_ROW, allocationId),
  accountId: ACCOUNT_A,
  allocationId,
  market: "KRX",
  ticker: "005930",
  name: "삼성전자",
  targetPercent: 60,
  startQuantity: 8,
  action: "buy",
  amount: 100_000,
  price: 50_000,
  quantity: 2,
  priceAsOf: "2026-11-01T06:30:00.000Z",
  priceKind: "close",
  resultPrice: null,
  orders: [],
  ...extra,
});

export const rebalancingState = () => ({
  sessions: [
    {
      id: SESSION,
      portfolioId: PORTFOLIO,
      portfolioName: "안정형",
      status: "in_progress",
      accounts: [
        {
          accountId: ACCOUNT_A,
          accountName: "증권 계좌",
          startCash: 50_000,
          tradableAmount: 60_000,
          applied: false,
        },
      ],
      tasks: [taskItem(ALLOCATION, { orders: [orderItem()] })],
      holds: [],
      startedAt: "2026-11-01T00:00:00.000Z",
      endedAt: null,
      stopReason: null,
    },
  ],
});

export const preferencesState = () => ({
  rebalancingTaskSort: "evalAsc",
  rebalancingCollapsedSections: ["filled"],
  accountSortOption: "evalAsc",
  portfolioStockSortOption: "nameAsc",
  holdingsSortOption: "nameAsc",
});
