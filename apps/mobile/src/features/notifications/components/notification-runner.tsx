"use client";

import { useEffect } from "react";
import { openScreen, switchTab } from "@mobile/app/_stack/stack-control";
import { usePortfolioStore } from "@mobile/features/portfolio/stores/portfolio-store";
import { useRebalancingStore } from "@mobile/features/rebalancing/stores/rebalancing-store";
import { isNativeAppUserAgent } from "@mobile/lib/device";
import {
  clearLocalReminders,
  type NotificationTap,
  onNotificationTap,
  registerPushDevice,
} from "@mobile/lib/native/notifications";
import { getStorageMode } from "@mobile/lib/storage-mode";
import { anyNotificationEnabled, SERVER_NOTIFICATION_KINDS } from "@seedbook/domain/notifications";
import {
  currentNotificationSettings,
  syncNotificationSettings,
  useNotificationSettingsStore,
} from "../stores/notification-settings-store";
import { notificationTarget } from "../utils/notification-links";

/** 권한을 새로 받았을 때(알림 안내·설정 화면) 등록을 다시 하라는 이벤트. */
export const NOTIFICATIONS_CHANGED_EVENT = "seedbook:notifications-changed";

/** 알림(푸시·알림함)을 누르면 그 알림의 화면으로 (`notification-links.ts`). */
export function openNotification(tap: NotificationTap) {
  const target = notificationTarget(tap, {
    portfolio: (id) => usePortfolioStore.getState().portfolios.some((p) => p.id === id),
    rebalancing: (id) => useRebalancingStore.getState().sessions.some((s) => s.id === id),
  });
  if ("screen" in target) openScreen(target.tab, target.screen, { id: target.id });
  else switchTab(target.tab);
}

/**
 * 네이티브 앱 알림 (`@seedbook/domain/notifications`). 알림은 모두 서버가 평일 장 마감 뒤 판단해 보내고, 클라우드
 * 저장(cloud 모드)에서만 받는다. 여기서는
 *
 *   - 앱을 열 때·다시 볼 때·설정을 바꿀 때 계정 알림 설정을 서버와 맞추고, 기기 토큰을 받을 수 있는 종류와 함께
 *     서버에 등록한다 (켠 알림이 없거나 권한이 없으면 등록을 지운다).
 *   - 예전 앱이 예약해 둔 로컬 알림을 지운다 (이제 서버가 보낸다 — 겹치지 않게).
 *   - 알림을 눌러 열면 그 화면으로 간다.
 *
 * store 가 하이드레이션된 뒤(`HydrationGate` 안)에 그린다. 브라우저에서는 아무것도 하지 않는다.
 */
export function NotificationRunner() {
  // 알림을 눌러 열면 그 알림의 화면으로 (저장 위치와 상관없이 — 예전에 예약해 둔 알림도).
  useEffect(() => {
    if (!isNativeAppUserAgent(window.navigator.userAgent)) return;
    let detach: (() => void) | null = null;
    let cancelled = false;
    void onNotificationTap(openNotification).then((remove) => {
      if (cancelled) remove();
      else detach = remove;
    });
    return () => {
      cancelled = true;
      detach?.();
    };
  }, []);

  useEffect(() => {
    if (!isNativeAppUserAgent(window.navigator.userAgent)) return;
    void clearLocalReminders();
    if (getStorageMode() !== "cloud") {
      void registerPushDevice([]);
      return;
    }

    const register = () =>
      void registerPushDevice(
        anyNotificationEnabled(currentNotificationSettings()) ? [...SERVER_NOTIFICATION_KINDS] : []
      );
    const refresh = () => void syncNotificationSettings().then(register);

    refresh();
    const unsubscribe = useNotificationSettingsStore.subscribe((state, previous) => {
      if (anyNotificationEnabled(state) !== anyNotificationEnabled(previous)) register();
    });
    // 기기 설정에서 알림을 끄고 돌아오면 서버 등록을 지운다 (켜고 돌아오면 다시 등록).
    const onVisibilityChange = () => {
      if (document.visibilityState === "visible") refresh();
    };
    document.addEventListener("visibilitychange", onVisibilityChange);
    window.addEventListener(NOTIFICATIONS_CHANGED_EVENT, register);

    return () => {
      window.removeEventListener(NOTIFICATIONS_CHANGED_EVENT, register);
      unsubscribe();
      document.removeEventListener("visibilitychange", onVisibilityChange);
    };
  }, []);

  return null;
}
