import { act } from "react";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ThemeProvider, useTheme } from "./theme-provider";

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
  document.documentElement.className = "";
  document.documentElement.style.colorScheme = "";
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
    window.localStorage.setItem("theme", "light");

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

    expect(window.localStorage.getItem("theme")).toBe("dark");
    expect(probed).toMatchObject({ theme: "dark", resolvedTheme: "dark" });
    expect(document.documentElement.classList.contains("dark")).toBe(true);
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

  it("applies the stored choice before React mounts", () => {
    fakeSystemColorScheme(true);
    window.localStorage.setItem("theme", "light");

    runPrePaintScript();

    expect(document.documentElement.classList.contains("light")).toBe(true);
    expect(document.documentElement.classList.contains("dark")).toBe(false);
  });
});
