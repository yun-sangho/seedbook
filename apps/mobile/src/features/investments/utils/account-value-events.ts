import type {
  AccountValueEventPayload,
  ValueEventKind,
} from "@seedbook/domain/v1/account-value-event-record";
import type { InvestmentItem } from "../types/types";

/**
 * local 모드의 변경 이벤트 기록 — 계좌 금액을 바꾼 사용자 행동마다 한 줄씩 쌓는다 (덮어쓰지 않는다). cloud 모드는 서버가
 * 동기화 push 에서 같은 종류·모양으로 쌓는다 (`apps/server/src/account-snapshots/value-events.ts`, 모양은
 * `@seedbook/domain/v1/account-value-event-record`).
 *
 * 기기는 마지막으로 본 계좌 상태(`ValueBaseline`)와 지금 상태를 비교해 이벤트를 만든다 — 종목·현금은 레코드 id 로
 * 맞춰 보고, 투자원금·이름처럼 평가금액을 바꾸지 않는 변경은 이벤트가 아니다.
 */

/** 기기 저장 키 (`accountStorage` envelope — 앱은 `device_kv`). */
export const VALUE_EVENT_STORAGE_KEY = "account-value-event-storage";
export const VALUE_EVENT_BASELINE_STORAGE_KEY = "account-value-event-baseline";

export interface BaselineAccount {
  name: string;
  portfolioId: string | null;
  holdings: Record<string, { market: string; ticker: string; name: string; quantity: number }>;
  cash: Record<string, { label: string; amount: number }>;
}

/** 계좌 id → 이벤트를 만들 때 비교하는 상태. */
export type ValueBaseline = Record<string, BaselineAccount>;

/** 지금 store 의 계좌 상태. `portfolioOf` 는 계좌가 연결된 포트폴리오 (`portfolio.accountIds`). */
export function projectBaseline(
  investments: ReadonlyArray<Pick<InvestmentItem, "id" | "accountName" | "holdings" | "cashItems">>,
  portfolioOf: (accountId: string) => string | null
): ValueBaseline {
  const baseline: ValueBaseline = {};
  for (const account of investments) {
    baseline[account.id] = {
      name: account.accountName,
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
    };
  }
  return baseline;
}

export interface DiffContext {
  /** KST 날짜. */
  date: string;
  occurredAt: Date;
  /** 바뀐 뒤 그날 계좌 총액 (오늘 기록). 없으면 null. */
  totalOf: (accountId: string) => number | null;
  newId: () => string;
}

/** 두 상태 사이의 이벤트 (계좌 순서는 `next`, 지운 계좌는 끝). 같으면 빈 목록. */
export function diffBaselines(
  previous: ValueBaseline,
  next: ValueBaseline,
  context: DiffContext
): AccountValueEventPayload[] {
  const events: AccountValueEventPayload[] = [];
  const push = (
    accountId: string,
    portfolioId: string | null,
    kind: ValueEventKind,
    fields: Partial<AccountValueEventPayload> = {}
  ) => {
    events.push({
      id: context.newId(),
      accountId,
      portfolioId,
      date: context.date,
      occurredAt: context.occurredAt.toISOString(),
      kind,
      market: null,
      ticker: null,
      name: null,
      before: null,
      after: null,
      totalValue: context.totalOf(accountId),
      ...fields,
    });
  };

  for (const [accountId, account] of Object.entries(next)) {
    const before = previous[accountId];
    const portfolioId = account.portfolioId;
    if (!before) {
      push(accountId, portfolioId, "account_added", { name: account.name });
    } else if (before.portfolioId !== portfolioId) {
      if (before.portfolioId) {
        push(accountId, before.portfolioId, "portfolio_unlinked", { name: account.name });
      }
      if (portfolioId) push(accountId, portfolioId, "portfolio_linked", { name: account.name });
    }

    const oldHoldings = before?.holdings ?? {};
    for (const [id, h] of Object.entries(account.holdings)) {
      const stock = { market: h.market, ticker: h.ticker, name: h.name };
      const old = oldHoldings[id];
      if (!old) push(accountId, portfolioId, "holding_added", { ...stock, after: h.quantity });
      else if (old.quantity !== h.quantity) {
        push(accountId, portfolioId, "quantity_changed", {
          ...stock,
          before: old.quantity,
          after: h.quantity,
        });
      }
    }
    for (const [id, old] of Object.entries(oldHoldings)) {
      if (account.holdings[id]) continue;
      push(accountId, portfolioId, "holding_removed", {
        market: old.market,
        ticker: old.ticker,
        name: old.name,
        before: old.quantity,
      });
    }

    const oldCash = before?.cash ?? {};
    for (const [id, c] of Object.entries(account.cash)) {
      const old = oldCash[id];
      if (!old) push(accountId, portfolioId, "cash_added", { name: c.label, after: c.amount });
      else if (old.amount !== c.amount) {
        push(accountId, portfolioId, "cash_changed", {
          name: c.label,
          before: old.amount,
          after: c.amount,
        });
      }
    }
    for (const [id, old] of Object.entries(oldCash)) {
      if (account.cash[id]) continue;
      push(accountId, portfolioId, "cash_removed", { name: old.label, before: old.amount });
    }
  }

  for (const [accountId, old] of Object.entries(previous)) {
    if (next[accountId]) continue;
    push(accountId, old.portfolioId, "account_removed", { name: old.name, totalValue: null });
  }
  return inOrderIds(events);
}

/**
 * 한 번에 만든 이벤트는 시각이 같아 id 로 순서를 가린다 — id(uuidv7)는 같은 밀리초 안에서 순서가 없으니 정렬한 id 를
 * 일어난 순서대로 다시 붙인다.
 */
function inOrderIds(events: AccountValueEventPayload[]): AccountValueEventPayload[] {
  const ids = events.map((e) => e.id).sort();
  return events.map((e, i) => ({ ...e, id: ids[i] as string }));
}
