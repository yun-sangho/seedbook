import { dedupePortfolioLinks } from "@mobile/features/portfolio/utils/portfolio-links";
import {
  account,
  allocation,
  assignListSortKeys,
  cash,
  goal,
  holding,
  portfolio,
  rebalancing,
  rebalancingAccount,
  rebalancingOrder,
  rebalancingTask,
  UUID_PATTERN,
  wish,
} from "@seedbook/domain";
import { rebalancingAccountIdFor, rebalancingTaskIdFor } from "@seedbook/domain/upgrade";
import { isSortable, knownFields, type LocalRecord, type RecordMap, recordKey } from "./records";

/**
 * 화면 store (중첩 모양) ↔ 레코드 (설계 §5.1 decompose/compose). 필드 이름은 레코드 정의에서 읽는다 —
 * 연결·파생 키(리밸런싱의 계좌·할 일 id)만 여기서 다룬다.
 *
 * - 계좌 ↔ 포트폴리오 연결의 원본은 `account.portfolioId` 다. 포트폴리오 store 의 `accountIds` 는
 *   compose 때 계좌 레코드에서 만들고, 저장 때 계좌 레코드의 `portfolioId` 패치로 바꾼다.
 * - 정의에 없는 store 필드(포트폴리오 `createdAt`·`updatedAt`, 식물 시듦의 `driftSince`)는 레코드에
 *   함께 두고 동기화하지 않는다 — 기기 상태다 (기기마다 다를 수 있다).
 * - 목록 순서 `sortKey` (분수 인덱스) 는 포트폴리오에만 있다. 순서가 맞는 기존 키는 그대로 둔다
 *   (`assignListSortKeys`). 나머지 레코드는 키가 없어 compose 때 필드 순(`FIELD_ORDER`, 같으면 id 순)으로
 *   되살린다 — 어느 기기에서나 같은 순서다.
 */

export const INVESTMENT_STORE = "investment-storage";
export const PORTFOLIO_STORE = "portfolio-storage";
export const REBALANCING_STORE = "rebalancing-storage";

export const RECORD_STORE_KEYS = [INVESTMENT_STORE, PORTFOLIO_STORE, REBALANCING_STORE] as const;
export type RecordStoreKey = (typeof RECORD_STORE_KEYS)[number];

export function isRecordStoreKey(key: string): key is RecordStoreKey {
  return (RECORD_STORE_KEYS as readonly string[]).includes(key);
}

interface StoreShape {
  /** persist state 안의 목록 필드. */
  listField: string;
  /** 이 store 가 저장하는 레코드 타입 (첫 번째가 목록 항목). */
  types: string[];
}

export const STORE_SHAPES: Record<RecordStoreKey, StoreShape> = {
  [INVESTMENT_STORE]: {
    listField: "investments",
    types: [account.type, holding.type, cash.type],
  },
  [PORTFOLIO_STORE]: {
    listField: "portfolios",
    types: [portfolio.type, allocation.type, goal.type, wish.type],
  },
  [REBALANCING_STORE]: {
    listField: "sessions",
    types: [rebalancing.type, rebalancingAccount.type, rebalancingTask.type, rebalancingOrder.type],
  },
};

/** 레코드 타입 → 그 레코드를 저장하는 store. */
export function storeOfType(type: string): RecordStoreKey | null {
  for (const key of RECORD_STORE_KEYS) if (STORE_SHAPES[key].types.includes(type)) return key;
  return null;
}

type Item = Record<string, unknown>;
type State = Record<string, unknown>;

const isItem = (value: unknown): value is Item =>
  typeof value === "object" && value !== null && !Array.isArray(value);

function itemsWithId(value: unknown): Array<Item & { id: string }> {
  if (!Array.isArray(value)) return [];
  return value.filter(
    (item): item is Item & { id: string } =>
      isItem(item) && typeof item.id === "string" && !!item.id
  );
}

const isTimestamp = (value: unknown): value is string =>
  typeof value === "string" && !Number.isNaN(Date.parse(value));

const textList = (value: unknown): string[] =>
  Array.isArray(value) ? value.filter((v): v is string => typeof v === "string") : [];

/** 화면 store 가 레코드에서 알 수 없는 날짜 (다른 기기에서 받은 포트폴리오). 고정값이라 저장이 흔들리지 않는다. */
const UNKNOWN_TIME = "1970-01-01T00:00:00.000Z";

