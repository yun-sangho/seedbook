import type { NotificationPermission } from "@mobile/lib/native/notifications";
import { m } from "@seedbook/domain/copy";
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
  goals: readonly unknown[];
  allocations: readonly { targetPercent: number }[];
}

/** 목표를 정한 적이 있는 포트폴리오 (진행 중이든 끝났든). */
const hasGoal = (p: AskPortfolio) => p.goals.length > 0;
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

/**
 * 안내 문구 — 언제 알리는지만 말한다 (사고팔라고 권하지 않는다). 부를 때마다 읽는다 — 받은 문구로 바뀐다
 * (`lib/live-copy.ts`).
 */
export function notificationAskCopy(kind: NotificationKind): {
  title: string;
  description: string;
} {
  switch (kind) {
    case "goal":
      return { title: m.notify_ask_goal_title(), description: m.notify_ask_goal_description() };
    case "drift":
      return { title: m.notify_ask_drift_title(), description: m.notify_ask_drift_description() };
    case "rebalancing":
      return {
        title: m.notify_ask_rebalancing_title(),
        description: m.notify_ask_rebalancing_description({ days: REBALANCING_REMINDER_DAYS }),
      };
  }
}
