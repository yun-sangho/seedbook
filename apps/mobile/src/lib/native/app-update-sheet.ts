/**
 * 로컬 플러그인 `SeedbookAppUpdate` (`packages/native-plugins`) 래퍼: 지원이 끝난 버전일 때 앱 안에서 업데이트를 연다 —
 * iOS 는 App Store 시트(`SKStoreProductViewController`), Android 는 Google Play 인앱 업데이트(즉시형).
 *
 * 1.0.0 처럼 이 플러그인이 없는 바이너리·브라우저·띄우지 못한 경우는 false — 부르는 쪽이 스토어 주소를 연다
 * (`lib/app-update.ts` `createStoreLauncher`). 그래서 이 파일을 담은 OTA 번들도 옛 바이너리(minNative 1.0.0)에서 돈다.
 */

export const APP_UPDATE_PLUGIN = "SeedbookAppUpdate";

interface AppUpdatePlugin {
  /** iOS 는 `appStoreId` 의 App Store 시트, Android 는 Play 인앱 업데이트. 띄웠으면 `opened: true`. */
  openUpdate(options: { appStoreId: string }): Promise<{ opened: boolean }>;
}

interface CapacitorGlobal {
  isNativePlatform?: () => boolean;
  isPluginAvailable?: (name: string) => boolean;
}

function globalCapacitor(): CapacitorGlobal | undefined {
  if (typeof window === "undefined") return undefined;
  return (window as Window & { Capacitor?: CapacitorGlobal }).Capacitor;
}

/** 이 바이너리에 업데이트 플러그인이 있는지 (`window.Capacitor` 로 본다 — 브라우저에서 `@capacitor/core` 를 불러오지 않는다). */
export function hasNativeAppUpdatePlugin(
  capacitor: CapacitorGlobal | undefined = globalCapacitor()
): boolean {
  return (
    capacitor?.isNativePlatform?.() === true &&
    capacitor.isPluginAvailable?.(APP_UPDATE_PLUGIN) === true
  );
}

/** 플러그인 Proxy 는 `.then` 도 네이티브 호출로 바꾼다 — 객체로 감싸서 넘긴다. 쓸 수 없으면 null. */
export type LoadAppUpdatePlugin = () => Promise<{ plugin: AppUpdatePlugin } | null>;

const loadPlugin: LoadAppUpdatePlugin = async () => {
  if (!hasNativeAppUpdatePlugin()) return null;
  const { registerPlugin } = await import("@capacitor/core");
  return { plugin: registerPlugin<AppUpdatePlugin>(APP_UPDATE_PLUGIN) };
};

/** 앱 안에서 업데이트를 띄운다. 띄웠으면 true — 아니면 부르는 쪽이 스토어 주소를 연다. */
export async function openInAppUpdate(
  appStoreId: string,
  load: LoadAppUpdatePlugin = loadPlugin
): Promise<boolean> {
  try {
    const loaded = await load();
    if (!loaded) return false;
    return (await loaded.plugin.openUpdate({ appStoreId })).opened === true;
  } catch {
    return false;
  }
}
