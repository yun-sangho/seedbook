// 첫 페인트 전에 화면 모드를 건다 (index.html 이 모듈보다 먼저 불러온다). CSP 가 인라인 스크립트를 막으므로 파일로 둔다.
// 고른 화면 모드(localStorage `seedbook.theme`: system·light·dark, 없으면 시스템)를
//   - `dark`/`light` 클래스·color-scheme
//   - SEED 색 모드 속성 (`data-seed-color-mode="system"` + `data-seed-user-color-scheme`)
// 에 건다. 그 뒤(설정 변경·시스템 변경)는 앱의 ThemeProvider (src/components/theme-provider.tsx, 같은 규칙).
// 소개 사이트의 next-themes 키 `theme` 는 읽지 않는다.
(() => {
  try {
    const root = document.documentElement;
    const dark = window.matchMedia("(prefers-color-scheme: dark)").matches;
    let stored = null;
    try {
      stored = window.localStorage.getItem("seedbook.theme");
    } catch {}
    const theme = stored === "light" || stored === "dark" ? stored : dark ? "dark" : "light";
    root.classList.remove("light", "dark");
    root.classList.add(theme);
    root.style.colorScheme = theme;
    root.setAttribute("data-seed-color-mode", "system");
    root.setAttribute("data-seed-user-color-scheme", theme);
  } catch {}
})();
