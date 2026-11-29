import { Capacitor, SystemBars, SystemBarsStyle } from "@capacitor/core";

/** 앱이 고른 화면 모드 (`components/theme-provider.tsx`). */
type ThemeChoice = "system" | "light" | "dark";

/**
 * 네이티브 상태바 글자색. 고른 화면 모드가 시스템과 다르면(시스템 라이트에서 "어둡게") 상태바가 시스템을
 * 따라 앱바와 같은 색 글자가 되어 안 보인다 — Capacitor 8 코어의 SystemBars 로 맞춘다 (새 플러그인 없음).
 * `DARK` 는 어두운 배경 위 밝은 글자, `DEFAULT` 는 시스템을 따른다.
 */
export function systemBarsStyleFor(theme: ThemeChoice): SystemBarsStyle {
  if (theme === "dark") return SystemBarsStyle.Dark;
  if (theme === "light") return SystemBarsStyle.Light;
  return SystemBarsStyle.Default;
}

/** 네이티브 앱에서만 상태바·내비게이션 바 글자색을 건다. 웹·플러그인이 없는 앱에서는 아무것도 하지 않는다. */
export function applySystemBarsStyle(theme: ThemeChoice): void {
  if (!Capacitor.isNativePlatform() || !Capacitor.isPluginAvailable("SystemBars")) return;
  SystemBars.setStyle({ style: systemBarsStyleFor(theme) }).catch((error: unknown) => {
    console.warn("[system-bars] 상태바 색을 바꾸지 못했다", error);
  });
}
