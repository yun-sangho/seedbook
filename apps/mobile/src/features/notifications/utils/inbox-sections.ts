import { kstDateString } from "@seedbook/domain/kst";
import { type InboxNotification, kstDaysBetween } from "@seedbook/domain/notifications";

/** 알림함 날짜 묶음 — 오늘 · 어제 · 지난 7일 · 이전 (KST 달력일). */
export type InboxSectionId = "today" | "yesterday" | "week" | "earlier";

export interface InboxSection {
  id: InboxSectionId;
  items: InboxNotification[];
}

const ORDER: readonly InboxSectionId[] = ["today", "yesterday", "week", "earlier"];
/** 이 날수 안(오늘 포함 7일)이면 "지난 7일". */
const WEEK_DAYS = 7;

function sectionOf(createdAt: string, today: string): InboxSectionId {
  const time = Date.parse(createdAt);
  if (Number.isNaN(time)) return "earlier";
  const days = kstDaysBetween(kstDateString(new Date(time)), today);
  if (days <= 0) return "today";
  if (days === 1) return "yesterday";
  if (days < WEEK_DAYS) return "week";
  return "earlier";
}

/** 최신순 알림을 날짜 묶음으로 나눈다. 빈 묶음은 뺀다. 묶음 안 순서는 받은 그대로. */
export function inboxSections(items: readonly InboxNotification[], now: Date): InboxSection[] {
  const today = kstDateString(now);
  const groups = new Map<InboxSectionId, InboxNotification[]>();
  for (const item of items) {
    const id = sectionOf(item.createdAt, today);
    const group = groups.get(id);
    if (group) group.push(item);
    else groups.set(id, [item]);
  }
  return ORDER.flatMap((id) => {
    const sectionItems = groups.get(id);
    return sectionItems ? [{ id, items: sectionItems }] : [];
  });
}
