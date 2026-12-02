import { uuidv7 } from "@seedbook/domain/uuid-v7";
import type {
  RebalancingOrder,
  RebalancingSession,
  RebalancingSessionAccount,
  RebalancingTask,
  RebalancingTaskStatus,
} from "../types/types";

// ─── 할 일 상태 (주문으로 계산) ──────────────────────────────────────────────────

/** 열린(주문 중) 주문. 지금 화면은 할 일 하나에 열린 주문을 하나만 둔다. */
export function openOrderOf(task: RebalancingTask): RebalancingOrder | null {
  return task.orders.find((o) => o.status === "open") ?? null;
}

/** 체결된 것이 있는 마지막 주문. 없으면 null. */
function lastFilledOrderOf(task: RebalancingTask): RebalancingOrder | null {
  for (let i = task.orders.length - 1; i >= 0; i--) {
    const order = task.orders[i];
    if (order && order.filledQuantity > 0) return order;
  }
  return null;
}

/**
 * 화면에 보일 주문 — 열린 주문, 없으면 체결된 것이 있는 마지막 주문. 지금 화면은 할 일 하나에 주문 하나만
 * 보여 준다 (여러 주문 화면은 다음 단계).
 */
export function currentOrderOf(task: RebalancingTask): RebalancingOrder | null {
  return openOrderOf(task) ?? lastFilledOrderOf(task);
}

/** 지금까지 체결된 수량 합 (주, 모든 주문). */
export function filledQuantityOf(task: RebalancingTask): number {
  return task.orders.reduce((sum, o) => sum + o.filledQuantity, 0);
}

/** 지금까지 체결된 금액 합 (원, 모든 주문). */
export function filledAmountOf(task: RebalancingTask): number {
  return task.orders.reduce((sum, o) => sum + o.filledAmount, 0);
}

/** 대기 / 주문 중 (열린 주문이 있음) / 체결 (열린 주문이 없고 체결된 수량이 있음) — 주문으로 계산한다. */
export function rebalancingTaskStatus(task: RebalancingTask): RebalancingTaskStatus {
  if (openOrderOf(task)) return "ordered";
  return filledQuantityOf(task) > 0 ? "filled" : "pending";
}

const isFilled = (task: RebalancingTask): boolean => rebalancingTaskStatus(task) === "filled";

/** 주문 중이고 일부가 체결된 할 일 — 체결된 만큼은 거래한 것으로 보고 잔량은 주문 중으로 둔다. */
export function isPartiallyFilled(task: RebalancingTask): boolean {
  return rebalancingTaskStatus(task) === "ordered" && filledQuantityOf(task) > 0;
}

/** 아직 체결되지 않은 주문 수량 (주). 주문 중이 아니면 0. */
export function remainingOrderQuantity(task: RebalancingTask): number {
  const open = openOrderOf(task);
  return open ? Math.max(0, open.quantity - open.filledQuantity) : 0;
}

/** 실제로 사고판 수량 (체결 수량 합). 체결된 것이 없으면 null. */
export function executedQuantityOf(task: RebalancingTask): number | null {
  const quantity = filledQuantityOf(task);
  return quantity > 0 ? quantity : null;
}

/** 실제로 사고판 평균가 (체결 금액 합 ÷ 수량 합). 체결된 것이 없으면 null. */
export function executedPriceOf(task: RebalancingTask): number | null {
  const quantity = filledQuantityOf(task);
  return quantity > 0 ? filledAmountOf(task) / quantity : null;
}

/** 종목을 이번 리밸런싱에서 사고판 가격 — 그 종목의 체결이 없으면 null. */
export function executedPriceFor(
  tasks: RebalancingTask[],
  market: string,
  ticker: string
): number | null {
  for (const task of tasks) {
    if (task.market !== market || task.ticker !== ticker) continue;
    const price = executedPriceOf(task);
    if (price !== null) return price;
  }
  return null;
}

// ─── 리밸런싱 상태 ──────────────────────────────────────────────────────────────

/** 리밸런싱에 걸린 계좌 — 지금 앱은 계좌 하나만 건다. 없으면 null. */
export function sessionAccount(session: RebalancingSession): RebalancingSessionAccount | null {
  return session.accounts[0] ?? null;
}

/** 리밸런싱에 걸린 계좌 id (`sessionAccount`). 없으면 null. */
export function sessionAccountId(session: RebalancingSession): string | null {
  return sessionAccount(session)?.accountId ?? null;
}

/**
 * 시작할 때 정한 거래 가능 금액 − 시작 예수금 (원). 양수면 새로 넣은 돈, 음수면 매매에 쓰지 않고 남겨 둔 돈.
 */