/** 저장할 레코드 하나 (store 가 아는 필드 + 기기 전용 필드). */
export interface DesiredRecord {
  type: string;
  id: string;
  parentId: string | null;
  sortKey: string | null;
  fields: Record<string, unknown>;
}

/** 다른 store 의 레코드에 거는 패치 (포트폴리오 → 계좌 `portfolioId`). */
export interface LinkPatch {
  type: string;
  id: string;
  fields: Record<string, unknown>;
}

export interface StorePlan {
  /** 이 store 의 타입 중 남길 레코드 전부. 빠진 것은 사용자가 지운 것이다. */
  records: DesiredRecord[];
  /** 레코드로 나눌 수 없는 항목 (격리할 원본). */
  invalid: Array<{ type: string; id: string; value: unknown }>;
  links: LinkPatch[];
}

/** 형제 목록에 지금 키를 최대한 남기며 순서대로 키를 붙인다. */
function withSortKeys(list: DesiredRecord[], current: RecordMap): DesiredRecord[] {
  const keys = assignListSortKeys(
    list.map((r) => current.get(recordKey(r.type, r.id))?.sortKey ?? null)
  );
  return list.map((r, i) => ({ ...r, sortKey: keys[i] ?? null }));
}

/** 같은 타입에서 id 가 겹치면 처음 것만 (다른 부모 아래 같은 UUID). */
class Collector {
  readonly records: DesiredRecord[] = [];
  private readonly seen = new Set<string>();

  add(list: DesiredRecord[]) {
    for (const r of list) {
      const k = recordKey(r.type, r.id);
      if (this.seen.has(k)) continue;
      this.seen.add(k);
      this.records.push(r);
    }
  }
}

/** 순서 키가 없는 레코드 (`sortable: false` — 화면이 필드로 정렬한다). */
function unsortedList(
  type: string,
  parentId: string | null,
  items: Array<Item & { id: string }>,
  map: (item: Item) => Item = (item) => item
): DesiredRecord[] {
  return items.map((item) => ({
    type,
    id: item.id,
    parentId,
    sortKey: null,
    fields: knownFields(type, map(item)),
  }));
}

// ─── decompose ──────────────────────────────────────────────────────────────

function decomposeInvestments(state: State): StorePlan | null {
  if (!Array.isArray(state.investments)) return null;
  const accounts = itemsWithId(state.investments);
  const out = new Collector();

  // 계좌 연결(`portfolioId`)의 원본은 포트폴리오 store 다 — 여기서는 빼고 저장한다.
  out.add(
    unsortedList(account.type, null, accounts, (item) => {
      const { portfolioId: _link, ...rest } = item;
      return rest;
    })
  );

  for (const item of accounts) {
    out.add(unsortedList(holding.type, item.id, itemsWithId(item.holdings)));
    out.add(unsortedList(cash.type, item.id, itemsWithId(item.cashItems)));
  }
  return { records: out.records, invalid: [], links: [] };
}

function decomposePortfolios(state: State, current: RecordMap): StorePlan | null {
  if (!Array.isArray(state.portfolios)) return null;
  const portfolios = dedupePortfolioLinks(
    itemsWithId(state.portfolios).map((p): Item & { id: string; accountIds: string[] } => ({
      ...p,
      accountIds: textList(p.accountIds),
      updatedAt: isTimestamp(p.updatedAt) ? p.updatedAt : undefined,
    }))
  );
  const out = new Collector();
  out.add(
    withSortKeys(
      portfolios.map((item) => {
        const fields = knownFields(portfolio.type, item);
        if (isTimestamp(item.createdAt)) fields.createdAt = item.createdAt;
        if (isTimestamp(item.updatedAt)) fields.updatedAt = item.updatedAt;
        // 비중 이탈을 처음 본 시각 (식물 시듦) — 기기마다의 판정이라 동기화하지 않는다.
        if (isTimestamp(item.driftSince) || item.driftSince === null) {
          fields.driftSince = item.driftSince;
        }
        return { type: portfolio.type, id: item.id, parentId: null, sortKey: null, fields };
      }),
      current
    )
  );
  for (const item of portfolios) {
    out.add(unsortedList(allocation.type, item.id, itemsWithId(item.allocations)));
    // 목표 (포트폴리오 하위) → 소원 (목표 하위).
    const goals = itemsWithId(item.goals);
    out.add(unsortedList(goal.type, item.id, goals));
    for (const g of goals) out.add(unsortedList(wish.type, g.id, itemsWithId(g.wishes)));
  }

  // 연결: 계좌 레코드의 portfolioId 를 포트폴리오 store 의 accountIds 에 맞춘다.
  const owner = new Map<string, string>();
  for (const p of portfolios) for (const accountId of p.accountIds) owner.set(accountId, p.id);
  const links: LinkPatch[] = [];
  for (const record of current.values()) {
    if (record.type !== account.type) continue;
    const portfolioId = owner.get(record.id) ?? null;
    if ((record.fields.portfolioId ?? null) !== portfolioId) {
      links.push({ type: account.type, id: record.id, fields: { portfolioId } });
    }
  }
  // 아직 레코드가 없는 계좌의 연결 (그 계좌가 저장될 때 건다).
  for (const [accountId, portfolioId] of owner) {
    if (!current.has(recordKey(account.type, accountId))) {
      links.push({ type: account.type, id: accountId, fields: { portfolioId } });
    }
  }
  return { records: out.records, invalid: [], links };
}

