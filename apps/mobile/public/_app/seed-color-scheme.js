// 첫 페인트 전에 색 모드를 건다 (index.html 이 모듈보다 먼저 불러온다). CSP 가 인라인 스크립트를 막으므로 파일로 둔다.
// - SEED 색상 모드 속성: 시스템 색 모드. 그 뒤 변경은 useSeedColorScheme (src/components/mobile/seed-color-scheme.tsx).
// - `dark`/`light` 클래스·color-scheme: 저장된 테마(localStorage `theme`, 없으면 시스템). 그 뒤는 앱의
//   ThemeProvider (src/components/theme-provider.tsx, 같은 규칙).
(() => {
  try {
    const root = document.documentElement;
    const dark = window.matchMedia("(prefers-color-scheme: dark)").matches;
    root.setAttribute("data-seed-color-mode", "system");
    root.setAttribute("data-seed-user-color-scheme", dark ? "dark" : "light");
    let stored = null;
    try {
      stored = window.localStorage.getItem("theme");
    } catch {}
    const theme = stored === "light" || stored === "dark" ? stored : dark ? "dark" : "light";
    root.classList.remove("light", "dark");
    root.classList.add(theme);
    root.style.colorScheme = theme;
  } catch {}
})();