export function cashDeltaOf(account: RebalancingSessionAccount | null): number {
  return account ? account.tradableAmount - account.startCash : 0;
}

/** 끝난(완료·중단) 리밸런싱 — 더 이상 바꾸지 않는다 (계좌에 반영됐을 수 있다). */
export function isRebalancingCompleted(session: RebalancingSession): boolean {
  return session.status !== "in_progress";
}

/** 매매를 다 하지 않고 끝낸(중단한) 리밸런싱. */
export function isRebalancingStopped(session: RebalancingSession): boolean {
  return session.status === "stopped";
}

/**
 * 진행 중이면 언제든 끝낼 수 있다 — 매매를 다 하지 않았어도 된다 (그러면 중단으로 남는다).
 */
export function canCompleteRebalancing(session: RebalancingSession): boolean {
  return !isRebalancingCompleted(session);
}

/**
 * 진행 중인 리밸런싱을 끝낸다. 사고팔 할 일이 모두 체결됐으면 완료, 아니면 사용자가 남은 매매를 두고 끝낸
 * 중단(`stopReason` user). 이미 끝났으면 그대로.
 *
 * 계좌에 반영했으면(`resultPrices` 를 주면) 계좌 줄에 `applied` 를 적고, 결과 비중에 쓴 가격을 할 일·유지
 * 종목마다 `resultPrice` 로 남긴다 (결과는 시작 스냅샷 + 체결 + 이 가격으로 다시 계산한다).
 */
export function completeRebalancing(
  session: RebalancingSession,
  nowIso: string,
  resultPrices: ReadonlyMap<string, number> | null = null
): RebalancingSession {
  if (!canCompleteRebalancing(session)) return session;
  const allFilled = session.tasks.every(isFilled);
  const accountId = sessionAccountId(session);
  const priced = <T extends { id: string; resultPrice: number | null }>(row: T): T =>
    resultPrices ? { ...row, resultPrice: resultPrices.get(row.id) ?? null } : row;
  return {
    ...session,
    status: allFilled ? "completed" : "stopped",
    stopReason: allFilled ? null : "user",
    endedAt: nowIso,
    accounts: resultPrices
      ? session.accounts.map((a) => (a.accountId === accountId ? { ...a, applied: true } : a))
      : session.accounts,
    tasks: session.tasks.map(priced),
    holds: session.holds.map(priced),
  };
}

export function rebalancingProgress(session: RebalancingSession): { done: number; total: number } {
  return {
    done: session.tasks.filter(isFilled).length,
    total: session.tasks.length,
  };
}

/** 계좌에 진행 중인 리밸런싱 (한 계좌에 하나만 진행한다). */
export function findInProgressForAccount(
  sessions: RebalancingSession[],
  accountId: string
): RebalancingSession | undefined {
  return sessions.find(
    (s) => !isRebalancingCompleted(s) && s.accounts.some((a) => a.accountId === accountId)
  );
}

/**
 * 화면에 보일 할 일. 진행 중에는 남은 것만 보여 주고 (모두 체크했으면 빈 목록),
 * 전체 보기를 켰거나 끝난 리밸런싱이면 전부 보여 준다.
 */
export function visibleRebalancingTasks(
  session: RebalancingSession,
  showAll: boolean
): RebalancingTask[] {
  if (showAll || isRebalancingCompleted(session)) return session.tasks;
  return session.tasks.filter((t) => !isFilled(t));
}

/** 진행 중인 리밸런싱이 있는 계좌 id. 이런 계좌는 새 리밸런싱을 시작할 수 없다. */
export function inProgressAccountIds(sessions: RebalancingSession[]): Set<string> {
  return new Set(
    sessions
      .filter((s) => !isRebalancingCompleted(s))
      .flatMap((s) => s.accounts.map((a) => a.accountId))
  );
}

/** 화면의 매매 그룹 — 상태별로 나눈다. */
export type RebalancingTaskGroup = "pending" | "ordered";

/**
 * 할 일을 대기 / 주문 / 체결 그룹으로 나눈다 (각 그룹 안 순서는 원래 순서 그대로).
 *
 * `leaving` 은 방금 상태가 바뀌어 원래 그룹에서 빠지는 애니메이션 중인 할 일과 그 원래 그룹 —
 * 바뀐 모습을 잠깐 보여준 뒤 다음 그룹으로 옮기도록 그동안은 원래 그룹에 둔다.
 */
