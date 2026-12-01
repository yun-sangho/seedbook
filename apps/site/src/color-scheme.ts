import { useEffect } from "react";

/**
 * 시스템 색 모드가 바뀌면 `<html>` 의 색 모드를 다시 건다 (첫 페인트 전은 `public/color-scheme.js`, 같은 규칙).
 * SEED CSS 는 `data-seed-color-mode`·`data-seed-user-color-scheme` 로, Tailwind `dark:` 는 클래스로 고른다.
 */
export function useSystemColorScheme() {
  useEffect(() => {
    const root = document.documentElement;
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const apply = () => {
      const theme = media.matches ? "dark" : "light";
      root.classList.remove("light", "dark");
      root.classList.add(theme);
      root.style.colorScheme = theme;
      root.setAttribute("data-seed-color-mode", "system");
      root.setAttribute("data-seed-user-color-scheme", theme);
    };
    apply();
    media.addEventListener("change", apply);
    return () => media.removeEventListener("change", apply);
  }, []);
}
