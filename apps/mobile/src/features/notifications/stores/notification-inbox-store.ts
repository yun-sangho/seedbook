"use client";

import { accountFetch } from "@mobile/lib/account-storage";
import {
  INBOX_INCLUDE_NOTICES_QUERY,
  type InboxNotification,
  readNotificationInbox,
} from "@seedbook/domain/notifications";
import { create } from "zustand";

/**
 * 알림함 (`GET /api/me/notifications?include=notice`) — 자산 알림(cloud 모드)과 공지(모든 사용자). 서버 기록이 원본이라 기기에 저장하지 않는다 — 알림 벨·알림함이
 * 열릴 때 받는다. 읽음 표시는 화면에 바로 반영하고 서버에 보낸다 (실패하면 다음에 받을 때 서버 값으로 돌아온다).
 */
interface NotificationInboxState {
  items: InboxNotification[];
  unread: number;
  /** `ready` 는 한 번이라도 받았다는 뜻 (그 뒤 받지 못해도 받은 것을 보여 준다). */
  status: "idle" | "loading" | "ready" | "error";
  load: () => Promise<void>;
  markRead: (keys: readonly string[]) => Promise<void>;
  markAllRead: () => Promise<void>;
}

const INBOX_PATH = "/api/me/notifications";

async function postRead(body: { keys: string[] } | { all: true }): Promise<void> {
  try {
    await accountFetch(`${INBOX_PATH}/read`, {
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
  status: "idle",
  load: async () => {
    const before = get().status;
    if (before !== "ready") set({ status: "loading" });
    try {
      const response = await accountFetch(`${INBOX_PATH}?${INBOX_INCLUDE_NOTICES_QUERY}`, {
        credentials: "include",
      });
      if (!response.ok) throw new Error(`inbox ${response.status}`);
      set({ ...readNotificationInbox(await response.json()), status: "ready" });
    } catch {
      set({ status: before === "ready" ? "ready" : "error" });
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
    await postRead({ keys: unreadKeys });
  },
  markAllRead: async () => {
    set((state) => ({ items: state.items.map((item) => ({ ...item, read: true })), unread: 0 }));
    await postRead({ all: true });
  },
}));