export function groupRebalancingTasks(
  tasks: RebalancingTask[],
  leaving: ReadonlyMap<string, RebalancingTaskGroup> = new Map()
): { pending: RebalancingTask[]; ordered: RebalancingTask[]; filled: RebalancingTask[] } {
  const groups = {
    pending: [] as RebalancingTask[],
    ordered: [] as RebalancingTask[],
    filled: [] as RebalancingTask[],
  };
  for (const t of tasks) groups[leaving.get(t.id) ?? rebalancingTaskStatus(t)].push(t);
  return groups;
}

// ─── 할 일 바꾸기 (주문 기록) ─────────────────────────────────────────────────────

/** 새 주문 (기기가 id 를 정한다 — uuid v7). */
/** 체결 금액 (수량 × 가격) — 주문의 `filledAmount` 는 금액이라 원 정수로 쌓는다 (v9). */
function tradeAmount(quantity: number, price: number): number {
  return Math.round(quantity * price);
}

function newOrder(
  quantity: number,
  price: number,
  nowIso: string,
  filled: boolean
): RebalancingOrder {
  return {
    id: uuidv7(Date.parse(nowIso) || Date.now()),
    quantity,
    price,
    filledQuantity: filled ? quantity : 0,
    filledAmount: filled ? tradeAmount(quantity, price) : 0,
    status: filled ? "filled" : "open",
    orderedAt: nowIso,
  };
}

const withOrders = (
  task: RebalancingTask,
  update: (orders: RebalancingOrder[]) => RebalancingOrder[]
): RebalancingTask => ({ ...task, orders: update(task.orders) });

const replaceOrder = (orders: RebalancingOrder[], next: RebalancingOrder): RebalancingOrder[] =>
  orders.map((o) => (o.id === next.id ? next : o));

function updateTask(
  session: RebalancingSession,
  taskId: string,
  update: (task: RebalancingTask) => RebalancingTask
): RebalancingSession {
  if (isRebalancingCompleted(session)) return session;
  const target = session.tasks.find((t) => t.id === taskId);
  if (!target) return session;
  const next = update(target);
  // 바뀐 것이 없으면 같은 리밸런싱을 돌려준다 (저장·동기화할 것이 없다).
  if (next === target) return session;
  return { ...session, tasks: session.tasks.map((t) => (t === target ? next : t)) };
}

function updateUnfilledTask(
  session: RebalancingSession,
  taskId: string,
  update: (task: RebalancingTask) => RebalancingTask
): RebalancingSession {
  const target = session.tasks.find((t) => t.id === taskId);
  if (!target || isFilled(target)) return session;
  return updateTask(session, taskId, update);
}

/**
 * 할 일 하나의 체결 여부를 뒤집는다 ("했음" 체크).
 *
 * - 대기면 권장 수량·시작 가격으로 바로 체결된 주문을 하나 만든다 (기록 없이 체크). 시세가 없어 권장
 *   수량·가격이 없으면 바꾸지 않는다 — 체결을 기록해야 한다.
 * - 주문 중이면 열린 주문의 잔량이 주문 가격으로 다 체결된 것으로 본다.
 * - 체결이면 되돌린다 (`unfilledTask`).
 *
 * 모두 체크해도 바로 끝나지 않는다 — 사용자가 "리밸런싱 완료하기"(`completeRebalancing`)를 눌러야 기록으로
 * 넘어간다. 끝난 리밸런싱은 더 이상 바꾸지 않는다.
 */
export function toggleRebalancingTask(
  session: RebalancingSession,
  taskId: string,
  nowIso: string = new Date().toISOString()
): RebalancingSession {
  return updateTask(session, taskId, (task) => {
    if (isFilled(task)) return unfilledTask(task);
    const open = openOrderOf(task);
    if (open) {
      const rest = Math.max(0, open.quantity - open.filledQuantity);
      return withOrders(task, (orders) =>
        replaceOrder(orders, {
          ...open,
          filledQuantity: open.filledQuantity + rest,
          filledAmount: open.filledAmount + tradeAmount(rest, open.price),
          status: "filled",
        })
      );
    }
    if (task.quantity === null || task.price === null || task.quantity <= 0) return task;
    const order = newOrder(task.quantity, task.price, nowIso, true);
    return withOrders(task, (orders) => [...orders, order]);
  });
}

/**
 * 체결을 되돌린 할 일. 체결된 것이 있는 마지막 주문이 잔량을 취소한 주문이면 다시 주문 중으로 (체결된 만큼은
 * 남는다), 다 체결된 주문이면 그 주문을 지운다 (기록 없이 체크한 것은 대기로 돌아간다). 체결 전이면 그대로.
 */
