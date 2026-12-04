import { type ReactNode, useEffect, useMemo, useRef, useState } from "react";
import {
  IconArrowUpArrowDownLine,
  IconFlagLine,
  IconGearLine,
  IconMegaphoneLine,
  IconNeedleScaleLine,
} from "@karrotmarket/react-monochrome-icon";
import { BottomAction } from "@mobile/components/mobile/bottom-action";
import { HeaderAction } from "@mobile/components/mobile/header-action";
import { useCopyVersion } from "@mobile/lib/live-copy";
import { getStorageMode } from "@mobile/lib/storage-mode";
import { ActionButton } from "@mobile/seed-design/ui/action-button";
import {
  AlertDialogAction,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogRoot,
  AlertDialogTitle,
} from "@mobile/seed-design/ui/alert-dialog";
import {
  BottomSheetBody,
  BottomSheetContent,
  BottomSheetFooter,
  BottomSheetRoot,
} from "@mobile/seed-design/ui/bottom-sheet";
import { Callout } from "@mobile/seed-design/ui/callout";
import { Checkmark } from "@mobile/seed-design/ui/checkbox";
import { List, ListButtonItem, ListCheckItem } from "@mobile/seed-design/ui/list";
import { ListHeader } from "@mobile/seed-design/ui/list-header";
import { ProgressCircle } from "@mobile/seed-design/ui/progress-circle";
import { Icon, NotificationBadge } from "@seed-design/react";
import { m } from "@seedbook/domain/copy";
import type { InboxKind, InboxNotification } from "@seedbook/domain/notifications";
import { useFlow } from "@stackflow/react";
import { useNotificationInboxStore } from "../stores/notification-inbox-store";
import { type InboxSectionId, inboxSections } from "../utils/inbox-sections";
import { relativeTimeLabel } from "../utils/relative-time";
import { openNotification } from "./notification-runner";

const KIND_ICONS: Record<InboxKind, ReactNode> = {
  goal: <IconFlagLine />,
  drift: <IconNeedleScaleLine />,
  rebalancing: <IconArrowUpArrowDownLine />,
  notice: <IconMegaphoneLine />,
};

/** 알림 종류 이름. 그릴 때마다 읽는다 — 받은 문구로 바뀐다 (`lib/live-copy.ts`). */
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

