"use client";

import { useState } from "react";
import {
  LEGACY_PROMPTED_KEY,
  notificationAskKey,
} from "@mobile/features/notifications/utils/notification-asks";
import { accountStorage } from "@mobile/lib/account-storage";
import { reloadApp } from "@mobile/lib/device-storage";
import {
  currentDevNotificationState,
  type DevNotificationState,
  setDevNotificationState,
} from "@mobile/lib/native/dev-notifications";
import { ListButtonItem } from "@mobile/seed-design/ui/list";
import { SegmentedControl, SegmentedControlItem } from "@mobile/seed-design/ui/segmented-control";
import { NOTIFICATION_KINDS } from "@seedbook/domain/notifications";
import { MenuCard } from "./menu-card";

const PERMISSION_LABELS: Record<DevNotificationState, string> = {
  off: "끔",
  prompt: "아직",
  granted: "허용",
  denied: "거절",
};

/**
 * 설정 메뉴의 "개발용" 카드 — 개발은 브라우저로 하므로, 앱에서만 보이는 상태를 브라우저에서 바꿔 본다. 앱 dev
 * 서버에서만 그린다 (`process.env.NODE_ENV === "development"` — 빌드·테스트에서는 빠진다). 개발용 스위치를 더할 때는 여기에 둔다.
 *
 * - 알림 권한 흉내 (`lib/native/dev-notifications.ts`): 끔 / 아직(막 설치한 앱) / 허용 / 거절. 바꾸면 앱을 다시 연다.
 * - 알림 안내 다시 받기: 이 계정에서 물어본 기록을 지운다 (`notification-asks.ts`).
 */
export function DevToolsCard() {
  const [notifications] = useState(currentDevNotificationState);
  const [askReset, setAskReset] = useState(false);

  const changeNotifications = (state: DevNotificationState) => {
    setDevNotificationState(state);
    void reloadApp();
  };

  const resetAsks = () => {
    for (const kind of NOTIFICATION_KINDS) accountStorage.removeItem(notificationAskKey(kind));
    accountStorage.removeItem(LEGACY_PROMPTED_KEY);
    setAskReset(true);
  };

  return (
    <MenuCard title="개발용">
      <li className="px-x5 py-x3 list-none">
        <p className="t4-medium text-fg-neutral pb-x2">알림 권한 흉내</p>
        <SegmentedControl
          aria-label="알림 권한 흉내"
          value={notifications}
          onValueChange={(value) => changeNotifications(value as DevNotificationState)}
          className="w-full"
        >
          {(Object.keys(PERMISSION_LABELS) as DevNotificationState[]).map((state) => (
            <SegmentedControlItem key={state} value={state}>
              {PERMISSION_LABELS[state]}
            </SegmentedControlItem>
          ))}
        </SegmentedControl>
      </li>
      <ListButtonItem
        title="알림 안내 다시 받기"
        detail={
          askReset
            ? "지웠어요. 조건이 맞으면 다시 물어요"
            : "목표·비중·리밸런싱 안내를 물은 기록을 지워요"
        }
        onClick={resetAsks}
      />
    </MenuCard>
  );
}
