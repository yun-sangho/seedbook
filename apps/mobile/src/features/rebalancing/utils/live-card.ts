import { formatWithCommas } from "@mobile/utils/number-format";
import { m } from "@seedbook/domain/copy";
import type { RebalancingSession, RebalancingTask, RebalancingTaskAction } from "../types/types";
import { nextRebalancingAction } from "./next-rebalancing-action";
import {
  filledAmountOf,
  filledQuantityOf,
  openOrderOf,
  rebalancingProgress,
  rebalancingTaskStatus,
  remainingOrderQuantity,
  sessionAccount,
} from "./rebalancing-session";

/**
 * 리밸런싱 중 앱 밖(iOS 잠금화면·다이내믹 아일랜드, Android 진행 알림)에 띄우는 카드의 내용.
 *
 * 카드는 거래 한 건("2/3")만 보인다 — 앱 단계 화면이 보고 있는 거래(`focusTaskId`), 없으면 추천 단계. 버튼은 없다:
 * 누르면 그 리밸런싱 화면이 열리고, 기록은 앱에서 한다 (기록하면 앱이 카드를 다시 보낸다).
 * 문구는 모두 여기서 카탈로그로 만든다. 네이티브(`SeedbookLiveActivity`)는 받은 글자를 자리에 놓기만 해서, 문구를
 * 고치려고 스토어 빌드를 내지 않는다.
 */
export interface LiveCardItem {
  /** 종목 이름 (없으면 티커). */
  name: string;
  /** 종목 코드 — 다이내믹 아일랜드 접은 모습 카메라 왼쪽. */
  ticker: string;
  action: RebalancingTaskAction;
  /** "매수"·"매도" */
  actionLabel: string;
  /** 수량 — 끝났으면 거래된 수량, 주문했으면 남은 주문 수량, 아니면 권장 수량 ("169주"). 모르면 빈 문자열. */
  quantity: string;
  /** 다이내믹 아일랜드 접은 모습 카메라 오른쪽 수량 — 매도 "-7", 매수 "+169". 모르면 빈 문자열. */
  signedQuantity: string;
  /** 1주 가격 — "주당 11,830원" (끝났으면 거래된 평균가, 주문했으면 주문가, 아니면 시작 시점 가격).
   * 가격을 모르는 할 일(시세 없이 시작)이면 계획 금액 "총 50,000원". */
  price: string;
  /** "끝남"·"주문함", 대기면 빈 문자열. */
  status: string;
  /** 끝난(체결) 거래 — "끝남" 배지를 초록으로. */
  done: boolean;
  /** 전체 거래 중 몇 번째인지 — "2/3" (앱 단계 화면과 같다). */
  position: string;
}

export interface RebalancingLiveCard {
  sessionId: string;
  /** 카드를 누르면 열 앱 경로. 스킴은 네이티브가 그 앱의 것으로 붙인다. */
  path: string;
  /** "ISA 계좌 리밸런싱 중" — 잠금화면 맨 위 왼쪽. 계좌를 모르면 "리밸런싱 중". */
  title: string;
  /** 계좌 이름 "ISA 계좌" — 펼친 다이내믹 아일랜드 카메라 왼쪽 (좁아서 "리밸런싱 중" 없이). */
  account: string;
  /** 끝난(체결) 거래 수 · 전체 거래 수. */
  done: number;
  total: number;
  /** 남은 거래 수. */
  remaining: number;
  /** 다이내믹 아일랜드 접은 모습은 보이는 거래의 종목 코드(왼쪽)·수량(오른쪽)이고, 거래를 보이지 않을 때(숨기기·다 끝남)만
   * 씨드북 로고와 이 문구다 — 남은 거래 수별 (0 → "다 끝남", n → "남은 n건"). */
  remainingLabels: string[];
  /** 보이는 거래 — 앱 단계 화면이 보고 있는 거래, 없으면 추천 단계(`nextRebalancingAction`). 종목·수량 숨기기거나 다
   * 끝났으면 null. */
  item: LiveCardItem | null;
  /** `item` 이 없을 때의 큰 줄 · 작은 줄 — "남은 거래 2건" / "모든 거래를 마쳤어요" + 마무리 안내. */
  headline: string;
  detail: string;
}

