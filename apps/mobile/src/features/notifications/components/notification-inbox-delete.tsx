import { useEffect, useMemo, useState } from "react";
import { BottomAction } from "@mobile/components/mobile/bottom-action";
import { useCopyVersion } from "@mobile/lib/live-copy";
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
import { Checkmark } from "@mobile/seed-design/ui/checkbox";
import { List, ListCheckItem } from "@mobile/seed-design/ui/list";
import { ListHeader } from "@mobile/seed-design/ui/list-header";
import { m } from "@seedbook/domain/copy";
import { useFlow } from "@stackflow/react";
import { useNotificationInboxStore } from "../stores/notification-inbox-store";
import { inboxSections } from "../utils/inbox-sections";
import {
  InboxLoadMore,
  inboxRowDetail,
  inboxRowSuffix,
  inboxRowTitle,
  inboxSectionLabel,
} from "./inbox-rows";

/**
 * 알림 지우기 — 알림함 앱바의 휴지통에서 연다. 알림함과 같은 목록(날짜 묶음·끝에서 더 받기)을 체크박스로 고르고
 * 하단 "N개 지우기", 또는 "모두 지우기"(확인 뒤). 다 지우면 알림함으로 돌아간다. 지운 것은 서버에 남지 않고
 * 알림함에서 사라진다 (`POST /api/me/notifications/hide`).
 */
export function NotificationInboxDelete() {
  useCopyVersion();
  const { pop } = useFlow();
  const { items, status, load, hide, hideAll } = useNotificationInboxStore();
  const [now] = useState(() => new Date());
  const [selected, setSelected] = useState<ReadonlySet<string>>(() => new Set());
  const [confirmHideAll, setConfirmHideAll] = useState(false);
  const sections = useMemo(() => inboxSections(items, now), [items, now]);

  // 바로 들어왔으면(주소로) 알림함을 받는다.
  useEffect(() => {
    if (status === "idle") void load();
  }, [status, load]);

  // 다 지우면 알림함으로.
  useEffect(() => {
    if (status === "ready" && items.length === 0) pop();
  }, [status, items.length, pop]);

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

  return (
    <>
      {sections.map((section) => (
        <section key={section.id}>
          <ListHeader as="h3">{inboxSectionLabel(section.id)}</ListHeader>
          <List as="fieldset" aria-label={inboxSectionLabel(section.id)}>
            {section.items.map((item) => (
              <ListCheckItem
                key={item.key}
                alignItems="flex-start"
                className="min-w-0"
                prefix={<Checkmark tone="neutral" size="large" />}
                checked={selected.has(item.key)}
                onCheckedChange={(checked) => toggle(item.key, checked)}
                title={inboxRowTitle(item)}
                detail={inboxRowDetail(item)}
                suffix={inboxRowSuffix(item, now)}
              />
            ))}
          </List>
        </section>
      ))}
      <InboxLoadMore />

      {items.length > 0 && (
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
    </>
  );
}
