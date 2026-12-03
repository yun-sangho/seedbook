import { type Database, schema } from "@seedbook/database";
import type {
  AccountValueEventPayload,
  ValueEventKind,
} from "@seedbook/domain/v1/account-value-event-record";
import type { RecordChange } from "@server/sync/v2/record-repo";
import { asc, eq } from "drizzle-orm";

/**
 * 계좌 금액을 바꾼 사용자 행동 기록 (`account_value_event`, 모양은 `@seedbook/domain/v1/account-value-event-record`).
 *
 * - cloud 모드: 동기화 push 가 실제로 바꾼 레코드(`RecordChange`)에서 만든다 (`eventsFromChanges` →
 *   `record-after-push.ts`). 값이 그대로인 재전송은 바뀐 것이 없어 이벤트도 없다.
 * - local 모드 기기의 이벤트는 모드를 바꿀 때 올라오고(`saveValueEvents`, 같은 id 는 한 번), cloud → local 때 내려간다.
 */

/** 한 요청에서 받는 이벤트 수 상한. 클라이언트는 이보다 작게 나눠 보낸다. */
export const MAX_VALUE_EVENTS_PER_REQUEST = 1000;

const INSERT_CHUNK = 500;

export interface EventContext {
  /** 일어난 KST 날짜. */
  date: string;
  occurredAt: Date;
  /** push 뒤 계좌가 연결된 포트폴리오. */
  portfolioOf: (accountId: string) => string | null;
  /** push 뒤 그날 계좌 총액 (그날 기록). 없으면 null. */
  totalOf: (accountId: string) => number | null;
  newId: () => string;
}

type Row = Record<string, unknown>;

const text = (value: unknown): string | null => (typeof value === "string" ? value : null);
const num = (value: unknown): number | null => (typeof value === "number" ? value : null);

/** 바뀐 레코드들 → 이벤트 (바뀐 순서). 금액과 무관한 변경(투자원금·이름·설정 등)은 빠진다. */
export function eventsFromChanges(
  changes: readonly RecordChange[],
  context: EventContext
): AccountValueEventPayload[] {
  const events: AccountValueEventPayload[] = [];
  const push = (
    accountId: string,
    kind: ValueEventKind,
    fields: Partial<AccountValueEventPayload> = {}
  ) => {
    events.push({
      id: context.newId(),
      accountId,
      portfolioId: context.portfolioOf(accountId),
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

  for (const change of changes) {
    if (change.type === "account") accountEvents(change, push);
    else if (change.type === "holding" && change.parentId)
      holdingEvent(change, change.parentId, push);
    else if (change.type === "cash" && change.parentId) cashEvent(change, change.parentId, push);
  }
  return inOrderIds(events);
}

type Push = (
  accountId: string,
  kind: ValueEventKind,
  fields?: Partial<AccountValueEventPayload>
) => void;

function accountEvents(change: RecordChange, push: Push): void {
  const before: Row = change.before ?? {};
  const name = text(change.changed.accountName ?? before.accountName);
  if (change.op === "create") {
    push(change.id, "account_added", {
      name,
      portfolioId: text(change.changed.portfolioId),
    });
    return;
  }
  if (change.op === "delete") {
    push(change.id, "account_removed", {
      name,
      portfolioId: text(before.portfolioId),
      totalValue: null,
    });
    return;
  }
  if (!("portfolioId" in change.changed)) return;
  const from = text(before.portfolioId);
  const to = text(change.changed.portfolioId);
  if (from) push(change.id, "portfolio_unlinked", { name, portfolioId: from });
  if (to) push(change.id, "portfolio_linked", { name, portfolioId: to });
}

function holdingEvent(change: RecordChange, accountId: string, push: Push): void {
  const before: Row = change.before ?? {};
  const stock = {
    market: text(change.changed.market ?? before.market),
    ticker: text(change.changed.ticker ?? before.ticker),
    name: text(change.changed.name ?? before.name),
  };
  if (change.op === "create") {
    push(accountId, "holding_added", { ...stock, after: num(change.changed.quantity) });
  } else if (change.op === "delete") {
    push(accountId, "holding_removed", { ...stock, before: num(before.quantity) });
  } else if ("quantity" in change.changed) {
    push(accountId, "quantity_changed", {
      ...stock,
      before: num(before.quantity),
      after: num(change.changed.quantity),
    });
  }
}

function cashEvent(change: RecordChange, accountId: string, push: Push): void {
  const before: Row = change.before ?? {};
  const name = text(change.changed.label ?? before.label);
  if (change.op === "create") {
    push(accountId, "cash_added", { name, after: num(change.changed.amount) });
  } else if (change.op === "delete") {
    push(accountId, "cash_removed", { name, before: num(before.amount) });
  } else if ("amount" in change.changed) {
    push(accountId, "cash_changed", {
      name,
      before: num(before.amount),
      after: num(change.changed.amount),
    });
  }
}

/** 사용자의 이벤트 전부, 일어난 순. */
export async function listValueEvents(
  db: Database,
  userId: string
): Promise<AccountValueEventPayload[]> {
  const t = schema.accountValueEvent;
  const rows = await db
    .select({
      id: t.id,
      accountId: t.accountId,
      portfolioId: t.portfolioId,
      date: t.date,
      occurredAt: t.occurredAt,
      kind: t.kind,
      market: t.market,
      ticker: t.ticker,
      name: t.name,
      before: t.before,
      after: t.after,
      totalValue: t.totalValue,
    })
    .from(t)
    .where(eq(t.userId, userId))
    .orderBy(asc(t.occurredAt), asc(t.id));
  return rows.map((row) => ({ ...row, occurredAt: row.occurredAt.toISOString() }));
}

/** 이벤트를 넣는다. 같은 id 는 한 번만 (다시 올려도 같다). 넣은 수. */
export async function saveValueEvents(
  db: Database,
  userId: string,
  events: readonly AccountValueEventPayload[]
): Promise<number> {
  const rows = events.map((e) => ({ ...e, userId, occurredAt: new Date(e.occurredAt) }));
  let saved = 0;
  const t = schema.accountValueEvent;
  for (let i = 0; i < rows.length; i += INSERT_CHUNK) {
    const inserted = await db
      .insert(t)
      .values(rows.slice(i, i + INSERT_CHUNK))
      .onConflictDoNothing({ target: t.id })
      .returning({ id: t.id });
    saved += inserted.length;
  }
  return saved;
}

/**
 * 한 번에 만든 이벤트는 시각이 같아 id 로 순서를 가린다 — id(uuidv7)는 같은 밀리초 안에서 순서가 없으니 정렬한 id 를
 * 일어난 순서대로 다시 붙인다.
 */
function inOrderIds(events: AccountValueEventPayload[]): AccountValueEventPayload[] {
  const ids = events.map((e) => e.id).sort();
  return events.map((e, i) => ({ ...e, id: ids[i] as string }));
}
