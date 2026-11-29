import { getDeviceStorage } from "@mobile/lib/device-storage";
import { isAppLockEnabled } from "./app-lock";

/**
 * 앱 전환기(멀티태스킹) 썸네일 가리기 — 로컬 플러그인 `SeedbookPrivacyScreen` (`packages/native-plugins`).
 * 앱이 비활성이 되는 순간에는 웹이 화면을 다시 그릴 틈이 없어 네이티브가 미리 받아 둔 값으로 덮는다. 그래서 켤지를
 * 미리 알려 둔다: 앱 잠금을 켰을 때만 가린다 (규칙은 여기 한 곳, OTA 번들로 바꾼다).
 * 브라우저·이 플러그인이 없는 바이너리에서는 아무것도 하지 않는다.
 */

export const PRIVACY_SCREEN_PLUGIN = "SeedbookPrivacyScreen";

interface PrivacyScreenPlugin {
  setEnabled(options: { enabled: boolean }): Promise<unknown>;
}

/** 플러그인 Proxy 는 `.then` 도 네이티브 호출로 바꾼다 — 객체로 감싸서 넘긴다. 쓸 수 없으면 null. */
export type LoadPrivacyScreen = () => Promise<{ plugin: PrivacyScreenPlugin } | null>;

const loadPlugin: LoadPrivacyScreen = async () => {
  const { Capacitor, registerPlugin } = await import("@capacitor/core");
  if (!Capacitor.isNativePlatform() || !Capacitor.isPluginAvailable(PRIVACY_SCREEN_PLUGIN)) {
    return null;
  }
  return { plugin: registerPlugin<PrivacyScreenPlugin>(PRIVACY_SCREEN_PLUGIN) };
};

/** 앱 전환기에서 화면을 가릴지 네이티브에 알린다. 실패해도 던지지 않는다. */
export async function setPrivacyScreen(
  enabled: boolean,
  load: LoadPrivacyScreen = loadPlugin
): Promise<void> {
  try {
    const loaded = await load();
    await loaded?.plugin.setEnabled({ enabled });
  } catch (error) {
    console.warn("[privacy-screen] 앱 전환기 가리기를 바꾸지 못했다", error);
  }
}

/** 앱 잠금 설정에 맞춘다 — 앱을 띄울 때와 잠금을 켜고 끌 때 부른다. */
export function syncPrivacyScreenWithAppLock(): Promise<void> {
  return setPrivacyScreen(isAppLockEnabled(getDeviceStorage()));
}
