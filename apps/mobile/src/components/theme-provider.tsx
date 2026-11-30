import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { isNativeAppUserAgent } from "@mobile/lib/device";
import { afterDeviceStorageReady, getDeviceStorage } from "@mobile/lib/device-storage";
import { applySystemBarsStyle } from "@mobile/lib/native/system-bars";

/**
 * 앱(SPA) 화면 모드: 시스템(기본)·라이트·다크 (설정 → 화면 모드). `<html>` 에 거는 것:
 *   - `dark`/`light` 클래스와 `color-scheme` (Tailwind·브라우저 기본 색)
 *   - SEED 색 모드 속성 `data-seed-color-mode="system"` + `data-seed-user-color-scheme` (SEED 토큰)
 * 그리고 네이티브 앱의 상태바 글자색과 상태바 뒤 앱 배경 (`lib/native/system-bars.ts`).
 *
 * 고른 값은 **이 기기의 설정**이다 — 계정 설정 레코드(`settings`, 동기화)가 아니라 기기 저장소
 * (`getDeviceStorage()`, 브라우저 localStorage·앱 SQLite) 키 `seedbook.theme`. 기기마다 밝기 환경이 다르고,
 * 로그인 전 화면(로그인·가입)에서도 같은 모드로 보여야 해서 계정이 정해지기 전에 읽을 수 있어야 한다.
 *
 * 첫 페인트 전 적용은 index.html 이 먼저 불러오는 `public/_app/seed-color-scheme.js` (같은 규칙) 가
 * localStorage 의 같은 키로 맡는다 — CSP 가 인라인 스크립트를 막는다. 앱(SQLite)에서는 localStorage 를
 * 쓰지 않고 스플래시가 첫 화면까지 가린다. 개발 서버의 브라우저 SQLite 는 첫 페인트용으로 localStorage
 * 에도 같은 값을 둔다.
 *
 * 소개 사이트(Next, 서버 렌더)는 next-themes 를 그대로 쓰고 키 `theme` 를 쓴다 — 같은 origin 이라 키를
 * 나눠, 앱에서 고른 모드가 소개 사이트에 번지지 않게 한다 (`apps/web/app/layout.tsx`).
 */
export type Theme = "system" | "light" | "dark";
type ResolvedTheme = "light" | "dark";

export const THEME_STORAGE_KEY = "seedbook.theme";
const DARK_QUERY = "(prefers-color-scheme: dark)";

function parseTheme(value: string | null): Theme {
  return value === "light" || value === "dark" ? value : "system";
}

/** 첫 렌더용: 첫 페인트 스크립트와 같은 localStorage 값 (앱에서는 비어 있어 시스템). */
function readPrePaintTheme(): Theme {
  try {
    return parseTheme(window.localStorage.getItem(THEME_STORAGE_KEY));
  } catch {
    return "system";
  }
}

/** 첫 페인트 스크립트가 읽을 값. 앱은 localStorage 를 쓰지 않는다 (스플래시가 가린다). */
function writePrePaintTheme(theme: Theme) {
  if (isNativeAppUserAgent(window.navigator.userAgent)) return;
  try {
    window.localStorage.setItem(THEME_STORAGE_KEY, theme);
  } catch {
    // 저장소를 못 쓰면(사생활 보호 모드 등) 첫 페인트만 시스템 모드로 시작한다.
  }
}

function systemTheme(): ResolvedTheme {
  return window.matchMedia(DARK_QUERY).matches ? "dark" : "light";
}

/** 바꾸는 순간의 CSS 전환을 끈다 (next-themes `disableTransitionOnChange` 와 같은 방식). */
function withoutTransitions(apply: () => void) {
  const style = document.createElement("style");
  style.appendChild(document.createTextNode("*,*::before,*::after{transition:none!important}"));
  document.head.appendChild(style);
  apply();
  // 스타일을 계산시킨 뒤 걷어 내야 전환 없이 바뀐다.
  window.getComputedStyle(document.body);
  setTimeout(() => style.remove(), 1);
}

function applyTheme(resolved: ResolvedTheme) {
  const root = document.documentElement;
  if (
    root.classList.contains(resolved) &&
    root.style.colorScheme === resolved &&
    root.getAttribute("data-seed-color-mode") === "system" &&
    root.getAttribute("data-seed-user-color-scheme") === resolved
  ) {
    return;
  }
  withoutTransitions(() => {
    root.classList.remove("light", "dark");
    root.classList.add(resolved);
    root.style.colorScheme = resolved;
    root.setAttribute("data-seed-color-mode", "system");
    root.setAttribute("data-seed-user-color-scheme", resolved);
  });
}

type ThemeContextValue = {
  theme: Theme;
  resolvedTheme: ResolvedTheme;
  setTheme: (theme: Theme) => void;
};

const ThemeContext = createContext<ThemeContextValue | null>(null);

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [theme, setThemeState] = useState<Theme>(readPrePaintTheme);
  const [system, setSystem] = useState<ResolvedTheme>(systemTheme);

  // 기기 저장소(앱은 SQLite)가 준비되면 거기 값을 따른다.
  useEffect(() => {
    let active = true;
    void Promise.resolve(
      afterDeviceStorageReady(() => parseTheme(getDeviceStorage().getItem(THEME_STORAGE_KEY)))
    ).then((stored) => {
      if (!active) return;
      setThemeState(stored);
      writePrePaintTheme(stored);
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const media = window.matchMedia(DARK_QUERY);
    const onChange = () => setSystem(media.matches ? "dark" : "light");
    media.addEventListener("change", onChange);
    return () => media.removeEventListener("change", onChange);
  }, []);

  const resolvedTheme = theme === "system" ? system : theme;

  useEffect(() => {
    applyTheme(resolvedTheme);
  }, [resolvedTheme]);

  // biome-ignore lint/correctness/useExhaustiveDependencies: 시스템이 바뀔 때도 다시 건다 — Android 는 시스템 테마가 바뀌면 상태바를 시스템에 맞춰 되돌린다 (MainActivity.onConfigurationChanged).
  useEffect(() => {
    void applySystemBarsStyle(theme);
  }, [theme, system]);

  const setTheme = useCallback((next: Theme) => {
    setThemeState(next);
    // 저장소를 못 쓰면(사생활 보호 모드 등) 이번 실행에만 적용된다 (device-storage 가 던지지 않는다).
    getDeviceStorage().setItem(THEME_STORAGE_KEY, next);
    writePrePaintTheme(next);
  }, []);

  const value = useMemo(
    () => ({ theme, resolvedTheme, setTheme }),
    [theme, resolvedTheme, setTheme]
  );
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme(): ThemeContextValue {
  const value = useContext(ThemeContext);
  // copy-ignore: 개발자용 오류 — 코드를 잘못 쓸 때만 난다
  if (!value) throw new Error("useTheme 은 ThemeProvider 안에서만 쓴다");
  return value;
}
