import type { PortfolioItem } from "@mobile/features/portfolio/types/types";
import type { RebalancingSession } from "@seedbook/domain/v1/rebalancing-types";
import type { ValueChange } from "@seedbook/domain/v1/value-records-from-changes";
import type { InvestmentItem } from "../types/types";

/**
 * local 모드의 계좌·포트폴리오 기록이 비교하는 상태. 기기는 마지막으로 본 상태와 지금 상태를 레코드 id 로 맞춰
 * 바뀐 것을 `ValueChange` 로 만들고, 줄은 서버와 같은 함수(`recordsFromChanges`)가 만든다 — cloud 의 push 와 같은 규칙.
 * 비교에 쓰는 값만 둔다 (투자원금·색처럼 기록하지 않는 값은 두지 않는다).
 */
export interface ValueBaseline {
  accounts: Record<string, BaselineAccount>;
  portfolios: Record<string, BaselinePortfolio>;
  /** 완료한 리밸런싱 (id → 그 포트폴리오). */
  completedRebalancings: Record<string, { portfolioId: string; portfolioName: string }>;
}

export interface BaselineAccount {
  accountName: string;
  portfolioId: string | null;
  holdings: Record<string, { market: string; ticker: string; name: string; quantity: number }>;
  cash: Record<string, { label: string; amount: number }>;
}

export interface BaselinePortfolio {
  name: string;
  driftMode: string;
  driftThresholdPercent: number;
  allocations: Record<string, { market: string; ticker: string; targetPercent: number }>;
}

type Investment = Pick<InvestmentItem, "id" | "accountName" | "holdings" | "cashItems">;
type Portfolio = Pick<
  PortfolioItem,
  "id" | "name" | "accountIds" | "allocations" | "driftMode" | "driftThresholdPercent"
>;
type Session = Pick<RebalancingSession, "id" | "status" | "portfolioId" | "portfolioName">;

/** 지금 store 의 상태. 계좌가 연결된 포트폴리오는 `portfolio.accountIds` 로 정한다. */
export function projectValueBaseline(
  investments: readonly Investment[],
  portfolios: readonly Portfolio[],
  sessions: readonly Session[]
): ValueBaseline {
  const portfolioOf = (accountId: string) =>
    portfolios.find((p) => p.accountIds.includes(accountId))?.id ?? null;
  return {
    accounts: Object.fromEntries(
      investments.map((account) => [
        account.id,
        {
          accountName: account.accountName,
          portfolioId: portfolioOf(account.id),
          holdings: Object.fromEntries(
            account.holdings.map((h) => [
              h.id,
              { market: h.market, ticker: h.ticker, name: h.name, quantity: h.quantity },
            ])
          ),
          cash: Object.fromEntries(
            account.cashItems.map((c) => [c.id, { label: c.label, amount: c.amount }])
          ),
        },
      ])
    ),
    portfolios: Object.fromEntries(
      portfolios.map((p) => [
        p.id,
        {
          name: p.name,
          driftMode: p.driftMode,
          driftThresholdPercent: p.driftThresholdPercent,
          allocations: Object.fromEntries(
            p.allocations.map((a) => [
              a.id,
              { market: a.market, ticker: a.ticker, targetPercent: a.targetPercent },
            ])
          ),
        },
      ])
    ),
    completedRebalancings: Object.fromEntries(
      sessions
        .filter((s) => s.status === "completed")
        .map((s) => [s.id, { portfolioId: s.portfolioId, portfolioName: s.portfolioName }])
    ),
  };
}

/** 두 상태 사이의 변경 (지운 계좌·포트폴리오는 그 하위를 따로 내지 않는다 — 서버의 톰스톤과 같다). */
export function baselineChanges(previous: ValueBaseline, next: ValueBaseline): ValueChange[] {
  const changes: ValueChange[] = [];

  for (const [id, account] of Object.entries(next.accounts)) {
    const before = previous.accounts[id];
    const { holdings, cash, ...fields } = account;
    if (!before) {
      changes.push({
        type: "account",
        op: "create",
        id,
        parentId: null,
        before: null,
        changed: fields,
      });
    } else if (before.portfolioId !== account.portfolioId) {
      changes.push({
        type: "account",
        op: "patch",
        id,
        parentId: null,
        before: { accountName: before.accountName, portfolioId: before.portfolioId },
        changed: { portfolioId: account.portfolioId },
      });
    }
    children(changes, "holding", id, before?.holdings ?? {}, holdings, "quantity");
    children(changes, "cash", id, before?.cash ?? {}, cash, "amount");
  }
  for (const [id, before] of Object.entries(previous.accounts)) {
    if (next.accounts[id]) continue;
    changes.push({
      type: "account",
      op: "delete",
      id,
      parentId: null,
      before: { accountName: before.accountName, portfolioId: before.portfolioId },
      changed: {},
    });
  }

  for (const [id, portfolio] of Object.entries(next.portfolios)) {
    const before = previous.portfolios[id];
    const { allocations, ...fields } = portfolio;
    if (!before) {
      changes.push({
        type: "portfolio",
        op: "create",
        id,
        parentId: null,
        before: null,
        changed: fields,
      });
    } else {
      const changed: Record<string, unknown> = {};
      if (before.driftMode !== portfolio.driftMode) changed.driftMode = portfolio.driftMode;
      if (before.driftThresholdPercent !== portfolio.driftThresholdPercent) {
        changed.driftThresholdPercent = portfolio.driftThresholdPercent;
      }
      if (Object.keys(changed).length > 0) {
        changes.push({
          type: "portfolio",
          op: "patch",
          id,
          parentId: null,
          before: { name: before.name },
          changed,
        });
      }
    }
    children(changes, "allocation", id, before?.allocations ?? {}, allocations, "targetPercent");
  }

  for (const [id, session] of Object.entries(next.completedRebalancings)) {
    if (previous.completedRebalancings[id]) continue;
    changes.push({
      type: "rebalancing",
      op: "patch",
      id,
      parentId: null,
      before: { ...session, status: "in_progress" },
      changed: { status: "completed" },
    });
  }
  return changes;
}

/** 하위 레코드 (보유·현금·목표 비중) — 생긴 것·`watched` 가 바뀐 것·없어진 것. */
function children<T extends Record<string, unknown>>(
  changes: ValueChange[],
  type: string,
  parentId: string,
  previous: Record<string, T>,
  next: Record<string, T>,
  watched: keyof T & string
) {
  for (const [id, row] of Object.entries(next)) {
    const before = previous[id];
    if (!before) changes.push({ type, op: "create", id, parentId, before: null, changed: row });
    else if (before[watched] !== row[watched]) {
      changes.push({
        type,
        op: "patch",
        id,
        parentId,
        before,
        changed: { [watched]: row[watched] },
      });
    }
  }
  for (const [id, before] of Object.entries(previous)) {
    if (!next[id]) changes.push({ type, op: "delete", id, parentId, before, changed: {} });
  }
}
