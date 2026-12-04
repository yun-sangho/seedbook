import { type ReactNode, useEffect, useRef } from "react";
import {
  IconArrowUpArrowDownLine,
  IconFlagLine,
  IconMegaphoneLine,
  IconNeedleScaleLine,
} from "@karrotmarket/react-monochrome-icon";
import { useCopyVersion } from "@mobile/lib/live-copy";
import { ActionButton } from "@mobile/seed-design/ui/action-button";
import { ProgressCircle } from "@mobile/seed-design/ui/progress-circle";
import { NotificationBadge } from "@seed-design/react";
import { m } from "@seedbook/domain/copy";
import type { InboxKind, InboxNotification } from "@seedbook/domain/notifications";
import { useNotificationInboxStore } from "../stores/notification-inbox-store";
import type { InboxSectionId } from "../utils/inbox-sections";
import { relativeTimeLabel } from "../utils/relative-time";

/**
 * 알림함(`notification-inbox.tsx`)과 알림 지우기(`notification-inbox-delete.tsx`)가 같이 쓰는 행 조각 — 같은 알림이
 * 두 화면에서 같은 모양으로 보인다. 문구는 그릴 때마다 읽는다 (`lib/live-copy.ts`).
 */

const KIND_ICONS: Record<InboxKind, ReactNode> = {
  goal: <IconFlagLine />,
  drift: <IconNeedleScaleLine />,
  rebalancing: <IconArrowUpArrowDownLine />,
  notice: <IconMegaphoneLine />,
};

function kindLabel(kind: InboxKind): string {
  switch (kind) {
    case "goal":
      return m.home_notifications_kind_goal();
    case "drift":
      return m.home_notifications_kind_drift();
    case "rebalancing":
      return m.home_notifications_kind_rebalancing();
    case "notice":
      return m.home_notifications_kind_notice();
  }
}

export function inboxSectionLabel(id: InboxSectionId): string {
  switch (id) {
    case "today":
      return m.home_notifications_section_today();
    case "yesterday":
      return m.home_notifications_section_yesterday();
    case "week":
      return m.home_notifications_section_week();
    case "earlier":
      return m.home_notifications_section_earlier();
  }
}

export function inboxRowKindIcon(item: InboxNotification) {
  return (
    <span
      className="bg-bg-neutral-weak text-fg-neutral flex size-x10 items-center justify-center rounded-full [&>svg]:size-x5"
      aria-hidden
    >
      {KIND_ICONS[item.kind]}
    </span>
  );
}

/** 종류(작게) 위, 제목 아래. 읽지 않은 것은 제목을 굵게. */
export function inboxRowTitle(item: InboxNotification) {
  return (
    // 한 칸 grid(minmax(0, 1fr)) 로 감싸야 제목이 행 너비에서 한 줄로 잘린다
    <span className="grid grid-cols-1">
      <span className="t3-regular text-fg-neutral-subtle">{kindLabel(item.kind)}</span>
      <span className={`${item.read ? "t4-medium" : "t4-bold"} text-fg-neutral truncate`}>
        {item.title}
      </span>
    </span>
  );
}

/** 본문. 공지는 두 줄로 접는다 (전체는 알림함의 바텀시트). */
export function inboxRowDetail(item: InboxNotification) {
  return (
    <span
      className={`t4-regular text-fg-neutral-muted ${item.kind === "notice" ? "line-clamp-2 whitespace-pre-line" : ""}`}
    >
      {item.body}
    </span>
  );
}

/** 보낸 시각과 읽지 않음 점. */
export function inboxRowSuffix(item: InboxNotification, now: Date) {
  return (
    <>
      <span className="t3-regular text-fg-neutral-subtle">
        {relativeTimeLabel(item.createdAt, now)}
      </span>
      {!item.read && <NotificationBadge size="small" aria-label={m.home_notifications_unread()} />}
    </>
  );
}

/** 이 요소가 화면에 들어오면 부른다. IntersectionObserver 가 없으면 아무것도 하지 않는다. */
function useWhenVisible(onVisible: () => void, enabled: boolean) {
  const ref = useRef<HTMLDivElement | null>(null);
  const latest = useRef(onVisible);
  latest.current = onVisible;
  useEffect(() => {
    const node = ref.current;
    if (!enabled || !node || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver((entries) => {
      if (entries.some((entry) => entry.isIntersecting)) latest.current();
    });
    observer.observe(node);
    return () => observer.disconnect();
  }, [enabled]);
  return ref;
}

/** 목록 끝 — 화면에 들어오면 이전 알림을 더 받는다. 받지 못하면 "다시 시도". 더 없으면 그리지 않는다. */
export function InboxLoadMore() {
  useCopyVersion();
  const hasMore = useNotificationInboxStore((s) => s.hasMore);
  const more = useNotificationInboxStore((s) => s.more);
  const loadMore = useNotificationInboxStore((s) => s.loadMore);
  const ref = useWhenVisible(() => void loadMore(), hasMore && more === "idle");
  if (!hasMore) return null;
  return (
    <div ref={ref} className="flex flex-col items-center gap-x3 px-x4 py-x6">
      {more === "error" ? (
        <>
          <p className="t4-regular text-fg-neutral-muted">
            {m.home_notifications_load_more_failed()}
          </p>
          <ActionButton variant="neutralWeak" size="small" onClick={() => void loadMore()}>
            {m.common_retry()}
          </ActionButton>
        </>
      ) : (
        <ProgressCircle size="24" tone="neutral" aria-label={m.common_data_loading()} />
      )}
    </div>
  );
}
