import { describe, expect, it } from "vitest";
import { decideAppRoute, decideWebRoute, isNativeAppUserAgent } from "./app-routes";

const IPAD_NATIVE_APP =
  "Mozilla/5.0 (iPad; CPU OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 SeedbookApp/1";
const IPHONE_SAFARI =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1";

describe("isNativeAppUserAgent", () => {
  it("recognizes the marker the native shell appends to its WebView user agent", () => {
    expect(isNativeAppUserAgent(IPAD_NATIVE_APP)).toBe(true);
  });

  it("does not treat a regular mobile browser as the native app", () => {
    expect(isNativeAppUserAgent(IPHONE_SAFARI)).toBe(false);
  });

  it("handles a missing user agent", () => {
    expect(isNativeAppUserAgent(undefined)).toBe(false);
  });
});

const APP_PAGES = [
  "/home",
  "/accounts",
  "/accounts/acc-1",
  "/accounts/total",
  "/accounts/total/2026-11",
  "/accounts/acc-1/records/2026-11",
  "/portfolios",
  "/portfolios/abc-123",
  "/portfolios/abc-123/goals",
  "/portfolios/abc-123/goals/now-1",
  "/portfolios/abc-123/goals/new",
  "/portfolios/abc-123/goals/now-1/edit",
  "/portfolios/abc-123/records/2026-11",
  "/portfolios/abc-123/stocks",
  "/portfolios/abc-123/weights",
  "/rebalancing",
  "/rebalancing/new",
  "/rebalancing/acc-1",
  "/rebalancing/acc-1/plan",
  "/rebalancing/sessions/s-1",
  "/rebalancing/sessions/s-1/trades/t-1",
  "/settings",
  "/settings/login-methods",
  "/settings/profile",
  "/settings/storage",
  "/settings/theme",
  "/settings/data",
  "/settings/notifications",
  "/home/notifications/delete",
  "/settings/delete-account",
  "/settings/terms",
  "/settings/privacy",
  "/settings/terms/2026-11-25",
  "/settings/privacy/2026-11-25",
];

describe("decideAppRoute", () => {
  it.each(APP_PAGES)("draws the app screen for %s", (pathname) => {
    expect(decideAppRoute(pathname)).toEqual({ type: "app" });
  });

  it("leaves the landing page outside the app (the app home is /home)", () => {
    expect(decideAppRoute("/")).toEqual({ type: "pass" });
  });

  it.each(["/privacy", "/terms", "/terms/2026-11-25"])(
    "leaves the site page %s outside the app",
    (pathname) => {
      expect(decideAppRoute(pathname)).toEqual({ type: "pass" });
    }
  );

  it("opens the native app on the home screen instead of the landing page", () => {
    expect(decideAppRoute("/", { nativeApp: true })).toEqual({
      type: "redirect",
      pathname: "/home",
    });
  });

  it.each([
    ["/assets", "/home"],
    ["/assets/investments", "/accounts"],
    ["/assets/investments/acc-1", "/accounts/acc-1"],
    ["/assets/portfolio", "/portfolios"],
    ["/assets/portfolio/abc-123", "/portfolios/abc-123"],
    ["/assets/rebalancing", "/rebalancing"],
    ["/assets/rebalancing/new", "/rebalancing/new"],
    ["/assets/rebalancing/acc-1/plan", "/rebalancing/acc-1/plan"],
    ["/assets/rebalancing/sessions/s-1/trades/t-1", "/rebalancing/sessions/s-1/trades/t-1"],
    ["/assets/settings", "/settings"],
    ["/assets/settings/login-methods", "/settings/login-methods"],
    ["/assets/settings/notifications", "/settings/notifications"],
    ["/assets/settings/terms/2026-11-25", "/settings/terms/2026-11-25"],
  ])("moves the old app path %s to %s", (legacy, current) => {
    expect(decideAppRoute(legacy)).toEqual({ type: "redirect", pathname: current });
  });

  it("moves an old app path the app no longer has to the home", () => {
    expect(decideAppRoute("/assets/savings")).toEqual({ type: "redirect", pathname: "/home" });
  });

  it("sends an unknown page under an app section to the home", () => {
    expect(decideAppRoute("/settings/storage/extra")).toEqual({
      type: "redirect",
      pathname: "/home",
    });
    expect(decideAppRoute("/accounts/acc-1/extra")).toEqual({
      type: "redirect",
      pathname: "/home",
    });
  });

  it("sends the old admin page to the settings page", () => {
    expect(decideAppRoute("/admin")).toEqual({ type: "redirect", pathname: "/settings" });
  });

  it("does not treat a path that merely shares a prefix as an app page", () => {
    expect(decideAppRoute("/assetsfoo")).toEqual({ type: "pass" });
    expect(decideAppRoute("/homepage")).toEqual({ type: "pass" });
  });

  it("strips direct /m access back to the public URL", () => {
    expect(decideAppRoute("/m/accounts")).toEqual({ type: "redirect", pathname: "/accounts" });
    expect(decideAppRoute("/m")).toEqual({ type: "redirect", pathname: "/" });
  });
});

describe("decideWebRoute", () => {
  it.each([
    ...APP_PAGES,
    "/settings/storage/extra",
    "/assets",
    "/assets/investments/acc-1",
    "/admin",
    "/m",
    "/m/home",
    "/m/accounts/acc-1",
  ])("sends a browser opening the app page %s to the landing page", (pathname) => {
    expect(decideWebRoute(pathname)).toEqual({ type: "redirect", pathname: "/" });
  });

  it.each(["/", "/privacy", "/terms", "/terms/2026-11-25", "/assetsfoo", "/homepage"])(
    "serves the site page %s as-is",
    (pathname) => {
      expect(decideWebRoute(pathname)).toEqual({ type: "pass" });
    }
  );

  it("moves an old /m site page back to its public URL", () => {
    expect(decideWebRoute("/m/terms")).toEqual({ type: "redirect", pathname: "/terms" });
  });
});
