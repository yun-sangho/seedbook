"use client";

import { accountFetch } from "@mobile/lib/account-storage";
import { getDeviceStorage } from "@mobile/lib/device-storage";
import type { PushDeviceKind } from "@seedbook/domain/notifications";
import { currentDevNotificationState, setDevNotificationState } from "./dev-notifications";
import { openNotificationSettings } from "./notification-settings";

/**
 * 네이티브 앱 알림 래퍼 — 원격 푸시(`@capacitor/push-notifications`, 지금은 iOS APNs 만). 푸시는 모두 서버가
 * 보낸다 (자산 알림은 장 마감 뒤 판단해서, 공지는 운영자가 낼 때). 기기 로컬 알림(`@capacitor/local-notifications`)은 예전 앱이 예약해 둔 것을 지우는 데만 쓴다.
 * 브라우저에서는 모두 "쓸 수 없음" 으로 끝난다 — 앱 dev 서버의 브라우저는 권한만 흉내 낸다 (`dev-notifications.ts`). 플러그인은 필요할 때만 불러온다. Android 원격 푸시(FCM)는
 * Firebase 계정이 생긴 뒤 — 그때까지 Android 는 알림을 받지 않는다.
 *
 * 기기 토큰은 로그인한 세션으로 서버(`/api/me/push-devices`)에 등록하고, 서버는 그 세션이 끝나면 지운다.
 */

export type NotificationPermission = "granted" | "denied" | "prompt" | "unavailable";

/** 서버에 등록한 이 기기의 토큰 (로그아웃할 때 지운다). 계정과 무관한 기기 값. */
const PUSH_TOKEN_KEY = "seedbook.pushToken";
const REGISTER_TIMEOUT_MS = 10_000;

// 플러그인 Proxy 는 `.then` 도 네이티브 호출로 바꾼다 — 그대로 돌려주면 await 가 멈춘다. 객체로 감싼다.
async function native() {
  const { Capacitor } = await import("@capacitor/core");
  if (!Capacitor.isNativePlatform()) return null;
  const [{ PushNotifications }, { LocalNotifications }] = await Promise.all([
    import("@capacitor/push-notifications"),
    import("@capacitor/local-notifications"),
  ]);
  const platform = Capacitor.getPlatform();
  return {
    push: PushNotifications,
    local: LocalNotifications,
    /** 원격 푸시를 받을 수 있는 플랫폼. */
    remote: platform === "ios",
    platform: platform as "ios" | "android",
  };
}

function toPermission(state: string): NotificationPermission {
  if (state === "granted") return "granted";
  if (state === "denied") return "denied";
  return "prompt";
}

/** 알림 권한. iOS 는 원격·로컬이 한 권한이다. */
export async function notificationPermission(): Promise<NotificationPermission> {
  try {
    const plugins = await native();
    if (!plugins) {
      const dev = currentDevNotificationState();
      return dev === "off" ? "unavailable" : dev;
    }
    if (plugins.remote) return toPermission((await plugins.push.checkPermissions()).receive);
    return toPermission((await plugins.local.checkPermissions()).display);
  } catch {
    return "unavailable";
  }
}

/** 시스템 권한 팝업을 띄운다 (이미 정했으면 그 값). 허용하면 true. */
export async function requestNotificationPermission(): Promise<boolean> {
  try {
    const plugins = await native();
    if (!plugins) {
      // 개발용 흉내: 시스템 팝업 대신 바로 허용한다 (막은 상태면 그대로).
      const dev = currentDevNotificationState();
      if (dev === "off" || dev === "denied") return false;
      setDevNotificationState("granted");
      return true;
    }
    if (plugins.remote) return (await plugins.push.requestPermissions()).receive === "granted";
    return (await plugins.local.requestPermissions()).display === "granted";
  } catch {
    return false;
  }
}

/**
 * 휴대폰 설정 앱에서 Seedbook 알림 설정을 연다 — iOS 앱만 (`isIosAppUserAgent` 일 때 부른다). 바이너리의
 * `SeedbookNotificationSettings` 플러그인이 알림 설정 화면을 바로 연다. 그 플러그인이 없는 바이너리에서는 앱 설정
 * 화면으로: 앱 주소가 아닌 최상위 이동은 Capacitor 가 막고 시스템에 넘기므로(`WebViewDelegationHandler`),
 * `app-settings:` 가 설정 앱을 연다.
 */
export async function openAppSettings(): Promise<void> {
  if (await openNotificationSettings()) return;
  window.location.href = "app-settings:";
}

/** APNs 에서 이 기기의 토큰을 받는다 (권한이 있어야 한다). 실패하면 null. */
async function deviceToken(
  push: NonNullable<Awaited<ReturnType<typeof native>>>["push"]
): Promise<string | null> {
  return new Promise((resolve) => {
    const handles: Promise<{ remove: () => Promise<void> }>[] = [];
    let timer: ReturnType<typeof setTimeout> | undefined;
    const finish = (token: string | null) => {
      clearTimeout(timer);
      for (const handle of handles) void handle.then((h) => h.remove()).catch(() => undefined);
      resolve(token);
    };
    handles.push(push.addListener("registration", (token) => finish(token.value)));
    handles.push(push.addListener("registrationError", () => finish(null)));
    timer = setTimeout(() => finish(null), REGISTER_TIMEOUT_MS);
    push.register().catch(() => finish(null));
  });
}

