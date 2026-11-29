"use client";

import { useId, useState } from "react";
import { useNotificationInboxStore } from "@mobile/features/notifications/stores/notification-inbox-store";
import {
  LEGACY_PROMPTED_KEY,
  notificationAskKey,
} from "@mobile/features/notifications/utils/notification-asks";
import { accountFetch, accountStorage } from "@mobile/lib/account-storage";
import { reloadApp } from "@mobile/lib/device-storage";
import {
  currentDevNotificationState,
  type DevNotificationState,
  setDevNotificationState,
} from "@mobile/lib/native/dev-notifications";
import { List, ListButtonItem, ListRadioItem } from "@mobile/seed-design/ui/list";
import { ListHeader } from "@mobile/seed-design/ui/list-header";
import { Radiomark } from "@mobile/seed-design/ui/radio-group";
import { List as SeedList } from "@seed-design/react";
import { NOTIFICATION_KINDS } from "@seedbook/domain/notifications";
import { MenuCard } from "./menu-card";

const PERMISSION_CHOICES: { state: DevNotificationState; title: string; detail: string }[] = [
  {
    state: "prompt",
    title: "아직 정하지 않음",
    detail: "막 설치한 앱처럼, 받기를 누르면 바로 허용",
  },
  { state: "granted", title: "허용", detail: "알림을 허용한 앱" },
  { state: "denied", title: "거절", detail: "휴대폰 설정에서 알림을 막은 앱" },
  { state: "off", title: "흉내 안 함", detail: "운영 브라우저처럼 알림 화면이 보이지 않음" },
];

/**
 * 설정 메뉴의 "개발용" 카드 — 개발은 브라우저로 하므로, 앱에서만 보이는 상태를 브라우저에서 바꿔 본다. 앱 dev
 * 서버에서만 그린다 (`process.env.NODE_ENV === "development"` — 빌드·테스트에서는 빠진다). 개발용 스위치를 더할 때는 여기에 둔다.
 *
 * - 알림 권한 흉내 (`lib/native/dev-notifications.ts`, SEED List + Radiomark): 아직 정하지 않음(막 설치한 앱) / 허용 /
 *   거절 / 흉내 안 함. 바꾸면 앱을 다시 연다.
 * - 알림 안내 다시 받기: 이 계정에서 물어본 기록을 지운다 (`notification-asks.ts`).
 * - 예시 알림 넣기: 알림함에 종류마다 하나씩 (`POST /api/dev/notifications` — 알림은 장 마감 뒤에만 오므로).
 */
export function DevToolsCard() {
  const [notifications] = useState(currentDevNotificationState);
  const permissionId = useId();
  const [askReset, setAskReset] = useState(false);
  const [samples, setSamples] = useState<"idle" | "added" | "failed">("idle");

  const changeNotifications = (state: DevNotificationState) => {
    setDevNotificationState(state);
    void reloadApp();
  };

  const resetAsks = () => {
    for (const kind of NOTIFICATION_KINDS) accountStorage.removeItem(notificationAskKey(kind));
    accountStorage.removeItem(LEGACY_PROMPTED_KEY);
    setAskReset(true);
  };

  const addSamples = async () => {
    try {
      const response = await accountFetch("/api/dev/notifications", {
        method: "POST",
        credentials: "include",
      });
      if (!response.ok) throw new Error(`samples ${response.status}`);
      await useNotificationInboxStore.getState().load();
      setSamples("added");
    } catch {
      setSamples("failed");
    }
  };

  return (
    <MenuCard title="개발용" bare>
      <ListHeader id={permissionId} variant="mediumWeak">
        알림 권한 흉내
      </ListHeader>
      <List asChild>
        <SeedList.RadioRoot
          value={notifications}
          onValueChange={(value) => changeNotifications(value as DevNotificationState)}
          aria-labelledby={permissionId}
        >
          {PERMISSION_CHOICES.map(({ state, title, detail }) => (
            <ListRadioItem
              key={state}
              value={state}
              title={title}
              detail={detail}
              suffix={<Radiomark tone="neutral" size="large" />}
            />
          ))}
        </SeedList.RadioRoot>
      </List>
      <ListHeader variant="mediumWeak" className="pt-x3">
        알림 안내·알림함
      </ListHeader>
      <List>
        <ListButtonItem
          title="알림 안내 다시 받기"
          detail={
            askReset
              ? "지웠어요. 조건이 맞으면 다시 물어요"
              : "목표·비중·리밸런싱 안내를 물은 기록을 지워요"
          }
          onClick={resetAsks}
        />
        <ListButtonItem
          title="예시 알림 넣기"
          detail={
            samples === "added"
              ? "넣었어요. 알림 벨에서 확인해요"
              : samples === "failed"
                ? "넣지 못했어요 (dev 서버·로그인 확인)"
                : "알림함에 목표·비중·리밸런싱 알림을 하나씩 넣어요"
          }
          onClick={() => void addSamples()}
        />
      </List>
    </MenuCard>
  );
}
