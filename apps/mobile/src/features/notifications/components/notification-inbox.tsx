"use client";

import { type ReactNode, useEffect, useState } from "react";
import {
  IconArrowUpArrowDownLine,
  IconFlagLine,
  IconGearLine,
  IconNeedleScaleLine,
} from "@karrotmarket/react-monochrome-icon";
import { HeaderAction } from "@mobile/components/mobile/header-action";
import { useCopyVersion } from "@mobile/lib/live-copy";
import { getStorageMode } from "@mobile/lib/storage-mode";
import { ActionButton } from "@mobile/seed-design/ui/action-button";
import { Callout } from "@mobile/seed-design/ui/callout";
import { List, ListButtonItem } from "@mobile/seed-design/ui/list";
import { Icon, NotificationBadge } from "@seed-design/react";
import { m } from "@seedbook/domain/copy";
import type { InboxNotification, NotificationKind } from "@seedbook/domain/notifications";
import { useFlow } from "@stackflow/react";
import { useNotificationInboxStore } from "../stores/notification-inbox-store";
import { relativeTimeLabel } from "../utils/relative-time";
import { openNotification } from "./notification-runner";

const KIND_ICONS: Record<NotificationKind, ReactNode> = {
  goal: <IconFlagLine />,
  drift: <IconNeedleScaleLine />,
  rebalancing: <IconArrowUpArrowDownLine />,
};

/** 알림 종류 이름. 그릴 때마다 읽는다 — 받은 문구로 바뀐다 (`lib/live-copy.ts`). */
function kindLabel(kind: NotificationKind): string {
  switch (kind) {
    case "goal":
      return m.home_notifications_kind_goal();
    case "drift":
      return m.home_notifications_kind_drift();
    case "rebalancing":
      return m.home_notifications_kind_rebalancing();
  }
}

/**
 * 알림함 — 루트 탭 앱바의 알림 벨에서 연다. 서버가 보낸 알림을 최신순으로 보여 주고(`notification-inbox-store`),
 * 누르면 읽음으로 하고 그 알림의 화면을 연다 (푸시를 누른 것과 같은 곳, `notification-links.ts`). 앱바 오른쪽
 * 톱니바퀴는 알림 설정. 알림은 클라우드 저장에서만 받으므로 이 기기에만 저장하면 안내만 보인다.
 */
export function NotificationInbox() {
  useCopyVersion();
  const { push } = useFlow();
  const { items, unread, status, load, markRead, markAllRead } = useNotificationInboxStore();
  const [cloud, setCloud] = useState<boolean | null>(null);
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const isCloud = getStorageMode() === "cloud";
    setCloud(isCloud);
    if (!isCloud) return;
    void load();
    const onVisibilityChange = () => {
      if (document.visibilityState !== "visible") return;
      setNow(new Date());
      void load();
    };
    document.addEventListener("visibilitychange", onVisibilityChange);
    return () => document.removeEventListener("visibilitychange", onVisibilityChange);
  }, [load]);

  const open = (item: InboxNotification) => {
    void markRead([item.key]);
    openNotification({
      kind: item.kind,
      portfolioId: item.portfolioId ?? undefined,
      rebalancingId: item.rebalancingId ?? undefined,
    });
  };

  return (
    <>
      <HeaderAction>
        <ActionButton
          variant="ghost"
          size="small"
          layout="iconOnly"
          aria-label={m.home_notifications_settings()}
          onClick={() => push("Notifications", {})}
        >
          <Icon svg={<IconGearLine />} />
        </ActionButton>
      </HeaderAction>

      {cloud === false && (
        <div className="px-x4 pt-x4">
          <Callout tone="informative" description={m.home_notifications_local_notice()} />
        </div>
      )}

      {cloud && status === "error" && (
        <div className="flex flex-col items-center gap-x3 px-x4 pt-x10 text-center">
          <p className="t5-regular text-fg-neutral-muted">{m.home_notifications_load_failed()}</p>
          <ActionButton variant="neutralWeak" size="small" onClick={() => void load()}>
            {m.home_notifications_reload()}
          </ActionButton>
        </div>
      )}

      {cloud && status === "ready" && items.length === 0 && (
        <div className="flex flex-col items-center gap-x1 px-x4 pt-x10 text-center">
          <p className="t5-bold text-fg-neutral">{m.home_notifications_empty_title()}</p>
          <p className="t4-regular text-fg-neutral-muted">
            {m.home_notifications_empty_description()}
          </p>
        </div>
      )}

      {cloud && items.length > 0 && (
        <>
          {unread > 0 && (
            <div className="flex justify-end px-x4 pt-x2">
              <ActionButton
                variant="ghost"
                size="small"
                color="fg.neutralMuted"
                fontWeight="medium"
                onClick={() => void markAllRead()}
              >
                {m.home_notifications_mark_all_read()}
              </ActionButton>
            </div>
          )}
          <List aria-label={m.home_notifications_list_label()}>
            {items.map((item) => (
              <ListButtonItem
                key={item.key}
                alignItems="flex-start"
                onClick={() => open(item)}
                className="min-w-0"
                prefix={
                  <span
                    className="bg-bg-neutral-weak text-fg-neutral flex size-x10 items-center justify-center rounded-full [&>svg]:size-x5"
                    aria-hidden
                  >
                    {KIND_ICONS[item.kind]}
                  </span>
                }
                title={
                  // 한 칸 grid(minmax(0, 1fr)) 로 감싸야 제목이 행 너비에서 한 줄로 잘린다
                  <span className="grid grid-cols-1">
                    <span
                      className={`${item.read ? "t4-medium" : "t4-bold"} text-fg-neutral truncate`}
                    >
                      {item.title}
                    </span>
                  </span>
                }
                detail={
                  <span className="flex flex-col gap-x1">
                    <span className="t4-regular text-fg-neutral-muted">{item.body}</span>
                    <span className="t3-regular text-fg-neutral-subtle">
                      {kindLabel(item.kind)}
                    </span>
                  </span>
                }
                suffix={
                  <>
                    <span className="t3-regular text-fg-neutral-subtle">
                      {relativeTimeLabel(item.createdAt, now)}
                    </span>
                    {!item.read && (
                      <NotificationBadge size="small" aria-label={m.home_notifications_unread()} />
                    )}
                  </>
                }
              />
            ))}
          </List>
        </>
      )}
    </>
  );
}
