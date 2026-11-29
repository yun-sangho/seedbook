import type {
  RebalancingResult,
  RebalancingSession,
  RebalancingSessionAccount,
  RebalancingTask,
  RebalancingTaskStatus,
} from "../types/types";

/** 대기 / 주문 (주문 수량·가격을 기록했고 아직 체결 전) / 체결 — 저장된 상태 그대로. */
export function rebalancingTaskStatus(task: RebalancingTask): RebalancingTaskStatus {
  return task.status;
}

const isFilled = (task: RebalancingTask): boolean => task.status === "filled";

const isNumber = (value: number | null | undefined): value is number =>
  value !== null && value !== undefined;

/** 리밸런싱에 걸린 계좌 — 지금 앱은 계좌 하나만 건다. 없으면 null. */
export function sessionAccount(session: RebalancingSession): RebalancingSessionAccount | null {
  return session.accounts[0] ?? null;
}

/** 리밸런싱에 걸린 계좌 id (`sessionAccount`). 없으면 null. */
export function sessionAccountId(session: RebalancingSession): string | null {
  return sessionAccount(session)?.accountId ?? null;
}

/**
 * 할 일 하나의 체결 여부를 뒤집는다. 대기·주문 중이면 체결로 (기록한 체결 값은 그대로 — 없으면 권장
 * 수량·시작 가격대로 거래한 것으로 본다). 체결을 취소하면 주문을 기록했었으면 주문 중으로 (부분 체결
 * 기록 — 주문 수량보다 적게 체결된 것 — 은 남기고, 아니면 지운다), 아니면 체결 값을 지우고 대기로
 * 돌아간다. 모두 체크해도 바로 완료되지 않는다 —
 * 사용자가 "리밸런싱 완료하기"(`completeRebalancing`)를 눌러야 기록으로 넘어간다
 * (다 체크하지 않아도 완료할 수 있다).
 * 완료된 리밸런싱은 (계좌에 반영됐을 수 있으므로) 더 이상 바꾸지 않는다.
 */
export function toggleRebalancingTask(
  session: RebalancingSession,
  taskId: string
): RebalancingSession {
  if (isRebalancingCompleted(session)) return session;
  if (!session.tasks.some((t) => t.id === taskId)) return session;
  return {
    ...session,
    tasks: session.tasks.map((t) => (t.id === taskId ? toggledTask(t) : t)),
  };
}

function toggledTask(task: RebalancingTask): RebalancingTask {
  return isFilled(task) ? unfilledTask(task) : { ...task, status: "filled" };
}

/**
 * 체결을 취소한 할 일. 주문을 기록했었으면 주문 중으로 (주문 수량보다 적게 체결된 부분 체결 기록은
 * 남기고 아니면 지운다), 아니면 체결 값을 지우고 대기로. 체결 전이면 그대로.
 */
export function unfilledTask(task: RebalancingTask): RebalancingTask {
  if (!isFilled(task)) return task;
  const { orderedQuantity, orderedPrice, filledQuantity } = task;
  if (isNumber(orderedQuantity) && isNumber(orderedPrice)) {
    const partial = isNumber(filledQuantity) && filledQuantity < orderedQuantity;
    return partial
      ? { ...task, status: "ordered" }
      : { ...task, status: "ordered", filledQuantity: null, filledAmount: null };
  }
  return { ...task, status: "pending", filledQuantity: null, filledAmount: null };
}

/**
 * 진행 중이면 언제든 완료할 수 있다 — 매매를 다 하지 않았어도 된다.
 * 체크하지 않은 매매는 체크하지 않은 채로 기록에 남는다.
 */
export function canCompleteRebalancing(session: RebalancingSession): boolean {
  return !isRebalancingCompleted(session);
}

/**
 * 진행 중인 리밸런싱을 완료 기록으로 넘긴다. 이미 완료됐으면 그대로 돌려준다.
 * 계좌에 반영했으면 반영 후 구성(`result`)을 그 계좌(`sessionAccount`) 에 함께 남긴다.
 */
