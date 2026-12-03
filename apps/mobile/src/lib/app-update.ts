import { type AppConfig, isAppVersionBlocked, parseAppConfig } from "@seedbook/domain/app-version";
import { apiFetch } from "./api-client";
import { openInAppUpdate } from "./native/app-update-sheet";
import { isBundledApp } from "./native/bundled-app";

/**
 * 앱 강제 업데이트 (`GET /api/app-config`, 서버 `apps/server/src/lib/app-config.ts`). 번들 앱만 본다 — 브라우저와
 * 옛 앱 셸은 화면을 서버에서 받으므로 늘 최신이다.
 */

/** 이 번들의 버전 (`package.json` `version`, vite.config.ts 가 빌드 때 넣는다). 테스트·dev 는 빈 문자열. */
export const APP_VERSION = process.env.SEEDBOOK_APP_VERSION ?? "";

/** App Store Connect 의 앱 id (씨드북, `ing.boogie.seedbook`). */
export const IOS_APP_STORE_ID = "6840283633";

/** 스토어 주소. Android 는 Play 패키지 이름 (`android/app/build.gradle` `applicationId`). */
export const APP_STORE_URLS: Record<"ios" | "android", string | null> = {
  ios: `https://apps.apple.com/app/id${IOS_APP_STORE_ID}`,
  android: "https://play.google.com/store/apps/details?id=ing.boogie.seedbook",
};

/** 업데이트 확인을 기다리는 최대 시간. 확인하지 못하면 막지 않는다. */
const CHECK_TIMEOUT_MS = 10_000;

/** 서버의 버전 정책. 오프라인·서버 오류·모양이 틀린 응답이면 null (앱을 막지 않는다). */
export async function fetchAppConfig(
  fetchImpl: typeof fetch = apiFetch
): Promise<AppConfig | null> {
  try {
    const response = await fetchImpl("/api/app-config", {
      cache: "no-store",
      signal: AbortSignal.timeout(CHECK_TIMEOUT_MS),
    });
    if (!response.ok) return null;
    return parseAppConfig(await response.json());
  } catch {
    return null;
  }
}

/** 이 앱이 업데이트해야만 쓸 수 있는지. 번들 앱이 아니면 늘 false. */
export async function checkUpdateRequired(
  deps: {
    bundled?: boolean;
    appVersion?: string;
    fetchConfig?: () => Promise<AppConfig | null>;
  } = {}
): Promise<boolean> {
  const { bundled = isBundledApp(), appVersion = APP_VERSION, fetchConfig = fetchAppConfig } = deps;
  if (!bundled) return false;
  return isAppVersionBlocked(appVersion, await fetchConfig());
}

export type StorePlatform = "ios" | "android";

/** 스토어를 바로 여는 주소. iOS 는 App Store 앱(`itms-apps`), Android 는 Play 주소 (Play 앱이 받는다). */
export function storeOpenUrlFor(platform: StorePlatform): string {
  if (platform === "ios") {
    return (APP_STORE_URLS.ios ?? "").replace(/^https:/, "itms-apps:");
  }
  return APP_STORE_URLS.android ?? "";
}

interface StoreLauncherDeps {
  /** 번들 앱인지 — 브라우저·dev 서버에서는 스토어를 열지 않는다. */
  bundled: () => boolean;
  /** 이 기기의 플랫폼. 모르면 null. */
  platform: () => StorePlatform | null;
  /** 앱 안 업데이트(App Store 시트·Play 인앱 업데이트)를 띄운다. 띄웠으면 true, 플러그인이 없는 바이너리 등은 false. */
  openInApp: (platform: StorePlatform) => Promise<boolean>;
  /** 주소를 앱 밖(스토어 앱)으로 연다. */
  openUrl: (url: string) => void;
}

/**
 * 업데이트 화면의 스토어 열기. `openOnLaunch` 는 앱을 켠 뒤 업데이트 화면이 처음 뜰 때 **한 번만** 스토어를 연다 —
 * 스토어에서 돌아올 때마다 다시 열면 사용자가 스토어와 앱 사이에 갇힌다. `open` 은 버튼으로 언제든 연다.
 * 바이너리에 업데이트 플러그인이 있으면 앱 안(App Store 시트·Play 인앱 업데이트)으로, 없으면 스토어 주소로 연다.
 */
export function createStoreLauncher(deps: StoreLauncherDeps) {
  let launched = false;
  const open = async (): Promise<void> => {
    if (!deps.bundled()) return;
    const platform = deps.platform();
    if (!platform) return;
    if (await deps.openInApp(platform)) return;
    deps.openUrl(storeOpenUrlFor(platform));
  };
  return {
    open,
    openOnLaunch: async (): Promise<void> => {
      if (launched) return;
      launched = true;
      await open();
    },
  };
}

interface CapacitorPlatformGlobal {
  getPlatform?: () => string;
}

function currentPlatform(): StorePlatform | null {
  const platform = (
    window as Window & { Capacitor?: CapacitorPlatformGlobal }
  ).Capacitor?.getPlatform?.();
  return platform === "ios" || platform === "android" ? platform : null;
}

/** 이 앱의 스토어 열기 (한 번만 열기 상태는 앱 실행 동안 유지된다). */
export const storeLauncher = createStoreLauncher({
  bundled: isBundledApp,
  platform: currentPlatform,
  openInApp: () => openInAppUpdate(IOS_APP_STORE_ID),
  // 앱 셸은 앱 밖 주소로 가는 이동을 막고 시스템(스토어 앱)으로 연다 (`lib/native/notifications.ts` 의 `app-settings:` 와 같다).
  openUrl: (url) => {
    window.location.href = url;
  },
});