function decomposeRebalancings(state: State): StorePlan | null {
  if (!Array.isArray(state.sessions)) return null;
  const sessions = itemsWithId(state.sessions);
  const out = new Collector();
  const invalid: StorePlan["invalid"] = [];
  // 계좌·할 일의 id 는 uuidv5(리밸런싱 id, …) 라 리밸런싱 id 가 UUID 여야 한다.
  const valid = sessions.filter((item) => {
    if (UUID_PATTERN.test(item.id)) return true;
    invalid.push({ type: rebalancing.type, id: item.id, value: item });
    return false;
  });
  // 리밸런싱 레코드는 순서 키가 없다 (`sortable: false`) — 화면은 시작 시각·주문 시각으로 정렬한다.
  out.add(unsortedList(rebalancing.type, null, valid));
  for (const item of valid) {
    // 계좌 줄 · 할 일의 id 는 화면 store 의 값이 아니라 키 필드에서 다시 만든다 (정의의 derived 키와 같다).
    const accounts = (Array.isArray(item.accounts) ? item.accounts.filter(isItem) : [])
      .filter((a) => typeof a.accountId === "string")
      .map((a) => ({ ...a, id: rebalancingAccountIdFor(item.id, a.accountId as string) }));
    out.add(unsortedList(rebalancingAccount.type, item.id, accounts));
    // 화면은 사고팔 할 일(`tasks`)과 유지 종목(`holds`)을 나눠 두지만 레코드는 같은 `rebalancingTask` 다.
    const allRows: Item[] = [
      ...(Array.isArray(item.tasks) ? item.tasks.filter(isItem) : []),
      ...(Array.isArray(item.holds) ? item.holds.filter(isItem) : []).map((h) => ({
        ...h,
        action: "hold",
        amount: 0,
        quantity: 0,
      })),
    ];
    const rows = allRows.filter(
      (t) => typeof t.accountId === "string" && typeof t.allocationId === "string"
    );
    for (const account of accounts) {
      const tasks = rows
        .filter((t) => t.accountId === (account as Item).accountId)
        .map((t): Item & { id: string } => ({
          ...t,
          id: rebalancingTaskIdFor(account.id, t.allocationId as string),
        }));
      out.add(unsortedList(rebalancingTask.type, account.id, tasks));
      for (const task of tasks) {
        // 주문 id 는 기기가 만든 uuid (v7) 다.
        const orders = itemsWithId(task.orders).filter((o) => UUID_PATTERN.test(o.id));
        out.add(unsortedList(rebalancingOrder.type, task.id, orders));
      }
    }
  }
  return { records: out.records, invalid, links: [] };
}

/**
 * store 상태 → 이 store 가 저장할 레코드. 목록 필드가 없으면 null (그 상태로는 아무것도 지우지 않는다).
 * `current` 는 지금 기기 레코드 (sortKey 를 남기고, 연결을 비교하는 데 쓴다).
 */
export function decomposeStore(
  key: RecordStoreKey,
  state: State,
  current: RecordMap
): StorePlan | null {
  if (key === INVESTMENT_STORE) return decomposeInvestments(state);
  if (key === PORTFOLIO_STORE) return decomposePortfolios(state, current);
  return decomposeRebalancings(state);
}

// ─── compose ────────────────────────────────────────────────────────────────