export interface LiveCardInput {
  session: RebalancingSession;
  /** 단계 화면과 같은 순서의 할 일 (팔기 → 사기, `sortRebalancingTasks`). */
  tasks: RebalancingTask[];
  /** 지금 주문가능금액 (`rebalancingCashOutlook().now`). 계좌를 몰라 계산할 수 없으면 null. */
  available: number | null;
  /** 종목·수량을 보일지 (설정 "종목·수량 숨기기" 가 꺼져 있으면 true). */
  showDetails: boolean;
  /** 앱 단계 화면이 보고 있는 거래 (고르지 않았으면 null — 추천 단계). */
  focusTaskId?: string | null;
}

const STATUS_LABEL = {
  filled: m.rebalancing_task_status_filled,
  ordered: m.rebalancing_task_status_ordered,
  pending: () => "",
} as const;

/** 리밸런싱 세션 화면 경로 (`/rebalancing/sessions/:id`). */
export function rebalancingSessionPath(sessionId: string): string {
  return `/rebalancing/sessions/${sessionId}`;
}

/** 거래 한 건 — 끝났으면 거래된 수량·평균가, 주문했으면 남은 주문 수량·주문가, 아니면 권장 수량·시작 시점 가격
 * (단계 화면과 같은 기준). */
function liveCardItem(task: RebalancingTask, position: number, count: number): LiveCardItem {
  const status = rebalancingTaskStatus(task);
  const open = openOrderOf(task);
  let quantity: number | null;
  let price: number | null;
  if (status === "filled") {
    quantity = filledQuantityOf(task);
    price = filledAmountOf(task) / quantity;
  } else {
    quantity = open ? remainingOrderQuantity(task) : task.quantity;
    price = open ? open.price : task.price;
  }
  return {
    name: task.name || task.ticker,
    ticker: task.ticker,
    action: task.action,
    actionLabel: task.action === "sell" ? m.rebalancing_task_sell() : m.rebalancing_task_buy(),
    quantity:
      quantity !== null
        ? m.rebalancing_live_quantity({ quantity: formatWithCommas(quantity) })
        : "",
    signedQuantity:
      quantity !== null ? `${task.action === "sell" ? "-" : "+"}${formatWithCommas(quantity)}` : "",
    price:
      price !== null
        ? m.rebalancing_live_price({ price: formatWithCommas(Math.round(price)) })
        : m.rebalancing_task_total({ total: formatWithCommas(Math.round(task.amount)) }),
    status: STATUS_LABEL[status](),
    done: status === "filled",
    position: m.rebalancing_live_position({ current: position + 1, count }),
  };
}

export function rebalancingLiveCard({
  session,
  tasks,
  available,
  showDetails,
  focusTaskId = null,
}: LiveCardInput): RebalancingLiveCard {
  const { done, total } = rebalancingProgress(session);
  const account = sessionAccount(session)?.accountName ?? "";
  const remaining = tasks.filter((t) => rebalancingTaskStatus(t) !== "filled");
  const base = {
    sessionId: session.id,
    path: rebalancingSessionPath(session.id),
    title: m.rebalancing_live_title({ account }).trim(),
    account,
    done,
    total,
    remaining: remaining.length,
    remainingLabels: Array.from({ length: tasks.length + 1 }, (_, count) =>
      count === 0
        ? m.rebalancing_live_compact_done()
        : m.rebalancing_live_compact_remaining({ count })
    ),
  };

  if (remaining.length === 0) {
    return {
      ...base,
      item: null,
      headline: m.rebalancing_steps_all_done_title(),
      detail: m.rebalancing_live_done_detail(),
    };
  }
  if (!showDetails) {
    return {
      ...base,
      item: null,
      headline: m.rebalancing_live_remaining({ count: remaining.length }),
      detail: "",
    };
  }
  const focused = tasks.findIndex((t) => t.id === focusTaskId);
  const next = nextRebalancingAction(tasks, available);
  const recommended =
    next.kind === "done"
      ? tasks.findIndex((t) => rebalancingTaskStatus(t) !== "filled")
      : tasks.indexOf(next.task);
  const index = Math.max(0, focused >= 0 ? focused : recommended);
  return {
    ...base,
    item: liveCardItem(tasks[index] as RebalancingTask, index, tasks.length),
    headline: "",
    detail: "",
  };
}
