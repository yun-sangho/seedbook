import { act } from "react";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ThemeProvider, useTheme } from "./theme-provider";

const systemBars = vi.hoisted(() => ({ setStyle: vi.fn() }));
vi.mock("@mobile/lib/native/system-bars", () => ({ applySystemBarsStyle: systemBars.setStyle }));

const html = document.documentElement;
const seedScheme = () => html.getAttribute("data-seed-user-color-scheme");

/** jsdom 에는 matchMedia 가 없다 — 시스템 색 모드를 바꿀 수 있는 가짜. */
function fakeSystemColorScheme(initialDark: boolean) {
  let dark = initialDark;
  const listeners = new Set<() => void>();
  window.matchMedia = vi.fn((query: string) => ({
    get matches() {
      return query.includes("dark") ? dark : !dark;
    },
    media: query,
    onchange: null,
    addEventListener: (_: string, listener: () => void) => listeners.add(listener),
    removeEventListener: (_: string, listener: () => void) => listeners.delete(listener),
    addListener: () => {},
    removeListener: () => {},
    dispatchEvent: () => false,
  })) as unknown as typeof window.matchMedia;
  return {
    setDark(next: boolean) {
      dark = next;
      for (const listener of listeners) listener();
    },
  };
}

let probed: ReturnType<typeof useTheme> | null = null;
function Probe() {
  probed = useTheme();
  return null;
}

let container: HTMLDivElement;
let root: Root;

function render(node: React.ReactNode) {
  act(() => root.render(node));
}

beforeEach(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  window.localStorage.clear();
  probed = null;
  systemBars.setStyle.mockReset();
  html.className = "";
  html.style.colorScheme = "";
  html.removeAttribute("data-seed-color-mode");
  html.removeAttribute("data-seed-user-color-scheme");
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
  vi.restoreAllMocks();
});

