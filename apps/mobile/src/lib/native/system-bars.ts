import { Capacitor, SystemBars, SystemBarsStyle } from "@capacitor/core";

/** 앱이 고른 화면 모드 (`components/theme-provider.tsx`). */
type ThemeChoice = "system" | "light" | "dark";

/**
 * 네이티브 상태바 글자색. 고른 화면 모드가 시스템과 다르면(시스템 라이트에서 "어둡게") 상태바가 시스템을
 * 따라 앱바와 같은 색 글자가 되어 안 보인다 — Capacitor 8 코어의 SystemBars 로 맞춘다 (새 플러그인 없음).
 * `DARK` 는 어두운 배경 위 밝은 글자, `DEFAULT` 는 시스템을 따른다.
 *
 * iOS 앱은 이 값으로 창의 화면 모드(WebView 배경·상태바 뒤 색)도 정한다 (`ios/App/App/SceneDelegate.swift`
 * `MainViewController.setStatusBarStyle`). 그래서 고른 모드마다 다른 값을 보내야 한다.
 */
export function systemBarsStyleFor(theme: ThemeChoice): SystemBarsStyle {
  if (theme === "dark") return SystemBarsStyle.Dark;
  if (theme === "light") return SystemBarsStyle.Light;
  return SystemBarsStyle.Default;
}

/**
 * Android 앱 셸에 고른 화면 모드를 알리는 로컬 플러그인 (`packages/native-plugins`, `MainActivity.java`).
 * 창 배경(옛 WebView 에서 상태바 뒤에 보이는 색)을 그 모드로 칠한다. iOS 는 SystemBars 호출로 알기 때문에
 * 이 플러그인이 없다. 이 플러그인이 없는 옛 바이너리에서는 부르지 않는다.
 */
export const APPEARANCE_PLUGIN = "SeedbookAppearance";

interface AppearancePlugin {
  setTheme(options: { theme: ThemeChoice }): Promise<unknown>;
}

interface NativeAppearanceDeps {
  isNative: () => boolean;
  isPluginAvailable: (name: string) => boolean;
  setStyle: (style: SystemBarsStyle) => Promise<void>;
  /** 플러그인 Proxy 는 `.then` 도 네이티브 호출로 바꾼다 — 객체로 감싸서 넘긴다. */
  loadAppearance: () => Promise<{ plugin: AppearancePlugin }>;
}

/**
 * 고른 화면 모드를 네이티브에 건다: 상태바 글자색(SystemBars) → 앱 셸의 창 배경(SeedbookAppearance).
 * 순서가 중요하다 — Android SystemBars.setStyle 은 창 배경을 시스템 색으로 되돌리므로 그 뒤에 칠한다.
 * 빠르게 여러 번 바뀌어도 마지막 선택이 남도록 차례로 건다. 실패해도 던지지 않는다.
 */
export function createNativeAppearance(
  deps: NativeAppearanceDeps
): (theme: ThemeChoice) => Promise<void> {
  let queue: Promise<void> = Promise.resolve();

  const apply = async (theme: ThemeChoice) => {
    if (!deps.isNative()) return;
    if (deps.isPluginAvailable("SystemBars")) {
      await deps.setStyle(systemBarsStyleFor(theme)).catch((error: unknown) => {
        console.warn("[system-bars] 상태바 색을 바꾸지 못했다", error);
      });
    }
    if (!deps.isPluginAvailable(APPEARANCE_PLUGIN)) return;
    try {
      const { plugin } = await deps.loadAppearance();
      await plugin.setTheme({ theme });
    } catch (error) {
      console.warn("[system-bars] 앱 배경 색을 바꾸지 못했다", error);
    }
  };

  return (theme) => {
    queue = queue.then(() => apply(theme));
    return queue;
  };
}

/** 네이티브 앱에서만 상태바 글자색과 앱 배경을 건다. 웹·플러그인이 없는 앱에서는 아무것도 하지 않는다. */
export const applySystemBarsStyle = createNativeAppearance({
  isNative: () => Capacitor.isNativePlatform(),
  isPluginAvailable: (name) => Capacitor.isPluginAvailable(name),
  setStyle: (style) => SystemBars.setStyle({ style }),
  loadAppearance: async () => {
    const { registerPlugin } = await import("@capacitor/core");
    return { plugin: registerPlugin<AppearancePlugin>(APPEARANCE_PLUGIN) };
  },
});
