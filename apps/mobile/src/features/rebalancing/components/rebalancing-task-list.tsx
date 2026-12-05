import type { RebalancingTask } from "@mobile/features/rebalancing/types/types";
import {
  executedPriceOf,
  executedQuantityOf,
  filledQuantityOf,
  isPartiallyFilled,
  openOrderOf,
  rebalancingTaskStatus,
  remainingOrderQuantity,
} from "@mobile/features/rebalancing/utils/rebalancing-session";
import { TRADE_BADGE_TONE } from "@mobile/features/rebalancing/utils/trade-tone";
import { Badge } from "@mobile/seed-design/ui/badge";
import { List, ListButtonItem, ListItem } from "@mobile/seed-design/ui/list";
import { formatWithCommas } from "@mobile/utils/number-format";
import type { RebalancingTaskSection } from "@seedbook/domain/collapsed-sections";
import { m } from "@seedbook/domain/copy";

/**
 * 매매 목록이 놓인 곳.
 * - `plan`: 시작 전 미리보기 — 아직 할 일이 아니라 누를 수 없고 상태 배지도 없다.
 * - `progress`: 진행 중 — 누르면 그 매매를 기록한다.
 * - `ended`: 끝난 기록 — 읽기만 한다.
 */
export type RebalancingTaskListMode = "plan" | "progress" | "ended";

/**
 * 리밸런싱 매매 목록. 시작 전 미리보기와 진행 중·끝난 리밸런싱이 같은 행을 써서, 시작하기 전에
 * 본 모양 그대로 할 일이 된다. 순서는 받은 그대로다.
 */
export function RebalancingTaskList({
  tasks,
  mode,
  onOpen,
}: {
  tasks: RebalancingTask[];
  mode: RebalancingTaskListMode;
  /** `progress` 에서 행을 누르면. */
  onOpen?: (taskId: string) => void;
}) {
  return (
    <List>
      {tasks.map((task) => (
        <RebalancingTaskRow
          key={task.id}
          task={task}
          mode={mode}
          onOpen={onOpen ? () => onOpen(task.id) : undefined}
        />
      ))}
    </List>
  );
}

/**
 * 할 일 한 줄. 왼쪽 상태 배지(주문한 뒤부터), 가운데 종목·총 금액, 오른쪽 팔기/사기·수량·주당 가격.
 */
function RebalancingTaskRow({
  task,
  mode,
  onOpen,
}: {
  task: RebalancingTask;
  mode: RebalancingTaskListMode;
  onOpen?: () => void;
}) {
  const content = {
    // 아직 손대지 않은 매매는 배지 없이 — 주문했거나 거래가 끝났을 때만 앞에 알린다.
    prefix: mode === "plan" ? undefined : <TaskStatusBadge task={task} ended={mode === "ended"} />,
    title: <span>{task.name || task.ticker || m.rebalancing_task_unnamed()}</span>,
    detail: <TaskDetail task={task} />,
    // 몇 주, 주당 얼마에 — 수량 아래 주당 가격을 두고 오른쪽 정렬해 같은 세로선에 놓이게 한다.
    suffix: (
      <span className="flex flex-col items-end gap-x0_5">
        <span className="flex items-center gap-x2 max-[359px]:flex-col max-[359px]:items-end max-[359px]:gap-x0_5">
          <Badge tone={TRADE_BADGE_TONE[task.action]} variant="outline">
            {isBuy(task) ? m.rebalancing_task_buy() : m.rebalancing_task_sell()}
          </Badge>
          <TaskQuantity task={task} />
        </span>
        <TaskPrice task={task} />
      </span>
    ),
  };
  // 미리보기와 완료된 기록은 누를 수 없다 — 완료된 기록은 계좌에 반영됐을 수 있어 흐리게 하지 않고 읽기만 한다.
  if (mode !== "progress" || !onOpen) return <ListItem {...content} />;
  return <ListButtonItem {...content} onClick={onOpen} />;
}

const isBuy = (task: RebalancingTask) => task.action === "buy";

/** 쉬운 말 상태. 진행 중에는 아직 손대지 않은 매매에 배지를 달지 않는다. */
const STATUS_BADGE: Record<
  RebalancingTaskSection,
  { label: (() => string) | null; tone: "neutral" | "informative" | "positive" }
> = {
  pending: { label: null, tone: "neutral" },
  ordered: { label: m.rebalancing_task_status_ordered, tone: "informative" },
  filled: { label: m.rebalancing_task_status_filled, tone: "positive" },
};