describe("ThemeProvider (app SPA)", () => {
  it("renders no script tag, so React does not warn about one on the client", () => {
    fakeSystemColorScheme(false);
    const consoleError = vi.spyOn(console, "error").mockImplementation(() => {});

    render(<ThemeProvider>앱</ThemeProvider>);

    expect(container.querySelector("script")).toBeNull();
    const warnings = consoleError.mock.calls.filter((args) =>
      String(args[0]).includes("Encountered a script tag")
    );
    expect(warnings).toEqual([]);
  });

  it("follows the system color scheme when nothing is stored", () => {
    const system = fakeSystemColorScheme(true);

    render(<ThemeProvider>앱</ThemeProvider>);
    expect(document.documentElement.classList.contains("dark")).toBe(true);
    expect(document.documentElement.style.colorScheme).toBe("dark");

    act(() => system.setDark(false));
    expect(document.documentElement.classList.contains("light")).toBe(true);
    expect(document.documentElement.classList.contains("dark")).toBe(false);
    expect(document.documentElement.style.colorScheme).toBe("light");
  });

  it("uses the stored choice over the system color scheme", () => {
    fakeSystemColorScheme(true);
    window.localStorage.setItem("seedbook.theme", "light");

    render(<ThemeProvider>앱</ThemeProvider>);

    expect(document.documentElement.classList.contains("light")).toBe(true);
    expect(document.documentElement.classList.contains("dark")).toBe(false);
  });

  it("stores a new choice under the same key and applies it", () => {
    fakeSystemColorScheme(false);
    render(
      <ThemeProvider>
        <Probe />
      </ThemeProvider>
    );
    expect(probed).toMatchObject({ theme: "system", resolvedTheme: "light" });

    act(() => probed?.setTheme("dark"));

    expect(window.localStorage.getItem("seedbook.theme")).toBe("dark");
    expect(probed).toMatchObject({ theme: "dark", resolvedTheme: "dark" });
    expect(document.documentElement.classList.contains("dark")).toBe(true);
  });

  it("leaves the intro site's next-themes key alone", () => {
    fakeSystemColorScheme(false);
    window.localStorage.setItem("theme", "dark");
    render(
      <ThemeProvider>
        <Probe />
      </ThemeProvider>
    );
    // 소개 사이트(next-themes)가 남긴 값은 앱 테마가 아니다.
    expect(probed).toMatchObject({ theme: "system", resolvedTheme: "light" });

    act(() => probed?.setTheme("light"));

    expect(window.localStorage.getItem("theme")).toBe("dark");
  });

  it("switches SEED colors to the chosen theme, not only the class", () => {
    fakeSystemColorScheme(false);
    render(
      <ThemeProvider>
        <Probe />
      </ThemeProvider>
    );
    expect(seedScheme()).toBe("light");

    act(() => probed?.setTheme("dark"));

    expect(html.getAttribute("data-seed-color-mode")).toBe("system");
    expect(seedScheme()).toBe("dark");
  });

  it("keeps a forced theme when the system color scheme changes", () => {
    const system = fakeSystemColorScheme(false);
    window.localStorage.setItem("seedbook.theme", "light");
    render(<ThemeProvider>앱</ThemeProvider>);

    act(() => system.setDark(true));

    expect(html.classList.contains("light")).toBe(true);
    expect(seedScheme()).toBe("light");
  });

  it("follows the system again after choosing system", () => {
    const system = fakeSystemColorScheme(false);
    window.localStorage.setItem("seedbook.theme", "light");
    render(
      <ThemeProvider>
        <Probe />
      </ThemeProvider>
    );

    act(() => probed?.setTheme("system"));
    act(() => system.setDark(true));

    expect(window.localStorage.getItem("seedbook.theme")).toBe("system");
    expect(html.classList.contains("dark")).toBe(true);
    expect(seedScheme()).toBe("dark");
  });

  it("styles the native status bar for the choice, again when the system changes", () => {
    const system = fakeSystemColorScheme(false);
    render(
      <ThemeProvider>
        <Probe />
      </ThemeProvider>
    );
    expect(systemBars.setStyle).toHaveBeenLastCalledWith("system");

    act(() => probed?.setTheme("dark"));
    expect(systemBars.setStyle).toHaveBeenLastCalledWith("dark");

    // Android 는 시스템 테마가 바뀌면 상태바를 시스템에 맞춰 되돌린다 — 고른 값을 다시 건다.
    systemBars.setStyle.mockClear();
    act(() => system.setDark(true));
    expect(systemBars.setStyle).toHaveBeenLastCalledWith("dark");
  });
});

// 첫 페인트 전 스크립트 (index.html 이 모듈보다 먼저 불러온다). provider 와 같은 규칙인지 본다.
const prePaintScript = readFileSync(
  resolve(__dirname, "../../public/_app/seed-color-scheme.js"),
  "utf8"
);
function runPrePaintScript() {
  new Function(prePaintScript)();
}

describe("pre-paint color scheme script", () => {
  it("applies the system color scheme class when nothing is stored", () => {
    fakeSystemColorScheme(true);

    runPrePaintScript();

    expect(document.documentElement.classList.contains("dark")).toBe(true);
    expect(document.documentElement.style.colorScheme).toBe("dark");
    expect(document.documentElement.getAttribute("data-seed-user-color-scheme")).toBe("dark");
  });

  it("applies the stored choice to the class and SEED colors before React mounts", () => {
    fakeSystemColorScheme(true);
    window.localStorage.setItem("seedbook.theme", "light");

    runPrePaintScript();

    expect(html.classList.contains("light")).toBe(true);
    expect(html.classList.contains("dark")).toBe(false);
    expect(html.style.colorScheme).toBe("light");
    expect(html.getAttribute("data-seed-color-mode")).toBe("system");
    expect(seedScheme()).toBe("light");
  });

  it("ignores the intro site's next-themes key", () => {
    fakeSystemColorScheme(false);
    window.localStorage.setItem("theme", "dark");

    runPrePaintScript();

    expect(html.classList.contains("light")).toBe(true);
    expect(seedScheme()).toBe("light");
  });
});
