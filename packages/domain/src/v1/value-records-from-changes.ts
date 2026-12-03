import type {
  AccountRecordAction,
  AccountValueRecord,
  PortfolioRecordAction,
  PortfolioValueRecord,
} from "./value-record";

/**
 * 실제로 바뀐 레코드(`ValueChange`) → 사용자 행동 줄 (`./value-record` 의 목록만). cloud 는 서버가 동기화 push 의
 * `RecordChange` 로, local 은 기기가 마지막으로 본 상태와 지금 상태의 차이로 부른다 — 두 곳이 같은 규칙으로 줄을 만든다.
 * 값이 그대로인 재전송은 바뀐 것이 없어 줄도 없다. 계좌 줄은 종목·현금·계좌·연결 변경, 포트폴리오 줄은 계좌 연결·해제,
 * 리밸런싱 완료, 기준(목표 비중·벗어남 기준) 변경 — 한 push 의 기준 변경은 포트폴리오마다 한 줄. 이름은 지금(push 뒤)
 * 값, 지운 계좌는 지우기 전 값. 총액은 지금 총액, 지운 계좌는 0. 포트폴리오 총액이 0원이면 그 줄은 남기지 않는다.
 */

/** 레코드 하나의 변경 (서버 `RecordChange` 와 같은 모양). */
export interface ValueChange {
  /** 레코드 종류 (`account`·`holding`·`cash`·`portfolio`·`allocation`·`rebalancing`, 그 밖은 무시). */
  type: string;
  op: "create" | "patch" | "delete";
  id: string;
  parentId: string | null;
  /** 바뀌기 전 값 (create 는 null). */
  before: Record<string, unknown> | null;
  /** 바뀐 필드 (create 는 모든 필드, delete 는 비어 있다). */
  changed: Record<string, unknown>;
}

export interface RecordContext {
  occurredAt: Date;
  /** push 뒤 계좌 (지웠으면 null). */
  account: (accountId: string) => { name: string; portfolioId: string | null } | null;
  /** 포트폴리오 이름 (지운 포트폴리오도). 모르면 null. */
  portfolioName: (portfolioId: string) => string | null;
  accountTotal: (accountId: string) => number;
  portfolioTotal: (portfolioId: string) => number;
  newId: () => string;
}

export interface ValueRecordsFromChanges {
  accounts: AccountValueRecord[];
  portfolios: PortfolioValueRecord[];
}

type Row = Record<string, unknown>;

const text = (value: unknown): string | null => (typeof value === "string" ? value : null);
const num = (value: unknown): number | null => (typeof value === "number" ? value : null);

const CRITERIA_PORTFOLIO_FIELDS = ["driftMode", "driftThresholdPercent"];
const CRITERIA_ALLOCATION_FIELDS = ["market", "ticker", "targetPercent"];

