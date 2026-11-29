import type { NotificationPermission } from "@mobile/lib/native/notifications";
import {
  NOTIFICATION_KINDS,
  type NotificationKind,
  REBALANCING_REMINDER_DAYS,
} from "@seedbook/domain/notifications";

/**
 * 알림 안내 — 알림 종류마다 그 알림이 뜻을 갖게 되는 때 한 번 묻는다 (계정별 기기 저장소에 물어본 것을 남긴다).
 *
 * - `goal`: 목표를 정했을 때 (첫 씨앗을 심으면 목표가 생긴다)
 * - `drift`: 포트폴리오 목표 비중을 정했을 때
 * - `rebalancing`: 처음 리밸런싱을 시작했을 때
 */

/** 예전의 한 번짜리 안내(첫 씨앗 뒤 "목표에 닿으면 알려 드릴까요?")를 물어봤다는 표시 — `goal` 안내로 본다. */
export const LEGACY_PROMPTED_KEY = "seedbook.notifications.prompted";

/** 이 종류를 물어봤다는 표시의 키 (계정별 기기 저장소). */
export const notificationAskKey = (kind: NotificationKind) =>
  `seedbook.notifications.asked.${kind}`;

export function askedNotificationKinds(storage: {
  getItem: (key: string) => string | null;
}): Set<NotificationKind> {
  const asked = new Set<NotificationKind>(
    NOTIFICATION_KINDS.filter((kind) => storage.getItem(notificationAskKey(kind)) !== null)
  );
  if (storage.getItem(LEGACY_PROMPTED_KEY) !== null) asked.add("goal");
  return asked;
}

interface AskPortfolio {
  goalAmount: number | null;
  growthStage: number;
  stageGoals: readonly unknown[];
  allocations: readonly { targetPercent: number }[];
}

const hasGoal = (p: AskPortfolio) =>
  p.goalAmount !== null || p.growthStage > 0 || p.stageGoals.length > 0;
const hasWeights = (p: AskPortfolio) => p.allocations.some((a) => a.targetPercent > 0);

/** 지금 물을 안내 (아직 묻지 않았고 때가 된 것 중 첫째). 없으면 null. */
export function dueNotificationAsk(input: {
  portfolios: readonly AskPortfolio[];
  /** 시작한 리밸런싱 수 (끝난 것 포함). */
  sessionCount: number;
  asked: ReadonlySet<NotificationKind>;
}): NotificationKind | null {
  const due: Record<NotificationKind, boolean> = {
    goal: input.portfolios.some(hasGoal),
    drift: input.portfolios.some(hasWeights),
    rebalancing: input.sessionCount > 0,
  };
  return NOTIFICATION_KINDS.find((kind) => due[kind] && !input.asked.has(kind)) ?? null;
}

/**
 * 때가 된 안내를 어떻게 할지.
 * - `wait`: 알림을 쓸 수 없는 곳(브라우저) — 묻지도 표시하지도 않는다.
 * - `skip`: 묻지 않고 물어본 것으로 남긴다 — 시스템 권한을 거절했거나(앱에서 다시 띄울 수 없다) 설정에서 이미
 *   그 알림을 껐다.
 * - `ask`: 묻는다. 권한을 아직 정하지 않았으면 "받기" 때 시스템 팝업, 이미 허용했으면 그 종류만 켠다.
 */
export function askDecision(
  permission: NotificationPermission,
  enabled: boolean
): "wait" | "skip" | "ask" {
  if (permission === "unavailable") return "wait";
  if (permission === "denied" || !enabled) return "skip";
  return "ask";
}

/** 안내 문구 — 언제 알리는지만 말한다 (사고팔라고 권하지 않는다). */
export const NOTIFICATION_ASK_COPY: Record<
  NotificationKind,
  { title: string; description: string }
> = {
  goal: {
    title: "목표에 닿으면 알려 드릴까요?",
    description:
      "평가금액이 정한 목표에 닿으면 장 마감 뒤 종가로 계산해서 알려 드려요. 설정에서 언제든 바꿀 수 있어요.",
  },
  drift: {
    title: "비중이 기준을 벗어나면 알려 드릴까요?",
    description:
      "지금 비중이 목표 비중에서 포트폴리오 기준보다 벗어나면 알려 드려요. 며칠째에 받을지는 설정에서 고를 수 있어요.",
  },
  rebalancing: {
    title: "할 일이 남으면 알려 드릴까요?",
    description: `리밸런싱을 시작하고 ${REBALANCING_REMINDER_DAYS}일이 지나도 할 일이 남아 있으면 알려 드려요. 설정에서 언제든 바꿀 수 있어요.`,
  },
};
