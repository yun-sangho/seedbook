// @vitest-environment jsdom
import type { AppLink } from "@mobile/lib/app-link";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/** `@capacitor/app` 대역: 앱을 연 주소 이벤트와 `getLaunchUrl` (iOS 는 마지막으로 연 주소를 준다). */
const native = vi.hoisted(() => ({
  launchUrl: undefined as string | undefined,
  listeners: [] as Array<(event: { url: string }) => void>,
}));
vi.mock("@capacitor/app", () => ({
  App: {
    addListener: async (_event: string, listener: (event: { url: string }) => void) => {
      native.listeners.push(listener);
      return { remove: async () => {} };
    },
    getLaunchUrl: async () => (native.launchUrl ? { url: native.launchUrl } : undefined),
  },
}));

/** 페이지를 새로 그린다 (모듈·리스너를 새로, sessionStorage 는 남는다 — `reloadApp`·로그인). */
async function loadPage() {
  vi.resetModules();
  native.listeners = [];
  const { startAppLinks } = await import("./app-url-open");
  const { appLinkGate } = await import("@mobile/lib/app-link");
  const opened: AppLink[] = [];
  await startAppLinks();
  appLinkGate.open((link) => opened.push(link));
  const open = (url: string) => native.listeners.forEach((listener) => listener({ url }));
  return { opened, open };
}

describe("startAppLinks", () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["setTimeout"] });
    window.sessionStorage.clear();
    native.launchUrl = undefined;
    (window as Window & { Capacitor?: unknown }).Capacitor = { isNativePlatform: () => true };
  });
  afterEach(() => {
    vi.useRealTimers();
    delete (window as Window & { Capacitor?: unknown }).Capacitor;
  });

  it("opens the link the app was launched with", async () => {
    native.launchUrl = "seedbook://portfolios";

    const { opened } = await loadPage();

    expect(opened).toEqual([{ type: "path", path: "/portfolios" }]);
  });

  it("opens a link while the app runs", async () => {
    const { opened, open } = await loadPage();

    open("seedbook://accounts/a1");

    expect(opened).toEqual([{ type: "path", path: "/accounts/a1" }]);
  });

  it("counts the same link from launch and the open event once", async () => {
    native.launchUrl = "seedbook://portfolios";
    const { opened, open } = await loadPage();

    open("seedbook://portfolios");

    expect(opened).toHaveLength(1);
  });

  it("does not open the last link again when the page is drawn again (reloadApp)", async () => {
    const first = await loadPage();
    first.open("seedbook://accounts/a1");
    // iOS 의 getLaunchUrl 은 마지막으로 연 주소다.
    native.launchUrl = "seedbook://accounts/a1";

    const second = await loadPage();

    expect(second.opened).toEqual([]);
  });

  it("ignores addresses that are not app links", async () => {
    const { opened, open } = await loadPage();

    open("kakao1234://oauth?code=x");
    open("seedbook://settings/delete-account");

    expect(opened).toEqual([]);
  });
});