export function unfilledTask(task: RebalancingTask): RebalancingTask {
  if (!isFilled(task)) return task;
  const last = lastFilledOrderOf(task);
  if (!last) return task;
  if (last.status === "cancelled") {
    return withOrders(task, (orders) => replaceOrder(orders, { ...last, status: "open" }));
  }
  return withOrders(task, (orders) => orders.filter((o) => o.id !== last.id));
}

/**
 * 증권사에 넣은 주문을 기록한다 (열린 주문이 있으면 수량·가격을 정정한다). 체결한 할 일은 바꾸지 않는다 —
 * 체결을 먼저 되돌린다. 부분 체결된 주문은 이미 체결된 수량보다 많게만 정정할 수 있다.
 */
export function orderRebalancingTaskWith(
  session: RebalancingSession,
  taskId: string,
  orderedQuantity: number,
  orderedPrice: number,
  nowIso: string = new Date().toISOString()
): RebalancingSession {
  return updateUnfilledTask(session, taskId, (task) => {
    const open = openOrderOf(task);
    if (open) {
      if (orderedQuantity <= open.filledQuantity) return task;
      return withOrders(task, (orders) =>
        replaceOrder(orders, { ...open, quantity: orderedQuantity, price: orderedPrice })
      );
    }
    const order = newOrder(orderedQuantity, orderedPrice, nowIso, false);
    return withOrders(task, (orders) => [...orders, order]);
  });
}

/**
 * 주문을 취소한다 (잔량 취소). 체결된 것이 없으면 대기로 돌아가고, 부분 체결됐으면 체결된 수량·평균가로 체결을
 * 마친다. 취소한 주문은 기록으로 남는다. 체결한 할 일은 바꾸지 않는다.
 */
export function cancelRebalancingTaskOrder(
  session: RebalancingSession,
  taskId: string
): RebalancingSession {
  return updateUnfilledTask(session, taskId, (task) => {
    const open = openOrderOf(task);
    if (!open) return task;
    return withOrders(task, (orders) => replaceOrder(orders, { ...open, status: "cancelled" }));
  });
}

/**
 * 열린 주문의 체결을 기록한다. 앞선 체결과 합쳐 주문 수량에 못 미치면 부분 체결로 쌓고 잔량은 주문 중으로
 * 둔다. 주문 수량을 채우면(넘어도) 그 주문은 체결로 끝난다.
 */
export function fillRebalancingTaskOrder(
  session: RebalancingSession,
  taskId: string,
  quantity: number,
  price: number
): RebalancingSession {
  return updateUnfilledTask(session, taskId, (task) => {
    const open = openOrderOf(task);
    if (!open) return task;
    const filledQuantity = open.filledQuantity + quantity;
    const filledAmount = open.filledAmount + tradeAmount(quantity, price);
    return withOrders(task, (orders) =>
      replaceOrder(orders, {
        ...open,
        filledQuantity,
        filledAmount,
        status: filledQuantity >= open.quantity ? "filled" : "open",
      })
    );
  });
}

/**
 * 할 일을 실제로 사고판 수량·가격과 함께 체결로 기록한다 (이미 체결했으면 기록한 값을 바꾼다). 열린 주문이나
 * 체결된 마지막 주문이 있으면 그 주문을 그 수량·가격으로 다 체결된 주문으로 바꾸고, 없으면 새로 만든다.
 * 가격을 주지 않으면 기록한 평균가, 그것도 없으면 시작 시점 가격을 쓴다 (가격을 모르면 바꾸지 않는다).
 * 권장 수량(`quantity`)과 시작 시점 가격(`price`)은 그대로 두어 비교할 수 있게 한다.
 */
export function completeRebalancingTaskWith(
  session: RebalancingSession,
  taskId: string,
  executedQuantity: number,
  executedPrice?: number,
  nowIso: string = new Date().toISOString()
): RebalancingSession {
  return updateTask(session, taskId, (task) => {
    const price = executedPrice ?? executedPriceOf(task) ?? task.price;
    if (price === null) return task;
    const target = currentOrderOf(task);
    if (!target) {
      const order = newOrder(executedQuantity, price, nowIso, true);
      return withOrders(task, (orders) => [...orders, order]);
    }
    return withOrders(task, (orders) =>
      replaceOrder(orders, {
        ...target,
        quantity: executedQuantity,
        price,
        filledQuantity: executedQuantity,
        filledAmount: tradeAmount(executedQuantity, price),
        status: "filled",
      })
    );
  });
}