/** 앱 번들 ID 와 APNs 환경 (개발용 앱 Seedbook Dev 는 sandbox). */
async function appIdentity(): Promise<{ appId: string; environment: "production" | "sandbox" }> {
  const { App } = await import("@capacitor/app");
  const { id } = await App.getInfo();
  return { appId: id, environment: id.endsWith(".dev") ? "sandbox" : "production" };
}

/** 서버에 등록한 이 기기의 토큰을 지운다 (없으면 아무것도 하지 않는다). */
async function forgetPushDevice(): Promise<void> {
  const storage = getDeviceStorage();
  const token = storage.getItem(PUSH_TOKEN_KEY);
  if (!token) return;
  const response = await accountFetch("/api/me/push-devices", {
    method: "DELETE",
    credentials: "include",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ token }),
  });
  if (response.ok) storage.removeItem(PUSH_TOKEN_KEY);
}

/**
 * 이 기기를 원격 푸시에 등록한다 — 이 앱이 받을 수 있는 종류(`kinds`, 공지와 켠 자산 알림)와 함께. `kinds` 가
 * 비었거나 알림 권한이 없으면 서버의 등록을 지운다 (개인정보처리방침: 휴대폰 알림을 끄면 토큰을 지운다). 원격 푸시를 못 받는 플랫폼이면
 * 아무것도 하지 않는다. 실패는 다음 실행 때 다시 한다.
 */
export async function registerPushDevice(kinds: PushDeviceKind[]): Promise<boolean> {
  try {
    const plugins = await native();
    if (!plugins?.remote) return false;
    const granted = (await plugins.push.checkPermissions()).receive === "granted";
    if (!granted || kinds.length === 0) {
      await forgetPushDevice();
      return false;
    }
    const token = await deviceToken(plugins.push);
    if (!token) return false;
    const response = await accountFetch("/api/me/push-devices", {
      method: "PUT",
      credentials: "include",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ token, platform: plugins.platform, ...(await appIdentity()), kinds }),
    });
    if (!response.ok) return false;
    getDeviceStorage().setItem(PUSH_TOKEN_KEY, token);
    return true;
  } catch {
    return false;
  }
}

/**
 * 예전 앱(기기 로컬 예약)이 남긴 비중·리밸런싱 알림 예약을 모두 지운다 — 이제 서버가 보낸다 (겹치지 않게).
 */
export async function clearLocalReminders(): Promise<void> {
  try {
    const plugins = await native();
    if (!plugins) return;
    const { notifications: pending } = await plugins.local.getPending();
    if (pending.length > 0) {
      await plugins.local.cancel({ notifications: pending.map(({ id }) => ({ id })) });
    }
  } catch (error) {
    console.warn("[seedbook] local reminders", error);
  }
}

/** 알림에 실린 값 (`@seedbook/domain/notifications` `NotificationData`). 모르는 값은 버린다. */
export interface NotificationTap {
  kind?: string;
  portfolioId?: string;
  rebalancingId?: string;
}

function readTap(data: unknown): NotificationTap {
  const raw = (typeof data === "object" && data !== null ? data : {}) as Record<string, unknown>;
  const text = (key: string) => (typeof raw[key] === "string" ? (raw[key] as string) : undefined);
  return {
    kind: text("kind"),
    portfolioId: text("portfolioId"),
    rebalancingId: text("rebalancingId"),
  };
}

/**
 * 알림(원격 푸시·예전 로컬 알림)을 눌러 앱을 열었을 때 그 알림의 값으로 `handler` 를 부른다. 돌려준 함수로 뗀다.
 */
export async function onNotificationTap(handler: (tap: NotificationTap) => void) {
  const plugins = await native().catch(() => null);
  if (!plugins) return () => undefined;
  const handles = await Promise.all([
    plugins.push.addListener("pushNotificationActionPerformed", (action) => {
      handler(readTap(action.notification.data));
    }),
    plugins.local.addListener("localNotificationActionPerformed", (action) => {
      handler(readTap(action.notification.extra));
    }),
  ]);
  return () => {
    for (const handle of handles) void handle.remove();
  };
}

/**
 * 로그아웃 직전: 서버의 기기 등록을 지우고(세션이 끝나면 서버도 지우지만 서버에 닿지 못할 수 있다) 이 기기의
 * 원격 푸시 등록과 남은 로컬 알림 예약을 끊는다 — 다음 사람이 이 기기에서 앞 계정의 알림을 받지 않게.
 */
export async function stopNotificationsOnSignOut(): Promise<void> {
  try {
    const plugins = await native();
    if (!plugins) return;
    await forgetPushDevice().catch(() => undefined);
    // 서버에 닿지 못했어도 세션이 끝나면 서버가 지운다 — 이 기기의 기록은 비운다.
    getDeviceStorage().removeItem(PUSH_TOKEN_KEY);
    if (plugins.remote) await plugins.push.unregister().catch(() => undefined);
    await clearLocalReminders();
  } catch {
    // 로그아웃은 막지 않는다.
  }
}
