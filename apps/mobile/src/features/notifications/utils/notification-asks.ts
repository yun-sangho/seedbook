import type { NotificationPermission } from "@mobile/lib/native/notifications";
import { m } from "@seedbook/domain/copy";
import {
  NOTIFICATION_KINDS,
  type NotificationKind,
  REBALANCING_REMINDER_DAYS,
} from "@seedbook/domain/notifications";

/**
 * 알림 안내 — 알림 종류마다 그 알림이 뜻을 갖게 되는 **행동 바로 뒤에** 한 번 묻는다 (계정별 기기 저장소에 물어본
 * 것을 남긴다). 상태(목표·비중·리밸런싱이 있는지)로 묻지 않는다 — 이미 그 상태인 계정이 앱을 열거나, 새 기기·동기화로
 * 데이터를 받았을 때 홈에서 갑자기 묻지 않게. 행동은 store 동작이 `requestNotificationAsk` 로 알린다.
 *
 * - `goal`: 목표를 정했을 때 (씨앗 심기·목표 금액 저장)
 * - `drift`: 포트폴리오 목표 비중(0 보다 큰)을 저장했을 때 (포트폴리오를 만들 때는 묻지 않는다)
 * - `rebalancing`: 리밸런싱을 시작했을 때 (처음 한 번만 묻는다)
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

type AskListener = (kind: NotificationKind) => void;
const askListeners = new Set<AskListener>();

/** 사용자가 이 종류 알림이 뜻을 갖게 되는 행동을 했다 — 안내(`NotificationPrompt`)가 듣고 있으면 묻는다. */
export function requestNotificationAsk(kind: NotificationKind): void {
  for (const listener of askListeners) listener(kind);
}

/** 안내 요청을 듣는다. 그만 들을 때 부를 함수를 돌려준다. */
export function onNotificationAskRequest(listener: AskListener): () => void {
  askListeners.add(listener);
  return () => {
    askListeners.delete(listener);
  };
}

/**
 * 때가 된 안내를 어떻게 할지.
 * - `wait`: 알림을 쓸 수 없는 곳(브라우저) — 묻지도 표시하지도 않는다.
 * - `skip`: 묻지 않고 물어본 것으로 남긴다 — 시스템 권한을 거절했거나(앱에서 다시 띄울 수 없다), 설정에서 이미
 *   그 알림을 껐거나, 이미 권한을 허용했다 (설정 기본값이 모두 켜짐이라 그 알림은 이미 받는다 — 한 종류에서 "알림
 *   받기" 를 누른 뒤 다른 종류를 다시 묻지 않게).
 * - `ask`: 묻는다 — 권한을 아직 정하지 않았을 때만. "받기" 때 시스템 팝업을 띄운다.
 */
export function askDecision(
  permission: NotificationPermission,
  enabled: boolean
): "wait" | "skip" | "ask" {
  if (permission === "unavailable") return "wait";
  if (permission === "prompt" && enabled) return "ask";
  return "skip";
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