function sectionLabel(id: InboxSectionId): string {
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

/** 공지 링크를 브라우저로 연다 (앱에서는 시스템 브라우저가 연다). */
function openNoticeLink(url: string) {
  window.open(url, "_blank", "noopener,noreferrer");
}

/** 이 요소가 화면에 들어오면 부른다 — 목록 끝에서 다음 쪽을 받는다. IntersectionObserver 가 없으면 아무것도 하지 않는다. */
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

/**
 * 알림함 — 루트 탭 앱바의 알림 벨에서 연다. 서버의 알림을 최신순으로 날짜별(오늘·어제·지난 7일·이전)로 묶어
 * 보여 주고(`notification-inbox-store`), 끝까지 내리면 이전 알림을 더 받는다. 누르면 읽음으로 하고 그 알림의 화면을
 * 연다 (푸시를 누른 것과 같은 곳, `notification-links.ts`). 공지는 목록에서 두 줄로 접고, 누르면 바텀시트에 본문
 * 전체와 링크("자세히 보기")를 보여 준다. 앱바의 "편집" 으로 골라 지우거나 모두 지우고, 톱니바퀴는 알림 설정.
 * 공지는 저장 위치와 상관없이 오고, 자산 알림(목표·포트폴리오·리밸런싱)은 클라우드 저장에서만 온다 — 이 기기에만
 * 저장하면 그 안내를 위에 둔다.
 */
export function NotificationInbox() {
  useCopyVersion();
  const { push } = useFlow();
  const {
    items,
    unread,
    hasMore,
    status,
    more,
    load,
    loadMore,
    markRead,
    markAllRead,
    hide,
    hideAll,
  } = useNotificationInboxStore();
  const [cloud, setCloud] = useState<boolean | null>(null);
  const [now, setNow] = useState(() => new Date());
  const [editing, setEditing] = useState(false);
  const [selected, setSelected] = useState<ReadonlySet<string>>(() => new Set());
  const [openNotice, setOpenNotice] = useState<InboxNotification | null>(null);
  const [confirmHideAll, setConfirmHideAll] = useState(false);
  const sections = useMemo(() => inboxSections(items, now), [items, now]);
  const loadMoreRef = useWhenVisible(() => void loadMore(), hasMore && more === "idle");

  useEffect(() => {
    setCloud(getStorageMode() === "cloud");
    void load();
    const onVisibilityChange = () => {
      if (document.visibilityState !== "visible") return;
      setNow(new Date());
      void load();
    };
    document.addEventListener("visibilitychange", onVisibilityChange);
    return () => document.removeEventListener("visibilitychange", onVisibilityChange);
  }, [load]);

  // 다 지우면 편집을 끝낸다.
  useEffect(() => {
    if (items.length === 0) setEditing(false);
  }, [items.length]);

  const startEditing = () => {
    setSelected(new Set());
    setEditing(true);
  };

  const toggle = (key: string, checked: boolean) => {
    setSelected((current) => {
      const next = new Set(current);
      if (checked) next.add(key);
      else next.delete(key);
      return next;
    });
  };

  const hideSelected = () => {
    void hide([...selected]);
    setSelected(new Set());
  };

  const open = (item: InboxNotification) => {
    void markRead([item.key]);
    if (item.kind === "notice") {
      setOpenNotice(item);
      return;
    }
    openNotification({
      kind: item.kind,
      portfolioId: item.portfolioId ?? undefined,
      rebalancingId: item.rebalancingId ?? undefined,
    });
  };

  const rowPrefix = (item: InboxNotification) => (
    <span
      className="bg-bg-neutral-weak text-fg-neutral flex size-x10 items-center justify-center rounded-full [&>svg]:size-x5"
      aria-hidden
    >
      {KIND_ICONS[item.kind]}
    </span>
  );

  const rowTitle = (item: InboxNotification) => (
    // 한 칸 grid(minmax(0, 1fr)) 로 감싸야 제목이 행 너비에서 한 줄로 잘린다
    <span className="grid grid-cols-1">
      <span className="t3-regular text-fg-neutral-subtle">{kindLabel(item.kind)}</span>
      <span className={`${item.read ? "t4-medium" : "t4-bold"} text-fg-neutral truncate`}>
        {item.title}
      </span>
    </span>
  );

  const rowDetail = (item: InboxNotification) => (
    <span
      className={`t4-regular text-fg-neutral-muted ${item.kind === "notice" ? "line-clamp-2 whitespace-pre-line" : ""}`}
    >
      {item.body}
    </span>
  );

  const rowSuffix = (item: InboxNotification) => (
    <>
      <span className="t3-regular text-fg-neutral-subtle">
        {relativeTimeLabel(item.createdAt, now)}
      </span>
      {!item.read && <NotificationBadge size="small" aria-label={m.home_notifications_unread()} />}
    </>
  );

  return (
    <>
      <HeaderAction>
        {editing ? (
          <ActionButton variant="ghost" size="small" onClick={() => setEditing(false)}>
            {m.home_notifications_edit_done()}
          </ActionButton>
        ) : (
          <>
            {items.length > 0 && (
              <ActionButton variant="ghost" size="small" onClick={startEditing}>
                {m.home_notifications_edit()}
              </ActionButton>
            )}
            <ActionButton
              variant="ghost"
              size="small"
              layout="iconOnly"
              aria-label={m.home_notifications_settings()}
              onClick={() => push("Notifications", {})}
            >
              <Icon svg={<IconGearLine />} />
            </ActionButton>
          </>
        )}
      </HeaderAction>

      {cloud === false && (
        <div className="px-x4 pt-x4">
          <Callout tone="informative" description={m.home_notifications_local_assets_notice()} />
        </div>
      )}

      {cloud !== null && status === "error" && (
        <div className="flex flex-col items-center gap-x3 px-x4 pt-x10 text-center">
          <p className="t5-regular text-fg-neutral-muted">{m.home_notifications_load_failed()}</p>
          <ActionButton variant="neutralWeak" size="small" onClick={() => void load()}>
            {m.home_notifications_reload()}
          </ActionButton>
        </div>
      )}

      {cloud !== null && status === "ready" && items.length === 0 && (
        <div className="flex flex-col items-center gap-x1 px-x4 pt-x10 text-center">
          <p className="t5-bold text-fg-neutral">{m.home_notifications_empty_title()}</p>
          <p className="t4-regular text-fg-neutral-muted">
            {cloud
              ? m.home_notifications_empty_description()
              : m.home_notifications_empty_description_local()}
          </p>
        </div>
      )}

      {cloud !== null && items.length > 0 && (
        <>
          {!editing && unread > 0 && (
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
          {sections.map((section) => (
            <section key={section.id}>
              <ListHeader as="h3">{sectionLabel(section.id)}</ListHeader>
              <List aria-label={sectionLabel(section.id)}>
                {section.items.map((item) =>
                  editing ? (
                    <ListCheckItem
                      key={item.key}
                      alignItems="flex-start"
                      className="min-w-0"
                      prefix={<Checkmark tone="neutral" size="large" />}
                      checked={selected.has(item.key)}
                      onCheckedChange={(checked) => toggle(item.key, checked)}
                      title={rowTitle(item)}
                      detail={rowDetail(item)}
                      suffix={rowSuffix(item)}
                    />
                  ) : (
                    <ListButtonItem
                      key={item.key}
                      alignItems="flex-start"
                      onClick={() => open(item)}
                      className="min-w-0"
                      prefix={rowPrefix(item)}
                      title={rowTitle(item)}
                      detail={rowDetail(item)}
                      suffix={rowSuffix(item)}
                    />
                  )
                )}
              </List>
            </section>
          ))}
          {hasMore && (
            <div ref={loadMoreRef} className="flex flex-col items-center gap-x3 px-x4 py-x6">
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
          )}
        </>
      )}

      {editing && (
        <BottomAction>
          <div className="flex gap-x2">
            <ActionButton
              variant="neutralWeak"
              size="large"
              flexGrow
              onClick={() => setConfirmHideAll(true)}
            >
              {m.home_notifications_hide_all()}
            </ActionButton>
            <ActionButton
              variant="criticalSolid"
              size="large"
              flexGrow
              disabled={selected.size === 0}
              onClick={hideSelected}
            >
              {selected.size > 0
                ? m.home_notifications_hide_selected({ count: selected.size })
                : m.home_notifications_hide_confirm()}
            </ActionButton>
          </div>
        </BottomAction>
      )}

      <AlertDialogRoot open={confirmHideAll} onOpenChange={setConfirmHideAll}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{m.home_notifications_hide_all_title()}</AlertDialogTitle>
            <AlertDialogDescription>
              {m.home_notifications_hide_all_description()}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <div className="flex w-full gap-x2">
              <AlertDialogAction variant="neutralWeak" size="large" flexGrow>
                {m.common_cancel()}
              </AlertDialogAction>
              <AlertDialogAction
                variant="criticalSolid"
                size="large"
                flexGrow
                onClick={() => void hideAll()}
              >
                {m.home_notifications_hide_confirm()}
              </AlertDialogAction>
            </div>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialogRoot>

      <BottomSheetRoot
        open={openNotice !== null}
        onOpenChange={(next) => {
          if (!next) setOpenNotice(null);
        }}
      >
        {openNotice && (
          <BottomSheetContent title={openNotice.title}>
            <BottomSheetBody>
              <div className="flex flex-col gap-x2 pb-x4">
                <p className="t3-regular text-fg-neutral-subtle">
                  {relativeTimeLabel(openNotice.createdAt, now)}
                </p>
                <p className="t5-regular text-fg-neutral whitespace-pre-line break-keep">
                  {openNotice.body}
                </p>
              </div>
            </BottomSheetBody>
            {openNotice.url && (
              <BottomSheetFooter>
                <ActionButton
                  size="large"
                  className="w-full"
                  onClick={() => openNotice.url && openNoticeLink(openNotice.url)}
                >
                  {m.home_notifications_notice_open_link()}
                </ActionButton>
              </BottomSheetFooter>
            )}
          </BottomSheetContent>
        )}
      </BottomSheetRoot>
    </>
  );
}
