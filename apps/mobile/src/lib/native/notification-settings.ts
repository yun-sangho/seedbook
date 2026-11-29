/**
 * 로컬 플러그인 `SeedbookNotificationSettings` (`packages/native-plugins`) 래퍼: 알림 권한의 자세한 상태, iOS 조용한
 * 알림(provisional) 요청, 휴대폰 설정 앱의 이 앱 알림 설정 열기.
 *
 * 네이티브는 기능만 둔다 — 언제 묻고 무엇을 열지는 이 앱 코드가 정한다 (OTA 번들로 바꾼다, `apps/mobile/README.md`).
 * 브라우저·이 플러그인이 없는 바이너리·플랫폼에 없는 메서드(Android 의 `status`·`requestProvisional`)는 null·false 로
 * 끝난다 — 부르는 쪽이 예전 방법으로 넘어간다.
 */

export const NOTIFICATION_SETTINGS_PLUGIN = "SeedbookNotificationSettings";

/** iOS 알림 권한. `provisional` 은 팝업 없이 알림센터에만 조용히 오는 임시 허용이다. */
export type NotificationAuthorization =
  | "prompt"
  | "denied"
  | "granted"
  | "provisional"
  | "ephemeral";

interface NotificationSettingsPlugin {
  status(): Promise<{ status: NotificationAuthorization }>;
  requestProvisional(): Promise<{ status: NotificationAuthorization }>;
  openSettings(): Promise<{ opened: boolean }>;
}

/** 플러그인 Proxy 는 `.then` 도 네이티브 호출로 바꾼다 — 객체로 감싸서 넘긴다. 쓸 수 없으면 null. */
export type LoadNotificationSettings = () => Promise<{ plugin: NotificationSettingsPlugin } | null>;

const loadPlugin: LoadNotificationSettings = async () => {
  const { Capacitor, registerPlugin } = await import("@capacitor/core");
  if (!Capacitor.isNativePlatform() || !Capacitor.isPluginAvailable(NOTIFICATION_SETTINGS_PLUGIN)) {
    return null;
  }
  return { plugin: registerPlugin<NotificationSettingsPlugin>(NOTIFICATION_SETTINGS_PLUGIN) };
};

/** 자세한 알림 권한 (iOS). 알 수 없으면 null. */
export async function notificationAuthorization(
  load: LoadNotificationSettings = loadPlugin
): Promise<NotificationAuthorization | null> {
  try {
    const loaded = await load();
    if (!loaded) return null;
    return (await loaded.plugin.status()).status;
  } catch {
    return null;
  }
}

/**
 * iOS 조용한 알림(provisional)을 받는다 — 시스템 팝업이 뜨지 않는다. 이미 정한 권한은 바꾸지 않는다. 받은 뒤의 권한을
 * 돌려준다 (쓸 수 없으면 null).
 *
 * 앱 흐름에 쓰기 전에: provisional 이면 `notificationPermission()` (push 플러그인 `checkPermissions`) 이 "granted" 라고
 * 답해 알림 안내가 시스템 팝업 없이 그 종류만 켠다. 보통 허용(배너·소리)을 받으려면 `notificationAuthorization()` 으로
 * provisional 을 가려 `requestNotificationPermission()` 을 불러야 한다 — 그때도 시스템 팝업은 뜬다 (세션 시뮬레이터 확인).
 */
export async function requestQuietNotifications(
  load: LoadNotificationSettings = loadPlugin
): Promise<NotificationAuthorization | null> {
  try {
    const loaded = await load();
    if (!loaded) return null;
    return (await loaded.plugin.requestProvisional()).status;
  } catch {
    return null;
  }
}

/** 휴대폰 설정 앱의 이 앱 알림 설정을 연다. 열었으면 true — 못 열었으면 부르는 쪽이 다른 방법을 쓴다. */
export async function openNotificationSettings(
  load: LoadNotificationSettings = loadPlugin
): Promise<boolean> {
  try {
    const loaded = await load();
    if (!loaded) return false;
    return (await loaded.plugin.openSettings()).opened;
  } catch {
    return false;
  }
}
