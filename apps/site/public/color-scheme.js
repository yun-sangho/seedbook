// 첫 페인트 전에 시스템 색 모드를 <html> 에 건다 (index.html 이 모듈보다 먼저 불러온다). CSP 가 인라인 스크립트를
// 막으므로 파일로 둔다. 사이트에는 화면 모드 설정이 없어 늘 시스템을 따른다:
//   - `dark`/`light` 클래스·color-scheme
//   - SEED 색 모드 속성 (`data-seed-color-mode="system"` + `data-seed-user-color-scheme`)
// 그 뒤 시스템 색 모드가 바뀌면 `src/color-scheme.ts` 가 같은 규칙으로 다시 건다.
(() => {
  try {
    const root = document.documentElement;
    const theme = window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
    root.classList.remove("light", "dark");
    root.classList.add(theme);
    root.style.colorScheme = theme;
    root.setAttribute("data-seed-color-mode", "system");
    root.setAttribute("data-seed-user-color-scheme", theme);
  } catch {}
})();
