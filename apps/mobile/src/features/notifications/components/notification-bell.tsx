"use client";

import { useEffect } from "react";
import { IconBellLine } from "@karrotmarket/react-monochrome-icon";
import { useCopyVersion } from "@mobile/lib/live-copy";
import { getStorageMode } from "@mobile/lib/storage-mode";
import { AppBarIconButton } from "@mobile/seed-design/ui/app-bar";
import { NotificationBadge, NotificationBadgePositioner } from "@seed-design/react";
import { m } from "@seedbook/domain/copy";
import { useNotificationInboxStore } from "../stores/notification-inbox-store";

/**
 * 루트 탭 앱바의 알림 벨 → 알림함. 읽지 않은 알림이 있으면 SEED Notification Badge(small, 아이콘 오른쪽 위)를
 * 단다. 클라우드 저장일 때 열 때·다시 볼 때 알림함을 받는다 (알림은 클라우드 저장에서만 온다).
 */
export function NotificationBell({ onClick }: { onClick: () => void }) {
  useCopyVersion();
  const unread = useNotificationInboxStore((s) => s.unread);
  const load = useNotificationInboxStore((s) => s.load);

  useEffect(() => {
    if (getStorageMode() !== "cloud") return;
    void load();
    const onVisibilityChange = () => {
      if (document.visibilityState === "visible") void load();
    };
    document.addEventListener("visibilitychange", onVisibilityChange);
    return () => document.removeEventListener("visibilitychange", onVisibilityChange);
  }, [load]);

  return (
    <AppBarIconButton
      aria-label={
        unread > 0
          ? m.home_notifications_bell_unread({ count: unread })
          : m.home_notifications_bell()
      }
      onClick={onClick}
    >
      <span className="relative inline-flex [&>svg]:size-full">
        <IconBellLine />
        {unread > 0 && (
          <NotificationBadgePositioner attach="icon" size="small">
            <NotificationBadge size="small" />
          </NotificationBadgePositioner>
        )}
      </span>
    </AppBarIconButton>
  );
}