/** 바이트(코드 단위) 순 비교 — 로캘과 상관없이 어느 기기에서나 같다. */
function compareText(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

/** 텍스트 칸 비교 (ISO 시각·id). 값이 없으면 빈 문자열. */
const textOf = (value: unknown): string => (typeof value === "string" ? value : "");
const numberOf = (value: unknown): number => (typeof value === "number" ? value : 0);

const nameCollator = new Intl.Collator("ko");
const byName =
  (field: string) =>
  (a: LocalRecord, b: LocalRecord): number =>
    nameCollator.compare(textOf(a.fields[field]), textOf(b.fields[field]));

/**
 * 순서 키가 없는 타입의 기본 순서 (같으면 id 순). 화면이 따로 정렬하지 않는 목록(연결 계좌·비중 줄·종목 색 등)이
 * 이 순서로 보인다 — 어느 기기에서 되살려도 같다.
 */
const FIELD_ORDER: Record<string, (a: LocalRecord, b: LocalRecord) => number> = {
  [account.type]: byName("accountName"),
  [holding.type]: byName("name"),
  // 비중은 목표 비중이 큰 종목부터.
  [allocation.type]: (a, b) =>
    numberOf(b.fields.targetPercent) - numberOf(a.fields.targetPercent) || byName("name")(a, b),
  [goal.type]: (a, b) => numberOf(a.fields.seq) - numberOf(b.fields.seq),
  // 소원은 적은 순 (적은 때를 모르는 옛 줄이 먼저 — `wishesInOrder` 와 같다).
  [wish.type]: (a, b) => compareText(textOf(a.fields.writtenAt), textOf(b.fields.writtenAt)),
};

/**
 * 한 타입의 레코드를 목록 순서로: 정렬하는 타입(포트폴리오)은 sortKey 바이트 순(키가 없으면 뒤에), 아니면
 * `FIELD_ORDER`, 같으면 id 순. 기기 저장·pull 순서와 상관없이 어느 기기에서나 같은 순서다 (정렬하지 않는 타입에
 * 남은 옛 키는 보지 않는다).
 */
function byType(records: RecordMap, type: string): LocalRecord[] {
  const sortable = isSortable(type);
  const fieldOrder = FIELD_ORDER[type];
  return [...records.values()]
    .filter((r) => r.type === type)
    .sort((a, b) => {
      if (sortable && a.sortKey !== b.sortKey) {
        if (a.sortKey === null) return 1;
        if (b.sortKey === null) return -1;
        return compareText(a.sortKey, b.sortKey);
      }
      return (fieldOrder?.(a, b) ?? 0) || compareText(a.id, b.id);
    });
}

function childrenOf(records: RecordMap, type: string): Map<string, LocalRecord[]> {
  const map = new Map<string, LocalRecord[]>();
  for (const r of byType(records, type)) {
    if (r.parentId === null) continue;
    const list = map.get(r.parentId) ?? [];
    list.push(r);
    map.set(r.parentId, list);
  }
  return map;
}

/** 정의의 필드 이름 순서로 꺼낸다 (화면 store 는 아는 필드만 쓴다). */
function pickKnown(type: string, record: LocalRecord, omit: string[] = []): Item {
  const known = knownFields(type, record.fields);
  for (const name of omit) delete known[name];
  return known;
}

function composeInvestments(records: RecordMap): State {
  const holdings = childrenOf(records, holding.type);
  const cashItems = childrenOf(records, cash.type);
  const investments = byType(records, account.type).map((r) => {
    const item: Item = { id: r.id, ...pickKnown(account.type, r, ["portfolioId"]) };
    item.holdings = (holdings.get(r.id) ?? []).map((h) => ({
      id: h.id,
      ...pickKnown(holding.type, h),
    }));
    item.cashItems = (cashItems.get(r.id) ?? []).map((c) => ({
      id: c.id,
      ...pickKnown(cash.type, c),
    }));
    return item;
  });
  return { investments };
}

function composePortfolios(records: RecordMap): State {
  const allocations = childrenOf(records, allocation.type);
  const goals = childrenOf(records, goal.type);
  const wishes = childrenOf(records, wish.type);
  const linked = new Map<string, string[]>();
  for (const a of byType(records, account.type)) {
    const portfolioId = a.fields.portfolioId;
    if (typeof portfolioId !== "string") continue;
    linked.set(portfolioId, [...(linked.get(portfolioId) ?? []), a.id]);
  }
  const portfolios = byType(records, portfolio.type).map((r) => ({
    id: r.id,
    ...pickKnown(portfolio.type, r),
    accountIds: linked.get(r.id) ?? [],
    allocations: (allocations.get(r.id) ?? []).map((a) => ({
      id: a.id,
      ...pickKnown(allocation.type, a),
    })),
    goals: (goals.get(r.id) ?? []).map((g) => ({
      id: g.id,
      ...pickKnown(goal.type, g),
      wishes: (wishes.get(g.id) ?? []).map((w) => ({ id: w.id, ...pickKnown(wish.type, w) })),
    })),
    driftSince: isTimestamp(r.fields.driftSince) ? r.fields.driftSince : null,
    createdAt: isTimestamp(r.fields.createdAt) ? r.fields.createdAt : UNKNOWN_TIME,
    updatedAt: isTimestamp(r.fields.updatedAt) ? r.fields.updatedAt : UNKNOWN_TIME,
  }));
  return { portfolios };
}

/** 매도로 예수금을 먼저 만든 뒤 매수한다 — 할 일을 만들 때(`buildRebalancingTasks`)와 같은 순서. */
const ACTION_ORDER: Record<string, number> = { sell: 0, buy: 1 };

/**
 * 리밸런싱 레코드에는 순서 키가 없다 (`sortable: false`) — 필드로 정렬한다: 리밸런싱은 시작이 늦은 것이 앞,
 * 할 일은 팔기 → 사기에 금액이 큰 순, 유지 종목은 목표 비중이 큰 순, 주문은 주문한 순. 같으면 id 순.
 */
function composeRebalancings(records: RecordMap): State {
  const accounts = childrenOf(records, rebalancingAccount.type);
  const tasks = childrenOf(records, rebalancingTask.type);
  const orders = childrenOf(records, rebalancingOrder.type);
  const byId = (a: Item, b: Item) => textOf(a.id).localeCompare(textOf(b.id));
  const sessions = byType(records, rebalancing.type)
    .map((r) => {
      const rows = (accounts.get(r.id) ?? []).flatMap((a) =>
        (tasks.get(a.id) ?? []).map((t): Item & { id: string } => ({
          id: t.id,
          // 화면은 할 일이 어느 계좌의 것인지 계좌 줄에서 안다.
          accountId: a.fields.accountId,
          ...pickKnown(rebalancingTask.type, t),
        }))
      );
      return {
        id: r.id,
        ...pickKnown(rebalancing.type, r),
        accounts: (accounts.get(r.id) ?? []).map((a) => pickKnown(rebalancingAccount.type, a)),
        tasks: rows
          .filter((t) => t.action !== "hold")
          .sort(
            (a, b) =>
              (ACTION_ORDER[textOf(a.action)] ?? 2) - (ACTION_ORDER[textOf(b.action)] ?? 2) ||
              numberOf(b.amount) - numberOf(a.amount) ||
              byId(a, b)
          )
          .map((t) => ({
            ...t,
            orders: (orders.get(t.id) ?? [])
              .map((o): Item => ({ id: o.id, ...pickKnown(rebalancingOrder.type, o) }))
              .sort((a, b) => textOf(a.orderedAt).localeCompare(textOf(b.orderedAt)) || byId(a, b)),
          })),
        holds: rows
          .filter((t) => t.action === "hold")
          .sort((a, b) => numberOf(b.targetPercent) - numberOf(a.targetPercent) || byId(a, b))
          .map(({ action: _action, amount: _amount, quantity: _quantity, ...hold }) => hold),
      };
    })
    .sort(
      (a, b) =>
        textOf((b as Item).startedAt).localeCompare(textOf((a as Item).startedAt)) || byId(a, b)
    );
  return { sessions };
}

/** 레코드 → store 상태 (persist `state`). */
export function composeStore(key: RecordStoreKey, records: RecordMap): State {
  if (key === INVESTMENT_STORE) return composeInvestments(records);
  if (key === PORTFOLIO_STORE) return composePortfolios(records);
  return composeRebalancings(records);
}

/** compose 한 상태를 persist envelope 문자열로. */
export function composeEnvelope(key: RecordStoreKey, records: RecordMap): string {
  return JSON.stringify({ state: composeStore(key, records), version: 0 });
}

/** persist envelope 문자열의 `state`. 읽을 수 없으면 null. */
export function envelopeState(value: string): State | null {
  try {
    const parsed = JSON.parse(value) as { state?: unknown };
    return isItem(parsed?.state) ? parsed.state : null;
  } catch {
    return null;
  }
}