export function recordsFromChanges(
  changes: readonly ValueChange[],
  context: RecordContext
): ValueRecordsFromChanges {
  const occurredAt = context.occurredAt.toISOString();
  const accounts: AccountValueRecord[] = [];
  const portfolios: PortfolioValueRecord[] = [];
  const criteriaChanged = new Set<string>();

  /** 계좌 줄. `fallback` 은 지운 계좌의 지우기 전 이름·연결. */
  const accountLine = (
    accountId: string,
    action: AccountRecordAction,
    options: {
      fallback?: { name: string; portfolioId: string | null };
      portfolioId?: string | null;
    } = {}
  ) => {
    const now = context.account(accountId);
    const account = now ?? options.fallback;
    if (!account) return;
    const portfolioId =
      options.portfolioId === undefined ? account.portfolioId : options.portfolioId;
    accounts.push({
      id: context.newId(),
      accountId,
      occurredAt,
      totalValue: now ? context.accountTotal(accountId) : 0,
      detail: {
        ...action,
        accountName: account.name,
        portfolioName: portfolioId ? context.portfolioName(portfolioId) : null,
      },
    });
  };

  const portfolioLine = (
    portfolioId: string,
    action: PortfolioRecordAction,
    name?: string | null
  ) => {
    const totalValue = context.portfolioTotal(portfolioId);
    const portfolioName = context.portfolioName(portfolioId) ?? name ?? null;
    if (totalValue === 0 || portfolioName === null) return;
    portfolios.push({
      id: context.newId(),
      portfolioId,
      occurredAt,
      totalValue,
      detail: { ...action, portfolioName },
    });
  };

  for (const change of changes) {
    const before: Row = change.before ?? {};
    const field = (name: string) => (name in change.changed ? change.changed[name] : before[name]);

    if (change.type === "account") {
      const name = text(field("accountName")) ?? "";
      if (change.op === "create") {
        const linked = text(change.changed.portfolioId);
        accountLine(change.id, { kind: "account_added" });
        if (linked) portfolioLine(linked, { kind: "account_linked", accountName: name });
      } else if (change.op === "delete") {
        const linked = text(before.portfolioId);
        accountLine(
          change.id,
          { kind: "account_removed" },
          { fallback: { name, portfolioId: linked } }
        );
        if (linked) portfolioLine(linked, { kind: "account_unlinked", accountName: name });
      } else if ("portfolioId" in change.changed) {
        const from = text(before.portfolioId);
        const to = text(change.changed.portfolioId);
        if (from === to) continue;
        if (from) {
          accountLine(change.id, { kind: "portfolio_unlinked" }, { portfolioId: from });
          portfolioLine(from, { kind: "account_unlinked", accountName: name });
        }
        if (to) {
          accountLine(change.id, { kind: "portfolio_linked" }, { portfolioId: to });
          portfolioLine(to, { kind: "account_linked", accountName: name });
        }
      }
    } else if (change.type === "holding" && change.parentId) {
      const stock = {
        market: text(field("market")) ?? "",
        ticker: text(field("ticker")) ?? "",
        name: text(field("name")) ?? "",
      };
      const quantityBefore = num(before.quantity) ?? 0;
      const quantityAfter = num(change.changed.quantity) ?? 0;
      if (change.op === "create") {
        accountLine(change.parentId, { kind: "holding_added", ...stock, after: quantityAfter });
      } else if (change.op === "delete") {
        accountLine(change.parentId, { kind: "holding_removed", ...stock, before: quantityBefore });
      } else if ("quantity" in change.changed) {
        accountLine(change.parentId, {
          kind: "quantity_changed",
          ...stock,
          before: quantityBefore,
          after: quantityAfter,
        });
      }
    } else if (change.type === "cash" && change.parentId) {
      const name = text(field("label")) ?? "";
      const amountBefore = num(before.amount) ?? 0;
      const amountAfter = num(change.changed.amount) ?? 0;
      if (change.op === "create") {
        accountLine(change.parentId, { kind: "cash_added", name, after: amountAfter });
      } else if (change.op === "delete") {
        accountLine(change.parentId, { kind: "cash_removed", name, before: amountBefore });
      } else if ("amount" in change.changed) {
        accountLine(change.parentId, {
          kind: "cash_changed",
          name,
          before: amountBefore,
          after: amountAfter,
        });
      }
    } else if (change.type === "portfolio") {
      if (change.op === "patch" && CRITERIA_PORTFOLIO_FIELDS.some((f) => f in change.changed)) {
        criteriaChanged.add(change.id);
      }
    } else if (change.type === "allocation" && change.parentId) {
      if (change.op !== "patch" || CRITERIA_ALLOCATION_FIELDS.some((f) => f in change.changed)) {
        criteriaChanged.add(change.parentId);
      }
    } else if (change.type === "rebalancing") {
      const portfolioId = text(field("portfolioId"));
      if (portfolioId && change.op !== "delete" && change.changed.status === "completed") {
        portfolioLine(portfolioId, { kind: "rebalancing_completed" }, text(field("portfolioName")));
      }
    }
  }

  for (const portfolioId of criteriaChanged)
    portfolioLine(portfolioId, { kind: "criteria_changed" });

  return { accounts: inOrderIds(accounts), portfolios: inOrderIds(portfolios) };
}

/**
 * 한 번에 만든 줄은 시각이 같아 id 로 순서를 가린다 — id(uuidv7)는 같은 밀리초 안에서 순서가 없으니 정렬한 id 를
 * 일어난 순서대로 다시 붙인다.
 */
function inOrderIds<T extends { id: string }>(records: T[]): T[] {
  const ids = records.map((r) => r.id).sort();
  return records.map((r, i) => ({ ...r, id: ids[i] as string }));
}