/** 끝난 리밸런싱에서는 "주문함" 이 앞으로 할 일처럼 보이지 않게 부른다. */
const ENDED_LABEL: Record<RebalancingTaskSection, () => string> = {
  pending: m.rebalancing_task_ended_pending,
  ordered: m.rebalancing_task_ended_ordered,
  filled: m.rebalancing_task_ended_filled,
};

function TaskStatusBadge({ task, ended }: { task: RebalancingTask; ended: boolean }) {
  const status = rebalancingTaskStatus(task);
  const { label, tone } = STATUS_BADGE[status];
  // 일부만 거래된 주문은 배지로 구분한다 (끝난 기록에서도 일부는 거래됐다).
  if (isPartiallyFilled(task)) {
    return (
      <Badge tone={tone} variant="weak">
        {m.rebalancing_task_status_partial()}
      </Badge>
    );
  }
  const shown = ended ? ENDED_LABEL[status] : label;
  if (shown === null) return null;
  return (
    <Badge tone={tone} variant="weak">
      {shown()}
    </Badge>
  );
}

/**
 * 행에 보여줄 수량·주당 가격 — 상태마다 그때 정해진 값을 쓴다.
 * 대기: 권장 수량 · 시작 시점 가격 / 주문: 주문 수량 · 주문가 / 체결: 체결 수량 · 체결가.
 */
function shownTrade(task: RebalancingTask): { quantity: number | null; price: number | null } {
  switch (rebalancingTaskStatus(task)) {
    case "filled":
      return { quantity: executedQuantityOf(task), price: roundedPrice(executedPriceOf(task)) };
    case "ordered":
      return {
        quantity: openOrderOf(task)?.quantity ?? null,
        price: openOrderOf(task)?.price ?? null,
      };
    case "pending":
      return { quantity: task.quantity, price: task.price };
  }
}

/** 평균 체결가처럼 원 아래 자리가 있는 가격은 원 단위로 보여 준다. */
const roundedPrice = (price: number | null) => (price === null ? null : Math.round(price));

/** 매매할 때 먼저 보는 건 몇 주인지 — 행 오른쪽에 크게. 수량을 모르면 비워 둔다. */
function TaskQuantity({ task }: { task: RebalancingTask }) {
  const { quantity } = shownTrade(task);
  if (quantity === null) return null;
  return (
    <span className="t5-bold text-fg-neutral tabular-nums">
      {m.rebalancing_task_quantity({ quantity: formatWithCommas(quantity) })}
    </span>
  );
}

/**
 * 주문 넣을 때 그대로 입력하는 주당 가격 — 수량 바로 아래에 같은 오른쪽 선으로 크게 둔다
 * (대기: 시작 시점 기준가 / 주문: 주문가 / 체결: 체결가). 시세를 몰랐으면 대신 권장 금액.
 */
function TaskPrice({ task }: { task: RebalancingTask }) {
  const { price } = shownTrade(task);
  return (
    <span className="t4-bold text-fg-neutral tabular-nums">
      {price !== null
        ? m.rebalancing_task_price_per_share({ price: formatWithCommas(price) })
        : m.rebalancing_task_amount({ amount: formatWithCommas(task.amount) })}
    </span>
  );
}

/**
 * 총 금액 (수량 × 주당 가격, 남은 예수금 계산과 같은 값) 과, 권장과 다른 수량으로 주문·체결했으면
 * 권장 수량. 시세를 몰라 총 금액이 오른쪽에 나온 행은 비운다.
 */
function TaskDetail({ task }: { task: RebalancingTask }) {
  const { quantity, price } = shownTrade(task);
  if (isPartiallyFilled(task)) {
    // 부분 체결: 주문 수량 중 몇 주가 체결됐고 몇 주가 남았는지.
    return (
      <span className="tabular-nums">
        {m.rebalancing_task_partially_filled({
          filled: formatWithCommas(filledQuantityOf(task)),
          remaining: formatWithCommas(remainingOrderQuantity(task)),
        })}
      </span>
    );
  }
  const differs = !!quantity && task.quantity !== null && quantity !== task.quantity;
  const total = quantity !== null && price !== null ? Math.round(quantity * price) : null;
  if (total === null && !differs) return null;
  return <span className="tabular-nums">{detailText(total, differs ? task.quantity : null)}</span>;
}

/** 총 금액과 (권장과 다르게 거래했으면) 권장 수량 — 문장 하나로 고른다. */
function detailText(total: number | null, planned: number | null): string {
  const quantity = formatWithCommas(planned ?? 0);
  if (total === null) return m.rebalancing_task_planned_quantity({ quantity });
  if (planned === null) return m.rebalancing_task_total({ total: formatWithCommas(total) });
  return m.rebalancing_task_total_and_planned({ total: formatWithCommas(total), quantity });
}
