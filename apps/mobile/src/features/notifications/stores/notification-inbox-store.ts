import { accountFetch } from "@mobile/lib/account-storage";
import {
  INBOX_BEFORE_PARAM,
  INBOX_INCLUDE_NOTICES_QUERY,
  INBOX_LIMIT,
  type InboxNotification,
  inboxCursor,
  readNotificationInbox,
} from "@seedbook/domain/notifications";
import { create } from "zustand";

/**
 * 알림함 (`GET /api/me/notifications?include=notice`) — 자산 알림(cloud 모드)과 공지(모든 사용자). 서버 기록이 원본이라 기기에 저장하지 않는다 — 알림 벨·알림함이
 * 열릴 때 맨 앞 쪽을 받고, 끝까지 내리면 다음 쪽(`?before=<커서>`)을 더 받는다. 읽음·지우기는 화면에 바로 반영하고
 * 서버에 보낸다 (실패하면 다음에 받을 때 서버 값으로 돌아온다).
 */
interface NotificationInboxState {
  items: InboxNotification[];
  unread: number;
  /** 받은 것 뒤에 더 오래된 알림이 있다. */
  hasMore: boolean;
  /** `ready` 는 한 번이라도 받았다는 뜻 (그 뒤 받지 못해도 받은 것을 보여 준다). */
  status: "idle" | "loading" | "ready" | "error";
  /** 다음 쪽을 받는 중·받지 못함. */
  more: "idle" | "loading" | "error";
  load: () => Promise<void>;
  loadMore: () => Promise<void>;
  markRead: (keys: readonly string[]) => Promise<void>;
  markAllRead: () => Promise<void>;
  hide: (keys: readonly string[]) => Promise<void>;
  hideAll: () => Promise<void>;
}

const INBOX_PATH = "/api/me/notifications";

async function fetchPage(before: InboxNotification | null) {
  const cursor = before ? `&${INBOX_BEFORE_PARAM}=${encodeURIComponent(inboxCursor(before))}` : "";
  const response = await accountFetch(`${INBOX_PATH}?${INBOX_INCLUDE_NOTICES_QUERY}${cursor}`, {
    credentials: "include",
  });
  if (!response.ok) throw new Error(`inbox ${response.status}`);
  return readNotificationInbox(await response.json());
}

async function post(
  action: "read" | "hide",
  body: { keys: string[] } | { all: true }
): Promise<void> {
  try {
    await accountFetch(`${INBOX_PATH}/${action}`, {
      method: "POST",
      credentials: "include",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    });
  } catch {
    // 다음에 받을 때 서버 값으로 맞춘다.
  }
}

export const useNotificationInboxStore = create<NotificationInboxState>()((set, get) => ({
  items: [],
  unread: 0,
  hasMore: false,
  status: "idle",
  more: "idle",
  load: async () => {
    const before = get().status;
    if (before !== "ready") set({ status: "loading" });
    try {
      set({ ...(await fetchPage(null)), status: "ready", more: "idle" });
    } catch {
      set({ status: before === "ready" ? "ready" : "error" });
    }
  },
  loadMore: async () => {
    const { items, hasMore, more } = get();
    const last = items.at(-1);
    if (!hasMore || more === "loading" || !last) return;
    set({ more: "loading" });
    try {
      const page = await fetchPage(last);
      set((state) => {
        const known = new Set(state.items.map((item) => item.key));
        return {
          items: [...state.items, ...page.items.filter((item) => !known.has(item.key))],
          unread: page.unread,
          hasMore: page.hasMore,
          more: "idle",
        };
      });
    } catch {
      set({ more: "error" });
    }
  },
  markRead: async (keys) => {
    const unreadKeys = get()
      .items.filter((item) => keys.includes(item.key) && !item.read)
      .map((item) => item.key);
    if (unreadKeys.length === 0) return;
    set((state) => ({
      items: state.items.map((item) =>
        unreadKeys.includes(item.key) ? { ...item, read: true } : item
      ),
      unread: Math.max(0, state.unread - unreadKeys.length),
    }));
    await post("read", { keys: unreadKeys });
  },
  markAllRead: async () => {
    set((state) => ({ items: state.items.map((item) => ({ ...item, read: true })), unread: 0 }));
    await post("read", { all: true });
  },
  hide: async (keys) => {
    const hidden = new Set(keys);
    const unreadHidden = get().items.filter((item) => hidden.has(item.key) && !item.read).length;
    set((state) => ({
      items: state.items.filter((item) => !hidden.has(item.key)),
      unread: Math.max(0, state.unread - unreadHidden),
    }));
    // 서버는 한 번에 INBOX_LIMIT 개까지 받는다.
    const all = [...hidden];
    for (let start = 0; start < all.length; start += INBOX_LIMIT) {
      await post("hide", { keys: all.slice(start, start + INBOX_LIMIT) });
    }
  },
  hideAll: async () => {
    set({ items: [], unread: 0, hasMore: false });
    await post("hide", { all: true });
  },
}));
