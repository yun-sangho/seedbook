"use client";

import { accountFetch, createAccountStateStorage } from "@mobile/lib/account-storage";
import {
  DEFAULT_NOTIFICATION_SETTINGS,
  type NotificationSettings,
  readNotificationSettings,
} from "@seedbook/domain/notifications";
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";

/**
 * 알림 설정 (`@seedbook/domain/notifications`). 서버가 알림을 판단하므로 원본은 계정의 서버 설정
 * (`/api/me/notification-settings`) 이고, 모든 기기에 같이 적용된다. 기기에는 마지막으로 본 값을 계정별 기기
 * 저장소에 둔다 (서버에 닿기 전에도 화면이 그려지게).
 *
 * - 바꾸면 바로 서버에 보낸다. 보내지 못했으면 `unsaved` 로 남겨 다음 `syncNotificationSettings` 때 보낸다.
 * - 서버에 저장한 적이 없으면(`saved: false`) 이 기기의 값을 올린다 — 기기마다 고르던 예전 설정을 이어받는다.
 */
interface NotificationSettingsState extends NotificationSettings {
  /** 서버에 아직 보내지 못한 변경이 있다. */
  unsaved: boolean;
  update: (changes: Partial<NotificationSettings>) => void;
}

const SETTINGS_PATH = "/api/me/notification-settings";

export const useNotificationSettingsStore = create<NotificationSettingsState>()(
  persist(
    (set) => ({
      ...DEFAULT_NOTIFICATION_SETTINGS,
      unsaved: false,
      update: (changes) => {
        const next = readNotificationSettings({ ...currentNotificationSettings(), ...changes });
        set({ ...next, unsaved: true });
        void saveToServer(next).then((ok) => {
          if (ok && sameSettings(currentNotificationSettings(), next)) set({ unsaved: false });
        });
      },
    }),
    {
      name: "seedbook.notifications",
      storage: createJSONStorage(() => createAccountStateStorage()),
      version: 1,
      partialize: ({ update: _, ...state }) => state,
      merge: (persisted, current) => ({
        ...current,
        ...readNotificationSettings(persisted),
        unsaved:
          typeof persisted === "object" &&
          persisted !== null &&
          (persisted as { unsaved?: unknown }).unsaved === true,
      }),
    }
  )
);

/** 지금 설정 (함수·저장 상태 없이). */
export function currentNotificationSettings(): NotificationSettings {
  return readNotificationSettings(useNotificationSettingsStore.getState());
}

const sameSettings = (a: NotificationSettings, b: NotificationSettings) =>
  JSON.stringify(a) === JSON.stringify(b);

async function saveToServer(settings: NotificationSettings): Promise<boolean> {
  try {
    const response = await accountFetch(SETTINGS_PATH, {
      method: "PUT",
      credentials: "include",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(settings),
    });
    return response.ok;
  } catch {
    return false;
  }
}

/**
 * 서버 설정과 맞춘다 (앱을 열 때·설정 화면을 열 때). 보내지 못한 변경이 있거나 서버에 저장한 적이 없으면 이 기기의
 * 값을 올리고, 아니면 서버 값을 받는다. 서버에 닿지 못하면 기기 값을 그대로 쓴다.
 */
export async function syncNotificationSettings(): Promise<void> {
  const store = useNotificationSettingsStore;
  try {
    const response = await accountFetch(SETTINGS_PATH, { credentials: "include" });
    if (!response.ok) return;
    const body = (await response.json()) as { settings?: unknown; saved?: unknown };
    if (store.getState().unsaved || body.saved !== true) {
      const local = currentNotificationSettings();
      // 보내는 동안 바뀌었으면 그 변경(`update`)이 다시 보낸다.
      if ((await saveToServer(local)) && sameSettings(currentNotificationSettings(), local)) {
        store.setState({ unsaved: false });
      }
      return;
    }
    store.setState({ ...readNotificationSettings(body.settings), unsaved: false });
  } catch {
    // 다음에 다시 맞춘다.
  }
}
