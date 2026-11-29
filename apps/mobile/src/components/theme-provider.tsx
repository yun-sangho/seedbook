import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";

/**
 * 앱(SPA) 테마: `<html>` 에 `dark`/`light` 클래스와 `color-scheme` 을 건다. 고른 값(시스템·라이트·다크)은
 * next-themes 와 같은 localStorage `theme` 키에 둔다.
 *
 * next-themes 는 서버 렌더용 인라인 `<script>` 를 그려, 클라이언트에서만 그리는 앱에서는 React 19 가
 * 경고한다. 그래서 앱은 이 provider 를 쓰고, 첫 페인트 전 적용은 index.html 이 먼저 불러오는
 * `public/_app/seed-color-scheme.js` (같은 규칙) 가 맡는다 — CSP 가 인라인 스크립트를 막는다.
 * 소개 사이트(Next, 서버 렌더)는 next-themes 를 그대로 쓴다 (`apps/web/app/layout.tsx`).
 */
export type Theme = "system" | "light" | "dark";
type ResolvedTheme = "light" | "dark";

export const THEME_STORAGE_KEY = "theme";
const DARK_QUERY = "(prefers-color-scheme: dark)";

function readStoredTheme(): Theme {
  try {
    const stored = window.localStorage.getItem(THEME_STORAGE_KEY);
    return stored === "light" || stored === "dark" ? stored : "system";
  } catch {
    return "system";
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
  if (root.classList.contains(resolved) && root.style.colorScheme === resolved) return;
  withoutTransitions(() => {
    root.classList.remove("light", "dark");
    root.classList.add(resolved);
    root.style.colorScheme = resolved;
  });
}

type ThemeContextValue = {
  theme: Theme;
  resolvedTheme: ResolvedTheme;
  setTheme: (theme: Theme) => void;
};

const ThemeContext = createContext<ThemeContextValue | null>(null);

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [theme, setThemeState] = useState<Theme>(readStoredTheme);
  const [system, setSystem] = useState<ResolvedTheme>(systemTheme);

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

  const setTheme = useCallback((next: Theme) => {
    setThemeState(next);
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, next);
    } catch {
      // 저장소를 못 쓰면(사생활 보호 모드 등) 이번 실행에만 적용한다.
    }
  }, []);

  const value = useMemo(
    () => ({ theme, resolvedTheme, setTheme }),
    [theme, resolvedTheme, setTheme]
  );
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme(): ThemeContextValue {
  const value = useContext(ThemeContext);
  if (!value) throw new Error("useTheme 은 ThemeProvider 안에서만 쓴다");
  return value;
}