export function completeRebalancing(
  session: RebalancingSession,
  nowIso: string,
  result: RebalancingResult | null = null
): RebalancingSession {
  if (!canCompleteRebalancing(session)) return session;
  const accountId = sessionAccountId(session);
  return {
    ...session,
    completedAt: nowIso,
    accounts: session.accounts.map((a) => (a.accountId === accountId ? { ...a, result } : a)),
  };
}

export function isRebalancingCompleted(session: RebalancingSession): boolean {
  return session.completedAt !== null;
}

/** 매매를 다 하지 않고 끝낸(종료한) 리밸런싱. */
export function isRebalancingStopped(session: RebalancingSession): boolean {
  return isRebalancingCompleted(session) && session.tasks.some((t) => !isFilled(t));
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
 * 전체 보기를 켰거나 완료된 리밸런싱이면 전부 보여 준다.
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

/**
 * 증권사에 넣은 주문을 기록한다 (이미 주문했으면 값을 바꾼다). 체결한 할 일은 바꾸지 않는다 —
 * 체결을 먼저 취소한다. 부분 체결된 주문은 이미 체결된 수량보다 많게만 정정할 수 있다.
 */
export function orderRebalancingTaskWith(
  session: RebalancingSession,
  taskId: string,
  orderedQuantity: number,
  orderedPrice: number
): RebalancingSession {
  const target = session.tasks.find((t) => t.id === taskId);
  if (target && orderedQuantity <= filledQuantityOf(target)) return session;
  return updateUnfilledTask(session, taskId, (t) => ({
    ...t,
    status: "ordered",
    orderedQuantity,
    orderedPrice,
  }));
}

/**
 * 주문을 취소한다. 체결된 것이 없으면 대기로 돌아가고, 부분 체결됐으면 잔량만 취소해 체결된
 * 수량·평균가로 체결을 마친다 (잔량 취소). 체결한 할 일은 바꾸지 않는다.
 */
export function cancelRebalancingTaskOrder(
  session: RebalancingSession,
  taskId: string
): RebalancingSession {
  return updateUnfilledTask(session, taskId, (t) =>
    isPartiallyFilled(t)
      ? finishFill(t, filledQuantityOf(t), t.filledAmount ?? 0)
      : { ...t, status: "pending", orderedQuantity: null, orderedPrice: null }
  );
}

/**
 * 주문의 체결을 기록한다 (주문 중인 할 일만). 이번 체결과 앞선 부분 체결을 합쳐 주문 수량에 못
 * 미치면 부분 체결로 쌓고 잔량은 주문 중으로 둔다. 주문 수량을 채우면(넘어도) 합친 수량·금액으로
 * 체결을 마친다 (체결을 취소하면 주문 중으로 돌아가고 체결 기록은 지운다 — `toggleRebalancingTask`).
 */
export function fillRebalancingTaskOrder(
  session: RebalancingSession,
  taskId: string,
  quantity: number,
  price: number
): RebalancingSession {
  const target = session.tasks.find((t) => t.id === taskId);
  if (!target || rebalancingTaskStatus(target) !== "ordered") return session;
  return updateUnfilledTask(session, taskId, (t) => {
    const filledQuantity = filledQuantityOf(t) + quantity;
    const filledAmount = (t.filledAmount ?? 0) + quantity * price;
    if (filledQuantity < (t.orderedQuantity ?? 0)) return { ...t, filledQuantity, filledAmount };
    return finishFill(t, filledQuantity, filledAmount);
  });
}

/** 합친 수량·금액으로 체결을 마친다 (체결 가격은 평균가 = 금액 ÷ 수량). 주문 기록은 남긴다. */
function finishFill(task: RebalancingTask, quantity: number, amount: number): RebalancingTask {
  return { ...task, status: "filled", filledQuantity: quantity, filledAmount: amount };
}

/** 부분 체결로 지금까지 체결된 수량 (주). 부분 체결이 없었으면 0. */
export function filledQuantityOf(task: RebalancingTask): number {
  return task.filledQuantity ?? 0;
}

/** 주문 중이고 일부가 체결된 할 일 — 체결된 만큼은 거래한 것으로 보고 잔량은 주문 중으로 둔다. */
export function isPartiallyFilled(task: RebalancingTask): boolean {
  return rebalancingTaskStatus(task) === "ordered" && filledQuantityOf(task) > 0;
}

/** 아직 체결되지 않은 주문 수량 (주). 주문 중이 아니면 0. */
export function remainingOrderQuantity(task: RebalancingTask): number {
  if (rebalancingTaskStatus(task) !== "ordered") return 0;
  return Math.max(0, (task.orderedQuantity ?? 0) - filledQuantityOf(task));
}

function updateUnfilledTask(
  session: RebalancingSession,
  taskId: string,
  update: (task: RebalancingTask) => RebalancingTask
): RebalancingSession {
  if (isRebalancingCompleted(session)) return session;
  const target = session.tasks.find((t) => t.id === taskId);
  if (!target || isFilled(target)) return session;
  return { ...session, tasks: session.tasks.map((t) => (t.id === taskId ? update(t) : t)) };
}

/**
 * 할 일을 실제로 사고판 수량·가격과 함께 체결로 기록한다 (`filledQuantity` = 수량, `filledAmount` =
 * 수량 × 가격). 이미 체결한 할 일이면 기록한 값을 바꾼다. 권장 수량(`quantity`)과 시작 시점
 * 가격(`price`)은 그대로 두어 비교할 수 있게 한다. 가격을 주지 않으면 이미 기록한 체결 평균가를 쓰고,
 * 기록한 가격이 없으면 금액을 비워 둔다 (시작 시점 가격으로 본다).
 */
export function completeRebalancingTaskWith(
  session: RebalancingSession,
  taskId: string,
  executedQuantity: number,
  executedPrice?: number
): RebalancingSession {
  if (isRebalancingCompleted(session)) return session;
  if (!session.tasks.some((t) => t.id === taskId)) return session;
  return {
    ...session,
    tasks: session.tasks.map((t) => {
      if (t.id !== taskId) return t;
      const price = executedPrice ?? recordedFillPrice(t);
      return {
        ...t,
        status: "filled",
        filledQuantity: executedQuantity,
        filledAmount: price === null ? null : executedQuantity * price,
      };
    }),
  };
}

/** 기록한 체결 평균가 (금액 ÷ 수량). 기록한 수량·금액이 없거나 수량이 0 이면 null. */
function recordedFillPrice(task: RebalancingTask): number | null {
  const { filledQuantity, filledAmount } = task;
  if (!isNumber(filledQuantity) || !isNumber(filledAmount) || filledQuantity === 0) return null;
  return filledAmount / filledQuantity;
}

/**
 * 실제로 사고판 수량. 부분 체결된 주문이면 지금까지 체결된 수량, 체결하지 않았으면 null,
 * 수량 없이 체크했으면 권장 수량.
 */
export function executedQuantityOf(task: RebalancingTask): number | null {
  if (!isFilled(task)) return isPartiallyFilled(task) ? filledQuantityOf(task) : null;
  return task.filledQuantity ?? task.quantity;
}

/**
 * 실제로 사고판 가격 (주당). 부분 체결된 주문이면 지금까지 체결된 평균가, 체결하지 않았으면
 * null, 가격 없이 체크했으면 시작 시점 가격.
 */
export function executedPriceOf(task: RebalancingTask): number | null {
  if (!isFilled(task)) {
    return isPartiallyFilled(task) ? (task.filledAmount ?? 0) / filledQuantityOf(task) : null;
  }
  return recordedFillPrice(task) ?? task.price;
}

/** 종목을 이번 리밸런싱에서 사고판 가격 — 그 종목의 완료한 매매가 없으면 null. */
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
